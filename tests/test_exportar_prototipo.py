from types import SimpleNamespace
from collections import defaultdict
import json

import pandas as pd

import config as C
from src.cuotas.cruce import Resultado
from src.exportar_prototipo import (
    ESTADISTICAS,
    _indice_nombres_peleas,
    acierto,
    agregar_perfiles_proximos,
    armar_pelea,
    crear_perfiles,
    estimar_pelea_proxima,
    fuentes_nombradas,
    exportar_inicio,
    iso_epoch,
    normalizar_division,
    racha_vigente,
    resumir_estado_datos,
)


def test_racha_vigente_corta_en_la_primera_no_victoria():
    assert racha_vigente(list("PGGG")) == 3
    assert racha_vigente(list("GGGP")) == 0
    assert racha_vigente([]) == 0


def test_acierto_sin_dato_es_nulo():
    assert acierto(0.7, "a", "a", "b") is True
    assert acierto(0.7, "b", "a", "b") is False
    assert acierto(None, "a", "a", "b") is None
    assert acierto(0.7, None, "a", "b") is None


def test_iso_epoch():
    assert iso_epoch(0) == "1970-01-01T00:00:00Z"
    assert iso_epoch(None) is None


def test_armar_pelea_sin_cuotas_usa_nulos():
    pelea = armar_pelea("a", "b", "Lightweight", False, 0.62)
    assert set(pelea) == {
        "id_a", "id_b", "division", "es_titulo", "probabilidades",
        "probabilidades_metodo", "margen_incertidumbre",
        "cuotas_americanas", "resultado",
    }
    assert pelea["probabilidades"]["modelo"] == {"a": 0.62, "b": 0.38}
    assert pelea["probabilidades"]["mercado_sin_margen"] is None
    assert pelea["probabilidades"]["mezcla"] is None
    assert pelea["resultado"] is None


def test_estimar_pelea_proxima_sin_match_ni_adivinanza():
    ctx = {"winner_model": SimpleNamespace()}
    pelea = {"a": "Peleador Inventado", "b": "Otro Inventado", "peso": "Lightweight", "titulo": False}

    def sin_match(nombre, rival=None):
        return Resultado(nombre.lower(), None, None, "no_calza")

    est, motivo = estimar_pelea_proxima(pelea, "2026-12-20", ctx, resolver=sin_match)
    assert est is None
    assert motivo == "Nombre sin coincidencia exacta"

    def homonimo(nombre, rival=None):
        return Resultado(nombre.lower(), nombre, None, "homonimo")

    est_h, motivo_h = estimar_pelea_proxima(pelea, "2026-12-20", ctx, resolver=homonimo)
    assert est_h is None
    assert motivo_h == "Nombre ambiguo: hay más de un peleador con ese nombre"

    ctx_deb = {"winner_model": SimpleNamespace(), "hist_por_clave": {}}

    def debutante(nombre, rival=None):
        return Resultado(nombre.lower(), nombre, "abcd1234abcd1234", "exacto")

    est_d, motivo_d = estimar_pelea_proxima(pelea, "2026-12-20", ctx_deb, resolver=debutante)
    assert est_d is None
    assert motivo_d == "Debutante: sin peleas registradas en UFC"


def test_resumir_estado_datos_agrupa_etiquetas_y_oculta_fuentes_internas():
    recursos = [
        ("data/raw/ufcstats_events.json", 1_700_000_000 * 1_000_000_000),
        ("data/raw/ufcstats_fighters.json", 1_700_000_500 * 1_000_000_000),
        ("data/raw/kaggle_ufc.csv", 1_700_000_200 * 1_000_000_000),
        ("data/raw/bfo_odds.json", 1_700_000_100 * 1_000_000_000),
        ("data/raw/ufc_oficial.json", 1_700_000_300 * 1_000_000_000),
        ("data/raw/rankings_oficiales.json", 1_700_000_400 * 1_000_000_000),
        ("data/raw/reemplazos_wiki.json", 1_700_000_600 * 1_000_000_000),
        ("data/raw/sherdog_cache.json", 1_700_000_900 * 1_000_000_000),
        ("data/raw/cuotas_betano_2026.csv", 1_700_000_900 * 1_000_000_000),
        ("data/raw/fotos/indice.json", 1_700_000_900 * 1_000_000_000),
        ("data/raw/title_bouts_cache.json", 1_700_000_900 * 1_000_000_000),
        ("data/raw/paises_peleadores.json", 1_700_000_900 * 1_000_000_000),
    ]
    resumen = {r["fuente"]: r["actualizado"] for r in resumir_estado_datos(recursos, consultado=1_700_000_800)}
    assert resumen == {
        "Cuotas": iso_epoch(1_700_000_100),
        "Noticias y carteleras": iso_epoch(1_700_000_800),
        "Rankings": iso_epoch(1_700_000_400),
        "Reemplazos de último momento (Wikipedia, CC BY-SA)": iso_epoch(1_700_000_600),
        "Resultados y estadísticas de peleas": iso_epoch(1_700_000_500),
    }


