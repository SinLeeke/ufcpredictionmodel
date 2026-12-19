"""
modelado/walkforward_reciente.py
Extiende el historial fuera de muestra (walkforward_valor.csv, que termina en el
corte de Kaggle) a las carteleras UFC posteriores que ya están en la base.

Cada pelea se predice como el día del evento, con la receta de src/corte.py y
modelado/backtest_carteleras.py, sin sus TRES fugas conocidas:
  1. ORIENTACIÓN: A = esquina roja si se conoce, si no el orden alfabético;
     nunca el orden de UFCStats/ESPN, que pone al ganador primero.
  2. ELO / STATS: todo recortado a la fecha del evento con `<` estricto
     (corte.ficha_a_fecha, corte.elo_a_fecha, oposición y reemplazos a la fecha).
  3. MODELO: el de producción, que entrena hasta el final de features.csv. Solo
     entran eventos POSTERIORES a esa fecha: nunca vio ninguna de estas peleas.

Las cuotas son las de cierre de BestFightOdds (página de cada evento, caché en
disco): la mediana entre casas, y solo si los dos lados suman entre 1,02 y 1,10
como un mercado real. El resultado se lee al final, solo para la columna `y`.

Escribe walkforward_reciente.csv (mismas columnas que walkforward_valor.csv más
las seis de método de walkforward_metodo.csv). No toca ningún .pkl ni la tabla
de Kaggle. Incremental: solo predice las peleas que la tabla todavía no tiene.

Uso:
    python -m modelado.walkforward_reciente
"""
from __future__ import annotations

import warnings

import numpy as np
import pandas as pd

warnings.filterwarnings("ignore")

import config as C
from src import bfo_odds, corte, oposicion, reemplazos, storage as DB, value
from src.features import columnas_disponibles, probabilidad_ganador
from src.fighter_names import canonical_key
from src.ufcstats_ingest import features_pelea

TABLA = C.DATA_PROCESSED / "walkforward_reciente.csv"
VALOR = C.DATA_PROCESSED / "walkforward_valor.csv"
SUMA_MIN, SUMA_MAX = 1.02, 1.10
METODO6 = ["p_A_KO", "p_A_SUB", "p_A_DEC", "p_B_KO", "p_B_SUB", "p_B_DEC"]


def cuota_sana(ca, cb) -> bool:
    """Los dos lados suman lo que suma un mercado de verdad (margen de 2-10%).
    Menos que eso es la mejor cuota de varias casas o un dato roto (las de
    Kaggle 2025 sumaban menos de 1 y daban +63% de ROI falso)."""
    if ca is None or cb is None or not (np.isfinite(ca) and np.isfinite(cb)) or ca == 0 or cb == 0:
        return False
    return SUMA_MIN <= bfo_odds.prob_implicita(ca) + bfo_odds.prob_implicita(cb) <= SUMA_MAX


def _par(a: str, b: str) -> frozenset:
    return frozenset((canonical_key(a), canonical_key(b)))


def indice_cuotas(archivo: dict) -> list[tuple[pd.Timestamp, frozenset, str, tuple | None]]:
    """[(fecha, par, nombre_a_bfo, consenso)] de todas las peleas del archivo."""
    out = []
    for e in archivo.values():
        for p in e["peleas"]:
            out.append((pd.Timestamp(e["fecha"]), _par(p["a"], p["b"]), p["a"],
                        bfo_odds.cierre_consenso(p["casas"])))
    return out


def cuotas_pelea(indice, a: str, b: str, fecha) -> tuple[tuple | None, str]:
    """
    ((cuota_a, cuota_b) orientadas a `a`, motivo). ±1 día porque BFO fecha en
    hora de EE.UU. Cruce por nombre EXACTO (canonical_key): los parecidos
    causaron los dos bugs más caros del proyecto.
    """
    fecha, par = pd.Timestamp(fecha), _par(a, b)
    hits = [(n, c) for f, p, n, c in indice if p == par and abs((f - fecha).days) <= 1]
    con = [(n, c) for n, c in hits if c is not None]
    if not con:
        return None, "sin_cuota"
    nombre_a, (ca, cb) = con[0]
    if canonical_key(nombre_a) != canonical_key(a):
        ca, cb = cb, ca
    if not cuota_sana(ca, cb):
        return None, "descartada"
    return (ca, cb), "ok"


