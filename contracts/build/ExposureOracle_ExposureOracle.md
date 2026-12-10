# Tact compilation report
Contract: ExposureOracle
BoC Size: 2704 bytes

## Structures (Structs and Messages)
Total structures: 19

### DataSize
TL-B: `_ cells:int257 bits:int257 refs:int257 = DataSize`
Signature: `DataSize{cells:int257,bits:int257,refs:int257}`

### SignedBundle
TL-B: `_ signature:fixed_bytes64 signedData:remainder<slice> = SignedBundle`
Signature: `SignedBundle{signature:fixed_bytes64,signedData:remainder<slice>}`

### StateInit
TL-B: `_ code:^cell data:^cell = StateInit`
Signature: `StateInit{code:^cell,data:^cell}`

### Context
TL-B: `_ bounceable:bool sender:address value:int257 raw:^slice = Context`
Signature: `Context{bounceable:bool,sender:address,value:int257,raw:^slice}`

### SendParameters
TL-B: `_ mode:int257 body:Maybe ^cell code:Maybe ^cell data:Maybe ^cell value:int257 to:address bounce:bool = SendParameters`
Signature: `SendParameters{mode:int257,body:Maybe ^cell,code:Maybe ^cell,data:Maybe ^cell,value:int257,to:address,bounce:bool}`

### MessageParameters
TL-B: `_ mode:int257 body:Maybe ^cell value:int257 to:address bounce:bool = MessageParameters`
Signature: `MessageParameters{mode:int257,body:Maybe ^cell,value:int257,to:address,bounce:bool}`

### DeployParameters
TL-B: `_ mode:int257 body:Maybe ^cell value:int257 bounce:bool init:StateInit{code:^cell,data:^cell} = DeployParameters`
Signature: `DeployParameters{mode:int257,body:Maybe ^cell,value:int257,bounce:bool,init:StateInit{code:^cell,data:^cell}}`

### StdAddress
TL-B: `_ workchain:int8 address:uint256 = StdAddress`
Signature: `StdAddress{workchain:int8,address:uint256}`

### VarAddress
TL-B: `_ workchain:int32 address:^slice = VarAddress`
Signature: `VarAddress{workchain:int32,address:^slice}`

### BasechainAddress
TL-B: `_ hash:Maybe int257 = BasechainAddress`
Signature: `BasechainAddress{hash:Maybe int257}`

### UpdateOracleRoot
TL-B: `update_oracle_root#514f0001 queryId:uint64 epoch:uint64 qreconHeight:uint64 attestationRoot:uint256 canaryAlertBitmap:uint64 issuedAt:uint64 signatures:dict<uint8, ^cell> = UpdateOracleRoot`
Signature: `UpdateOracleRoot{queryId:uint64,epoch:uint64,qreconHeight:uint64,attestationRoot:uint256,canaryAlertBitmap:uint64,issuedAt:uint64,signatures:dict<uint8, ^cell>}`

### PauseOracle
TL-B: `pause_oracle#514f0002 queryId:uint64 = PauseOracle`
Signature: `PauseOracle{queryId:uint64}`

### UnpauseOracle
TL-B: `unpause_oracle#514f0003 queryId:uint64 = UnpauseOracle`
Signature: `UnpauseOracle{queryId:uint64}`

### OracleRootUpdatedEvent
TL-B: `oracle_root_updated_event#514f0101 queryId:uint64 epoch:uint64 qreconHeight:uint64 attestationRoot:uint256 canaryAlertBitmap:uint64 issuedAt:uint64 validSignatures:uint8 = OracleRootUpdatedEvent`
Signature: `OracleRootUpdatedEvent{queryId:uint64,epoch:uint64,qreconHeight:uint64,attestationRoot:uint256,canaryAlertBitmap:uint64,issuedAt:uint64,validSignatures:uint8}`

### OraclePausedEvent
TL-B: `oracle_paused_event#514f0102 queryId:uint64 pausedAt:uint64 = OraclePausedEvent`
Signature: `OraclePausedEvent{queryId:uint64,pausedAt:uint64}`

### OracleUnpausedEvent
TL-B: `oracle_unpaused_event#514f0103 queryId:uint64 unpausedAt:uint64 = OracleUnpausedEvent`
Signature: `OracleUnpausedEvent{queryId:uint64,unpausedAt:uint64}`

