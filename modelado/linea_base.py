"""Línea base fuera de muestra. Ejecutar con python -m modelado.linea_base."""
from __future__ import annotations

import argparse
from contextlib import redirect_stdout
import sys

import numpy as np
import pandas as pd
from sklearn.metrics import accuracy_score, brier_score_loss, log_loss, roc_auc_score

import config as C
from modelado import backtest_metodo as metodo, backtest_valor as valor
from modelado.train_model import ventana, xgb_metodo
from src.features import columnas_disponibles, probabilidades_metodo


ODDS_GANADOR = ["odds_a", "odds_b"]
PRIMER_CORTE = 2021


def validar_pares(df):
    a = df.iloc[::2].reset_index(drop=True)
    b = df.iloc[1::2].reset_index(drop=True)
    if (len(a) != len(b) or not a.date.equals(b.date)
            or not a.fighter_a.equals(b.fighter_b) or not a.fighter_b.equals(b.fighter_a)
            or not a.method.fillna("").equals(b.method.fillna(""))
            or not a.y.isin([0, 1]).all() or not np.array_equal(a.y, 1 - b.y)):
        raise SystemExit("features.csv debe contener pares espejo adyacentes y coherentes.")
    claves = {(r.date, frozenset((r.fighter_a, r.fighter_b))) for r in a.itertuples()}
    if len(claves) != len(a):
        raise SystemExit("features.csv contiene peleas duplicadas además de sus espejos.")


def mercado(df, columnas, minimo=1.0):
    cuotas = df[columnas].to_numpy(dtype=float)
    ausentes = ~np.isfinite(cuotas).all(axis=1)
    formato = ~ausentes & (np.abs(cuotas) < 100).any(axis=1)
    magnitud = np.abs(cuotas)
    brutas = np.where(cuotas < 0, magnitud, 100) / (magnitud + 100)
    suma = brutas.sum(axis=1)
    completas = ~(ausentes | formato)
    sin_margen = completas & (suma <= 1)
    margen_bajo = completas & (suma > 1) & (suma < minimo)
    validas = completas & (suma > 1) & (suma >= minimo)
    q = np.full_like(brutas, np.nan)
    q[validas] = brutas[validas] / suma[validas, None]
    conteo = pd.DataFrame({"Año": df.anio, "Válidas": validas, "Incompletas": ausentes,
                           "Formato inválido": formato, "Suma ≤ 1": sin_margen,
                           "1 < suma < 1,05": margen_bajo})
    return q, conteo


def tabla(titulo, columnas, filas):
    def celda(x):
        if isinstance(x, (float, np.floating)):
            return f"{x:.4f}" if np.isfinite(x) else "—"
        return str(x)

    print(f"\n### {titulo}\n")
    for fila in [columnas, ["---"] * len(columnas), *filas]:
        print("| " + " | ".join(map(celda, fila)) + " |")


def promedio(filas):
    valores = pd.DataFrame([f[1:] for f in filas])
    return ["Promedio", int(valores[0].sum()), *valores.iloc[:, 1:].mean()]


def calibracion(y, p):
    tramo = np.searchsorted(np.arange(1, 10) / 10, p, side="right")
    filas, ece = [], 0.0
    for i in range(10):
        m = tramo == i
        n = int(m.sum())
        media, real = (p[m].mean(), y[m].mean()) if n else (np.nan, np.nan)
        if n:
            ece += n / len(y) * abs(media - real)
        intervalo = f"[{i / 10:.1f}, {(i + 1) / 10:.1f}" + ("]" if i == 9 else ")")
        filas.append([intervalo, n, media, real])
    return filas, ece if len(y) else np.nan


def binaria(y, p):
    if not len(y):
        return [np.nan] * 5
    auc = roc_auc_score(y, p) if np.unique(y).size == 2 else np.nan
    return [log_loss(y, p, labels=[0, 1]), brier_score_loss(y, p),
            accuracy_score(y, p >= 0.5), auc, calibracion(y, p)[1]]


def ganador(df, anios):
    q, conteo = mercado(df, ODDS_GANADOR)
    validas = np.isfinite(q[:, 0])
    mezcladas = valor.agregar_calibrado(df.loc[validas])
    mezcla = mezcladas.p_calibrado.reindex(df.index).to_numpy()
    con_mezcla = np.isfinite(mezcla)
    modelo = df.p_modelo.to_numpy(dtype=float)
    y = df.y.to_numpy()
    columnas = ["Año", "N", "Log loss", "Brier", "Accuracy", "AUC", "ECE"]
    grupos = [
        ("Ganador · modelo, todas las peleas", np.ones(len(df), dtype=bool), modelo),
        ("Ganador · modelo, muestra de mercado", validas, modelo),
        ("Ganador · mercado sin margen", validas, q[:, 0]),
        ("Ganador · mezcla modelo + mercado", con_mezcla, mezcla),
    ]
    # Si algún año no alcanza el mínimo del calibrador, se muestra su comparativa pareada.
    if (validas & ~con_mezcla & df.anio.isin(anios)).any():
        grupos.extend([
            ("Ganador · modelo, muestra de mezcla", con_mezcla, modelo),
            ("Ganador · mercado, muestra de mezcla", con_mezcla, q[:, 0]),
        ])
    for titulo, muestra, p in grupos:
        filas = []
        for anio in anios:
            m = muestra & (df.anio == anio)
            filas.append([anio, int(m.sum()), *binaria(y[m], p[m])])
        tabla(titulo, columnas, [*filas, promedio(filas)])
        m = muestra & df.anio.isin(anios)
        tramos, ece = calibracion(y[m], p[m])
        tabla(f"Calibración agrupada · {titulo} (ECE {ece:.4f})",
              ["Tramo P(gana A)", "N", "Prob. media", "Tasa real"], tramos)
    return conteo


