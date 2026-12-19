"""Experimento pre-registrado: features simétricas (Paquete S) para el modelo de MÉTODO.

Compara, en memoria y sin tocar producción ni models/:
  - BASE   : columnas_disponibles(df, con_oposicion=False, con_corto=False)
  - BASE+S : BASE + Paquete S (9 features simétricas estrictamente pre-pelea)

Protocolo idéntico a modelado/linea_base.py:
  - Cortes anuales 2021–2026, ventana móvil de 5 años hasta el 31-12 anterior.
  - Entrenamiento con ambas orientaciones (sin balanceo de clases), mismos
    hiperparámetros de xgb_metodo() y semilla base (C.RANDOM_STATE = 42),
    más verificación de ruido en 3 semillas.
  - Evaluación sobre una fila por pelea promediando las dos orientaciones
    (pelea y espejo, manteniendo invariantes las columnas simétricas).

Uso:
    py -3 -m modelado.experimento_metodo_simetricas
"""
from __future__ import annotations

from bisect import bisect_left
import re

import numpy as np
import pandas as pd
from sklearn.metrics import accuracy_score, log_loss, roc_auc_score

import config as C
from modelado.linea_base import PRIMER_CORTE, perdida, validar_pares
from modelado.train_model import ventana, xgb_metodo
from src import control_stats, oposicion, storage as DB
from src.features import COLUMNAS_SIMETRICAS, columnas_disponibles
from src.fighter_names import canonical_key


SEMILLAS = (C.RANDOM_STATE, 7, 123)

PESO_DIVISION_LBS = {
    "Women's Strawweight": 115.0,
    "Flyweight": 125.0,
    "Women's Flyweight": 125.0,
    "Bantamweight": 135.0,
    "Women's Bantamweight": 135.0,
    "Featherweight": 145.0,
    "Women's Featherweight": 145.0,
    "Lightweight": 155.0,
    "Welterweight": 170.0,
    "Middleweight": 185.0,
    "Light Heavyweight": 205.0,
    "Heavyweight": 265.0,
}

# Paquete S fijado antes de medir (sin variantes ni selección posterior).
COLS_PAQUETE_S = [
    "kd_rate_sum",         # kd_per15(A) + kd_per15(B), control_stats (< estricto)
    "ko_infl_sum",         # ko_infl(A) + ko_infl(B), oposicion últimas 5 (< estricto)
    "sub_threat_sum",      # sub_per15(A) + sub_per15(B), ufcstats_fight_stats (< estricto)
    "sub_infl_sum",        # sub_infl(A) + sub_infl(B), oposicion últimas 5 (< estricto)
    "finish_index_sum",    # a_finishes_b + b_finishes_a, ufcstats_fights (< estricto)
    "ko_recibido_sum",     # ko_recibido(A) + ko_recibido(B), oposicion últimas 5 (< estricto)
    "peso_division_lbs",   # límite de la división en libras (pre-pelea)
    "es_femenina",         # 1 si división femenina, 0 si masculina (pre-pelea)
    "es_5_asaltos",        # 1 si pactada a 5 asaltos (título o estelar, pre-pelea)
]


# --------------------------------------------------------------------------- #
# Índices auxiliares estrictamente < fecha (sin leakage)
# --------------------------------------------------------------------------- #
def _duracion_min(ronda, tiempo) -> float:
    try:
        rnd = int(float(ronda or 0))
    except (TypeError, ValueError):
        rnd = 0
    m = re.match(r"(\d{1,2}):(\d{2})", str(tiempo or ""))
    seg = int(m.group(1)) * 60 + int(m.group(2)) if m else 0
    if rnd <= 0:
        return 15.0
    return float(np.clip((rnd - 1) * 5.0 + (seg / 60.0 if seg else 5.0), 0.5, 25.0))


