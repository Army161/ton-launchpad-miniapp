// QRECON buy-and-burn (ADR-015). Two small contracts that sit outside the
// launchpad's own code: the factory, the curve and the jetton wallet are not
// changed, so their code stays byte-identical to the build rehearsed for PR #19.
//
//   trade / launch ──fees──▶ LaunchpadJetton ──platform fee──▶ PlatformFeeSplitter
//                                                                │  FlushFees (anyone)
//                                         50% ◀──────────────────┴──────────────▶ 50%
//                                    QreconBurner                            platform wallet
//                                         │  Buyback (keeper: timing, size, minOut)
//                    QRECON on its curve ─┴─ QRECON on STON.fi
//                                         │  BurnHeld (anyone)
//                                  TEP-74 burn: QRECON total supply goes down
//
// The next factory is deployed with `treasury` = the splitter. Neither contract
// has a withdraw, an owner who can change the split, or a code upgrade.

import "./messages";

// ─── Fee splitter ────────────────────────────────────────────────────────────
// Half of all platform income (trade fees and launch fees) goes to the burner.
// Decided by the founder on 2026-12-06. Fixed in the code: changing it needs a
// new splitter and a new factory.
const SPLIT_BURN_BPS: Int = 5000;
const SPLITTER_STORAGE: Int = ton("0.05");  // kept back for storage rent
const SPLIT_MIN_FLUSH: Int = ton("5");       // below this, forwarding costs too much relative to the amount
const FLUSH_GAS: Int = ton("0.05");          // caller pays the flush; the unused part goes back to them

// ─── Burner ──────────────────────────────────────────────────────────────────
const BURNER_STORAGE: Int = ton("0.1");
const BUYBACK_MIN: Int = ton("1");           // smaller buys waste the budget on gas
const BUYBACK_MAX: Int = ton("25");          // bounds price impact and what a sandwich bot can take per buy
const BUYBACK_DEADLINE: Int = 600;           // seconds STON.fi has to fill a swap
const SET_TOKEN_GAS: Int = ton("0.1");       // two TEP-89 wallet lookups
const DISCOVERY_VALUE: Int = ton("0.03");
const BURN_GAS: Int = ton("0.1");            // the jetton wallet refuses a burn below BURN_MIN_VALUE (0.07)
const ROUTE_CURVE: Int = 0;                  // QRECON still on its bonding curve: a launchpad Buy
const ROUTE_POOL: Int = 1;                   // QRECON graduated: a STON.fi v2 swap through pTON
const STON_SWAP_OP: Int = 0x6664de2a;        // @ston-fi/sdk 2.7 RouterV2_1 createSwapBody

// ─── Messages ────────────────────────────────────────────────────────────────

// Anyone → splitter. Pays out everything above the storage buffer, once it is
// at least SPLIT_MIN_FLUSH.
message(0x51420001) FlushFees {
    queryId: Int as uint64;
}

// Keeper → burner. Names the QRECON minter. Allowed until the minter has
// confirmed the burner's wallet address; after that the token is fixed for good.
message(0x51420002) SetBurnToken {
    queryId: Int as uint64;
    minter: Address;
}

// Keeper → burner. Spends `tonAmount` of the burn budget on QRECON. The keeper
// chooses when, how much (within BUYBACK_MIN..BUYBACK_MAX) and the slippage
// floor; the TON can only go to the QRECON curve or the STON.fi pool.
message(0x51420003) Buyback {
    queryId: Int as uint64;
    route: Int as uint8;
    tonAmount: Int as coins;
    minOut: Int as coins;
}

// Anyone → burner. Burns `amount` of the QRECON the burner holds. QRECON's own
// minter refuses plain burns until QRECON graduates; a refused burn changes
// nothing (the tokens go back to the burner's wallet).
message(0x51420004) BurnHeld {
    queryId: Int as uint64;
    amount: Int as coins;
}

message(0x51420101) FeesFlushedEvent {
    queryId: Int as uint64;
    burnShare: Int as coins;
    platformShare: Int as coins;
}

message(0x51420102) BurnTokenSetEvent {
    minter: Address;
}

message(0x51420103) BuybackEvent {
    queryId: Int as uint64;
    route: Int as uint8;
    tonAmount: Int as coins;
    minOut: Int as coins;
}

message(0x51420104) BurnRequestedEvent {
    queryId: Int as uint64;
    amount: Int as coins;
    caller: Address;
}

struct SplitterInfo {
    burner: Address;
    platform: Address;
    burnBps: Int;
    minFlush: Int as coins;
    pending: Int as coins;
    totalToBurner: Int as coins;
    totalToPlatform: Int as coins;
}

