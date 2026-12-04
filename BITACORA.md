# Bitácora

Commits por sesión de Claude Code (lo agrega el hook de SessionEnd).

## 2026-12-04 — sesión afadb01b

- `b358ab6` 06:24 chore: gitignore de target/, node_modules, dist y .env
- `fdfd645` 06:24 chore: workspace Cargo del contrato (soroban-sdk 29, perfiles de release)
- `7ae648d` 06:24 feat(brote): token de recompensa acuñable solo por el contrato cosecha
- `f4ebce3` 06:24 test(brote): nadie sin permiso puede acuñar ni gastar de más
- `c0210f0` 06:24 feat(cosecha): contrato de La Parcela - approve+transfer_from, custodia, reparto condicional y mint de brote
- `58369d3` 06:24 test(cosecha): ciclo completo plant->harvest y el caso de cosechar la parcela de otro
- `91c7924` 06:28 fix(cosecha): usar contractimport! para brote en vez de enlazar su crate (evita choque de símbolos al compilar a wasm)
- `8091a32` 06:36 fix(cosecha): ejecutar siempre las 3 transferencias en harvest (monto 0 si no aplica) para que el footprint no dependa de la rama que tome el prng en el ledger real
- `aa54847` 06:45 fix(deploy): agregar trustline de USDC a la tesorería antes de desplegar (cuenta clásica, lo necesita para recibir el SAC)
- `3e6420a` 07:05 chore: commitear Cargo.lock y snapshots de test del contrato
- `77eab5c` 07:05 chore: scaffold del frontend (React 19 + Vite + TS + Tailwind v4)
- `bcd64d5` 07:06 feat(frontend): bindings de cosecha/brote generados por stellar-cli + cliente minimo de USDC, aplanados y con el mismo parche de tipos que rps-arena
- `1d62eaf` 07:06 feat(frontend): wrapper de Freighter para los 3 contratos y helpers de formato
- `12b837e` 07:06 feat(frontend): pagina de transparencia (saldo, supply de brote, contadores y movimientos enlazados a Stellar Expert)
- `7f9b916` 07:06 feat(frontend): flujo de Tu Parcela - conectar wallet, sembrar (approve+plant), progreso del ciclo y cosechar
- `158f4be` 07:06 test(frontend): cobertura de los helpers de formato
- `70dce2a` 07:06 test(frontend): script de verificacion e2e plant->harvest contra Testnet real sin Freighter
- `7d096ea` 07:06 chore: commitear package-lock.json del frontend
- `3afc3e6` 07:08 ci: tests del contrato en cada push/PR y deploy del frontend a GitHub Pages
- `dbc0284` 07:08 chore: agrega licencia MIT
- `438f1ea` 07:08 docs: decisiones de diseño (contractimport de brote, footprint de harvest, USDC real de Testnet)
- `16371fa` 07:08 chore: script de verificacion local (cargo test + build + vitest)
- `7cd5b54` 07:08 docs: README - problema, mecanicas, por que el footprint obliga a las 3 transferencias, como correr y redesplegar
- `d433b33` 07:12 ci: permitir disparar el workflow de tests del contrato manualmente
- `51d6dc0` 08:29 feat(frontend): grilla de 9 parcelas con personaje que camina al clic (reemplaza la pantalla de un solo boton)
- `843f1ff` 08:29 feat(frontend): App orquesta GameWorld sobre las 9 parcelas, con allowance grande en la primera siembra
- `12332c3` 08:29 docs: documentar la grilla jugable y por que se abandono OpenGame para este frontend
- `18c35e1` 08:59 feat(frontend): parcelas y personaje con arte SVG propio (monticulos de tierra, plantas en 3 etapas, granjero animado) en vez de emojis
- `91c3217` 09:00 fix(frontend): la grilla se ve siempre, sin necesitar wallet conectada; conectar se pide recien al intentar sembrar o cosechar
- `24f6759` 09:04 fix(frontend): paleta oscura verde/violeta neon (como yieldbudempire.com) en vez de marron tierra
- `ef70793` 09:38 fix(frontend): detectar wallet sin fondos en Testnet (Account not found) y ofrecer financiarla con friendbot desde la UI
