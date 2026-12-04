import { Client, networks, type Parcela, type ResultadoCosecha } from "./contract-client";
import { BroteClient, brote_networks } from "./brote-client";
import { Client as UsdcClient, networks as usdcNetworks } from "./usdc-client";

export type { Parcela, ResultadoCosecha };

const RPC_URL = "https://soroban-testnet.stellar.org";

export const COSECHA_ID = networks.testnet.contractId;
export const BROTE_ID = brote_networks.testnet.contractId;
export const USDC_ID = usdcNetworks.testnet.contractId;

export const PRECIO_SIEMBRA = 50_000_000n; // 5.0000000 USDC
export const CICLO_LEDGERS = 12;

function signer() {
  return async (xdr: string) => {
    const { signTransaction } = await import("@stellar/freighter-api");
    const result = await signTransaction(xdr, {
      networkPassphrase: networks.testnet.networkPassphrase,
    });
    if (result.error || !result.signedTxXdr) {
      throw new Error(result.error?.message ?? "Freighter no pudo firmar la transacción.");
    }
    return { signedTxXdr: result.signedTxXdr };
  };
}

export function cosechaClient(publicKey: string) {
  return new Client({
    ...networks.testnet,
    rpcUrl: RPC_URL,
    publicKey,
    signTransaction: signer(),
  });
}

export function usdcClient(publicKey: string) {
  return new UsdcClient({
    ...usdcNetworks.testnet,
    rpcUrl: RPC_URL,
    publicKey,
    signTransaction: signer(),
  });
}

export function broteClient(publicKey: string) {
  return new BroteClient({
    ...brote_networks.testnet,
    rpcUrl: RPC_URL,
    publicKey,
    signTransaction: signer(),
  });
}

export function explorerContrato(id: string): string {
  return `https://stellar.expert/explorer/testnet/contract/${id}`;
}

export function explorerTx(hash: string): string {
  return `https://stellar.expert/explorer/testnet/tx/${hash}`;
}