def test_exportar_inicio_incluye_estimacion_y_motivo_sin_match():
    oficial = {
        "noticias": {"notas": [], "consultado": 1_700_000_000},
        "eventos": {
            "consultado": 1_700_000_000,
            "proximos": [{
                "id": "ev1", "nombre": "UFC Test", "titular": "A vs B",
                "inicio": {"estelar": 1_800_000_000}, "lugar": "Las Vegas",
                "peleas": [{"a": "No Existe", "b": "Tampoco Existe", "peso": "Lightweight", "titulo": False}],
            }],
            "recientes": [],
        },
    }
    ctx = {"winner_model": SimpleNamespace()}
    sin_match = lambda nombre, rival=None: Resultado(nombre.lower(), None, None, "no_calza")
    inicio = exportar_inicio(
        oficial,
        estimador=lambda p, fecha: estimar_pelea_proxima(p, fecha, ctx, resolver=sin_match),
    )
    pelea = inicio["proximos"][0]["peleas"][0]
    assert pelea["estimacion"] is None
    assert pelea["sin_estimacion"] == "Nombre sin coincidencia exacta"


def test_cuotas_publicas_proxima_orientacion_y_mezcla():
    from src.cuotas.conversion import cotizacion
    from src.exportar_prototipo import _cuotas_publicas_proxima, leer_cuotas_proximas
    from src import value

    # pelea_id ordena alfabéticamente: "alpha fighter|zeta fighter"
    pid = "alpha fighter|zeta fighter"
    cot = cotizacion("bfo", "casa", "DraftKings", pid, "2026-12-18T00:00:00Z", a_americana=-200, b_americana=170)
    cuotas_por_pelea = {pid: [cot]}

    # Directa (A = Alpha, B = Zeta)
    p_dir, am_dir = _cuotas_publicas_proxima(
        "Alpha Fighter", "Zeta Fighter", "Alpha Fighter", "Zeta Fighter", "2027-01-17", cuotas_por_pelea
    )
    # Invertida (A = Zeta, B = Alpha)
    p_inv, am_inv = _cuotas_publicas_proxima(
        "Zeta Fighter", "Alpha Fighter", "Zeta Fighter", "Alpha Fighter", "2027-01-17", cuotas_por_pelea
    )
    assert p_dir is not None and p_inv is not None
    assert p_dir > 0.6 and abs((p_dir + p_inv) - 1.0) < 1e-3
    assert am_dir["a"] < 0 and am_dir["b"] > 0
    assert am_inv["a"] == am_dir["b"] and am_inv["b"] == am_dir["a"]

    cal = {"intercepto": 0.0, "peso_mercado": 1.0, "peso_modelo": 0.2, "n": 1000}
    p_mezcla = value.combinar(0.60, p_dir, cal)
    assert 0.5 < p_mezcla < 1.0