### OracleInfo
TL-B: `_ networkId:int32 guardian:address threshold:uint8 signerCount:uint8 maxAge:uint32 paused:bool hasRoot:bool epoch:uint64 qreconHeight:uint64 attestationRoot:uint256 canaryAlertBitmap:uint64 issuedAt:uint64 updatedAt:uint64 = OracleInfo`
Signature: `OracleInfo{networkId:int32,guardian:address,threshold:uint8,signerCount:uint8,maxAge:uint32,paused:bool,hasRoot:bool,epoch:uint64,qreconHeight:uint64,attestationRoot:uint256,canaryAlertBitmap:uint64,issuedAt:uint64,updatedAt:uint64}`

### ParsedCellRaw
TL-B: `_ slice:^slice isExotic:bool = ParsedCellRaw`
Signature: `ParsedCellRaw{slice:^slice,isExotic:bool}`

### ExposureOracle$Data
TL-B: `_ networkId:int32 guardian:address threshold:uint8 signerCount:uint8 maxAge:uint32 signers:dict<uint8, uint256> paused:bool hasRoot:bool epoch:uint64 qreconHeight:uint64 attestationRoot:uint256 canaryAlertBitmap:uint64 issuedAt:uint64 updatedAt:uint64 = ExposureOracle`
Signature: `ExposureOracle{networkId:int32,guardian:address,threshold:uint8,signerCount:uint8,maxAge:uint32,signers:dict<uint8, uint256>,paused:bool,hasRoot:bool,epoch:uint64,qreconHeight:uint64,attestationRoot:uint256,canaryAlertBitmap:uint64,issuedAt:uint64,updatedAt:uint64}`

## Get methods
Total get methods: 7

## get_oracle_info
No arguments

## get_signer
Argument: index

## is_siren_active
No arguments

## is_fresh
No arguments

## get_signing_hash
Argument: epoch
Argument: qreconHeight
Argument: attestationRoot
Argument: canaryAlertBitmap
Argument: issuedAt

## compute_exposure_leaf
Argument: addressHash
Argument: score
Argument: grade
Argument: attestationTimestamp

## verify_exposure_inclusion
Argument: addressHash
Argument: score
Argument: grade
Argument: attestationTimestamp
Argument: proof

## Exit codes
* 2: Stack underflow
* 3: Stack overflow
* 4: Integer overflow
* 5: Integer out of expected range
* 6: Invalid opcode
* 7: Type check error
* 8: Cell overflow
* 9: Cell underflow
* 10: Dictionary error
* 11: 'Unknown' error
* 12: Fatal error
* 13: Out of gas error
* 14: Virtualization error
* 32: Action list is invalid
* 33: Action list is too long
* 34: Action is invalid or not supported
* 35: Invalid source address in outbound message
* 36: Invalid destination address in outbound message
* 37: Not enough Toncoin
* 38: Not enough extra currencies
* 39: Outbound message does not fit into a cell after rewriting
* 40: Cannot process a message
* 41: Library reference is null
* 42: Library change action error
* 43: Exceeded maximum number of cells in the library or the maximum depth of the Merkle tree
* 50: Account state size exceeded limits
* 128: Null reference exception
* 129: Invalid serialization prefix
* 130: Invalid incoming message
* 131: Constraints error
* 132: Access denied
* 133: Contract stopped
* 134: Invalid argument
* 135: Code of a contract was not found
* 136: Invalid standard address
* 138: Not a basechain address
* 1341: Only guardian
* 2911: Invalid guardian
* 6562: Too many signers
* 8612: Height cannot regress
* 11910: Invalid attestationRoot
* 13200: Signer count below threshold
* 13830: Threshold must be at least 2
* 18692: Missing signer key
* 19791: Invalid networkId
* 21792: IssuedAt cannot regress
* 23951: Insufficient gas
* 27765: Insufficient valid signatures
* 29136: Epoch must strictly advance
* 34463: Duplicate signer key
* 35314: Invalid signature format
* 36844: IssuedAt too far in future
* 38628: Oracle is paused
* 39767: Oracle update expired
* 44585: Invalid maxAge
* 46738: Not paused
* 48401: Invalid signature
* 56955: Already paused
* 58762: Zero signer key
* 60676: Epoch must be positive
* 61619: Invalid issuedAt

## Trait inheritance diagram

```mermaid
graph TD
ExposureOracle
ExposureOracle --> BaseTrait
```

## Contract dependency diagram

```mermaid
graph TD
ExposureOracle
```