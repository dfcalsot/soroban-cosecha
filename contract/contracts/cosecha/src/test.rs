#![cfg(test)]

use super::*;
use brote::Brote;
use soroban_sdk::testutils::{Address as _, Ledger as _, MockAuth, MockAuthInvoke};
use soroban_sdk::{token, vec, Env, IntoVal};

struct Mundo {
    env: Env,
    player: Address,
    cosecha_id: Address,
    cosecha: CosechaClient<'static>,
    usdc: token::Client<'static>,
    brote: BroteClient<'static>,
}

fn mundo() -> Mundo {
    let env = Env::default();
    env.mock_all_auths();

    let admin = Address::generate(&env);
    let tesoreria = Address::generate(&env);
    let player = Address::generate(&env);

    let usdc_sac = env.register_stellar_asset_contract_v2(admin.clone());
    let usdc_id = usdc_sac.address();
    let usdc = token::Client::new(&env, &usdc_id);
    let usdc_admin = token::StellarAssetClient::new(&env, &usdc_id);
    usdc_admin.mint(&player, &1_000_000_000);

    let brote_id = env.register(Brote, ());
    let brote = BroteClient::new(&env, &brote_id);

    let cosecha_id = env.register(Cosecha, ());
    let cosecha = CosechaClient::new(&env, &cosecha_id);

    cosecha.initialize(&admin, &usdc_id, &brote_id, &tesoreria);
    brote.initialize(&cosecha_id);

    Mundo {
        env,
        player,
        cosecha_id,
        cosecha,
        usdc,
        brote,
    }
}

fn aprobar_y_plantar(m: &Mundo, plot_id: u32) {
    m.usdc
        .approve(&m.player, &m.cosecha_id, &PRECIO_SIEMBRA, &200);
    m.cosecha.plant(&m.player, &plot_id);
}

fn avanzar_ciclo(env: &Env) {
    env.ledger().with_mut(|li| {
        li.sequence_number += CICLO_LEDGERS;
    });
}

fn avanzar_hasta_podrirse(env: &Env) {
    env.ledger().with_mut(|li| {
        li.sequence_number += CICLO_LEDGERS + VENTANA_COSECHA_LEDGERS + 1;
    });
}

#[test]
fn plantar_cobra_y_guarda_los_fondos_en_el_contrato() {
    let m = mundo();
    let saldo_inicial = m.usdc.balance(&m.player);

    aprobar_y_plantar(&m, 0);

    assert_eq!(m.cosecha.balance(), PRECIO_SIEMBRA);
    assert_eq!(m.usdc.balance(&m.player), saldo_inicial - PRECIO_SIEMBRA);
    assert_eq!(m.cosecha.total_planted(), 1);
    assert!(m.cosecha.plot(&m.player, &0).is_some());
}

#[test]
fn sembrar_dos_veces_la_misma_parcela_falla() {
    let m = mundo();
    aprobar_y_plantar(&m, 0);

    let resultado = m.cosecha.try_plant(&m.player, &0);
    assert!(resultado.is_err());
}

#[test]
fn cosechar_antes_de_tiempo_falla() {
    let m = mundo();
    aprobar_y_plantar(&m, 0);

    let resultado = m.cosecha.try_harvest(&m.player, &0);
    assert!(resultado.is_err());
}

#[test]
fn cosechar_libera_la_parcela_y_reparte_segun_el_resultado() {
    let m = mundo();
    aprobar_y_plantar(&m, 0);
    avanzar_ciclo(&m.env);

    let resultado = m.cosecha.harvest(&m.player, &0);

    assert!(m.cosecha.plot(&m.player, &0).is_none());
    assert_eq!(m.cosecha.total_harvested(), 1);
    assert_eq!(m.cosecha.balance(), 0);
    assert_eq!(
        resultado.pagado_jugador + resultado.pagado_tesoreria,
        PRECIO_SIEMBRA
    );

    if resultado.exito {
        assert_eq!(resultado.brote_acunado, RECOMPENSA_BROTE);
        assert_eq!(m.brote.balance(&m.player), RECOMPENSA_BROTE);
        assert!(resultado.pagado_tesoreria > 0);
    } else {
        assert_eq!(resultado.pagado_jugador, PRECIO_SIEMBRA);
        assert_eq!(resultado.pagado_tesoreria, 0);
        assert_eq!(resultado.brote_acunado, 0);
        assert_eq!(m.brote.balance(&m.player), 0);
    }
}

