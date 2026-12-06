import {
    Cell,
    Slice,
    Address,
    Builder,
    beginCell,
    ComputeError,
    TupleItem,
    TupleReader,
    Dictionary,
    contractAddress,
    address,
    ContractProvider,
    Sender,
    Contract,
    ContractABI,
    ABIType,
    ABIGetter,
    ABIReceiver,
    TupleBuilder,
    DictionaryValue
} from '@ton/core';

export type DataSize = {
    $$type: 'DataSize';
    cells: bigint;
    bits: bigint;
    refs: bigint;
}

export function storeDataSize(src: DataSize) {
    return (builder: Builder) => {
        const b_0 = builder;
        b_0.storeInt(src.cells, 257);
        b_0.storeInt(src.bits, 257);
        b_0.storeInt(src.refs, 257);
    };
}

export function loadDataSize(slice: Slice) {
    const sc_0 = slice;
    const _cells = sc_0.loadIntBig(257);
    const _bits = sc_0.loadIntBig(257);
    const _refs = sc_0.loadIntBig(257);
    return { $$type: 'DataSize' as const, cells: _cells, bits: _bits, refs: _refs };
}

export function loadTupleDataSize(source: TupleReader) {
    const _cells = source.readBigNumber();
    const _bits = source.readBigNumber();
    const _refs = source.readBigNumber();
    return { $$type: 'DataSize' as const, cells: _cells, bits: _bits, refs: _refs };
}

export function loadGetterTupleDataSize(source: TupleReader) {
    const _cells = source.readBigNumber();
    const _bits = source.readBigNumber();
    const _refs = source.readBigNumber();
    return { $$type: 'DataSize' as const, cells: _cells, bits: _bits, refs: _refs };
}

export function storeTupleDataSize(source: DataSize) {
    const builder = new TupleBuilder();
    builder.writeNumber(source.cells);
    builder.writeNumber(source.bits);
    builder.writeNumber(source.refs);
    return builder.build();
}

export function dictValueParserDataSize(): DictionaryValue<DataSize> {
    return {
        serialize: (src, builder) => {
            builder.storeRef(beginCell().store(storeDataSize(src)).endCell());
        },
        parse: (src) => {
            return loadDataSize(src.loadRef().beginParse());
        }
    }
}

export type SignedBundle = {
    $$type: 'SignedBundle';
    signature: Buffer;
    signedData: Slice;
}

export function storeSignedBundle(src: SignedBundle) {
    return (builder: Builder) => {
        const b_0 = builder;
        b_0.storeBuffer(src.signature);
        b_0.storeBuilder(src.signedData.asBuilder());
    };
}

export function loadSignedBundle(slice: Slice) {
    const sc_0 = slice;
    const _signature = sc_0.loadBuffer(64);
    const _signedData = sc_0;
    return { $$type: 'SignedBundle' as const, signature: _signature, signedData: _signedData };
}

export function loadTupleSignedBundle(source: TupleReader) {
    const _signature = source.readBuffer();
    const _signedData = source.readCell().asSlice();
    return { $$type: 'SignedBundle' as const, signature: _signature, signedData: _signedData };
}

export function loadGetterTupleSignedBundle(source: TupleReader) {
    const _signature = source.readBuffer();
    const _signedData = source.readCell().asSlice();
    return { $$type: 'SignedBundle' as const, signature: _signature, signedData: _signedData };
}

export function storeTupleSignedBundle(source: SignedBundle) {
    const builder = new TupleBuilder();
    builder.writeBuffer(source.signature);
    builder.writeSlice(source.signedData.asCell());
    return builder.build();
}

export function dictValueParserSignedBundle(): DictionaryValue<SignedBundle> {
    return {
        serialize: (src, builder) => {
            builder.storeRef(beginCell().store(storeSignedBundle(src)).endCell());
        },
        parse: (src) => {
            return loadSignedBundle(src.loadRef().beginParse());
        }
    }
}

export type StateInit = {
    $$type: 'StateInit';
    code: Cell;
    data: Cell;
}

export function storeStateInit(src: StateInit) {
    return (builder: Builder) => {
        const b_0 = builder;
        b_0.storeRef(src.code);
        b_0.storeRef(src.data);
    };
}

export function loadStateInit(slice: Slice) {
    const sc_0 = slice;
    const _code = sc_0.loadRef();
    const _data = sc_0.loadRef();
    return { $$type: 'StateInit' as const, code: _code, data: _data };
}

export function loadTupleStateInit(source: TupleReader) {
    const _code = source.readCell();
    const _data = source.readCell();
    return { $$type: 'StateInit' as const, code: _code, data: _data };
}

export function loadGetterTupleStateInit(source: TupleReader) {
    const _code = source.readCell();
    const _data = source.readCell();
    return { $$type: 'StateInit' as const, code: _code, data: _data };
}

export function storeTupleStateInit(source: StateInit) {
    const builder = new TupleBuilder();
    builder.writeCell(source.code);
    builder.writeCell(source.data);
    return builder.build();
}

export function dictValueParserStateInit(): DictionaryValue<StateInit> {
    return {
        serialize: (src, builder) => {
            builder.storeRef(beginCell().store(storeStateInit(src)).endCell());
        },
        parse: (src) => {
            return loadStateInit(src.loadRef().beginParse());
        }
    }
}

export type Context = {
    $$type: 'Context';
    bounceable: boolean;
    sender: Address;
    value: bigint;
    raw: Slice;
}

export function storeContext(src: Context) {
    return (builder: Builder) => {
        const b_0 = builder;
        b_0.storeBit(src.bounceable);
        b_0.storeAddress(src.sender);
        b_0.storeInt(src.value, 257);
        b_0.storeRef(src.raw.asCell());
    };
}

export function loadContext(slice: Slice) {
    const sc_0 = slice;
    const _bounceable = sc_0.loadBit();
    const _sender = sc_0.loadAddress();
    const _value = sc_0.loadIntBig(257);
    const _raw = sc_0.loadRef().asSlice();
    return { $$type: 'Context' as const, bounceable: _bounceable, sender: _sender, value: _value, raw: _raw };
}

export function loadTupleContext(source: TupleReader) {
    const _bounceable = source.readBoolean();
    const _sender = source.readAddress();
    const _value = source.readBigNumber();
    const _raw = source.readCell().asSlice();
    return { $$type: 'Context' as const, bounceable: _bounceable, sender: _sender, value: _value, raw: _raw };
}

export function loadGetterTupleContext(source: TupleReader) {
    const _bounceable = source.readBoolean();
    const _sender = source.readAddress();
    const _value = source.readBigNumber();
    const _raw = source.readCell().asSlice();
    return { $$type: 'Context' as const, bounceable: _bounceable, sender: _sender, value: _value, raw: _raw };
}

export function storeTupleContext(source: Context) {
    const builder = new TupleBuilder();
    builder.writeBoolean(source.bounceable);
    builder.writeAddress(source.sender);
    builder.writeNumber(source.value);
    builder.writeSlice(source.raw.asCell());
    return builder.build();
}

export function dictValueParserContext(): DictionaryValue<Context> {
    return {
        serialize: (src, builder) => {
            builder.storeRef(beginCell().store(storeContext(src)).endCell());
        },
        parse: (src) => {
            return loadContext(src.loadRef().beginParse());
        }
    }
}

export type SendParameters = {
    $$type: 'SendParameters';
    mode: bigint;
    body: Cell | null;
    code: Cell | null;
    data: Cell | null;
    value: bigint;
    to: Address;
    bounce: boolean;
}

export function storeSendParameters(src: SendParameters) {
    return (builder: Builder) => {
        const b_0 = builder;
        b_0.storeInt(src.mode, 257);
        if (src.body !== null && src.body !== undefined) { b_0.storeBit(true).storeRef(src.body); } else { b_0.storeBit(false); }
        if (src.code !== null && src.code !== undefined) { b_0.storeBit(true).storeRef(src.code); } else { b_0.storeBit(false); }
        if (src.data !== null && src.data !== undefined) { b_0.storeBit(true).storeRef(src.data); } else { b_0.storeBit(false); }
        b_0.storeInt(src.value, 257);
        b_0.storeAddress(src.to);
        b_0.storeBit(src.bounce);
    };
}

export function loadSendParameters(slice: Slice) {
    const sc_0 = slice;
    const _mode = sc_0.loadIntBig(257);
    const _body = sc_0.loadBit() ? sc_0.loadRef() : null;
    const _code = sc_0.loadBit() ? sc_0.loadRef() : null;
    const _data = sc_0.loadBit() ? sc_0.loadRef() : null;
    const _value = sc_0.loadIntBig(257);
    const _to = sc_0.loadAddress();
    const _bounce = sc_0.loadBit();
    return { $$type: 'SendParameters' as const, mode: _mode, body: _body, code: _code, data: _data, value: _value, to: _to, bounce: _bounce };
}

export function loadTupleSendParameters(source: TupleReader) {
    const _mode = source.readBigNumber();
    const _body = source.readCellOpt();
    const _code = source.readCellOpt();
    const _data = source.readCellOpt();
    const _value = source.readBigNumber();
    const _to = source.readAddress();
    const _bounce = source.readBoolean();
    return { $$type: 'SendParameters' as const, mode: _mode, body: _body, code: _code, data: _data, value: _value, to: _to, bounce: _bounce };
}

export function loadGetterTupleSendParameters(source: TupleReader) {
    const _mode = source.readBigNumber();
    const _body = source.readCellOpt();
    const _code = source.readCellOpt();
    const _data = source.readCellOpt();
    const _value = source.readBigNumber();
    const _to = source.readAddress();
    const _bounce = source.readBoolean();
    return { $$type: 'SendParameters' as const, mode: _mode, body: _body, code: _code, data: _data, value: _value, to: _to, bounce: _bounce };
}

export function storeTupleSendParameters(source: SendParameters) {
    const builder = new TupleBuilder();
    builder.writeNumber(source.mode);
    builder.writeCell(source.body);
    builder.writeCell(source.code);
    builder.writeCell(source.data);
    builder.writeNumber(source.value);
    builder.writeAddress(source.to);
    builder.writeBoolean(source.bounce);
    return builder.build();
}

export function dictValueParserSendParameters(): DictionaryValue<SendParameters> {
    return {
        serialize: (src, builder) => {
            builder.storeRef(beginCell().store(storeSendParameters(src)).endCell());
        },
        parse: (src) => {
            return loadSendParameters(src.loadRef().beginParse());
        }
    }
}

export type MessageParameters = {
    $$type: 'MessageParameters';
    mode: bigint;
    body: Cell | null;
    value: bigint;
    to: Address;
    bounce: boolean;
}

export function storeMessageParameters(src: MessageParameters) {
    return (builder: Builder) => {
        const b_0 = builder;
        b_0.storeInt(src.mode, 257);
        if (src.body !== null && src.body !== undefined) { b_0.storeBit(true).storeRef(src.body); } else { b_0.storeBit(false); }
        b_0.storeInt(src.value, 257);
        b_0.storeAddress(src.to);
        b_0.storeBit(src.bounce);
    };
}

export function loadMessageParameters(slice: Slice) {
    const sc_0 = slice;
    const _mode = sc_0.loadIntBig(257);
    const _body = sc_0.loadBit() ? sc_0.loadRef() : null;
    const _value = sc_0.loadIntBig(257);
    const _to = sc_0.loadAddress();
    const _bounce = sc_0.loadBit();
    return { $$type: 'MessageParameters' as const, mode: _mode, body: _body, value: _value, to: _to, bounce: _bounce };
}

export function loadTupleMessageParameters(source: TupleReader) {
    const _mode = source.readBigNumber();
    const _body = source.readCellOpt();
    const _value = source.readBigNumber();
    const _to = source.readAddress();
    const _bounce = source.readBoolean();
    return { $$type: 'MessageParameters' as const, mode: _mode, body: _body, value: _value, to: _to, bounce: _bounce };
}

export function loadGetterTupleMessageParameters(source: TupleReader) {
    const _mode = source.readBigNumber();
    const _body = source.readCellOpt();
    const _value = source.readBigNumber();
    const _to = source.readAddress();
    const _bounce = source.readBoolean();
    return { $$type: 'MessageParameters' as const, mode: _mode, body: _body, value: _value, to: _to, bounce: _bounce };
}

export function storeTupleMessageParameters(source: MessageParameters) {
    const builder = new TupleBuilder();
    builder.writeNumber(source.mode);
    builder.writeCell(source.body);
    builder.writeNumber(source.value);
    builder.writeAddress(source.to);
    builder.writeBoolean(source.bounce);
    return builder.build();
}

export function dictValueParserMessageParameters(): DictionaryValue<MessageParameters> {
    return {
        serialize: (src, builder) => {
            builder.storeRef(beginCell().store(storeMessageParameters(src)).endCell());
        },
        parse: (src) => {
            return loadMessageParameters(src.loadRef().beginParse());
        }
    }
}

export type DeployParameters = {
    $$type: 'DeployParameters';
    mode: bigint;
    body: Cell | null;
    value: bigint;
    bounce: boolean;
    init: StateInit;
}

export function storeDeployParameters(src: DeployParameters) {
    return (builder: Builder) => {
        const b_0 = builder;
        b_0.storeInt(src.mode, 257);
        if (src.body !== null && src.body !== undefined) { b_0.storeBit(true).storeRef(src.body); } else { b_0.storeBit(false); }
        b_0.storeInt(src.value, 257);
        b_0.storeBit(src.bounce);
        b_0.store(storeStateInit(src.init));
    };
}

export function loadDeployParameters(slice: Slice) {
    const sc_0 = slice;
    const _mode = sc_0.loadIntBig(257);
    const _body = sc_0.loadBit() ? sc_0.loadRef() : null;
    const _value = sc_0.loadIntBig(257);
    const _bounce = sc_0.loadBit();
    const _init = loadStateInit(sc_0);
    return { $$type: 'DeployParameters' as const, mode: _mode, body: _body, value: _value, bounce: _bounce, init: _init };
}

export function loadTupleDeployParameters(source: TupleReader) {
    const _mode = source.readBigNumber();
    const _body = source.readCellOpt();
    const _value = source.readBigNumber();
    const _bounce = source.readBoolean();
    const _init = loadTupleStateInit(source);
    return { $$type: 'DeployParameters' as const, mode: _mode, body: _body, value: _value, bounce: _bounce, init: _init };
}

export function loadGetterTupleDeployParameters(source: TupleReader) {
    const _mode = source.readBigNumber();
    const _body = source.readCellOpt();
    const _value = source.readBigNumber();
    const _bounce = source.readBoolean();
    const _init = loadGetterTupleStateInit(source);
    return { $$type: 'DeployParameters' as const, mode: _mode, body: _body, value: _value, bounce: _bounce, init: _init };
}

export function storeTupleDeployParameters(source: DeployParameters) {
    const builder = new TupleBuilder();
    builder.writeNumber(source.mode);
    builder.writeCell(source.body);
    builder.writeNumber(source.value);
    builder.writeBoolean(source.bounce);
    builder.writeTuple(storeTupleStateInit(source.init));
    return builder.build();
}

export function dictValueParserDeployParameters(): DictionaryValue<DeployParameters> {
    return {
        serialize: (src, builder) => {
            builder.storeRef(beginCell().store(storeDeployParameters(src)).endCell());
        },
        parse: (src) => {
            return loadDeployParameters(src.loadRef().beginParse());
        }
    }
}

export type StdAddress = {
    $$type: 'StdAddress';
    workchain: bigint;
    address: bigint;
}

export function storeStdAddress(src: StdAddress) {
    return (builder: Builder) => {
        const b_0 = builder;
        b_0.storeInt(src.workchain, 8);
        b_0.storeUint(src.address, 256);
    };
}

export function loadStdAddress(slice: Slice) {
    const sc_0 = slice;
    const _workchain = sc_0.loadIntBig(8);
    const _address = sc_0.loadUintBig(256);
    return { $$type: 'StdAddress' as const, workchain: _workchain, address: _address };
}

export function loadTupleStdAddress(source: TupleReader) {
    const _workchain = source.readBigNumber();
    const _address = source.readBigNumber();
    return { $$type: 'StdAddress' as const, workchain: _workchain, address: _address };
}

export function loadGetterTupleStdAddress(source: TupleReader) {
    const _workchain = source.readBigNumber();
    const _address = source.readBigNumber();
    return { $$type: 'StdAddress' as const, workchain: _workchain, address: _address };
}

export function storeTupleStdAddress(source: StdAddress) {
    const builder = new TupleBuilder();
    builder.writeNumber(source.workchain);
    builder.writeNumber(source.address);
    return builder.build();
}

export function dictValueParserStdAddress(): DictionaryValue<StdAddress> {
    return {
        serialize: (src, builder) => {
            builder.storeRef(beginCell().store(storeStdAddress(src)).endCell());
        },
        parse: (src) => {
            return loadStdAddress(src.loadRef().beginParse());
        }
    }
}

export type VarAddress = {
    $$type: 'VarAddress';
    workchain: bigint;
    address: Slice;
}

export function storeVarAddress(src: VarAddress) {
    return (builder: Builder) => {
        const b_0 = builder;
        b_0.storeInt(src.workchain, 32);
        b_0.storeRef(src.address.asCell());
    };
}

export function loadVarAddress(slice: Slice) {
    const sc_0 = slice;
    const _workchain = sc_0.loadIntBig(32);
    const _address = sc_0.loadRef().asSlice();
    return { $$type: 'VarAddress' as const, workchain: _workchain, address: _address };
}

export function loadTupleVarAddress(source: TupleReader) {
    const _workchain = source.readBigNumber();
    const _address = source.readCell().asSlice();
    return { $$type: 'VarAddress' as const, workchain: _workchain, address: _address };
}

export function loadGetterTupleVarAddress(source: TupleReader) {
    const _workchain = source.readBigNumber();
    const _address = source.readCell().asSlice();
    return { $$type: 'VarAddress' as const, workchain: _workchain, address: _address };
}

export function storeTupleVarAddress(source: VarAddress) {
    const builder = new TupleBuilder();
    builder.writeNumber(source.workchain);
    builder.writeSlice(source.address.asCell());
    return builder.build();
}

export function dictValueParserVarAddress(): DictionaryValue<VarAddress> {
    return {
        serialize: (src, builder) => {
            builder.storeRef(beginCell().store(storeVarAddress(src)).endCell());
        },
        parse: (src) => {
            return loadVarAddress(src.loadRef().beginParse());
        }
    }
}

export type BasechainAddress = {
    $$type: 'BasechainAddress';
    hash: bigint | null;
}

export function storeBasechainAddress(src: BasechainAddress) {
    return (builder: Builder) => {
        const b_0 = builder;
        if (src.hash !== null && src.hash !== undefined) { b_0.storeBit(true).storeInt(src.hash, 257); } else { b_0.storeBit(false); }
    };
}

export function loadBasechainAddress(slice: Slice) {
    const sc_0 = slice;
    const _hash = sc_0.loadBit() ? sc_0.loadIntBig(257) : null;
    return { $$type: 'BasechainAddress' as const, hash: _hash };
}

export function loadTupleBasechainAddress(source: TupleReader) {
    const _hash = source.readBigNumberOpt();
    return { $$type: 'BasechainAddress' as const, hash: _hash };
}

export function loadGetterTupleBasechainAddress(source: TupleReader) {
    const _hash = source.readBigNumberOpt();
    return { $$type: 'BasechainAddress' as const, hash: _hash };
}

export function storeTupleBasechainAddress(source: BasechainAddress) {
    const builder = new TupleBuilder();
    builder.writeNumber(source.hash);
    return builder.build();
}

