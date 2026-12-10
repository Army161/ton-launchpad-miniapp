// @ts-nocheck
// GENERATED from contracts/build by contracts/scripts/sync-wrappers.mjs. Do not edit.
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

export type UpdateOracleRoot = {
    $$type: 'UpdateOracleRoot';
    queryId: bigint;
    epoch: bigint;
    qreconHeight: bigint;
    attestationRoot: bigint;
    canaryAlertBitmap: bigint;
    issuedAt: bigint;
    signatures: Dictionary<number, Cell>;
}

export function storeUpdateOracleRoot(src: UpdateOracleRoot) {
    return (builder: Builder) => {
        const b_0 = builder;
        b_0.storeUint(1364131841, 32);
        b_0.storeUint(src.queryId, 64);
        b_0.storeUint(src.epoch, 64);
        b_0.storeUint(src.qreconHeight, 64);
        b_0.storeUint(src.attestationRoot, 256);
        b_0.storeUint(src.canaryAlertBitmap, 64);
        b_0.storeUint(src.issuedAt, 64);
        b_0.storeDict(src.signatures, Dictionary.Keys.Uint(8), Dictionary.Values.Cell());
    };
}

export function loadUpdateOracleRoot(slice: Slice) {
    const sc_0 = slice;
    if (sc_0.loadUint(32) !== 1364131841) { throw Error('Invalid prefix'); }
    const _queryId = sc_0.loadUintBig(64);
    const _epoch = sc_0.loadUintBig(64);
    const _qreconHeight = sc_0.loadUintBig(64);
    const _attestationRoot = sc_0.loadUintBig(256);
    const _canaryAlertBitmap = sc_0.loadUintBig(64);
    const _issuedAt = sc_0.loadUintBig(64);
    const _signatures = Dictionary.load(Dictionary.Keys.Uint(8), Dictionary.Values.Cell(), sc_0);
    return { $$type: 'UpdateOracleRoot' as const, queryId: _queryId, epoch: _epoch, qreconHeight: _qreconHeight, attestationRoot: _attestationRoot, canaryAlertBitmap: _canaryAlertBitmap, issuedAt: _issuedAt, signatures: _signatures };
}

export function loadTupleUpdateOracleRoot(source: TupleReader) {
    const _queryId = source.readBigNumber();
    const _epoch = source.readBigNumber();
    const _qreconHeight = source.readBigNumber();
    const _attestationRoot = source.readBigNumber();
    const _canaryAlertBitmap = source.readBigNumber();
    const _issuedAt = source.readBigNumber();
    const _signatures = Dictionary.loadDirect(Dictionary.Keys.Uint(8), Dictionary.Values.Cell(), source.readCellOpt());
    return { $$type: 'UpdateOracleRoot' as const, queryId: _queryId, epoch: _epoch, qreconHeight: _qreconHeight, attestationRoot: _attestationRoot, canaryAlertBitmap: _canaryAlertBitmap, issuedAt: _issuedAt, signatures: _signatures };
}

export function loadGetterTupleUpdateOracleRoot(source: TupleReader) {
    const _queryId = source.readBigNumber();
    const _epoch = source.readBigNumber();
    const _qreconHeight = source.readBigNumber();
    const _attestationRoot = source.readBigNumber();
    const _canaryAlertBitmap = source.readBigNumber();
    const _issuedAt = source.readBigNumber();
    const _signatures = Dictionary.loadDirect(Dictionary.Keys.Uint(8), Dictionary.Values.Cell(), source.readCellOpt());
    return { $$type: 'UpdateOracleRoot' as const, queryId: _queryId, epoch: _epoch, qreconHeight: _qreconHeight, attestationRoot: _attestationRoot, canaryAlertBitmap: _canaryAlertBitmap, issuedAt: _issuedAt, signatures: _signatures };
}

export function storeTupleUpdateOracleRoot(source: UpdateOracleRoot) {
    const builder = new TupleBuilder();
    builder.writeNumber(source.queryId);
    builder.writeNumber(source.epoch);
    builder.writeNumber(source.qreconHeight);
    builder.writeNumber(source.attestationRoot);
    builder.writeNumber(source.canaryAlertBitmap);
    builder.writeNumber(source.issuedAt);
    builder.writeCell(source.signatures.size > 0 ? beginCell().storeDictDirect(source.signatures, Dictionary.Keys.Uint(8), Dictionary.Values.Cell()).endCell() : null);
    return builder.build();
}

export function dictValueParserUpdateOracleRoot(): DictionaryValue<UpdateOracleRoot> {
    return {
        serialize: (src, builder) => {
            builder.storeRef(beginCell().store(storeUpdateOracleRoot(src)).endCell());
        },
        parse: (src) => {
            return loadUpdateOracleRoot(src.loadRef().beginParse());
        }
    }
}

export type PauseOracle = {
    $$type: 'PauseOracle';
    queryId: bigint;
}

export function storePauseOracle(src: PauseOracle) {
    return (builder: Builder) => {
        const b_0 = builder;
        b_0.storeUint(1364131842, 32);
        b_0.storeUint(src.queryId, 64);
    };
}

export function loadPauseOracle(slice: Slice) {
    const sc_0 = slice;
    if (sc_0.loadUint(32) !== 1364131842) { throw Error('Invalid prefix'); }
    const _queryId = sc_0.loadUintBig(64);
    return { $$type: 'PauseOracle' as const, queryId: _queryId };
}

export function loadTuplePauseOracle(source: TupleReader) {
    const _queryId = source.readBigNumber();
    return { $$type: 'PauseOracle' as const, queryId: _queryId };
}

export function loadGetterTuplePauseOracle(source: TupleReader) {
    const _queryId = source.readBigNumber();
    return { $$type: 'PauseOracle' as const, queryId: _queryId };
}

export function storeTuplePauseOracle(source: PauseOracle) {
    const builder = new TupleBuilder();
    builder.writeNumber(source.queryId);
    return builder.build();
}

export function dictValueParserPauseOracle(): DictionaryValue<PauseOracle> {
    return {
        serialize: (src, builder) => {
            builder.storeRef(beginCell().store(storePauseOracle(src)).endCell());
        },
        parse: (src) => {
            return loadPauseOracle(src.loadRef().beginParse());
        }
    }
}

export type UnpauseOracle = {
    $$type: 'UnpauseOracle';
    queryId: bigint;
}

export function storeUnpauseOracle(src: UnpauseOracle) {
    return (builder: Builder) => {
        const b_0 = builder;
        b_0.storeUint(1364131843, 32);
        b_0.storeUint(src.queryId, 64);
    };
}

export function loadUnpauseOracle(slice: Slice) {
    const sc_0 = slice;
    if (sc_0.loadUint(32) !== 1364131843) { throw Error('Invalid prefix'); }
    const _queryId = sc_0.loadUintBig(64);
    return { $$type: 'UnpauseOracle' as const, queryId: _queryId };
}

export function loadTupleUnpauseOracle(source: TupleReader) {
    const _queryId = source.readBigNumber();
    return { $$type: 'UnpauseOracle' as const, queryId: _queryId };
}