#[test]
fn nadie_sin_permiso_puede_cosechar_la_parcela_de_otro() {
    let m = mundo();
    aprobar_y_plantar(&m, 0);
    avanzar_ciclo(&m.env);

    let intruso = Address::generate(&m.env);
    let resultado = m
        .cosecha
        .mock_auths(&[MockAuth {
            address: &intruso,
            invoke: &MockAuthInvoke {
                contract: &m.cosecha_id,
                fn_name: "harvest",
                args: vec![
                    &m.env,
                    m.player.clone().into_val(&m.env),
                    0u32.into_val(&m.env),
                ],
                sub_invokes: &[],
            },
        }])
        .try_harvest(&m.player, &0);

    assert!(resultado.is_err());
    assert!(m.cosecha.plot(&m.player, &0).is_some());
}

#[test]
fn cosechar_tarde_manda_todo_a_la_tesoreria() {
    let m = mundo();
    let saldo_inicial = m.usdc.balance(&m.player);
    aprobar_y_plantar(&m, 0);
    avanzar_hasta_podrirse(&m.env);

    let resultado = m.cosecha.harvest(&m.player, &0);

    assert!(resultado.podrida);
    assert!(!resultado.exito);
    assert_eq!(resultado.pagado_jugador, 0);
    assert_eq!(resultado.pagado_tesoreria, PRECIO_SIEMBRA);
    assert_eq!(resultado.brote_acunado, 0);
    assert_eq!(m.usdc.balance(&m.player), saldo_inicial - PRECIO_SIEMBRA);
    assert_eq!(m.brote.balance(&m.player), 0);
    assert_eq!(m.cosecha.balance(), 0);
    assert!(m.cosecha.plot(&m.player, &0).is_none());
}

#[test]
fn cosechar_justo_en_el_limite_de_la_ventana_no_se_pudre() {
    let m = mundo();
    aprobar_y_plantar(&m, 0);
    m.env.ledger().with_mut(|li| {
        li.sequence_number += CICLO_LEDGERS + VENTANA_COSECHA_LEDGERS;
    });

    let resultado = m.cosecha.harvest(&m.player, &0);
    assert!(!resultado.podrida);
}

#[test]
fn compostar_antes_del_plazo_falla() {
    let m = mundo();
    aprobar_y_plantar(&m, 0);
    avanzar_ciclo(&m.env);

    let resultado = m.cosecha.try_compostar(&m.player, &0);
    assert_eq!(resultado, Err(Ok(Error::AunSeEstaEsperando)));
    assert!(m.cosecha.plot(&m.player, &0).is_some());
    assert_eq!(m.cosecha.balance(), PRECIO_SIEMBRA);
}

#[test]
fn compostar_despues_del_plazo_funciona_sin_firma_del_jugador() {
    let m = mundo();
    aprobar_y_plantar(&m, 0);
    avanzar_hasta_podrirse(&m.env);

    let tercero = Address::generate(&m.env);
    m.cosecha
        .mock_auths(&[MockAuth {
            address: &tercero,
            invoke: &MockAuthInvoke {
                contract: &m.cosecha_id,
                fn_name: "compostar",
                args: vec![
                    &m.env,
                    m.player.clone().into_val(&m.env),
                    0u32.into_val(&m.env),
                ],
                sub_invokes: &[],
            },
        }])
        .compostar(&m.player, &0);

    assert!(m.cosecha.plot(&m.player, &0).is_none());
    assert_eq!(m.cosecha.balance(), 0);
}

#[test]
fn el_getter_de_ventana_coincide_con_la_constante() {
    let m = mundo();
    assert_eq!(m.cosecha.ventana_ledgers(), VENTANA_COSECHA_LEDGERS);
}
