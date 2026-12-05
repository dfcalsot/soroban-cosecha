# Decisiones de diseño

## 2026-12-04 — El frontend del juego se escribió a mano, no con OpenGame

David pidió explícitamente intentar generar el frontend del juego (grilla
3×3 + personaje que camina) con `leigest519/OpenGame`, un framework de
agentes de IA para crear juegos. Se instaló en optiplex
(`/srv/disco750/opengame`), configurado para usar el proxy propio
FreeLLMAPI (`http://100.66.29.52:3060/v1`, cadena `auto:cli-hermes`) en vez
de dar de alta una cuenta nueva en un proveedor pago.

Se encontraron y arreglaron dos problemas reales en el camino: el proceso
se colgaba si se lanzaba sin cerrar `stdin` (el CLI espera entrada
interactiva por default), y una herramienta interna (`classify_game_type`)
intentaba usar DashScope/Alibaba como proveedor de "razonamiento" por
default aunque nunca se configuró esa clave -- se arregló apuntando
también `OPENGAME_REASONING_*` a FreeLLMAPI.

Aun así, el proceso se seguía colgando de forma reproducible (3 corridas
con `--debug`, mismo punto cada vez) justo al momento de invocar la
herramienta `write_file` -- sin error, sin uso de CPU, sin conexiones de
red abiertas. Diagnóstico: el modelo gratuito al que la cadena `cli-hermes`
estaba enrutada en ese momento probablemente no soporta de forma confiable
"tool calling" (puede generar texto normal sin problema, pero no completa
una llamada a función real).

**Decisión:** se abandonó OpenGame para esta tarea (consultado con David,
quien lo había pedido explícitamente) y se construyó la grilla + el
personaje a mano en React/CSS (`GameWorld.tsx`, `Plot.tsx`) -- mismo diseño
de juego que se le había pedido a OpenGame, sin esa dependencia.

**Se descartó:** seguir insistiendo con más ajustes de configuración de
OpenGame, o forzar un modelo de pago en la cadena sólo para esta tarea --
el tiempo que quedaba hasta la entrega no lo justificaba.

**Si se retoma en el futuro:** el repo clonado e instalado queda en
`/srv/disco750/opengame` en optiplex, con su propio `.env` ya apuntando a
FreeLLMAPI (gitignorado, no se subió a ningún repo). Antes de reintentar,
probar con un motor de pago real en el interruptor de la mesa para
`cli-hermes` (o una cadena nueva dedicada), para descartar que el problema
sea específico del modelo gratuito actual.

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

## 2026-12-04 — Rediseño visual: de juego neon a cuaderno de cooperativa

El frontend original (fondo oscuro, acento verde/violeta neon, maceta con
gradiente radial, granjero "clipart") se sintió genérico una vez terminado
-- la paleta neon imitaba a Yield Bud Empire sin razón propia, ya que La
Parcela no es una migración de ese juego sino una idea aparte.

**Decisión:** reemplazar esa dirección por un tema de xilografía/cuaderno
contable -- papel kraft diurno, tinta, formas planas con contorno grueso
(sin gradientes ni glow), con el ocre del sello como único acento para
"lista para cosechar". Encaja con lo que el contrato realmente hace (una
cooperativa transparente que reparte fondos reales) en vez de imitar un
juego mobile. El panel de "Transparencia" pasó de tarjetas de stats con
eyebrows en mayúsculas a un libro de renglones con regla punteada, y el
link al contrato pasó de texto plano a un sello circular.

**Se descartó:** cambiar el concepto del juego o los contratos -- la
mecánica de sembrar/cosechar en una grilla de 9 parcelas ya cumple lo que
pide la tarea; el rechazo era puramente de dirección de arte y UX.

## 2026-12-04 — Granja de acción con plazo de cosecha on-chain

El juego anterior eran 6 círculos (luego 9 macetas) que se iluminaban al
pisarlos: el granjero caminaba al clic y no había nada más que hacer. No
era un juego.

**Decisión:** (1) un campo de acción donde el granjero se mueve libre con
teclado o controles táctiles y la planta hay que cuidarla en tiempo real
(agua, maleza, cuervos); (2) un plazo de cosecha **on-chain**: al madurar
hay `VENTANA_COSECHA_LEDGERS` = 60 ledgers (~5 min); si `harvest` llega
después, la cosecha se pudre (jugador 0, tesorería 100 %, sin `BROTE`,
`podrida = true`). `compostar(player, plot_id)` no pide firma y solo funciona
vencido el plazo, para que nunca queden fondos atascados si el jugador
abandona. `ventana_ledgers()` y `ciclo_ledgers()` evitan hardcodear los
números en el frontend. `harvest` sigue haciendo siempre las tres
transferencias (con 0 cuando no aplican) por la razón del footprint ya
documentada arriba.

