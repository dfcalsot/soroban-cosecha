//! `brote`: token de recompensa de "La Parcela".
//!
//! No es un token con aspiración de valor externo (como el `$FLORA` de
//! Yield Bud Empire, la referencia de la que parte esta idea): es la prueba
//! de que una cosecha salió bien. Solo el contrato `cosecha` puede acuñarlo
//! -- se pasa su dirección como `admin` en `initialize`, así que ninguna
//! cuenta de persona puede llamar `mint` directamente, sin importar cuánto
//! XLM tenga para pagar la transacción.
#![no_std]
use soroban_sdk::{contract, contracterror, contractimpl, contracttype, Address, Env, String};

#[contracttype]
pub enum DataKey {
    Admin,
    Balance(Address),
    TotalSupply,
}

#[contracterror]
#[derive(Copy, Clone, Debug, Eq, PartialEq, PartialOrd, Ord)]
#[repr(u32)]
pub enum Error {
    YaInicializado = 1,
    NoInicializado = 2,
    SaldoInsuficiente = 3,
}

#[contract]
pub struct Brote;

#[contractimpl]
impl Brote {
    pub const NOMBRE: &'static str = "Brote";
    pub const SIMBOLO: &'static str = "BROTE";
    pub const DECIMALES: u32 = 7;

    /// `admin` es la dirección del contrato `cosecha` ya desplegado, no una
    /// cuenta de persona.
    pub fn initialize(env: Env, admin: Address) -> Result<(), Error> {
        if env.storage().instance().has(&DataKey::Admin) {
            return Err(Error::YaInicializado);
        }
        env.storage().instance().set(&DataKey::Admin, &admin);
        env.storage().instance().set(&DataKey::TotalSupply, &0i128);
        Ok(())
    }

    /// Solo el admin (el contrato `cosecha`) puede acuñar.
    pub fn mint(env: Env, to: Address, amount: i128) -> Result<(), Error> {
        let admin = Self::admin(&env)?;
        admin.require_auth();

        let balance = Self::balance(env.clone(), to.clone());
        env.storage()
            .persistent()
            .set(&DataKey::Balance(to), &(balance + amount));

        let supply: i128 = env
            .storage()
            .instance()
            .get(&DataKey::TotalSupply)
            .unwrap_or(0);
        env.storage()
            .instance()
            .set(&DataKey::TotalSupply, &(supply + amount));
        Ok(())
    }

    pub fn transfer(env: Env, from: Address, to: Address, amount: i128) -> Result<(), Error> {
        from.require_auth();

        let from_balance = Self::balance(env.clone(), from.clone());
        if from_balance < amount {
            return Err(Error::SaldoInsuficiente);
        }
        env.storage()
            .persistent()
            .set(&DataKey::Balance(from), &(from_balance - amount));

        let to_balance = Self::balance(env.clone(), to.clone());
        env.storage()
            .persistent()
            .set(&DataKey::Balance(to), &(to_balance + amount));
        Ok(())
    }

    pub fn balance(env: Env, id: Address) -> i128 {
        env.storage()
            .persistent()
            .get(&DataKey::Balance(id))
            .unwrap_or(0)
    }

    pub fn total_supply(env: Env) -> i128 {
        env.storage()
            .instance()
            .get(&DataKey::TotalSupply)
            .unwrap_or(0)
    }

    pub fn name(_env: Env) -> String {
        String::from_str(&_env, Self::NOMBRE)
    }

    pub fn symbol(_env: Env) -> String {
        String::from_str(&_env, Self::SIMBOLO)
    }

    pub fn decimals(_env: Env) -> u32 {
        Self::DECIMALES
    }

    fn admin(env: &Env) -> Result<Address, Error> {
        env.storage()
            .instance()
            .get(&DataKey::Admin)
            .ok_or(Error::NoInicializado)
    }
}

mod test;
