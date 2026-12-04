//! `cosecha`: el contrato de "La Parcela".
//!
//! Idea original: un spin-off conceptual de Yield Bud Empire (cultivo de
//! cannabis en Solana, token `$FLORA`), pero sin reusar su marca ni código,
//! implementado desde cero en Soroban para la Tarea 1 del Campamento 4 de
//! Pura Vida Bootcamp (Oppia Climb). El problema que demuestra: cómo mover
//! dinero on-chain de forma segura y transparente, usando las cuatro
//! mecánicas que pide la tarea en un solo ciclo de juego:
//!
//! 1. `plant` cobra con `approve` + `transfer_from` sobre un token USDC de
//!    Testnet -- el jugador autoriza al contrato de antemano, nunca le
//!    entrega custodia total de su wallet.
//! 2. Ese pago queda guardado en el balance del propio contrato hasta que
//!    se cumple la condición de cosecha (el ciclo de crecimiento).
//! 3. `harvest` reparte o devuelve esos fondos según el resultado: si la
//!    cosecha sale bien, se reparte entre el jugador y una tesorería; si
//!    sale mal, se devuelve el 100% al jugador.
//! 4. Una cosecha exitosa también acuña `brote`, un token propio del que
//!    `cosecha` es el único administrador (ver `contracts/brote`).
#![no_std]
use soroban_sdk::{
    contract, contracterror, contractimpl, contracttype, symbol_short, token, Address, Env,
};

// `brote` es un contrato aparte, desplegado por separado -- no se enlaza su
// crate completo acá (ver Cargo.toml), se importa el wasm ya compilado
// sólo para tener el tipo `Client` con el que invocarlo entre contratos.
mod brote_contract {
    soroban_sdk::contractimport!(file = "brote.wasm");
}
use brote_contract::Client as BroteClient;

// Ciclo de crecimiento acortado a propósito para que una demo en vivo (o la
// corrección de la tarea) no tenga que esperar días: en Yield Bud Empire un
// cultivo real tarda de días a meses; acá se comprime a un puñado de
// ledgers (~5s cada uno) para que "plantar" y "cosechar" quepan en la misma
// sesión. La proporción del diseño (cobro -> custodia -> resultado
// condicional) es la misma que tendría un ciclo largo.
const CICLO_LEDGERS: u32 = 12;

const PRECIO_SIEMBRA: i128 = 50_000_000; // 5.0000000 unidades del token (7 decimales)
const PROBABILIDAD_EXITO: u64 = 70; // % de las cosechas que salen bien
const PORCENTAJE_JUGADOR_BPS: i128 = 8_000; // 80.00% en puntos base
const RECOMPENSA_BROTE: i128 = 100_0000000; // 100 BROTE (7 decimales) por cosecha exitosa

const LEDGERS_PER_DAY: u32 = 17280;
const INSTANCE_TTL_EXTEND: u32 = LEDGERS_PER_DAY * 30;
const INSTANCE_TTL_THRESHOLD: u32 = LEDGERS_PER_DAY * 15;
const PLOT_TTL_EXTEND: u32 = LEDGERS_PER_DAY * 7;
const PLOT_TTL_THRESHOLD: u32 = LEDGERS_PER_DAY * 2;

#[contracttype]
#[derive(Clone)]
pub struct Config {
    pub admin: Address,
    pub usdc_token: Address,
    pub brote_token: Address,
    pub tesoreria: Address,
}

#[contracttype]
#[derive(Clone, Debug, PartialEq, Eq)]
pub struct Parcela {
    pub dueno: Address,
    pub plantada_en: u32,
}

#[contracttype]
#[derive(Clone, Debug, PartialEq, Eq)]
pub struct ResultadoCosecha {
    pub exito: bool,
    pub pagado_jugador: i128,
    pub pagado_tesoreria: i128,
    pub brote_acunado: i128,
}

#[contracttype]
pub enum DataKey {
    Config,
    Parcela(Address, u32),
    TotalSembradas,
    TotalCosechadas,
}

#[contracterror]
#[derive(Copy, Clone, Debug, Eq, PartialEq, PartialOrd, Ord)]
#[repr(u32)]
pub enum Error {
    YaInicializado = 1,
    NoInicializado = 2,
    ParcelaOcupada = 3,
    SinParcela = 4,
    CicloIncompleto = 5,
}

#[contract]
pub struct Cosecha;

#[contractimpl]
impl Cosecha {
    pub fn initialize(
        env: Env,
        admin: Address,
        usdc_token: Address,
        brote_token: Address,
        tesoreria: Address,
    ) -> Result<(), Error> {
        if env.storage().instance().has(&DataKey::Config) {
            return Err(Error::YaInicializado);
        }
        admin.require_auth();

        env.storage().instance().set(
            &DataKey::Config,
            &Config {
                admin,
                usdc_token,
                brote_token,
                tesoreria,
            },
        );
        Ok(())
    }