def test_paso_cuotas_salta_odds_api_sin_clave_y_sigue_con_bfo(monkeypatch, tmp_path):
    from src import actualizar_web
    from src.cuotas.fuentes import bfo as mod_bfo, odds_api as mod_odds
    from src.cuotas import capa as mod_capa

    ingested = []

    class FakeBFO:
        clave = "bfo"
        nombre = "BestFightOdds"
        def activa(self):
            return True
        def ejecutar(self):
            return [{"a_texto": "A", "b_texto": "B"}]
        def estado(self, en_vivo=False):
            return {"motivo": None}

    class FakeOddsAPI:
        clave = "odds_api"
        nombre = "The Odds API"
        def activa(self):
            return False
        def motivo_inactiva(self):
            return "Falta ODDS_API_KEY en el .env: The Odds API queda desactivada"
        def ejecutar(self):
            raise AssertionError("No debe ejecutarse sin ODDS_API_KEY")
        def estado(self, en_vivo=False):
            return {"motivo": self.motivo_inactiva()}

    class FakeCapa:
        def __init__(self, fuentes):
            assert [f.clave for f in fuentes] == ["bfo", "odds_api"]
        def ingerir(self, fuente, crudas):
            ingested.append((fuente.clave, len(crudas)))
            return {"guardadas": 1, "iguales": 0, "descartadas": 0, "rechazadas": 0}

    monkeypatch.setattr(mod_bfo, "BFO", FakeBFO)
    monkeypatch.setattr(mod_odds, "OddsAPI", FakeOddsAPI)
    monkeypatch.setattr(mod_capa, "Capa", FakeCapa)

    ruta_log = tmp_path / "cuotas.log"
    log = actualizar_web.Registrador(ruta_log)
    try:
        actualizar_web.paso_cuotas(log)
    finally:
        log.cerrar()

    texto = ruta_log.read_text(encoding="utf-8")
    assert ingested == [("bfo", 1)]
    assert "[AVISO] The Odds API: Falta ODDS_API_KEY" in texto
    assert "BestFightOdds OK: 1 cotizaciones" in texto


def test_exportar_inicio_asigna_id_a_id_b_y_null_si_ambiguo_o_no_calza():
    oficial = {
        "noticias": {"notas": [], "consultado": 1_700_000_000},
        "eventos": {
            "consultado": 1_700_000_000,
            "proximos": [{
                "id": "ev1", "nombre": "UFC Test", "titular": "A vs B",
                "inicio": {"estelar": 1_800_000_000}, "lugar": "Las Vegas",
                "peleas": [
                    {"a": "Yair Rodriguez", "b": "Mike Davis", "peso": "Peso pluma", "titulo": False},
                    {"a": "No Existe", "b": "Bruno Silva", "peso": "Peso medio", "titulo": False},
                ],
            }],
            "recientes": [],
        },
    }

    def fake_resolver(nombre, rival=None):
        if nombre == "Yair Rodriguez":
            return Resultado("yair rodriguez", "Yair Rodriguez", "1111111111111111", None)
        if nombre == "Mike Davis":
            return Resultado("mike davis", "Mike Davis", None, "homonimo")
        if nombre == "Bruno Silva":
            return Resultado("bruno silva", "Bruno Silva", "2222222222222222", None)
        return Resultado(nombre.lower(), None, None, "no_calza")

    inicio = exportar_inicio(oficial, estimador=lambda p, f: (None, "Sin estimador"), resolver=fake_resolver)
    p0, p1 = inicio["proximos"][0]["peleas"]
    assert p0["id_a"] == "yair-rodriguez"
    assert p0["id_b"] is None
    assert p1["id_a"] is None
    assert p1["id_b"] == "bruno-silva-middleweight"