def perdida(y, p):
    if not len(y):
        return np.nan
    p = p.astype(float)
    return log_loss(y, p / p.sum(axis=1, keepdims=True), labels=np.arange(p.shape[1]))


def metodos(df, d6, anios):
    q, conteo = mercado(d6, metodo.COL_ODDS, metodo.MIN_SOBRERREDONDEO)
    validas = np.isfinite(q).all(axis=1)
    p6 = d6[[f"p_{c}" for c in metodo.CLASES]].to_numpy()
    y6 = d6.y6.to_numpy()
    cols = columnas_disponibles(df, con_oposicion=False, con_corto=False)
    clases = {c: i for i, c in enumerate(C.METHOD_CLASSES)}
    todas, mercado3, mercado6 = [], [], []
    for anio in anios:
        train = ventana(df, f"{anio - 1}-12-31")
        train = train[train.method.isin(clases)]
        y_train = train.method.map(clases)
        model = xgb_metodo().fit(train[cols], y_train)
        actual = d6.anio == anio
        test = d6.loc[actual]
        y = test.method.map(clases).to_numpy()
        p = probabilidades_metodo(model, test, cols)
        tasas = np.bincount(y_train, minlength=len(clases)) / len(train)
        base = np.broadcast_to(tasas, p.shape)
        todas.append([anio, len(test), perdida(y, p), perdida(y, base)])

        m = actual & validas
        en_test = validas[actual]
        q6 = q[m]
        q3 = q6[:, :3] + q6[:, 3:]
        prev = (d6.anio < anio) & validas
        mezcla6 = np.nan
        mezcla3 = np.nan
        if prev.sum() >= 800 and m.any():
            pesos = metodo.ajustar_pool(q[prev], p6[prev], y6[prev])
            pool = metodo.aplicar_pool(q6, p6[m], pesos)
            mezcla6 = perdida(y6[m], pool)
            mezcla3 = perdida(y[en_test], pool[:, :3] + pool[:, 3:])
        mercado3.append([anio, int(m.sum()), perdida(y[en_test], p[en_test]),
                         perdida(y[en_test], base[en_test]), perdida(y[en_test], q3), mezcla3])
        mercado6.append([anio, int(m.sum()), perdida(y6[m], p6[m]),
                         perdida(y6[m], q6), mezcla6])

    tabla("Método · tres clases, todas las peleas etiquetadas",
          ["Año", "N", "Log loss modelo", "Log loss tasas base"], [*todas, promedio(todas)])
    tabla("Método · tres clases, muestra de mercado",
          ["Año", "N", "Log loss modelo", "Log loss tasas base", "Log loss mercado",
           "Log loss mezcla"], [*mercado3, promedio(mercado3)])
    tabla("Método · seis resultados, muestra de mercado",
          ["Año", "N", "Log loss modelo", "Log loss mercado", "Log loss mezcla"],
          [*mercado6, promedio(mercado6)])
    return conteo


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--rapido", action="store_true", help="evalúa dos años")
    args = parser.parse_args()

    # Leer el CSV físico evita que el acceso a SQLite abra un diario de escritura.
    df = pd.read_csv(C.FEATURES_CSV, parse_dates=["date"])
    validar_pares(df)
    anios = sorted(int(a) for a in df.date.dt.year.unique() if a >= PRIMER_CORTE)
    if args.rapido:
        anios = anios[:2]
    if len(anios) < (2 if args.rapido else 5):
        raise SystemExit("Historial insuficiente para el número de cortes requerido.")
    df = df[df.date.dt.year <= anios[-1]]

    # Los cortes previos al primero evaluado solo alimentan los calibradores.
    with redirect_stdout(sys.stderr):
        d = valor.predicciones_walk_forward(df, valor.PRIMER_ANIO)
        d6 = metodo.predicciones_walk_forward(metodo.etiquetar6(df), metodo.PRIMER_ANIO)
    if set(anios) - set(d.anio) or set(anios) - set(d6.anio):
        raise SystemExit("Faltan predicciones de ganador o método para algún corte solicitado.")
    print(f"Cortes evaluados {' / '.join(map(str, anios))}. "
          f"Última pelea del período {df.date.max():%Y-%m-%d}.")
    conteos = [("ganador", ganador(df=d, anios=anios)), ("método", metodos(df, d6, anios))]
    for nombre, conteo in conteos:
        por_anio = conteo.groupby("Año").sum().reindex(anios)
        filas = [[anio, *fila] for anio, fila in por_anio.iterrows()]
        tabla(f"Control de cuotas · {nombre}", ["Año", *por_anio.columns],
              [*filas, ["Total", *por_anio.sum()]])


if __name__ == "__main__":
    main()