def _indice_sub_per15() -> dict[str, dict]:
    """Sumas acumuladas de sub_att y minutos por peleador (lookup con < estricto).

    No usamos R_avg_SUB_ATT / B_avg_SUB_ATT de kaggle_ufc.csv porque una auditoría
    sobre debutantes (0 peleas UFC previas) demostró fuga del futuro/pelea actual
    (media 0,83 cuando el debut acaba en SUB vs 0,51 en U-DEC; ej. Bia Mesquita 3,2).
    """
    stats = DB.read_csv(C.DATA_PROCESSED / "ufcstats_fight_stats.csv")
    stats["date"] = pd.to_datetime(stats["date"], errors="coerce")
    stats = stats.dropna(subset=["date", "fighter", "fight_url"]).copy()
    stats["fighter_key"] = stats["fighter"].map(canonical_key)
    stats = stats.drop_duplicates(subset=["fight_url", "fighter_key"])

    fights = DB.read_csv(C.DATA_PROCESSED / "ufcstats_fights.csv")
    cols = [c for c in ("fight_url", "round", "time") if c in fights.columns]
    stats = stats.merge(fights[cols].drop_duplicates("fight_url"), on="fight_url", how="left")
    stats["dur_min"] = [_duracion_min(r, t) for r, t in zip(stats.get("round"), stats.get("time"))]
    stats["sub_att"] = pd.to_numeric(stats["sub_att"], errors="coerce").fillna(0.0)

    idx = {}
    for fk, g in stats.groupby("fighter_key"):
        g = g.sort_values("date")
        idx[fk] = {
            "fechas": g["date"].values,
            "dur": np.concatenate([[0.0], g["dur_min"].cumsum().values]),
            "sub": np.concatenate([[0.0], g["sub_att"].cumsum().values]),
        }
    return idx


def _sub_per15_previo(idx: dict[str, dict], nombre: str, fecha) -> float:
    d = idx.get(canonical_key(nombre))
    if not d:
        return 0.0
    n = int(np.searchsorted(d["fechas"], np.datetime64(pd.Timestamp(fecha)), side="left"))
    if n <= 0:
        return 0.0
    mins = max(float(d["dur"][n]), 1.0)
    return float(d["sub"][n]) / mins * 15.0


def _norm_metodo(raw) -> str:
    m = str(raw).upper()
    if "SUB" in m:
        return "Submission"
    if "KO" in m or "TKO" in m:
        return "KO/TKO"
    return "Decision"


def _indice_tasas_carrera() -> dict[str, dict]:
    """Contadores acumulados de victorias por KO/Sub y derrotas finalizadas (< estricto).

    Se calcula desde ufcstats_fights.csv (desde 1994) para reconstruir
    win_ko_rate, win_sub_rate y lost_by_finish_rate sin constantes fijas ni fuga.
    """
    fights = DB.read_csv(C.DATA_PROCESSED / "ufcstats_fights.csv")
    fights["date"] = pd.to_datetime(fights["date"], errors="coerce")
    fights = fights.dropna(subset=["date", "fighter_a", "fighter_b"]).sort_values("date")

    hist: dict[str, list] = {}
    for r in fights.itertuples(index=False):
        a = canonical_key(r.fighter_a)
        b = canonical_key(r.fighter_b)
        if not a or not b:
            continue
        gan = canonical_key(r.winner) if pd.notna(r.winner) else ""
        if gan not in (a, b):
            continue
        met = _norm_metodo(r.method)
        for yo in (a, b):
            gano = 1 if gan == yo else 0
            perdio = 1 - gano
            ko_w = 1 if (gano and met == "KO/TKO") else 0
            sub_w = 1 if (gano and met == "Submission") else 0
            fin_l = 1 if (perdio and met != "Decision") else 0
            hist.setdefault(yo, []).append((r.date, gano, perdio, ko_w, sub_w, fin_l))

    idx = {}
    for fk, lst in hist.items():
        lst.sort(key=lambda t: t[0])
        idx[fk] = {
            "fechas": [t[0] for t in lst],
            "wins": np.concatenate([[0], np.cumsum([t[1] for t in lst])]),
            "losses": np.concatenate([[0], np.cumsum([t[2] for t in lst])]),
            "ko_w": np.concatenate([[0], np.cumsum([t[3] for t in lst])]),
            "sub_w": np.concatenate([[0], np.cumsum([t[4] for t in lst])]),
            "fin_l": np.concatenate([[0], np.cumsum([t[5] for t in lst])]),
        }
    return idx