def test_agregar_perfiles_proximos_stats_pre_fecha_debutante_homonimo_y_sin_duplicar():
    assert normalizar_division("Peso pluma") == "Featherweight"
    assert normalizar_division("Peso welter Interim") == "Welterweight"
    assert normalizar_division("Peso de la mujer") == "Women's Strawweight"

    peleas = [
        SimpleNamespace(
            date="2026-06-01", event="UFC Prev", fighter_a="Alpha One", fighter_b="Rival One",
            winner="Alpha One", method="KO/TKO", round=2, time="2:30",
            weight_class="Featherweight", fight_url="http://ufcstats.com/fight-details/f1",
        ),
        # Pelea el mismo día del próximo evento: NO debe entrar (corte estricto <).
        SimpleNamespace(
            date="2027-01-17", event="UFC Future", fighter_a="Alpha One", fighter_b="Nuevo Debut",
            winner="Nuevo Debut", method="Submission", round=1, time="1:00",
            weight_class="Featherweight", fight_url="http://ufcstats.com/fight-details/f2",
        ),
    ]
    emparejadas = pd.DataFrame([
        {
            "fight_url": "http://ufcstats.com/fight-details/f1", "date": "2026-06-01",
            "fighter": "Alpha One", "sig_landed": 30, "sig_att": 60, "opp_sig_landed": 15, "opp_sig_att": 50,
            "td_landed": 2, "td_att": 4, "opp_td_landed": 1, "opp_td_att": 5, "sub_att": 1,
        },
        {
            "fight_url": "http://ufcstats.com/fight-details/f1", "date": "2026-06-01",
            "fighter": "Rival One", "sig_landed": 15, "sig_att": 50, "opp_sig_landed": 30, "opp_sig_att": 60,
            "td_landed": 1, "td_att": 5, "opp_td_landed": 2, "opp_td_att": 4, "sub_att": 0,
        },
        {
            "fight_url": "http://ufcstats.com/fight-details/f2", "date": "2027-01-17",
            "fighter": "Alpha One", "sig_landed": 100, "sig_att": 100, "opp_sig_landed": 0, "opp_sig_att": 10,
            "td_landed": 5, "td_att": 5, "opp_td_landed": 0, "opp_td_att": 5, "sub_att": 0,
        },
        {
            "fight_url": "http://ufcstats.com/fight-details/f2", "date": "2027-01-17",
            "fighter": "Nuevo Debut", "sig_landed": 0, "sig_att": 10, "opp_sig_landed": 100, "opp_sig_att": 100,
            "td_landed": 0, "td_att": 5, "opp_td_landed": 5, "opp_td_att": 5, "sub_att": 2,
        },
    ])
    bio_alpha = SimpleNamespace(
        fighter_url="http://ufcstats.com/fighter-details/aaaaaaaaaaaaaaaa",
        name="Alpha One", dob="1995-01-01", height_cm=180.0, reach_cm=185.0, stance="Orthodox",
    )
    bio_debut = SimpleNamespace(
        fighter_url="http://ufcstats.com/fighter-details/bbbbbbbbbbbbbbbb",
        name="Nuevo Debut", dob="2000-05-10", height_cm=175.0, reach_cm=178.0, stance="Southpaw",
    )
    bio = defaultdict(list, {"alpha one": [bio_alpha], "nuevo debut": [bio_debut]})
    bio_por_id = {"aaaaaaaaaaaaaaaa": bio_alpha, "bbbbbbbbbbbbbbbb": bio_debut}
    paises = {"fichas": {}, "atletas": {}, "vinculos": {}}
    pais_por_nombre = defaultdict(set)

    oficial = {
        "eventos": {
            "proximos": [{
                "id": "ev-fut", "nombre": "UFC Future",
                "inicio": {"estelar": 1_800_147_600},  # 2027-01-17
                "peleas": [
                    {"a": "Ya Existe", "b": "Alpha One", "peso": "Peso pluma", "pais_b": {"codigo": "MX"}},
                    {"a": "Nuevo Debut", "b": "Mike Davis", "peso": "Peso pluma", "pais_a": {"codigo": "CL"}},
                ],
            }]
        }
    }

    def fake_resolver(nombre, rival=None):
        mapa = {
            "Ya Existe": Resultado("ya existe", "Ya Existe", "cccccccccccccccc", None),
            "Alpha One": Resultado("alpha one", "Alpha One", "aaaaaaaaaaaaaaaa", None),
            "Nuevo Debut": Resultado("nuevo debut", "Nuevo Debut", "bbbbbbbbbbbbbbbb", None),
            "Mike Davis": Resultado("mike davis", "Mike Davis", None, "homonimo"),
        }
        return mapa[nombre]

    existentes = [{"id": "ya-existe", "nombre": "Ya Existe"}]

    resultado = agregar_perfiles_proximos(
        existentes,
        oficial,
        peleas,
        kaggle={},
        resolver=fake_resolver,
        emparejadas=emparejadas,
        referencias=(bio, bio_por_id, paises, pais_por_nombre),
    )
    por_id = {p["id"]: p for p in resultado}
    # No duplica ya-existe y excluye al homónimo Mike Davis.
    assert set(por_id) == {"ya-existe", "alpha-one", "nuevo-debut"}

    alpha = por_id["alpha-one"]
    assert alpha["debutante"] is False
    assert alpha["division"] == "Featherweight"
    assert alpha["record"] == {"ganadas": 1, "perdidas": 0, "empates": 0}
    assert alpha["edad"] == 32
    assert alpha["pais"] == "MX"
    assert "foto" not in alpha
    # 7.5 minutos en la pelea f1: 30 / 7.5 = 4.0 golpes sig/min (NO incluye f2 del 2027-01-17).
    assert alpha["estadisticas"]["golpes_significativos_por_minuto"]["peleador"] == 4.0
    assert alpha["estadisticas"]["golpes_significativos_por_minuto"]["promedio_division"] is not None

    debut = por_id["nuevo-debut"]
    assert debut["debutante"] is True
    assert debut["record"] == {"ganadas": 0, "perdidas": 0, "empates": 0}
    assert debut["estatura_cm"] == 175.0
    assert debut["alcance_cm"] == 178.0
    assert debut["guardia"] == "Southpaw"
    assert debut["edad"] == 26
    assert debut["pais"] == "CL"
    assert set(debut["estadisticas"]) == set(ESTADISTICAS)
    assert all(v["peleador"] is None for v in debut["estadisticas"].values())
    assert debut["estadisticas"]["golpes_significativos_por_minuto"]["promedio_division"] is not None


