#![cfg(test)]

use super::*;
use soroban_sdk::testutils::Address as _;
use soroban_sdk::{vec, Env, IntoVal};

fn setup() -> (Env, Address, Address, BroteClient<'static>) {
    let env = Env::default();
    let contract_id = env.register(Brote, ());
    let client = BroteClient::new(&env, &contract_id);
    let admin = Address::generate(&env);
    let jugador = Address::generate(&env);

    env.mock_all_auths();
    client.initialize(&admin);

    (env, admin, jugador, client)
}

#[test]
fn el_admin_acuna_y_el_saldo_sube() {
    let (_, _, jugador, client) = setup();

    client.mint(&jugador, &500);

    assert_eq!(client.balance(&jugador), 500);
    assert_eq!(client.total_supply(), 500);
}

#[test]
fn nadie_sin_permiso_puede_acunar() {
    let (env, _, jugador, client) = setup();
    let intruso = Address::generate(&env);

    // `mock_all_auths` ya no sirve para esto: necesitamos que `require_auth`
    // se verifique de verdad. `mock_auths` sólo autoriza la invocación exacta
    // que se le pasa (aquí, una firma del `intruso`), así que si `mint`
    // exige la firma del admin real, el require_auth de dentro falla.
    let resultado = client
        .mock_auths(&[soroban_sdk::testutils::MockAuth {
            address: &intruso,
            invoke: &soroban_sdk::testutils::MockAuthInvoke {
                contract: &client.address,
                fn_name: "mint",
                args: vec![
                    &env,
                    jugador.clone().into_val(&env),
                    1_000_000i128.into_val(&env),
                ],
                sub_invokes: &[],
            },
        }])
        .try_mint(&jugador, &1_000_000);

    assert!(resultado.is_err());
    assert_eq!(client.balance(&jugador), 0);
}

#[test]
fn transferir_mas_de_lo_que_se_tiene_falla() {
    let (env, _, jugador, client) = setup();
    let otro = Address::generate(&env);

    client.mint(&jugador, &100);

    let resultado = client.try_transfer(&jugador, &otro, &1_000);
    assert!(resultado.is_err());
    assert_eq!(client.balance(&jugador), 100);
}