def _tasas_carrera_previas(idx: dict[str, dict], nombre: str, fecha) -> tuple[float, float, float]:
    d = idx.get(canonical_key(nombre))
    if not d:
        return 0.0, 0.0, 0.0
    n = bisect_left(d["fechas"], pd.Timestamp(fecha))
    if n <= 0:
        return 0.0, 0.0, 0.0
    wins = int(d["wins"][n])
    losses = int(d["losses"][n])
    win_ko = float(d["ko_w"][n]) / wins if wins > 0 else 0.0
    win_sub = float(d["sub_w"][n]) / wins if wins > 0 else 0.0
    lost_fin = float(d["fin_l"][n]) / losses if losses > 0 else 0.0
    return win_ko, win_sub, lost_fin


# --------------------------------------------------------------------------- #
# Construcción del Paquete S sobre features.csv (solo en memoria)
# --------------------------------------------------------------------------- #
def agregar_paquete_s(df: pd.DataFrame) -> pd.DataFrame:
    """Agrega las 9 features simétricas del Paquete S respetando la simetría A<->B."""
    kag = DB.read_csv(C.DATA_RAW / "kaggle_ufc.csv", parse_dates=["date"])
    kag = kag.dropna(subset=["date", "R_fighter", "B_fighter", "Winner"])
    kag = kag[kag["Winner"].isin(["Red", "Blue"])].copy()

    # Mapa pre-pelea por clave de pelea (date, frozenset({A, B})) para empatar ambas orientaciones.
    meta_kag = {}
    for r in kag.itertuples(index=False):
        wc = str(r.weight_class)
        if wc in PESO_DIVISION_LBS:
            peso = PESO_DIVISION_LBS[wc]
        else:
            peso = (float(r.R_Weight_lbs) + float(r.B_Weight_lbs)) / 2.0
        fem = 1.0 if str(r.gender).upper() == "FEMALE" else 0.0
        cinco = 1.0 if int(r.no_of_rounds) == 5 else 0.0
        clave = (r.date, r.R_fighter, r.B_fighter)
        meta_kag[clave] = (peso, fem, cinco)
        meta_kag[(r.date, r.B_fighter, r.R_fighter)] = (peso, fem, cinco)

    idx_sub = _indice_sub_per15()
    idx_car = _indice_tasas_carrera()

    # Se calcula una sola vez por pelea (filas pares) y se replica a su fila espejo.
    pares = df.iloc[::2].reset_index(drop=True)
    vals = {c: np.empty(len(pares), dtype=float) for c in COLS_PAQUETE_S}

    faltantes_meta = 0
    for i, r in enumerate(pares.itertuples(index=False)):
        a, b, fecha = r.fighter_a, r.fighter_b, r.date

        kd_a = control_stats.stats_previas(a, fecha)["kd_per15"]
        kd_b = control_stats.stats_previas(b, fecha)["kd_per15"]
        vals["kd_rate_sum"][i] = kd_a + kd_b

        op_a = oposicion.resumen(a, fecha)
        op_b = oposicion.resumen(b, fecha)
        vals["ko_infl_sum"][i] = op_a["ko_infl"] + op_b["ko_infl"]
        vals["sub_infl_sum"][i] = op_a["sub_infl"] + op_b["sub_infl"]
        vals["ko_recibido_sum"][i] = op_a["ko_recibido"] + op_b["ko_recibido"]

        sub_a = _sub_per15_previo(idx_sub, a, fecha)
        sub_b = _sub_per15_previo(idx_sub, b, fecha)
        vals["sub_threat_sum"][i] = sub_a + sub_b

        ko_a, sb_a, lf_a = _tasas_carrera_previas(idx_car, a, fecha)
        ko_b, sb_b, lf_b = _tasas_carrera_previas(idx_car, b, fecha)
        a_fin_b = (ko_a + sb_a) * lf_b
        b_fin_a = (ko_b + sb_b) * lf_a
        vals["finish_index_sum"][i] = a_fin_b + b_fin_a

        meta = meta_kag.get((fecha, a, b))
        if meta is None:
            faltantes_meta += 1
            meta = (np.nan, np.nan, np.nan)
        vals["peso_division_lbs"][i], vals["es_femenina"][i], vals["es_5_asaltos"][i] = meta

    if faltantes_meta:
        raise SystemExit(f"Faltan metadatos pre-pelea en {faltantes_meta} combates.")

    out = df.copy()
    for c in COLS_PAQUETE_S:
        # Cada pelea ocupa dos filas adyacentes (directa y espejo) con el mismo valor simétrico.
        out[c] = np.repeat(vals[c], 2)
    return out