def test_crear_perfiles_separa_corte_evento_de_buscador_completo():
    evento = {"nombre": "UFC Corte", "fecha": "2026-03-28", "lugar": "Las Vegas", "peleas": []}
    peleas = [
        SimpleNamespace(
            date="2025-05-01", event="UFC Prev", fighter_a="Event Fighter", fighter_b="Rival Prev",
            winner="Event Fighter", method="Decision", round=3, time="5:00",
            weight_class="Lightweight", fight_url="http://ufcstats.com/fight-details/e0",
        ),
        SimpleNamespace(
            date="2025-08-16", event="UFC 319", fighter_a="Lerone Murphy", fighter_b="Aaron Pico",
            winner="Lerone Murphy", method="KO/TKO", round=1, time="3:21",
            weight_class="Featherweight", fight_url="http://ufcstats.com/fight-details/p1",
        ),
        SimpleNamespace(
            date="2026-03-28", event="UFC Corte", fighter_a="Event Fighter", fighter_b="Rival Evento",
            winner="Event Fighter", method="KO/TKO", round=1, time="2:00",
            weight_class="Lightweight", fight_url="http://ufcstats.com/fight-details/e1",
        ),
        SimpleNamespace(
            date="2026-04-11", event="UFC 327", fighter_a="Aaron Pico", fighter_b="Patricio Pitbull",
            winner="Aaron Pico", method="Decision", round=3, time="5:00",
            weight_class="Featherweight", fight_url="http://ufcstats.com/fight-details/p2",
        ),
        SimpleNamespace(
            date="2026-09-05", event="UFC Paris", fighter_a="Salahdine Parnasse", fighter_b="Dan Hooker",
            winner="Salahdine Parnasse", method="KO/TKO", round=2, time="1:15",
            weight_class="Lightweight", fight_url="http://ufcstats.com/fight-details/s1",
        ),
        SimpleNamespace(
            date="2026-09-12", event="UFC Post", fighter_a="Event Fighter", fighter_b="Otro Rival",
            winner="Event Fighter", method="Submission", round=2, time="3:00",
            weight_class="Lightweight", fight_url="http://ufcstats.com/fight-details/e2",
        ),
        SimpleNamespace(
            date="2026-10-24", event="UFC 333", fighter_a="Aaron Pico", fighter_b="Losene Keita",
            winner="Aaron Pico", method="KO/TKO", round=1, time="4:10",
            weight_class="Featherweight", fight_url="http://ufcstats.com/fight-details/p3",
        ),
    ]
    emparejadas = pd.DataFrame([
        {
            "fight_url": "http://ufcstats.com/fight-details/e0", "date": "2025-05-01",
            "fighter": "Event Fighter", "sig_landed": 45, "sig_att": 90, "opp_sig_landed": 20, "opp_sig_att": 60,
            "td_landed": 2, "td_att": 4, "opp_td_landed": 0, "opp_td_att": 3, "sub_att": 1,
        },
        {
            "fight_url": "http://ufcstats.com/fight-details/e0", "date": "2025-05-01",
            "fighter": "Rival Prev", "sig_landed": 20, "sig_att": 60, "opp_sig_landed": 45, "opp_sig_att": 90,
            "td_landed": 0, "td_att": 3, "opp_td_landed": 2, "opp_td_att": 4, "sub_att": 0,
        },
    ])
    referencias = (defaultdict(list), {}, {"fichas": {}, "atletas": {}, "vinculos": {}}, defaultdict(set))
    perfiles, buscador = crear_perfiles(
        evento,
        peleas,
        kaggle={},
        carteleras={},
        emparejadas=emparejadas,
        referencias=referencias,
    )
    por_id_ev = {p["id"]: p for p in perfiles}
    ev_f = por_id_ev["event-fighter"]
    # Perfil de la cartelera analizada conserva el corte estricto (< 2026-03-28).
    assert ev_f["record"] == {"ganadas": 1, "perdidas": 0, "empates": 0}
    assert all(u["fecha"] < "2026-03-28" for u in ev_f["ultimas_peleas"])
    assert all(r["fecha"] < "2026-03-28" for r in ev_f["elo"])

    # Buscador usa todo el historial hasta la última pelea en la base (inclusive).
    por_id_busc = {p["id"]: p for p in buscador["peleadores"]}
    assert por_id_busc["event-fighter"]["record"] == {"ganadas": 3, "perdidas": 0, "empates": 0}
    assert por_id_busc["aaron-pico"]["record"] == {"ganadas": 2, "perdidas": 1, "empates": 0}
    assert "salahdine-parnasse" in por_id_busc
    assert por_id_busc["salahdine-parnasse"]["record"] == {"ganadas": 1, "perdidas": 0, "empates": 0}