def pendientes(peleas: pd.DataFrame, hechas: pd.DataFrame, fin_modelo) -> pd.DataFrame:
    """Peleas posteriores al entrenamiento del modelo que la tabla todavía no tiene."""
    p = peleas[pd.to_datetime(peleas["date"]) > pd.Timestamp(fin_modelo)]
    ya = {(str(d)[:10], _par(a, b)) for d, a, b in
          zip(hechas.get("date", []), hechas.get("fighter_a", []), hechas.get("fighter_b", []))}
    nuevas = [(str(d)[:10], _par(a, b)) not in ya for d, a, b in
              zip(p["date"], p["fighter_a"], p["fighter_b"])]
    return p[nuevas]


def fila(r, modelo, m6, indice, kaggle: dict | None = None) -> tuple[dict | None, str]:
    """
    La predicción de una pelea como el día del evento, o (None, motivo). `r` es
    una fila de ufcstats_fights. El ganador solo se mira al final, para `y`.
    """
    fecha = pd.Timestamp(r.date).normalize()
    a, b = corte.orientar(r.fighter_a, r.fighter_b, fecha, kaggle)
    sa, _ = corte.ficha_a_fecha(a, fecha)
    sb, _ = corte.ficha_a_fecha(b, fecha)
    if sa is None or sb is None:
        return None, "sin_ficha"
    feat = features_pelea(sa, sb, corte.elo_a_fecha(sa["name"], fecha),
                          corte.elo_a_fecha(sb["name"], fecha))
    feat.update(oposicion.features(sa["name"], sb["name"], fecha))
    feat.update(reemplazos.features(sa["name"], sb["name"], fecha))
    X = pd.DataFrame([feat])
    out = {**feat, "date": fecha.strftime("%Y-%m-%d"), "fighter_a": a, "fighter_b": b,
           "p_modelo": float(probabilidad_ganador(modelo, X, columnas_disponibles(X))[0]),
           "anio": fecha.year}
    if m6 is not None and m6[0] is not None and all(c in X for c in m6[1]):
        out.update(zip(METODO6, map(float, value._p6_simetrica(m6[0], X, m6[1]))))
    cuotas, motivo = cuotas_pelea(indice, a, b, fecha)
    out["odds_a"], out["odds_b"] = cuotas if cuotas else (np.nan, np.nan)
    out["_cuota"] = motivo

    # Recién acá el resultado. Empate o sin resultado: no hay `y` que medir.
    ganador = str(r.winner).strip() if pd.notna(r.winner) else ""
    if canonical_key(ganador) not in (canonical_key(a), canonical_key(b)):
        return None, "sin_ganador"
    out["y"] = int(canonical_key(ganador) == canonical_key(a))
    out["method"] = r.method
    return out, "ok"


def _metricas(y, p) -> tuple[float, float, float]:
    from sklearn.metrics import log_loss, roc_auc_score
    y, p = np.asarray(y), np.clip(np.asarray(p, float), 1e-6, 1 - 1e-6)
    return float(((p > 0.5) == y).mean()), float(roc_auc_score(y, p)), float(log_loss(y, p))