export function dictValueParserBasechainAddress(): DictionaryValue<BasechainAddress> {
    return {
        serialize: (src, builder) => {
            builder.storeRef(beginCell().store(storeBasechainAddress(src)).endCell());
        },
        parse: (src) => {
            return loadBasechainAddress(src.loadRef().beginParse());
        }
    }
}

export type JettonTransfer = {
    $$type: 'JettonTransfer';
    queryId: bigint;
    amount: bigint;
    destination: Address;
    responseDestination: Address | null;
    customPayload: Cell | null;
    forwardTonAmount: bigint;
    forwardPayload: Slice;
}

export function storeJettonTransfer(src: JettonTransfer) {
    return (builder: Builder) => {
        const b_0 = builder;
        b_0.storeUint(260734629, 32);
        b_0.storeUint(src.queryId, 64);
        b_0.storeCoins(src.amount);
        b_0.storeAddress(src.destination);
        b_0.storeAddress(src.responseDestination);
        if (src.customPayload !== null && src.customPayload !== undefined) { b_0.storeBit(true).storeRef(src.customPayload); } else { b_0.storeBit(false); }
        b_0.storeCoins(src.forwardTonAmount);
        b_0.storeBuilder(src.forwardPayload.asBuilder());
    };
}

export function loadJettonTransfer(slice: Slice) {
    const sc_0 = slice;
    if (sc_0.loadUint(32) !== 260734629) { throw Error('Invalid prefix'); }
    const _queryId = sc_0.loadUintBig(64);
    const _amount = sc_0.loadCoins();
    const _destination = sc_0.loadAddress();
    const _responseDestination = sc_0.loadMaybeAddress();
    const _customPayload = sc_0.loadBit() ? sc_0.loadRef() : null;
    const _forwardTonAmount = sc_0.loadCoins();
    const _forwardPayload = sc_0;
    return { $$type: 'JettonTransfer' as const, queryId: _queryId, amount: _amount, destination: _destination, responseDestination: _responseDestination, customPayload: _customPayload, forwardTonAmount: _forwardTonAmount, forwardPayload: _forwardPayload };
}

export function loadTupleJettonTransfer(source: TupleReader) {
    const _queryId = source.readBigNumber();
    const _amount = source.readBigNumber();
    const _destination = source.readAddress();
    const _responseDestination = source.readAddressOpt();
    const _customPayload = source.readCellOpt();
    const _forwardTonAmount = source.readBigNumber();
    const _forwardPayload = source.readCell().asSlice();
    return { $$type: 'JettonTransfer' as const, queryId: _queryId, amount: _amount, destination: _destination, responseDestination: _responseDestination, customPayload: _customPayload, forwardTonAmount: _forwardTonAmount, forwardPayload: _forwardPayload };
}

export function loadGetterTupleJettonTransfer(source: TupleReader) {
    const _queryId = source.readBigNumber();
    const _amount = source.readBigNumber();
    const _destination = source.readAddress();
    const _responseDestination = source.readAddressOpt();
    const _customPayload = source.readCellOpt();
    const _forwardTonAmount = source.readBigNumber();
    const _forwardPayload = source.readCell().asSlice();
    return { $$type: 'JettonTransfer' as const, queryId: _queryId, amount: _amount, destination: _destination, responseDestination: _responseDestination, customPayload: _customPayload, forwardTonAmount: _forwardTonAmount, forwardPayload: _forwardPayload };
}

export function storeTupleJettonTransfer(source: JettonTransfer) {
    const builder = new TupleBuilder();
    builder.writeNumber(source.queryId);
    builder.writeNumber(source.amount);
    builder.writeAddress(source.destination);
    builder.writeAddress(source.responseDestination);
    builder.writeCell(source.customPayload);
    builder.writeNumber(source.forwardTonAmount);
    builder.writeSlice(source.forwardPayload.asCell());
    return builder.build();
}

export function dictValueParserJettonTransfer(): DictionaryValue<JettonTransfer> {
    return {
        serialize: (src, builder) => {
            builder.storeRef(beginCell().store(storeJettonTransfer(src)).endCell());
        },
        parse: (src) => {
            return loadJettonTransfer(src.loadRef().beginParse());
        }
    }
}

export type JettonTransferInternal = {
    $$type: 'JettonTransferInternal';
    queryId: bigint;
    amount: bigint;
    sender: Address;
    responseDestination: Address | null;
    forwardTonAmount: bigint;
    forwardPayload: Slice;
}

export function storeJettonTransferInternal(src: JettonTransferInternal) {
    return (builder: Builder) => {
        const b_0 = builder;
        b_0.storeUint(395134233, 32);
        b_0.storeUint(src.queryId, 64);
        b_0.storeCoins(src.amount);
        b_0.storeAddress(src.sender);
        b_0.storeAddress(src.responseDestination);
        b_0.storeCoins(src.forwardTonAmount);
        b_0.storeBuilder(src.forwardPayload.asBuilder());
    };
}

export function loadJettonTransferInternal(slice: Slice) {
    const sc_0 = slice;
    if (sc_0.loadUint(32) !== 395134233) { throw Error('Invalid prefix'); }
    const _queryId = sc_0.loadUintBig(64);
    const _amount = sc_0.loadCoins();
    const _sender = sc_0.loadAddress();
    const _responseDestination = sc_0.loadMaybeAddress();
    const _forwardTonAmount = sc_0.loadCoins();
    const _forwardPayload = sc_0;
    return { $$type: 'JettonTransferInternal' as const, queryId: _queryId, amount: _amount, sender: _sender, responseDestination: _responseDestination, forwardTonAmount: _forwardTonAmount, forwardPayload: _forwardPayload };
}

export function loadTupleJettonTransferInternal(source: TupleReader) {
    const _queryId = source.readBigNumber();
    const _amount = source.readBigNumber();
    const _sender = source.readAddress();
    const _responseDestination = source.readAddressOpt();
    const _forwardTonAmount = source.readBigNumber();
    const _forwardPayload = source.readCell().asSlice();
    return { $$type: 'JettonTransferInternal' as const, queryId: _queryId, amount: _amount, sender: _sender, responseDestination: _responseDestination, forwardTonAmount: _forwardTonAmount, forwardPayload: _forwardPayload };
}

export function loadGetterTupleJettonTransferInternal(source: TupleReader) {
    const _queryId = source.readBigNumber();
    const _amount = source.readBigNumber();
    const _sender = source.readAddress();
    const _responseDestination = source.readAddressOpt();
    const _forwardTonAmount = source.readBigNumber();
    const _forwardPayload = source.readCell().asSlice();
    return { $$type: 'JettonTransferInternal' as const, queryId: _queryId, amount: _amount, sender: _sender, responseDestination: _responseDestination, forwardTonAmount: _forwardTonAmount, forwardPayload: _forwardPayload };
}

export function storeTupleJettonTransferInternal(source: JettonTransferInternal) {
    const builder = new TupleBuilder();
    builder.writeNumber(source.queryId);
    builder.writeNumber(source.amount);
    builder.writeAddress(source.sender);
    builder.writeAddress(source.responseDestination);
    builder.writeNumber(source.forwardTonAmount);
    builder.writeSlice(source.forwardPayload.asCell());
    return builder.build();
}

export function dictValueParserJettonTransferInternal(): DictionaryValue<JettonTransferInternal> {
    return {
        serialize: (src, builder) => {
            builder.storeRef(beginCell().store(storeJettonTransferInternal(src)).endCell());
        },
        parse: (src) => {
            return loadJettonTransferInternal(src.loadRef().beginParse());
        }
    }
}

export type JettonNotification = {
    $$type: 'JettonNotification';
    queryId: bigint;
    amount: bigint;
    sender: Address;
    forwardPayload: Slice;
}

export function storeJettonNotification(src: JettonNotification) {
    return (builder: Builder) => {
        const b_0 = builder;
        b_0.storeUint(1935855772, 32);
        b_0.storeUint(src.queryId, 64);
        b_0.storeCoins(src.amount);
        b_0.storeAddress(src.sender);
        b_0.storeBuilder(src.forwardPayload.asBuilder());
    };
}

export function loadJettonNotification(slice: Slice) {
    const sc_0 = slice;
    if (sc_0.loadUint(32) !== 1935855772) { throw Error('Invalid prefix'); }
    const _queryId = sc_0.loadUintBig(64);
    const _amount = sc_0.loadCoins();
    const _sender = sc_0.loadAddress();
    const _forwardPayload = sc_0;
    return { $$type: 'JettonNotification' as const, queryId: _queryId, amount: _amount, sender: _sender, forwardPayload: _forwardPayload };
}

export function loadTupleJettonNotification(source: TupleReader) {
    const _queryId = source.readBigNumber();
    const _amount = source.readBigNumber();
    const _sender = source.readAddress();
    const _forwardPayload = source.readCell().asSlice();
    return { $$type: 'JettonNotification' as const, queryId: _queryId, amount: _amount, sender: _sender, forwardPayload: _forwardPayload };
}

export function loadGetterTupleJettonNotification(source: TupleReader) {
    const _queryId = source.readBigNumber();
    const _amount = source.readBigNumber();
    const _sender = source.readAddress();
    const _forwardPayload = source.readCell().asSlice();
    return { $$type: 'JettonNotification' as const, queryId: _queryId, amount: _amount, sender: _sender, forwardPayload: _forwardPayload };
}

export function storeTupleJettonNotification(source: JettonNotification) {
    const builder = new TupleBuilder();
    builder.writeNumber(source.queryId);
    builder.writeNumber(source.amount);
    builder.writeAddress(source.sender);
    builder.writeSlice(source.forwardPayload.asCell());
    return builder.build();
}

export function dictValueParserJettonNotification(): DictionaryValue<JettonNotification> {
    return {
        serialize: (src, builder) => {
            builder.storeRef(beginCell().store(storeJettonNotification(src)).endCell());
        },
        parse: (src) => {
            return loadJettonNotification(src.loadRef().beginParse());
        }
    }
}

export type JettonBurn = {
    $$type: 'JettonBurn';
    queryId: bigint;
    amount: bigint;
    responseDestination: Address | null;
    customPayload: Cell | null;
}

export function storeJettonBurn(src: JettonBurn) {
    return (builder: Builder) => {
        const b_0 = builder;
        b_0.storeUint(1499400124, 32);
        b_0.storeUint(src.queryId, 64);
        b_0.storeCoins(src.amount);
        b_0.storeAddress(src.responseDestination);
        if (src.customPayload !== null && src.customPayload !== undefined) { b_0.storeBit(true).storeRef(src.customPayload); } else { b_0.storeBit(false); }
    };
}

export function loadJettonBurn(slice: Slice) {
    const sc_0 = slice;
    if (sc_0.loadUint(32) !== 1499400124) { throw Error('Invalid prefix'); }
    const _queryId = sc_0.loadUintBig(64);
    const _amount = sc_0.loadCoins();
    const _responseDestination = sc_0.loadMaybeAddress();
    const _customPayload = sc_0.loadBit() ? sc_0.loadRef() : null;
    return { $$type: 'JettonBurn' as const, queryId: _queryId, amount: _amount, responseDestination: _responseDestination, customPayload: _customPayload };
}

export function loadTupleJettonBurn(source: TupleReader) {
    const _queryId = source.readBigNumber();
    const _amount = source.readBigNumber();
    const _responseDestination = source.readAddressOpt();
    const _customPayload = source.readCellOpt();
    return { $$type: 'JettonBurn' as const, queryId: _queryId, amount: _amount, responseDestination: _responseDestination, customPayload: _customPayload };
}

export function loadGetterTupleJettonBurn(source: TupleReader) {
    const _queryId = source.readBigNumber();
    const _amount = source.readBigNumber();
    const _responseDestination = source.readAddressOpt();
    const _customPayload = source.readCellOpt();
    return { $$type: 'JettonBurn' as const, queryId: _queryId, amount: _amount, responseDestination: _responseDestination, customPayload: _customPayload };
}

export function storeTupleJettonBurn(source: JettonBurn) {
    const builder = new TupleBuilder();
    builder.writeNumber(source.queryId);
    builder.writeNumber(source.amount);
    builder.writeAddress(source.responseDestination);
    builder.writeCell(source.customPayload);
    return builder.build();
}

export function dictValueParserJettonBurn(): DictionaryValue<JettonBurn> {
    return {
        serialize: (src, builder) => {
            builder.storeRef(beginCell().store(storeJettonBurn(src)).endCell());
        },
        parse: (src) => {
            return loadJettonBurn(src.loadRef().beginParse());
        }
    }
}

export type JettonBurnNotification = {
    $$type: 'JettonBurnNotification';
    queryId: bigint;
    amount: bigint;
    sender: Address;
    responseDestination: Address | null;
    customPayload: Cell | null;
}

export function storeJettonBurnNotification(src: JettonBurnNotification) {
    return (builder: Builder) => {
        const b_0 = builder;
        b_0.storeUint(2078119902, 32);
        b_0.storeUint(src.queryId, 64);
        b_0.storeCoins(src.amount);
        b_0.storeAddress(src.sender);
        b_0.storeAddress(src.responseDestination);
        if (src.customPayload !== null && src.customPayload !== undefined) { b_0.storeBit(true).storeRef(src.customPayload); } else { b_0.storeBit(false); }
    };
}

export function loadJettonBurnNotification(slice: Slice) {
    const sc_0 = slice;
    if (sc_0.loadUint(32) !== 2078119902) { throw Error('Invalid prefix'); }
    const _queryId = sc_0.loadUintBig(64);
    const _amount = sc_0.loadCoins();
    const _sender = sc_0.loadAddress();
    const _responseDestination = sc_0.loadMaybeAddress();
    const _customPayload = sc_0.loadBit() ? sc_0.loadRef() : null;
    return { $$type: 'JettonBurnNotification' as const, queryId: _queryId, amount: _amount, sender: _sender, responseDestination: _responseDestination, customPayload: _customPayload };
}

export function loadTupleJettonBurnNotification(source: TupleReader) {
    const _queryId = source.readBigNumber();
    const _amount = source.readBigNumber();
    const _sender = source.readAddress();
    const _responseDestination = source.readAddressOpt();
    const _customPayload = source.readCellOpt();
    return { $$type: 'JettonBurnNotification' as const, queryId: _queryId, amount: _amount, sender: _sender, responseDestination: _responseDestination, customPayload: _customPayload };
}

export function loadGetterTupleJettonBurnNotification(source: TupleReader) {
    const _queryId = source.readBigNumber();
    const _amount = source.readBigNumber();
    const _sender = source.readAddress();
    const _responseDestination = source.readAddressOpt();
    const _customPayload = source.readCellOpt();
    return { $$type: 'JettonBurnNotification' as const, queryId: _queryId, amount: _amount, sender: _sender, responseDestination: _responseDestination, customPayload: _customPayload };
}

export function storeTupleJettonBurnNotification(source: JettonBurnNotification) {
    const builder = new TupleBuilder();
    builder.writeNumber(source.queryId);
    builder.writeNumber(source.amount);
    builder.writeAddress(source.sender);
    builder.writeAddress(source.responseDestination);
    builder.writeCell(source.customPayload);
    return builder.build();
}

export function dictValueParserJettonBurnNotification(): DictionaryValue<JettonBurnNotification> {
    return {
        serialize: (src, builder) => {
            builder.storeRef(beginCell().store(storeJettonBurnNotification(src)).endCell());
        },
        parse: (src) => {
            return loadJettonBurnNotification(src.loadRef().beginParse());
        }
    }
}

export type JettonExcesses = {
    $$type: 'JettonExcesses';
    queryId: bigint;
}

export function storeJettonExcesses(src: JettonExcesses) {
    return (builder: Builder) => {
        const b_0 = builder;
        b_0.storeUint(3576854235, 32);
        b_0.storeUint(src.queryId, 64);
    };
}

export function loadJettonExcesses(slice: Slice) {
    const sc_0 = slice;
    if (sc_0.loadUint(32) !== 3576854235) { throw Error('Invalid prefix'); }
    const _queryId = sc_0.loadUintBig(64);
    return { $$type: 'JettonExcesses' as const, queryId: _queryId };
}

export function loadTupleJettonExcesses(source: TupleReader) {
    const _queryId = source.readBigNumber();
    return { $$type: 'JettonExcesses' as const, queryId: _queryId };
}

export function loadGetterTupleJettonExcesses(source: TupleReader) {
    const _queryId = source.readBigNumber();
    return { $$type: 'JettonExcesses' as const, queryId: _queryId };
}

export function storeTupleJettonExcesses(source: JettonExcesses) {
    const builder = new TupleBuilder();
    builder.writeNumber(source.queryId);
    return builder.build();
}

export function dictValueParserJettonExcesses(): DictionaryValue<JettonExcesses> {
    return {
        serialize: (src, builder) => {
            builder.storeRef(beginCell().store(storeJettonExcesses(src)).endCell());
        },
        parse: (src) => {
            return loadJettonExcesses(src.loadRef().beginParse());
        }
    }
}

export type ProvideWalletAddress = {
    $$type: 'ProvideWalletAddress';
    queryId: bigint;
    ownerAddress: Address;
    includeAddress: boolean;
}

export function storeProvideWalletAddress(src: ProvideWalletAddress) {
    return (builder: Builder) => {
        const b_0 = builder;
        b_0.storeUint(745978227, 32);
        b_0.storeUint(src.queryId, 64);
        b_0.storeAddress(src.ownerAddress);
        b_0.storeBit(src.includeAddress);
    };
}

export function loadProvideWalletAddress(slice: Slice) {
    const sc_0 = slice;
    if (sc_0.loadUint(32) !== 745978227) { throw Error('Invalid prefix'); }
    const _queryId = sc_0.loadUintBig(64);
    const _ownerAddress = sc_0.loadAddress();
    const _includeAddress = sc_0.loadBit();
    return { $$type: 'ProvideWalletAddress' as const, queryId: _queryId, ownerAddress: _ownerAddress, includeAddress: _includeAddress };
}

export function loadTupleProvideWalletAddress(source: TupleReader) {
    const _queryId = source.readBigNumber();
    const _ownerAddress = source.readAddress();
    const _includeAddress = source.readBoolean();
    return { $$type: 'ProvideWalletAddress' as const, queryId: _queryId, ownerAddress: _ownerAddress, includeAddress: _includeAddress };
}

export function loadGetterTupleProvideWalletAddress(source: TupleReader) {
    const _queryId = source.readBigNumber();
    const _ownerAddress = source.readAddress();
    const _includeAddress = source.readBoolean();
    return { $$type: 'ProvideWalletAddress' as const, queryId: _queryId, ownerAddress: _ownerAddress, includeAddress: _includeAddress };
}

export function storeTupleProvideWalletAddress(source: ProvideWalletAddress) {
    const builder = new TupleBuilder();
    builder.writeNumber(source.queryId);
    builder.writeAddress(source.ownerAddress);
    builder.writeBoolean(source.includeAddress);
    return builder.build();
}

export function dictValueParserProvideWalletAddress(): DictionaryValue<ProvideWalletAddress> {
    return {
        serialize: (src, builder) => {
            builder.storeRef(beginCell().store(storeProvideWalletAddress(src)).endCell());
        },
        parse: (src) => {
            return loadProvideWalletAddress(src.loadRef().beginParse());
        }
    }
}

export type TakeWalletAddress = {
    $$type: 'TakeWalletAddress';
    queryId: bigint;
    walletAddress: Address | null;
    ownerAddress: Cell | null;
}

export function storeTakeWalletAddress(src: TakeWalletAddress) {
    return (builder: Builder) => {
        const b_0 = builder;
        b_0.storeUint(3513996288, 32);
        b_0.storeUint(src.queryId, 64);
        b_0.storeAddress(src.walletAddress);
        if (src.ownerAddress !== null && src.ownerAddress !== undefined) { b_0.storeBit(true).storeRef(src.ownerAddress); } else { b_0.storeBit(false); }
    };
}