    /// Cobra `PRECIO_SIEMBRA` del jugador (que ya debe haber hecho
    /// `approve` sobre el token USDC a favor de este contrato) y abre una
    /// parcela. Requiere la firma del jugador: nadie puede sembrar en
    /// nombre de otra cuenta.
    pub fn plant(env: Env, player: Address, plot_id: u32) -> Result<(), Error> {
        player.require_auth();
        let config = Self::config(&env)?;

        let key = DataKey::Parcela(player.clone(), plot_id);
        if env.storage().persistent().has(&key) {
            return Err(Error::ParcelaOcupada);
        }

        token::Client::new(&env, &config.usdc_token).transfer_from(
            &env.current_contract_address(),
            &player,
            &env.current_contract_address(),
            &PRECIO_SIEMBRA,
        );

        let parcela = Parcela {
            dueno: player.clone(),
            plantada_en: env.ledger().sequence(),
        };
        env.storage().persistent().set(&key, &parcela);
        env.storage()
            .persistent()
            .extend_ttl(&key, PLOT_TTL_THRESHOLD, PLOT_TTL_EXTEND);

        Self::incrementar(&env, &DataKey::TotalSembradas);

        #[allow(deprecated)]
        env.events()
            .publish((symbol_short!("plant"), plot_id), (player, PRECIO_SIEMBRA));
        Ok(())
    }

    /// Resuelve la parcela de `player`. Requiere la firma de ese mismo
    /// jugador: nadie puede cosechar (ni mover los fondos guardados) la
    /// parcela de otra persona.
    pub fn harvest(env: Env, player: Address, plot_id: u32) -> Result<ResultadoCosecha, Error> {
        player.require_auth();
        let config = Self::config(&env)?;

        let key = DataKey::Parcela(player.clone(), plot_id);
        let parcela: Parcela = env
            .storage()
            .persistent()
            .get(&key)
            .ok_or(Error::SinParcela)?;

        let transcurridos = env.ledger().sequence().saturating_sub(parcela.plantada_en);
        if transcurridos < CICLO_LEDGERS {
            return Err(Error::CicloIncompleto);
        }

        let tirada: u64 = env.prng().gen_range(0u64..100);
        let exito = tirada < PROBABILIDAD_EXITO;

        let (pagado_jugador, pagado_tesoreria, brote_acunado) = if exito {
            let pagado_jugador = PRECIO_SIEMBRA * PORCENTAJE_JUGADOR_BPS / 10_000;
            (pagado_jugador, PRECIO_SIEMBRA - pagado_jugador, RECOMPENSA_BROTE)
        } else {
            (PRECIO_SIEMBRA, 0i128, 0i128)
        };

        // Las tres llamadas de abajo se hacen siempre, aunque algún monto
        // sea 0: Soroban calcula el footprint de la transacción simulándola
        // ANTES de que se conozca el resultado real del prng en el ledger
        // (la entropía de la simulación no es la misma que la de la
        // ejecución real). Si una rama tocara una clave de storage que la
        // otra no toca (por ejemplo, sólo escribir en la tesorería cuando
        // hay éxito), una partida que resulta distinta a la simulada
        // fallaría en el nodo con "outside of the footprint". Ejecutando
        // siempre las tres transferencias (con 0 cuando no corresponde) el
        // conjunto de claves tocadas es el mismo sin importar qué rama
        // termine tomando la ejecución real.
        let usdc = token::Client::new(&env, &config.usdc_token);
        usdc.transfer(&env.current_contract_address(), &player, &pagado_jugador);
        usdc.transfer(
            &env.current_contract_address(),
            &config.tesoreria,
            &pagado_tesoreria,
        );
        BroteClient::new(&env, &config.brote_token).mint(&player, &brote_acunado);

        let resultado = ResultadoCosecha {
            exito,
            pagado_jugador,
            pagado_tesoreria,
            brote_acunado,
        };

        env.storage().persistent().remove(&key);
        Self::incrementar(&env, &DataKey::TotalCosechadas);

        #[allow(deprecated)]
        env.events().publish(
            (symbol_short!("harvest"), plot_id),
            (player, resultado.clone()),
        );
        Ok(resultado)
    }

    /// Saldo de USDC que el contrato tiene guardado ahora mismo -- la base
    /// de la página de transparencia.
    pub fn balance(env: Env) -> Result<i128, Error> {
        let config = Self::config(&env)?;
        Ok(token::Client::new(&env, &config.usdc_token).balance(&env.current_contract_address()))
    }

    pub fn brote_supply(env: Env) -> Result<i128, Error> {
        let config = Self::config(&env)?;
        Ok(BroteClient::new(&env, &config.brote_token).total_supply())
    }

    pub fn plot(env: Env, player: Address, plot_id: u32) -> Option<Parcela> {
        env.storage()
            .persistent()
            .get(&DataKey::Parcela(player, plot_id))
    }

    pub fn total_planted(env: Env) -> u64 {
        env.storage()
            .instance()
            .get(&DataKey::TotalSembradas)
            .unwrap_or(0)
    }

    pub fn total_harvested(env: Env) -> u64 {
        env.storage()
            .instance()
            .get(&DataKey::TotalCosechadas)
            .unwrap_or(0)
    }

    fn config(env: &Env) -> Result<Config, Error> {
        env.storage()
            .instance()
            .get(&DataKey::Config)
            .ok_or(Error::NoInicializado)
    }

    fn incrementar(env: &Env, key: &DataKey) {
        let actual: u64 = env.storage().instance().get(key).unwrap_or(0);
        env.storage().instance().set(key, &(actual + 1));
        env.storage()
            .instance()
            .extend_ttl(INSTANCE_TTL_THRESHOLD, INSTANCE_TTL_EXTEND);
    }
}

mod test;
