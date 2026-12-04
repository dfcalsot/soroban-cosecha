# La Parcela — Soroban

Minijuego de cultivo para la Tarea 1 del Campamento 4 de Pura Vida Bootcamp
(Oppia Climb, con KindFi): un contrato inteligente en **Soroban** (Stellar)
que mueve dinero real de Testnet de forma segura y transparente, y un
frontend en React para jugarlo con una wallet real.

- **Jugar:** https://dfcalsot.github.io/soroban-cosecha/
- **Contrato `cosecha` en Testnet:** [`CBTNADX56XH4RGELWHO6572S2WHFNZMTKNDBNAVD6KRAGUFO3KD2DW44`](https://stellar.expert/explorer/testnet/contract/CBTNADX56XH4RGELWHO6572S2WHFNZMTKNDBNAVD6KRAGUFO3KD2DW44)
- **Contrato `brote` en Testnet:** [`CBGFGB6RAL3BUZM5566AY3ITKR47NL4CGZPAYUVAYL2XNMQBYG2AADQ4`](https://stellar.expert/explorer/testnet/contract/CBGFGB6RAL3BUZM5566AY3ITKR47NL4CGZPAYUVAYL2XNMQBYG2AADQ4)
- **Red:** Stellar Testnet

## El problema, para quién, y por qué el dinero se mueve así

La idea parte de **Yield Bud Empire**, un juego de cultivo con token interno
($FLORA) que uno de nosotros ya tiene corriendo en Solana -- pero esto no es
una migración de ese juego: es una idea nueva y separada, pensada desde cero
para demostrar en Soroban las mismas preguntas que cualquier economía de
juego con dinero real adentro tiene que responder:

- ¿Cómo cobro sin que el jugador me entregue el control total de su
  wallet? → `approve` + `transfer_from`.
- ¿Dónde queda la plata mientras el resultado todavía no se sabe? →
  guardada en el balance del propio contrato, no en una cuenta de nadie.
- ¿Cómo reparto o devuelvo según lo que pasó? → una condición on-chain
  (acá, un sorteo con el PRNG de Soroban), nunca una decisión manual.
- ¿Quién puede emitir la recompensa del juego? → sólo el contrato, nunca
  una persona con una clave.

Es para cualquiera que quiera entender ese patrón mirando código real y
plata real moviéndose en Testnet, no una demo de maqueta.

## Cómo se juega

Una granja de acción: tu granjero camina libremente por un campo con 9
macetas (3×3) y un pozo. Se mueve con **WASD o las flechas**; en el
celular, con la cruceta y el botón de acción en pantalla. **E o Espacio**
actúa sobre lo que tengas al lado. El campo se puede recorrer sin wallet:
se pide recién al sembrar.

1. Entrás con [Freighter](https://freighter.app) en Testnet.
2. Conseguís USDC de Testnet si no tenés: [faucet.circle.com](https://faucet.circle.com)
   (elegí "Stellar", pegá tu dirección) o `npx @sozu/faucet@latest claim`
   desde la terminal, que genera una cuenta nueva ya con trustline y fondos.
3. **Junto a una maceta vacía, acción → sembrás** (5.00 USDC). La primera
   vez tu wallet firma un `approve` con un cupo grande de USDC a favor del
   contrato; después, cada siembra sólo pide la firma de `plant`, que cobra
   con `transfer_from`.
4. **Mientras crece** (12 ledgers, ~60 s, tomados del contrato) hay que
   cuidarla en tiempo real:
   - El **agua** de cada planta baja; si llega a 0, pierde vida. Se llena la
     regadera en el pozo (alcanza para 5 riegos) y se riega con la acción.
   - Sale **maleza**: arrancala con la acción, o roba agua más rápido.
   - Llegan **cuervos** a picotear una planta: si te acercás, se espantan y
     sumás puntos; si no, le quitan vida.
5. **Cuando madura** hay una ventana de 60 ledgers (~5 minutos) para
   cosechar; la cuenta regresiva ("se pudre 3:12") sale de los ledgers del
   contrato. **Cosechar** es una transacción: el contrato decide con su PRNG
   si salió bien (~70 %) o mal (~30 %).
   - Bien: 80 % de vuelta para vos, 20 % a la tesorería, y 100 `BROTE`.
   - Mal: se te devuelve el 100 % del USDC. No se acuña nada.
6. **Si llegás tarde** la cosecha se pudre: el jugador no recibe nada, los
   5 USDC van a la tesorería y no se acuña `BROTE`. La parcela queda
   podrida hasta que alguien la **composta** (`compostar`), que manda esos
   fondos a la tesorería y la libera.

### Qué decide el dinero y qué no

El cuidado (agua, maleza, cuervos) da **puntos y estrellas de calidad**, y
eso se calcula y se guarda **solo en tu navegador** (`localStorage`). El
contrato no puede ver lo que pasa en el navegador, así que **no cambia el
dinero**: regar bien no sube el 70 % de éxito ni el reparto. La calidad es
tuya; el dinero lo decide el contrato. Lo único que el contrato exige sobre
tiempo es el plazo de cosecha. La UI dice esto en varios lugares a propósito.

Podés tener varias parcelas sembradas a la vez, cada una en su propio ciclo
(el contrato soporta `plot_id` arbitrario desde el principio).

## El contrato (`contract/`)

Dos contratos en un mismo workspace Cargo:

### `contracts/cosecha` -- el juego

- `plant(player, plot_id)`: cobra el precio fijo con `transfer_from` sobre
  el USDC de Testnet (el jugador ya tuvo que hacer `approve` antes) y abre
  una parcela. Los fondos quedan guardados en el balance del contrato.
- `harvest(player, plot_id)`: resuelve la parcela con `env.prng()` y
  reparte o devuelve según el resultado (ver más abajo por qué **siempre**
  ejecuta las tres transferencias, aunque algún monto sea 0). Si
  `transcurridos > CICLO_LEDGERS + VENTANA_COSECHA_LEDGERS` (12 + 60) la
  cosecha está podrida: jugador 0, tesorería 100 %, `BROTE` 0, y
  `ResultadoCosecha.podrida = true`.
- `compostar(player, plot_id)`: **sin `require_auth` a propósito**. Cualquiera
  puede llamarla, pero solo después de que venció la ventana (antes falla
  con `AunSeEstaEsperando`); manda la siembra a la tesorería y libera la
  parcela, así ningún fondo queda atascado si el jugador abandona.
- Vistas: `balance()`, `plot(player, plot_id)`, `total_planted()`,
  `total_harvested()`, `brote_supply()`, `ventana_ledgers()` y
  `ciclo_ledgers()` (el frontend lee de ahí en vez de hardcodear).

### `contracts/brote` -- el token de recompensa

Token propio (tipo SEP-41 reducido): `initialize(admin)`, `mint(to, amount)`
con `admin.require_auth()`, `balance`, `transfer`. El `admin` que se pasa en
`initialize` es la **dirección del contrato `cosecha`**, no una cuenta de
persona -- así nadie más puede acuñar `BROTE`, sin importar qué clave tenga.

`cosecha` no enlaza el crate de `brote` directamente (ver
`docs/decisiones.md`): usa `soroban_sdk::contractimport!` sobre un
`brote.wasm` ya compilado y versionado en `contracts/cosecha/brote.wasm`,
que es el patrón oficial de Soroban para llamar a un contrato ya desplegado
sin enlazar su implementación.

### Por qué `harvest` siempre transfiere a los 3 destinos

Soroban calcula el footprint (las claves de storage que una transacción
puede tocar) simulándola *antes* de enviarla, con una entropía distinta a
la que el ledger usa al ejecutarla de verdad. Si la rama de éxito tocara
una clave (el balance de la tesorería) que la rama de fallo no toca, una
simulación que cayó en "fallo" calcularía un footprint más chico del que
la ejecución real necesita, y el nodo rechazaría la transacción con
`"outside of the footprint"` -- nos pasó la primera vez que lo probamos en
Testnet real. La solución: `harvest` siempre ejecuta las tres
transferencias (jugador, tesorería, mint de `brote`), con monto 0 en la que
no corresponde, así el conjunto de claves tocadas no depende de qué rama
tome la ejecución real. Detalle completo en `docs/decisiones.md`.

### Tests (`cargo test` en `contract/`)

Entre otros, dos que demuestran que alguien sin permiso no puede mover
fondos:

- `brote::nadie_sin_permiso_puede_acunar` -- una dirección aleatoria
  intenta llamar `mint` directamente (no a través de `cosecha`) y falla por
  `require_auth` del admin.
- `cosecha::nadie_sin_permiso_puede_cosechar_la_parcela_de_otro` -- una
  dirección aleatoria intenta cosechar la parcela de otro jugador sin su
  firma y falla.

Y los del plazo de cosecha: cosechar tarde manda todo a la tesorería con
`podrida = true`; justo en el límite de la ventana todavía no se pudre;
`compostar` antes del plazo falla con su error propio; después del plazo
funciona sin la firma del jugador.

```bash
cd contract
cargo test
```

### Redesplegar

```bash
cd contract
stellar keys generate mi-identidad --network testnet --fund   # una sola vez
./deploy.sh mi-identidad
```

`deploy.sh` compila ambos contratos, los despliega, le agrega a la propia
identidad (que hace de tesorería) la trustline de USDC que necesita para
poder *recibir* ese SAC, e inicializa `brote` y `cosecha` en el orden
correcto. Después de desplegar, regenerar los bindings del frontend:

```bash
stellar contract bindings typescript --contract-id <ID_DE_COSECHA> \
  --network testnet --output-dir /tmp/bindings --overwrite
```

(El repo trae esos bindings ya aplanados a mano en
`frontend/src/lib/contract-client.ts`, `brote-client.ts` y
`usdc-client.ts` -- mismos ajustes de tipado que en `soroban-rps-arena` para
compilar en modo estricto: imports `type`-only y una propiedad de clase en
vez de parameter property.)

## El frontend (`frontend/`)

React 19 + Vite + TypeScript + Tailwind v4, mismo stack que
`soroban-rps-arena`.

- `src/lib/cosecha.ts` -- arma los clientes de los 3 contratos (`cosecha`,
  `brote`, el USDC de Testnet) y la firma con Freighter.
- `src/App.tsx` -- conectar wallet, allowance grande en la primera siembra,
  y las tres transacciones del juego (`plant`, `harvest`, `compostar`).
- `src/lib/juego.ts` -- reducer **puro** del campo: movimiento, colisiones
  con macetas, pozo y bordes, agua, maleza, cuervos y puntaje. Sin red ni
  DOM; se prueba con Vitest (`juego.test.ts`). La cadena entra como una
  acción (`cadena`) con el ledger y las parcelas leídas del contrato.
- `src/components/GameWorld.tsx` -- bucle con `requestAnimationFrame`,
  teclado, HUD, aviso contextual y persistencia local de puntos.
- `src/components/Campo.tsx`, `Maceta.tsx`, `Granjero.tsx` -- el campo en
  SVG propio (sin emojis como sprites), ordenado por profundidad.
- `src/components/ControlesTactiles.tsx`, `Tutorial.tsx` -- cruceta y botón
  para el celular; guía corta que sale la primera vez.
- `src/components/Transparencia.tsx` -- saldo vivo del contrato, supply de
  `BROTE`, contadores, y los movimientos de la sesión enlazados a Stellar
  Expert. Funciona incluso sin wallet conectada (simula las vistas contra
  una cuenta pública cualquiera, nunca firma nada).

```bash
cd frontend
npm install
npm run dev       # desarrollo
npm run build     # tsc -b + vite build
npm test          # Vitest
```

### Verificar el flujo real sin Freighter

`scripts/e2e-check.ts` ejercita el mismo `Client` que usa la UI --
`approve` → `plant` → esperar el ciclo → `harvest` (comprueba que no salga
podrida) -- y con `PROBAR_PODRIDA=1`, una segunda siembra que se deja vencer
para verificar `compostar` -- firmando con una
cuenta de prueba que ya tenga USDC de Testnet (a diferencia de
`soroban-rps-arena`, acá no alcanza con friendbot: friendbot sólo da XLM,
no USDC). La forma más simple de conseguir esa cuenta:

```bash
npx @sozu/faucet@latest claim
# te da una dirección y un secret con USDC de Testnet y su trustline ya listos

JUGADOR_SECRET=S... npm run verify:e2e          # o PROBAR_PODRIDA=1 JUGADOR_SECRET=S... ...
```

### Página de transparencia sin indexador

Los "movimientos recientes" que muestra `Transparencia.tsx` son los que
pasaron en la sesión actual del navegador, no un historial completo
indexado (este proyecto no tiene backend propio). El saldo del contrato,
el supply de `BROTE` y los contadores de siembras/cosechas sí son datos en
vivo leídos directamente del contrato, no acumulados localmente.

## Estructura

```
contract/                       workspace de Cargo
  contracts/cosecha/            contrato del juego (plant, harvest, compostar, vistas)
  contracts/brote/              token de recompensa
  deploy.sh                     build + deploy + init en Testnet
frontend/                       app React/Vite/TS/Tailwind
  src/lib/                      clientes de los 3 contratos + helpers
  src/lib/juego.ts              reducer puro del campo (con pruebas)
  src/components/               GameWorld, Campo, Maceta, Granjero, Transparencia…
  scripts/e2e-check.ts
docs/decisiones.md               decisiones de diseño no obvias
.github/workflows/                CI: tests del contrato + deploy a Pages
```
