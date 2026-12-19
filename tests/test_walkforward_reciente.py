"""
Pruebas de modelado/walkforward_reciente.py: el historial de las carteleras
posteriores al corte de Kaggle. Lo que no se puede romper son las tres fugas del
backtest de carteleras (orientación, datos posteriores, modelo que ya vio la
pelea) y el filtro de cuotas que no son de un mercado real.
"""
from types import SimpleNamespace
from unittest import mock

import numpy as np
import pandas as pd

from modelado import walkforward_reciente as WR
from src import bfo_odds

FECHA = pd.Timestamp("2026-06-06")


def _pelea(a="Zed Zulu", b="Abe Alpha", ganador="Zed Zulu", fecha="2026-06-06"):
    # Como en UFCStats/ESPN: el ganador SIEMPRE en fighter_a.
    return SimpleNamespace(date=fecha, event="UFC Test", fighter_a=a, fighter_b=b,
                           winner=ganador, method="Decision")


class _Modelo:
    def predict_proba(self, X):
        return np.tile([0.4, 0.6], (len(X), 1))


def _fila(pelea, indice=None):
    """Corre fila() con la base reemplazada; devuelve (fila, motivo, fechas usadas)."""
    usadas = []

    def ficha(nombre, fecha):
        usadas.append(pd.Timestamp(fecha))
        return {"name": nombre}, "historial"

    def elo(nombre, fecha):
        usadas.append(pd.Timestamp(fecha))
        return 1500.0

    def oposicion(a, b, fecha):
        usadas.append(pd.Timestamp(fecha))
        return {"opp_elo_diff": 0.0}

    def reemplazo(a, b, fecha):
        usadas.append(pd.Timestamp(fecha))
        return {"reemplazo_diff": 0}

    with mock.patch.object(WR.corte, "ficha_a_fecha", ficha), \
            mock.patch.object(WR.corte, "elo_a_fecha", elo), \
            mock.patch.object(WR.oposicion, "features", oposicion), \
            mock.patch.object(WR.reemplazos, "features", reemplazo), \
            mock.patch.object(WR, "features_pelea", lambda a, b, ea, eb: {"elo_diff": ea - eb}), \
            mock.patch.object(WR, "columnas_disponibles", lambda X: ["elo_diff"]), \
            mock.patch.object(WR, "probabilidad_ganador", lambda m, X, c: np.array([0.6])):
        f, motivo = WR.fila(pelea, _Modelo(), None, indice or [], kaggle={})
    return f, motivo, usadas


def test_orientacion_no_pone_al_ganador_primero():
    f, motivo, _ = _fila(_pelea())
    assert motivo == "ok"
    # Sin esquina roja conocida: orden alfabético, no el de la fuente.
    assert (f["fighter_a"], f["fighter_b"]) == ("Abe Alpha", "Zed Zulu")
    assert f["y"] == 0


def test_una_fila_solo_usa_datos_cortados_en_la_fecha_de_su_pelea():
    _, _, usadas = _fila(_pelea())
    # Cada consulta corta en la fecha del evento (corte.* usa `<` estricto, ver
    # test_corte): ni la pelea misma ni las posteriores entran.
    assert usadas and all(u == FECHA for u in usadas)


def test_sin_ganador_no_hay_fila():
    f, motivo, _ = _fila(_pelea(ganador=""))
    assert f is None and motivo == "sin_ganador"


def test_filtro_de_cuotas_corruptas():
    assert WR.cuota_sana(-200, 170)          # 0,667 + 0,370 = 1,04
    assert WR.cuota_sana(-110, -110)         # 1,048
    assert not WR.cuota_sana(150, 150)       # 0,80: suma menos que 1
    assert not WR.cuota_sana(-500, -500)     # 1,67: absurda
    assert not WR.cuota_sana(-105, 105)      # 1,0003: mejor cuota entre casas
    assert not WR.cuota_sana(np.nan, 120)


def test_cuotas_orientadas_y_descartadas():
    casas = {"FanDuel": [-200, 170], "Caesars": [-210, 175], "Kalshi": [-5000, 2000]}
    indice = [(FECHA, WR._par("Zed Zulu", "Abe Alpha"), "Zed Zulu",
               bfo_odds.cierre_consenso({k: v for k, v in casas.items() if k != "Kalshi"}))]
    cuotas, motivo = WR.cuotas_pelea(indice, "Abe Alpha", "Zed Zulu", FECHA + pd.Timedelta(days=1))
    assert motivo == "ok" and cuotas[0] > 0 > cuotas[1]   # invertidas hacia A
    roto = [(FECHA, WR._par("Zed Zulu", "Abe Alpha"), "Zed Zulu", (150.0, 150.0))]
    assert WR.cuotas_pelea(roto, "Abe Alpha", "Zed Zulu", FECHA) == (None, "descartada")
    assert WR.cuotas_pelea(indice, "Abe Alpha", "Otro", FECHA) == (None, "sin_cuota")


def test_consenso_es_la_mediana_en_probabilidad():
    # En americano la mediana de -110 y +105 daría -3; en probabilidad, ~pick'em.
    a, b = bfo_odds.cierre_consenso({"x": [-110, 100], "y": [105, -125]})
    assert abs(a) >= 100 and abs(b) >= 100


def test_intercambios_fuera_del_consenso():
    assert bfo_odds._INTERCAMBIOS.search("Kalshi $55 Bonus")
    assert bfo_odds._INTERCAMBIOS.search("Polymarket")
    assert not bfo_odds._INTERCAMBIOS.search("FanDuel")


def test_incremental_y_solo_despues_del_modelo():
    peleas = pd.DataFrame([
        {"date": "2026-03-28", "event": "Viejo", "fighter_a": "A", "fighter_b": "B"},
        {"date": "2026-04-04", "event": "Nuevo", "fighter_a": "C", "fighter_b": "D"},
        {"date": "2026-04-04", "event": "Nuevo", "fighter_a": "E", "fighter_b": "F"},
    ])
    hechas = pd.DataFrame([{"date": "2026-04-04", "fighter_a": "D", "fighter_b": "C"}])
    p = WR.pendientes(peleas, hechas, "2026-03-28")
    # La del día del corte la vio el modelo; C-D ya está (en cualquier orden).
    assert p["fighter_a"].tolist() == ["E"]
    assert len(WR.pendientes(peleas, pd.DataFrame(), "2026-03-28")) == 2