export function loadGetterTupleUnpauseOracle(source: TupleReader) {
    const _queryId = source.readBigNumber();
    return { $$type: 'UnpauseOracle' as const, queryId: _queryId };
}

export function storeTupleUnpauseOracle(source: UnpauseOracle) {
    const builder = new TupleBuilder();
    builder.writeNumber(source.queryId);
    return builder.build();
}

export function dictValueParserUnpauseOracle(): DictionaryValue<UnpauseOracle> {
    return {
        serialize: (src, builder) => {
            builder.storeRef(beginCell().store(storeUnpauseOracle(src)).endCell());
        },
        parse: (src) => {
            return loadUnpauseOracle(src.loadRef().beginParse());
        }
    }
}

export type OracleRootUpdatedEvent = {
    $$type: 'OracleRootUpdatedEvent';
    queryId: bigint;
    epoch: bigint;
    qreconHeight: bigint;
    attestationRoot: bigint;
    canaryAlertBitmap: bigint;
    issuedAt: bigint;
    validSignatures: bigint;
}

export function storeOracleRootUpdatedEvent(src: OracleRootUpdatedEvent) {
    return (builder: Builder) => {
        const b_0 = builder;
        b_0.storeUint(1364132097, 32);
        b_0.storeUint(src.queryId, 64);
        b_0.storeUint(src.epoch, 64);
        b_0.storeUint(src.qreconHeight, 64);
        b_0.storeUint(src.attestationRoot, 256);
        b_0.storeUint(src.canaryAlertBitmap, 64);
        b_0.storeUint(src.issuedAt, 64);
        b_0.storeUint(src.validSignatures, 8);
    };
}

export function loadOracleRootUpdatedEvent(slice: Slice) {
    const sc_0 = slice;
    if (sc_0.loadUint(32) !== 1364132097) { throw Error('Invalid prefix'); }
    const _queryId = sc_0.loadUintBig(64);
    const _epoch = sc_0.loadUintBig(64);
    const _qreconHeight = sc_0.loadUintBig(64);
    const _attestationRoot = sc_0.loadUintBig(256);
    const _canaryAlertBitmap = sc_0.loadUintBig(64);
    const _issuedAt = sc_0.loadUintBig(64);
    const _validSignatures = sc_0.loadUintBig(8);
    return { $$type: 'OracleRootUpdatedEvent' as const, queryId: _queryId, epoch: _epoch, qreconHeight: _qreconHeight, attestationRoot: _attestationRoot, canaryAlertBitmap: _canaryAlertBitmap, issuedAt: _issuedAt, validSignatures: _validSignatures };
}

export function loadTupleOracleRootUpdatedEvent(source: TupleReader) {
    const _queryId = source.readBigNumber();
    const _epoch = source.readBigNumber();
    const _qreconHeight = source.readBigNumber();
    const _attestationRoot = source.readBigNumber();
    const _canaryAlertBitmap = source.readBigNumber();
    const _issuedAt = source.readBigNumber();
    const _validSignatures = source.readBigNumber();
    return { $$type: 'OracleRootUpdatedEvent' as const, queryId: _queryId, epoch: _epoch, qreconHeight: _qreconHeight, attestationRoot: _attestationRoot, canaryAlertBitmap: _canaryAlertBitmap, issuedAt: _issuedAt, validSignatures: _validSignatures };
}

export function loadGetterTupleOracleRootUpdatedEvent(source: TupleReader) {
    const _queryId = source.readBigNumber();
    const _epoch = source.readBigNumber();
    const _qreconHeight = source.readBigNumber();
    const _attestationRoot = source.readBigNumber();
    const _canaryAlertBitmap = source.readBigNumber();
    const _issuedAt = source.readBigNumber();
    const _validSignatures = source.readBigNumber();
    return { $$type: 'OracleRootUpdatedEvent' as const, queryId: _queryId, epoch: _epoch, qreconHeight: _qreconHeight, attestationRoot: _attestationRoot, canaryAlertBitmap: _canaryAlertBitmap, issuedAt: _issuedAt, validSignatures: _validSignatures };
}

export function storeTupleOracleRootUpdatedEvent(source: OracleRootUpdatedEvent) {
    const builder = new TupleBuilder();
    builder.writeNumber(source.queryId);
    builder.writeNumber(source.epoch);
    builder.writeNumber(source.qreconHeight);
    builder.writeNumber(source.attestationRoot);
    builder.writeNumber(source.canaryAlertBitmap);
    builder.writeNumber(source.issuedAt);
    builder.writeNumber(source.validSignatures);
    return builder.build();
}

export function dictValueParserOracleRootUpdatedEvent(): DictionaryValue<OracleRootUpdatedEvent> {
    return {
        serialize: (src, builder) => {
            builder.storeRef(beginCell().store(storeOracleRootUpdatedEvent(src)).endCell());
        },
        parse: (src) => {
            return loadOracleRootUpdatedEvent(src.loadRef().beginParse());
        }
    }
}

export type OraclePausedEvent = {
    $$type: 'OraclePausedEvent';
    queryId: bigint;
    pausedAt: bigint;
}

export function storeOraclePausedEvent(src: OraclePausedEvent) {
    return (builder: Builder) => {
        const b_0 = builder;
        b_0.storeUint(1364132098, 32);
        b_0.storeUint(src.queryId, 64);
        b_0.storeUint(src.pausedAt, 64);
    };
}

export function loadOraclePausedEvent(slice: Slice) {
    const sc_0 = slice;
    if (sc_0.loadUint(32) !== 1364132098) { throw Error('Invalid prefix'); }
    const _queryId = sc_0.loadUintBig(64);
    const _pausedAt = sc_0.loadUintBig(64);
    return { $$type: 'OraclePausedEvent' as const, queryId: _queryId, pausedAt: _pausedAt };
}

export function loadTupleOraclePausedEvent(source: TupleReader) {
    const _queryId = source.readBigNumber();
    const _pausedAt = source.readBigNumber();
    return { $$type: 'OraclePausedEvent' as const, queryId: _queryId, pausedAt: _pausedAt };
}

export function loadGetterTupleOraclePausedEvent(source: TupleReader) {
    const _queryId = source.readBigNumber();
    const _pausedAt = source.readBigNumber();
    return { $$type: 'OraclePausedEvent' as const, queryId: _queryId, pausedAt: _pausedAt };
}

export function storeTupleOraclePausedEvent(source: OraclePausedEvent) {
    const builder = new TupleBuilder();
    builder.writeNumber(source.queryId);
    builder.writeNumber(source.pausedAt);
    return builder.build();
}

export function dictValueParserOraclePausedEvent(): DictionaryValue<OraclePausedEvent> {
    return {
        serialize: (src, builder) => {
            builder.storeRef(beginCell().store(storeOraclePausedEvent(src)).endCell());
        },
        parse: (src) => {
            return loadOraclePausedEvent(src.loadRef().beginParse());
        }
    }
}

export type OracleUnpausedEvent = {
    $$type: 'OracleUnpausedEvent';
    queryId: bigint;
    unpausedAt: bigint;
}