**Por qué el cuidado es solo local:** el contrato no puede verificar lo que
pasa en el navegador. Si regar o espantar cuervos cambiara el dinero (más
probabilidad de éxito, mejor reparto), bastaría con falsificar las
transacciones o el estado del cliente para cobrar siempre lo máximo. El
tiempo, en cambio, sí lo conoce la cadena (el número de ledger), por eso el
plazo es la única regla con dinero detrás. El cuidado da puntos y estrellas
de calidad en `localStorage`, y la UI y el README lo dicen explícitamente.

**Se descartó:** (a) que el cuidado decida el dinero, por la trampa
descrita; (b) enviar el cuidado al contrato como "prueba" firmada por el
cliente, que no prueba nada porque el cliente es quien la fabrica; (c) un
oráculo o servidor que arbitre la partida, que agregaría backend y
confianza en un tercero para un minijuego de Testnet; (d) que `compostar`
requiera la firma del jugador, porque justo el caso que resuelve es el del
jugador que no vuelve.

**Otros detalles:** el estado del campo vive en un reducer puro
(`frontend/src/lib/juego.ts`) para poder probar movimiento, colisiones y
cuidado sin navegador; el tiempo de crecimiento y de pudrición sale de los
ledgers del contrato (estimados entre lecturas a 5 s por ledger), no de un
reloj propio. Redespliegue: `cosecha` y `brote` nuevos (`brote` solo acepta a
su `cosecha` como admin, así que no se reutilizó el anterior).

## 2026-12-04 — Tres arreglos chicos vistos al probar la granja de acción

**Pozo partido en dos piezas para el orden por profundidad.** `Campo.tsx`
ordenaba pozo, macetas y granjero por un único punto Y (algoritmo pintor).
El pozo es angosto en la base pero su techo y poste suben hasta 80px por
encima; parado justo al sur (su punto de interacción normal), el granjero
ordenaba completo por delante y el sombrero tapaba el techo. Se separó
`PozoTecho` (poste, techo, soga, balde — siempre detrás, fuera del orden)
de la base (paredes, agua, aro de resaltado — sí entra al orden por Y). Así
el techo nunca puede quedar tapado por el granjero, porque ya no compite
por posición con él.

**Cuidado de la planta persistido por wallet y parcela.** Al recargar la
página, `GameWorld` reconstruía el reducer desde cero: `sincronizarCadena`
detectaba que la maceta local (`plantadaEn: null`) no coincidía con la
cadena y la reseteaba a cuidado fresco, perdiendo agua/maleza/cuervos ya
trabajados. La acción `cadena` ahora carga un `guardado: Record<id,
CuidadoGuardado>` leído de `localStorage` (clave `parcela.cuidado.<wallet>`)
y, si el `plantadaEn` coincide con el de la cadena, restaura el cuidado en
vez de reiniciarlo. El reducer sigue puro (`guardado` es un dato más de la
acción, no un acceso a `localStorage` propio); `GameWorld` guarda cada 3 s
y al cerrar. `proximaMaleza`/`proximoCuervo` se guardan como delta al reloj
local, no como valor absoluto, porque el reloj vuelve a 0 en cada recarga.

**Detección de wallet más tolerante.** En un navegador con varias
extensiones de wallet instaladas, `isConnected()` de Freighter puede
devolver falso negativo si otra extensión todavía está inyectándose. Se
agregó un reintento corto (hasta 4 intentos, 250 ms entre uno y otro) antes
de dar el error de "no se detectó wallet". Además el aviso de error se
movía después de todo el campo de juego (había que bajar mucho para verlo
tras un fallo al conectar); ahora aparece junto al botón "Conectar wallet".

## 2026-12-04 — El tutorial se cierra solo con el primer movimiento

Primera partida real de alguien más (David): conectó la wallet y WASD no
hacía nada. La causa: el cartel "Cómo se juega" pausa el bucle del juego
(`pausadoRef`) hasta que se cierra con el botón "A la parcela", y ese botón
no se nota lo suficiente en una primera visita. Como el jurado de Climb va
a jugar sin que nadie les explique esto, `abajo()` (el handler de teclado
en `GameWorld.tsx`) ahora cierra el tutorial apenas detecta cualquier tecla
de movimiento o de acción, antes de intentar interpretarla — así alcanza
con tocar una tecla para "entender" el cartel y seguir jugando, sin perder
el botón explícito para quien prefiera leerlo primero.
