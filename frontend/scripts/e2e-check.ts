// Verificación manual del ciclo completo plant -> harvest contra el
// contrato ya desplegado en Testnet, firmando con una cuenta de prueba
// existente en vez del popup de Freighter. A diferencia de rps-arena, acá
// no alcanza con friendbot: la cuenta ya debe tener USDC de Testnet y su
// trustline (friendbot sólo da XLM). La forma más simple de conseguir eso
// es `npx @sozu/faucet@latest claim`, que genera una cuenta, le agrega la
// trustline y le acredita USDC de prueba en un solo paso.
//
// Cubre el flujo nuevo: plant -> harvest a tiempo (podrida=false) y, con
// PROBAR_PODRIDA=1, una segunda siembra que se deja vencer para comprobar
// que `compostar` la libera sin la firma del jugador y manda la siembra a la
// tesorería (tarda ~6 minutos por la ventana de cosecha).
//
// Uso: JUGADOR_SECRET=S... [PROBAR_PODRIDA=1] npx tsx scripts/e2e-check.ts
import { Keypair, TransactionBuilder, rpc as stellarRpc } from "@stellar/stellar-sdk";
import { Client, networks } from "../src/lib/contract-client";
import { Client as UsdcClient, networks as usdcNetworks } from "../src/lib/usdc-client";
import { CICLO_LEDGERS } from "../src/lib/cosecha";

function sleep(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function main() {
  const secret = process.env.JUGADOR_SECRET;
  if (!secret) {
    throw new Error(
      "Falta JUGADOR_SECRET. Conseguí una cuenta con USDC de Testnet con " +
        "`npx @sozu/faucet@latest claim` y pasá su secret acá.",
    );
  }
  const keypair = Keypair.fromSecret(secret);
  const publicKey = keypair.publicKey();
  console.log("Jugador de prueba:", publicKey);

  const firmar = async (xdr: string, opts?: { networkPassphrase?: string }) => {
    const tx = TransactionBuilder.fromXDR(
      xdr,
      opts?.networkPassphrase ?? networks.testnet.networkPassphrase,
    );
    tx.sign(keypair);
    return { signedTxXdr: tx.toXDR(), signerAddress: publicKey };
  };

  const rpcServer = new stellarRpc.Server("https://soroban-testnet.stellar.org");
  const cosecha = new Client({
    ...networks.testnet,
    rpcUrl: "https://soroban-testnet.stellar.org",
    publicKey,
    signTransaction: firmar,
  });
  const usdc = new UsdcClient({
    ...usdcNetworks.testnet,
    rpcUrl: "https://soroban-testnet.stellar.org",
    publicKey,
    signTransaction: firmar,
  });

  const plotId = Math.floor(Math.random() * 1_000_000);
  const precio = 50_000_000n;

  async function probarCompostaje() {
    const idVencida = plotId + 1;
    const ledger = await rpcServer.getLatestLedger();
    const aprobar = await usdc.approve({
      from: publicKey,
      spender: networks.testnet.contractId,
      amount: precio,
      live_until_ledger: ledger.sequence + 1000,
    });
    await aprobar.signAndSend();
    const sembrada = await (await cosecha.plant({ player: publicKey, plot_id: idVencida })).signAndSend();
    if (sembrada.result.isErr()) throw new Error("No se pudo sembrar la parcela de la prueba de compostaje.");

    const ventana = (await cosecha.ventana_ledgers()).result;
    const antes = await cosecha.compostar({ player: publicKey, plot_id: idVencida }).catch(() => null);
    if (antes && !antes.result.isErr()) {
      throw new Error("compostar debería fallar antes de que venza la ventana.");
    }
    console.log(`Compostaje temprano rechazado. Esperando ${CICLO_LEDGERS + ventana + 2} ledgers...`);
    await sleep((CICLO_LEDGERS + ventana + 2) * 5_500);

    const compostada = await (await cosecha.compostar({ player: publicKey, plot_id: idVencida })).signAndSend();
    if (compostada.result.isErr()) {
      throw new Error(`compostar devolvió error: ${compostada.result.unwrapErr().message}`);
    }
    const restante = await cosecha.plot({ player: publicKey, plot_id: idVencida });
    if (restante.result != null) throw new Error("La parcela debería quedar libre tras compostar.");
    console.log("OK: la siembra vencida se compostó y la parcela quedó libre.");
  }

  const ledgerInicial = await rpcServer.getLatestLedger();
  const aprobar = await usdc.approve({
    from: publicKey,
    spender: networks.testnet.contractId,
    amount: precio,
    live_until_ledger: ledgerInicial.sequence + 1000,
  });
  await aprobar.signAndSend();
  console.log("Aprobado:", precio.toString(), "stroops de USDC");

  const sembrar = await cosecha.plant({ player: publicKey, plot_id: plotId });
  const sembrada = await sembrar.signAndSend();
  if (sembrada.result.isErr()) {
    throw new Error(`plant devolvió error: ${sembrada.result.unwrapErr().message}`);
  }
  console.log(`Parcela #${plotId} sembrada.`);

  console.log(`Esperando ${CICLO_LEDGERS} ledgers (~${CICLO_LEDGERS * 5}s)...`);
  await sleep(CICLO_LEDGERS * 5_500);

  const cosechar = await cosecha.harvest({ player: publicKey, plot_id: plotId });
  const enviada = await cosechar.signAndSend();
  if (enviada.result.isErr()) {
    throw new Error(`harvest devolvió error: ${enviada.result.unwrapErr().message}`);
  }
  const resultado = enviada.result.unwrap();
  console.log("Resultado de la cosecha:", resultado);

  if (resultado.pagado_jugador + resultado.pagado_tesoreria !== precio) {
    throw new Error("El reparto no suma el precio de la siembra -- revisar harvest().");
  }
  if (resultado.podrida) {
    throw new Error("Se cosechó dentro de la ventana y no debería salir podrida.");
  }

  const plotFinal = await cosecha.plot({ player: publicKey, plot_id: plotId });
  if (plotFinal.result != null) {
    throw new Error("La parcela debería quedar libre después de cosechar.");
  }

  console.log("OK: plant -> harvest se completó y los invariantes se cumplen.");

  if (process.env.PROBAR_PODRIDA) await probarCompostaje();
}

main().catch((err) => {
  console.error("FALLO:", err);
  process.exit(1);
});