export function storeOracleUnpausedEvent(src: OracleUnpausedEvent) {
    return (builder: Builder) => {
        const b_0 = builder;
        b_0.storeUint(1364132099, 32);
        b_0.storeUint(src.queryId, 64);
        b_0.storeUint(src.unpausedAt, 64);
    };
}

export function loadOracleUnpausedEvent(slice: Slice) {
    const sc_0 = slice;
    if (sc_0.loadUint(32) !== 1364132099) { throw Error('Invalid prefix'); }
    const _queryId = sc_0.loadUintBig(64);
    const _unpausedAt = sc_0.loadUintBig(64);
    return { $$type: 'OracleUnpausedEvent' as const, queryId: _queryId, unpausedAt: _unpausedAt };
}

export function loadTupleOracleUnpausedEvent(source: TupleReader) {
    const _queryId = source.readBigNumber();
    const _unpausedAt = source.readBigNumber();
    return { $$type: 'OracleUnpausedEvent' as const, queryId: _queryId, unpausedAt: _unpausedAt };
}

export function loadGetterTupleOracleUnpausedEvent(source: TupleReader) {
    const _queryId = source.readBigNumber();
    const _unpausedAt = source.readBigNumber();
    return { $$type: 'OracleUnpausedEvent' as const, queryId: _queryId, unpausedAt: _unpausedAt };
}

export function storeTupleOracleUnpausedEvent(source: OracleUnpausedEvent) {
    const builder = new TupleBuilder();
    builder.writeNumber(source.queryId);
    builder.writeNumber(source.unpausedAt);
    return builder.build();
}

export function dictValueParserOracleUnpausedEvent(): DictionaryValue<OracleUnpausedEvent> {
    return {
        serialize: (src, builder) => {
            builder.storeRef(beginCell().store(storeOracleUnpausedEvent(src)).endCell());
        },
        parse: (src) => {
            return loadOracleUnpausedEvent(src.loadRef().beginParse());
        }
    }
}

export type OracleInfo = {
    $$type: 'OracleInfo';
    networkId: bigint;
    guardian: Address;
    threshold: bigint;
    signerCount: bigint;
    maxAge: bigint;
    paused: boolean;
    hasRoot: boolean;
    epoch: bigint;
    qreconHeight: bigint;
    attestationRoot: bigint;
    canaryAlertBitmap: bigint;
    issuedAt: bigint;
    updatedAt: bigint;
}

export function storeOracleInfo(src: OracleInfo) {
    return (builder: Builder) => {
        const b_0 = builder;
        b_0.storeInt(src.networkId, 32);
        b_0.storeAddress(src.guardian);
        b_0.storeUint(src.threshold, 8);
        b_0.storeUint(src.signerCount, 8);
        b_0.storeUint(src.maxAge, 32);
        b_0.storeBit(src.paused);
        b_0.storeBit(src.hasRoot);
        b_0.storeUint(src.epoch, 64);
        b_0.storeUint(src.qreconHeight, 64);
        b_0.storeUint(src.attestationRoot, 256);
        b_0.storeUint(src.canaryAlertBitmap, 64);
        b_0.storeUint(src.issuedAt, 64);
        b_0.storeUint(src.updatedAt, 64);
    };
}

export function loadOracleInfo(slice: Slice) {
    const sc_0 = slice;
    const _networkId = sc_0.loadIntBig(32);
    const _guardian = sc_0.loadAddress();
    const _threshold = sc_0.loadUintBig(8);
    const _signerCount = sc_0.loadUintBig(8);
    const _maxAge = sc_0.loadUintBig(32);
    const _paused = sc_0.loadBit();
    const _hasRoot = sc_0.loadBit();
    const _epoch = sc_0.loadUintBig(64);
    const _qreconHeight = sc_0.loadUintBig(64);
    const _attestationRoot = sc_0.loadUintBig(256);
    const _canaryAlertBitmap = sc_0.loadUintBig(64);
    const _issuedAt = sc_0.loadUintBig(64);
    const _updatedAt = sc_0.loadUintBig(64);
    return { $$type: 'OracleInfo' as const, networkId: _networkId, guardian: _guardian, threshold: _threshold, signerCount: _signerCount, maxAge: _maxAge, paused: _paused, hasRoot: _hasRoot, epoch: _epoch, qreconHeight: _qreconHeight, attestationRoot: _attestationRoot, canaryAlertBitmap: _canaryAlertBitmap, issuedAt: _issuedAt, updatedAt: _updatedAt };
}

export function loadTupleOracleInfo(source: TupleReader) {
    const _networkId = source.readBigNumber();
    const _guardian = source.readAddress();
    const _threshold = source.readBigNumber();
    const _signerCount = source.readBigNumber();
    const _maxAge = source.readBigNumber();
    const _paused = source.readBoolean();
    const _hasRoot = source.readBoolean();
    const _epoch = source.readBigNumber();
    const _qreconHeight = source.readBigNumber();
    const _attestationRoot = source.readBigNumber();
    const _canaryAlertBitmap = source.readBigNumber();
    const _issuedAt = source.readBigNumber();
    const _updatedAt = source.readBigNumber();
    return { $$type: 'OracleInfo' as const, networkId: _networkId, guardian: _guardian, threshold: _threshold, signerCount: _signerCount, maxAge: _maxAge, paused: _paused, hasRoot: _hasRoot, epoch: _epoch, qreconHeight: _qreconHeight, attestationRoot: _attestationRoot, canaryAlertBitmap: _canaryAlertBitmap, issuedAt: _issuedAt, updatedAt: _updatedAt };
}

export function loadGetterTupleOracleInfo(source: TupleReader) {
    const _networkId = source.readBigNumber();
    const _guardian = source.readAddress();
    const _threshold = source.readBigNumber();
    const _signerCount = source.readBigNumber();
    const _maxAge = source.readBigNumber();
    const _paused = source.readBoolean();
    const _hasRoot = source.readBoolean();
    const _epoch = source.readBigNumber();
    const _qreconHeight = source.readBigNumber();
    const _attestationRoot = source.readBigNumber();
    const _canaryAlertBitmap = source.readBigNumber();
    const _issuedAt = source.readBigNumber();
    const _updatedAt = source.readBigNumber();
    return { $$type: 'OracleInfo' as const, networkId: _networkId, guardian: _guardian, threshold: _threshold, signerCount: _signerCount, maxAge: _maxAge, paused: _paused, hasRoot: _hasRoot, epoch: _epoch, qreconHeight: _qreconHeight, attestationRoot: _attestationRoot, canaryAlertBitmap: _canaryAlertBitmap, issuedAt: _issuedAt, updatedAt: _updatedAt };
}

export function storeTupleOracleInfo(source: OracleInfo) {
    const builder = new TupleBuilder();
    builder.writeNumber(source.networkId);
    builder.writeAddress(source.guardian);
    builder.writeNumber(source.threshold);
    builder.writeNumber(source.signerCount);
    builder.writeNumber(source.maxAge);
    builder.writeBoolean(source.paused);
    builder.writeBoolean(source.hasRoot);
    builder.writeNumber(source.epoch);
    builder.writeNumber(source.qreconHeight);
    builder.writeNumber(source.attestationRoot);
    builder.writeNumber(source.canaryAlertBitmap);
    builder.writeNumber(source.issuedAt);
    builder.writeNumber(source.updatedAt);
    return builder.build();
}

