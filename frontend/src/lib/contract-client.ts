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
    contractId: "CBTNADX56XH4RGELWHO6572S2WHFNZMTKNDBNAVD6KRAGUFO3KD2DW44",
  },
} as const;

export const Errors = {
  1: { message: "YaInicializado" },
  2: { message: "NoInicializado" },
  3: { message: "ParcelaOcupada" },
  4: { message: "SinParcela" },
  5: { message: "CicloIncompleto" },
  6: { message: "AunSeEstaEsperando" },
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
  podrida: boolean;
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

  compostar: (
    { player, plot_id }: { player: string; plot_id: u32 },
    options?: MethodOptions,
  ) => Promise<AssembledTransaction<Result<void>>>;

  ventana_ledgers: (options?: MethodOptions) => Promise<AssembledTransaction<u32>>;

  ciclo_ledgers: (options?: MethodOptions) => Promise<AssembledTransaction<u32>>;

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
        "AAAAAQAAAAAAAAAAAAAAB1BhcmNlbGEAAAAAAgAAAAAAAAAFZHVlbm8AAAAAAAATAAAAAAAAAAtwbGFudGFkYV9lbgAAAAAE",
        "AAAAAQAAAAAAAAAAAAAAEFJlc3VsdGFkb0Nvc2VjaGEAAAAFAAAAAAAAAA1icm90ZV9hY3VuYWRvAAAAAAAACwAAAAAAAAAFZXhpdG8AAAAAAAABAAAAAAAAAA5wYWdhZG9fanVnYWRvcgAAAAAACwAAAAAAAAAQcGFnYWRvX3Rlc29yZXJpYQAAAAsAAAAAAAAAB3BvZHJpZGEAAAAAAQ==",
        "AAAAAAAAAAAAAAAEcGxvdAAAAAIAAAAAAAAABnBsYXllcgAAAAAAEwAAAAAAAAAHcGxvdF9pZAAAAAAEAAAAAQAAA+gAAAfQAAAAB1BhcmNlbGEA",
        "AAAAAAAAANRDb2JyYSBgUFJFQ0lPX1NJRU1CUkFgIGRlbCBqdWdhZG9yIChxdWUgeWEgZGViZSBoYWJlciBoZWNobwpgYXBwcm92ZWAgc29icmUgZWwgdG9rZW4gVVNEQyBhIGZhdm9yIGRlIGVzdGUgY29udHJhdG8pIHkgYWJyZSB1bmEKcGFyY2VsYS4gUmVxdWllcmUgbGEgZmlybWEgZGVsIGp1Z2Fkb3I6IG5hZGllIHB1ZWRlIHNlbWJyYXIgZW4Kbm9tYnJlIGRlIG90cmEgY3VlbnRhLgAAAAVwbGFudAAAAAAAAAIAAAAAAAAABnBsYXllcgAAAAAAEwAAAAAAAAAHcGxvdF9pZAAAAAAEAAAAAQAAA+kAAAACAAAAAw==",
        "AAAAAAAAAGNTYWxkbyBkZSBVU0RDIHF1ZSBlbCBjb250cmF0byB0aWVuZSBndWFyZGFkbyBhaG9yYSBtaXNtbyAtLSBsYSBiYXNlCmRlIGxhIHDDoWdpbmEgZGUgdHJhbnNwYXJlbmNpYS4AAAAAB2JhbGFuY2UAAAAAAAAAAAEAAAPpAAAACwAAAAM=",
        "AAAAAAAAAJlSZXN1ZWx2ZSBsYSBwYXJjZWxhIGRlIGBwbGF5ZXJgLiBSZXF1aWVyZSBsYSBmaXJtYSBkZSBlc2UgbWlzbW8KanVnYWRvcjogbmFkaWUgcHVlZGUgY29zZWNoYXIgKG5pIG1vdmVyIGxvcyBmb25kb3MgZ3VhcmRhZG9zKSBsYQpwYXJjZWxhIGRlIG90cmEgcGVyc29uYS4AAAAAAAAHaGFydmVzdAAAAAACAAAAAAAAAAZwbGF5ZXIAAAAAABMAAAAAAAAAB3Bsb3RfaWQAAAAABAAAAAEAAAPpAAAH0AAAABBSZXN1bHRhZG9Db3NlY2hhAAAAAw==",
        "AAAAAAAAASxMaWJlcmEgdW5hIHBhcmNlbGEgY3V5YSB2ZW50YW5hIGRlIGNvc2VjaGEgeWEgdmVuY2nDsyB5IG1hbmRhIHN1CnNpZW1icmEgYSBsYSB0ZXNvcmVyw61hLiBObyBwaWRlIGZpcm1hIGEgcHJvcMOzc2l0bzogc2kgZWwganVnYWRvcgphYmFuZG9uYSBsYSBwYXJ0aWRhLCBjdWFscXVpZXJhIHB1ZWRlIGxpbXBpYXIgeSBsb3MgZm9uZG9zIG5vIHF1ZWRhbgphdGFzY2Fkb3MgZW4gZWwgY29udHJhdG8uIEFudGVzIGRlbCBwbGF6byBmYWxsYSwgYXPDrSBuYWRpZSBwdWVkZQphZGVsYW50YXJzZSBhIGxhIGNvc2VjaGEgZGUgb3Ryby4AAAAJY29tcG9zdGFyAAAAAAAAAgAAAAAAAAAGcGxheWVyAAAAAAATAAAAAAAAAAdwbG90X2lkAAAAAAQAAAABAAAD6QAAAAIAAAAD",
        "AAAAAAAAAAAAAAAKaW5pdGlhbGl6ZQAAAAAABAAAAAAAAAAFYWRtaW4AAAAAAAATAAAAAAAAAAp1c2RjX3Rva2VuAAAAAAATAAAAAAAAAAticm90ZV90b2tlbgAAAAATAAAAAAAAAAl0ZXNvcmVyaWEAAAAAAAATAAAAAQAAA+kAAAACAAAAAw==",
        "AAAAAAAAAAAAAAAMYnJvdGVfc3VwcGx5AAAAAAAAAAEAAAPpAAAACwAAAAM=",
        "AAAAAAAAAAAAAAANY2ljbG9fbGVkZ2VycwAAAAAAAAAAAAABAAAABA==",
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
    compostar: this.txFromJSON<Result<void>>,
    ventana_ledgers: this.txFromJSON<u32>,
    ciclo_ledgers: this.txFromJSON<u32>,
    initialize: this.txFromJSON<Result<void>>,
    brote_supply: this.txFromJSON<Result<i128>>,
    total_planted: this.txFromJSON<u64>,
    total_harvested: this.txFromJSON<u64>,
  };
}