struct BurnerInfo {
    keeper: Address;
    dex: DexConfig;
    token: Address?;
    selfWallet: Address?;
    routerWallet: Address?;
    budget: Int as coins;
    totalTonSent: Int as coins;
    buybackCount: Int as uint32;
    maxBuyback: Int as coins;
}

// ─── PlatformFeeSplitter ─────────────────────────────────────────────────────

contract PlatformFeeSplitter {
    burner: Address;
    platform: Address;
    totalToBurner: Int as coins;
    totalToPlatform: Int as coins;

    init(burner: Address, platform: Address) {
        self.burner = burner;
        self.platform = platform;
        self.totalToBurner = 0;
        self.totalToPlatform = 0;
    }

    // Platform fees and launch fees arrive as text comments, DEX excesses as
    // TEP-74 excesses, top-ups empty. All of it simply waits for the next flush.
    receive() {}

    receive(msg: Slice) {}

    receive(msg: FlushFees) {
        let ctx: Context = context();
        require(ctx.value >= FLUSH_GAS, "Insufficient TON attached");
        // Balance before this message, minus the storage buffer.
        let pending: Int = myBalance() - ctx.value - SPLITTER_STORAGE;
        require(pending >= SPLIT_MIN_FLUSH, "Below flush minimum");

        let burnShare: Int = pending * SPLIT_BURN_BPS / BPS;
        let platformShare: Int = pending - burnShare;
        self.totalToBurner = self.totalToBurner + burnShare;
        self.totalToPlatform = self.totalToPlatform + platformShare;

        emit(FeesFlushedEvent{ queryId: msg.queryId, burnShare: burnShare, platformShare: platformShare }.toCell());

        nativeReserve(SPLITTER_STORAGE, ReserveExact);
        send(SendParameters{
            to: self.burner,
            value: burnShare,
            mode: SendPayGasSeparately | SendBounceIfActionFail,
            bounce: false,
            body: "QRECON burn share".asComment(),
        });
        send(SendParameters{
            to: self.platform,
            value: platformShare,
            mode: SendPayGasSeparately | SendBounceIfActionFail,
            bounce: false,
            body: "Platform share".asComment(),
        });
        // The caller's unused gas.
        send(SendParameters{
            to: ctx.sender,
            value: 0,
            mode: SendRemainingBalance,
            bounce: false,
            body: JettonExcesses{ queryId: msg.queryId }.toCell(),
        });
    }

    get fun get_splitter_info(): SplitterInfo {
        return SplitterInfo{
            burner: self.burner,
            platform: self.platform,
            burnBps: SPLIT_BURN_BPS,
            minFlush: SPLIT_MIN_FLUSH,
            pending: max(0, myBalance() - SPLITTER_STORAGE),
            totalToBurner: self.totalToBurner,
            totalToPlatform: self.totalToPlatform,
        };
    }
}

// ─── QreconBurner ────────────────────────────────────────────────────────────