export function dictValueParserOracleInfo(): DictionaryValue<OracleInfo> {
    return {
        serialize: (src, builder) => {
            builder.storeRef(beginCell().store(storeOracleInfo(src)).endCell());
        },
        parse: (src) => {
            return loadOracleInfo(src.loadRef().beginParse());
        }
    }
}

export type ParsedCellRaw = {
    $$type: 'ParsedCellRaw';
    slice: Slice;
    isExotic: boolean;
}

export function storeParsedCellRaw(src: ParsedCellRaw) {
    return (builder: Builder) => {
        const b_0 = builder;
        b_0.storeRef(src.slice.asCell());
        b_0.storeBit(src.isExotic);
    };
}

export function loadParsedCellRaw(slice: Slice) {
    const sc_0 = slice;
    const _slice = sc_0.loadRef().asSlice();
    const _isExotic = sc_0.loadBit();
    return { $$type: 'ParsedCellRaw' as const, slice: _slice, isExotic: _isExotic };
}

export function loadTupleParsedCellRaw(source: TupleReader) {
    const _slice = source.readCell().asSlice();
    const _isExotic = source.readBoolean();
    return { $$type: 'ParsedCellRaw' as const, slice: _slice, isExotic: _isExotic };
}

export function loadGetterTupleParsedCellRaw(source: TupleReader) {
    const _slice = source.readCell().asSlice();
    const _isExotic = source.readBoolean();
    return { $$type: 'ParsedCellRaw' as const, slice: _slice, isExotic: _isExotic };
}

export function storeTupleParsedCellRaw(source: ParsedCellRaw) {
    const builder = new TupleBuilder();
    builder.writeSlice(source.slice.asCell());
    builder.writeBoolean(source.isExotic);
    return builder.build();
}

export function dictValueParserParsedCellRaw(): DictionaryValue<ParsedCellRaw> {
    return {
        serialize: (src, builder) => {
            builder.storeRef(beginCell().store(storeParsedCellRaw(src)).endCell());
        },
        parse: (src) => {
            return loadParsedCellRaw(src.loadRef().beginParse());
        }
    }
}

export type ExposureOracle$Data = {
    $$type: 'ExposureOracle$Data';
    networkId: bigint;
    guardian: Address;
    threshold: bigint;
    signerCount: bigint;
    maxAge: bigint;
    signers: Dictionary<number, bigint>;
    paused: boolean;
    hasRoot: boolean;
    epoch: bigint;
    qreconHeight: bigint;
    attestationRoot: bigint;
    canaryAlertBitmap: bigint;
    issuedAt: bigint;
    updatedAt: bigint;
}

export function storeExposureOracle$Data(src: ExposureOracle$Data) {
    return (builder: Builder) => {
        const b_0 = builder;
        b_0.storeInt(src.networkId, 32);
        b_0.storeAddress(src.guardian);
        b_0.storeUint(src.threshold, 8);
        b_0.storeUint(src.signerCount, 8);
        b_0.storeUint(src.maxAge, 32);
        b_0.storeDict(src.signers, Dictionary.Keys.Uint(8), Dictionary.Values.BigUint(256));
        b_0.storeBit(src.paused);
        b_0.storeBit(src.hasRoot);
        b_0.storeUint(src.epoch, 64);
        b_0.storeUint(src.qreconHeight, 64);
        b_0.storeUint(src.attestationRoot, 256);
        b_0.storeUint(src.canaryAlertBitmap, 64);
        b_0.storeUint(src.issuedAt, 64);
        b_0.storeUint(src.updatedAt, 64);
    };
}

export function loadExposureOracle$Data(slice: Slice) {
    const sc_0 = slice;
    const _networkId = sc_0.loadIntBig(32);
    const _guardian = sc_0.loadAddress();
    const _threshold = sc_0.loadUintBig(8);
    const _signerCount = sc_0.loadUintBig(8);
    const _maxAge = sc_0.loadUintBig(32);
    const _signers = Dictionary.load(Dictionary.Keys.Uint(8), Dictionary.Values.BigUint(256), sc_0);
    const _paused = sc_0.loadBit();
    const _hasRoot = sc_0.loadBit();
    const _epoch = sc_0.loadUintBig(64);
    const _qreconHeight = sc_0.loadUintBig(64);
    const _attestationRoot = sc_0.loadUintBig(256);
    const _canaryAlertBitmap = sc_0.loadUintBig(64);
    const _issuedAt = sc_0.loadUintBig(64);
    const _updatedAt = sc_0.loadUintBig(64);
    return { $$type: 'ExposureOracle$Data' as const, networkId: _networkId, guardian: _guardian, threshold: _threshold, signerCount: _signerCount, maxAge: _maxAge, signers: _signers, paused: _paused, hasRoot: _hasRoot, epoch: _epoch, qreconHeight: _qreconHeight, attestationRoot: _attestationRoot, canaryAlertBitmap: _canaryAlertBitmap, issuedAt: _issuedAt, updatedAt: _updatedAt };
}

export function loadTupleExposureOracle$Data(source: TupleReader) {
    const _networkId = source.readBigNumber();
    const _guardian = source.readAddress();
    const _threshold = source.readBigNumber();
    const _signerCount = source.readBigNumber();
    const _maxAge = source.readBigNumber();
    const _signers = Dictionary.loadDirect(Dictionary.Keys.Uint(8), Dictionary.Values.BigUint(256), source.readCellOpt());
    const _paused = source.readBoolean();
    const _hasRoot = source.readBoolean();
    const _epoch = source.readBigNumber();
    const _qreconHeight = source.readBigNumber();
    const _attestationRoot = source.readBigNumber();
    const _canaryAlertBitmap = source.readBigNumber();
    const _issuedAt = source.readBigNumber();
    const _updatedAt = source.readBigNumber();
    return { $$type: 'ExposureOracle$Data' as const, networkId: _networkId, guardian: _guardian, threshold: _threshold, signerCount: _signerCount, maxAge: _maxAge, signers: _signers, paused: _paused, hasRoot: _hasRoot, epoch: _epoch, qreconHeight: _qreconHeight, attestationRoot: _attestationRoot, canaryAlertBitmap: _canaryAlertBitmap, issuedAt: _issuedAt, updatedAt: _updatedAt };
}

export function loadGetterTupleExposureOracle$Data(source: TupleReader) {
    const _networkId = source.readBigNumber();
    const _guardian = source.readAddress();
    const _threshold = source.readBigNumber();
    const _signerCount = source.readBigNumber();
    const _maxAge = source.readBigNumber();
    const _signers = Dictionary.loadDirect(Dictionary.Keys.Uint(8), Dictionary.Values.BigUint(256), source.readCellOpt());
    const _paused = source.readBoolean();
    const _hasRoot = source.readBoolean();
    const _epoch = source.readBigNumber();
    const _qreconHeight = source.readBigNumber();
    const _attestationRoot = source.readBigNumber();
    const _canaryAlertBitmap = source.readBigNumber();
    const _issuedAt = source.readBigNumber();
    const _updatedAt = source.readBigNumber();
    return { $$type: 'ExposureOracle$Data' as const, networkId: _networkId, guardian: _guardian, threshold: _threshold, signerCount: _signerCount, maxAge: _maxAge, signers: _signers, paused: _paused, hasRoot: _hasRoot, epoch: _epoch, qreconHeight: _qreconHeight, attestationRoot: _attestationRoot, canaryAlertBitmap: _canaryAlertBitmap, issuedAt: _issuedAt, updatedAt: _updatedAt };
}

