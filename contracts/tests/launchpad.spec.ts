/**
 * Launchpad contract tests. Everything here runs the compiled contracts in the
 * TON sandbox: no maths is checked without the chain agreeing.
 */
import { Blockchain, SandboxContract, TreasuryContract } from '@ton/sandbox';
import { Address, beginCell, Cell, Slice, toNano } from '@ton/core';
import '@ton/test-utils';
import { findTransaction } from '@ton/test-utils';
import { LaunchpadFactory, LaunchpadFactory_errors_backward as FE } from '../build/Launchpad_LaunchpadFactory';
import { LaunchpadJetton, LaunchpadJetton_errors_backward as JE } from '../build/Launchpad_LaunchpadJetton';
import { JettonWallet, JettonWallet_errors_backward as WE, storeJettonTransferInternal } from '../build/Launchpad_JettonWallet';
import {
    BUY_GAS,
    buildOnchainContent,
    buildSellBody,
    CREATE_GAS,
    expectedBuy,
    expectedSell,
    feeSplit,
    GRADUATION_TARGET,
    LAUNCH_FEE,
    MAX_INITIAL_BUY,
    DEX_CLOSED,
    DEX_DEADLINE,
    DEX_JETTON_SIDE_FWD,
    DEX_LP_GUARD,
    DEX_MIGRATION_COST,
    DEX_PTON_GAS,
    DEX_TON_SIDE_FWD,
    expectedMinLpOut,
    isqrt,
    MIGRATE_GAS,
    PTON_TON_TRANSFER_OP,
    STON_PROVIDE_LP_OP,
    STON_SWAP_OP,
    MIN_TRADE,
    MINTER_MIN_STORAGE,
    OP,
    REFERRAL_DUST,
    referralSplit,
    REFERRER_FEE_BPS,
    SELL_PAYLOAD_OP,
    tonForNetAmount,
    TOTAL_SUPPLY_NANO,
    VIRTUAL_TOKENS,
    VIRTUAL_TON,
} from './helpers';

const CONTENT = buildOnchainContent({ name: 'Super Doge', symbol: 'SDOGE', decimals: '9', image: 'https://example.com/d.png' });
const SELL_VALUE = toNano('0.1');