export function loadTakeWalletAddress(slice: Slice) {
    const sc_0 = slice;
    if (sc_0.loadUint(32) !== 3513996288) { throw Error('Invalid prefix'); }
    const _queryId = sc_0.loadUintBig(64);
    const _walletAddress = sc_0.loadMaybeAddress();
    const _ownerAddress = sc_0.loadBit() ? sc_0.loadRef() : null;
    return { $$type: 'TakeWalletAddress' as const, queryId: _queryId, walletAddress: _walletAddress, ownerAddress: _ownerAddress };
}

export function loadTupleTakeWalletAddress(source: TupleReader) {
    const _queryId = source.readBigNumber();
    const _walletAddress = source.readAddressOpt();
    const _ownerAddress = source.readCellOpt();
    return { $$type: 'TakeWalletAddress' as const, queryId: _queryId, walletAddress: _walletAddress, ownerAddress: _ownerAddress };
}

export function loadGetterTupleTakeWalletAddress(source: TupleReader) {
    const _queryId = source.readBigNumber();
    const _walletAddress = source.readAddressOpt();
    const _ownerAddress = source.readCellOpt();
    return { $$type: 'TakeWalletAddress' as const, queryId: _queryId, walletAddress: _walletAddress, ownerAddress: _ownerAddress };
}

export function storeTupleTakeWalletAddress(source: TakeWalletAddress) {
    const builder = new TupleBuilder();
    builder.writeNumber(source.queryId);
    builder.writeAddress(source.walletAddress);
    builder.writeCell(source.ownerAddress);
    return builder.build();
}

export function dictValueParserTakeWalletAddress(): DictionaryValue<TakeWalletAddress> {
    return {
        serialize: (src, builder) => {
            builder.storeRef(beginCell().store(storeTakeWalletAddress(src)).endCell());
        },
        parse: (src) => {
            return loadTakeWalletAddress(src.loadRef().beginParse());
        }
    }
}

export type CreateToken = {
    $$type: 'CreateToken';
    queryId: bigint;
    salt: bigint;
    content: Cell;
    initialBuyTon: bigint;
}

export function storeCreateToken(src: CreateToken) {
    return (builder: Builder) => {
        const b_0 = builder;
        b_0.storeUint(1280311297, 32);
        b_0.storeUint(src.queryId, 64);
        b_0.storeUint(src.salt, 64);
        b_0.storeRef(src.content);
        b_0.storeCoins(src.initialBuyTon);
    };
}

export function loadCreateToken(slice: Slice) {
    const sc_0 = slice;
    if (sc_0.loadUint(32) !== 1280311297) { throw Error('Invalid prefix'); }
    const _queryId = sc_0.loadUintBig(64);
    const _salt = sc_0.loadUintBig(64);
    const _content = sc_0.loadRef();
    const _initialBuyTon = sc_0.loadCoins();
    return { $$type: 'CreateToken' as const, queryId: _queryId, salt: _salt, content: _content, initialBuyTon: _initialBuyTon };
}

export function loadTupleCreateToken(source: TupleReader) {
    const _queryId = source.readBigNumber();
    const _salt = source.readBigNumber();
    const _content = source.readCell();
    const _initialBuyTon = source.readBigNumber();
    return { $$type: 'CreateToken' as const, queryId: _queryId, salt: _salt, content: _content, initialBuyTon: _initialBuyTon };
}

export function loadGetterTupleCreateToken(source: TupleReader) {
    const _queryId = source.readBigNumber();
    const _salt = source.readBigNumber();
    const _content = source.readCell();
    const _initialBuyTon = source.readBigNumber();
    return { $$type: 'CreateToken' as const, queryId: _queryId, salt: _salt, content: _content, initialBuyTon: _initialBuyTon };
}

export function storeTupleCreateToken(source: CreateToken) {
    const builder = new TupleBuilder();
    builder.writeNumber(source.queryId);
    builder.writeNumber(source.salt);
    builder.writeCell(source.content);
    builder.writeNumber(source.initialBuyTon);
    return builder.build();
}

export function dictValueParserCreateToken(): DictionaryValue<CreateToken> {
    return {
        serialize: (src, builder) => {
            builder.storeRef(beginCell().store(storeCreateToken(src)).endCell());
        },
        parse: (src) => {
            return loadCreateToken(src.loadRef().beginParse());
        }
    }
}

export type JettonSetup = {
    $$type: 'JettonSetup';
    queryId: bigint;
    treasury: Address;
    liquidityManager: Address;
    dex: DexConfig;
    content: Cell;
    launchFee: bigint;
    initialBuyTon: bigint;
}

export function storeJettonSetup(src: JettonSetup) {
    return (builder: Builder) => {
        const b_0 = builder;
        b_0.storeUint(1280311298, 32);
        b_0.storeUint(src.queryId, 64);
        b_0.storeAddress(src.treasury);
        b_0.storeAddress(src.liquidityManager);
        const b_1 = new Builder();
        b_1.store(storeDexConfig(src.dex));
        b_1.storeRef(src.content);
        b_1.storeCoins(src.launchFee);
        b_1.storeCoins(src.initialBuyTon);
        b_0.storeRef(b_1.endCell());
    };
}

export function loadJettonSetup(slice: Slice) {
    const sc_0 = slice;
    if (sc_0.loadUint(32) !== 1280311298) { throw Error('Invalid prefix'); }
    const _queryId = sc_0.loadUintBig(64);
    const _treasury = sc_0.loadAddress();
    const _liquidityManager = sc_0.loadAddress();
    const sc_1 = sc_0.loadRef().beginParse();
    const _dex = loadDexConfig(sc_1);
    const _content = sc_1.loadRef();
    const _launchFee = sc_1.loadCoins();
    const _initialBuyTon = sc_1.loadCoins();
    return { $$type: 'JettonSetup' as const, queryId: _queryId, treasury: _treasury, liquidityManager: _liquidityManager, dex: _dex, content: _content, launchFee: _launchFee, initialBuyTon: _initialBuyTon };
}

export function loadTupleJettonSetup(source: TupleReader) {
    const _queryId = source.readBigNumber();
    const _treasury = source.readAddress();
    const _liquidityManager = source.readAddress();
    const _dex = loadTupleDexConfig(source);
    const _content = source.readCell();
    const _launchFee = source.readBigNumber();
    const _initialBuyTon = source.readBigNumber();
    return { $$type: 'JettonSetup' as const, queryId: _queryId, treasury: _treasury, liquidityManager: _liquidityManager, dex: _dex, content: _content, launchFee: _launchFee, initialBuyTon: _initialBuyTon };
}

export function loadGetterTupleJettonSetup(source: TupleReader) {
    const _queryId = source.readBigNumber();
    const _treasury = source.readAddress();
    const _liquidityManager = source.readAddress();
    const _dex = loadGetterTupleDexConfig(source);
    const _content = source.readCell();
    const _launchFee = source.readBigNumber();
    const _initialBuyTon = source.readBigNumber();
    return { $$type: 'JettonSetup' as const, queryId: _queryId, treasury: _treasury, liquidityManager: _liquidityManager, dex: _dex, content: _content, launchFee: _launchFee, initialBuyTon: _initialBuyTon };
}

export function storeTupleJettonSetup(source: JettonSetup) {
    const builder = new TupleBuilder();
    builder.writeNumber(source.queryId);
    builder.writeAddress(source.treasury);
    builder.writeAddress(source.liquidityManager);
    builder.writeTuple(storeTupleDexConfig(source.dex));
    builder.writeCell(source.content);
    builder.writeNumber(source.launchFee);
    builder.writeNumber(source.initialBuyTon);
    return builder.build();
}

export function dictValueParserJettonSetup(): DictionaryValue<JettonSetup> {
    return {
        serialize: (src, builder) => {
            builder.storeRef(beginCell().store(storeJettonSetup(src)).endCell());
        },
        parse: (src) => {
            return loadJettonSetup(src.loadRef().beginParse());
        }
    }
}

export type Buy = {
    $$type: 'Buy';
    queryId: bigint;
    tonAmount: bigint;
    minTokensOut: bigint;
    referrer: Address | null;
}

export function storeBuy(src: Buy) {
    return (builder: Builder) => {
        const b_0 = builder;
        b_0.storeUint(1280311299, 32);
        b_0.storeUint(src.queryId, 64);
        b_0.storeCoins(src.tonAmount);
        b_0.storeCoins(src.minTokensOut);
        b_0.storeAddress(src.referrer);
    };
}

export function loadBuy(slice: Slice) {
    const sc_0 = slice;
    if (sc_0.loadUint(32) !== 1280311299) { throw Error('Invalid prefix'); }
    const _queryId = sc_0.loadUintBig(64);
    const _tonAmount = sc_0.loadCoins();
    const _minTokensOut = sc_0.loadCoins();
    const _referrer = sc_0.loadMaybeAddress();
    return { $$type: 'Buy' as const, queryId: _queryId, tonAmount: _tonAmount, minTokensOut: _minTokensOut, referrer: _referrer };
}

export function loadTupleBuy(source: TupleReader) {
    const _queryId = source.readBigNumber();
    const _tonAmount = source.readBigNumber();
    const _minTokensOut = source.readBigNumber();
    const _referrer = source.readAddressOpt();
    return { $$type: 'Buy' as const, queryId: _queryId, tonAmount: _tonAmount, minTokensOut: _minTokensOut, referrer: _referrer };
}

export function loadGetterTupleBuy(source: TupleReader) {
    const _queryId = source.readBigNumber();
    const _tonAmount = source.readBigNumber();
    const _minTokensOut = source.readBigNumber();
    const _referrer = source.readAddressOpt();
    return { $$type: 'Buy' as const, queryId: _queryId, tonAmount: _tonAmount, minTokensOut: _minTokensOut, referrer: _referrer };
}

export function storeTupleBuy(source: Buy) {
    const builder = new TupleBuilder();
    builder.writeNumber(source.queryId);
    builder.writeNumber(source.tonAmount);
    builder.writeNumber(source.minTokensOut);
    builder.writeAddress(source.referrer);
    return builder.build();
}

export function dictValueParserBuy(): DictionaryValue<Buy> {
    return {
        serialize: (src, builder) => {
            builder.storeRef(beginCell().store(storeBuy(src)).endCell());
        },
        parse: (src) => {
            return loadBuy(src.loadRef().beginParse());
        }
    }
}

export type DexConfig = {
    $$type: 'DexConfig';
    router: Address;
    ptonWallet: Address;
}

export function storeDexConfig(src: DexConfig) {
    return (builder: Builder) => {
        const b_0 = builder;
        b_0.storeAddress(src.router);
        b_0.storeAddress(src.ptonWallet);
    };
}

export function loadDexConfig(slice: Slice) {
    const sc_0 = slice;
    const _router = sc_0.loadAddress();
    const _ptonWallet = sc_0.loadAddress();
    return { $$type: 'DexConfig' as const, router: _router, ptonWallet: _ptonWallet };
}

export function loadTupleDexConfig(source: TupleReader) {
    const _router = source.readAddress();
    const _ptonWallet = source.readAddress();
    return { $$type: 'DexConfig' as const, router: _router, ptonWallet: _ptonWallet };
}

export function loadGetterTupleDexConfig(source: TupleReader) {
    const _router = source.readAddress();
    const _ptonWallet = source.readAddress();
    return { $$type: 'DexConfig' as const, router: _router, ptonWallet: _ptonWallet };
}

export function storeTupleDexConfig(source: DexConfig) {
    const builder = new TupleBuilder();
    builder.writeAddress(source.router);
    builder.writeAddress(source.ptonWallet);
    return builder.build();
}

export function dictValueParserDexConfig(): DictionaryValue<DexConfig> {
    return {
        serialize: (src, builder) => {
            builder.storeRef(beginCell().store(storeDexConfig(src)).endCell());
        },
        parse: (src) => {
            return loadDexConfig(src.loadRef().beginParse());
        }
    }
}

export type Migrate = {
    $$type: 'Migrate';
    queryId: bigint;
}

export function storeMigrate(src: Migrate) {
    return (builder: Builder) => {
        const b_0 = builder;
        b_0.storeUint(1280311300, 32);
        b_0.storeUint(src.queryId, 64);
    };
}

export function loadMigrate(slice: Slice) {
    const sc_0 = slice;
    if (sc_0.loadUint(32) !== 1280311300) { throw Error('Invalid prefix'); }
    const _queryId = sc_0.loadUintBig(64);
    return { $$type: 'Migrate' as const, queryId: _queryId };
}

export function loadTupleMigrate(source: TupleReader) {
    const _queryId = source.readBigNumber();
    return { $$type: 'Migrate' as const, queryId: _queryId };
}

export function loadGetterTupleMigrate(source: TupleReader) {
    const _queryId = source.readBigNumber();
    return { $$type: 'Migrate' as const, queryId: _queryId };
}

export function storeTupleMigrate(source: Migrate) {
    const builder = new TupleBuilder();
    builder.writeNumber(source.queryId);
    return builder.build();
}

export function dictValueParserMigrate(): DictionaryValue<Migrate> {
    return {
        serialize: (src, builder) => {
            builder.storeRef(beginCell().store(storeMigrate(src)).endCell());
        },
        parse: (src) => {
            return loadMigrate(src.loadRef().beginParse());
        }
    }
}

export type FactoryWithdraw = {
    $$type: 'FactoryWithdraw';
    queryId: bigint;
}

export function storeFactoryWithdraw(src: FactoryWithdraw) {
    return (builder: Builder) => {
        const b_0 = builder;
        b_0.storeUint(1280311301, 32);
        b_0.storeUint(src.queryId, 64);
    };
}

export function loadFactoryWithdraw(slice: Slice) {
    const sc_0 = slice;
    if (sc_0.loadUint(32) !== 1280311301) { throw Error('Invalid prefix'); }
    const _queryId = sc_0.loadUintBig(64);
    return { $$type: 'FactoryWithdraw' as const, queryId: _queryId };
}

export function loadTupleFactoryWithdraw(source: TupleReader) {
    const _queryId = source.readBigNumber();
    return { $$type: 'FactoryWithdraw' as const, queryId: _queryId };
}

export function loadGetterTupleFactoryWithdraw(source: TupleReader) {
    const _queryId = source.readBigNumber();
    return { $$type: 'FactoryWithdraw' as const, queryId: _queryId };
}

export function storeTupleFactoryWithdraw(source: FactoryWithdraw) {
    const builder = new TupleBuilder();
    builder.writeNumber(source.queryId);
    return builder.build();
}

export function dictValueParserFactoryWithdraw(): DictionaryValue<FactoryWithdraw> {
    return {
        serialize: (src, builder) => {
            builder.storeRef(beginCell().store(storeFactoryWithdraw(src)).endCell());
        },
        parse: (src) => {
            return loadFactoryWithdraw(src.loadRef().beginParse());
        }
    }
}

export type TokenLaunched = {
    $$type: 'TokenLaunched';
    queryId: bigint;
    creator: Address;
    salt: bigint;
    initialBuyTon: bigint;
}

export function storeTokenLaunched(src: TokenLaunched) {
    return (builder: Builder) => {
        const b_0 = builder;
        b_0.storeUint(1280311553, 32);
        b_0.storeUint(src.queryId, 64);
        b_0.storeAddress(src.creator);
        b_0.storeUint(src.salt, 64);
        b_0.storeCoins(src.initialBuyTon);
    };
}

export function loadTokenLaunched(slice: Slice) {
    const sc_0 = slice;
    if (sc_0.loadUint(32) !== 1280311553) { throw Error('Invalid prefix'); }
    const _queryId = sc_0.loadUintBig(64);
    const _creator = sc_0.loadAddress();
    const _salt = sc_0.loadUintBig(64);
    const _initialBuyTon = sc_0.loadCoins();
    return { $$type: 'TokenLaunched' as const, queryId: _queryId, creator: _creator, salt: _salt, initialBuyTon: _initialBuyTon };
}

export function loadTupleTokenLaunched(source: TupleReader) {
    const _queryId = source.readBigNumber();
    const _creator = source.readAddress();
    const _salt = source.readBigNumber();
    const _initialBuyTon = source.readBigNumber();
    return { $$type: 'TokenLaunched' as const, queryId: _queryId, creator: _creator, salt: _salt, initialBuyTon: _initialBuyTon };
}

export function loadGetterTupleTokenLaunched(source: TupleReader) {
    const _queryId = source.readBigNumber();
    const _creator = source.readAddress();
    const _salt = source.readBigNumber();
    const _initialBuyTon = source.readBigNumber();
    return { $$type: 'TokenLaunched' as const, queryId: _queryId, creator: _creator, salt: _salt, initialBuyTon: _initialBuyTon };
}

export function storeTupleTokenLaunched(source: TokenLaunched) {
    const builder = new TupleBuilder();
    builder.writeNumber(source.queryId);
    builder.writeAddress(source.creator);
    builder.writeNumber(source.salt);
    builder.writeNumber(source.initialBuyTon);
    return builder.build();
}

export function dictValueParserTokenLaunched(): DictionaryValue<TokenLaunched> {
    return {
        serialize: (src, builder) => {
            builder.storeRef(beginCell().store(storeTokenLaunched(src)).endCell());
        },
        parse: (src) => {
            return loadTokenLaunched(src.loadRef().beginParse());
        }
    }
}

export type TradeEvent = {
    $$type: 'TradeEvent';
    queryId: bigint;
    trader: Address;
    isBuy: boolean;
    tonAmount: bigint;
    tokenAmount: bigint;
    creatorFee: bigint;
    platformFee: bigint;
    realTonRaised: bigint;
}

export function storeTradeEvent(src: TradeEvent) {
    return (builder: Builder) => {
        const b_0 = builder;
        b_0.storeUint(1280311554, 32);
        b_0.storeUint(src.queryId, 64);
        b_0.storeAddress(src.trader);
        b_0.storeBit(src.isBuy);
        b_0.storeCoins(src.tonAmount);
        b_0.storeCoins(src.tokenAmount);
        b_0.storeCoins(src.creatorFee);
        b_0.storeCoins(src.platformFee);
        b_0.storeCoins(src.realTonRaised);
    };
}

export function loadTradeEvent(slice: Slice) {
    const sc_0 = slice;
    if (sc_0.loadUint(32) !== 1280311554) { throw Error('Invalid prefix'); }
    const _queryId = sc_0.loadUintBig(64);
    const _trader = sc_0.loadAddress();
    const _isBuy = sc_0.loadBit();
    const _tonAmount = sc_0.loadCoins();
    const _tokenAmount = sc_0.loadCoins();
    const _creatorFee = sc_0.loadCoins();
    const _platformFee = sc_0.loadCoins();
    const _realTonRaised = sc_0.loadCoins();
    return { $$type: 'TradeEvent' as const, queryId: _queryId, trader: _trader, isBuy: _isBuy, tonAmount: _tonAmount, tokenAmount: _tokenAmount, creatorFee: _creatorFee, platformFee: _platformFee, realTonRaised: _realTonRaised };
}

export function loadTupleTradeEvent(source: TupleReader) {
    const _queryId = source.readBigNumber();
    const _trader = source.readAddress();
    const _isBuy = source.readBoolean();
    const _tonAmount = source.readBigNumber();
    const _tokenAmount = source.readBigNumber();
    const _creatorFee = source.readBigNumber();
    const _platformFee = source.readBigNumber();
    const _realTonRaised = source.readBigNumber();
    return { $$type: 'TradeEvent' as const, queryId: _queryId, trader: _trader, isBuy: _isBuy, tonAmount: _tonAmount, tokenAmount: _tokenAmount, creatorFee: _creatorFee, platformFee: _platformFee, realTonRaised: _realTonRaised };
}