export function storeTupleExposureOracle$Data(source: ExposureOracle$Data) {
    const builder = new TupleBuilder();
    builder.writeNumber(source.networkId);
    builder.writeAddress(source.guardian);
    builder.writeNumber(source.threshold);
    builder.writeNumber(source.signerCount);
    builder.writeNumber(source.maxAge);
    builder.writeCell(source.signers.size > 0 ? beginCell().storeDictDirect(source.signers, Dictionary.Keys.Uint(8), Dictionary.Values.BigUint(256)).endCell() : null);
    builder.writeBoolean(source.paused);
    builder.writeBoolean(source.hasRoot);
    builder.writeNumber(source.epoch);
    builder.writeNumber(source.qreconHeight);
    builder.writeNumber(source.attestationRoot);
    builder.writeNumber(source.canaryAlertBitmap);
    builder.writeNumber(source.issuedAt);
    builder.writeNumber(source.updatedAt);
    return builder.build();
}

export function dictValueParserExposureOracle$Data(): DictionaryValue<ExposureOracle$Data> {
    return {
        serialize: (src, builder) => {
            builder.storeRef(beginCell().store(storeExposureOracle$Data(src)).endCell());
        },
        parse: (src) => {
            return loadExposureOracle$Data(src.loadRef().beginParse());
        }
    }
}

 type ExposureOracle_init_args = {
    $$type: 'ExposureOracle_init_args';
    networkId: bigint;
    guardian: Address;
    threshold: bigint;
    signerCount: bigint;
    maxAge: bigint;
    initialSigners: Dictionary<number, bigint>;
}

function initExposureOracle_init_args(src: ExposureOracle_init_args) {
    return (builder: Builder) => {
        const b_0 = builder;
        b_0.storeInt(src.networkId, 257);
        b_0.storeAddress(src.guardian);
        b_0.storeInt(src.threshold, 257);
        const b_1 = new Builder();
        b_1.storeInt(src.signerCount, 257);
        b_1.storeInt(src.maxAge, 257);
        b_1.storeDict(src.initialSigners, Dictionary.Keys.Uint(8), Dictionary.Values.BigUint(256));
        b_0.storeRef(b_1.endCell());
    };
}

async function ExposureOracle_init(networkId: bigint, guardian: Address, threshold: bigint, signerCount: bigint, maxAge: bigint, initialSigners: Dictionary<number, bigint>) {
    const __code = Cell.fromHex('b5ee9c7241022b01000a84000228ff008e88f4a413f4bcf2c80bed5320e303ed43d901190202710211020120030502b3b9f58ed44d0d200018e20d21ffa40d307d307d31ff404d200d200d33fd33fd3ffd33fd33fd33f55d06c1e8ea6810101d700fa40810101d700d401d0810101d700810101d700f4043010361035103406d15504e2550ddb3c6ce181a04004420c100917f93530bbee292306de0782a0283074133f40e6fa19401d70130925b6de2020148060f020398c8070902c9aabb513434800063883487fe9034c1f4c1f4c7fd013480348034cff4cff4fff4cff4cff4cfd5741b07a3a9a0404075c03e9020404075c035007420404075c020404075c03d010c040d840d440d01b45541388344444343044403042fc42b954e76cf1b38601a080104db3c0c02d1ab7b513434800063883487fe9034c1f4c1f4c7fd013480348034cff4cff4fff4cff4cff4cfd5741b07a3a9a0404075c03e9020404075c035007420404075c020404075c03d010c040d840d440d01b4554138834444834304444302c44402c42bd5525540f6cf1b38601a0a03a0eda2edfb2bb3917f912ce2917f96f823537fa0bce2935f0570e024c100917f942484ffbce2917f9321c100e2917f9421843fbce2935f0570e05ddb3c935f0570e15530db3c7093226eb38ae8303124ba0b0c0d00ba21c100917f9321c264e2925b70e020c055925b7fe020c0419330c114e020c0429b3020c21392c128923070e2e020c0439b3020c22792c13c923070e2e020c0449b3020c23b92c150923070e2e0c0469a20c24f92c165923070e2e03070004ec87001cb078be717265636f6e3a76323a6c6561668cf1614cbff12cb07cb07cb3fc9d071f9040002b220c21f955f0370db31e002206ef2d080d739955f0370db31e020d749810101bd917f9520d74ac201e2955f0370db31e0d200d3ff5313ba955f0570db31e0028e8312db3c8e8358db3ce221d74ac0019301d43092316de202a40e0e0020c87101cb0712cbffcbffc9d071f9040002afb23c3b513434800063883487fe9034c1f4c1f4c7fd013480348034cff4cff4fff4cff4cff4cfd5741b07a3a9a0404075c03e9020404075c035007420404075c020404075c03d010c040d840d440d01b4554138b6cf1b38601a100010269322c3009170e20201201217020148131502afb1afbb513434800063883487fe9034c1f4c1f4c7fd013480348034cff4cff4fff4cff4cff4cfd5741b07a3a9a0404075c03e9020404075c035007420404075c020404075c03d010c040d840d440d01b4554138b6cf1b38601a140022269227b39170e296f823532aa0bb9170e202d3b2d0fb513434800063883487fe9034c1f4c1f4c7fd013480348034cff4cff4fff4cff4cff4cfd5741b07a3a9a0404075c03e9020404075c035007420404075c020404075c03d010c040d840d440d01b4554138834444834304444302c44402c42bd5525540f6cf1b38601a160112f8285613065531db3c1f02c9b8b99ed44d0d200018e20d21ffa40d307d307d31ff404d200d200d33fd33fd3ffd33fd33fd33f55d06c1e8ea6810101d700fa40810101d700d401d0810101d700810101d700f4043010361035103406d15504e2db3c3d3d3d3d3d3d3d3d3d3d3d3d3e6c1c81a18001a547dcb547dca547cba547cba2c02f83001d072d721d200d200fa4021103450666f04f86102f862ed44d0d200018e20d21ffa40d307d307d31ff404d200d200d33fd33fd3ffd33fd33fd33f55d06c1e8ea6810101d700fa40810101d700d401d0810101d700810101d700f4043010361035103406d15504e20f925f0fe0702ed74920c21f95310ed31f0fde1a1c01c0814d4f26c3009426851ebe9170e29426841ebb9170e2f2f424fa44810b5f32c300f2f481360624c201f2f48133905334bef2f48119a223c10bf2f48200ae2922c23b962282015180bb9170e2f2f46d70935304b98ae8303170707054700053001b00de22782283074133f40e6fa19401d70130925b6de2814904216eb3f2f4206ef2d0808200e58a21c300f2f470935302b98e228200869f24782383074133f40e6fa19401d70130925b6de2206ef2d08023bdf2f4a4e830127852328307216e955b59f45b3098c801cf014133f443e201a403bc218210514f0001bae302218210514f0002bae302218210514f0003bae3023fc0000ec1211eb08e3010bd551ac87f01ca0055d050deca1f1bce19cb0717cb0715cb1f13f400ca00ca00cb3fcb3fcbffcb3fcb3fcb3fc9ed54e05f0ef2c0821d252804fe10245f043c0ad33fd33fd33fd3ffd33fd33ff40430f8416f243032820096e42cb3f2f4815d8f22820afaf080bef2f4812e8626c300f2f48200f0b324c200f2f4f82382008fec2181012ca05260bbf2f482009b57535fa022bef2f40b9e39571157118200ed0425c200f2f4e30df828546f6154765426db3c702093530eb98a1e1f20210046278171d00bbc1af2f4258121a41113be01111201f2f4218155201113be01111201f2f4006e05fa44c88d051c5c9958dbdb8e9d8c8e9bdc9858db194e9d1bdba0cf1618ca1fca0716cbff13cb3fcb3fcbff12cb3fcb3fc9d071f9040000be5613782259f40f6fa192306ddf206eb38e49206ef2d080d739820089f201b39621d7498308ba9170e29521d74ac0009170e2f2f42d782383074133f40e6fa19401d70130925b6de2206ef2d0808200bd11544530f910f2f401a4019130e2a403fee830315711816c7556112ebef2f47f5475435354106b105a10491038102711161bc855608210514f01015008cb1f16cb3f14cb3f12cb3fcbffcb3fcb3fcb07c9c88258c000000000000000000000000101cb67ccc970fb00f8276f10500fa1820afaf080b60972fb02708100827088104810246d50436d03c8cf8580ca0089222324002e000000004f7261636c6520726f6f74207570646174656400011000cecf16ce01fa028069cf40025c6e016eb0935bcf819d58cf8680cf8480f400f400cf81e2f400c901fb0010bd10ac109b108a10791068055077060304c87f01ca0055d050deca1f1bce19cb0717cb0715cb1f13f400ca00ca00cb3fcb3fcbffcb3fcb3fcb3fc9ed5402fc5b0dd33f30f8416f243032530dc705f2e53d815d8f228209312d00bef2f48200de7b09b319f2f47ff82313c8598210514f01025003cb1fcb3fcb3fc9c88258c000000000000000000000000101cb67ccc970fb00f8276f1001a1820afaf080b60972fb02708100827088104a10246d50436d03c8cf8580ca00cf8440ce0126270022000000004f7261636c652070617573656400aafa028069cf40025c6e016eb0935bcf819d58cf8680cf8480f400f400cf81e2f400c901fb0010bd551ac87f01ca0055d050deca1f1bce19cb0717cb0715cb1f13f400ca00ca00cb3fcb3fcbffcb3fcb3fcb3fc9ed5402fe5b0dd33f30f8416f243032530dc705f2e53d815d8f228209312d00bef2f48200b6925009f2f470f82313c8598210514f01035003cb1fcb3fcb3fc9c88258c000000000000000000000000101cb67ccc970fb00f8276f1001a1820afaf080b60972fb02708100827088104a10246d50436d03c8cf8580ca00cf8440ce01fa02292a0026000000004f7261636c6520756e70617573656400a68069cf40025c6e016eb0935bcf819d58cf8680cf8480f400f400cf81e2f400c901fb0010bd551ac87f01ca0055d050deca1f1bce19cb0717cb0715cb1f13f400ca00ca00cb3fcb3fcbffcb3fcb3fcb3fc9ed542bbcd518');
    const builder = beginCell();
    builder.storeUint(0, 1);
    initExposureOracle_init_args({ $$type: 'ExposureOracle_init_args', networkId, guardian, threshold, signerCount, maxAge, initialSigners })(builder);
    const __data = builder.endCell();
    return { code: __code, data: __data };
}

