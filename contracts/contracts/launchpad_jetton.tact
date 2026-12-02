// Jetton minter that is also its own bonding curve.
//
// Buy:  trader sends Buy with TON → curve mints jettons to the trader's wallet.
// Sell: trader burns jettons from their wallet with a SELL custom payload →
//       the wallet sends a burn notification → curve pays TON out.
// The curve's TON reserve is always `realTonRaised` and is protected with
// nativeReserve on every trade, so a trade can never pay out more than it owns.

contract LaunchpadJetton {
    factory: Address;
    creator: Address;
    salt: Int as uint64;

    initialized: Bool;
    treasury: Address;
    liquidityManager: Address;
    dex: DexConfig;
    content: Cell;

    totalSupply: Int as coins;
    virtualTon: Int as coins;
    virtualTokens: Int as coins;
    realTonRaised: Int as coins;
    graduated: Bool;
    migrated: Bool;
    totalCreatorFees: Int as coins;
    totalPlatformFees: Int as coins;
    tradeCount: Int as uint32;
    totalReferrerFees: Int as coins;

    init(factory: Address, creator: Address, salt: Int) {
        self.factory = factory;
        self.creator = creator;
        self.salt = salt;
        self.initialized = false;
        // Placeholders until the factory's JettonSetup arrives.
        self.treasury = factory;
        self.liquidityManager = factory;
        self.dex = DexConfig{ router: factory, ptonWallet: factory };
        self.content = emptyCell();
        self.totalSupply = 0;
        self.virtualTon = VIRTUAL_TON;
        self.virtualTokens = VIRTUAL_TOKENS;
        self.realTonRaised = 0;
        self.graduated = false;
        self.migrated = false;
        self.totalCreatorFees = 0;
        self.totalPlatformFees = 0;
        self.tradeCount = 0;
        self.totalReferrerFees = 0;
    }

    // ── Setup (factory only, once) ──────────────────────────────────────────
    receive(msg: JettonSetup) {
        let ctx: Context = context();
        require(ctx.sender == self.factory, "Only factory");

        if (self.initialized) {
            // Same creator reused a salt: give everything back, change nothing.
            send(SendParameters{
                to: self.creator,
                value: 0,
                mode: SendRemainingValue | SendIgnoreErrors,
                bounce: false,
                body: "Launch refunded: token already exists".asComment(),
            });
            return;
        }

        self.initialized = true;
        self.treasury = msg.treasury;
        self.liquidityManager = msg.liquidityManager;
        self.dex = msg.dex;
        self.content = msg.content;

        emit(TokenLaunched{
            queryId: msg.queryId,
            creator: self.creator,
            salt: self.salt,
            initialBuyTon: msg.initialBuyTon,
        }.toCell());

        send(SendParameters{
            to: self.treasury,
            value: msg.launchFee,
            mode: SendPayGasSeparately,
            bounce: false,
            body: "Launch fee".asComment(),
        });

        if (msg.initialBuyTon > 0) {
            // executeBuy reserves the curve's TON before sending anything else.
            self.executeBuy(self.creator, msg.initialBuyTon, 0, msg.queryId, null);
            return;
        }

        nativeReserve(MINTER_MIN_STORAGE, ReserveExact);
        send(SendParameters{
            to: self.creator,
            value: 0,
            mode: SendRemainingBalance,
            bounce: false,
            body: JettonExcesses{ queryId: msg.queryId }.toCell(),
        });
    }

    // ── Buy ─────────────────────────────────────────────────────────────────
    receive(msg: Buy) {
        let ctx: Context = context();
        require(self.initialized, "Not initialized");
        require(!self.graduated, "Curve graduated");
        require(msg.tonAmount >= MIN_TRADE, "Trade too small");
        require(ctx.value >= msg.tonAmount + BUY_GAS, "Insufficient TON attached");
        self.executeBuy(ctx.sender, msg.tonAmount, msg.minTokensOut, msg.queryId, msg.referrer);
    }

    fun executeBuy(buyer: Address, tonAmount: Int, minTokensOut: Int, queryId: Int, referrer: Address?) {
        let q: QuoteBuy = self.quoteBuy(tonAmount);
        require(q.tokensOut > 0, "Trade too small");
        require(q.tokensOut >= minTokensOut, "Slippage exceeded");

        // The referrer's cut comes out of the platform's share only.
        let referrerFee: Int = 0;
        if (referrer != null && referrer!! != buyer) {
            referrerFee = referrerShare(q.fee);
        }
        let platformFee: Int = q.platformFee - referrerFee;

        let tonAfterFee: Int = tonAmount - q.fee;
        self.virtualTon = self.virtualTon + tonAfterFee;
        self.virtualTokens = self.virtualTokens - q.tokensOut;
        self.realTonRaised = self.realTonRaised + tonAfterFee;
        self.totalSupply = self.totalSupply + q.tokensOut;
        self.totalCreatorFees = self.totalCreatorFees + q.creatorFee;
        self.totalPlatformFees = self.totalPlatformFees + platformFee;
        self.totalReferrerFees = self.totalReferrerFees + referrerFee;
        self.tradeCount = self.tradeCount + 1;

        // The buy that reaches the target also moves the liquidity to STON.fi in
        // this same transaction (ADR-014): no separate Migrate step, no keeper.
        let graduatesNow: Bool = self.realTonRaised >= GRADUATION_TARGET;
        if (graduatesNow) {
            self.graduated = true;
            emit(GraduatedEvent{ queryId: queryId, realTonRaised: self.realTonRaised }.toCell());
        }

        // Lock the reserve first: every send below can only spend what is left.
        // On the graduating buy the reserve is about to leave for the DEX, so only
        // the storage buffer stays locked.
        nativeReserve((graduatesNow ? 0 : self.realTonRaised) + MINTER_MIN_STORAGE, ReserveExact);
        self.payFees(q.creatorFee, platformFee);
        if (referrerFee > 0) {
            send(SendParameters{
                to: referrer!!,
                value: referrerFee,
                mode: SendPayGasSeparately | SendBounceIfActionFail,
                bounce: false,
                body: "Referral fee".asComment(),
            });
            emit(ReferralPaidEvent{
                queryId: queryId,
                referrer: referrer!!,
                trader: buyer,
                referrerFee: referrerFee,
            }.toCell());
        }

        emit(TradeEvent{
            queryId: queryId,
            trader: buyer,
            isBuy: true,
            tonAmount: tonAmount,
            tokenAmount: q.tokensOut,
            creatorFee: q.creatorFee,
            platformFee: platformFee,
            realTonRaised: self.realTonRaised,
        }.toCell());

        if (graduatesNow) {
            self.migrate(queryId);
        }

        // The buyer's mint carries what is left: unused gas, plus the unused part
        // of the DEX budget on the graduating buy. Every send on this path carries
        // SendBounceIfActionFail: if any action cannot be carried out, the whole
        // buy is rolled back and the buyer's TON bounces back to them, instead of
        // staying in this contract.
        self.mint(buyer, q.tokensOut, queryId, SendRemainingBalance | SendBounceIfActionFail, 0);
    }

    // ── Sell / burn ─────────────────────────────────────────────────────────
    receive(msg: JettonBurnNotification) {
        let ctx: Context = context();
        let wallet: StateInit = initOf JettonWallet(msg.sender, myAddress(), self.dex.router);
        require(ctx.sender == contractAddress(wallet), "Invalid sender");

        if (msg.customPayload == null) {
            // Plain TEP-74 burn. Only allowed once the curve is closed, so it
            // cannot desynchronise the curve's supply accounting.
            require(self.graduated, "Sell through the curve");
            self.totalSupply = self.totalSupply - msg.amount;
            let to: Address = msg.responseDestination != null ? msg.responseDestination!! : msg.sender;
            send(SendParameters{
                to: to,
                value: 0,
                mode: SendRemainingValue | SendIgnoreErrors,
                bounce: false,
                body: JettonExcesses{ queryId: msg.queryId }.toCell(),
            });
            return;
        }

        require(!self.graduated, "Curve graduated");
        require(ctx.value >= SELL_GAS, "Insufficient TON attached");
        let payload: Slice = msg.customPayload!!.beginParse();
        require(payload.loadUint(32) == SELL_PAYLOAD_OP, "Unknown burn payload");
        let minTonOut: Int = payload.loadCoins();

        let q: QuoteSell = self.quoteSell(msg.amount);
        let grossTonOut: Int = q.tonOut + q.fee;
        require(q.tonOut > 0, "Trade too small");
        require(grossTonOut <= self.realTonRaised, "Insufficient reserve");
        require(q.tonOut >= minTonOut, "Slippage exceeded");

        self.virtualTon = self.virtualTon - grossTonOut;
        self.virtualTokens = self.virtualTokens + msg.amount;
        self.realTonRaised = self.realTonRaised - grossTonOut;
        self.totalSupply = self.totalSupply - msg.amount;
        self.totalCreatorFees = self.totalCreatorFees + q.creatorFee;
        self.totalPlatformFees = self.totalPlatformFees + q.platformFee;
        self.tradeCount = self.tradeCount + 1;

        nativeReserve(self.realTonRaised + MINTER_MIN_STORAGE, ReserveExact);
        self.payFees(q.creatorFee, q.platformFee);

        emit(TradeEvent{
            queryId: msg.queryId,
            trader: msg.sender,
            isBuy: false,
            tonAmount: grossTonOut,
            tokenAmount: msg.amount,
            creatorFee: q.creatorFee,
            platformFee: q.platformFee,
            realTonRaised: self.realTonRaised,
        }.toCell());

        // Seller receives the net TON plus whatever gas is left.
        send(SendParameters{
            to: msg.sender,
            value: 0,
            mode: SendRemainingBalance,
            bounce: false,
            body: "Sell proceeds".asComment(),
        });
    }

    // ── Graduation → STON.fi pool (on-chain, ADR-009 / ADR-014) ────────────
    // The buy that reaches GRADUATION_TARGET calls migrate() itself, so a token
    // graduates and gets its STON.fi pool in one transaction. This message stays
    // as a permissionless fallback (and for tools written against the first
    // factory); on this code it can only answer "Already migrated".
    receive(msg: Migrate) {
        let ctx: Context = context();
        require(self.graduated, "Not graduated");
        require(!self.migrated, "Already migrated");
        require(ctx.value >= MIGRATE_GAS, "Insufficient TON attached");

        nativeReserve(MINTER_MIN_STORAGE, ReserveExact);
        self.migrate(msg.queryId);

        // What is left (caller's gas plus the unused DEX budget) returns to the caller.
        send(SendParameters{
            to: ctx.sender,
            value: 0,
            mode: SendRemainingBalance,
            bounce: false,
            body: JettonExcesses{ queryId: msg.queryId }.toCell(),
        });
    }

    // Sends both legs of a STON.fi v2 provide_lp straight to the router: the
    // remaining supply is minted to the router's jetton wallet and the curve's
    // TON goes through the router's pTON wallet. LP tokens go to the zero
    // address, so nobody ever holds the pool's liquidity. The caller must have
    // reserved only MINTER_MIN_STORAGE: the legs spend the curve's reserve.
    //
    // The mint is also what opens the router's jetton wallet (ADR-010): before
    // it nobody can put this token into the router, so the pool is empty when
    // the two legs arrive. If STON.fi still rejects the provision, the liquidity
    // ends up with the liquidity manager: as plain TON and jettons when the
    // router refuses a leg (router locked, deadline passed, too little gas), or
    // in the liquidity manager's LP account on the pool when the pool refuses
    // the pair (min_lp_out not met). `npm run graduate -- status` tells which.
    fun migrate(queryId: Int) {
        let tonLiquidity: Int = self.realTonRaised - DEX_MIGRATION_COST;
        let tokenLiquidity: Int = self.virtualTokens;
        let lpFloor: Int = minLpOut(tonLiquidity, tokenLiquidity);
        self.migrated = true;
        self.realTonRaised = 0;
        self.virtualTokens = 0;
        self.totalSupply = self.totalSupply + tokenLiquidity;

        emit(MigratedEvent{
            queryId: queryId,
            router: self.dex.router,
            tonLiquidity: tonLiquidity,
            tokenLiquidity: tokenLiquidity,
            minLpOut: lpFloor,
        }.toCell());

        let init: StateInit = initOf JettonWallet(self.dex.router, myAddress(), self.dex.router);
        let routerJettonWallet: Address = contractAddress(init);
        let deadline: Int = now() + DEX_DEADLINE;

        // Jetton leg: mint straight to the router, notification carries provide_lp.
        send(SendParameters{
            to: routerJettonWallet,
            value: DEX_JETTON_SIDE_VALUE,
            mode: SendPayGasSeparately | SendBounceIfActionFail,
            bounce: true,
            body: JettonTransferInternal{
                queryId: queryId,
                amount: tokenLiquidity,
                sender: myAddress(),
                responseDestination: self.treasury,
                forwardTonAmount: DEX_JETTON_SIDE_FWD,
                forwardPayload: beginCell()
                    .storeBool(true)
                    .storeRef(self.provideLpBody(self.dex.ptonWallet, lpFloor, deadline))
                    .asSlice(),
            }.toCell(),
            code: init.code,
            data: init.data,
        });

        // TON leg: pTON ton_transfer to the router's pTON wallet.
        send(SendParameters{
            to: self.dex.ptonWallet,
            value: tonLiquidity + DEX_TON_SIDE_FWD + DEX_PTON_GAS,
            mode: SendPayGasSeparately | SendBounceIfActionFail,
            bounce: true,
            body: beginCell()
                .storeUint(PTON_TON_TRANSFER_OP, 32)
                .storeUint(queryId, 64)
                .storeCoins(tonLiquidity)
                .storeAddress(self.liquidityManager)
                .storeBool(true)
                .storeRef(self.provideLpBody(routerJettonWallet, lpFloor, deadline))
                .endCell(),
        });
    }

    // A DEX leg that bounces (wrong router config) must not strand the
    // liquidity: it is forwarded to the liquidity manager, the documented fallback.
    // Only the router's leg counts: a buyer's mint bouncing (which a fresh wallet
    // with state init does not do) must not hand that buyer's tokens to anyone.
    bounced(msg: bounced<JettonTransferInternal>) {
        let routerJettonWallet: Address = contractAddress(initOf JettonWallet(self.dex.router, myAddress(), self.dex.router));
        if (self.migrated && sender() == routerJettonWallet) {
            self.mint(self.liquidityManager, msg.amount, msg.queryId, SendRemainingValue, 0);
        }
    }

    // The TON leg bouncing (pTON wallet missing) returns the curve's TON; it goes
    // on to the liquidity manager instead of sitting in the minter.
    bounced(msg: Slice) {
        if (self.migrated) {
            nativeReserve(MINTER_MIN_STORAGE, ReserveExact);
            send(SendParameters{
                to: self.liquidityManager,
                value: 0,
                mode: SendRemainingBalance,
                bounce: false,
                body: "Graduation liquidity (DEX bounced)".asComment(),
            });
        }
    }

    // Jetton-wallet excesses addressed to the minter are accepted and kept.
    receive(msg: JettonExcesses) {}

    fun provideLpBody(otherRouterWallet: Address, lpFloor: Int, deadline: Int): Cell {
        return beginCell()
            .storeUint(STON_PROVIDE_LP_OP, 32)
            .storeAddress(otherRouterWallet)
            .storeAddress(self.liquidityManager)   // refund address
            .storeAddress(self.treasury)           // excesses address
            .storeUint(deadline, 64)
            .storeRef(beginCell()
                .storeCoins(lpFloor)
                .storeAddress(newAddress(0, 0))    // LP receiver: zero address = locked
                .storeUint(1, 1)                   // both_positive
                .storeCoins(0)
                .storeMaybeRef(null)
                .endCell())
            .endCell();
    }

    // ── TEP-89 ──────────────────────────────────────────────────────────────
    receive(msg: ProvideWalletAddress) {
        let ownerWorkchain: Int = parseStdAddress(msg.ownerAddress.asSlice()).workchain;
        let walletAddress: Address? = null;
        if (ownerWorkchain == 0) {
            walletAddress = contractAddress(initOf JettonWallet(msg.ownerAddress, myAddress(), self.dex.router));
        }
        send(SendParameters{
            to: context().sender,
            value: 0,
            mode: SendRemainingValue,
            bounce: false,
            body: TakeWalletAddress{
                queryId: msg.queryId,
                walletAddress: walletAddress,
                ownerAddress: msg.includeAddress ? beginCell().storeAddress(msg.ownerAddress).endCell() : null,
            }.toCell(),
        });
    }

    // ── Internals ───────────────────────────────────────────────────────────
    fun payFees(creatorFee: Int, platformFee: Int) {
        if (creatorFee > 0) {
            send(SendParameters{
                to: self.creator,
                value: creatorFee,
                mode: SendPayGasSeparately | SendBounceIfActionFail,
                bounce: false,
                body: "Creator fee".asComment(),
            });
        }
        if (platformFee > 0) {
            send(SendParameters{
                to: self.treasury,
                value: platformFee,
                mode: SendPayGasSeparately | SendBounceIfActionFail,
                bounce: false,
                body: "Platform fee".asComment(),
            });
        }
    }

    fun mint(to: Address, amount: Int, queryId: Int, mode: Int, value: Int) {
        let init: StateInit = initOf JettonWallet(to, myAddress(), self.dex.router);
        send(SendParameters{
            to: contractAddress(init),
            value: value,
            mode: mode,
            bounce: true,
            body: JettonTransferInternal{
                queryId: queryId,
                amount: amount,
                sender: myAddress(),
                responseDestination: to,
                forwardTonAmount: 0,
                forwardPayload: beginCell().storeBool(false).asSlice(),
            }.toCell(),
            code: init.code,
            data: init.data,
        });
    }

    fun quoteBuy(tonAmount: Int): QuoteBuy {
        let fee: Int = tradeFee(tonAmount);
        let creatorFee: Int = creatorShare(fee);
        let tonAfterFee: Int = tonAmount - fee;
        let newVirtualTon: Int = self.virtualTon + tonAfterFee;
        let newVirtualTokens: Int = muldivc(self.virtualTon, self.virtualTokens, newVirtualTon);
        return QuoteBuy{
            tokensOut: self.virtualTokens - newVirtualTokens,
            fee: fee,
            creatorFee: creatorFee,
            platformFee: fee - creatorFee,
        };
    }

    fun quoteSell(tokenAmount: Int): QuoteSell {
        let newVirtualTokens: Int = self.virtualTokens + tokenAmount;
        let newVirtualTon: Int = muldivc(self.virtualTon, self.virtualTokens, newVirtualTokens);
        let grossTonOut: Int = self.virtualTon - newVirtualTon;
        let fee: Int = tradeFee(grossTonOut);
        let creatorFee: Int = creatorShare(fee);
        return QuoteSell{
            tonOut: grossTonOut - fee,
            fee: fee,
            creatorFee: creatorFee,
            platformFee: fee - creatorFee,
        };
    }

    // ── Getters ─────────────────────────────────────────────────────────────
    get fun get_jetton_data(): JettonData {
        return JettonData{
            totalSupply: self.totalSupply,
            mintable: !self.migrated,
            adminAddress: null,
            content: self.content,
            walletCode: initOf JettonWallet(myAddress(), myAddress(), self.dex.router).code,
        };
    }

    get fun get_wallet_address(owner: Address): Address {
        return contractAddress(initOf JettonWallet(owner, myAddress(), self.dex.router));
    }

    get fun get_curve_state(): CurveState {
        return CurveState{
            factory: self.factory,
            creator: self.creator,
            salt: self.salt,
            treasury: self.treasury,
            liquidityManager: self.liquidityManager,
            dex: self.dex,
            initialized: self.initialized,
            virtualTon: self.virtualTon,
            virtualTokens: self.virtualTokens,
            realTonRaised: self.realTonRaised,
            totalSupply: self.totalSupply,
            graduated: self.graduated,
            migrated: self.migrated,
            graduationTarget: GRADUATION_TARGET,
            totalCreatorFees: self.totalCreatorFees,
            totalPlatformFees: self.totalPlatformFees,
            tradeCount: self.tradeCount,
            progressBps: self.graduated ? BPS : min(BPS, self.realTonRaised * BPS / GRADUATION_TARGET),
            totalReferrerFees: self.totalReferrerFees,
        };
    }

    get fun quote_buy(tonAmount: Int): QuoteBuy {
        return self.quoteBuy(tonAmount);
    }

    get fun quote_sell(tokenAmount: Int): QuoteSell {
        return self.quoteSell(tokenAmount);
    }
}