def resumen(nuevas: pd.DataFrame, valor: pd.DataFrame, motivos: dict) -> dict:
    """Imprime y devuelve los números del período nuevo (toda la tabla reciente)."""
    from modelado.backtest_valor import agregar_calibrado
    print("=" * 78)
    print("  WALK-FORWARD RECIENTE (carteleras posteriores al corte del modelo)")
    print("=" * 78)
    n = len(nuevas)
    con = nuevas.dropna(subset=["odds_a", "odds_b"])
    print(f"  Carteleras: {nuevas['date'].nunique()} | peleas: {n} "
          f"({nuevas['date'].min()} a {nuevas['date'].max()})")
    print(f"  Con cuota sana: {len(con)} ({len(con) / max(n, 1):.0%}) | motivos: {motivos}")
    print(f"  Victorias de la columna A: {nuevas['y'].mean():.1%} (debe rondar 50%)")
    m = {"n": n, "con_cuota": len(con), "col_a": float(nuevas["y"].mean())}
    acc, auc, ll = _metricas(nuevas["y"], nuevas["p_modelo"])
    print(f"  {'MODELO (todas)':24} acierto {acc:.1%}  AUC {auc:.3f}  log loss {ll:.4f}")
    m["modelo"] = (acc, auc, ll)
    if len(con) >= 20:
        base = valor.dropna(subset=["odds_a", "odds_b", "p_modelo"])
        cal = agregar_calibrado(pd.concat([base, con], ignore_index=True))
        cal = cal.iloc[len(base):]
        pkl = value.cargar_calibrador()
        p_pkl = [value.combinar(pm, pk, pkl) for pm, pk in zip(cal["p_modelo"], cal["p_mercado"])]
        for etq, p in (("modelo (con cuota)", cal["p_modelo"]), ("mercado", cal["p_mercado"]),
                       ("mezcla walk-forward", cal["p_calibrado"]), ("mezcla pkl actual", p_pkl)):
            acc, auc, ll = _metricas(cal["y"], p)
            m[etq] = (acc, auc, ll)
            print(f"  {etq.upper():24} acierto {acc:.1%}  AUC {auc:.3f}  log loss {ll:.4f}")
    acc, auc = m["modelo"][0], m["modelo"][1]
    if acc > 0.75 or auc > 0.80:
        print("  [!] Número demasiado bueno: hay una fuga. No exportes.")
    return m


def main() -> int:
    fin = DB.read_csv(C.FEATURES_CSV, usecols=["date"], parse_dates=["date"])["date"].max()
    peleas = DB.read_csv(C.DATA_PROCESSED / "ufcstats_fights.csv")
    peleas = peleas.dropna(subset=["date", "fighter_a", "fighter_b"])
    hechas = DB.read_csv(TABLA) if DB.exists(TABLA) else pd.DataFrame()
    todo = pendientes(peleas, hechas, fin)
    print(f"  Modelo de producción entrenado hasta {fin:%Y-%m-%d}. Peleas nuevas: {len(todo)}")

    motivos: dict[str, int] = {}
    if not todo.empty:
        from src.model import load_models
        modelo = load_models()[0]
        m6 = value.cargar_modelo_metodo()
        fechas = pd.to_datetime(todo["date"])
        hoy = pd.Timestamp.now().normalize()
        archivo = bfo_odds.archivo_eventos(fechas.min() - pd.Timedelta(days=1),
                                           fechas.max() + pd.Timedelta(days=1),
                                           cerrado_hasta=hoy - pd.Timedelta(days=1))
        indice = indice_cuotas(archivo)
        kaggle = corte._kaggle()
        filas = []
        for (fecha, evento), grupo in todo.groupby(["date", "event"], sort=True):
            antes = len(filas)
            for r in grupo.itertuples(index=False):
                f, motivo = fila(r, modelo, m6, indice, kaggle)
                motivo = f"cuota_{f['_cuota']}" if f is not None else motivo
                motivos[motivo] = motivos.get(motivo, 0) + 1
                if f is not None:
                    filas.append(f)
            print(f"    {fecha}  {evento[:48]:48} {len(filas) - antes:>3} peleas")
        if filas:
            columnas = list(DB.read_csv(VALOR).columns) + METODO6
            nuevas = pd.DataFrame(filas).reindex(columns=columnas)
            hechas = pd.concat([hechas, nuevas], ignore_index=True) if not hechas.empty else nuevas
            DB.to_csv(hechas.sort_values("date", kind="stable"), TABLA, index=False)
            print(f"  [ok] {len(nuevas)} filas nuevas -> {TABLA.name} ({len(hechas)} en total)")

    if hechas.empty:
        print("  No hay carteleras posteriores al corte del modelo.")
        return 0
    m = resumen(hechas, DB.read_csv(VALOR), motivos)
    return 1 if m["modelo"][0] > 0.75 or m["modelo"][1] > 0.80 else 0


if __name__ == "__main__":
    raise SystemExit(main())