export const ExposureOracle_errors = {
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
    1341: { message: "Only guardian" },
    2911: { message: "Invalid guardian" },
    6562: { message: "Too many signers" },
    8612: { message: "Height cannot regress" },
    11910: { message: "Invalid attestationRoot" },
    13200: { message: "Signer count below threshold" },
    13830: { message: "Threshold must be at least 2" },
    18692: { message: "Missing signer key" },
    19791: { message: "Invalid networkId" },
    21792: { message: "IssuedAt cannot regress" },
    23951: { message: "Insufficient gas" },
    27765: { message: "Insufficient valid signatures" },
    29136: { message: "Epoch must strictly advance" },
    34463: { message: "Duplicate signer key" },
    35314: { message: "Invalid signature format" },
    36844: { message: "IssuedAt too far in future" },
    38628: { message: "Oracle is paused" },
    39767: { message: "Oracle update expired" },
    44585: { message: "Invalid maxAge" },
    46738: { message: "Not paused" },
    48401: { message: "Invalid signature" },
    56955: { message: "Already paused" },
    58762: { message: "Zero signer key" },
    60676: { message: "Epoch must be positive" },
    61619: { message: "Invalid issuedAt" },
} as const

export const ExposureOracle_errors_backward = {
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
    "Only guardian": 1341,
    "Invalid guardian": 2911,
    "Too many signers": 6562,
    "Height cannot regress": 8612,
    "Invalid attestationRoot": 11910,
    "Signer count below threshold": 13200,
    "Threshold must be at least 2": 13830,
    "Missing signer key": 18692,
    "Invalid networkId": 19791,
    "IssuedAt cannot regress": 21792,
    "Insufficient gas": 23951,
    "Insufficient valid signatures": 27765,
    "Epoch must strictly advance": 29136,
    "Duplicate signer key": 34463,
    "Invalid signature format": 35314,
    "IssuedAt too far in future": 36844,
    "Oracle is paused": 38628,
    "Oracle update expired": 39767,
    "Invalid maxAge": 44585,
    "Not paused": 46738,
    "Invalid signature": 48401,
    "Already paused": 56955,
    "Zero signer key": 58762,
    "Epoch must be positive": 60676,
    "Invalid issuedAt": 61619,
} as const

