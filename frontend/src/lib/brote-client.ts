import {
  Client as ContractClient,
  Spec as ContractSpec,
} from "@stellar/stellar-sdk/contract";
import type {
  AssembledTransaction,
  ClientOptions as ContractClientOptions,
  MethodOptions,
} from "@stellar/stellar-sdk/contract";
import type { u32, i128 } from "@stellar/stellar-sdk/contract";

export const brote_networks = {
  testnet: {
    networkPassphrase: "Test SDF Network ; September 2015",
    contractId: "CBGFGB6RAL3BUZM5566AY3ITKR47NL4CGZPAYUVAYL2XNMQBYG2AADQ4",
  },
} as const;

export interface BroteClient {
  balance: ({ id }: { id: string }, options?: MethodOptions) => Promise<AssembledTransaction<i128>>;
  decimals: (options?: MethodOptions) => Promise<AssembledTransaction<u32>>;
  total_supply: (options?: MethodOptions) => Promise<AssembledTransaction<i128>>;
}

export class BroteClient extends ContractClient {
  public readonly options: ContractClientOptions;

  constructor(options: ContractClientOptions) {
    super(
      new ContractSpec([
        "AAAABAAAAAAAAAAAAAAABUVycm9yAAAAAAAAAwAAAAAAAAAOWWFJbmljaWFsaXphZG8AAAAAAAEAAAAAAAAADk5vSW5pY2lhbGl6YWRvAAAAAAACAAAAAAAAABFTYWxkb0luc3VmaWNpZW50ZQAAAAAAAAM=",
        "AAAAAAAAADRTb2xvIGVsIGFkbWluIChlbCBjb250cmF0byBgY29zZWNoYWApIHB1ZWRlIGFjdcOxYXIuAAAABG1pbnQAAAACAAAAAAAAAAJ0bwAAAAAAEwAAAAAAAAAGYW1vdW50AAAAAAALAAAAAQAAA+kAAAACAAAAAw==",
        "AAAAAAAAAAAAAAAEbmFtZQAAAAAAAAABAAAAEA==",
        "AAAAAAAAAAAAAAAGc3ltYm9sAAAAAAAAAAAAAQAAABA=",
        "AAAAAAAAAAAAAAAHYmFsYW5jZQAAAAABAAAAAAAAAAJpZAAAAAAAEwAAAAEAAAAL",
        "AAAAAAAAAAAAAAAIZGVjaW1hbHMAAAAAAAAAAQAAAAQ=",
        "AAAAAAAAAAAAAAAIdHJhbnNmZXIAAAADAAAAAAAAAARmcm9tAAAAEwAAAAAAAAACdG8AAAAAABMAAAAAAAAABmFtb3VudAAAAAAACwAAAAEAAAPpAAAAAgAAAAM=",
        "AAAAAAAAAFhgYWRtaW5gIGVzIGxhIGRpcmVjY2nDs24gZGVsIGNvbnRyYXRvIGBjb3NlY2hhYCB5YSBkZXNwbGVnYWRvLCBubyB1bmEKY3VlbnRhIGRlIHBlcnNvbmEuAAAACmluaXRpYWxpemUAAAAAAAEAAAAAAAAABWFkbWluAAAAAAAAEwAAAAEAAAPpAAAAAgAAAAM=",
        "AAAAAAAAAAAAAAAMdG90YWxfc3VwcGx5AAAAAAAAAAEAAAAL",
      ]),
      options,
    );
    this.options = options;
  }
  public readonly fromJSON = {
    balance: this.txFromJSON<i128>,
    decimals: this.txFromJSON<u32>,
    total_supply: this.txFromJSON<i128>,
  };
}