export function loadGetterTupleTradeEvent(source: TupleReader) {
    const _queryId = source.readBigNumber();
    const _trader = source.readAddress();
    const _isBuy = source.readBoolean();
    const _tonAmount = source.readBigNumber();
    const _tokenAmount = source.readBigNumber();
    const _creatorFee = source.readBigNumber();
    const _platformFee = source.readBigNumber();
    const _realTonRaised = source.readBigNumber();
    return { $$type: 'TradeEvent' as const, queryId: _queryId, trader: _trader, isBuy: _isBuy, tonAmount: _tonAmount, tokenAmount: _tokenAmount, creatorFee: _creatorFee, platformFee: _platformFee, realTonRaised: _realTonRaised };
}

export function storeTupleTradeEvent(source: TradeEvent) {
    const builder = new TupleBuilder();
    builder.writeNumber(source.queryId);
    builder.writeAddress(source.trader);
    builder.writeBoolean(source.isBuy);
    builder.writeNumber(source.tonAmount);
    builder.writeNumber(source.tokenAmount);
    builder.writeNumber(source.creatorFee);
    builder.writeNumber(source.platformFee);
    builder.writeNumber(source.realTonRaised);
    return builder.build();
}

export function dictValueParserTradeEvent(): DictionaryValue<TradeEvent> {
    return {
        serialize: (src, builder) => {
            builder.storeRef(beginCell().store(storeTradeEvent(src)).endCell());
        },
        parse: (src) => {
            return loadTradeEvent(src.loadRef().beginParse());
        }
    }
}

export type ReferralPaidEvent = {
    $$type: 'ReferralPaidEvent';
    queryId: bigint;
    referrer: Address;
    trader: Address;
    referrerFee: bigint;
}

export function storeReferralPaidEvent(src: ReferralPaidEvent) {
    return (builder: Builder) => {
        const b_0 = builder;
        b_0.storeUint(1280311557, 32);
        b_0.storeUint(src.queryId, 64);
        b_0.storeAddress(src.referrer);
        b_0.storeAddress(src.trader);
        b_0.storeCoins(src.referrerFee);
    };
}

export function loadReferralPaidEvent(slice: Slice) {
    const sc_0 = slice;
    if (sc_0.loadUint(32) !== 1280311557) { throw Error('Invalid prefix'); }
    const _queryId = sc_0.loadUintBig(64);
    const _referrer = sc_0.loadAddress();
    const _trader = sc_0.loadAddress();
    const _referrerFee = sc_0.loadCoins();
    return { $$type: 'ReferralPaidEvent' as const, queryId: _queryId, referrer: _referrer, trader: _trader, referrerFee: _referrerFee };
}

export function loadTupleReferralPaidEvent(source: TupleReader) {
    const _queryId = source.readBigNumber();
    const _referrer = source.readAddress();
    const _trader = source.readAddress();
    const _referrerFee = source.readBigNumber();
    return { $$type: 'ReferralPaidEvent' as const, queryId: _queryId, referrer: _referrer, trader: _trader, referrerFee: _referrerFee };
}

export function loadGetterTupleReferralPaidEvent(source: TupleReader) {
    const _queryId = source.readBigNumber();
    const _referrer = source.readAddress();
    const _trader = source.readAddress();
    const _referrerFee = source.readBigNumber();
    return { $$type: 'ReferralPaidEvent' as const, queryId: _queryId, referrer: _referrer, trader: _trader, referrerFee: _referrerFee };
}

export function storeTupleReferralPaidEvent(source: ReferralPaidEvent) {
    const builder = new TupleBuilder();
    builder.writeNumber(source.queryId);
    builder.writeAddress(source.referrer);
    builder.writeAddress(source.trader);
    builder.writeNumber(source.referrerFee);
    return builder.build();
}

export function dictValueParserReferralPaidEvent(): DictionaryValue<ReferralPaidEvent> {
    return {
        serialize: (src, builder) => {
            builder.storeRef(beginCell().store(storeReferralPaidEvent(src)).endCell());
        },
        parse: (src) => {
            return loadReferralPaidEvent(src.loadRef().beginParse());
        }
    }
}

export type GraduatedEvent = {
    $$type: 'GraduatedEvent';
    queryId: bigint;
    realTonRaised: bigint;
}

export function storeGraduatedEvent(src: GraduatedEvent) {
    return (builder: Builder) => {
        const b_0 = builder;
        b_0.storeUint(1280311555, 32);
        b_0.storeUint(src.queryId, 64);
        b_0.storeCoins(src.realTonRaised);
    };
}

export function loadGraduatedEvent(slice: Slice) {
    const sc_0 = slice;
    if (sc_0.loadUint(32) !== 1280311555) { throw Error('Invalid prefix'); }
    const _queryId = sc_0.loadUintBig(64);
    const _realTonRaised = sc_0.loadCoins();
    return { $$type: 'GraduatedEvent' as const, queryId: _queryId, realTonRaised: _realTonRaised };
}

export function loadTupleGraduatedEvent(source: TupleReader) {
    const _queryId = source.readBigNumber();
    const _realTonRaised = source.readBigNumber();
    return { $$type: 'GraduatedEvent' as const, queryId: _queryId, realTonRaised: _realTonRaised };
}

export function loadGetterTupleGraduatedEvent(source: TupleReader) {
    const _queryId = source.readBigNumber();
    const _realTonRaised = source.readBigNumber();
    return { $$type: 'GraduatedEvent' as const, queryId: _queryId, realTonRaised: _realTonRaised };
}

export function storeTupleGraduatedEvent(source: GraduatedEvent) {
    const builder = new TupleBuilder();
    builder.writeNumber(source.queryId);
    builder.writeNumber(source.realTonRaised);
    return builder.build();
}

export function dictValueParserGraduatedEvent(): DictionaryValue<GraduatedEvent> {
    return {
        serialize: (src, builder) => {
            builder.storeRef(beginCell().store(storeGraduatedEvent(src)).endCell());
        },
        parse: (src) => {
            return loadGraduatedEvent(src.loadRef().beginParse());
        }
    }
}

export type MigratedEvent = {
    $$type: 'MigratedEvent';
    queryId: bigint;
    router: Address;
    tonLiquidity: bigint;
    tokenLiquidity: bigint;
    minLpOut: bigint;
}

export function storeMigratedEvent(src: MigratedEvent) {
    return (builder: Builder) => {
        const b_0 = builder;
        b_0.storeUint(1280311556, 32);
        b_0.storeUint(src.queryId, 64);
        b_0.storeAddress(src.router);
        b_0.storeCoins(src.tonLiquidity);
        b_0.storeCoins(src.tokenLiquidity);
        b_0.storeCoins(src.minLpOut);
    };
}

export function loadMigratedEvent(slice: Slice) {
    const sc_0 = slice;
    if (sc_0.loadUint(32) !== 1280311556) { throw Error('Invalid prefix'); }
    const _queryId = sc_0.loadUintBig(64);
    const _router = sc_0.loadAddress();
    const _tonLiquidity = sc_0.loadCoins();
    const _tokenLiquidity = sc_0.loadCoins();
    const _minLpOut = sc_0.loadCoins();
    return { $$type: 'MigratedEvent' as const, queryId: _queryId, router: _router, tonLiquidity: _tonLiquidity, tokenLiquidity: _tokenLiquidity, minLpOut: _minLpOut };
}

export function loadTupleMigratedEvent(source: TupleReader) {
    const _queryId = source.readBigNumber();
    const _router = source.readAddress();
    const _tonLiquidity = source.readBigNumber();
    const _tokenLiquidity = source.readBigNumber();
    const _minLpOut = source.readBigNumber();
    return { $$type: 'MigratedEvent' as const, queryId: _queryId, router: _router, tonLiquidity: _tonLiquidity, tokenLiquidity: _tokenLiquidity, minLpOut: _minLpOut };
}

export function loadGetterTupleMigratedEvent(source: TupleReader) {
    const _queryId = source.readBigNumber();
    const _router = source.readAddress();
    const _tonLiquidity = source.readBigNumber();
    const _tokenLiquidity = source.readBigNumber();
    const _minLpOut = source.readBigNumber();
    return { $$type: 'MigratedEvent' as const, queryId: _queryId, router: _router, tonLiquidity: _tonLiquidity, tokenLiquidity: _tokenLiquidity, minLpOut: _minLpOut };
}

export function storeTupleMigratedEvent(source: MigratedEvent) {
    const builder = new TupleBuilder();
    builder.writeNumber(source.queryId);
    builder.writeAddress(source.router);
    builder.writeNumber(source.tonLiquidity);
    builder.writeNumber(source.tokenLiquidity);
    builder.writeNumber(source.minLpOut);
    return builder.build();
}

export function dictValueParserMigratedEvent(): DictionaryValue<MigratedEvent> {
    return {
        serialize: (src, builder) => {
            builder.storeRef(beginCell().store(storeMigratedEvent(src)).endCell());
        },
        parse: (src) => {
            return loadMigratedEvent(src.loadRef().beginParse());
        }
    }
}

export type JettonData = {
    $$type: 'JettonData';
    totalSupply: bigint;
    mintable: boolean;
    adminAddress: Address | null;
    content: Cell;
    walletCode: Cell;
}

export function storeJettonData(src: JettonData) {
    return (builder: Builder) => {
        const b_0 = builder;
        b_0.storeCoins(src.totalSupply);
        b_0.storeBit(src.mintable);
        b_0.storeAddress(src.adminAddress);
        b_0.storeRef(src.content);
        b_0.storeRef(src.walletCode);
    };
}

export function loadJettonData(slice: Slice) {
    const sc_0 = slice;
    const _totalSupply = sc_0.loadCoins();
    const _mintable = sc_0.loadBit();
    const _adminAddress = sc_0.loadMaybeAddress();
    const _content = sc_0.loadRef();
    const _walletCode = sc_0.loadRef();
    return { $$type: 'JettonData' as const, totalSupply: _totalSupply, mintable: _mintable, adminAddress: _adminAddress, content: _content, walletCode: _walletCode };
}

export function loadTupleJettonData(source: TupleReader) {
    const _totalSupply = source.readBigNumber();
    const _mintable = source.readBoolean();
    const _adminAddress = source.readAddressOpt();
    const _content = source.readCell();
    const _walletCode = source.readCell();
    return { $$type: 'JettonData' as const, totalSupply: _totalSupply, mintable: _mintable, adminAddress: _adminAddress, content: _content, walletCode: _walletCode };
}

export function loadGetterTupleJettonData(source: TupleReader) {
    const _totalSupply = source.readBigNumber();
    const _mintable = source.readBoolean();
    const _adminAddress = source.readAddressOpt();
    const _content = source.readCell();
    const _walletCode = source.readCell();
    return { $$type: 'JettonData' as const, totalSupply: _totalSupply, mintable: _mintable, adminAddress: _adminAddress, content: _content, walletCode: _walletCode };
}

export function storeTupleJettonData(source: JettonData) {
    const builder = new TupleBuilder();
    builder.writeNumber(source.totalSupply);
    builder.writeBoolean(source.mintable);
    builder.writeAddress(source.adminAddress);
    builder.writeCell(source.content);
    builder.writeCell(source.walletCode);
    return builder.build();
}

export function dictValueParserJettonData(): DictionaryValue<JettonData> {
    return {
        serialize: (src, builder) => {
            builder.storeRef(beginCell().store(storeJettonData(src)).endCell());
        },
        parse: (src) => {
            return loadJettonData(src.loadRef().beginParse());
        }
    }
}

export type JettonWalletData = {
    $$type: 'JettonWalletData';
    balance: bigint;
    owner: Address;
    minter: Address;
    code: Cell;
}

export function storeJettonWalletData(src: JettonWalletData) {
    return (builder: Builder) => {
        const b_0 = builder;
        b_0.storeCoins(src.balance);
        b_0.storeAddress(src.owner);
        b_0.storeAddress(src.minter);
        b_0.storeRef(src.code);
    };
}

export function loadJettonWalletData(slice: Slice) {
    const sc_0 = slice;
    const _balance = sc_0.loadCoins();
    const _owner = sc_0.loadAddress();
    const _minter = sc_0.loadAddress();
    const _code = sc_0.loadRef();
    return { $$type: 'JettonWalletData' as const, balance: _balance, owner: _owner, minter: _minter, code: _code };
}

export function loadTupleJettonWalletData(source: TupleReader) {
    const _balance = source.readBigNumber();
    const _owner = source.readAddress();
    const _minter = source.readAddress();
    const _code = source.readCell();
    return { $$type: 'JettonWalletData' as const, balance: _balance, owner: _owner, minter: _minter, code: _code };
}

export function loadGetterTupleJettonWalletData(source: TupleReader) {
    const _balance = source.readBigNumber();
    const _owner = source.readAddress();
    const _minter = source.readAddress();
    const _code = source.readCell();
    return { $$type: 'JettonWalletData' as const, balance: _balance, owner: _owner, minter: _minter, code: _code };
}

export function storeTupleJettonWalletData(source: JettonWalletData) {
    const builder = new TupleBuilder();
    builder.writeNumber(source.balance);
    builder.writeAddress(source.owner);
    builder.writeAddress(source.minter);
    builder.writeCell(source.code);
    return builder.build();
}

export function dictValueParserJettonWalletData(): DictionaryValue<JettonWalletData> {
    return {
        serialize: (src, builder) => {
            builder.storeRef(beginCell().store(storeJettonWalletData(src)).endCell());
        },
        parse: (src) => {
            return loadJettonWalletData(src.loadRef().beginParse());
        }
    }
}

export type CurveState = {
    $$type: 'CurveState';
    factory: Address;
    creator: Address;
    salt: bigint;
    treasury: Address;
    liquidityManager: Address;
    dex: DexConfig;
    initialized: boolean;
    virtualTon: bigint;
    virtualTokens: bigint;
    realTonRaised: bigint;
    totalSupply: bigint;
    graduated: boolean;
    migrated: boolean;
    graduationTarget: bigint;
    totalCreatorFees: bigint;
    totalPlatformFees: bigint;
    tradeCount: bigint;
    progressBps: bigint;
    totalReferrerFees: bigint;
}

export function storeCurveState(src: CurveState) {
    return (builder: Builder) => {
        const b_0 = builder;
        b_0.storeAddress(src.factory);
        b_0.storeAddress(src.creator);
        b_0.storeUint(src.salt, 64);
        b_0.storeAddress(src.treasury);
        const b_1 = new Builder();
        b_1.storeAddress(src.liquidityManager);
        b_1.store(storeDexConfig(src.dex));
        b_1.storeBit(src.initialized);
        b_1.storeCoins(src.virtualTon);
        const b_2 = new Builder();
        b_2.storeCoins(src.virtualTokens);
        b_2.storeCoins(src.realTonRaised);
        b_2.storeCoins(src.totalSupply);
        b_2.storeBit(src.graduated);
        b_2.storeBit(src.migrated);
        b_2.storeCoins(src.graduationTarget);
        b_2.storeCoins(src.totalCreatorFees);
        b_2.storeCoins(src.totalPlatformFees);
        b_2.storeUint(src.tradeCount, 32);
        const b_3 = new Builder();
        b_3.storeInt(src.progressBps, 257);
        b_3.storeCoins(src.totalReferrerFees);
        b_2.storeRef(b_3.endCell());
        b_1.storeRef(b_2.endCell());
        b_0.storeRef(b_1.endCell());
    };
}

export function loadCurveState(slice: Slice) {
    const sc_0 = slice;
    const _factory = sc_0.loadAddress();
    const _creator = sc_0.loadAddress();
    const _salt = sc_0.loadUintBig(64);
    const _treasury = sc_0.loadAddress();
    const sc_1 = sc_0.loadRef().beginParse();
    const _liquidityManager = sc_1.loadAddress();
    const _dex = loadDexConfig(sc_1);
    const _initialized = sc_1.loadBit();
    const _virtualTon = sc_1.loadCoins();
    const sc_2 = sc_1.loadRef().beginParse();
    const _virtualTokens = sc_2.loadCoins();
    const _realTonRaised = sc_2.loadCoins();
    const _totalSupply = sc_2.loadCoins();
    const _graduated = sc_2.loadBit();
    const _migrated = sc_2.loadBit();
    const _graduationTarget = sc_2.loadCoins();
    const _totalCreatorFees = sc_2.loadCoins();
    const _totalPlatformFees = sc_2.loadCoins();
    const _tradeCount = sc_2.loadUintBig(32);
    const sc_3 = sc_2.loadRef().beginParse();
    const _progressBps = sc_3.loadIntBig(257);
    const _totalReferrerFees = sc_3.loadCoins();
    return { $$type: 'CurveState' as const, factory: _factory, creator: _creator, salt: _salt, treasury: _treasury, liquidityManager: _liquidityManager, dex: _dex, initialized: _initialized, virtualTon: _virtualTon, virtualTokens: _virtualTokens, realTonRaised: _realTonRaised, totalSupply: _totalSupply, graduated: _graduated, migrated: _migrated, graduationTarget: _graduationTarget, totalCreatorFees: _totalCreatorFees, totalPlatformFees: _totalPlatformFees, tradeCount: _tradeCount, progressBps: _progressBps, totalReferrerFees: _totalReferrerFees };
}

export function loadTupleCurveState(source: TupleReader) {
    const _factory = source.readAddress();
    const _creator = source.readAddress();
    const _salt = source.readBigNumber();
    const _treasury = source.readAddress();
    const _liquidityManager = source.readAddress();
    const _dex = loadTupleDexConfig(source);
    const _initialized = source.readBoolean();
    const _virtualTon = source.readBigNumber();
    const _virtualTokens = source.readBigNumber();
    const _realTonRaised = source.readBigNumber();
    const _totalSupply = source.readBigNumber();
    const _graduated = source.readBoolean();
    const _migrated = source.readBoolean();
    const _graduationTarget = source.readBigNumber();
    source = source.readTuple();
    const _totalCreatorFees = source.readBigNumber();
    const _totalPlatformFees = source.readBigNumber();
    const _tradeCount = source.readBigNumber();
    const _progressBps = source.readBigNumber();
    const _totalReferrerFees = source.readBigNumber();
    return { $$type: 'CurveState' as const, factory: _factory, creator: _creator, salt: _salt, treasury: _treasury, liquidityManager: _liquidityManager, dex: _dex, initialized: _initialized, virtualTon: _virtualTon, virtualTokens: _virtualTokens, realTonRaised: _realTonRaised, totalSupply: _totalSupply, graduated: _graduated, migrated: _migrated, graduationTarget: _graduationTarget, totalCreatorFees: _totalCreatorFees, totalPlatformFees: _totalPlatformFees, tradeCount: _tradeCount, progressBps: _progressBps, totalReferrerFees: _totalReferrerFees };
}

export function loadGetterTupleCurveState(source: TupleReader) {
    const _factory = source.readAddress();
    const _creator = source.readAddress();
    const _salt = source.readBigNumber();
    const _treasury = source.readAddress();
    const _liquidityManager = source.readAddress();
    const _dex = loadGetterTupleDexConfig(source);
    const _initialized = source.readBoolean();
    const _virtualTon = source.readBigNumber();
    const _virtualTokens = source.readBigNumber();
    const _realTonRaised = source.readBigNumber();
    const _totalSupply = source.readBigNumber();
    const _graduated = source.readBoolean();
    const _migrated = source.readBoolean();
    const _graduationTarget = source.readBigNumber();
    const _totalCreatorFees = source.readBigNumber();
    const _totalPlatformFees = source.readBigNumber();
    const _tradeCount = source.readBigNumber();
    const _progressBps = source.readBigNumber();
    const _totalReferrerFees = source.readBigNumber();
    return { $$type: 'CurveState' as const, factory: _factory, creator: _creator, salt: _salt, treasury: _treasury, liquidityManager: _liquidityManager, dex: _dex, initialized: _initialized, virtualTon: _virtualTon, virtualTokens: _virtualTokens, realTonRaised: _realTonRaised, totalSupply: _totalSupply, graduated: _graduated, migrated: _migrated, graduationTarget: _graduationTarget, totalCreatorFees: _totalCreatorFees, totalPlatformFees: _totalPlatformFees, tradeCount: _tradeCount, progressBps: _progressBps, totalReferrerFees: _totalReferrerFees };
}

