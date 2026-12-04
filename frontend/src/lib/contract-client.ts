import { Buffer } from "buffer";
import {
  Client as ContractClient,
  Spec as ContractSpec,
} from "@stellar/stellar-sdk/contract";
import type {
  AssembledTransaction,
  ClientOptions as ContractClientOptions,
  MethodOptions,
  Result,
} from "@stellar/stellar-sdk/contract";
import type { u32, u64, i128, Option } from "@stellar/stellar-sdk/contract";
export * from "@stellar/stellar-sdk";
export * as contract from "@stellar/stellar-sdk/contract";
export * as rpc from "@stellar/stellar-sdk/rpc";

if (typeof window !== "undefined") {
  //@ts-ignore Buffer exists
  window.Buffer = window.Buffer || Buffer;
}

export const networks = {
  testnet: {
    networkPassphrase: "Test SDF Network ; September 2015",
    contractId: "CCO4FR75MEG5INGGKRHR63J5PM5GAITI3QPPNKSUSVGLHNQKITDS65QG",
  },
} as const;

export const Errors = {
  1: { message: "YaInicializado" },
  2: { message: "NoInicializado" },
  3: { message: "ParcelaOcupada" },
  4: { message: "SinParcela" },
  5: { message: "CicloIncompleto" },
};

export interface Parcela {
  dueno: string;
  plantada_en: u32;
}

export interface ResultadoCosecha {
  brote_acunado: i128;
  exito: boolean;
  pagado_jugador: i128;
  pagado_tesoreria: i128;
}

export interface Client {
  plot: (
    { player, plot_id }: { player: string; plot_id: u32 },
    options?: MethodOptions,
  ) => Promise<AssembledTransaction<Option<Parcela>>>;

  plant: (
    { player, plot_id }: { player: string; plot_id: u32 },
    options?: MethodOptions,
  ) => Promise<AssembledTransaction<Result<void>>>;

  balance: (options?: MethodOptions) => Promise<AssembledTransaction<Result<i128>>>;

  harvest: (
    { player, plot_id }: { player: string; plot_id: u32 },
    options?: MethodOptions,
  ) => Promise<AssembledTransaction<Result<ResultadoCosecha>>>;

  initialize: (
    {
      admin,
      usdc_token,
      brote_token,
      tesoreria,
    }: { admin: string; usdc_token: string; brote_token: string; tesoreria: string },
    options?: MethodOptions,
  ) => Promise<AssembledTransaction<Result<void>>>;

  brote_supply: (options?: MethodOptions) => Promise<AssembledTransaction<Result<i128>>>;

  total_planted: (options?: MethodOptions) => Promise<AssembledTransaction<u64>>;

  total_harvested: (options?: MethodOptions) => Promise<AssembledTransaction<u64>>;
}
export class Client extends ContractClient {
  static async deploy<T = Client>(
    options: MethodOptions &
      Omit<ContractClientOptions, "contractId"> & {
        wasmHash: Buffer | string;
        salt?: Buffer | Uint8Array;
        format?: "hex" | "base64";
      },
  ): Promise<AssembledTransaction<T>> {
    return ContractClient.deploy(null, options);
  }
  public readonly options: ContractClientOptions;