const ExposureOracle_types: ABIType[] = [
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
    {"name":"UpdateOracleRoot","header":1364131841,"fields":[{"name":"queryId","type":{"kind":"simple","type":"uint","optional":false,"format":64}},{"name":"epoch","type":{"kind":"simple","type":"uint","optional":false,"format":64}},{"name":"qreconHeight","type":{"kind":"simple","type":"uint","optional":false,"format":64}},{"name":"attestationRoot","type":{"kind":"simple","type":"uint","optional":false,"format":256}},{"name":"canaryAlertBitmap","type":{"kind":"simple","type":"uint","optional":false,"format":64}},{"name":"issuedAt","type":{"kind":"simple","type":"uint","optional":false,"format":64}},{"name":"signatures","type":{"kind":"dict","key":"uint","keyFormat":8,"value":"cell","valueFormat":"ref"}}]},
    {"name":"PauseOracle","header":1364131842,"fields":[{"name":"queryId","type":{"kind":"simple","type":"uint","optional":false,"format":64}}]},
    {"name":"UnpauseOracle","header":1364131843,"fields":[{"name":"queryId","type":{"kind":"simple","type":"uint","optional":false,"format":64}}]},
    {"name":"OracleRootUpdatedEvent","header":1364132097,"fields":[{"name":"queryId","type":{"kind":"simple","type":"uint","optional":false,"format":64}},{"name":"epoch","type":{"kind":"simple","type":"uint","optional":false,"format":64}},{"name":"qreconHeight","type":{"kind":"simple","type":"uint","optional":false,"format":64}},{"name":"attestationRoot","type":{"kind":"simple","type":"uint","optional":false,"format":256}},{"name":"canaryAlertBitmap","type":{"kind":"simple","type":"uint","optional":false,"format":64}},{"name":"issuedAt","type":{"kind":"simple","type":"uint","optional":false,"format":64}},{"name":"validSignatures","type":{"kind":"simple","type":"uint","optional":false,"format":8}}]},
    {"name":"OraclePausedEvent","header":1364132098,"fields":[{"name":"queryId","type":{"kind":"simple","type":"uint","optional":false,"format":64}},{"name":"pausedAt","type":{"kind":"simple","type":"uint","optional":false,"format":64}}]},
    {"name":"OracleUnpausedEvent","header":1364132099,"fields":[{"name":"queryId","type":{"kind":"simple","type":"uint","optional":false,"format":64}},{"name":"unpausedAt","type":{"kind":"simple","type":"uint","optional":false,"format":64}}]},
    {"name":"OracleInfo","header":null,"fields":[{"name":"networkId","type":{"kind":"simple","type":"int","optional":false,"format":32}},{"name":"guardian","type":{"kind":"simple","type":"address","optional":false}},{"name":"threshold","type":{"kind":"simple","type":"uint","optional":false,"format":8}},{"name":"signerCount","type":{"kind":"simple","type":"uint","optional":false,"format":8}},{"name":"maxAge","type":{"kind":"simple","type":"uint","optional":false,"format":32}},{"name":"paused","type":{"kind":"simple","type":"bool","optional":false}},{"name":"hasRoot","type":{"kind":"simple","type":"bool","optional":false}},{"name":"epoch","type":{"kind":"simple","type":"uint","optional":false,"format":64}},{"name":"qreconHeight","type":{"kind":"simple","type":"uint","optional":false,"format":64}},{"name":"attestationRoot","type":{"kind":"simple","type":"uint","optional":false,"format":256}},{"name":"canaryAlertBitmap","type":{"kind":"simple","type":"uint","optional":false,"format":64}},{"name":"issuedAt","type":{"kind":"simple","type":"uint","optional":false,"format":64}},{"name":"updatedAt","type":{"kind":"simple","type":"uint","optional":false,"format":64}}]},
    {"name":"ParsedCellRaw","header":null,"fields":[{"name":"slice","type":{"kind":"simple","type":"slice","optional":false}},{"name":"isExotic","type":{"kind":"simple","type":"bool","optional":false}}]},
    {"name":"ExposureOracle$Data","header":null,"fields":[{"name":"networkId","type":{"kind":"simple","type":"int","optional":false,"format":32}},{"name":"guardian","type":{"kind":"simple","type":"address","optional":false}},{"name":"threshold","type":{"kind":"simple","type":"uint","optional":false,"format":8}},{"name":"signerCount","type":{"kind":"simple","type":"uint","optional":false,"format":8}},{"name":"maxAge","type":{"kind":"simple","type":"uint","optional":false,"format":32}},{"name":"signers","type":{"kind":"dict","key":"uint","keyFormat":8,"value":"uint","valueFormat":256}},{"name":"paused","type":{"kind":"simple","type":"bool","optional":false}},{"name":"hasRoot","type":{"kind":"simple","type":"bool","optional":false}},{"name":"epoch","type":{"kind":"simple","type":"uint","optional":false,"format":64}},{"name":"qreconHeight","type":{"kind":"simple","type":"uint","optional":false,"format":64}},{"name":"attestationRoot","type":{"kind":"simple","type":"uint","optional":false,"format":256}},{"name":"canaryAlertBitmap","type":{"kind":"simple","type":"uint","optional":false,"format":64}},{"name":"issuedAt","type":{"kind":"simple","type":"uint","optional":false,"format":64}},{"name":"updatedAt","type":{"kind":"simple","type":"uint","optional":false,"format":64}}]},
]

const ExposureOracle_opcodes = {
    "UpdateOracleRoot": 1364131841,
    "PauseOracle": 1364131842,
    "UnpauseOracle": 1364131843,
    "OracleRootUpdatedEvent": 1364132097,
    "OraclePausedEvent": 1364132098,
    "OracleUnpausedEvent": 1364132099,
}

const ExposureOracle_getters: ABIGetter[] = [
    {"name":"get_oracle_info","methodId":117657,"arguments":[],"returnType":{"kind":"simple","type":"OracleInfo","optional":false}},
    {"name":"get_signer","methodId":73560,"arguments":[{"name":"index","type":{"kind":"simple","type":"int","optional":false,"format":257}}],"returnType":{"kind":"simple","type":"int","optional":true,"format":257}},
    {"name":"is_siren_active","methodId":88304,"arguments":[],"returnType":{"kind":"simple","type":"bool","optional":false}},
    {"name":"is_fresh","methodId":100030,"arguments":[],"returnType":{"kind":"simple","type":"bool","optional":false}},
    {"name":"get_signing_hash","methodId":105283,"arguments":[{"name":"epoch","type":{"kind":"simple","type":"int","optional":false,"format":257}},{"name":"qreconHeight","type":{"kind":"simple","type":"int","optional":false,"format":257}},{"name":"attestationRoot","type":{"kind":"simple","type":"int","optional":false,"format":257}},{"name":"canaryAlertBitmap","type":{"kind":"simple","type":"int","optional":false,"format":257}},{"name":"issuedAt","type":{"kind":"simple","type":"int","optional":false,"format":257}}],"returnType":{"kind":"simple","type":"int","optional":false,"format":257}},
    {"name":"compute_exposure_leaf","methodId":82698,"arguments":[{"name":"addressHash","type":{"kind":"simple","type":"int","optional":false,"format":257}},{"name":"score","type":{"kind":"simple","type":"int","optional":false,"format":257}},{"name":"grade","type":{"kind":"simple","type":"int","optional":false,"format":257}},{"name":"attestationTimestamp","type":{"kind":"simple","type":"int","optional":false,"format":257}}],"returnType":{"kind":"simple","type":"int","optional":false,"format":257}},
    {"name":"verify_exposure_inclusion","methodId":82733,"arguments":[{"name":"addressHash","type":{"kind":"simple","type":"int","optional":false,"format":257}},{"name":"score","type":{"kind":"simple","type":"int","optional":false,"format":257}},{"name":"grade","type":{"kind":"simple","type":"int","optional":false,"format":257}},{"name":"attestationTimestamp","type":{"kind":"simple","type":"int","optional":false,"format":257}},{"name":"proof","type":{"kind":"simple","type":"cell","optional":true}}],"returnType":{"kind":"simple","type":"bool","optional":false}},
]