export function storeTupleCurveState(source: CurveState) {
    const builder = new TupleBuilder();
    builder.writeAddress(source.factory);
    builder.writeAddress(source.creator);
    builder.writeNumber(source.salt);
    builder.writeAddress(source.treasury);
    builder.writeAddress(source.liquidityManager);
    builder.writeTuple(storeTupleDexConfig(source.dex));
    builder.writeBoolean(source.initialized);
    builder.writeNumber(source.virtualTon);
    builder.writeNumber(source.virtualTokens);
    builder.writeNumber(source.realTonRaised);
    builder.writeNumber(source.totalSupply);
    builder.writeBoolean(source.graduated);
    builder.writeBoolean(source.migrated);
    builder.writeNumber(source.graduationTarget);
    builder.writeNumber(source.totalCreatorFees);
    builder.writeNumber(source.totalPlatformFees);
    builder.writeNumber(source.tradeCount);
    builder.writeNumber(source.progressBps);
    builder.writeNumber(source.totalReferrerFees);
    return builder.build();
}

export function dictValueParserCurveState(): DictionaryValue<CurveState> {
    return {
        serialize: (src, builder) => {
            builder.storeRef(beginCell().store(storeCurveState(src)).endCell());
        },
        parse: (src) => {
            return loadCurveState(src.loadRef().beginParse());
        }
    }
}

export type QuoteBuy = {
    $$type: 'QuoteBuy';
    tokensOut: bigint;
    fee: bigint;
    creatorFee: bigint;
    platformFee: bigint;
}

export function storeQuoteBuy(src: QuoteBuy) {
    return (builder: Builder) => {
        const b_0 = builder;
        b_0.storeCoins(src.tokensOut);
        b_0.storeCoins(src.fee);
        b_0.storeCoins(src.creatorFee);
        b_0.storeCoins(src.platformFee);
    };
}

export function loadQuoteBuy(slice: Slice) {
    const sc_0 = slice;
    const _tokensOut = sc_0.loadCoins();
    const _fee = sc_0.loadCoins();
    const _creatorFee = sc_0.loadCoins();
    const _platformFee = sc_0.loadCoins();
    return { $$type: 'QuoteBuy' as const, tokensOut: _tokensOut, fee: _fee, creatorFee: _creatorFee, platformFee: _platformFee };
}

export function loadTupleQuoteBuy(source: TupleReader) {
    const _tokensOut = source.readBigNumber();
    const _fee = source.readBigNumber();
    const _creatorFee = source.readBigNumber();
    const _platformFee = source.readBigNumber();
    return { $$type: 'QuoteBuy' as const, tokensOut: _tokensOut, fee: _fee, creatorFee: _creatorFee, platformFee: _platformFee };
}

export function loadGetterTupleQuoteBuy(source: TupleReader) {
    const _tokensOut = source.readBigNumber();
    const _fee = source.readBigNumber();
    const _creatorFee = source.readBigNumber();
    const _platformFee = source.readBigNumber();
    return { $$type: 'QuoteBuy' as const, tokensOut: _tokensOut, fee: _fee, creatorFee: _creatorFee, platformFee: _platformFee };
}

export function storeTupleQuoteBuy(source: QuoteBuy) {
    const builder = new TupleBuilder();
    builder.writeNumber(source.tokensOut);
    builder.writeNumber(source.fee);
    builder.writeNumber(source.creatorFee);
    builder.writeNumber(source.platformFee);
    return builder.build();
}

export function dictValueParserQuoteBuy(): DictionaryValue<QuoteBuy> {
    return {
        serialize: (src, builder) => {
            builder.storeRef(beginCell().store(storeQuoteBuy(src)).endCell());
        },
        parse: (src) => {
            return loadQuoteBuy(src.loadRef().beginParse());
        }
    }
}

export type QuoteSell = {
    $$type: 'QuoteSell';
    tonOut: bigint;
    fee: bigint;
    creatorFee: bigint;
    platformFee: bigint;
}

export function storeQuoteSell(src: QuoteSell) {
    return (builder: Builder) => {
        const b_0 = builder;
        b_0.storeCoins(src.tonOut);
        b_0.storeCoins(src.fee);
        b_0.storeCoins(src.creatorFee);
        b_0.storeCoins(src.platformFee);
    };
}

export function loadQuoteSell(slice: Slice) {
    const sc_0 = slice;
    const _tonOut = sc_0.loadCoins();
    const _fee = sc_0.loadCoins();
    const _creatorFee = sc_0.loadCoins();
    const _platformFee = sc_0.loadCoins();
    return { $$type: 'QuoteSell' as const, tonOut: _tonOut, fee: _fee, creatorFee: _creatorFee, platformFee: _platformFee };
}

export function loadTupleQuoteSell(source: TupleReader) {
    const _tonOut = source.readBigNumber();
    const _fee = source.readBigNumber();
    const _creatorFee = source.readBigNumber();
    const _platformFee = source.readBigNumber();
    return { $$type: 'QuoteSell' as const, tonOut: _tonOut, fee: _fee, creatorFee: _creatorFee, platformFee: _platformFee };
}

export function loadGetterTupleQuoteSell(source: TupleReader) {
    const _tonOut = source.readBigNumber();
    const _fee = source.readBigNumber();
    const _creatorFee = source.readBigNumber();
    const _platformFee = source.readBigNumber();
    return { $$type: 'QuoteSell' as const, tonOut: _tonOut, fee: _fee, creatorFee: _creatorFee, platformFee: _platformFee };
}

export function storeTupleQuoteSell(source: QuoteSell) {
    const builder = new TupleBuilder();
    builder.writeNumber(source.tonOut);
    builder.writeNumber(source.fee);
    builder.writeNumber(source.creatorFee);
    builder.writeNumber(source.platformFee);
    return builder.build();
}

export function dictValueParserQuoteSell(): DictionaryValue<QuoteSell> {
    return {
        serialize: (src, builder) => {
            builder.storeRef(beginCell().store(storeQuoteSell(src)).endCell());
        },
        parse: (src) => {
            return loadQuoteSell(src.loadRef().beginParse());
        }
    }
}

export type FactoryInfo = {
    $$type: 'FactoryInfo';
    owner: Address;
    treasury: Address;
    liquidityManager: Address;
    dex: DexConfig;
    launchCount: bigint;
    launchFee: bigint;
    graduationTarget: bigint;
    tradeFeeBps: bigint;
    creatorFeeBps: bigint;
    referrerFeeBps: bigint;
}

export function storeFactoryInfo(src: FactoryInfo) {
    return (builder: Builder) => {
        const b_0 = builder;
        b_0.storeAddress(src.owner);
        b_0.storeAddress(src.treasury);
        b_0.storeAddress(src.liquidityManager);
        const b_1 = new Builder();
        b_1.store(storeDexConfig(src.dex));
        b_1.storeUint(src.launchCount, 32);
        b_1.storeCoins(src.launchFee);
        b_1.storeCoins(src.graduationTarget);
        const b_2 = new Builder();
        b_2.storeInt(src.tradeFeeBps, 257);
        b_2.storeInt(src.creatorFeeBps, 257);
        b_2.storeInt(src.referrerFeeBps, 257);
        b_1.storeRef(b_2.endCell());
        b_0.storeRef(b_1.endCell());
    };
}

export function loadFactoryInfo(slice: Slice) {
    const sc_0 = slice;
    const _owner = sc_0.loadAddress();
    const _treasury = sc_0.loadAddress();
    const _liquidityManager = sc_0.loadAddress();
    const sc_1 = sc_0.loadRef().beginParse();
    const _dex = loadDexConfig(sc_1);
    const _launchCount = sc_1.loadUintBig(32);
    const _launchFee = sc_1.loadCoins();
    const _graduationTarget = sc_1.loadCoins();
    const sc_2 = sc_1.loadRef().beginParse();
    const _tradeFeeBps = sc_2.loadIntBig(257);
    const _creatorFeeBps = sc_2.loadIntBig(257);
    const _referrerFeeBps = sc_2.loadIntBig(257);
    return { $$type: 'FactoryInfo' as const, owner: _owner, treasury: _treasury, liquidityManager: _liquidityManager, dex: _dex, launchCount: _launchCount, launchFee: _launchFee, graduationTarget: _graduationTarget, tradeFeeBps: _tradeFeeBps, creatorFeeBps: _creatorFeeBps, referrerFeeBps: _referrerFeeBps };
}

export function loadTupleFactoryInfo(source: TupleReader) {
    const _owner = source.readAddress();
    const _treasury = source.readAddress();
    const _liquidityManager = source.readAddress();
    const _dex = loadTupleDexConfig(source);
    const _launchCount = source.readBigNumber();
    const _launchFee = source.readBigNumber();
    const _graduationTarget = source.readBigNumber();
    const _tradeFeeBps = source.readBigNumber();
    const _creatorFeeBps = source.readBigNumber();
    const _referrerFeeBps = source.readBigNumber();
    return { $$type: 'FactoryInfo' as const, owner: _owner, treasury: _treasury, liquidityManager: _liquidityManager, dex: _dex, launchCount: _launchCount, launchFee: _launchFee, graduationTarget: _graduationTarget, tradeFeeBps: _tradeFeeBps, creatorFeeBps: _creatorFeeBps, referrerFeeBps: _referrerFeeBps };
}

export function loadGetterTupleFactoryInfo(source: TupleReader) {
    const _owner = source.readAddress();
    const _treasury = source.readAddress();
    const _liquidityManager = source.readAddress();
    const _dex = loadGetterTupleDexConfig(source);
    const _launchCount = source.readBigNumber();
    const _launchFee = source.readBigNumber();
    const _graduationTarget = source.readBigNumber();
    const _tradeFeeBps = source.readBigNumber();
    const _creatorFeeBps = source.readBigNumber();
    const _referrerFeeBps = source.readBigNumber();
    return { $$type: 'FactoryInfo' as const, owner: _owner, treasury: _treasury, liquidityManager: _liquidityManager, dex: _dex, launchCount: _launchCount, launchFee: _launchFee, graduationTarget: _graduationTarget, tradeFeeBps: _tradeFeeBps, creatorFeeBps: _creatorFeeBps, referrerFeeBps: _referrerFeeBps };
}

export function storeTupleFactoryInfo(source: FactoryInfo) {
    const builder = new TupleBuilder();
    builder.writeAddress(source.owner);
    builder.writeAddress(source.treasury);
    builder.writeAddress(source.liquidityManager);
    builder.writeTuple(storeTupleDexConfig(source.dex));
    builder.writeNumber(source.launchCount);
    builder.writeNumber(source.launchFee);
    builder.writeNumber(source.graduationTarget);
    builder.writeNumber(source.tradeFeeBps);
    builder.writeNumber(source.creatorFeeBps);
    builder.writeNumber(source.referrerFeeBps);
    return builder.build();
}

export function dictValueParserFactoryInfo(): DictionaryValue<FactoryInfo> {
    return {
        serialize: (src, builder) => {
            builder.storeRef(beginCell().store(storeFactoryInfo(src)).endCell());
        },
        parse: (src) => {
            return loadFactoryInfo(src.loadRef().beginParse());
        }
    }
}

export type FlushFees = {
    $$type: 'FlushFees';
    queryId: bigint;
}

export function storeFlushFees(src: FlushFees) {
    return (builder: Builder) => {
        const b_0 = builder;
        b_0.storeUint(1363279873, 32);
        b_0.storeUint(src.queryId, 64);
    };
}

export function loadFlushFees(slice: Slice) {
    const sc_0 = slice;
    if (sc_0.loadUint(32) !== 1363279873) { throw Error('Invalid prefix'); }
    const _queryId = sc_0.loadUintBig(64);
    return { $$type: 'FlushFees' as const, queryId: _queryId };
}

export function loadTupleFlushFees(source: TupleReader) {
    const _queryId = source.readBigNumber();
    return { $$type: 'FlushFees' as const, queryId: _queryId };
}

export function loadGetterTupleFlushFees(source: TupleReader) {
    const _queryId = source.readBigNumber();
    return { $$type: 'FlushFees' as const, queryId: _queryId };
}

export function storeTupleFlushFees(source: FlushFees) {
    const builder = new TupleBuilder();
    builder.writeNumber(source.queryId);
    return builder.build();
}

export function dictValueParserFlushFees(): DictionaryValue<FlushFees> {
    return {
        serialize: (src, builder) => {
            builder.storeRef(beginCell().store(storeFlushFees(src)).endCell());
        },
        parse: (src) => {
            return loadFlushFees(src.loadRef().beginParse());
        }
    }
}

export type SetBurnToken = {
    $$type: 'SetBurnToken';
    queryId: bigint;
    minter: Address;
}

export function storeSetBurnToken(src: SetBurnToken) {
    return (builder: Builder) => {
        const b_0 = builder;
        b_0.storeUint(1363279874, 32);
        b_0.storeUint(src.queryId, 64);
        b_0.storeAddress(src.minter);
    };
}

export function loadSetBurnToken(slice: Slice) {
    const sc_0 = slice;
    if (sc_0.loadUint(32) !== 1363279874) { throw Error('Invalid prefix'); }
    const _queryId = sc_0.loadUintBig(64);
    const _minter = sc_0.loadAddress();
    return { $$type: 'SetBurnToken' as const, queryId: _queryId, minter: _minter };
}

export function loadTupleSetBurnToken(source: TupleReader) {
    const _queryId = source.readBigNumber();
    const _minter = source.readAddress();
    return { $$type: 'SetBurnToken' as const, queryId: _queryId, minter: _minter };
}

export function loadGetterTupleSetBurnToken(source: TupleReader) {
    const _queryId = source.readBigNumber();
    const _minter = source.readAddress();
    return { $$type: 'SetBurnToken' as const, queryId: _queryId, minter: _minter };
}

export function storeTupleSetBurnToken(source: SetBurnToken) {
    const builder = new TupleBuilder();
    builder.writeNumber(source.queryId);
    builder.writeAddress(source.minter);
    return builder.build();
}

export function dictValueParserSetBurnToken(): DictionaryValue<SetBurnToken> {
    return {
        serialize: (src, builder) => {
            builder.storeRef(beginCell().store(storeSetBurnToken(src)).endCell());
        },
        parse: (src) => {
            return loadSetBurnToken(src.loadRef().beginParse());
        }
    }
}

export type Buyback = {
    $$type: 'Buyback';
    queryId: bigint;
    route: bigint;
    tonAmount: bigint;
    minOut: bigint;
}

export function storeBuyback(src: Buyback) {
    return (builder: Builder) => {
        const b_0 = builder;
        b_0.storeUint(1363279875, 32);
        b_0.storeUint(src.queryId, 64);
        b_0.storeUint(src.route, 8);
        b_0.storeCoins(src.tonAmount);
        b_0.storeCoins(src.minOut);
    };
}

export function loadBuyback(slice: Slice) {
    const sc_0 = slice;
    if (sc_0.loadUint(32) !== 1363279875) { throw Error('Invalid prefix'); }
    const _queryId = sc_0.loadUintBig(64);
    const _route = sc_0.loadUintBig(8);
    const _tonAmount = sc_0.loadCoins();
    const _minOut = sc_0.loadCoins();
    return { $$type: 'Buyback' as const, queryId: _queryId, route: _route, tonAmount: _tonAmount, minOut: _minOut };
}

export function loadTupleBuyback(source: TupleReader) {
    const _queryId = source.readBigNumber();
    const _route = source.readBigNumber();
    const _tonAmount = source.readBigNumber();
    const _minOut = source.readBigNumber();
    return { $$type: 'Buyback' as const, queryId: _queryId, route: _route, tonAmount: _tonAmount, minOut: _minOut };
}

export function loadGetterTupleBuyback(source: TupleReader) {
    const _queryId = source.readBigNumber();
    const _route = source.readBigNumber();
    const _tonAmount = source.readBigNumber();
    const _minOut = source.readBigNumber();
    return { $$type: 'Buyback' as const, queryId: _queryId, route: _route, tonAmount: _tonAmount, minOut: _minOut };
}

export function storeTupleBuyback(source: Buyback) {
    const builder = new TupleBuilder();
    builder.writeNumber(source.queryId);
    builder.writeNumber(source.route);
    builder.writeNumber(source.tonAmount);
    builder.writeNumber(source.minOut);
    return builder.build();
}

export function dictValueParserBuyback(): DictionaryValue<Buyback> {
    return {
        serialize: (src, builder) => {
            builder.storeRef(beginCell().store(storeBuyback(src)).endCell());
        },
        parse: (src) => {
            return loadBuyback(src.loadRef().beginParse());
        }
    }
}

export type BurnHeld = {
    $$type: 'BurnHeld';
    queryId: bigint;
    amount: bigint;
}

export function storeBurnHeld(src: BurnHeld) {
    return (builder: Builder) => {
        const b_0 = builder;
        b_0.storeUint(1363279876, 32);
        b_0.storeUint(src.queryId, 64);
        b_0.storeCoins(src.amount);
    };
}

export function loadBurnHeld(slice: Slice) {
    const sc_0 = slice;
    if (sc_0.loadUint(32) !== 1363279876) { throw Error('Invalid prefix'); }
    const _queryId = sc_0.loadUintBig(64);
    const _amount = sc_0.loadCoins();
    return { $$type: 'BurnHeld' as const, queryId: _queryId, amount: _amount };
}

export function loadTupleBurnHeld(source: TupleReader) {
    const _queryId = source.readBigNumber();
    const _amount = source.readBigNumber();
    return { $$type: 'BurnHeld' as const, queryId: _queryId, amount: _amount };
}

export function loadGetterTupleBurnHeld(source: TupleReader) {
    const _queryId = source.readBigNumber();
    const _amount = source.readBigNumber();
    return { $$type: 'BurnHeld' as const, queryId: _queryId, amount: _amount };
}

export function storeTupleBurnHeld(source: BurnHeld) {
    const builder = new TupleBuilder();
    builder.writeNumber(source.queryId);
    builder.writeNumber(source.amount);
    return builder.build();
}

export function dictValueParserBurnHeld(): DictionaryValue<BurnHeld> {
    return {
        serialize: (src, builder) => {
            builder.storeRef(beginCell().store(storeBurnHeld(src)).endCell());
        },
        parse: (src) => {
            return loadBurnHeld(src.loadRef().beginParse());
        }
    }
}

export type FeesFlushedEvent = {
    $$type: 'FeesFlushedEvent';
    queryId: bigint;
    burnShare: bigint;
    platformShare: bigint;
}

export function storeFeesFlushedEvent(src: FeesFlushedEvent) {
    return (builder: Builder) => {
        const b_0 = builder;
        b_0.storeUint(1363280129, 32);
        b_0.storeUint(src.queryId, 64);
        b_0.storeCoins(src.burnShare);
        b_0.storeCoins(src.platformShare);
    };
}

export function loadFeesFlushedEvent(slice: Slice) {
    const sc_0 = slice;
    if (sc_0.loadUint(32) !== 1363280129) { throw Error('Invalid prefix'); }
    const _queryId = sc_0.loadUintBig(64);
    const _burnShare = sc_0.loadCoins();
    const _platformShare = sc_0.loadCoins();
    return { $$type: 'FeesFlushedEvent' as const, queryId: _queryId, burnShare: _burnShare, platformShare: _platformShare };
}