describe('Launchpad', () => {
    let blockchain: Blockchain;
    let owner: SandboxContract<TreasuryContract>;
    let treasury: SandboxContract<TreasuryContract>;
    let liquidityManager: SandboxContract<TreasuryContract>;
    let creator: SandboxContract<TreasuryContract>;
    let alice: SandboxContract<TreasuryContract>;
    let bob: SandboxContract<TreasuryContract>;
    let mallory: SandboxContract<TreasuryContract>;
    let stonRouter: SandboxContract<TreasuryContract>;
    let ptonWallet: SandboxContract<TreasuryContract>;
    let factory: SandboxContract<LaunchpadFactory>;

    beforeEach(async () => {
        blockchain = await Blockchain.create();
        owner = await blockchain.treasury('owner');
        treasury = await blockchain.treasury('treasury');
        liquidityManager = await blockchain.treasury('liquidity');
        creator = await blockchain.treasury('creator');
        alice = await blockchain.treasury('alice', { balance: toNano('10000') });
        bob = await blockchain.treasury('bob', { balance: toNano('10000') });
        mallory = await blockchain.treasury('mallory');
        // Stand-ins for the STON.fi v2 router and its pTON wallet: they accept
        // whatever arrives, so the tests check exactly what the curve sends them.
        stonRouter = await blockchain.treasury('ston-router');
        ptonWallet = await blockchain.treasury('ston-pton-wallet');

        factory = blockchain.openContract(
            await LaunchpadFactory.fromInit(owner.address, treasury.address, liquidityManager.address, {
                $$type: 'DexConfig', router: stonRouter.address, ptonWallet: ptonWallet.address,
            }),
        );
        const deploy = await factory.send(owner.getSender(), { value: toNano('0.1') }, null);
        expect(deploy.transactions).toHaveTransaction({ to: factory.address, deploy: true, success: true });
    });

    async function launch(salt = 1n, initialBuyTon = 0n, by = creator, value?: bigint, content = CONTENT) {
        const res = await factory.send(
            by.getSender(),
            { value: value ?? LAUNCH_FEE + initialBuyTon + CREATE_GAS },
            { $$type: 'CreateToken', queryId: 7n, salt, content, initialBuyTon },
        );
        const jetton = blockchain.openContract(await LaunchpadJetton.fromInit(factory.address, by.address, salt));
        return { res, jetton };
    }

    async function buy(
        jetton: SandboxContract<LaunchpadJetton>,
        who: SandboxContract<TreasuryContract>,
        tonAmount: bigint,
        minTokensOut = 0n,
        gas = BUY_GAS,
        referrer: Address | null = null,
    ) {
        return jetton.send(
            who.getSender(),
            { value: tonAmount + gas },
            { $$type: 'Buy', queryId: 1n, tonAmount, minTokensOut, referrer },
        );
    }

    async function walletOf(jetton: SandboxContract<LaunchpadJetton>, who: Address) {
        return blockchain.openContract(JettonWallet.fromAddress(await jetton.getGetWalletAddress(who)));
    }

    async function balanceOf(jetton: SandboxContract<LaunchpadJetton>, who: Address) {
        const w = await walletOf(jetton, who);
        const state = await blockchain.getContract(w.address);
        if (state.accountState?.type !== 'active') return 0n;
        return (await w.getGetWalletData()).balance;
    }

    async function sell(
        jetton: SandboxContract<LaunchpadJetton>,
        who: SandboxContract<TreasuryContract>,
        amount: bigint,
        minTonOut = 0n,
        value = SELL_VALUE,
    ) {
        const w = await walletOf(jetton, who.address);
        return who.send({ to: w.address, value, body: buildSellBody(amount, minTonOut, who.address) });
    }

    async function curve(jetton: SandboxContract<LaunchpadJetton>) {
        return jetton.getGetCurveState();
    }

    async function tonBalance(addr: Address) {
        return (await blockchain.getContract(addr)).balance;
    }

    /** Buys (as alice) until the curve has raised exactly `netTarget`. */
    async function raiseTo(jetton: SandboxContract<LaunchpadJetton>, netTarget: bigint) {
        const s = await curve(jetton);
        const need = netTarget - s.realTonRaised;
        return buy(jetton, alice, tonForNetAmount(need));
    }

    /** The reserve invariant every state must satisfy. */
    async function expectSolvent(jetton: SandboxContract<LaunchpadJetton>) {
        const s = await curve(jetton);
        expect(s.virtualTon - VIRTUAL_TON).toBe(s.realTonRaised);
        expect(s.virtualTokens + s.totalSupply).toBe(VIRTUAL_TOKENS);
        // Storage fees can nibble the storage buffer, never the reserve.
        expect(await tonBalance(jetton.address)).toBeGreaterThanOrEqual(s.realTonRaised + MINTER_MIN_STORAGE - toNano('0.001'));
    }

    // ── Factory ────────────────────────────────────────────────────────────
    describe('factory', () => {
        it('reports the locked V1 economics', async () => {
            const info = await factory.getGetFactoryInfo();
            expect(info.owner.equals(owner.address)).toBe(true);
            expect(info.treasury.equals(treasury.address)).toBe(true);
            expect(info.liquidityManager.equals(liquidityManager.address)).toBe(true);
            expect(info.dex.router).toEqualAddress(stonRouter.address);
            expect(info.dex.ptonWallet).toEqualAddress(ptonWallet.address);
            expect(info.launchFee).toBe(LAUNCH_FEE);
            expect(info.graduationTarget).toBe(GRADUATION_TARGET);
            expect(info.tradeFeeBps).toBe(200n);
            expect(info.creatorFeeBps).toBe(6000n);
            expect(info.referrerFeeBps).toBe(REFERRER_FEE_BPS);
            expect(info.launchCount).toBe(0n);
        });

        it('creates a token at the address the client can compute', async () => {
            const { res, jetton } = await launch(42n);
            expect(await factory.getGetJettonAddress(creator.address, 42n)).toEqualAddress(jetton.address);
            expect(res.transactions).toHaveTransaction({ from: factory.address, to: jetton.address, deploy: true, success: true });
            expect(res.transactions).toHaveTransaction({ from: jetton.address, to: treasury.address, value: LAUNCH_FEE });

            const s = await curve(jetton);
            expect(s.initialized).toBe(true);
            expect(s.creator).toEqualAddress(creator.address);
            expect(s.factory).toEqualAddress(factory.address);
            expect(s.salt).toBe(42n);
            expect(s.treasury).toEqualAddress(treasury.address);
            expect(s.liquidityManager).toEqualAddress(liquidityManager.address);
            expect(s.dex.router).toEqualAddress(stonRouter.address);
            expect(s.dex.ptonWallet).toEqualAddress(ptonWallet.address);
            expect(s.totalSupply).toBe(0n);
            expect(s.realTonRaised).toBe(0n);

            const data = await jetton.getGetJettonData();
            expect(data.content.equals(CONTENT)).toBe(true);
            expect(data.mintable).toBe(true);
            expect(data.adminAddress).toBeNull();
            expect((await factory.getGetFactoryInfo()).launchCount).toBe(1n);
            await expectSolvent(jetton);
        });

        it('refunds the creator everything except the launch fee and gas', async () => {
            const before = await tonBalance(creator.address);
            await launch(1n, 0n, creator, toNano('5'));
            const spent = before - (await tonBalance(creator.address));
            expect(spent).toBeGreaterThan(LAUNCH_FEE + MINTER_MIN_STORAGE);
            expect(spent).toBeLessThan(LAUNCH_FEE + MINTER_MIN_STORAGE + toNano('0.05'));
        });

        it('rejects a launch without enough TON', async () => {
            const { res, jetton } = await launch(1n, 0n, creator, LAUNCH_FEE + CREATE_GAS - 1n);
            expect(res.transactions).toHaveTransaction({ to: factory.address, success: false });
            expect((await blockchain.getContract(jetton.address)).accountState?.type).not.toBe('active');
        });

        it('rejects an initial buy above the cap or below the minimum trade', async () => {
            const tooBig = await launch(1n, MAX_INITIAL_BUY + 1n);
            expect(tooBig.res.transactions).toHaveTransaction({ to: factory.address, success: false });
            const tooSmall = await launch(2n, MIN_TRADE - 1n);
            expect(tooSmall.res.transactions).toHaveTransaction({ to: factory.address, success: false });
        });

        it('mints the initial buy to the creator', async () => {
            const initial = toNano('10');
            const { jetton } = await launch(1n, initial);
            const q = expectedBuy({ virtualTon: VIRTUAL_TON, virtualTokens: VIRTUAL_TOKENS }, initial);
            expect(await balanceOf(jetton, creator.address)).toBe(q.tokensOut);
            expect((await curve(jetton)).realTonRaised).toBe(q.tonAfterFee);
            await expectSolvent(jetton);
        });

        it('launches with metadata larger than the Create page allows (every project link at full length)', async () => {
            // Upper bound in bytes: 32 and 200 four-byte emoji (128 B and 800 B) exceed the most Create accepts
            // (32 and 200 UTF-16 units, at most 96 B and 600 B); every link at the 256-character limit and padded with
            // three-byte characters, which the link check accepts (about 740 B each, ADR-013).
            const link = (base: string) => base + '中'.repeat(256 - base.length);
            const big = buildOnchainContent({
                name: '🚀'.repeat(32),
                symbol: 'ABCDEFGHIJ',
                description: '🚀'.repeat(200),
                image: link('https://img.example/'),
                decimals: '9',
                website: link('https://qrecon.org/'),
                twitter: link('https://x.com/'),
                telegram: link('https://t.me/'),
            });
            const initial = toNano('1');
            const before = await tonBalance(creator.address);
            const { res, jetton } = await launch(1n, initial, creator, undefined, big);
            expect(res.transactions).toHaveTransaction({ to: jetton.address, deploy: true, success: true });
            expect(res.transactions).not.toHaveTransaction({ success: false });
            expect((await jetton.getGetJettonData()).content.equals(big)).toBe(true);
            const q = expectedBuy({ virtualTon: VIRTUAL_TON, virtualTokens: VIRTUAL_TOKENS }, initial);
            expect(await balanceOf(jetton, creator.address)).toBe(q.tokensOut);
            await expectSolvent(jetton);
            // The bigger content costs only forward fees, paid from the attached gas: the creator still spends
            // less than the launch fee + initial buy + minter reserve + 0.05 TON.
            const spent = before - (await tonBalance(creator.address));
            expect(spent).toBeLessThan(LAUNCH_FEE + initial + MINTER_MIN_STORAGE + toNano('0.05'));
            // Trading still works on the token.
            const b = await buy(jetton, alice, toNano('2'));
            expect(b.transactions).not.toHaveTransaction({ success: false });
            await expectSolvent(jetton);
        });

        it('refunds a duplicate launch and leaves the token untouched', async () => {
            const { jetton } = await launch(5n, toNano('1'));
            const before = await curve(jetton);
            const creatorBefore = await tonBalance(creator.address);
            const { res } = await launch(5n, toNano('1'));
            expect(res.transactions).toHaveTransaction({ from: jetton.address, to: creator.address, success: true });
            const after = await curve(jetton);
            expect(after.totalSupply).toBe(before.totalSupply);
            expect(after.realTonRaised).toBe(before.realTonRaised);
            // Only gas was spent on the refused launch.
            expect(creatorBefore - (await tonBalance(creator.address))).toBeLessThan(toNano('0.05'));
        });

        it('only accepts JettonSetup from the factory', async () => {
            const jetton = blockchain.openContract(await LaunchpadJetton.fromInit(factory.address, mallory.address, 1n));
            const res = await jetton.send(
                mallory.getSender(),
                { value: toNano('1') },
                {
                    $$type: 'JettonSetup',
                    queryId: 0n,
                    treasury: mallory.address,
                    liquidityManager: mallory.address,
                    dex: { $$type: 'DexConfig', router: mallory.address, ptonWallet: mallory.address },
                    content: CONTENT,
                    launchFee: 0n,
                    initialBuyTon: 0n,
                },
            );
            expect(res.transactions).toHaveTransaction({ to: jetton.address, success: false, exitCode: JE['Only factory'] });
        });

        it('lets only the owner withdraw stray factory TON', async () => {
            await owner.send({ to: factory.address, value: toNano('3') });
            const denied = await factory.send(mallory.getSender(), { value: toNano('0.05') }, { $$type: 'FactoryWithdraw', queryId: 0n });
            expect(denied.transactions).toHaveTransaction({ to: factory.address, success: false, exitCode: FE['Only owner'] });
            const ok = await factory.send(owner.getSender(), { value: toNano('0.05') }, { $$type: 'FactoryWithdraw', queryId: 0n });
            expect(ok.transactions).toHaveTransaction({ from: factory.address, to: owner.address, value: (v) => v! > toNano('2.9') });
        });
    });

    // ── Buying ─────────────────────────────────────────────────────────────
    describe('buy', () => {
        it('mints exactly the quoted amount and pays 2% split 60/40', async () => {
            const { jetton } = await launch();
            const tonAmount = toNano('1');
            const quote = await jetton.getQuoteBuy(tonAmount);
            const q = expectedBuy({ virtualTon: VIRTUAL_TON, virtualTokens: VIRTUAL_TOKENS }, tonAmount);
            expect(quote.tokensOut).toBe(q.tokensOut);
            expect(quote.fee).toBe(toNano('0.02'));
            expect(quote.creatorFee).toBe(toNano('0.012'));
            expect(quote.platformFee).toBe(toNano('0.008'));

            const res = await buy(jetton, alice, tonAmount);
            expect(res.transactions).toHaveTransaction({ from: jetton.address, to: creator.address, value: toNano('0.012') });
            expect(res.transactions).toHaveTransaction({ from: jetton.address, to: treasury.address, value: toNano('0.008') });
            expect(await balanceOf(jetton, alice.address)).toBe(q.tokensOut);

            const s = await curve(jetton);
            expect(s.realTonRaised).toBe(toNano('0.98'));
            expect(s.totalSupply).toBe(q.tokensOut);
            expect(s.totalCreatorFees).toBe(toNano('0.012'));
            expect(s.totalPlatformFees).toBe(toNano('0.008'));
            expect(s.tradeCount).toBe(1n);
            expect((await jetton.getGetJettonData()).totalSupply).toBe(q.tokensOut);
            await expectSolvent(jetton);
        });

        it('keeps the reserve instead of refunding the whole contract balance', async () => {
            const { jetton } = await launch();
            await buy(jetton, alice, toNano('50'));
            const reserveBefore = await tonBalance(jetton.address);
            await buy(jetton, bob, toNano('1'));
            expect(await tonBalance(jetton.address)).toBeGreaterThan(reserveBefore);
            await expectSolvent(jetton);
        });

        it('returns unused gas to the buyer', async () => {
            const { jetton } = await launch();
            const before = await tonBalance(alice.address);
            await buy(jetton, alice, toNano('1'), 0n, toNano('2'));
            const spent = before - (await tonBalance(alice.address));
            expect(spent).toBeGreaterThan(toNano('1'));
            expect(spent).toBeLessThan(toNano('1') + toNano('0.06'));
        });

        it('rejects the trade and refunds when slippage is exceeded', async () => {
            const { jetton } = await launch();
            const q = await jetton.getQuoteBuy(toNano('1'));
            const before = await tonBalance(alice.address);
            const res = await buy(jetton, alice, toNano('1'), q.tokensOut + 1n);
            expect(res.transactions).toHaveTransaction({ to: jetton.address, success: false, exitCode: JE['Slippage exceeded'] });
            expect(before - (await tonBalance(alice.address))).toBeLessThan(toNano('0.02'));
            expect((await curve(jetton)).totalSupply).toBe(0n);
        });

        it('rejects zero, dust and under-funded buys', async () => {
            const { jetton } = await launch();
            const zero = await buy(jetton, alice, 0n);
            expect(zero.transactions).toHaveTransaction({ to: jetton.address, success: false, exitCode: JE['Trade too small'] });
            const dust = await buy(jetton, alice, MIN_TRADE - 1n);
            expect(dust.transactions).toHaveTransaction({ to: jetton.address, success: false, exitCode: JE['Trade too small'] });
            const underfunded = await buy(jetton, alice, toNano('1'), 0n, BUY_GAS - 1n);
            expect(underfunded.transactions).toHaveTransaction({ to: jetton.address, success: false, exitCode: JE['Insufficient TON attached'] });
            // Claims more TON than attached.
            const lying = await jetton.send(alice.getSender(), { value: toNano('0.2') }, { $$type: 'Buy', queryId: 0n, tonAmount: toNano('100'), minTokensOut: 0n, referrer: null });
            expect(lying.transactions).toHaveTransaction({ to: jetton.address, success: false });
            expect((await curve(jetton)).totalSupply).toBe(0n);
        });

        it('rejects a malformed buy message', async () => {
            const { jetton } = await launch();
            const res = await alice.send({
                to: jetton.address,
                value: toNano('1'),
                body: beginCell().storeUint(OP.buy, 32).storeUint(0, 64).endCell(),
            });
            expect(res.transactions).toHaveTransaction({ to: jetton.address, success: false });
        });

        it('rejects buys on a token the factory never set up', async () => {
            const jetton = blockchain.openContract(await LaunchpadJetton.fromInit(factory.address, mallory.address, 9n));
            // Anyone can deploy the code at that address, but it stays inert.
            await mallory.send({ to: jetton.address, value: toNano('0.5'), init: jetton.init, body: beginCell().storeUint(OP.migrate, 32).storeUint(0, 64).endCell() });
            const res = await buy(jetton, alice, toNano('1'));
            expect(res.transactions).toHaveTransaction({ to: jetton.address, success: false, exitCode: JE['Not initialized'] });
        });
    });

    // ── Selling ────────────────────────────────────────────────────────────
    describe('sell', () => {
        it('a bought token can be sold back for the quoted TON (not a honeypot)', async () => {
            const { jetton } = await launch();
            await buy(jetton, alice, toNano('10'));
            const held = await balanceOf(jetton, alice.address);
            const s = await curve(jetton);
            const quote = await jetton.getQuoteSell(held);
            const q = expectedSell(s, held);
            expect(quote.tonOut).toBe(q.tonOut);

            const res = await sell(jetton, alice, held, quote.tonOut);
            expect(res.transactions).toHaveTransaction({ from: jetton.address, to: alice.address, value: (v) => v! >= q.tonOut });
            expect(res.transactions).toHaveTransaction({ from: jetton.address, to: creator.address, value: q.creatorFee });
            expect(res.transactions).toHaveTransaction({ from: jetton.address, to: treasury.address, value: q.platformFee });
            expect(await balanceOf(jetton, alice.address)).toBe(0n);
            expect((await curve(jetton)).totalSupply).toBe(0n);
            await expectSolvent(jetton);
        });

        it('pays the seller net TON: a round trip costs about 4% plus gas', async () => {
            const { jetton } = await launch();
            const before = await tonBalance(alice.address);
            await buy(jetton, alice, toNano('10'));
            await sell(jetton, alice, await balanceOf(jetton, alice.address));
            const lost = before - (await tonBalance(alice.address));
            expect(lost).toBeGreaterThan(toNano('0.39'));
            expect(lost).toBeLessThan(toNano('0.52'));
        });

        it('restores the jettons when sell slippage is exceeded', async () => {
            const { jetton } = await launch();
            await buy(jetton, alice, toNano('5'));
            const held = await balanceOf(jetton, alice.address);
            const q = await jetton.getQuoteSell(held);
            const res = await sell(jetton, alice, held, q.tonOut + 1n);
            expect(res.transactions).toHaveTransaction({ to: jetton.address, success: false, exitCode: JE['Slippage exceeded'] });
            expect(await balanceOf(jetton, alice.address)).toBe(held);
            expect((await curve(jetton)).totalSupply).toBe(held);
        });

        it('a rejected sell gives the seller the unspent TON back, not only the jettons', async () => {
            const { jetton } = await launch();
            await buy(jetton, alice, toNano('5'));
            const held = await balanceOf(jetton, alice.address);
            const q = await jetton.getQuoteSell(held);
            const w = await walletOf(jetton, alice.address);
            const walletTon = await tonBalance(w.address);
            const aliceTon = await tonBalance(alice.address);
            const res = await sell(jetton, alice, held, q.tonOut + 1n);
            expect(res.transactions).toHaveTransaction({ to: jetton.address, success: false, exitCode: JE['Slippage exceeded'] });
            expect(res.transactions).toHaveTransaction({ from: w.address, to: alice.address, op: OP.excesses, success: true });
            expect(await balanceOf(jetton, alice.address)).toBe(held);
            // Only network fees are spent, and nothing piles up in the jetton wallet.
            expect(aliceTon - (await tonBalance(alice.address))).toBeLessThan(toNano('0.02'));
            expect(await tonBalance(w.address)).toBeLessThanOrEqual(walletTon);
        });

        it('refuses to sell more than the wallet holds', async () => {
            const { jetton } = await launch();
            await buy(jetton, alice, toNano('1'));
            const held = await balanceOf(jetton, alice.address);
            const res = await sell(jetton, alice, held + 1n);
            expect(res.transactions).toHaveTransaction({ success: false, exitCode: WE['Insufficient jetton balance'] });
            expect(await balanceOf(jetton, alice.address)).toBe(held);
        });

        it('refuses a sell that cannot pay its gas', async () => {
            const { jetton } = await launch();
            await buy(jetton, alice, toNano('1'));
            const held = await balanceOf(jetton, alice.address);
            const res = await sell(jetton, alice, held, 0n, toNano('0.03'));
            expect(res.transactions).toHaveTransaction({ success: false, exitCode: WE['Insufficient TON attached'] });
            expect(await balanceOf(jetton, alice.address)).toBe(held);
        });

        it('rejects a plain burn while the curve is open and gives the jettons back', async () => {
            const { jetton } = await launch();
            await buy(jetton, alice, toNano('1'));
            const held = await balanceOf(jetton, alice.address);
            const w = await walletOf(jetton, alice.address);
            const res = await w.send(alice.getSender(), { value: SELL_VALUE }, {
                $$type: 'JettonBurn', queryId: 0n, amount: held, responseDestination: alice.address, customPayload: null,
            });
            expect(res.transactions).toHaveTransaction({ to: jetton.address, success: false, exitCode: JE['Sell through the curve'] });
            expect(await balanceOf(jetton, alice.address)).toBe(held);
        });

        it('rejects an unknown burn payload', async () => {
            const { jetton } = await launch();
            await buy(jetton, alice, toNano('1'));
            const held = await balanceOf(jetton, alice.address);
            const w = await walletOf(jetton, alice.address);
            const res = await w.send(alice.getSender(), { value: SELL_VALUE }, {
                $$type: 'JettonBurn', queryId: 0n, amount: held, responseDestination: alice.address,
                customPayload: beginCell().storeUint(0xdeadbeef, 32).storeCoins(0).endCell(),
            });
            expect(res.transactions).toHaveTransaction({ to: jetton.address, success: false, exitCode: JE['Unknown burn payload'] });
            expect(await balanceOf(jetton, alice.address)).toBe(held);
        });
    });

    // ── Access control ─────────────────────────────────────────────────────
    describe('access control', () => {
        it('a forged burn notification cannot withdraw TON', async () => {
            const { jetton } = await launch();
            await buy(jetton, alice, toNano('100'));
            const reserve = (await curve(jetton)).realTonRaised;
            const res = await jetton.send(mallory.getSender(), { value: toNano('0.2') }, {
                $$type: 'JettonBurnNotification', queryId: 0n, amount: 10n ** 17n, sender: mallory.address,
                responseDestination: mallory.address,
                customPayload: beginCell().storeUint(SELL_PAYLOAD_OP, 32).storeCoins(0).endCell(),
            });
            expect(res.transactions).toHaveTransaction({ to: jetton.address, success: false, exitCode: JE['Invalid sender'] });
            expect((await curve(jetton)).realTonRaised).toBe(reserve);
            await expectSolvent(jetton);
        });

        it('a forged burn notification naming a real holder still fails', async () => {
            const { jetton } = await launch();
            await buy(jetton, alice, toNano('10'));
            const res = await jetton.send(mallory.getSender(), { value: toNano('0.2') }, {
                $$type: 'JettonBurnNotification', queryId: 0n, amount: 1n, sender: alice.address,
                responseDestination: mallory.address,
                customPayload: beginCell().storeUint(SELL_PAYLOAD_OP, 32).storeCoins(0).endCell(),
            });
            expect(res.transactions).toHaveTransaction({ to: jetton.address, success: false, exitCode: JE['Invalid sender'] });
        });

        it('nobody can mint by sending an internal transfer to a wallet', async () => {
            const { jetton } = await launch();
            await buy(jetton, alice, toNano('1'));
            const w = await walletOf(jetton, alice.address);
            const held = await balanceOf(jetton, alice.address);
            const res = await w.send(mallory.getSender(), { value: toNano('0.2') }, {
                $$type: 'JettonTransferInternal', queryId: 0n, amount: 10n ** 15n, sender: mallory.address,
                responseDestination: mallory.address, forwardTonAmount: 0n, forwardPayload: beginCell().storeBit(false).asSlice(),
            });
            expect(res.transactions).toHaveTransaction({ to: w.address, success: false, exitCode: WE['Invalid sender'] });
            expect(await balanceOf(jetton, alice.address)).toBe(held);
        });

        it("nobody can move or burn someone else's jettons", async () => {
            const { jetton } = await launch();
            await buy(jetton, alice, toNano('1'));
            const w = await walletOf(jetton, alice.address);
            const held = await balanceOf(jetton, alice.address);
            const transfer = await w.send(mallory.getSender(), { value: toNano('0.2') }, {
                $$type: 'JettonTransfer', queryId: 0n, amount: held, destination: mallory.address, responseDestination: mallory.address,
                customPayload: null, forwardTonAmount: 0n, forwardPayload: beginCell().storeBit(false).asSlice(),
            });
            expect(transfer.transactions).toHaveTransaction({ to: w.address, success: false, exitCode: WE['Invalid sender'] });
            const burn = await mallory.send({ to: w.address, value: SELL_VALUE, body: buildSellBody(held, 0n, mallory.address) });
            expect(burn.transactions).toHaveTransaction({ to: w.address, success: false, exitCode: WE['Invalid sender'] });
            expect(await balanceOf(jetton, alice.address)).toBe(held);
        });

        it('nobody can force graduation or migration early', async () => {
            const { jetton } = await launch();
            await buy(jetton, alice, toNano('100'));
            const res = await jetton.send(mallory.getSender(), { value: MIGRATE_GAS }, { $$type: 'Migrate', queryId: 0n });
            expect(res.transactions).toHaveTransaction({ to: jetton.address, success: false, exitCode: JE['Not graduated'] });
            expect((await curve(jetton)).graduated).toBe(false);
        });

        it('the treasury and liquidity manager are fixed at launch', async () => {
            const { jetton } = await launch();
            // No message type exists that changes them; a second setup is refunded.
            await launch(1n);
            const s = await curve(jetton);
            expect(s.treasury).toEqualAddress(treasury.address);
            expect(s.liquidityManager).toEqualAddress(liquidityManager.address);
            expect(s.dex.router).toEqualAddress(stonRouter.address);
        });
    });

    // ── Referrals ──────────────────────────────────────────────────────────
    describe('referral', () => {
        let referrer: SandboxContract<TreasuryContract>;
        beforeEach(async () => {
            referrer = await blockchain.treasury('referrer');
        });

        const cases = ['0.2', '1', '7.77', '1000'];
        it.each(cases)('buy of %s TON with a referrer pays 60/20/20 from the platform share', async (amount) => {
            const { jetton } = await launch();
            const tonAmount = toNano(amount);
            const f = referralSplit(tonAmount);
            expect(f.referrerFee).toBeGreaterThan(0n);
            expect(f.creatorFee + f.platformFee + f.referrerFee).toBe(f.fee);
            expect(f.creatorFee).toBe(feeSplit(tonAmount).creatorFee);

            const res = await buy(jetton, alice, tonAmount, 0n, BUY_GAS, referrer.address);
            expect(res.transactions).toHaveTransaction({ from: jetton.address, to: creator.address, value: f.creatorFee });
            expect(res.transactions).toHaveTransaction({ from: jetton.address, to: treasury.address, value: f.platformFee });
            expect(res.transactions).toHaveTransaction({ from: jetton.address, to: referrer.address, value: f.referrerFee, success: true });
            const s = await curve(jetton);
            expect(s.totalCreatorFees).toBe(f.creatorFee);
            expect(s.totalPlatformFees).toBe(f.platformFee);
            expect(s.totalReferrerFees).toBe(f.referrerFee);
            expect(s.realTonRaised).toBe(tonAmount - f.fee);
            await expectSolvent(jetton);
        });

        it('mints the same tokens with or without a referrer', async () => {
            const a = await launch(1n);
            const b = await launch(2n);
            await buy(a.jetton, alice, toNano('3'));
            await buy(b.jetton, alice, toNano('3'), 0n, BUY_GAS, referrer.address);
            expect(await balanceOf(b.jetton, alice.address)).toBe(await balanceOf(a.jetton, alice.address));
        });

        it('keeps a dust referral cut with the platform instead of sending it', async () => {
            const { jetton } = await launch();
            const tonAmount = MIN_TRADE; // fee 0.0002 TON, 20% = 0.00004 TON < dust
            expect(referralSplit(tonAmount).referrerFee).toBe(0n);
            const res = await buy(jetton, alice, tonAmount, 0n, BUY_GAS, referrer.address);
            expect(res.transactions).not.toHaveTransaction({ from: jetton.address, to: referrer.address });
            expect(res.transactions).toHaveTransaction({ from: jetton.address, to: treasury.address, value: feeSplit(tonAmount).platformFee });
            expect((await curve(jetton)).totalReferrerFees).toBe(0n);
        });

        it('pays the first referral exactly at the dust threshold', async () => {
            const { jetton } = await launch();
            // fee = 0.0025 TON → 20% = 0.0005 TON = REFERRAL_DUST
            const tonAmount = toNano('0.125');
            expect(referralSplit(tonAmount).referrerFee).toBe(REFERRAL_DUST);
            const res = await buy(jetton, alice, tonAmount, 0n, BUY_GAS, referrer.address);
            expect(res.transactions).toHaveTransaction({ from: jetton.address, to: referrer.address, value: REFERRAL_DUST });
            const below = await buy(jetton, alice, toNano('0.12'), 0n, BUY_GAS, referrer.address);
            expect(below.transactions).not.toHaveTransaction({ from: jetton.address, to: referrer.address });
        });

        it('ignores self-referral', async () => {
            const { jetton } = await launch();
            const res = await buy(jetton, alice, toNano('1'), 0n, BUY_GAS, alice.address);
            expect(res.transactions).toHaveTransaction({ from: jetton.address, to: treasury.address, value: feeSplit(toNano('1')).platformFee });
            expect((await curve(jetton)).totalReferrerFees).toBe(0n);
        });

        it('a referrer that cannot accept TON does not block the buy', async () => {
            const { jetton } = await launch();
            // An address with no contract: the non-bouncing payout just lands there.
            const nowhere = new Address(0, Buffer.alloc(32, 7));
            const res = await buy(jetton, alice, toNano('1'), 0n, BUY_GAS, nowhere);
            expect(res.transactions).toHaveTransaction({ from: alice.address, to: jetton.address, success: true });
            expect(await balanceOf(jetton, alice.address)).toBeGreaterThan(0n);
            await expectSolvent(jetton);
        });

        it('sells never pay a referrer and keep 60/40', async () => {
            const { jetton } = await launch();
            await buy(jetton, alice, toNano('5'), 0n, BUY_GAS, referrer.address);
            const held = await balanceOf(jetton, alice.address);
            const q = expectedSell(await curve(jetton), held);
            const res = await sell(jetton, alice, held);
            expect(res.transactions).not.toHaveTransaction({ from: jetton.address, to: referrer.address });
            expect(res.transactions).toHaveTransaction({ from: jetton.address, to: treasury.address, value: q.platformFee });
        });

        it('the mint cannot bounce at the minimum attached gas, even with a referral payout', async () => {
            const { jetton } = await launch();
            const res = await buy(jetton, alice, toNano('1'), 0n, BUY_GAS, referrer.address);
            const walletAddr = (await walletOf(jetton, alice.address)).address;
            expect(res.transactions).toHaveTransaction({ from: jetton.address, to: walletAddr, deploy: true, success: true });
            expect(res.transactions).not.toHaveTransaction({ from: walletAddr, to: jetton.address, inMessageBounced: true });
        });
    });

    // ── Fee maths ──────────────────────────────────────────────────────────
    describe('fees', () => {
        const cases = ['0.01', '0.012345678', '0.333333333', '1', '7.77', '99.999999999', '1000'];
        it.each(cases)('buy of %s TON pays ceil(2%%) split 60/40 exactly', async (amount) => {
            const { jetton } = await launch();
            const tonAmount = toNano(amount);
            const f = feeSplit(tonAmount);
            expect(f.creatorFee + f.platformFee).toBe(f.fee);
            expect(f.fee * 10000n).toBeGreaterThanOrEqual(tonAmount * 200n);
            expect(f.fee * 10000n - tonAmount * 200n).toBeLessThan(10000n);

            const res = await buy(jetton, alice, tonAmount);
            expect(res.transactions).toHaveTransaction({ from: jetton.address, to: creator.address, value: f.creatorFee });
            expect(res.transactions).toHaveTransaction({ from: jetton.address, to: treasury.address, value: f.platformFee });
            const s = await curve(jetton);
            expect(s.totalCreatorFees).toBe(f.creatorFee);
            expect(s.totalPlatformFees).toBe(f.platformFee);
            expect(s.realTonRaised).toBe(tonAmount - f.fee);
        });

        it('fees are never zero on the smallest allowed trade', async () => {
            const f = feeSplit(MIN_TRADE);
            expect(f.creatorFee).toBeGreaterThan(0n);
            expect(f.platformFee).toBeGreaterThan(0n);
        });

        it('repeated random trades never leak value and totals add up', async () => {
            const { jetton } = await launch();
            let rng = 12345;
            const rand = () => ((rng = (rng * 1103515245 + 12345) % 2 ** 31) / 2 ** 31);
            let creatorSum = 0n;
            let platformSum = 0n;
            let referrerSum = 0n;
            for (let i = 0; i < 40; i++) {
                const trader = i % 2 === 0 ? alice : bob;
                const held = await balanceOf(jetton, trader.address);
                if (held > 0n && rand() < 0.45) {
                    const amount = (held * BigInt(Math.floor(rand() * 1000) + 1)) / 1000n;
                    const q = expectedSell(await curve(jetton), amount);
                    await sell(jetton, trader, amount);
                    creatorSum += q.creatorFee;
                    platformSum += q.platformFee;
                } else {
                    const tonAmount = MIN_TRADE + BigInt(Math.floor(rand() * 20e9));
                    const referred = rand() < 0.5;
                    const f = referred ? referralSplit(tonAmount) : { ...feeSplit(tonAmount), referrerFee: 0n };
                    await buy(jetton, trader, tonAmount, 0n, BUY_GAS, referred ? mallory.address : null);
                    creatorSum += f.creatorFee;
                    platformSum += f.platformFee;
                    referrerSum += f.referrerFee;
                }
                await expectSolvent(jetton);
            }
            const s = await curve(jetton);
            expect(s.totalCreatorFees).toBe(creatorSum);
            expect(s.totalPlatformFees).toBe(platformSum);
            expect(s.totalReferrerFees).toBe(referrerSum);

            // Everyone exits: the reserve covers every holder.
            for (const trader of [alice, bob]) {
                const held = await balanceOf(jetton, trader.address);
                if (held > 0n) await sell(jetton, trader, held);
                expect(await balanceOf(jetton, trader.address)).toBe(0n);
            }
            const end = await curve(jetton);
            expect(end.totalSupply).toBe(0n);
            // Rounding leaves dust in the pool, never a deficit.
            expect(end.realTonRaised).toBeGreaterThanOrEqual(0n);
            expect(end.realTonRaised).toBeLessThan(1000n);
            await expectSolvent(jetton);
        });
    });

    // ── Transfers ──────────────────────────────────────────────────────────
    describe('jetton transfers', () => {
        it('holders can transfer and the recipient can sell', async () => {
            const { jetton } = await launch();
            await buy(jetton, alice, toNano('10'));
            const held = await balanceOf(jetton, alice.address);
            const w = await walletOf(jetton, alice.address);
            const res = await w.send(alice.getSender(), { value: toNano('0.2') }, {
                $$type: 'JettonTransfer', queryId: 3n, amount: held / 2n, destination: bob.address, responseDestination: alice.address,
                customPayload: null, forwardTonAmount: toNano('0.01'), forwardPayload: beginCell().storeBit(false).asSlice(),
            });
            expect(res.transactions).toHaveTransaction({ to: bob.address, op: 0x7362d09c });
            expect(await balanceOf(jetton, bob.address)).toBe(held / 2n);
            await sell(jetton, bob, held / 2n);
            expect(await balanceOf(jetton, bob.address)).toBe(0n);
            await expectSolvent(jetton);
        });

        it('wallet data and TEP-89 discovery agree with the minter', async () => {
            const { jetton } = await launch();
            await buy(jetton, alice, toNano('1'));
            const w = await walletOf(jetton, alice.address);
            const data = await w.getGetWalletData();
            expect(data.owner).toEqualAddress(alice.address);
            expect(data.minter).toEqualAddress(jetton.address);
            expect((await jetton.getGetJettonData()).walletCode.equals(data.code)).toBe(true);

            const res = await jetton.send(bob.getSender(), { value: toNano('0.05') }, {
                $$type: 'ProvideWalletAddress', queryId: 0n, ownerAddress: alice.address, includeAddress: true,
            });
            const reply = findTransaction(res.transactions, { from: jetton.address, to: bob.address, op: 0xd1735400 });
            expect(reply).toBeDefined();
            const body = reply!.inMessage!.body.beginParse();
            body.skip(32 + 64);
            expect(body.loadAddress()).toEqualAddress(w.address);
        });
    });

    // ── STON.fi router wallet guard (ADR-010) ──────────────────────────────
    // The router's own wallet for a token is closed until the token contract mints
    // the graduation liquidity into it, and refuses third-party liquidity for a
    // short time after. Nobody can therefore create or seed the pool before the curve.
    describe('router wallet guard', () => {
        const provideLp = beginCell().storeUint(STON_PROVIDE_LP_OP, 32).storeUint(0, 64).endCell();
        const swap = beginCell().storeUint(STON_SWAP_OP, 32).storeUint(0, 64).endCell();
        const inRef = (cell: Cell, either = true) => beginCell().storeBit(either).storeRef(cell).asSlice();
        const noPayload = () => beginCell().storeBit(false).asSlice();

        async function transfer(
            jetton: SandboxContract<LaunchpadJetton>,
            from: SandboxContract<TreasuryContract>,
            to: Address,
            amount: bigint,
            forwardPayload: Slice,
        ) {
            const w = await walletOf(jetton, from.address);
            return w.send(from.getSender(), { value: toNano('0.3') }, {
                $$type: 'JettonTransfer', queryId: 5n, amount, destination: to, responseDestination: from.address,
                customPayload: null, forwardTonAmount: toNano('0.05'), forwardPayload,
            });
        }

        async function guardOf(jetton: SandboxContract<LaunchpadJetton>, who: Address) {
            return (await walletOf(jetton, who)).getGetDexGuard();
        }

        async function isActive(address: Address) {
            return (await blockchain.getContract(address)).accountState?.type === 'active';
        }

        /**
         * A refused deposit can still leave an account behind: TON activates an account
         * from the StateInit of its first message even when that transaction fails.
         * So "closed" is not "no contract there": it is no tokens, and a guard that
         * still reads DEX_CLOSED.
         */
        async function expectClosedAndEmpty(jetton: SandboxContract<LaunchpadJetton>) {
            const routerWallet = await jetton.getGetWalletAddress(stonRouter.address);
            expect(await balanceOf(jetton, stonRouter.address)).toBe(0n);
            if (await isActive(routerWallet)) expect(await guardOf(jetton, stonRouter.address)).toBe(DEX_CLOSED);
        }

        /** Launches, lets bob hold some tokens, then graduates (which migrates) at a fixed time. */
        async function migrated() {
            const { jetton } = await launch();
            await buy(jetton, bob, toNano('5'));
            const at = Math.floor(Date.now() / 1000);
            blockchain.now = at;
            await raiseTo(jetton, GRADUATION_TARGET);
            const routerWallet = await jetton.getGetWalletAddress(stonRouter.address);
            return { jetton, at, routerWallet, seeded: await balanceOf(jetton, stonRouter.address) };
        }

        it('before graduation the router cannot receive the token at all, and the sender loses nothing but fees', async () => {
            const { jetton } = await launch();
            await buy(jetton, alice, toNano('10'));
            const held = await balanceOf(jetton, alice.address);
            const routerWallet = await jetton.getGetWalletAddress(stonRouter.address);
            const aliceWallet = await walletOf(jetton, alice.address);
            const aliceTon = await tonBalance(alice.address);
            const walletTon = await tonBalance(aliceWallet.address);

            for (const payload of [inRef(provideLp), inRef(provideLp, false), inRef(swap), noPayload()]) {
                const res = await transfer(jetton, alice, stonRouter.address, held / 4n, payload);
                expect(res.transactions).toHaveTransaction({
                    from: aliceWallet.address, to: routerWallet, success: false, exitCode: WE['DEX closed until graduation'],
                });
                expect(res.transactions).not.toHaveTransaction({ to: stonRouter.address });
                expect(res.transactions).toHaveTransaction({ from: aliceWallet.address, to: alice.address, op: OP.excesses });
            }
            expect(await balanceOf(jetton, alice.address)).toBe(held);
            await expectClosedAndEmpty(jetton);
            expect(aliceTon - (await tonBalance(alice.address))).toBeLessThan(toNano('0.08'));
            expect(await tonBalance(aliceWallet.address)).toBeLessThanOrEqual(walletTon);
        });

        it('stays closed right up to the graduating buy', async () => {
            const { jetton } = await launch();
            await buy(jetton, bob, toNano('5'));
            await raiseTo(jetton, GRADUATION_TARGET - toNano('1'));
            const routerWallet = await jetton.getGetWalletAddress(stonRouter.address);
            const res = await transfer(jetton, bob, stonRouter.address, 10n, inRef(swap));
            expect(res.transactions).toHaveTransaction({ to: routerWallet, success: false, exitCode: WE['DEX closed until graduation'] });
            await expectClosedAndEmpty(jetton);
        });

        it('a refused deposit does not get in the way of the graduation mint', async () => {
            const { jetton } = await launch();
            await buy(jetton, bob, toNano('5'));
            const routerWallet = await jetton.getGetWalletAddress(stonRouter.address);
            // The refused attempts leave the wallet account behind, still closed and empty.
            await transfer(jetton, bob, stonRouter.address, 10n, inRef(provideLp));
            await raiseTo(jetton, GRADUATION_TARGET - toNano('10'));
            await transfer(jetton, bob, stonRouter.address, 10n, inRef(provideLp));
            await expectClosedAndEmpty(jetton);

            const at = Math.floor(Date.now() / 1000);
            blockchain.now = at;
            const pre = await curve(jetton);
            const gross = tonForNetAmount(GRADUATION_TARGET - pre.realTonRaised);
            const tokenLiquidity = pre.virtualTokens - (await jetton.getQuoteBuy(gross)).tokensOut;
            const res = await buy(jetton, alice, gross);
            expect(res.transactions).toHaveTransaction({ from: jetton.address, to: routerWallet, success: true });
            expect(res.transactions).toHaveTransaction({ from: routerWallet, to: stonRouter.address, op: OP.transferNotification });
            expect(await balanceOf(jetton, stonRouter.address)).toBe(tokenLiquidity);
            expect(await guardOf(jetton, stonRouter.address)).toBe(BigInt(at + DEX_LP_GUARD));
        });

        it('ordinary wallets are never guarded', async () => {
            const { jetton } = await launch();
            await buy(jetton, alice, toNano('10'));
            const held = await balanceOf(jetton, alice.address);
            expect(await guardOf(jetton, alice.address)).toBe(0n);
            // Even a payload that looks like a liquidity deposit moves freely between holders.
            const res = await transfer(jetton, alice, bob.address, held / 2n, inRef(provideLp));
            expect(res.transactions).toHaveTransaction({ to: bob.address, op: OP.transferNotification });
            expect(await balanceOf(jetton, bob.address)).toBe(held / 2n);
            expect(await guardOf(jetton, bob.address)).toBe(0n);
            // The pTON wallet's address is not the router: its wallet is an ordinary one too.
            await transfer(jetton, alice, ptonWallet.address, 1n, inRef(provideLp));
            expect(await balanceOf(jetton, ptonWallet.address)).toBe(1n);
            expect(await guardOf(jetton, ptonWallet.address)).toBe(0n);
        });

        it('migration opens it: trades at once, third-party liquidity only after the guard time', async () => {
            const { jetton, at, routerWallet, seeded } = await migrated();
            const bobWallet = await walletOf(jetton, bob.address);
            const held = await balanceOf(jetton, bob.address);
            expect(seeded).toBeGreaterThan(0n);
            expect(await guardOf(jetton, stonRouter.address)).toBe(BigInt(at + DEX_LP_GUARD));

            // A sell on the DEX (swap) passes immediately and reaches the router with the real sender.
            blockchain.now = at + 1;
            const sold = await transfer(jetton, bob, stonRouter.address, 100n, inRef(swap));
            const note = findTransaction(sold.transactions, { from: routerWallet, to: stonRouter.address, op: OP.transferNotification });
            expect(note).toBeDefined();
            const n = note!.inMessage!.body.beginParse();
            n.skip(32 + 64);
            expect(n.loadCoins()).toBe(100n);
            expect(n.loadAddress()).toEqualAddress(bob.address);
            expect(await balanceOf(jetton, stonRouter.address)).toBe(seeded + 100n);

            // A liquidity deposit is refused while the guard is on, however the payload is wrapped.
            for (const now of [at + 1, at + DEX_LP_GUARD - 1]) {
                blockchain.now = now;
                for (const payload of [inRef(provideLp), inRef(provideLp, false)]) {
                    const res = await transfer(jetton, bob, stonRouter.address, 50n, payload);
                    expect(res.transactions).toHaveTransaction({
                        from: bobWallet.address, to: routerWallet, success: false, exitCode: WE['DEX liquidity not open yet'],
                    });
                    expect(res.transactions).not.toHaveTransaction({ from: routerWallet, to: stonRouter.address });
                    expect(res.transactions).toHaveTransaction({ from: bobWallet.address, to: bob.address, op: OP.excesses });
                }
            }
            expect(await balanceOf(jetton, stonRouter.address)).toBe(seeded + 100n);
            expect(await balanceOf(jetton, bob.address)).toBe(held - 100n);

            // From the guard time on anyone can add liquidity, and the guard value never moves again.
            blockchain.now = at + DEX_LP_GUARD;
            const later = await transfer(jetton, bob, stonRouter.address, 50n, inRef(provideLp));
            expect(later.transactions).toHaveTransaction({ from: routerWallet, to: stonRouter.address, op: OP.transferNotification });
            expect(await balanceOf(jetton, stonRouter.address)).toBe(seeded + 150n);
            expect(await guardOf(jetton, stonRouter.address)).toBe(BigInt(at + DEX_LP_GUARD));
        });

        it('looks exactly where the router looks: the first reference of the payload', async () => {
            const { jetton, at, routerWallet, seeded } = await migrated();
            blockchain.now = at + 1;
            const refused = (res: Awaited<ReturnType<typeof transfer>>) =>
                expect(res.transactions).toHaveTransaction({ to: routerWallet, success: false, exitCode: WE['DEX liquidity not open yet'] });

            // provide_lp in the first reference, with other references after it: refused.
            refused(await transfer(jetton, bob, stonRouter.address, 1n, beginCell().storeBit(true).storeRef(provideLp).storeRef(swap).asSlice()));
            // The router ignores inline bits, a short first reference and later references: it refunds
            // such a deposit instead of adding liquidity, so the wallet lets them through.
            const harmless = [
                beginCell().storeBit(false).storeUint(STON_PROVIDE_LP_OP, 32).asSlice(),
                inRef(beginCell().storeUint(STON_PROVIDE_LP_OP >>> 1, 31).endCell()),
                beginCell().storeBit(true).storeRef(swap).storeRef(provideLp).asSlice(),
            ];
            for (const payload of harmless) await transfer(jetton, bob, stonRouter.address, 1n, payload);
            expect(await balanceOf(jetton, stonRouter.address)).toBe(seeded + BigInt(harmless.length));
        });

        it('never stops the router from paying out', async () => {
            const { jetton, at, seeded } = await migrated();
            blockchain.now = at + 1;
            const routerOwnWallet = await walletOf(jetton, stonRouter.address);
            const before = await balanceOf(jetton, alice.address);
            await routerOwnWallet.send(stonRouter.getSender(), { value: toNano('0.2') }, {
                $$type: 'JettonTransfer', queryId: 0n, amount: 1000n, destination: alice.address, responseDestination: null,
                customPayload: null, forwardTonAmount: 0n, forwardPayload: noPayload(),
            });
            expect(await balanceOf(jetton, alice.address)).toBe(before + 1000n);
            expect(await balanceOf(jetton, stonRouter.address)).toBe(seeded - 1000n);
        });

        it('only the token contract can open it', async () => {
            const { jetton } = await launch();
            await buy(jetton, alice, toNano('1'));
            const routerWallet = await jetton.getGetWalletAddress(stonRouter.address);
            const init = await JettonWallet.fromInit(stonRouter.address, jetton.address, stonRouter.address);
            expect(init.address).toEqualAddress(routerWallet);
            // Mallory deploys the router's wallet herself with a mint that claims to come from the token contract.
            const res = await mallory.send({
                to: routerWallet, value: toNano('0.2'), init: init.init,
                body: beginCell().store(storeJettonTransferInternal({
                    $$type: 'JettonTransferInternal', queryId: 0n, amount: 10n ** 15n, sender: jetton.address,
                    responseDestination: mallory.address, forwardTonAmount: 0n, forwardPayload: noPayload(),
                })).endCell(),
            });
            expect(res.transactions).toHaveTransaction({ to: routerWallet, success: false, exitCode: WE['Invalid sender'] });
            await expectClosedAndEmpty(jetton);
            // And the wallet she left behind still refuses everything.
            const again = await transfer(jetton, alice, stonRouter.address, 1n, inRef(swap));
            expect(again.transactions).toHaveTransaction({ to: routerWallet, success: false, exitCode: WE['DEX closed until graduation'] });
        });

        it('wallet addresses depend on the router, and the client derivation matches the token contract', async () => {
            const { jetton } = await launch();
            for (const who of [alice.address, stonRouter.address, jetton.address]) {
                const onChain = await jetton.getGetWalletAddress(who);
                expect((await JettonWallet.fromInit(who, jetton.address, stonRouter.address)).address).toEqualAddress(onChain);
                expect((await JettonWallet.fromInit(who, jetton.address, mallory.address)).address).not.toEqualAddress(onChain);
            }
        });
    });

    // ── Graduation ─────────────────────────────────────────────────────────
    describe('graduation', () => {
        it('does not graduate one nanoton below the target', async () => {
            const { jetton } = await launch();
            await raiseTo(jetton, GRADUATION_TARGET - 1n).catch(async () => {
                // If no gross amount nets exactly target-1, land just below instead.
                await buy(jetton, alice, tonForNetAmount(GRADUATION_TARGET - 50n) - 1n);
            });
            const s = await curve(jetton);
            expect(s.realTonRaised).toBeLessThan(GRADUATION_TARGET);
            expect(s.graduated).toBe(false);
            expect(s.progressBps).toBe(9999n);
            const res = await buy(jetton, bob, toNano('0.01'));
            expect(res.transactions).toHaveTransaction({ to: jetton.address, success: true });
        });

        it('graduates exactly at the target, once, and closes the curve', async () => {
            const { jetton } = await launch();
            await buy(jetton, bob, toNano('5'));
            const res = await raiseTo(jetton, GRADUATION_TARGET);
            expect(res.transactions).toHaveTransaction({ to: jetton.address, success: true });
            const s = await curve(jetton);
            expect(s.graduated).toBe(true);
            // The same buy moved the reserve to STON.fi: nothing is left to migrate by hand.
            expect(s.migrated).toBe(true);
            expect(s.realTonRaised).toBe(0n);
            expect(s.totalSupply).toBe(TOTAL_SUPPLY_NANO);
            expect(s.progressBps).toBe(10000n);
            expect(await tonBalance(jetton.address)).toBeLessThanOrEqual(MINTER_MIN_STORAGE + toNano('0.01'));

            const late = await buy(jetton, alice, toNano('1'));
            expect(late.transactions).toHaveTransaction({ to: jetton.address, success: false, exitCode: JE['Curve graduated'] });

            const held = await balanceOf(jetton, bob.address);
            const lateSell = await sell(jetton, bob, held);
            expect(lateSell.transactions).toHaveTransaction({ to: jetton.address, success: false, exitCode: JE['Curve graduated'] });
            expect(await balanceOf(jetton, bob.address)).toBe(held);
        });

        it('graduates when a buy overshoots the target', async () => {
            const { jetton } = await launch();
            const res = await buy(jetton, alice, toNano('2000'));
            const s = await curve(jetton);
            expect(s.graduated).toBe(true);
            expect(s.migrated).toBe(true);
            // All of the overshoot goes into the pool with the rest of the reserve.
            const net = toNano('2000') - feeSplit(toNano('2000')).fee;
            const tonLeg = findTransaction(res.transactions, { from: jetton.address, to: ptonWallet.address, success: true });
            expect(tonLeg).toBeDefined();
            const m = tonLeg!.inMessage!;
            expect(m.info.type === 'internal' && m.info.value.coins).toBe(net - DEX_MIGRATION_COST + DEX_TON_SIDE_FWD + DEX_PTON_GAS);
            expect(s.totalSupply).toBe(TOTAL_SUPPLY_NANO);
        });

        /** Parses a STON.fi v2 provide_lp body (layout of @ston-fi/sdk RouterV2_1). */
        function parseProvideLp(cell: Cell) {
            const p = cell.beginParse();
            const op = p.loadUint(32);
            const otherRouterWallet = p.loadAddress();
            const refund = p.loadAddress();
            const excesses = p.loadAddress();
            const deadline = p.loadUintBig(64);
            const extra = p.loadRef().beginParse();
            const minLp = extra.loadCoins();
            const receiver = extra.loadAddress();
            const bothPositive = extra.loadUint(1);
            const customFwd = extra.loadCoins();
            const custom = extra.loadMaybeRef();
            return { op, otherRouterWallet, refund, excesses, deadline, minLp, receiver, bothPositive, customFwd, custom };
        }

        /** Raises the curve close to the target, then mallory's buy (queryId 9) graduates it. */
        async function graduateAndMigrate() {
            const { jetton } = await launch();
            await raiseTo(jetton, GRADUATION_TARGET - toNano('10'));
            const pre = await curve(jetton);
            const gross = tonForNetAmount(GRADUATION_TARGET - pre.realTonRaised);
            const q = await jetton.getQuoteBuy(gross);
            // The curve as the migration sees it: target reached, mallory's tokens already out.
            const before = { realTonRaised: GRADUATION_TARGET, virtualTokens: pre.virtualTokens - q.tokensOut };
            const lmBefore = await tonBalance(liquidityManager.address);
            const malloryBefore = await tonBalance(mallory.address);
            const migratedAt = Math.floor(Date.now() / 1000);
            blockchain.now = migratedAt;
            const res = await jetton.send(mallory.getSender(), { value: gross + BUY_GAS },
                { $$type: 'Buy', queryId: 9n, tonAmount: gross, minTokensOut: q.tokensOut, referrer: null });
            return { jetton, before, lmBefore, res, migratedAt, gross, tokensOut: q.tokensOut, malloryBefore };
        }

        it('seeds STON.fi straight from the curve, exactly once, with nobody holding the liquidity', async () => {
            const { jetton, before, lmBefore, res, migratedAt, tokensOut } = await graduateAndMigrate();
            const tonLiquidity = before.realTonRaised - DEX_MIGRATION_COST;
            const tokenLiquidity = before.virtualTokens;
            const lpFloor = expectedMinLpOut(tonLiquidity, tokenLiquidity);
            const routerJettonWallet = await jetton.getGetWalletAddress(stonRouter.address);

            // TON leg: pTON ton_transfer with the curve reserve to the router's pTON wallet.
            const tonLeg = findTransaction(res.transactions, { from: jetton.address, to: ptonWallet.address, success: true });
            expect(tonLeg).toBeDefined();
            const tonMsg = tonLeg!.inMessage!;
            expect(tonMsg.info.type === 'internal' && tonMsg.info.value.coins).toBe(tonLiquidity + DEX_TON_SIDE_FWD + DEX_PTON_GAS);
            const t = tonMsg.body.beginParse();
            expect(t.loadUint(32)).toBe(PTON_TON_TRANSFER_OP);
            expect(t.loadUintBig(64)).toBe(9n);
            expect(t.loadCoins()).toBe(tonLiquidity);
            expect(t.loadAddress()).toEqualAddress(liquidityManager.address);
            expect(t.loadBit()).toBe(true);
            const tonLp = parseProvideLp(t.loadRef());
            expect(tonLp.op).toBe(STON_PROVIDE_LP_OP);
            expect(tonLp.otherRouterWallet).toEqualAddress(routerJettonWallet);

            // Jetton leg: the remaining supply minted to the router, notification carries provide_lp.
            expect(await balanceOf(jetton, stonRouter.address)).toBe(tokenLiquidity);
            const note = findTransaction(res.transactions, { from: routerJettonWallet, to: stonRouter.address, op: 0x7362d09c, success: true });
            expect(note).toBeDefined();
            const nm = note!.inMessage!;
            expect(nm.info.type === 'internal' && nm.info.value.coins).toBe(DEX_JETTON_SIDE_FWD);
            const n = nm.body.beginParse();
            n.loadUint(32);
            expect(n.loadUintBig(64)).toBe(9n);
            expect(n.loadCoins()).toBe(tokenLiquidity);
            expect(n.loadAddress()).toEqualAddress(jetton.address);
            expect(n.loadBit()).toBe(true);
            const jetLp = parseProvideLp(n.loadRef());
            expect(jetLp.otherRouterWallet).toEqualAddress(ptonWallet.address);

            // Both legs name the same pairing terms; LP goes to the zero address.
            for (const lp of [tonLp, jetLp]) {
                expect(lp.op).toBe(STON_PROVIDE_LP_OP);
                expect(lp.refund).toEqualAddress(liquidityManager.address);
                expect(lp.excesses).toEqualAddress(treasury.address);
                expect(lp.minLp).toBe(lpFloor);
                expect(lp.receiver).toEqualAddress(new Address(0, Buffer.alloc(32)));
                expect(lp.bothPositive).toBe(1);
                expect(lp.customFwd).toBe(0n);
                expect(lp.custom).toBeNull();
                // A day, not minutes: a leg that reaches the router after the deadline is refunded on
                // its own, and the other leg would then wait in an LP account nobody can operate.
                expect(lp.deadline).toBe(BigInt(migratedAt + DEX_DEADLINE));
            }
            expect(DEX_DEADLINE).toBeGreaterThanOrEqual(86400);

            // The liquidity manager receives nothing on the happy path.
            expect(res.transactions).not.toHaveTransaction({ from: jetton.address, to: liquidityManager.address });
            expect(await tonBalance(liquidityManager.address)).toBe(lmBefore);
            expect(await balanceOf(jetton, liquidityManager.address)).toBe(0n);

            const after = await curve(jetton);
            expect(after.migrated).toBe(true);
            expect(after.realTonRaised).toBe(0n);
            expect(after.totalSupply).toBe(TOTAL_SUPPLY_NANO);
            expect((await jetton.getGetJettonData()).mintable).toBe(false);
            expect(await tonBalance(jetton.address)).toBeLessThanOrEqual(MINTER_MIN_STORAGE + toNano('0.01'));
            // The graduating buyer gets exactly the quoted tokens, and the change comes back to them.
            expect(await balanceOf(jetton, mallory.address)).toBe(tokensOut);
            expect(res.transactions).toHaveTransaction({ to: mallory.address, op: OP.excesses });
            // The fallback Migrate message has nothing left to do.

            const again = await jetton.send(mallory.getSender(), { value: MIGRATE_GAS }, { $$type: 'Migrate', queryId: 0n });
            expect(again.transactions).toHaveTransaction({ to: jetton.address, success: false, exitCode: JE['Already migrated'] });
        });

        it('sets min_lp_out to 99% of what a fresh pool mints', async () => {
            const { before, res } = await graduateAndMigrate();
            const tonLiquidity = before.realTonRaised - DEX_MIGRATION_COST;
            const tonLeg = findTransaction(res.transactions, { to: ptonWallet.address })!;
            const t = tonLeg.inMessage!.body.beginParse();
            t.skip(32 + 64); t.loadCoins(); t.loadAddress(); t.loadBit();
            const lp = parseProvideLp(t.loadRef());
            const fresh = isqrt(tonLiquidity * before.virtualTokens);
            expect(lp.minLp).toBe((fresh * 9900n) / 10000n);
            expect(lp.minLp).toBeGreaterThan(0n);
        });

        it('the graduating buy needs no extra TON: the usual buy gas covers the migration', async () => {
            const { res, gross, malloryBefore } = await graduateAndMigrate();
            for (const tx of res.transactions) {
                if (tx.description.type === 'generic' && tx.description.aborted) {
                    throw new Error('a transaction in the graduating buy aborted');
                }
            }
            const cost = malloryBefore - (await tonBalance(mallory.address)) - gross;
            expect(cost).toBeLessThan(BUY_GAS);
            console.log(`gas: graduating buy net of the trade (incl. migration, negative = DEX budget change returned) ≈ ${Number(cost) / 1e9} TON`);
        });

        it('a graduating buy that fails its slippage check changes nothing', async () => {
            const { jetton } = await launch();
            await raiseTo(jetton, GRADUATION_TARGET - toNano('10'));
            const pre = await curve(jetton);
            const gross = tonForNetAmount(GRADUATION_TARGET - pre.realTonRaised);
            const q = await jetton.getQuoteBuy(gross);
            const res = await buy(jetton, mallory, gross, q.tokensOut + 1n);
            expect(res.transactions).toHaveTransaction({ to: jetton.address, success: false, exitCode: JE['Slippage exceeded'] });
            const after = await curve(jetton);
            expect(after.graduated).toBe(false);
            expect(after.migrated).toBe(false);
            expect(after.realTonRaised).toBe(pre.realTonRaised);
            expect(res.transactions).not.toHaveTransaction({ from: jetton.address, to: ptonWallet.address });
        });

        it('a graduating buy whose sends cannot be paid is rolled back and bounces to the buyer', async () => {
            const { jetton } = await launch();
            await raiseTo(jetton, GRADUATION_TARGET - toNano('10'));
            const pre = await curve(jetton);
            // Simulate a balance that no longer covers the books, so the pTON leg
            // fails in the action phase.
            const acc = await blockchain.getContract(jetton.address);
            acc.balance = toNano('5');
            const gross = tonForNetAmount(GRADUATION_TARGET - pre.realTonRaised);
            const q = await jetton.getQuoteBuy(gross);
            const malloryBefore = await tonBalance(mallory.address);
            const res = await buy(jetton, mallory, gross, q.tokensOut);
            expect(res.transactions).toHaveTransaction({ from: mallory.address, to: jetton.address, aborted: true });
            // The buy message bounces back to the buyer with their TON.
            expect(res.transactions).toHaveTransaction({ from: jetton.address, to: mallory.address, inMessageBounced: true });
            expect(res.transactions).not.toHaveTransaction({ from: jetton.address, to: ptonWallet.address });
            const after = await curve(jetton);
            expect(after.graduated).toBe(false);
            expect(after.migrated).toBe(false);
            expect(after.realTonRaised).toBe(pre.realTonRaised);
            expect(await balanceOf(jetton, mallory.address)).toBe(0n);
            // Only gas is lost, not the buy amount.
            expect(malloryBefore - (await tonBalance(mallory.address))).toBeLessThan(toNano('0.5'));
        });

        it('if the DEX legs bounce, the liquidity falls back to the liquidity manager', async () => {
            // Misconfigured DEX: both addresses are uninitialised, so both legs bounce.
            const deadRouter = new Address(0, Buffer.alloc(32, 7));
            const deadPton = new Address(0, Buffer.alloc(32, 8));
            const badFactory = blockchain.openContract(
                await LaunchpadFactory.fromInit(owner.address, treasury.address, liquidityManager.address, {
                    $$type: 'DexConfig', router: deadRouter, ptonWallet: deadPton,
                }),
            );
            await badFactory.send(owner.getSender(), { value: toNano('0.1') }, null);
            await badFactory.send(creator.getSender(), { value: LAUNCH_FEE + CREATE_GAS },
                { $$type: 'CreateToken', queryId: 0n, salt: 5n, content: CONTENT, initialBuyTon: 0n });
            const jetton = blockchain.openContract(await LaunchpadJetton.fromInit(badFactory.address, creator.address, 5n));
            const lmBefore = await tonBalance(liquidityManager.address);
            await raiseTo(jetton, GRADUATION_TARGET);
            expect((await curve(jetton)).migrated).toBe(true);
            // The pTON leg goes to an empty account and bounces; the curve forwards the TON.
            expect(await tonBalance(liquidityManager.address) - lmBefore).toBeGreaterThan(GRADUATION_TARGET - DEX_MIGRATION_COST - toNano('0.1'));
            expect(await tonBalance(jetton.address)).toBeLessThanOrEqual(MINTER_MIN_STORAGE + toNano('0.01'));
        });

        it('allows plain burns after graduation', async () => {
            const { jetton } = await launch();
            await buy(jetton, bob, toNano('1'));
            await raiseTo(jetton, GRADUATION_TARGET);
            const held = await balanceOf(jetton, bob.address);
            const supply = (await curve(jetton)).totalSupply;
            const w = await walletOf(jetton, bob.address);
            const res = await w.send(bob.getSender(), { value: SELL_VALUE }, {
                $$type: 'JettonBurn', queryId: 0n, amount: held, responseDestination: bob.address, customPayload: null,
            });
            expect(res.transactions).toHaveTransaction({ to: jetton.address, success: true });
            expect(await balanceOf(jetton, bob.address)).toBe(0n);
            expect((await curve(jetton)).totalSupply).toBe(supply - held);
        });
    });

    // ── Gas report (informational, keeps UI constants honest) ─────────────
    it('gas: buy and sell fit inside the attached budgets', async () => {
        const { jetton } = await launch();
        const aliceBefore = await tonBalance(alice.address);
        await buy(jetton, alice, toNano('1'));
        const buyCost = aliceBefore - (await tonBalance(alice.address)) - toNano('1');
        const held = await balanceOf(jetton, alice.address);
        const beforeSell = await tonBalance(alice.address);
        const q = await jetton.getQuoteSell(held);
        await sell(jetton, alice, held);
        const sellCost = beforeSell + q.tonOut - (await tonBalance(alice.address));
        expect(buyCost).toBeLessThan(BUY_GAS);
        expect(sellCost).toBeLessThan(SELL_VALUE);
        console.log(`gas: buy ≈ ${Number(buyCost) / 1e9} TON, sell ≈ ${Number(sellCost) / 1e9} TON`);
    });
});