  constructor(options: ContractClientOptions) {
    super(
      new ContractSpec([
        "AAAABAAAAAAAAAAAAAAABUVycm9yAAAAAAAABQAAAAAAAAAOWWFJbmljaWFsaXphZG8AAAAAAAEAAAAAAAAADk5vSW5pY2lhbGl6YWRvAAAAAAACAAAAAAAAAA5QYXJjZWxhT2N1cGFkYQAAAAAAAwAAAAAAAAAKU2luUGFyY2VsYQAAAAAABAAAAAAAAAAPQ2ljbG9JbmNvbXBsZXRvAAAAAAU=",
        "AAAAAQAAAAAAAAAAAAAAB1BhcmNlbGEAAAAAAgAAAAAAAAAFZHVlbm8AAAAAAAATAAAAAAAAAAtwbGFudGFkYV9lbgAAAAAE",
        "AAAAAQAAAAAAAAAAAAAAEFJlc3VsdGFkb0Nvc2VjaGEAAAAEAAAAAAAAAA1icm90ZV9hY3VuYWRvAAAAAAAACwAAAAAAAAAFZXhpdG8AAAAAAAABAAAAAAAAAA5wYWdhZG9fanVnYWRvcgAAAAAACwAAAAAAAAAQcGFnYWRvX3Rlc29yZXJpYQAAAAs=",
        "AAAAAAAAAAAAAAAEcGxvdAAAAAIAAAAAAAAABnBsYXllcgAAAAAAEwAAAAAAAAAHcGxvdF9pZAAAAAAEAAAAAQAAA+gAAAfQAAAAB1BhcmNlbGEA",
        "AAAAAAAAANRDb2JyYSBgUFJFQ0lPX1NJRU1CUkFgIGRlbCBqdWdhZG9yIChxdWUgeWEgZGViZSBoYWJlciBoZWNobwpgYXBwcm92ZWAgc29icmUgZWwgdG9rZW4gVVNEQyBhIGZhdm9yIGRlIGVzdGUgY29udHJhdG8pIHkgYWJyZSB1bmEKcGFyY2VsYS4gUmVxdWllcmUgbGEgZmlybWEgZGVsIGp1Z2Fkb3I6IG5hZGllIHB1ZWRlIHNlbWJyYXIgZW4Kbm9tYnJlIGRlIG90cmEgY3VlbnRhLgAAAAVwbGFudAAAAAAAAAIAAAAAAAAABnBsYXllcgAAAAAAEwAAAAAAAAAHcGxvdF9pZAAAAAAEAAAAAQAAA+kAAAACAAAAAw==",
        "AAAAAAAAAGNTYWxkbyBkZSBVU0RDIHF1ZSBlbCBjb250cmF0byB0aWVuZSBndWFyZGFkbyBhaG9yYSBtaXNtbyAtLSBsYSBiYXNlCmRlIGxhIHDDoWdpbmEgZGUgdHJhbnNwYXJlbmNpYS4AAAAAB2JhbGFuY2UAAAAAAAAAAAEAAAPpAAAACwAAAAM=",
        "AAAAAAAAAJlSZXN1ZWx2ZSBsYSBwYXJjZWxhIGRlIGBwbGF5ZXJgLiBSZXF1aWVyZSBsYSBmaXJtYSBkZSBlc2UgbWlzbW8KanVnYWRvcjogbmFkaWUgcHVlZGUgY29zZWNoYXIgKG5pIG1vdmVyIGxvcyBmb25kb3MgZ3VhcmRhZG9zKSBsYQpwYXJjZWxhIGRlIG90cmEgcGVyc29uYS4AAAAAAAAHaGFydmVzdAAAAAACAAAAAAAAAAZwbGF5ZXIAAAAAABMAAAAAAAAAB3Bsb3RfaWQAAAAABAAAAAEAAAPpAAAH0AAAABBSZXN1bHRhZG9Db3NlY2hhAAAAAw==",
        "AAAAAAAAAAAAAAAKaW5pdGlhbGl6ZQAAAAAABAAAAAAAAAAFYWRtaW4AAAAAAAATAAAAAAAAAAp1c2RjX3Rva2VuAAAAAAATAAAAAAAAAAticm90ZV90b2tlbgAAAAATAAAAAAAAAAl0ZXNvcmVyaWEAAAAAAAATAAAAAQAAA+kAAAACAAAAAw==",
        "AAAAAAAAAAAAAAAMYnJvdGVfc3VwcGx5AAAAAAAAAAEAAAPpAAAACwAAAAM=",
        "AAAAAAAAAAAAAAANdG90YWxfcGxhbnRlZAAAAAAAAAAAAAABAAAABg==",
        "AAAAAAAAAAAAAAAPdG90YWxfaGFydmVzdGVkAAAAAAAAAAABAAAABg==",
      ]),
      options,
    );
    this.options = options;
  }
  public readonly fromJSON = {
    plot: this.txFromJSON<Option<Parcela>>,
    plant: this.txFromJSON<Result<void>>,
    balance: this.txFromJSON<Result<i128>>,
    harvest: this.txFromJSON<Result<ResultadoCosecha>>,
    initialize: this.txFromJSON<Result<void>>,
    brote_supply: this.txFromJSON<Result<i128>>,
    total_planted: this.txFromJSON<u64>,
    total_harvested: this.txFromJSON<u64>,
  };
}