export function loadTupleFeesFlushedEvent(source: TupleReader) {
    const _queryId = source.readBigNumber();
    const _burnShare = source.readBigNumber();
    const _platformShare = source.readBigNumber();
    return { $$type: 'FeesFlushedEvent' as const, queryId: _queryId, burnShare: _burnShare, platformShare: _platformShare };
}

export function loadGetterTupleFeesFlushedEvent(source: TupleReader) {
    const _queryId = source.readBigNumber();
    const _burnShare = source.readBigNumber();
    const _platformShare = source.readBigNumber();
    return { $$type: 'FeesFlushedEvent' as const, queryId: _queryId, burnShare: _burnShare, platformShare: _platformShare };
}

export function storeTupleFeesFlushedEvent(source: FeesFlushedEvent) {
    const builder = new TupleBuilder();
    builder.writeNumber(source.queryId);
    builder.writeNumber(source.burnShare);
    builder.writeNumber(source.platformShare);
    return builder.build();
}

export function dictValueParserFeesFlushedEvent(): DictionaryValue<FeesFlushedEvent> {
    return {
        serialize: (src, builder) => {
            builder.storeRef(beginCell().store(storeFeesFlushedEvent(src)).endCell());
        },
        parse: (src) => {
            return loadFeesFlushedEvent(src.loadRef().beginParse());
        }
    }
}

export type BurnTokenSetEvent = {
    $$type: 'BurnTokenSetEvent';
    minter: Address;
}

export function storeBurnTokenSetEvent(src: BurnTokenSetEvent) {
    return (builder: Builder) => {
        const b_0 = builder;
        b_0.storeUint(1363280130, 32);
        b_0.storeAddress(src.minter);
    };
}

export function loadBurnTokenSetEvent(slice: Slice) {
    const sc_0 = slice;
    if (sc_0.loadUint(32) !== 1363280130) { throw Error('Invalid prefix'); }
    const _minter = sc_0.loadAddress();
    return { $$type: 'BurnTokenSetEvent' as const, minter: _minter };
}

export function loadTupleBurnTokenSetEvent(source: TupleReader) {
    const _minter = source.readAddress();
    return { $$type: 'BurnTokenSetEvent' as const, minter: _minter };
}

export function loadGetterTupleBurnTokenSetEvent(source: TupleReader) {
    const _minter = source.readAddress();
    return { $$type: 'BurnTokenSetEvent' as const, minter: _minter };
}

export function storeTupleBurnTokenSetEvent(source: BurnTokenSetEvent) {
    const builder = new TupleBuilder();
    builder.writeAddress(source.minter);
    return builder.build();
}

export function dictValueParserBurnTokenSetEvent(): DictionaryValue<BurnTokenSetEvent> {
    return {
        serialize: (src, builder) => {
            builder.storeRef(beginCell().store(storeBurnTokenSetEvent(src)).endCell());
        },
        parse: (src) => {
            return loadBurnTokenSetEvent(src.loadRef().beginParse());
        }
    }
}

export type BuybackEvent = {
    $$type: 'BuybackEvent';
    queryId: bigint;
    route: bigint;
    tonAmount: bigint;
    minOut: bigint;
}

export function storeBuybackEvent(src: BuybackEvent) {
    return (builder: Builder) => {
        const b_0 = builder;
        b_0.storeUint(1363280131, 32);
        b_0.storeUint(src.queryId, 64);
        b_0.storeUint(src.route, 8);
        b_0.storeCoins(src.tonAmount);
        b_0.storeCoins(src.minOut);
    };
}

export function loadBuybackEvent(slice: Slice) {
    const sc_0 = slice;
    if (sc_0.loadUint(32) !== 1363280131) { throw Error('Invalid prefix'); }
    const _queryId = sc_0.loadUintBig(64);
    const _route = sc_0.loadUintBig(8);
    const _tonAmount = sc_0.loadCoins();
    const _minOut = sc_0.loadCoins();
    return { $$type: 'BuybackEvent' as const, queryId: _queryId, route: _route, tonAmount: _tonAmount, minOut: _minOut };
}

export function loadTupleBuybackEvent(source: TupleReader) {
    const _queryId = source.readBigNumber();
    const _route = source.readBigNumber();
    const _tonAmount = source.readBigNumber();
    const _minOut = source.readBigNumber();
    return { $$type: 'BuybackEvent' as const, queryId: _queryId, route: _route, tonAmount: _tonAmount, minOut: _minOut };
}

export function loadGetterTupleBuybackEvent(source: TupleReader) {
    const _queryId = source.readBigNumber();
    const _route = source.readBigNumber();
    const _tonAmount = source.readBigNumber();
    const _minOut = source.readBigNumber();
    return { $$type: 'BuybackEvent' as const, queryId: _queryId, route: _route, tonAmount: _tonAmount, minOut: _minOut };
}

export function storeTupleBuybackEvent(source: BuybackEvent) {
    const builder = new TupleBuilder();
    builder.writeNumber(source.queryId);
    builder.writeNumber(source.route);
    builder.writeNumber(source.tonAmount);
    builder.writeNumber(source.minOut);
    return builder.build();
}

export function dictValueParserBuybackEvent(): DictionaryValue<BuybackEvent> {
    return {
        serialize: (src, builder) => {
            builder.storeRef(beginCell().store(storeBuybackEvent(src)).endCell());
        },
        parse: (src) => {
            return loadBuybackEvent(src.loadRef().beginParse());
        }
    }
}

export type BurnRequestedEvent = {
    $$type: 'BurnRequestedEvent';
    queryId: bigint;
    amount: bigint;
    caller: Address;
}

export function storeBurnRequestedEvent(src: BurnRequestedEvent) {
    return (builder: Builder) => {
        const b_0 = builder;
        b_0.storeUint(1363280132, 32);
        b_0.storeUint(src.queryId, 64);
        b_0.storeCoins(src.amount);
        b_0.storeAddress(src.caller);
    };
}

export function loadBurnRequestedEvent(slice: Slice) {
    const sc_0 = slice;
    if (sc_0.loadUint(32) !== 1363280132) { throw Error('Invalid prefix'); }
    const _queryId = sc_0.loadUintBig(64);
    const _amount = sc_0.loadCoins();
    const _caller = sc_0.loadAddress();
    return { $$type: 'BurnRequestedEvent' as const, queryId: _queryId, amount: _amount, caller: _caller };
}

export function loadTupleBurnRequestedEvent(source: TupleReader) {
    const _queryId = source.readBigNumber();
    const _amount = source.readBigNumber();
    const _caller = source.readAddress();
    return { $$type: 'BurnRequestedEvent' as const, queryId: _queryId, amount: _amount, caller: _caller };
}

export function loadGetterTupleBurnRequestedEvent(source: TupleReader) {
    const _queryId = source.readBigNumber();
    const _amount = source.readBigNumber();
    const _caller = source.readAddress();
    return { $$type: 'BurnRequestedEvent' as const, queryId: _queryId, amount: _amount, caller: _caller };
}

export function storeTupleBurnRequestedEvent(source: BurnRequestedEvent) {
    const builder = new TupleBuilder();
    builder.writeNumber(source.queryId);
    builder.writeNumber(source.amount);
    builder.writeAddress(source.caller);
    return builder.build();
}

export function dictValueParserBurnRequestedEvent(): DictionaryValue<BurnRequestedEvent> {
    return {
        serialize: (src, builder) => {
            builder.storeRef(beginCell().store(storeBurnRequestedEvent(src)).endCell());
        },
        parse: (src) => {
            return loadBurnRequestedEvent(src.loadRef().beginParse());
        }
    }
}

export type SplitterInfo = {
    $$type: 'SplitterInfo';
    burner: Address;
    platform: Address;
    burnBps: bigint;
    minFlush: bigint;
    pending: bigint;
    totalToBurner: bigint;
    totalToPlatform: bigint;
}

export function storeSplitterInfo(src: SplitterInfo) {
    return (builder: Builder) => {
        const b_0 = builder;
        b_0.storeAddress(src.burner);
        b_0.storeAddress(src.platform);
        b_0.storeInt(src.burnBps, 257);
        b_0.storeCoins(src.minFlush);
        const b_1 = new Builder();
        b_1.storeCoins(src.pending);
        b_1.storeCoins(src.totalToBurner);
        b_1.storeCoins(src.totalToPlatform);
        b_0.storeRef(b_1.endCell());
    };
}

export function loadSplitterInfo(slice: Slice) {
    const sc_0 = slice;
    const _burner = sc_0.loadAddress();
    const _platform = sc_0.loadAddress();
    const _burnBps = sc_0.loadIntBig(257);
    const _minFlush = sc_0.loadCoins();
    const sc_1 = sc_0.loadRef().beginParse();
    const _pending = sc_1.loadCoins();
    const _totalToBurner = sc_1.loadCoins();
    const _totalToPlatform = sc_1.loadCoins();
    return { $$type: 'SplitterInfo' as const, burner: _burner, platform: _platform, burnBps: _burnBps, minFlush: _minFlush, pending: _pending, totalToBurner: _totalToBurner, totalToPlatform: _totalToPlatform };
}

export function loadTupleSplitterInfo(source: TupleReader) {
    const _burner = source.readAddress();
    const _platform = source.readAddress();
    const _burnBps = source.readBigNumber();
    const _minFlush = source.readBigNumber();
    const _pending = source.readBigNumber();
    const _totalToBurner = source.readBigNumber();
    const _totalToPlatform = source.readBigNumber();
    return { $$type: 'SplitterInfo' as const, burner: _burner, platform: _platform, burnBps: _burnBps, minFlush: _minFlush, pending: _pending, totalToBurner: _totalToBurner, totalToPlatform: _totalToPlatform };
}

export function loadGetterTupleSplitterInfo(source: TupleReader) {
    const _burner = source.readAddress();
    const _platform = source.readAddress();
    const _burnBps = source.readBigNumber();
    const _minFlush = source.readBigNumber();
    const _pending = source.readBigNumber();
    const _totalToBurner = source.readBigNumber();
    const _totalToPlatform = source.readBigNumber();
    return { $$type: 'SplitterInfo' as const, burner: _burner, platform: _platform, burnBps: _burnBps, minFlush: _minFlush, pending: _pending, totalToBurner: _totalToBurner, totalToPlatform: _totalToPlatform };
}

export function storeTupleSplitterInfo(source: SplitterInfo) {
    const builder = new TupleBuilder();
    builder.writeAddress(source.burner);
    builder.writeAddress(source.platform);
    builder.writeNumber(source.burnBps);
    builder.writeNumber(source.minFlush);
    builder.writeNumber(source.pending);
    builder.writeNumber(source.totalToBurner);
    builder.writeNumber(source.totalToPlatform);
    return builder.build();
}

export function dictValueParserSplitterInfo(): DictionaryValue<SplitterInfo> {
    return {
        serialize: (src, builder) => {
            builder.storeRef(beginCell().store(storeSplitterInfo(src)).endCell());
        },
        parse: (src) => {
            return loadSplitterInfo(src.loadRef().beginParse());
        }
    }
}

export type BurnerInfo = {
    $$type: 'BurnerInfo';
    keeper: Address;
    dex: DexConfig;
    token: Address | null;
    selfWallet: Address | null;
    routerWallet: Address | null;
    budget: bigint;
    totalTonSent: bigint;
    buybackCount: bigint;
    maxBuyback: bigint;
}

export function storeBurnerInfo(src: BurnerInfo) {
    return (builder: Builder) => {
        const b_0 = builder;
        b_0.storeAddress(src.keeper);
        b_0.store(storeDexConfig(src.dex));
        const b_1 = new Builder();
        b_1.storeAddress(src.token);
        b_1.storeAddress(src.selfWallet);
        b_1.storeAddress(src.routerWallet);
        b_1.storeCoins(src.budget);
        const b_2 = new Builder();
        b_2.storeCoins(src.totalTonSent);
        b_2.storeUint(src.buybackCount, 32);
        b_2.storeCoins(src.maxBuyback);
        b_1.storeRef(b_2.endCell());
        b_0.storeRef(b_1.endCell());
    };
}

export function loadBurnerInfo(slice: Slice) {
    const sc_0 = slice;
    const _keeper = sc_0.loadAddress();
    const _dex = loadDexConfig(sc_0);
    const sc_1 = sc_0.loadRef().beginParse();
    const _token = sc_1.loadMaybeAddress();
    const _selfWallet = sc_1.loadMaybeAddress();
    const _routerWallet = sc_1.loadMaybeAddress();
    const _budget = sc_1.loadCoins();
    const sc_2 = sc_1.loadRef().beginParse();
    const _totalTonSent = sc_2.loadCoins();
    const _buybackCount = sc_2.loadUintBig(32);
    const _maxBuyback = sc_2.loadCoins();
    return { $$type: 'BurnerInfo' as const, keeper: _keeper, dex: _dex, token: _token, selfWallet: _selfWallet, routerWallet: _routerWallet, budget: _budget, totalTonSent: _totalTonSent, buybackCount: _buybackCount, maxBuyback: _maxBuyback };
}

export function loadTupleBurnerInfo(source: TupleReader) {
    const _keeper = source.readAddress();
    const _dex = loadTupleDexConfig(source);
    const _token = source.readAddressOpt();
    const _selfWallet = source.readAddressOpt();
    const _routerWallet = source.readAddressOpt();
    const _budget = source.readBigNumber();
    const _totalTonSent = source.readBigNumber();
    const _buybackCount = source.readBigNumber();
    const _maxBuyback = source.readBigNumber();
    return { $$type: 'BurnerInfo' as const, keeper: _keeper, dex: _dex, token: _token, selfWallet: _selfWallet, routerWallet: _routerWallet, budget: _budget, totalTonSent: _totalTonSent, buybackCount: _buybackCount, maxBuyback: _maxBuyback };
}

export function loadGetterTupleBurnerInfo(source: TupleReader) {
    const _keeper = source.readAddress();
    const _dex = loadGetterTupleDexConfig(source);
    const _token = source.readAddressOpt();
    const _selfWallet = source.readAddressOpt();
    const _routerWallet = source.readAddressOpt();
    const _budget = source.readBigNumber();
    const _totalTonSent = source.readBigNumber();
    const _buybackCount = source.readBigNumber();
    const _maxBuyback = source.readBigNumber();
    return { $$type: 'BurnerInfo' as const, keeper: _keeper, dex: _dex, token: _token, selfWallet: _selfWallet, routerWallet: _routerWallet, budget: _budget, totalTonSent: _totalTonSent, buybackCount: _buybackCount, maxBuyback: _maxBuyback };
}

export function storeTupleBurnerInfo(source: BurnerInfo) {
    const builder = new TupleBuilder();
    builder.writeAddress(source.keeper);
    builder.writeTuple(storeTupleDexConfig(source.dex));
    builder.writeAddress(source.token);
    builder.writeAddress(source.selfWallet);
    builder.writeAddress(source.routerWallet);
    builder.writeNumber(source.budget);
    builder.writeNumber(source.totalTonSent);
    builder.writeNumber(source.buybackCount);
    builder.writeNumber(source.maxBuyback);
    return builder.build();
}

export function dictValueParserBurnerInfo(): DictionaryValue<BurnerInfo> {
    return {
        serialize: (src, builder) => {
            builder.storeRef(beginCell().store(storeBurnerInfo(src)).endCell());
        },
        parse: (src) => {
            return loadBurnerInfo(src.loadRef().beginParse());
        }
    }
}

export type PlatformFeeSplitter$Data = {
    $$type: 'PlatformFeeSplitter$Data';
    burner: Address;
    platform: Address;
    totalToBurner: bigint;
    totalToPlatform: bigint;
}

export function storePlatformFeeSplitter$Data(src: PlatformFeeSplitter$Data) {
    return (builder: Builder) => {
        const b_0 = builder;
        b_0.storeAddress(src.burner);
        b_0.storeAddress(src.platform);
        b_0.storeCoins(src.totalToBurner);
        b_0.storeCoins(src.totalToPlatform);
    };
}

export function loadPlatformFeeSplitter$Data(slice: Slice) {
    const sc_0 = slice;
    const _burner = sc_0.loadAddress();
    const _platform = sc_0.loadAddress();
    const _totalToBurner = sc_0.loadCoins();
    const _totalToPlatform = sc_0.loadCoins();
    return { $$type: 'PlatformFeeSplitter$Data' as const, burner: _burner, platform: _platform, totalToBurner: _totalToBurner, totalToPlatform: _totalToPlatform };
}

export function loadTuplePlatformFeeSplitter$Data(source: TupleReader) {
    const _burner = source.readAddress();
    const _platform = source.readAddress();
    const _totalToBurner = source.readBigNumber();
    const _totalToPlatform = source.readBigNumber();
    return { $$type: 'PlatformFeeSplitter$Data' as const, burner: _burner, platform: _platform, totalToBurner: _totalToBurner, totalToPlatform: _totalToPlatform };
}

export function loadGetterTuplePlatformFeeSplitter$Data(source: TupleReader) {
    const _burner = source.readAddress();
    const _platform = source.readAddress();
    const _totalToBurner = source.readBigNumber();
    const _totalToPlatform = source.readBigNumber();
    return { $$type: 'PlatformFeeSplitter$Data' as const, burner: _burner, platform: _platform, totalToBurner: _totalToBurner, totalToPlatform: _totalToPlatform };
}

export function storeTuplePlatformFeeSplitter$Data(source: PlatformFeeSplitter$Data) {
    const builder = new TupleBuilder();
    builder.writeAddress(source.burner);
    builder.writeAddress(source.platform);
    builder.writeNumber(source.totalToBurner);
    builder.writeNumber(source.totalToPlatform);
    return builder.build();
}

export function dictValueParserPlatformFeeSplitter$Data(): DictionaryValue<PlatformFeeSplitter$Data> {
    return {
        serialize: (src, builder) => {
            builder.storeRef(beginCell().store(storePlatformFeeSplitter$Data(src)).endCell());
        },
        parse: (src) => {
            return loadPlatformFeeSplitter$Data(src.loadRef().beginParse());
        }
    }
}

export type QreconBurner$Data = {
    $$type: 'QreconBurner$Data';
    keeper: Address;
    dex: DexConfig;
    token: Address | null;
    selfWallet: Address | null;
    routerWallet: Address | null;
    totalTonSent: bigint;
    buybackCount: bigint;
}

export function storeQreconBurner$Data(src: QreconBurner$Data) {
    return (builder: Builder) => {
        const b_0 = builder;
        b_0.storeAddress(src.keeper);
        b_0.store(storeDexConfig(src.dex));
        const b_1 = new Builder();
        b_1.storeAddress(src.token);
        b_1.storeAddress(src.selfWallet);
        b_1.storeAddress(src.routerWallet);
        b_1.storeCoins(src.totalTonSent);
        b_1.storeUint(src.buybackCount, 32);
        b_0.storeRef(b_1.endCell());
    };
}

export function loadQreconBurner$Data(slice: Slice) {
    const sc_0 = slice;
    const _keeper = sc_0.loadAddress();
    const _dex = loadDexConfig(sc_0);
    const sc_1 = sc_0.loadRef().beginParse();
    const _token = sc_1.loadMaybeAddress();
    const _selfWallet = sc_1.loadMaybeAddress();
    const _routerWallet = sc_1.loadMaybeAddress();
    const _totalTonSent = sc_1.loadCoins();
    const _buybackCount = sc_1.loadUintBig(32);
    return { $$type: 'QreconBurner$Data' as const, keeper: _keeper, dex: _dex, token: _token, selfWallet: _selfWallet, routerWallet: _routerWallet, totalTonSent: _totalTonSent, buybackCount: _buybackCount };
}