# --------------------------------------------------------------------------- #
# Predicción invariante al orden A/B y evaluación walk-forward
# --------------------------------------------------------------------------- #
def espejo_con_simetricas(X: pd.DataFrame, cols: list[str], simetricas: set[str]) -> pd.DataFrame:
    """Niega solo las columnas antisimétricas; deja intactas las simétricas."""
    Xm = X[cols].copy()
    for c in cols:
        if c not in simetricas:
            Xm[c] = -Xm[c]
    return Xm


def predecir_metodo_simetrico(model, X: pd.DataFrame, cols: list[str], simetricas: set[str]) -> np.ndarray:
    p = model.predict_proba(X[cols])
    p_esp = model.predict_proba(espejo_con_simetricas(X, cols, simetricas))
    pm = (p + p_esp) / 2.0
    return pm / pm.sum(axis=1, keepdims=True)


def metricas_corte(y: np.ndarray, p: np.ndarray, tasas_base: np.ndarray) -> dict:
    base = np.broadcast_to(tasas_base, p.shape)
    ll = perdida(y, p)
    ll_base = perdida(y, base)

    # AUC "termina vs decisión": clase 2 = Decision; 0 y 1 = finalización.
    y_fin = (y != 2).astype(int)
    p_fin = p[:, 0] + p[:, 1]
    auc_fin = roc_auc_score(y_fin, p_fin) if np.unique(y_fin).size == 2 else np.nan

    # AUC "KO vs sumisión" restringida a peleas finalizadas (y in {0, 1}).
    m_fin = y != 2
    y_ko = (y[m_fin] == 0).astype(int)
    denom = np.clip(p[m_fin, 0] + p[m_fin, 1], 1e-12, None)
    p_ko_cond = p[m_fin, 0] / denom
    auc_kosub = roc_auc_score(y_ko, p_ko_cond) if np.unique(y_ko).size == 2 else np.nan

    acc = accuracy_score(y, np.argmax(p, axis=1))
    cal = {}
    for idx, nombre in enumerate(C.METHOD_CLASSES):
        cal[nombre] = (float(p[:, idx].mean()), float((y == idx).mean()))
    return {
        "n": int(len(y)),
        "n_fin": int(m_fin.sum()),
        "ll": float(ll),
        "ll_base": float(ll_base),
        "auc_fin": float(auc_fin),
        "auc_kosub": float(auc_kosub),
        "acc": float(acc),
        "cal": cal,
    }


def correr_walk_forward(df: pd.DataFrame, anios: list[int], cols: list[str],
                        simetricas: set[str], semilla: int) -> tuple[list[dict], dict]:
    clases = {c: i for i, c in enumerate(C.METHOD_CLASSES)}
    f0 = df.iloc[::2].copy()
    filas = []
    ys_all, ps_all = [], []

    for anio in anios:
        train = ventana(df, f"{anio - 1}-12-31")
        train = train[train["method"].isin(clases)]
        y_train = train["method"].map(clases)

        model = xgb_metodo()
        model.set_params(random_state=semilla)
        model.fit(train[cols], y_train)

        test = f0[(f0["date"].dt.year == anio) & f0["method"].isin(clases)]
        y = test["method"].map(clases).to_numpy()
        p = predecir_metodo_simetrico(model, test, cols, simetricas)
        tasas = np.bincount(y_train, minlength=len(clases)) / len(train)

        m = metricas_corte(y, p, tasas)
        m["anio"] = anio
        filas.append(m)
        ys_all.append(y)
        ps_all.append(p)

    y_cat = np.concatenate(ys_all)
    p_cat = np.concatenate(ps_all, axis=0)
    cal_agrupada = {
        nombre: (float(p_cat[:, idx].mean()), float((y_cat == idx).mean()))
        for idx, nombre in enumerate(C.METHOD_CLASSES)
    }
    return filas, cal_agrupada


def resumen_promedio(filas: list[dict]) -> dict:
    return {
        "n": sum(r["n"] for r in filas),
        "n_fin": sum(r["n_fin"] for r in filas),
        "ll": float(np.mean([r["ll"] for r in filas])),
        "ll_base": float(np.mean([r["ll_base"] for r in filas])),
        "auc_fin": float(np.mean([r["auc_fin"] for r in filas])),
        "auc_kosub": float(np.mean([r["auc_kosub"] for r in filas])),
        "acc": float(np.mean([r["acc"] for r in filas])),
    }