contract QreconBurner {
    keeper: Address;
    dex: DexConfig;
    token: Address?;
    selfWallet: Address?;
    routerWallet: Address?;
    totalTonSent: Int as coins;
    buybackCount: Int as uint32;

    init(keeper: Address, dex: DexConfig) {
        self.keeper = keeper;
        self.dex = dex;
        self.token = null;
        self.selfWallet = null;
        self.routerWallet = null;
        self.totalTonSent = 0;
        self.buybackCount = 0;
    }

    // Burn shares from the splitter, excesses, STON.fi refunds and top-ups all
    // join the burn budget. There is no way to send TON anywhere else.
    receive() {}

    receive(msg: Slice) {}

    receive(msg: SetBurnToken) {
        let ctx: Context = context();
        require(ctx.sender == self.keeper, "Only keeper");
        require(self.selfWallet == null, "Burn token is fixed");
        require(ctx.value >= SET_TOKEN_GAS, "Insufficient TON attached");

        self.token = msg.minter;
        self.routerWallet = null;
        emit(BurnTokenSetEvent{ minter: msg.minter }.toCell());

        // TEP-89: ask the minter for the burner's wallet and the router's wallet.
        send(SendParameters{
            to: msg.minter,
            value: DISCOVERY_VALUE,
            mode: SendPayGasSeparately,
            bounce: true,
            body: ProvideWalletAddress{ queryId: msg.queryId, ownerAddress: myAddress(), includeAddress: true }.toCell(),
        });
        send(SendParameters{
            to: msg.minter,
            value: DISCOVERY_VALUE,
            mode: SendPayGasSeparately,
            bounce: true,
            body: ProvideWalletAddress{ queryId: msg.queryId, ownerAddress: self.dex.router, includeAddress: true }.toCell(),
        });
    }

    receive(msg: TakeWalletAddress) {
        require(self.token != null && sender() == self.token!!, "Unknown minter");
        require(msg.walletAddress != null && msg.ownerAddress != null, "No wallet address");
        let owner: Address = msg.ownerAddress!!.beginParse().loadAddress();
        if (owner == myAddress()) {
            self.selfWallet = msg.walletAddress;
        } else if (owner == self.dex.router) {
            self.routerWallet = msg.walletAddress;
        }
    }

    receive(msg: Buyback) {
        let ctx: Context = context();
        require(ctx.sender == self.keeper, "Only keeper");
        require(self.selfWallet != null, "Burn token not set");
        require(msg.tonAmount >= BUYBACK_MIN && msg.tonAmount <= BUYBACK_MAX, "Amount out of range");
        require(msg.minOut > 0, "Set a minimum output");

        let gas: Int = msg.route == ROUTE_CURVE ? BUY_GAS : DEX_TON_SIDE_FWD + DEX_PTON_GAS;
        // Budget = balance before this message, minus the storage buffer.
        require(myBalance() - ctx.value - BURNER_STORAGE >= msg.tonAmount + gas, "Insufficient burn budget");

        if (msg.route == ROUTE_CURVE) {
            send(SendParameters{
                to: self.token!!,
                value: msg.tonAmount + BUY_GAS,
                mode: SendPayGasSeparately,
                bounce: true,
                body: Buy{ queryId: msg.queryId, tonAmount: msg.tonAmount, minTokensOut: msg.minOut, referrer: null }.toCell(),
            });
        } else {
            require(msg.route == ROUTE_POOL, "Unknown route");
            require(self.routerWallet != null, "Router wallet unknown");
            // pTON v2.1 ton_transfer to the router's pTON wallet; its forward
            // payload is a STON.fi v2 swap whose receiver and refund address are
            // this contract. A swap STON.fi cannot fill is refunded here.
            send(SendParameters{
                to: self.dex.ptonWallet,
                value: msg.tonAmount + DEX_TON_SIDE_FWD + DEX_PTON_GAS,
                mode: SendPayGasSeparately,
                bounce: true,
                body: beginCell()
                    .storeUint(PTON_TON_TRANSFER_OP, 32)
                    .storeUint(msg.queryId, 64)
                    .storeCoins(msg.tonAmount)
                    .storeAddress(myAddress())
                    .storeBool(true)
                    .storeRef(self.swapBody(msg.minOut, now() + BUYBACK_DEADLINE))
                    .endCell(),
            });
        }

        self.totalTonSent = self.totalTonSent + msg.tonAmount;
        self.buybackCount = self.buybackCount + 1;
        emit(BuybackEvent{ queryId: msg.queryId, route: msg.route, tonAmount: msg.tonAmount, minOut: msg.minOut }.toCell());
    }

    receive(msg: BurnHeld) {
        let ctx: Context = context();
        require(self.selfWallet != null, "Burn token not set");
        require(msg.amount > 0, "Invalid amount");
        require(ctx.value >= BURN_GAS, "Insufficient TON attached");

        emit(BurnRequestedEvent{ queryId: msg.queryId, amount: msg.amount, caller: ctx.sender }.toCell());
        // The caller pays the burn; the minter returns what is left to them.
        send(SendParameters{
            to: self.selfWallet!!,
            value: 0,
            mode: SendRemainingValue,
            bounce: true,
            body: JettonBurn{ queryId: msg.queryId, amount: msg.amount, responseDestination: ctx.sender, customPayload: null }.toCell(),
        });
    }

    // Layout of @ston-fi/sdk 2.7 RouterV2_1.createSwapBody, no referral.
    fun swapBody(minOut: Int, deadline: Int): Cell {
        return beginCell()
            .storeUint(STON_SWAP_OP, 32)
            .storeAddress(self.routerWallet!!)   // ask side: the router's QRECON wallet
            .storeAddress(myAddress())           // refund address
            .storeAddress(myAddress())           // excesses address
            .storeUint(deadline, 64)
            .storeRef(beginCell()
                .storeCoins(minOut)
                .storeAddress(myAddress())       // receiver of the QRECON
                .storeCoins(0)                   // no custom payload forward
                .storeMaybeRef(null)
                .storeCoins(0)                   // no refund payload forward
                .storeMaybeRef(null)
                .storeUint(0, 16)                // referral value
                .storeUint(0, 2)                 // no referral address (addr_none)
                .endCell())
            .endCell();
    }

    get fun get_burner_info(): BurnerInfo {
        return BurnerInfo{
            keeper: self.keeper,
            dex: self.dex,
            token: self.token,
            selfWallet: self.selfWallet,
            routerWallet: self.routerWallet,
            budget: max(0, myBalance() - BURNER_STORAGE),
            totalTonSent: self.totalTonSent,
            buybackCount: self.buybackCount,
            maxBuyback: BUYBACK_MAX,
        };
    }
}