export function loadTupleQreconBurner$Data(source: TupleReader) {
    const _keeper = source.readAddress();
    const _dex = loadTupleDexConfig(source);
    const _token = source.readAddressOpt();
    const _selfWallet = source.readAddressOpt();
    const _routerWallet = source.readAddressOpt();
    const _totalTonSent = source.readBigNumber();
    const _buybackCount = source.readBigNumber();
    return { $$type: 'QreconBurner$Data' as const, keeper: _keeper, dex: _dex, token: _token, selfWallet: _selfWallet, routerWallet: _routerWallet, totalTonSent: _totalTonSent, buybackCount: _buybackCount };
}

export function loadGetterTupleQreconBurner$Data(source: TupleReader) {
    const _keeper = source.readAddress();
    const _dex = loadGetterTupleDexConfig(source);
    const _token = source.readAddressOpt();
    const _selfWallet = source.readAddressOpt();
    const _routerWallet = source.readAddressOpt();
    const _totalTonSent = source.readBigNumber();
    const _buybackCount = source.readBigNumber();
    return { $$type: 'QreconBurner$Data' as const, keeper: _keeper, dex: _dex, token: _token, selfWallet: _selfWallet, routerWallet: _routerWallet, totalTonSent: _totalTonSent, buybackCount: _buybackCount };
}

export function storeTupleQreconBurner$Data(source: QreconBurner$Data) {
    const builder = new TupleBuilder();
    builder.writeAddress(source.keeper);
    builder.writeTuple(storeTupleDexConfig(source.dex));
    builder.writeAddress(source.token);
    builder.writeAddress(source.selfWallet);
    builder.writeAddress(source.routerWallet);
    builder.writeNumber(source.totalTonSent);
    builder.writeNumber(source.buybackCount);
    return builder.build();
}

export function dictValueParserQreconBurner$Data(): DictionaryValue<QreconBurner$Data> {
    return {
        serialize: (src, builder) => {
            builder.storeRef(beginCell().store(storeQreconBurner$Data(src)).endCell());
        },
        parse: (src) => {
            return loadQreconBurner$Data(src.loadRef().beginParse());
        }
    }
}

 type QreconBurner_init_args = {
    $$type: 'QreconBurner_init_args';
    keeper: Address;
    dex: DexConfig;
}

function initQreconBurner_init_args(src: QreconBurner_init_args) {
    return (builder: Builder) => {
        const b_0 = builder;
        b_0.storeAddress(src.keeper);
        b_0.store(storeDexConfig(src.dex));
    };
}

async function QreconBurner_init(keeper: Address, dex: DexConfig) {
    const __code = Cell.fromHex('b5ee9c72410215010006ca000228ff008e88f4a413f4bcf2c80bed5320e303ed43d9010301b5a64b4d3b5134348000638dfe903e903e901640b5007435cb00645b64fe9000788075cb00645b64fe9000788075cb00645b64fe900078807e8034c7cc04160415db0623847e903e903e90164408c0f4561b5b5b5c0838b6cf1b22a002004870f8276f10821005f5e100a1b609821805d21dba0029544930295449302954493054699002f43001d072d721d200d200fa4021103450666f04f86102f862ed44d0d200018e37fa40fa40fa405902d401d0d72c01916d93fa4001e201d72c01916d93fa4001e201d72c01916d93fa4001e201fa00d31f30105810576c188e11fa40fa40fa4059102303d1586d6d6d7020e209925f09e07028d74920c21fe300210405000c3128d70b1f0104f0821051420002bae302218210d1735400ba8f5c5b078020d721d33f31d72c01916d93fa4001e201f4043082008141256eb39af84226206ef2d080c7059170e2f2f4815b10226eb393216eb39170e2f2f4206ef2d080d0db3cf8285210c7059230329826c70591319130e2e210575514e021821051420003ba060a140b01fa10235f0332058020d721d33ffa4030f8416f2430328126d05118c705f2f4813d3c286ef2f481769401821005f5e100bef2f4206d22c80182105142010258cb1fcec9c88258c000000000000000000000000101cb67ccc970fb008209c9c380717ff82852707fc8552082102c76b9735004cb1f12cb3fceca00c92655300702fc10246d50436d03c8cf8580ca00cf8440ce01fa028069cf40025c6e016eb0935bcf819d58cf8680cf8480f400f400cf81e2f400c901fb008209c9c380717f51697fc8552082102c76b9735004cb1f12cb3fceca00c9104541301610246d50436d03c8cf8580ca00cf8440ce01fa028069cf40025c6e016eb0935bcf818ae20809001a58cf8680cf8480f400f400cf81009af400c901fb00105710461035045023c87f01ca0055705078ce405402cecec858206e9430cf84809201cee258206e9430cf84809201cee258206e9430cf84809201cee258fa0212cb1fcdc9ed540006fa403003fee30221821051420004ba8eee5b078020d721d33ffa0030f8416f24303281302b266eb3f2f48142a623c200f2f481769402821005f5e100be12f2f4547210c855208210514201045004cb1f12cb3f01fa02cec9c88258c000000000000000000000000101cb67ccc970fb0024206ef2d080700480407f50546dc8e039c000080c121303fe5b078020d721d33fd307fa00fa0030f8416f2430328126d0511cc705f2f481302b276eb3f2f481231e2382103b9aca00be9923821805d21dba00bb9170e2f2f48200ab0b22c200f2f423c00096821005f5e100968210127a3980e28200ccaef8276f105003a1821005f5e100a15242a0bef2f422e30f51a7a00ba4103948760d101102fe8200e72d23c001f2f4812cc0256eb3f2f45371821011e1a300a08208989680a0717ff823810258a0108e107d106c105b104a1039102f0111100152b0db3c7fc88209f3835d01cb1f561001cb3f2efa02f828cf16ca00ccc9104a1039102f0111100110246d50436d03c8cf8580ca00cf8440ce01fa028069cf40025c6e016e0e0f007e6d6dc85004fa02f828cf1670fa0213f40070fa0212f4007001cb0f7001cb01c9c882106664de2a01cb1f25206ef2d080cf16f828cf16f828cf1612cb3fccc90034b0935bcf819d58cf8680cf8480f400f400cf81e2f400c901fb0000e426206ef2d08022821005f5e100a0717f5477546dc8553082104c5000035005cb1f13cb3f01fa0201fa0201206e9430cf84809201cee2c910246d50436d03c8cf8580ca00cf8440ce01fa028069cf40025c6e016eb0935bcf819d58cf8680cf8480f400f400cf81e2f400c901fb001039487600eac855308210514201035005cb1f13cb3fcb0701fa0201fa02c9c88258c000000000000000000000000101cb67ccc970fb00105710465a15c87f01ca0055705078ce405402cecec858206e9430cf84809201cee258206e9430cf84809201cee258206e9430cf84809201cee258fa0212cb1fcdc9ed5401be55308210595f07bc5005cb1f13cb3f01fa0201206e9430cf84809201cee2f400c914433010246d50436d03c8cf8580ca00cf8440ce01fa028069cf40025c6e016eb0935bcf819d58cf8680cf8480f400f400cf81e2f400c901fb001057551414019ac12118b08e4210575514c87f01ca0055705078ce405402cecec858206e9430cf84809201cee258206e9430cf84809201cee258206e9430cf84809201cee258fa0212cb1fcdc9ed54e01057551414007cc87f01ca0055705078ce405402cecec858206e9430cf84809201cee258206e9430cf84809201cee258206e9430cf84809201cee258fa0212cb1fcdc9ed54b2b6ee72');
    const builder = beginCell();
    builder.storeUint(0, 1);
    initQreconBurner_init_args({ $$type: 'QreconBurner_init_args', keeper, dex })(builder);
    const __data = builder.endCell();
    return { code: __code, data: __data };
}

export const QreconBurner_errors = {
    2: { message: "Stack underflow" },
    3: { message: "Stack overflow" },
    4: { message: "Integer overflow" },
    5: { message: "Integer out of expected range" },
    6: { message: "Invalid opcode" },
    7: { message: "Type check error" },
    8: { message: "Cell overflow" },
    9: { message: "Cell underflow" },
    10: { message: "Dictionary error" },
    11: { message: "'Unknown' error" },
    12: { message: "Fatal error" },
    13: { message: "Out of gas error" },
    14: { message: "Virtualization error" },
    32: { message: "Action list is invalid" },
    33: { message: "Action list is too long" },
    34: { message: "Action is invalid or not supported" },
    35: { message: "Invalid source address in outbound message" },
    36: { message: "Invalid destination address in outbound message" },
    37: { message: "Not enough Toncoin" },
    38: { message: "Not enough extra currencies" },
    39: { message: "Outbound message does not fit into a cell after rewriting" },
    40: { message: "Cannot process a message" },
    41: { message: "Library reference is null" },
    42: { message: "Library change action error" },
    43: { message: "Exceeded maximum number of cells in the library or the maximum depth of the Merkle tree" },
    50: { message: "Account state size exceeded limits" },
    128: { message: "Null reference exception" },
    129: { message: "Invalid serialization prefix" },
    130: { message: "Invalid incoming message" },
    131: { message: "Constraints error" },
    132: { message: "Access denied" },
    133: { message: "Contract stopped" },
    134: { message: "Invalid argument" },
    135: { message: "Code of a contract was not found" },
    136: { message: "Invalid standard address" },
    138: { message: "Not a basechain address" },
    8990: { message: "Amount out of range" },
    9936: { message: "Only keeper" },
    11456: { message: "Router wallet unknown" },
    12331: { message: "Burn token not set" },
    15676: { message: "Burn token is fixed" },
    17062: { message: "Invalid amount" },
    23312: { message: "No wallet address" },
    30356: { message: "Insufficient TON attached" },
    33089: { message: "Unknown minter" },
    34430: { message: "Below flush minimum" },
    43787: { message: "Set a minimum output" },
    52398: { message: "Insufficient burn budget" },
    59181: { message: "Unknown route" },
} as const

export const QreconBurner_errors_backward = {
    "Stack underflow": 2,
    "Stack overflow": 3,
    "Integer overflow": 4,
    "Integer out of expected range": 5,
    "Invalid opcode": 6,
    "Type check error": 7,
    "Cell overflow": 8,
    "Cell underflow": 9,
    "Dictionary error": 10,
    "'Unknown' error": 11,
    "Fatal error": 12,
    "Out of gas error": 13,
    "Virtualization error": 14,
    "Action list is invalid": 32,
    "Action list is too long": 33,
    "Action is invalid or not supported": 34,
    "Invalid source address in outbound message": 35,
    "Invalid destination address in outbound message": 36,
    "Not enough Toncoin": 37,
    "Not enough extra currencies": 38,
    "Outbound message does not fit into a cell after rewriting": 39,
    "Cannot process a message": 40,
    "Library reference is null": 41,
    "Library change action error": 42,
    "Exceeded maximum number of cells in the library or the maximum depth of the Merkle tree": 43,
    "Account state size exceeded limits": 50,
    "Null reference exception": 128,
    "Invalid serialization prefix": 129,
    "Invalid incoming message": 130,
    "Constraints error": 131,
    "Access denied": 132,
    "Contract stopped": 133,
    "Invalid argument": 134,
    "Code of a contract was not found": 135,
    "Invalid standard address": 136,
    "Not a basechain address": 138,
    "Amount out of range": 8990,
    "Only keeper": 9936,
    "Router wallet unknown": 11456,
    "Burn token not set": 12331,
    "Burn token is fixed": 15676,
    "Invalid amount": 17062,
    "No wallet address": 23312,
    "Insufficient TON attached": 30356,
    "Unknown minter": 33089,
    "Below flush minimum": 34430,
    "Set a minimum output": 43787,
    "Insufficient burn budget": 52398,
    "Unknown route": 59181,
} as const