def evaluar_criterio(base_filas: list[dict], s_filas: list[dict]) -> dict:
    gana_ll = sum(s["ll"] < b["ll"] for b, s in zip(base_filas, s_filas))
    gana_auc_fin = sum(s["auc_fin"] > b["auc_fin"] for b, s in zip(base_filas, s_filas))
    gana_auc_ks = sum(s["auc_kosub"] > b["auc_kosub"] for b, s in zip(base_filas, s_filas))
    gana_acc = sum(s["acc"] > b["acc"] for b, s in zip(base_filas, s_filas))

    pb = resumen_promedio(base_filas)
    ps = resumen_promedio(s_filas)
    cumple_ll = gana_ll >= 5
    cumple_auc = (ps["auc_fin"] >= pb["auc_fin"]) and (ps["auc_kosub"] >= pb["auc_kosub"])
    return {
        "gana_ll": gana_ll,
        "gana_auc_fin": gana_auc_fin,
        "gana_auc_kosub": gana_auc_ks,
        "gana_acc": gana_acc,
        "prom_base": pb,
        "prom_s": ps,
        "cumple_ll": cumple_ll,
        "cumple_auc": cumple_auc,
        "adopta": cumple_ll and cumple_auc,
    }


def imprimir_tabla(titulo: str, columnas: list[str], filas: list[list]) -> None:
    def celda(x):
        if isinstance(x, (float, np.floating)):
            return f"{x:.4f}" if np.isfinite(x) else "—"
        return str(x)

    print(f"\n### {titulo}\n")
    for fila in [columnas, ["---"] * len(columnas), *filas]:
        print("| " + " | ".join(map(celda, fila)) + " |")