def test_proximos_resuelve_no_debutante_sin_bio_y_rechaza_homonimo():
    peleas = [
        SimpleNamespace(
            date="2026-09-26", event="UFC Prev", fighter_a="Tina Black", fighter_b="Melissa Amaya",
            winner="Tina Black", method="KO/TKO", round=2, time="3:19",
            weight_class="Women's Strawweight", fight_url="http://ufcstats.com/fight-details/tb1",
        ),
    ]
    emparejadas = pd.DataFrame([
        {
            "fight_url": "http://ufcstats.com/fight-details/tb1", "date": "2026-09-26",
            "fighter": "Tina Black", "sig_landed": 50, "sig_att": 105, "opp_sig_landed": 22, "opp_sig_att": 58,
            "td_landed": 0, "td_att": 0, "opp_td_landed": 0, "opp_td_att": 1, "sub_att": 0,
        },
        {
            "fight_url": "http://ufcstats.com/fight-details/tb1", "date": "2026-09-26",
            "fighter": "Melissa Amaya", "sig_landed": 22, "sig_att": 58, "opp_sig_landed": 50, "opp_sig_att": 105,
            "td_landed": 0, "td_att": 1, "opp_td_landed": 0, "opp_td_att": 0, "sub_att": 0,
        },
    ])
    oficial = {
        "noticias": {"notas": [], "consultado": 1_700_000_000},
        "eventos": {
            "consultado": 1_700_000_000,
            "proximos": [{
                "id": "ev-337", "nombre": "UFC 337", "titular": "Andrade vs Black",
                "inicio": {"estelar": 1_800_147_600},
                "peleas": [
                    {"a": "Mike Davis", "b": "Tina Black", "peso": "Peso paja femenino", "titulo": False},
                ],
            }],
            "recientes": [],
        },
    }

    def fake_resolver(nombre, rival=None):
        if nombre == "Mike Davis":
            return Resultado("mike davis", "Mike Davis", None, "homonimo")
        return Resultado(nombre.lower(), None, None, "no_calza")

    indice_peleas = _indice_nombres_peleas(peleas)
    inicio = exportar_inicio(
        oficial,
        estimador=lambda p, f: (None, "Sin estimador"),
        resolver=fake_resolver,
        nombres_en_peleas=indice_peleas,
    )
    pelea = inicio["proximos"][0]["peleas"][0]
    assert pelea["id_a"] is None
    assert pelea["id_b"] == "tina-black"

    referencias = (defaultdict(list), {}, {"fichas": {}, "atletas": {}, "vinculos": {}}, defaultdict(set))
    perfiles = agregar_perfiles_proximos(
        [],
        oficial,
        peleas,
        kaggle={},
        resolver=fake_resolver,
        emparejadas=emparejadas,
        referencias=referencias,
        nombres_en_peleas=indice_peleas,
    )
    por_id = {p["id"]: p for p in perfiles}
    assert set(por_id) == {"tina-black"}
    tina = por_id["tina-black"]
    assert tina["debutante"] is False
    assert tina["record"] == {"ganadas": 1, "perdidas": 0, "empates": 0}
    con_valor = sum(1 for k in ESTADISTICAS if tina["estadisticas"][k]["peleador"] is not None)
    assert con_valor >= 6
    assert all(tina["estadisticas"][k]["promedio_division"] is not None for k in ESTADISTICAS)


