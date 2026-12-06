/**
 * QRECON buy-and-burn (ADR-015): the fee splitter as the factory's treasury,
 * and the burner that buys QRECON and burns it. Runs the compiled contracts in
 * the TON sandbox, next to the unchanged launchpad contracts.
 */
import { Blockchain, SandboxContract, TreasuryContract } from '@ton/sandbox';
import { Address, beginCell, Cell, toNano } from '@ton/core';
import '@ton/test-utils';
import { dexFactory } from '@ston-fi/sdk';
import { LaunchpadFactory } from '../build/Launchpad_LaunchpadFactory';
import { LaunchpadJetton, LaunchpadJetton_errors_backward as JE } from '../build/Launchpad_LaunchpadJetton';
import { JettonWallet } from '../build/Launchpad_JettonWallet';
import { PlatformFeeSplitter, PlatformFeeSplitter_errors_backward as SE } from '../build/Burn_PlatformFeeSplitter';
import { QreconBurner, QreconBurner_errors_backward as BE } from '../build/Burn_QreconBurner';
import {
    BPS,
    BUY_GAS,
    buildOnchainContent,
    CREATE_GAS,
    DEX_PTON_GAS,
    DEX_TON_SIDE_FWD,
    expectedBuy,
    feeSplit,
    GRADUATION_TARGET,
    LAUNCH_FEE,
    OP,
    PTON_TON_TRANSFER_OP,
    STON_SWAP_OP,
} from './helpers';

const SPLIT_BURN_BPS = 5000n;
const SPLITTER_STORAGE = toNano('0.05');
const SPLIT_MIN_FLUSH = toNano('5');
const FLUSH_GAS = toNano('0.05');
const BURNER_STORAGE = toNano('0.1');
const BUYBACK_MAX = toNano('25');
const BUYBACK_DEADLINE = 600;
const SET_TOKEN_GAS = toNano('0.1');
const BURN_GAS = toNano('0.1');
const KEEPER_GAS = toNano('0.05');

const QRECON = buildOnchainContent({ name: 'QRECON', symbol: 'QRECON', decimals: '9' });
const OTHER = buildOnchainContent({ name: 'Other', symbol: 'OTHR', decimals: '9' });