def main() -> None:
    df = DB.read_csv(C.FEATURES_CSV, parse_dates=["date"])
    validar_pares(df)
    anios = sorted(int(a) for a in df["date"].dt.year.unique() if a >= PRIMER_CORTE)
    if len(anios) < 6:
        raise SystemExit(f"Se esperaban 6 cortes desde {PRIMER_CORTE}, encontrados: {anios}")

    df_s = agregar_paquete_s(df)

    # Comprobación de simetría exacta en todos los pares espejo.
    a_pares = df_s.iloc[::2].reset_index(drop=True)
    b_pares = df_s.iloc[1::2].reset_index(drop=True)
    for c in COLS_PAQUETE_S:
        if not np.allclose(a_pares[c].to_numpy(), b_pares[c].to_numpy(), equal_nan=True):
            raise SystemExit(f"La columna simétrica {c} difiere entre pelea y espejo.")

    cols_base = columnas_disponibles(df, con_oposicion=False, con_corto=False)
    cols_s = cols_base + COLS_PAQUETE_S
    sim_base = set(COLUMNAS_SIMETRICAS)
    sim_s = set(COLUMNAS_SIMETRICAS) | set(COLS_PAQUETE_S)

    print(f"Cortes evaluados: {' / '.join(map(str, anios))} "
          f"(última pelea: {df['date'].max():%Y-%m-%d})")
    print(f"Features BASE ({len(cols_base)}): {cols_base}")
    print(f"Features Paquete S ({len(COLS_PAQUETE_S)}): {COLS_PAQUETE_S}")

    # Corrida principal (semilla de producción: C.RANDOM_STATE = 42)
    base_42, cal_base_42 = correr_walk_forward(df_s, anios, cols_base, sim_base, C.RANDOM_STATE)
    s_42, cal_s_42 = correr_walk_forward(df_s, anios, cols_s, sim_s, C.RANDOM_STATE)
    ev_42 = evaluar_criterio(base_42, s_42)

    # Tabla principal por corte
    filas_ll = []
    for b, s in zip(base_42, s_42):
        filas_ll.append([
            b["anio"], b["n"], b["ll_base"], b["ll"], s["ll"], s["ll"] - b["ll"],
            b["auc_fin"], s["auc_fin"], b["auc_kosub"], s["auc_kosub"],
            b["acc"], s["acc"],
        ])
    pb, ps = ev_42["prom_base"], ev_42["prom_s"]
    filas_ll.append([
        "Promedio", pb["n"], pb["ll_base"], pb["ll"], ps["ll"], ps["ll"] - pb["ll"],
        pb["auc_fin"], ps["auc_fin"], pb["auc_kosub"], ps["auc_kosub"],
        pb["acc"], ps["acc"],
    ])
    filas_ll.append([
        "Cortes gana S", f"{len(anios)}", "—", "—", f"{ev_42['gana_ll']}/{len(anios)}", "—",
        "—", f"{ev_42['gana_auc_fin']}/{len(anios)}", "—", f"{ev_42['gana_auc_kosub']}/{len(anios)}",
        "—", f"{ev_42['gana_acc']}/{len(anios)}",
    ])
    imprimir_tabla(
        f"Comparativa BASE vs BASE+S por corte (semilla {C.RANDOM_STATE})",
        ["Año", "N", "LL base", "LL BASE", "LL BASE+S", "ΔLL (S-B)",
         "AUC fin B", "AUC fin S", "AUC KO/Sub B", "AUC KO/Sub S", "Acc B", "Acc S"],
        filas_ll,
    )

    # Calibración por corte y agrupada (dice vs ocurre)
    filas_cal = []
    for b, s in zip(base_42, s_42):
        fila = [b["anio"], b["n"]]
        for cls in C.METHOD_CLASSES:
            db_c, oc_c = b["cal"][cls]
            ds_c, _ = s["cal"][cls]
            fila.extend([db_c, ds_c, oc_c])
        filas_cal.append(fila)
    fila_ag = ["Agrupado", pb["n"]]
    for cls in C.METHOD_CLASSES:
        db_c, oc_c = cal_base_42[cls]
        ds_c, _ = cal_s_42[cls]
        fila_ag.extend([db_c, ds_c, oc_c])
    filas_cal.append(fila_ag)
    imprimir_tabla(
        f"Calibración por clase: dice vs ocurre (semilla {C.RANDOM_STATE})",
        ["Año", "N",
         "KO BASE", "KO S", "KO real",
         "Sub BASE", "Sub S", "Sub real",
         "Dec BASE", "Dec S", "Dec real"],
        filas_cal,
    )

    # Ruido en 3 semillas
    filas_sem = []
    for sem in SEMILLAS:
        if sem == C.RANDOM_STATE:
            ev = ev_42
        else:
            b_f, _ = correr_walk_forward(df_s, anios, cols_base, sim_base, sem)
            s_f, _ = correr_walk_forward(df_s, anios, cols_s, sim_s, sem)
            ev = evaluar_criterio(b_f, s_f)
        b_p, s_p = ev["prom_base"], ev["prom_s"]
        filas_sem.append([
            sem, b_p["ll"], s_p["ll"], s_p["ll"] - b_p["ll"], f"{ev['gana_ll']}/{len(anios)}",
            b_p["auc_fin"], s_p["auc_fin"], b_p["auc_kosub"], s_p["auc_kosub"],
            b_p["acc"], s_p["acc"], "SÍ" if ev["adopta"] else "NO",
        ])
    imprimir_tabla(
        "Verificación de ruido entre semillas (promedios 2021–2026)",
        ["Semilla", "LL BASE", "LL BASE+S", "ΔLL", "Cortes LL",
         "AUC fin B", "AUC fin S", "AUC KO/Sub B", "AUC KO/Sub S",
         "Acc B", "Acc S", "Cumple criterio"],
        filas_sem,
    )

    veredicto = "ADOPTAR" if ev_42["adopta"] else "NO FUNCIONÓ"
    print(f"\nVEREDICTO (semilla {C.RANDOM_STATE}): {veredicto}")
    print(f"  - Cortes donde S gana en log loss : {ev_42['gana_ll']}/{len(anios)} (requiere >= 5)")
    print(f"  - Δ AUC termina vs decisión (prom): {ps['auc_fin'] - pb['auc_fin']:+.4f} (requiere >= 0)")
    print(f"  - Δ AUC KO vs sumisión (prom)     : {ps['auc_kosub'] - pb['auc_kosub']:+.4f} (requiere >= 0)")


if __name__ == "__main__":
    main()