def test_json_publicados_buscador_corte_y_octagono_proximos():
    from src.fighter_names import canonical_key

    datos_dir = C.ROOT / "prototipos" / "proto-final" / "public" / "datos"
    buscador = json.loads((datos_dir / "buscador.json").read_text(encoding="utf-8"))
    evento = json.loads((datos_dir / "evento.json").read_text(encoding="utf-8"))
    perfiles = json.loads((datos_dir / "peleadores.json").read_text(encoding="utf-8"))
    inicio = json.loads((datos_dir / "inicio.json").read_text(encoding="utf-8"))
    barra = json.loads((datos_dir / "barra.json").read_text(encoding="utf-8"))

    por_id_busc = {p["id"]: p for p in buscador["peleadores"]}
    pico = por_id_busc["aaron-pico"]
    assert sum(pico["record"].values()) == 3
    assert pico["record"] == {"ganadas": 2, "perdidas": 1, "empates": 0}
    assert "salahdine-parnasse" in por_id_busc
    assert por_id_busc["salahdine-parnasse"]["record"] == {"ganadas": 1, "perdidas": 0, "empates": 0}
    # Sin fotos (decisión 2026-12-18) y sin nombrar fuentes scrapeadas en la web pública.
    carteleras = json.loads((datos_dir / "carteleras.json").read_text(encoding="utf-8"))
    for datos in (buscador, evento, perfiles, inicio, barra, carteleras):
        assert '"foto"' not in json.dumps(datos)
        assert fuentes_nombradas(datos) == []

    def resolver_ui(lista, nombre):
        objetivo = canonical_key(nombre)
        hits = [p["id"] for p in lista if canonical_key(p["nombre"]) == objetivo]
        return hits[0] if len(hits) == 1 else None

    assert resolver_ui(buscador["peleadores"], "Jan B\u0142achowicz") == "jan-blachowicz"
    assert resolver_ui(buscador["peleadores"], "Lone\u2019er Kavanagh") == "loneer-kavanagh"
    assert resolver_ui(
        [{"id": "mike-davis-1", "nombre": "Mike Davis"}, {"id": "mike-davis-2", "nombre": "Mike Davis"}],
        "Mike Davis",
    ) is None

    # Los perfiles de evento.json conservan el corte estricto (< evento["fecha"]).
    por_id_perf = {p["id"]: p for p in perfiles}
    evento_ids = {p["id_a"] for p in evento["peleas"]} | {p["id_b"] for p in evento["peleas"]}
    for pid in evento_ids:
        perf = por_id_perf[pid]
        assert all(u["fecha"] < evento["fecha"] for u in perf["ultimas_peleas"]), pid
        assert all(r["fecha"] < evento["fecha"] for r in perf["elo"]), pid

    # EXTRA B: en proximos, todo peleador resuelto no debutante tiene >=6/8 stats y promedio_division no nulo.
    fallos = []
    for ev in inicio["proximos"]:
        for pelea in ev["peleas"]:
            for lado in ("a", "b"):
                pid = pelea.get(f"id_{lado}")
                if not pid:
                    continue
                perf = por_id_perf.get(pid)
                if perf is None:
                    fallos.append((ev["nombre"], pelea[lado], pid, "sin perfil"))
                    continue
                if perf.get("debutante"):
                    continue
                est = perf["estadisticas"]
                con_val = sum(1 for k in ESTADISTICAS if est[k]["peleador"] is not None)
                sin_prom = [k for k in ESTADISTICAS if est[k]["promedio_division"] is None]
                if con_val < 6 or sin_prom:
                    fallos.append((ev["nombre"], pelea[lado], pid, f"val={con_val}/8 sin_prom={sin_prom}"))
    assert fallos == [], fallos


def test_fuentes_nombradas_detecta_claves_y_valores_sin_mayusculas():
    assert fuentes_nombradas({"cuotas_americanas": {"a": -110}, "nota": "Wikipedia"}) == []
    assert fuentes_nombradas({"cuotas_americanas_BFO": 1}) == ["cuotas_americanas_BFO"]
    assert fuentes_nombradas([{"x": ["datos de ESPN"]}, "UFCStats"]) == ["datos de ESPN", "UFCStats"]