export const ExposureOracle_getterMapping: { [key: string]: string } = {
    'get_oracle_info': 'getGetOracleInfo',
    'get_signer': 'getGetSigner',
    'is_siren_active': 'getIsSirenActive',
    'is_fresh': 'getIsFresh',
    'get_signing_hash': 'getGetSigningHash',
    'compute_exposure_leaf': 'getComputeExposureLeaf',
    'verify_exposure_inclusion': 'getVerifyExposureInclusion',
}

const ExposureOracle_receivers: ABIReceiver[] = [
    {"receiver":"internal","message":{"kind":"empty"}},
    {"receiver":"internal","message":{"kind":"typed","type":"UpdateOracleRoot"}},
    {"receiver":"internal","message":{"kind":"typed","type":"PauseOracle"}},
    {"receiver":"internal","message":{"kind":"typed","type":"UnpauseOracle"}},
]

export const ORACLE_MIN_STORAGE = 50000000n;
export const UPDATE_MIN_GAS = 50000000n;
export const GUARDIAN_MIN_GAS = 20000000n;
export const MAX_SIGNERS = 10n;
export const MIN_THRESHOLD = 2n;
export const MIN_MAX_AGE = 60n;
export const MAX_MAX_AGE = 86400n;
export const MAX_FUTURE_SKEW = 300n;
export const MAX_MERKLE_DEPTH = 32n;
export const MIN_INT32 = -2147483648n;
export const MAX_INT32 = 2147483647n;
export const MAX_UINT256 = 115792089237316195423570985008687907853269984665640564039457584007913129639935n;
export const MAX_UINT64 = 18446744073709551615n;
export const GRADE_A = 65n;
export const GRADE_B = 66n;
export const GRADE_C = 67n;
export const GRADE_D = 68n;
export const GRADE_F = 70n;
export const GRADE_U = 85n;

export class ExposureOracle implements Contract {
    
    public static readonly storageReserve = 0n;
    public static readonly errors = ExposureOracle_errors_backward;
    public static readonly opcodes = ExposureOracle_opcodes;
    
    static async init(networkId: bigint, guardian: Address, threshold: bigint, signerCount: bigint, maxAge: bigint, initialSigners: Dictionary<number, bigint>) {
        return await ExposureOracle_init(networkId, guardian, threshold, signerCount, maxAge, initialSigners);
    }
    
    static async fromInit(networkId: bigint, guardian: Address, threshold: bigint, signerCount: bigint, maxAge: bigint, initialSigners: Dictionary<number, bigint>) {
        const __gen_init = await ExposureOracle_init(networkId, guardian, threshold, signerCount, maxAge, initialSigners);
        const address = contractAddress(0, __gen_init);
        return new ExposureOracle(address, __gen_init);
    }
    
    static fromAddress(address: Address) {
        return new ExposureOracle(address);
    }
    
    readonly address: Address; 
    readonly init?: { code: Cell, data: Cell };
    readonly abi: ContractABI = {
        types:  ExposureOracle_types,
        getters: ExposureOracle_getters,
        receivers: ExposureOracle_receivers,
        errors: ExposureOracle_errors,
    };
    
    constructor(address: Address, init?: { code: Cell, data: Cell }) {
        this.address = address;
        this.init = init;
    }
    
    async send(provider: ContractProvider, via: Sender, args: { value: bigint, bounce?: boolean| null | undefined }, message: null | UpdateOracleRoot | PauseOracle | UnpauseOracle) {
        
        let body: Cell | null = null;
        if (message === null) {
            body = new Cell();
        }
        if (message && typeof message === 'object' && !(message instanceof Slice) && message.$$type === 'UpdateOracleRoot') {
            body = beginCell().store(storeUpdateOracleRoot(message)).endCell();
        }
        if (message && typeof message === 'object' && !(message instanceof Slice) && message.$$type === 'PauseOracle') {
            body = beginCell().store(storePauseOracle(message)).endCell();
        }
        if (message && typeof message === 'object' && !(message instanceof Slice) && message.$$type === 'UnpauseOracle') {
            body = beginCell().store(storeUnpauseOracle(message)).endCell();
        }
        if (body === null) { throw new Error('Invalid message type'); }
        
        await provider.internal(via, { ...args, body: body });
        
    }
    
    async getGetOracleInfo(provider: ContractProvider) {
        const builder = new TupleBuilder();
        const source = (await provider.get('get_oracle_info', builder.build())).stack;
        const result = loadGetterTupleOracleInfo(source);
        return result;
    }
    
    async getGetSigner(provider: ContractProvider, index: bigint) {
        const builder = new TupleBuilder();
        builder.writeNumber(index);
        const source = (await provider.get('get_signer', builder.build())).stack;
        const result = source.readBigNumberOpt();
        return result;
    }
    
    async getIsSirenActive(provider: ContractProvider) {
        const builder = new TupleBuilder();
        const source = (await provider.get('is_siren_active', builder.build())).stack;
        const result = source.readBoolean();
        return result;
    }
    
    async getIsFresh(provider: ContractProvider) {
        const builder = new TupleBuilder();
        const source = (await provider.get('is_fresh', builder.build())).stack;
        const result = source.readBoolean();
        return result;
    }
    
    async getGetSigningHash(provider: ContractProvider, epoch: bigint, qreconHeight: bigint, attestationRoot: bigint, canaryAlertBitmap: bigint, issuedAt: bigint) {
        const builder = new TupleBuilder();
        builder.writeNumber(epoch);
        builder.writeNumber(qreconHeight);
        builder.writeNumber(attestationRoot);
        builder.writeNumber(canaryAlertBitmap);
        builder.writeNumber(issuedAt);
        const source = (await provider.get('get_signing_hash', builder.build())).stack;
        const result = source.readBigNumber();
        return result;
    }
    
    async getComputeExposureLeaf(provider: ContractProvider, addressHash: bigint, score: bigint, grade: bigint, attestationTimestamp: bigint) {
        const builder = new TupleBuilder();
        builder.writeNumber(addressHash);
        builder.writeNumber(score);
        builder.writeNumber(grade);
        builder.writeNumber(attestationTimestamp);
        const source = (await provider.get('compute_exposure_leaf', builder.build())).stack;
        const result = source.readBigNumber();
        return result;
    }
    
    async getVerifyExposureInclusion(provider: ContractProvider, addressHash: bigint, score: bigint, grade: bigint, attestationTimestamp: bigint, proof: Cell | null) {
        const builder = new TupleBuilder();
        builder.writeNumber(addressHash);
        builder.writeNumber(score);
        builder.writeNumber(grade);
        builder.writeNumber(attestationTimestamp);
        builder.writeCell(proof);
        const source = (await provider.get('verify_exposure_inclusion', builder.build())).stack;
        const result = source.readBoolean();
        return result;
    }
    
}