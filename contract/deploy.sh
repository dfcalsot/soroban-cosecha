#!/usr/bin/env bash
# Compila ambos contratos y los despliega e inicializa en Stellar Testnet.
# Requiere el Stellar CLI (https://developers.stellar.org/docs/tools/cli)
# y una identidad ya configurada (stellar keys generate --network testnet --fund).
#
# La identidad que corre este script queda como admin de `cosecha` y como
# tesorería que recibe el 20% de cada cosecha exitosa -- en una entrega real
# convendría usar una cuenta separada para la tesorería, acá se simplifica
# a una sola identidad para la demo.
set -euo pipefail

IDENTITY="${1:-cosecha-deployer}"
USDC_TESTNET="CBIELTK6YBZJU5UP2WWQEUCYKLPU6AUNZ2BQ4WWFEIE3USCIHMXQDAMA"

cd "$(dirname "$0")"
stellar contract build

ADMIN="$(stellar keys address "$IDENTITY")"

# La tesorería (acá, la misma cuenta que despliega) es una cuenta clásica
# G..., y USDC de Testnet es un activo clásico envuelto en un SAC: una
# cuenta G... necesita trustline antes de poder *recibir* ese activo, sea
# por un pago normal o por un `transfer` disparado desde un contrato. Sin
# esto, el primer `harvest` exitoso (el que reparte a la tesorería) falla.
stellar tx new change-trust \
  --source-account "$IDENTITY" \
  --network testnet \
  --line "USDC:GBBD47IF6LWK7P7MDEVSCWR7DPUWV3NY3DTQEVFL4NAT4AQH3ZLLFLA5" \
  >/dev/null 2>&1 || true

BROTE_ID="$(stellar contract deploy \
  --wasm target/wasm32v1-none/release/brote.wasm \
  --source "$IDENTITY" \
  --network testnet \
  --alias brote)"
echo "brote: $BROTE_ID"

COSECHA_ID="$(stellar contract deploy \
  --wasm target/wasm32v1-none/release/cosecha.wasm \
  --source "$IDENTITY" \
  --network testnet \
  --alias cosecha)"
echo "cosecha: $COSECHA_ID"

stellar contract invoke --id "$BROTE_ID" --source "$IDENTITY" --network testnet -- \
  initialize --admin "$COSECHA_ID"

stellar contract invoke --id "$COSECHA_ID" --source "$IDENTITY" --network testnet -- \
  initialize --admin "$ADMIN" --usdc_token "$USDC_TESTNET" --brote_token "$BROTE_ID" --tesoreria "$ADMIN"

echo ""
echo "Listo. brote=$BROTE_ID cosecha=$COSECHA_ID"
echo "https://stellar.expert/explorer/testnet/contract/$COSECHA_ID"
echo "https://stellar.expert/explorer/testnet/contract/$BROTE_ID"
