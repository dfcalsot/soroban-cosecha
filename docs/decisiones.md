# Decisiones de diseño

## 2026-12-04 — `brote` se importa como wasm compilado, no como crate

Intentar que `cosecha` dependiera directamente del crate `brote` (para
tener su `Client` y llamarlo entre contratos) rompía la compilación a wasm:
`stellar contract build` fallaba con "Linking globals named 'balance':
symbol multiply defined!", porque ambos contratos exportan una función
`balance` y, al enlazar el crate completo de `brote` dentro del cdylib de
`cosecha`, sus símbolos exportados chocaban.

**Decisión:** `brote` se declara sólo como `dev-dependency` de `cosecha`
(para poder registrar el contrato real en los tests con
`env.register(Brote, ())`), y en el código de producción se usa
`soroban_sdk::contractimport!` apuntando a un `brote.wasm` ya compilado y
versionado en el repo (`contracts/cosecha/brote.wasm`). Así `cosecha` sólo
importa el *tipo* `Client` para invocar a `brote` como contrato aparte, sin
enlazar su implementación. Es el patrón oficial de Soroban para llamadas
entre contratos.

**Se descartó:** renombrar la función `balance` de uno de los dos
contratos para evitar el choque -- hubiera ocultado el problema real (que
`brote` no debe ir enlazado en el wasm de `cosecha`) en vez de resolverlo.

## 2026-12-04 — `harvest` siempre ejecuta las 3 transferencias, con monto 0 si no aplica

Primera versión: en éxito se transfería a jugador y tesorería y se acuñaba
`brote`; en fallo sólo se transfería al jugador. Al probarlo en Testnet
real, la primera ejecución falló con `"trying to access account trustline
outside of the footprint"`.

Causa: Soroban calcula el footprint (las claves de storage que la
transacción puede tocar) simulando la llamada *antes* de enviarla, con una
entropía de `env.prng()` que no es la misma que la que el ledger real usa
al aplicar la transacción. Si la rama de éxito toca claves (el balance de
la tesorería) que la rama de fallo no toca, una simulación que cayó en
"fallo" produce un footprint más chico que el que la ejecución real (que
cayó en "éxito") necesita, y el nodo rechaza la transacción.

**Decisión:** `harvest` siempre llama a las tres operaciones (pagar al
jugador, pagar a la tesorería, acuñar `brote`), usando 0 como monto en la
rama que no corresponde. El conjunto de claves de storage tocadas es
idéntico sin importar qué rama tome la ejecución real, así que el
footprint simulado siempre es válido.

**Se descartó:** fijar manualmente el footprint de la transacción desde el
cliente (viable por CLI con `--build-only`, pero no para alguien firmando
con Freighter desde la UI -- la wallet no tiene forma de ampliar un
footprint que el simulate ya calculó corto).

## 2026-12-04 — USDC de Testnet: el SAC real de Circle, no uno propio

Se verificó contra Testnet real que el SAC
`CBIELTK6YBZJU5UP2WWQEUCYKLPU6AUNZ2BQ4WWFEIE3USCIHMXQDAMA` (que envuelve el
activo clásico `USDC:GBBD47IF6LWK7P7MDEVSCWR7DPUWV3NY3DTQEVFL4NAT4AQH3ZLLFLA5`
de Circle) existe, responde `name()`/`symbol()`/`decimals()` como un token
real, y tiene un faucet público (`faucet.circle.com`, o
`npx @sozu/faucet@latest claim` para un flujo sin navegador). Usarlo evita
inventar un activo de prueba que nadie más reconoce.

**Se descartó:** emitir un activo clásico propio ("TUSD" o similar) -- la
tarea pide explícitamente "USDC de Testnet", y el SAC real ya cumple esa
condición sin trabajo extra.

**Efecto secundario documentado:** una cuenta clásica (G...) necesita
trustline de USDC *antes* de poder recibir un `transfer` de ese SAC, aunque
el envío lo dispare un contrato. `deploy.sh` ahora le agrega esa trustline
a la cuenta que hace de tesorería antes de desplegar.