describe('QRECON buy-and-burn', () => {
    let blockchain: Blockchain;
    let owner: SandboxContract<TreasuryContract>;
    let platform: SandboxContract<TreasuryContract>;
    let keeper: SandboxContract<TreasuryContract>;
    let liquidityManager: SandboxContract<TreasuryContract>;
    let creator: SandboxContract<TreasuryContract>;
    let alice: SandboxContract<TreasuryContract>;
    let mallory: SandboxContract<TreasuryContract>;
    let stonRouter: SandboxContract<TreasuryContract>;
    let ptonWallet: SandboxContract<TreasuryContract>;
    let burner: SandboxContract<QreconBurner>;
    let splitter: SandboxContract<PlatformFeeSplitter>;
    let factory: SandboxContract<LaunchpadFactory>;

    beforeEach(async () => {
        blockchain = await Blockchain.create();
        owner = await blockchain.treasury('owner');
        platform = await blockchain.treasury('platform');
        keeper = await blockchain.treasury('keeper');
        liquidityManager = await blockchain.treasury('liquidity');
        creator = await blockchain.treasury('creator', { balance: toNano('1000') });
        alice = await blockchain.treasury('alice', { balance: toNano('10000') });
        mallory = await blockchain.treasury('mallory');
        // Stand-ins for the STON.fi v2 router and its pTON wallet: they accept
        // whatever arrives, so the tests check exactly what is sent to them.
        stonRouter = await blockchain.treasury('ston-router');
        ptonWallet = await blockchain.treasury('ston-pton-wallet');
        const dex = { $$type: 'DexConfig' as const, router: stonRouter.address, ptonWallet: ptonWallet.address };

        // Deploy order on mainnet: burner, then splitter (needs the burner's
        // address), then the factory with treasury = splitter.
        burner = blockchain.openContract(await QreconBurner.fromInit(keeper.address, dex));
        await burner.send(owner.getSender(), { value: toNano('0.2') }, null);
        splitter = blockchain.openContract(await PlatformFeeSplitter.fromInit(burner.address, platform.address));
        await splitter.send(owner.getSender(), { value: toNano('0.1') }, null);
        factory = blockchain.openContract(
            await LaunchpadFactory.fromInit(owner.address, splitter.address, liquidityManager.address, dex),
        );
        await factory.send(owner.getSender(), { value: toNano('0.1') }, null);
    });

    async function launch(content: Cell, salt: bigint) {
        await factory.send(
            creator.getSender(),
            { value: LAUNCH_FEE + CREATE_GAS },
            { $$type: 'CreateToken', queryId: 1n, salt, content, initialBuyTon: 0n },
        );
        return blockchain.openContract(await LaunchpadJetton.fromInit(factory.address, creator.address, salt));
    }

    async function buy(jetton: SandboxContract<LaunchpadJetton>, tonAmount: bigint) {
        return jetton.send(alice.getSender(), { value: tonAmount + BUY_GAS }, {
            $$type: 'Buy', queryId: 1n, tonAmount, minTokensOut: 0n, referrer: null,
        });
    }

    async function balanceOf(jetton: SandboxContract<LaunchpadJetton>, who: Address) {
        const w = blockchain.openContract(JettonWallet.fromAddress(await jetton.getGetWalletAddress(who)));
        const state = await blockchain.getContract(w.address);
        if (state.accountState?.type !== 'active') return 0n;
        return (await w.getGetWalletData()).balance;
    }

    const tonOf = async (a: Address) => (await blockchain.getContract(a)).balance;

    function flush(by = mallory, value = FLUSH_GAS) {
        return splitter.send(by.getSender(), { value }, { $$type: 'FlushFees', queryId: 3n });
    }

    function setToken(minter: Address, by = keeper) {
        return burner.send(by.getSender(), { value: SET_TOKEN_GAS }, { $$type: 'SetBurnToken', queryId: 4n, minter });
    }

    function buyback(route: bigint, tonAmount: bigint, minOut = 1n, by = keeper) {
        return burner.send(by.getSender(), { value: KEEPER_GAS }, { $$type: 'Buyback', queryId: 5n, route, tonAmount, minOut });
    }

    function burnHeld(amount: bigint, by = mallory, value = BURN_GAS) {
        return burner.send(by.getSender(), { value }, { $$type: 'BurnHeld', queryId: 6n, amount });
    }

    describe('fee splitter', () => {
        it('is the factory treasury: launch fees and platform fees land in it', async () => {
            expect((await factory.getGetFactoryInfo()).treasury.equals(splitter.address)).toBe(true);
            const before = await tonOf(splitter.address);
            const token = await launch(OTHER, 1n);
            const res = await buy(token, toNano('100'));
            expect(res.transactions).toHaveTransaction({ from: token.address, to: splitter.address, success: true, value: feeSplit(toNano('100')).platformFee });
            // Comments are accepted and nothing is sent on.
            expect(res.transactions).not.toHaveTransaction({ from: splitter.address });
            expect((await tonOf(splitter.address)) - before).toBeGreaterThanOrEqual(LAUNCH_FEE + feeSplit(toNano('100')).platformFee - toNano('0.01'));
        });

        it('sends exactly half of everything above the storage buffer to the burner, the rest to the platform', async () => {
            const token = await launch(OTHER, 1n);
            await buy(token, toNano('700')); // platform fee 5.6 TON
            const pending = (await tonOf(splitter.address)) - SPLITTER_STORAGE;
            expect(pending).toBeGreaterThanOrEqual(SPLIT_MIN_FLUSH);
            const info = await splitter.getGetSplitterInfo();
            expect(info.pending).toBe(pending);
            expect(info.burnBps).toBe(SPLIT_BURN_BPS);

            const res = await flush();
            const burnShare = (pending * SPLIT_BURN_BPS) / BPS;
            const platformShare = pending - burnShare;
            expect(res.transactions).toHaveTransaction({ from: splitter.address, to: burner.address, value: burnShare, success: true });
            expect(res.transactions).toHaveTransaction({ from: splitter.address, to: platform.address, value: platformShare, success: true });
            // Caller gets the unused gas back, and the splitter keeps its buffer.
            expect(res.transactions).toHaveTransaction({ from: splitter.address, to: mallory.address, op: OP.excesses });
            expect(await tonOf(splitter.address)).toBe(SPLITTER_STORAGE);
            const after = await splitter.getGetSplitterInfo();
            expect(after.totalToBurner).toBe(burnShare);
            expect(after.totalToPlatform).toBe(platformShare);
            expect(after.pending).toBe(0n);
        });

        it('refuses a flush below the minimum or without gas, and nobody can redirect the money', async () => {
            const token = await launch(OTHER, 1n);
            await buy(token, toNano('100')); // under 5 TON pending
            let res = await flush();
            expect(res.transactions).toHaveTransaction({ to: splitter.address, success: false, exitCode: SE['Below flush minimum'] });
            await buy(token, toNano('700'));
            res = await flush(mallory, toNano('0.01'));
            expect(res.transactions).toHaveTransaction({ to: splitter.address, success: false, exitCode: SE['Insufficient TON attached'] });
            // The only payees are the two fixed at deploy, whoever flushes.
            res = await flush(mallory);
            const payees = res.transactions
                .filter((t) => t.inMessage?.info.src instanceof Address && (t.inMessage.info.src as Address).equals(splitter.address))
                .map((t) => (t.inMessage!.info.dest as Address).toString());
            expect(new Set(payees)).toEqual(new Set([burner.address.toString(), platform.address.toString(), mallory.address.toString()]));
        });
    });

    describe('burner setup', () => {
        it('only the keeper names the token, and the minter confirms both wallets (TEP-89)', async () => {
            const qrecon = await launch(QRECON, 7n);
            let res = await setToken(qrecon.address, mallory);
            expect(res.transactions).toHaveTransaction({ to: burner.address, success: false, exitCode: BE['Only keeper'] });

            res = await setToken(qrecon.address);
            expect(res.transactions).toHaveTransaction({ to: burner.address, success: true });
            const info = await burner.getGetBurnerInfo();
            expect(info.token!.equals(qrecon.address)).toBe(true);
            expect(info.selfWallet!.equals(await qrecon.getGetWalletAddress(burner.address))).toBe(true);
            expect(info.routerWallet!.equals(await qrecon.getGetWalletAddress(stonRouter.address))).toBe(true);
            expect(info.maxBuyback).toBe(BUYBACK_MAX);
        });

        it('fixes the token for good once the minter confirmed it', async () => {
            const qrecon = await launch(QRECON, 7n);
            const other = await launch(OTHER, 8n);
            await setToken(qrecon.address);
            const res = await setToken(other.address);
            expect(res.transactions).toHaveTransaction({ to: burner.address, success: false, exitCode: BE['Burn token is fixed'] });
            expect((await burner.getGetBurnerInfo()).token!.equals(qrecon.address)).toBe(true);
        });

        it('ignores wallet answers from anything but the named minter', async () => {
            const qrecon = await launch(QRECON, 7n);
            await setToken(qrecon.address);
            const fake = beginCell()
                .storeUint(0xd1735400, 32).storeUint(0, 64)
                .storeAddress(mallory.address)
                .storeMaybeRef(beginCell().storeAddress(burner.address).endCell())
                .endCell();
            const res = await mallory.send({ to: burner.address, value: toNano('0.05'), body: fake });
            expect(res.transactions).toHaveTransaction({ to: burner.address, success: false, exitCode: BE['Unknown minter'] });
            expect((await burner.getGetBurnerInfo()).selfWallet!.equals(mallory.address)).toBe(false);
        });

        it('refuses buybacks and burns before a token is set', async () => {
            let res = await buyback(0n, toNano('1'));
            expect(res.transactions).toHaveTransaction({ to: burner.address, success: false, exitCode: BE['Burn token not set'] });
            res = await burnHeld(1n);
            expect(res.transactions).toHaveTransaction({ to: burner.address, success: false, exitCode: BE['Burn token not set'] });
        });
    });

    describe('buyback on the QRECON curve', () => {
        let qrecon: SandboxContract<LaunchpadJetton>;

        beforeEach(async () => {
            qrecon = await launch(QRECON, 7n);
            await setToken(qrecon.address);
            await owner.send({ to: burner.address, value: toNano('60') }); // burn budget
        });

        it('buys QRECON with the budget, no referrer, and holds it', async () => {
            const before = await qrecon.getGetCurveState();
            const amount = toNano('10');
            const res = await buyback(0n, amount, 1n);
            expect(res.transactions).toHaveTransaction({ from: burner.address, to: qrecon.address, op: OP.buy, value: amount + BUY_GAS, success: true });
            const q = expectedBuy(before, amount);
            expect(await balanceOf(qrecon, burner.address)).toBe(q.tokensOut);
            const info = await burner.getGetBurnerInfo();
            expect(info.totalTonSent).toBe(amount);
            expect(info.buybackCount).toBe(1n);
        });

        it('honours the slippage floor: a buy below it bounces and the TON comes back', async () => {
            const before = await tonOf(burner.address);
            const res = await buyback(0n, toNano('10'), 10n ** 30n);
            expect(res.transactions).toHaveTransaction({ from: burner.address, to: qrecon.address, success: false, exitCode: JE['Slippage exceeded'] });
            expect(await balanceOf(qrecon, burner.address)).toBe(0n);
            expect(before - (await tonOf(burner.address))).toBeLessThan(toNano('0.1'));
        });

        it('only the keeper buys, within 1..25 TON, with a minimum output, and only from the budget', async () => {
            let res = await buyback(0n, toNano('10'), 1n, mallory);
            expect(res.transactions).toHaveTransaction({ to: burner.address, success: false, exitCode: BE['Only keeper'] });
            res = await buyback(0n, BUYBACK_MAX + 1n);
            expect(res.transactions).toHaveTransaction({ to: burner.address, success: false, exitCode: BE['Amount out of range'] });
            res = await buyback(0n, toNano('0.5'));
            expect(res.transactions).toHaveTransaction({ to: burner.address, success: false, exitCode: BE['Amount out of range'] });
            res = await buyback(0n, toNano('10'), 0n);
            expect(res.transactions).toHaveTransaction({ to: burner.address, success: false, exitCode: BE['Set a minimum output'] });
            res = await buyback(7n, toNano('10'));
            expect(res.transactions).toHaveTransaction({ to: burner.address, success: false, exitCode: BE['Unknown route'] });
            await buyback(0n, BUYBACK_MAX);
            await buyback(0n, BUYBACK_MAX);
            res = await buyback(0n, BUYBACK_MAX); // 60 TON budget: the third does not fit
            expect(res.transactions).toHaveTransaction({ to: burner.address, success: false, exitCode: BE['Insufficient burn budget'] });
            expect((await tonOf(burner.address)) >= BURNER_STORAGE).toBe(true);
        });

        it('cannot burn before QRECON graduates: the tokens stay with the burner', async () => {
            await buyback(0n, toNano('10'));
            const held = await balanceOf(qrecon, burner.address);
            const supply = (await qrecon.getGetCurveState()).totalSupply;
            const res = await burnHeld(held);
            expect(res.transactions).toHaveTransaction({ to: qrecon.address, success: false, exitCode: JE['Sell through the curve'] });
            expect(await balanceOf(qrecon, burner.address)).toBe(held);
            expect((await qrecon.getGetCurveState()).totalSupply).toBe(supply);
        });

        it('burns everything it holds once QRECON graduates, and anyone may trigger it', async () => {
            await buyback(0n, toNano('10'));
            const held = await balanceOf(qrecon, burner.address);
            await buy(qrecon, GRADUATION_TARGET + toNano('50')); // the graduating buy opens the pool (ADR-014)
            const s = await qrecon.getGetCurveState();
            expect(s.graduated).toBe(true);
            expect(s.migrated).toBe(true);

            const res = await burnHeld(held, mallory);
            expect(res.transactions).toHaveTransaction({ to: qrecon.address, op: OP.burnNotification, success: true });
            expect(await balanceOf(qrecon, burner.address)).toBe(0n);
            expect((await qrecon.getGetCurveState()).totalSupply).toBe(s.totalSupply - held);
            // The caller paid the burn and gets the rest of their gas back.
            expect(res.transactions).toHaveTransaction({ from: qrecon.address, to: mallory.address, op: OP.excesses });
        });

        it('a burn larger than the holding changes nothing', async () => {
            await buyback(0n, toNano('10'));
            await buy(qrecon, GRADUATION_TARGET + toNano('50'));
            const held = await balanceOf(qrecon, burner.address);
            const supply = (await qrecon.getGetCurveState()).totalSupply;
            await burnHeld(held + 1n);
            expect(await balanceOf(qrecon, burner.address)).toBe(held);
            expect((await qrecon.getGetCurveState()).totalSupply).toBe(supply);
        });
    });

    describe('buyback on STON.fi after graduation', () => {
        it('sends a pTON transfer whose swap payload is exactly what the STON.fi SDK builds', async () => {
            const qrecon = await launch(QRECON, 7n);
            await setToken(qrecon.address);
            await owner.send({ to: burner.address, value: toNano('30') });
            blockchain.now = 1_900_000_000;
            const amount = toNano('20');
            const minOut = 123_456_789n;
            const res = await buyback(1n, amount, minOut);
            const tx = res.transactions.find(
                (t) => t.inMessage?.info.dest instanceof Address && (t.inMessage.info.dest as Address).equals(ptonWallet.address),
            );
            expect(tx).toBeDefined();
            const info = tx!.inMessage!.info as { value: { coins: bigint }; src: Address };
            expect(info.src.equals(burner.address)).toBe(true);
            expect(info.value.coins).toBe(amount + DEX_TON_SIDE_FWD + DEX_PTON_GAS);

            const body = tx!.inMessage!.body.beginParse();
            expect(body.loadUint(32)).toBe(PTON_TON_TRANSFER_OP);
            expect(body.loadUintBig(64)).toBe(5n);
            expect(body.loadCoins()).toBe(amount);
            expect(body.loadAddress().equals(burner.address)).toBe(true);
            expect(body.loadBit()).toBe(true);
            const swap = body.loadRef();

            const { Router } = dexFactory({ majorVersion: 2, minorVersion: 1, routerType: 'ConstantProduct' } as never);
            const router = (Router as unknown as { create(a: Address): { createSwapBody(p: object): Promise<Cell> } }).create(stonRouter.address);
            const expected = await router.createSwapBody({
                askJettonWalletAddress: await qrecon.getGetWalletAddress(stonRouter.address),
                receiverAddress: burner.address,
                minAskAmount: minOut,
                refundAddress: burner.address,
                excessesAddress: burner.address,
                referralValue: 0,
                deadline: 1_900_000_000 + BUYBACK_DEADLINE,
            });
            expect(swap.beginParse().loadUint(32)).toBe(STON_SWAP_OP);
            expect(swap.hash().toString('hex')).toBe(expected.hash().toString('hex'));
        });
    });
});