const QreconBurner_types: ABIType[] = [
    {"name":"DataSize","header":null,"fields":[{"name":"cells","type":{"kind":"simple","type":"int","optional":false,"format":257}},{"name":"bits","type":{"kind":"simple","type":"int","optional":false,"format":257}},{"name":"refs","type":{"kind":"simple","type":"int","optional":false,"format":257}}]},
    {"name":"SignedBundle","header":null,"fields":[{"name":"signature","type":{"kind":"simple","type":"fixed-bytes","optional":false,"format":64}},{"name":"signedData","type":{"kind":"simple","type":"slice","optional":false,"format":"remainder"}}]},
    {"name":"StateInit","header":null,"fields":[{"name":"code","type":{"kind":"simple","type":"cell","optional":false}},{"name":"data","type":{"kind":"simple","type":"cell","optional":false}}]},
    {"name":"Context","header":null,"fields":[{"name":"bounceable","type":{"kind":"simple","type":"bool","optional":false}},{"name":"sender","type":{"kind":"simple","type":"address","optional":false}},{"name":"value","type":{"kind":"simple","type":"int","optional":false,"format":257}},{"name":"raw","type":{"kind":"simple","type":"slice","optional":false}}]},
    {"name":"SendParameters","header":null,"fields":[{"name":"mode","type":{"kind":"simple","type":"int","optional":false,"format":257}},{"name":"body","type":{"kind":"simple","type":"cell","optional":true}},{"name":"code","type":{"kind":"simple","type":"cell","optional":true}},{"name":"data","type":{"kind":"simple","type":"cell","optional":true}},{"name":"value","type":{"kind":"simple","type":"int","optional":false,"format":257}},{"name":"to","type":{"kind":"simple","type":"address","optional":false}},{"name":"bounce","type":{"kind":"simple","type":"bool","optional":false}}]},
    {"name":"MessageParameters","header":null,"fields":[{"name":"mode","type":{"kind":"simple","type":"int","optional":false,"format":257}},{"name":"body","type":{"kind":"simple","type":"cell","optional":true}},{"name":"value","type":{"kind":"simple","type":"int","optional":false,"format":257}},{"name":"to","type":{"kind":"simple","type":"address","optional":false}},{"name":"bounce","type":{"kind":"simple","type":"bool","optional":false}}]},
    {"name":"DeployParameters","header":null,"fields":[{"name":"mode","type":{"kind":"simple","type":"int","optional":false,"format":257}},{"name":"body","type":{"kind":"simple","type":"cell","optional":true}},{"name":"value","type":{"kind":"simple","type":"int","optional":false,"format":257}},{"name":"bounce","type":{"kind":"simple","type":"bool","optional":false}},{"name":"init","type":{"kind":"simple","type":"StateInit","optional":false}}]},
    {"name":"StdAddress","header":null,"fields":[{"name":"workchain","type":{"kind":"simple","type":"int","optional":false,"format":8}},{"name":"address","type":{"kind":"simple","type":"uint","optional":false,"format":256}}]},
    {"name":"VarAddress","header":null,"fields":[{"name":"workchain","type":{"kind":"simple","type":"int","optional":false,"format":32}},{"name":"address","type":{"kind":"simple","type":"slice","optional":false}}]},
    {"name":"BasechainAddress","header":null,"fields":[{"name":"hash","type":{"kind":"simple","type":"int","optional":true,"format":257}}]},
    {"name":"JettonTransfer","header":260734629,"fields":[{"name":"queryId","type":{"kind":"simple","type":"uint","optional":false,"format":64}},{"name":"amount","type":{"kind":"simple","type":"uint","optional":false,"format":"coins"}},{"name":"destination","type":{"kind":"simple","type":"address","optional":false}},{"name":"responseDestination","type":{"kind":"simple","type":"address","optional":true}},{"name":"customPayload","type":{"kind":"simple","type":"cell","optional":true}},{"name":"forwardTonAmount","type":{"kind":"simple","type":"uint","optional":false,"format":"coins"}},{"name":"forwardPayload","type":{"kind":"simple","type":"slice","optional":false,"format":"remainder"}}]},
    {"name":"JettonTransferInternal","header":395134233,"fields":[{"name":"queryId","type":{"kind":"simple","type":"uint","optional":false,"format":64}},{"name":"amount","type":{"kind":"simple","type":"uint","optional":false,"format":"coins"}},{"name":"sender","type":{"kind":"simple","type":"address","optional":false}},{"name":"responseDestination","type":{"kind":"simple","type":"address","optional":true}},{"name":"forwardTonAmount","type":{"kind":"simple","type":"uint","optional":false,"format":"coins"}},{"name":"forwardPayload","type":{"kind":"simple","type":"slice","optional":false,"format":"remainder"}}]},
    {"name":"JettonNotification","header":1935855772,"fields":[{"name":"queryId","type":{"kind":"simple","type":"uint","optional":false,"format":64}},{"name":"amount","type":{"kind":"simple","type":"uint","optional":false,"format":"coins"}},{"name":"sender","type":{"kind":"simple","type":"address","optional":false}},{"name":"forwardPayload","type":{"kind":"simple","type":"slice","optional":false,"format":"remainder"}}]},
    {"name":"JettonBurn","header":1499400124,"fields":[{"name":"queryId","type":{"kind":"simple","type":"uint","optional":false,"format":64}},{"name":"amount","type":{"kind":"simple","type":"uint","optional":false,"format":"coins"}},{"name":"responseDestination","type":{"kind":"simple","type":"address","optional":true}},{"name":"customPayload","type":{"kind":"simple","type":"cell","optional":true}}]},
    {"name":"JettonBurnNotification","header":2078119902,"fields":[{"name":"queryId","type":{"kind":"simple","type":"uint","optional":false,"format":64}},{"name":"amount","type":{"kind":"simple","type":"uint","optional":false,"format":"coins"}},{"name":"sender","type":{"kind":"simple","type":"address","optional":false}},{"name":"responseDestination","type":{"kind":"simple","type":"address","optional":true}},{"name":"customPayload","type":{"kind":"simple","type":"cell","optional":true}}]},
    {"name":"JettonExcesses","header":3576854235,"fields":[{"name":"queryId","type":{"kind":"simple","type":"uint","optional":false,"format":64}}]},
    {"name":"ProvideWalletAddress","header":745978227,"fields":[{"name":"queryId","type":{"kind":"simple","type":"uint","optional":false,"format":64}},{"name":"ownerAddress","type":{"kind":"simple","type":"address","optional":false}},{"name":"includeAddress","type":{"kind":"simple","type":"bool","optional":false}}]},
    {"name":"TakeWalletAddress","header":3513996288,"fields":[{"name":"queryId","type":{"kind":"simple","type":"uint","optional":false,"format":64}},{"name":"walletAddress","type":{"kind":"simple","type":"address","optional":true}},{"name":"ownerAddress","type":{"kind":"simple","type":"cell","optional":true}}]},
    {"name":"CreateToken","header":1280311297,"fields":[{"name":"queryId","type":{"kind":"simple","type":"uint","optional":false,"format":64}},{"name":"salt","type":{"kind":"simple","type":"uint","optional":false,"format":64}},{"name":"content","type":{"kind":"simple","type":"cell","optional":false}},{"name":"initialBuyTon","type":{"kind":"simple","type":"uint","optional":false,"format":"coins"}}]},
    {"name":"JettonSetup","header":1280311298,"fields":[{"name":"queryId","type":{"kind":"simple","type":"uint","optional":false,"format":64}},{"name":"treasury","type":{"kind":"simple","type":"address","optional":false}},{"name":"liquidityManager","type":{"kind":"simple","type":"address","optional":false}},{"name":"dex","type":{"kind":"simple","type":"DexConfig","optional":false}},{"name":"content","type":{"kind":"simple","type":"cell","optional":false}},{"name":"launchFee","type":{"kind":"simple","type":"uint","optional":false,"format":"coins"}},{"name":"initialBuyTon","type":{"kind":"simple","type":"uint","optional":false,"format":"coins"}}]},
    {"name":"Buy","header":1280311299,"fields":[{"name":"queryId","type":{"kind":"simple","type":"uint","optional":false,"format":64}},{"name":"tonAmount","type":{"kind":"simple","type":"uint","optional":false,"format":"coins"}},{"name":"minTokensOut","type":{"kind":"simple","type":"uint","optional":false,"format":"coins"}},{"name":"referrer","type":{"kind":"simple","type":"address","optional":true}}]},
    {"name":"DexConfig","header":null,"fields":[{"name":"router","type":{"kind":"simple","type":"address","optional":false}},{"name":"ptonWallet","type":{"kind":"simple","type":"address","optional":false}}]},
    {"name":"Migrate","header":1280311300,"fields":[{"name":"queryId","type":{"kind":"simple","type":"uint","optional":false,"format":64}}]},
    {"name":"FactoryWithdraw","header":1280311301,"fields":[{"name":"queryId","type":{"kind":"simple","type":"uint","optional":false,"format":64}}]},
    {"name":"TokenLaunched","header":1280311553,"fields":[{"name":"queryId","type":{"kind":"simple","type":"uint","optional":false,"format":64}},{"name":"creator","type":{"kind":"simple","type":"address","optional":false}},{"name":"salt","type":{"kind":"simple","type":"uint","optional":false,"format":64}},{"name":"initialBuyTon","type":{"kind":"simple","type":"uint","optional":false,"format":"coins"}}]},
    {"name":"TradeEvent","header":1280311554,"fields":[{"name":"queryId","type":{"kind":"simple","type":"uint","optional":false,"format":64}},{"name":"trader","type":{"kind":"simple","type":"address","optional":false}},{"name":"isBuy","type":{"kind":"simple","type":"bool","optional":false}},{"name":"tonAmount","type":{"kind":"simple","type":"uint","optional":false,"format":"coins"}},{"name":"tokenAmount","type":{"kind":"simple","type":"uint","optional":false,"format":"coins"}},{"name":"creatorFee","type":{"kind":"simple","type":"uint","optional":false,"format":"coins"}},{"name":"platformFee","type":{"kind":"simple","type":"uint","optional":false,"format":"coins"}},{"name":"realTonRaised","type":{"kind":"simple","type":"uint","optional":false,"format":"coins"}}]},
    {"name":"ReferralPaidEvent","header":1280311557,"fields":[{"name":"queryId","type":{"kind":"simple","type":"uint","optional":false,"format":64}},{"name":"referrer","type":{"kind":"simple","type":"address","optional":false}},{"name":"trader","type":{"kind":"simple","type":"address","optional":false}},{"name":"referrerFee","type":{"kind":"simple","type":"uint","optional":false,"format":"coins"}}]},
    {"name":"GraduatedEvent","header":1280311555,"fields":[{"name":"queryId","type":{"kind":"simple","type":"uint","optional":false,"format":64}},{"name":"realTonRaised","type":{"kind":"simple","type":"uint","optional":false,"format":"coins"}}]},
    {"name":"MigratedEvent","header":1280311556,"fields":[{"name":"queryId","type":{"kind":"simple","type":"uint","optional":false,"format":64}},{"name":"router","type":{"kind":"simple","type":"address","optional":false}},{"name":"tonLiquidity","type":{"kind":"simple","type":"uint","optional":false,"format":"coins"}},{"name":"tokenLiquidity","type":{"kind":"simple","type":"uint","optional":false,"format":"coins"}},{"name":"minLpOut","type":{"kind":"simple","type":"uint","optional":false,"format":"coins"}}]},
    {"name":"JettonData","header":null,"fields":[{"name":"totalSupply","type":{"kind":"simple","type":"uint","optional":false,"format":"coins"}},{"name":"mintable","type":{"kind":"simple","type":"bool","optional":false}},{"name":"adminAddress","type":{"kind":"simple","type":"address","optional":true}},{"name":"content","type":{"kind":"simple","type":"cell","optional":false}},{"name":"walletCode","type":{"kind":"simple","type":"cell","optional":false}}]},
    {"name":"JettonWalletData","header":null,"fields":[{"name":"balance","type":{"kind":"simple","type":"uint","optional":false,"format":"coins"}},{"name":"owner","type":{"kind":"simple","type":"address","optional":false}},{"name":"minter","type":{"kind":"simple","type":"address","optional":false}},{"name":"code","type":{"kind":"simple","type":"cell","optional":false}}]},
    {"name":"CurveState","header":null,"fields":[{"name":"factory","type":{"kind":"simple","type":"address","optional":false}},{"name":"creator","type":{"kind":"simple","type":"address","optional":false}},{"name":"salt","type":{"kind":"simple","type":"uint","optional":false,"format":64}},{"name":"treasury","type":{"kind":"simple","type":"address","optional":false}},{"name":"liquidityManager","type":{"kind":"simple","type":"address","optional":false}},{"name":"dex","type":{"kind":"simple","type":"DexConfig","optional":false}},{"name":"initialized","type":{"kind":"simple","type":"bool","optional":false}},{"name":"virtualTon","type":{"kind":"simple","type":"uint","optional":false,"format":"coins"}},{"name":"virtualTokens","type":{"kind":"simple","type":"uint","optional":false,"format":"coins"}},{"name":"realTonRaised","type":{"kind":"simple","type":"uint","optional":false,"format":"coins"}},{"name":"totalSupply","type":{"kind":"simple","type":"uint","optional":false,"format":"coins"}},{"name":"graduated","type":{"kind":"simple","type":"bool","optional":false}},{"name":"migrated","type":{"kind":"simple","type":"bool","optional":false}},{"name":"graduationTarget","type":{"kind":"simple","type":"uint","optional":false,"format":"coins"}},{"name":"totalCreatorFees","type":{"kind":"simple","type":"uint","optional":false,"format":"coins"}},{"name":"totalPlatformFees","type":{"kind":"simple","type":"uint","optional":false,"format":"coins"}},{"name":"tradeCount","type":{"kind":"simple","type":"uint","optional":false,"format":32}},{"name":"progressBps","type":{"kind":"simple","type":"int","optional":false,"format":257}},{"name":"totalReferrerFees","type":{"kind":"simple","type":"uint","optional":false,"format":"coins"}}]},
    {"name":"QuoteBuy","header":null,"fields":[{"name":"tokensOut","type":{"kind":"simple","type":"uint","optional":false,"format":"coins"}},{"name":"fee","type":{"kind":"simple","type":"uint","optional":false,"format":"coins"}},{"name":"creatorFee","type":{"kind":"simple","type":"uint","optional":false,"format":"coins"}},{"name":"platformFee","type":{"kind":"simple","type":"uint","optional":false,"format":"coins"}}]},
    {"name":"QuoteSell","header":null,"fields":[{"name":"tonOut","type":{"kind":"simple","type":"uint","optional":false,"format":"coins"}},{"name":"fee","type":{"kind":"simple","type":"uint","optional":false,"format":"coins"}},{"name":"creatorFee","type":{"kind":"simple","type":"uint","optional":false,"format":"coins"}},{"name":"platformFee","type":{"kind":"simple","type":"uint","optional":false,"format":"coins"}}]},
    {"name":"FactoryInfo","header":null,"fields":[{"name":"owner","type":{"kind":"simple","type":"address","optional":false}},{"name":"treasury","type":{"kind":"simple","type":"address","optional":false}},{"name":"liquidityManager","type":{"kind":"simple","type":"address","optional":false}},{"name":"dex","type":{"kind":"simple","type":"DexConfig","optional":false}},{"name":"launchCount","type":{"kind":"simple","type":"uint","optional":false,"format":32}},{"name":"launchFee","type":{"kind":"simple","type":"uint","optional":false,"format":"coins"}},{"name":"graduationTarget","type":{"kind":"simple","type":"uint","optional":false,"format":"coins"}},{"name":"tradeFeeBps","type":{"kind":"simple","type":"int","optional":false,"format":257}},{"name":"creatorFeeBps","type":{"kind":"simple","type":"int","optional":false,"format":257}},{"name":"referrerFeeBps","type":{"kind":"simple","type":"int","optional":false,"format":257}}]},
    {"name":"FlushFees","header":1363279873,"fields":[{"name":"queryId","type":{"kind":"simple","type":"uint","optional":false,"format":64}}]},
    {"name":"SetBurnToken","header":1363279874,"fields":[{"name":"queryId","type":{"kind":"simple","type":"uint","optional":false,"format":64}},{"name":"minter","type":{"kind":"simple","type":"address","optional":false}}]},
    {"name":"Buyback","header":1363279875,"fields":[{"name":"queryId","type":{"kind":"simple","type":"uint","optional":false,"format":64}},{"name":"route","type":{"kind":"simple","type":"uint","optional":false,"format":8}},{"name":"tonAmount","type":{"kind":"simple","type":"uint","optional":false,"format":"coins"}},{"name":"minOut","type":{"kind":"simple","type":"uint","optional":false,"format":"coins"}}]},
    {"name":"BurnHeld","header":1363279876,"fields":[{"name":"queryId","type":{"kind":"simple","type":"uint","optional":false,"format":64}},{"name":"amount","type":{"kind":"simple","type":"uint","optional":false,"format":"coins"}}]},
    {"name":"FeesFlushedEvent","header":1363280129,"fields":[{"name":"queryId","type":{"kind":"simple","type":"uint","optional":false,"format":64}},{"name":"burnShare","type":{"kind":"simple","type":"uint","optional":false,"format":"coins"}},{"name":"platformShare","type":{"kind":"simple","type":"uint","optional":false,"format":"coins"}}]},
    {"name":"BurnTokenSetEvent","header":1363280130,"fields":[{"name":"minter","type":{"kind":"simple","type":"address","optional":false}}]},
    {"name":"BuybackEvent","header":1363280131,"fields":[{"name":"queryId","type":{"kind":"simple","type":"uint","optional":false,"format":64}},{"name":"route","type":{"kind":"simple","type":"uint","optional":false,"format":8}},{"name":"tonAmount","type":{"kind":"simple","type":"uint","optional":false,"format":"coins"}},{"name":"minOut","type":{"kind":"simple","type":"uint","optional":false,"format":"coins"}}]},
    {"name":"BurnRequestedEvent","header":1363280132,"fields":[{"name":"queryId","type":{"kind":"simple","type":"uint","optional":false,"format":64}},{"name":"amount","type":{"kind":"simple","type":"uint","optional":false,"format":"coins"}},{"name":"caller","type":{"kind":"simple","type":"address","optional":false}}]},
    {"name":"SplitterInfo","header":null,"fields":[{"name":"burner","type":{"kind":"simple","type":"address","optional":false}},{"name":"platform","type":{"kind":"simple","type":"address","optional":false}},{"name":"burnBps","type":{"kind":"simple","type":"int","optional":false,"format":257}},{"name":"minFlush","type":{"kind":"simple","type":"uint","optional":false,"format":"coins"}},{"name":"pending","type":{"kind":"simple","type":"uint","optional":false,"format":"coins"}},{"name":"totalToBurner","type":{"kind":"simple","type":"uint","optional":false,"format":"coins"}},{"name":"totalToPlatform","type":{"kind":"simple","type":"uint","optional":false,"format":"coins"}}]},
    {"name":"BurnerInfo","header":null,"fields":[{"name":"keeper","type":{"kind":"simple","type":"address","optional":false}},{"name":"dex","type":{"kind":"simple","type":"DexConfig","optional":false}},{"name":"token","type":{"kind":"simple","type":"address","optional":true}},{"name":"selfWallet","type":{"kind":"simple","type":"address","optional":true}},{"name":"routerWallet","type":{"kind":"simple","type":"address","optional":true}},{"name":"budget","type":{"kind":"simple","type":"uint","optional":false,"format":"coins"}},{"name":"totalTonSent","type":{"kind":"simple","type":"uint","optional":false,"format":"coins"}},{"name":"buybackCount","type":{"kind":"simple","type":"uint","optional":false,"format":32}},{"name":"maxBuyback","type":{"kind":"simple","type":"uint","optional":false,"format":"coins"}}]},
    {"name":"PlatformFeeSplitter$Data","header":null,"fields":[{"name":"burner","type":{"kind":"simple","type":"address","optional":false}},{"name":"platform","type":{"kind":"simple","type":"address","optional":false}},{"name":"totalToBurner","type":{"kind":"simple","type":"uint","optional":false,"format":"coins"}},{"name":"totalToPlatform","type":{"kind":"simple","type":"uint","optional":false,"format":"coins"}}]},
    {"name":"QreconBurner$Data","header":null,"fields":[{"name":"keeper","type":{"kind":"simple","type":"address","optional":false}},{"name":"dex","type":{"kind":"simple","type":"DexConfig","optional":false}},{"name":"token","type":{"kind":"simple","type":"address","optional":true}},{"name":"selfWallet","type":{"kind":"simple","type":"address","optional":true}},{"name":"routerWallet","type":{"kind":"simple","type":"address","optional":true}},{"name":"totalTonSent","type":{"kind":"simple","type":"uint","optional":false,"format":"coins"}},{"name":"buybackCount","type":{"kind":"simple","type":"uint","optional":false,"format":32}}]},
]

const QreconBurner_opcodes = {
    "JettonTransfer": 260734629,
    "JettonTransferInternal": 395134233,
    "JettonNotification": 1935855772,
    "JettonBurn": 1499400124,
    "JettonBurnNotification": 2078119902,
    "JettonExcesses": 3576854235,
    "ProvideWalletAddress": 745978227,
    "TakeWalletAddress": 3513996288,
    "CreateToken": 1280311297,
    "JettonSetup": 1280311298,
    "Buy": 1280311299,
    "Migrate": 1280311300,
    "FactoryWithdraw": 1280311301,
    "TokenLaunched": 1280311553,
    "TradeEvent": 1280311554,
    "ReferralPaidEvent": 1280311557,
    "GraduatedEvent": 1280311555,
    "MigratedEvent": 1280311556,
    "FlushFees": 1363279873,
    "SetBurnToken": 1363279874,
    "Buyback": 1363279875,
    "BurnHeld": 1363279876,
    "FeesFlushedEvent": 1363280129,
    "BurnTokenSetEvent": 1363280130,
    "BuybackEvent": 1363280131,
    "BurnRequestedEvent": 1363280132,
}

const QreconBurner_getters: ABIGetter[] = [
    {"name":"get_burner_info","methodId":77108,"arguments":[],"returnType":{"kind":"simple","type":"BurnerInfo","optional":false}},
]

export const QreconBurner_getterMapping: { [key: string]: string } = {
    'get_burner_info': 'getGetBurnerInfo',
}

const QreconBurner_receivers: ABIReceiver[] = [
    {"receiver":"internal","message":{"kind":"empty"}},
    {"receiver":"internal","message":{"kind":"any"}},
    {"receiver":"internal","message":{"kind":"typed","type":"SetBurnToken"}},
    {"receiver":"internal","message":{"kind":"typed","type":"TakeWalletAddress"}},
    {"receiver":"internal","message":{"kind":"typed","type":"Buyback"}},
    {"receiver":"internal","message":{"kind":"typed","type":"BurnHeld"}},
]

export const TOKEN_DECIMALS = 9n;
export const TOTAL_SUPPLY_NANO = 1000000000000000000n;
export const LAUNCH_FEE = 50000000n;
export const GRADUATION_TARGET = 1500000000000n;
export const TRADE_FEE_BPS = 200n;
export const CREATOR_FEE_BPS = 6000n;
export const BPS = 10000n;
export const REFERRER_FEE_BPS = 2000n;
export const REFERRAL_DUST = 500000n;
export const VIRTUAL_TON = 30000000000n;
export const VIRTUAL_TOKENS = 1000000000000000000n;
export const MIN_TRADE = 10000000n;
export const MAX_INITIAL_BUY = 100000000000n;
export const CREATE_GAS = 150000000n;
export const BUY_GAS = 100000000n;
export const SELL_GAS = 50000000n;
export const MIGRATE_GAS = 50000000n;
export const MINTER_MIN_STORAGE = 50000000n;
export const WALLET_MIN_STORAGE = 10000000n;
export const WALLET_GAS = 15000000n;
export const BURN_MIN_VALUE = 70000000n;
export const STON_PROVIDE_LP_OP = 935368415n;
export const PTON_TON_TRANSFER_OP = 32736093n;
export const DEX_JETTON_SIDE_VALUE = 300000000n;
export const DEX_JETTON_SIDE_FWD = 235000000n;
export const DEX_TON_SIDE_FWD = 300000000n;
export const DEX_PTON_GAS = 10000000n;
export const DEX_MIGRATION_COST = 650000000n;
export const DEX_DEADLINE = 86400n;
export const LP_MIN_OUT_BPS = 9900n;
export const DEX_CLOSED = 4294967295n;
export const DEX_LP_GUARD = 600n;
export const SELL_PAYLOAD_OP = 1397050444n;
export const SPLIT_BURN_BPS = 5000n;
export const SPLITTER_STORAGE = 50000000n;
export const SPLIT_MIN_FLUSH = 5000000000n;
export const FLUSH_GAS = 50000000n;
export const BURNER_STORAGE = 100000000n;
export const BUYBACK_MIN = 1000000000n;
export const BUYBACK_MAX = 25000000000n;
export const BUYBACK_DEADLINE = 600n;
export const SET_TOKEN_GAS = 100000000n;
export const DISCOVERY_VALUE = 30000000n;
export const BURN_GAS = 100000000n;
export const ROUTE_CURVE = 0n;
export const ROUTE_POOL = 1n;
export const STON_SWAP_OP = 1717886506n;

export class QreconBurner implements Contract {
    
    public static readonly storageReserve = 0n;
    public static readonly errors = QreconBurner_errors_backward;
    public static readonly opcodes = QreconBurner_opcodes;
    
    static async init(keeper: Address, dex: DexConfig) {
        return await QreconBurner_init(keeper, dex);
    }
    
    static async fromInit(keeper: Address, dex: DexConfig) {
        const __gen_init = await QreconBurner_init(keeper, dex);
        const address = contractAddress(0, __gen_init);
        return new QreconBurner(address, __gen_init);
    }
    
    static fromAddress(address: Address) {
        return new QreconBurner(address);
    }
    
    readonly address: Address; 
    readonly init?: { code: Cell, data: Cell };
    readonly abi: ContractABI = {
        types:  QreconBurner_types,
        getters: QreconBurner_getters,
        receivers: QreconBurner_receivers,
        errors: QreconBurner_errors,
    };
    
    constructor(address: Address, init?: { code: Cell, data: Cell }) {
        this.address = address;
        this.init = init;
    }
    
    async send(provider: ContractProvider, via: Sender, args: { value: bigint, bounce?: boolean| null | undefined }, message: null | Slice | SetBurnToken | TakeWalletAddress | Buyback | BurnHeld) {
        
        let body: Cell | null = null;
        if (message === null) {
            body = new Cell();
        }
        if (message && typeof message === 'object' && message instanceof Slice) {
            body = message.asCell();
        }
        if (message && typeof message === 'object' && !(message instanceof Slice) && message.$$type === 'SetBurnToken') {
            body = beginCell().store(storeSetBurnToken(message)).endCell();
        }
        if (message && typeof message === 'object' && !(message instanceof Slice) && message.$$type === 'TakeWalletAddress') {
            body = beginCell().store(storeTakeWalletAddress(message)).endCell();
        }
        if (message && typeof message === 'object' && !(message instanceof Slice) && message.$$type === 'Buyback') {
            body = beginCell().store(storeBuyback(message)).endCell();
        }
        if (message && typeof message === 'object' && !(message instanceof Slice) && message.$$type === 'BurnHeld') {
            body = beginCell().store(storeBurnHeld(message)).endCell();
        }
        if (body === null) { throw new Error('Invalid message type'); }
        
        await provider.internal(via, { ...args, body: body });
        
    }
    
    async getGetBurnerInfo(provider: ContractProvider) {
        const builder = new TupleBuilder();
        const source = (await provider.get('get_burner_info', builder.build())).stack;
        const result = loadGetterTupleBurnerInfo(source);
        return result;
    }
    
}