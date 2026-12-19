"""Exporta una cartelera histórica y sus fichas desde la copia SQLite local."""

import argparse
import json
import os
import re
import sqlite3
from collections import Counter, defaultdict
from datetime import date, datetime, timezone
from math import isfinite

import pandas as pd

import config as C
from modelado.backtest_valor import agregar_calibrado
from src import card, control_stats, oposicion, reemplazos, storage as DB, ufcstats_ingest, value
from src.bfo_odds import cuotas_de
from src.cuotas import consenso as cuotas_consenso, cruce
from src.features import EloSystem, columnas_disponibles, probabilidad_ganador
from src.fighter_names import canonical_key
from src.odds import prob_sin_vig
from src.ufcstats_ingest import _emparejar
from webui.catalogo import CLAVES as DIVISIONES_CLAVES
from webui.paises import ISO2
from webui.parlay import TIERS


SALIDA = C.ROOT / "prototipos" / "datos"
METODOS = {"ko_tko": "KO", "sumision": "SUB", "decision": "DEC"}
PROBABILIDADES = {"modelo": "p_modelo", "mercado_sin_margen": "p_mercado",
                 "mezcla": "p_calibrado"}
ESTADISTICAS = {
    "golpes_significativos_por_minuto": ("sig_landed", "minutos", False, False),
    "golpes_recibidos_por_minuto": ("opp_sig_landed", "minutos", False, False),
    "precision_golpeo_pct": ("sig_landed", "sig_att", True, False),
    "defensa_golpeo_pct": ("opp_sig_landed", "opp_sig_att", True, True),
    "derribos_por_minuto": ("td_landed", "minutos", False, False),
    "precision_derribos_pct": ("td_landed", "td_att", True, False),
    "defensa_derribos_pct": ("opp_td_landed", "opp_td_att", True, True),
    "intentos_sumision_por_minuto": ("sub_att", "minutos", False, False),
}


def clave_pelea(fecha, a, b):
    return fecha, *sorted((canonical_key(a), canonical_key(b)))


def id_peleador(nombre, division):
    slug = canonical_key(nombre).replace(" ", "-")
    # UFCStats guarda dos fichas de Bruno Silva y usa el mismo nombre en pelea.
    if slug == "bruno-silva" and division in {"Bantamweight", "Flyweight", "Middleweight"}:
        grupo = "middleweight" if division == "Middleweight" else "flyweight"
        return f"{slug}-{grupo}"
    return slug


def normalizar_division(texto):
    limpio = disponible(texto)
    if not limpio:
        return None
    s = str(limpio).strip()
    if s in DIVISIONES_CLAVES:
        return DIVISIONES_CLAVES[s]
    sin_sufijo = re.sub(r"\s+(?:Interim|Title|Bout)$", "", s, flags=re.I).strip()
    return DIVISIONES_CLAVES.get(sin_sufijo, sin_sufijo)


def disponible(valor):
    return valor if pd.notna(valor) and valor != "" else None


def numero(valor):
    return float(valor) if pd.notna(valor) and isfinite(valor) else None


def par_prob(valor):
    p = numero(valor)
    return {"a": p, "b": 1.0 - p} if p is not None else None


def armar_pelea(id_a, id_b, division, es_titulo, p_modelo, p_mercado=None, p_mezcla=None,
                probabilidades_metodo=None, margen_incertidumbre=None,
                cuotas_americanas=None, resultado=None):
    return {
        "id_a": id_a,
        "id_b": id_b,
        "division": division,
        "es_titulo": es_titulo,
        "probabilidades": {
            "modelo": par_prob(p_modelo),
            "mercado_sin_margen": par_prob(p_mercado),
            "mezcla": par_prob(p_mezcla),
        },
        "probabilidades_metodo": probabilidades_metodo,
        "margen_incertidumbre": margen_incertidumbre,
        "cuotas_americanas": cuotas_americanas,
        "resultado": resultado,
    }


def leer_peleas():
    peleas = DB.read_csv(C.DATA_PROCESSED / "ufcstats_fights.csv")
    peleas = peleas.dropna(subset=["date", "fighter_a", "fighter_b"])
    return list(peleas.sort_values("date", kind="stable").itertuples(index=False))


def leer_walkforward(*nombres):
    """
    Concatena tablas walk-forward sin repetir peleas (gana la primera). La de
    Kaggle termina en su corte; walkforward_reciente.csv sigue con las carteleras
    posteriores (modelado/walkforward_reciente.py), con la misma orientación A/B.
    """
    tablas = [DB.read_csv(C.DATA_PROCESSED / n) for n in nombres if DB.exists(C.DATA_PROCESSED / n)]
    v = pd.concat(tablas, ignore_index=True)
    repetida = pd.Series([clave_pelea(d, a, b) for d, a, b in
                          zip(v.date, v.fighter_a, v.fighter_b)]).duplicated()
    return v[~repetida.values].reset_index(drop=True)


WALKFORWARD = ("walkforward_valor.csv", "walkforward_reciente.csv")


def construir_evento(peleas, kaggle, carteleras):
    por_pelea = {clave_pelea(p.date, p.fighter_a, p.fighter_b): p for p in peleas}
    valor = leer_walkforward(*WALKFORWARD)
    grupos = defaultdict(dict)
    for p in valor[valor.p_modelo.notna()].itertuples(index=False):
        clave = clave_pelea(p.date, p.fighter_a, p.fighter_b)
        fuente = por_pelea.get(clave)
        if fuente:
            grupos[p.date, fuente.event][clave] = p
    fecha, nombre = max(evento for evento, grupo in grupos.items() if len(grupo) >= 10)

    calibrables = valor[valor.date.le(fecha)].dropna(subset=["odds_a", "odds_b", "p_modelo"])
    calibradas = {
        clave_pelea(p.date, p.fighter_a, p.fighter_b): p
        for p in agregar_calibrado(calibrables).itertuples(index=False)
        if p.date == fecha
    }
    metodos = {
        clave_pelea(p.date, p.fighter_a, p.fighter_b): p
        for p in leer_walkforward("walkforward_metodo.csv", WALKFORWARD[1]).itertuples(index=False)
        if p.date == fecha
    }
    grupo = grupos[fecha, nombre]
    _, cartelera = carteleras.get((fecha, nombre), ("", []))
    orden = {p["fight_url"]: i for i, p in enumerate(reversed(cartelera))}
    claves = list(grupo)
    if all(por_pelea[clave].fight_url in orden for clave in claves):
        claves.sort(key=lambda clave: orden[por_pelea[clave].fight_url])

    filas, lugares = [], set()
    for clave in claves:
        p, real = grupo[clave], por_pelea[clave]
        a, b = p.fighter_a, p.fighter_b
        division = real.weight_class
        calibrada, metodo, meta = calibradas.get(clave), metodos.get(clave), kaggle.get(clave)
        if meta and disponible(meta.location):
            lugares.add(meta.location)
        lados = ("A", "B")
        if metodo and canonical_key(metodo.fighter_a) != canonical_key(a):
            lados = ("B", "A")
        probabilidades_metodo = {
            lado: {etiqueta: numero(getattr(metodo, f"p_{origen}_{columna}", None))
                   for etiqueta, columna in METODOS.items()}
            for lado, origen in zip(("a", "b"), lados)
        }
        # Las mismas cuotas con que se calculó el mercado de la fila; si no, BFO por peleador.
        cuotas = ((p.odds_a, p.odds_b) if pd.notna(p.odds_a) and pd.notna(p.odds_b)
                  else cuotas_de(a, b, fecha))
        ganador = disponible(real.winner)
        filas.append(armar_pelea(
            id_a=id_peleador(a, division),
            id_b=id_peleador(b, division),
            division=division,
            es_titulo=bool(meta.title_bout) if meta and pd.notna(meta.title_bout) else None,
            p_modelo=getattr(p, "p_modelo", None),
            p_mercado=getattr(calibrada, "p_mercado", None),
            p_mezcla=getattr(calibrada, "p_calibrado", None),
            probabilidades_metodo=probabilidades_metodo,
            margen_incertidumbre=None,
            cuotas_americanas=dict(zip(("a", "b"), cuotas)) if cuotas else None,
            resultado={"ganador": id_peleador(ganador, division) if ganador else None,
                       "metodo": disponible(real.method), "asalto": asalto(real)},
        ))
    return {"nombre": nombre, "fecha": fecha,
            "lugar": next(iter(lugares)) if len(lugares) == 1 else None, "peleas": filas}


def asalto(pelea):
    return int(pelea.round) if pd.notna(pelea.round) and pelea.round > 0 else None


def acumular_historial(peleas, fecha, kaggle, incluir_fecha=False):
    historial, ratings = defaultdict(list), defaultdict(list)
    nombres, divisiones = {}, {}
    elo = EloSystem()
    for p in peleas:
        if p.date > fecha:
            break
        wc = p.weight_class
        a, b = (id_peleador(n, wc) for n in (p.fighter_a, p.fighter_b))
        nombres.update({a: p.fighter_a, b: p.fighter_b})
        divisiones.update({a: wc, b: wc})
        if not incluir_fecha and p.date == fecha:
            continue
        ganador = id_peleador(p.winner, wc) if pd.notna(p.winner) else None
        meta = kaggle.get(clave_pelea(p.date, p.fighter_a, p.fighter_b))
        empate = p.method == "Decision" or (meta is not None and meta.Winner == "Draw")
        for yo, rival, nombre in ((a, b, p.fighter_b), (b, a, p.fighter_a)):
            resultado = ("G" if ganador == yo else "P") if ganador else ("E" if empate else "NC")
            historial[yo].append({
                "fecha": p.date, "rival": nombre, "rival_id": rival,
                "resultado": resultado, "metodo": disponible(p.method), "asalto": asalto(p),
            })
        if ganador in (a, b):
            perdedor = b if ganador == a else a
            elo.update(ganador, perdedor, wc, p.method in {"KO/TKO", "Submission"})
            for yo in (a, b):
                ratings[yo].append({"fecha": p.date, "valor": round(elo.get(yo, wc), 2),
                                    "division": wc})
    return historial, ratings, nombres, divisiones


def _cargar_stats_emparejadas():
    stats = DB.read_csv(C.DATA_PROCESSED / "ufcstats_fight_stats.csv")
    return _emparejar(stats[stats.groupby("fight_url").fighter.transform("size").eq(2)])


def preparar_stats(peleas, fecha, emparejadas=None, incluir_fecha=False):
    duraciones = []
    for p in peleas:
        fuera = p.date > fecha if incluir_fecha else p.date >= fecha
        if fuera or not asalto(p) or not disponible(p.time):
            continue
        minutos, segundos = map(int, p.time.split(":"))
        duracion = 5 * (p.round - 1) + minutos + segundos / 60
        if duracion > 0:
            duraciones.append((p.fight_url, duracion, p.weight_class))
    tiempos = pd.DataFrame(duraciones, columns=["fight_url", "minutos", "division"])
    base = _cargar_stats_emparejadas() if emparejadas is None else emparejadas
    mask = base.date.le(fecha) if incluir_fecha else base.date.lt(fecha)
    stats = base[mask].merge(tiempos, on="fight_url")
    stats["id"] = [id_peleador(r.fighter, r.division) for r in stats.itertuples(index=False)]
    return stats


def _indice_nombres_peleas(peleas):
    """Mapa clave canónica -> nombre único en ufcstats_fights (omite claves ambiguas)."""
    por_clave = defaultdict(set)
    for p in peleas:
        for nombre in (p.fighter_a, p.fighter_b):
            por_clave[canonical_key(nombre)].add(nombre)
    return {clave: next(iter(nombres)) for clave, nombres in por_clave.items() if len(nombres) == 1}


def _resolver_peleador(nombre, rival, resolver, nombres_en_peleas=None):
    """Resuelve a (nombre_base, ficha_id) por match exacto; nunca adivina homónimos."""
    r = resolver(nombre, rival)
    if r.motivo is None and r.id and r.nombre:
        return r.nombre, r.id
    if r.motivo == "no_calza" and nombres_en_peleas:
        encontrado = nombres_en_peleas.get(canonical_key(nombre))
        if encontrado:
            return encontrado, None
    return None, None


def tasas(stats):
    salida = {}
    for clave, (numerador, denominador, porcentaje, defensa) in ESTADISTICAS.items():
        filas = stats.dropna(subset=[numerador, denominador])
        total = filas[denominador].sum()
        valor = filas[numerador].sum() / total if total > 0 else None
        if valor is not None:
            valor = (1 - valor) if defensa else valor
            valor = round(float(valor * (100 if porcentaje else 1)), 4)
        salida[clave] = valor
    return salida


def _cargar_referencias_perfiles():
    bio = defaultdict(list)
    bio_por_id = {}
    for p in DB.read_csv(C.DATA_PROCESSED / "ufcstats_bio.csv").itertuples(index=False):
        bio[canonical_key(p.name)].append(p)
        m = re.fullmatch(r"https?://ufcstats\.com/fighter-details/([a-f0-9]{16})",
                         str(getattr(p, "fighter_url", "")))
        if m:
            bio_por_id[m[1]] = p
    paises = DB.read_json(C.DATA_RAW / "paises_peleadores.json")
    pais_por_nombre = defaultdict(set)
    for p in paises["atletas"].values():
        if p.get("codigo") in ISO2 and p.get("atleta"):
            pais_por_nombre[canonical_key(p["atleta"])].add(p["codigo"])
    return bio, bio_por_id, paises, pais_por_nombre


def _pais_de(nombre, bio, bio_por_id, paises, pais_por_nombre, ficha_id=None, respaldo=None):
    clave = canonical_key(nombre)
    bios = bio[clave]
    codigo = None
    fid = ficha_id or (bios[0].fighter_url.rsplit("/", 1)[-1] if len(bios) == 1 else None)
    if fid:
        pais = paises["fichas"].get(fid) or paises["atletas"].get(
            paises["vinculos"].get(fid), {})
        if canonical_key(pais.get("atleta", "")) == clave and pais.get("codigo") in ISO2:
            codigo = pais["codigo"]
    if codigo is None and len(bios) <= 1 and len(pais_por_nombre[clave]) == 1:
        codigo = next(iter(pais_por_nombre[clave]))
    if codigo is None and respaldo in ISO2:
        codigo = respaldo
    return codigo


def _construir_perfil(
    id_,
    nombre,
    wc,
    fecha,
    historial,
    ratings,
    stats,
    tasas_division,
    bio,
    bio_por_id,
    paises,
    pais_por_nombre,
    ficha_id=None,
    pais_respaldo=None,
):
    clave = canonical_key(nombre)
    bios = bio[clave]
    b = bio_por_id.get(ficha_id) if ficha_id else (bios[0] if len(bios) == 1 else None)
    if b is None and len(bios) == 1:
        b = bios[0]
    codigo = _pais_de(nombre, bio, bio_por_id, paises, pais_por_nombre,
                      ficha_id=ficha_id, respaldo=pais_respaldo)
    partidos = historial[id_]
    cuenta = Counter(p["resultado"] for p in partidos)
    corte = date.fromisoformat(fecha)
    nac = disponible(getattr(b, "dob", None))
    nacimiento = date.fromisoformat(nac) if nac else None
    edad = None
    if nacimiento and nacimiento <= corte:
        antes_del_cumple = (corte.month, corte.day) < (nacimiento.month, nacimiento.day)
        edad = corte.year - nacimiento.year - antes_del_cumple
    sub = stats[stats.id.eq(id_) & stats.division.eq(wc)] if wc else stats[stats.id.eq(id_)]
    if sub.empty:
        sub = stats[stats.id.eq(id_)]
    propias = tasas(sub)
    comparacion = tasas_division.get(wc) or {}
    if not comparacion and not sub.empty:
        comparacion = tasas_division.get(sub["division"].iloc[-1], {})
    return {
        "id": id_,
        "nombre": nombre,
        "division": wc or None,
        "record": {campo: cuenta[s] for campo, s in
                   zip(("ganadas", "perdidas", "empates"), "GPE")},
        "pais": codigo,
        "apodo": disponible(getattr(b, "nickname", None)),
        "edad": edad,
        "estatura_cm": numero(getattr(b, "height_cm", None)) or None,
        "alcance_cm": numero(getattr(b, "reach_cm", None)) or None,
        "guardia": disponible(getattr(b, "stance", None)),
        "elo": ratings[id_],
        "ultimas_peleas": partidos[-5:][::-1],
        "estadisticas": {k: {"peleador": v, "promedio_division": comparacion.get(k)}
                         for k, v in propias.items()},
        "debutante": len(partidos) == 0,
    }


def crear_perfiles(
    evento,
    peleas,
    kaggle,
    carteleras,
    emparejadas=None,
    referencias=None,
):
    # Pasada 1: corte estricto al día de la cartelera analizada (solo para perfiles de evento.json).
    fecha = evento["fecha"]
    historial, ratings, nombres, _ = acumular_historial(peleas, fecha, kaggle)
    bio, bio_por_id, paises, pais_por_nombre = (
        _cargar_referencias_perfiles() if referencias is None else referencias
    )

    stats = preparar_stats(peleas, fecha, emparejadas=emparejadas)
    tasas_division = {wc: tasas(datos) for wc, datos in stats.groupby("division")}
    seleccionados = {}
    for p in peleas:
        if (p.date, p.event) == (fecha, evento["nombre"]):
            for nombre in (p.fighter_a, p.fighter_b):
                seleccionados[id_peleador(nombre, p.weight_class)] = p.weight_class
    perfiles = [
        _construir_perfil(
            id_, nombres[id_], wc, fecha, historial, ratings, stats, tasas_division,
            bio, bio_por_id, paises, pais_por_nombre,
        )
        for id_, wc in sorted(seleccionados.items())
    ]

    # Pasada 2: historial completo hasta la última fecha en la base para buscador, Peleadores y fichas cortas.
    fecha_actual = max((p.date for p in peleas), default=fecha)
    historial_actual, _, nombres_actual, divisiones_actual = acumular_historial(
        peleas, fecha_actual, kaggle, incluir_fecha=True
    )

    def ficha(id_, division):
        nombre = nombres_actual[id_]
        cuenta = Counter(p["resultado"] for p in historial_actual[id_])
        return {
            "id": id_,
            "nombre": nombre,
            "division": division,
            "record": {campo: cuenta[s] for campo, s in
                       zip(("ganadas", "perdidas", "empates"), "GPE")},
            "pais": _pais_de(nombre, bio, bio_por_id, paises, pais_por_nombre),
        }

    activos = {id_peleador(nombre, p.weight_class)
               for p in peleas if "2023-01-01" <= p.date <= fecha_actual
               for nombre in (p.fighter_a, p.fighter_b)}
    eventos = sorted({(p.date, p.event) for p in peleas if p.date <= fecha}, reverse=True)[:30]
    eventos_busqueda = []
    for dia, nombre in eventos:
        url, _ = carteleras.get((dia, nombre), ("", []))
        id_evento = url.rsplit("/", 1)[-1] if url else dia + "-" + canonical_key(nombre).replace(" ", "-")
        eventos_busqueda.append({"id": id_evento, "nombre": nombre, "fecha": dia})
    buscador = {
        "peleadores": [ficha(id_, divisiones_actual[id_]) for id_ in sorted(activos)],
        "eventos": eventos_busqueda,
    }
    return perfiles, buscador


def agregar_perfiles_proximos(
    perfiles,
    oficial,
    peleas,
    kaggle,
    resolver=cruce.resolver,
    emparejadas=None,
    referencias=None,
    nombres_en_peleas=None,
):
    """Agrega a perfiles los peleadores resueltos de todas las próximas carteleras sin duplicar."""
    bio, bio_por_id, paises, pais_por_nombre = (
        _cargar_referencias_perfiles() if referencias is None else referencias
    )
    indice_peleas = _indice_nombres_peleas(peleas) if nombres_en_peleas is None else nombres_en_peleas
    existentes = {p["id"] for p in perfiles}
    por_fecha = defaultdict(list)

    for e in (oficial.get("eventos") or {}).get("proximos") or []:
        estelar = (e.get("inicio") or {}).get("estelar")
        fecha = iso_epoch(estelar)[:10] if estelar else date.today().isoformat()
        for p in e.get("peleas") or []:
            wc = normalizar_division(p.get("peso")) or ""
            for nombre, rival, pais_of in (
                (p["a"], p["b"], p.get("pais_a")),
                (p["b"], p["a"], p.get("pais_b")),
            ):
                nombre_res, fid = _resolver_peleador(nombre, rival, resolver, indice_peleas)
                if not nombre_res:
                    continue
                id_ = id_peleador(nombre_res, wc)
                if id_ in existentes:
                    continue
                existentes.add(id_)
                por_fecha[fecha].append((id_, nombre_res, fid, wc, (pais_of or {}).get("codigo")))

    if not por_fecha:
        return perfiles

    base_stats = _cargar_stats_emparejadas() if emparejadas is None else emparejadas
    nuevos = []
    for fecha, candidatos in sorted(por_fecha.items()):
        historial, ratings, _, divisiones = acumular_historial(peleas, fecha, kaggle)
        stats = preparar_stats(peleas, fecha, emparejadas=base_stats)
        tasas_division = {div: tasas(datos) for div, datos in stats.groupby("division")}
        for id_, nombre, fid, wc, pais_respaldo in candidatos:
            division = wc or divisiones.get(id_) or ""
            nuevos.append(
                _construir_perfil(
                    id_, nombre, division, fecha, historial, ratings, stats, tasas_division,
                    bio, bio_por_id, paises, pais_por_nombre,
                    ficha_id=fid, pais_respaldo=pais_respaldo,
                )
            )
    nuevos.sort(key=lambda p: p["id"])
    return [*perfiles, *nuevos]


def iso_epoch(segundos):
    if segundos is None:
        return None
    return datetime.fromtimestamp(segundos, timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")


def acierto(p, ganador, id_a, id_b):
    # Sin probabilidad o sin ganador (empate, sin resultado) no hay acierto que contar.
    if p is None or ganador not in (id_a, id_b):
        return None
    return (p > 0.5) == (ganador == id_a)


def racha_vigente(resultados):
    n = 0
    for r in reversed(resultados):
        if r != "G":
            break
        n += 1
    return n


def media(valores):
    return round(sum(valores) / len(valores), 4) if valores else None


def leer_cuotas_proximas():
    """Últimas cotizaciones públicas (solo BFO y The Odds API, nunca Betano) por pelea_id."""
    try:
        with DB.connect() as con:
            existe = con.execute(
                "SELECT 1 FROM sqlite_master WHERE type='table' AND name='cuotas_historial'"
            ).fetchone()
            if not existe:
                return {}
            filas = con.execute(
                """SELECT h.pelea_id, h.contenido FROM cuotas_historial h
                   JOIN (SELECT pelea_id, fuente, casa, MAX(timestamp) AS ts
                         FROM cuotas_historial WHERE fuente IN ('bfo', 'odds_api')
                         GROUP BY pelea_id, fuente, casa) u
                     ON h.pelea_id=u.pelea_id AND h.fuente=u.fuente
                    AND h.casa=u.casa AND h.timestamp=u.ts"""
            ).fetchall()
    except sqlite3.Error:
        return {}
    por_pelea = defaultdict(list)
    for pid, contenido in filas:
        por_pelea[pid].append(json.loads(contenido))
    return por_pelea


def cargar_contexto_prediccion():
    winner_model, _ = card._load_models()
    method6_model, method6_cols = value.cargar_modelo_metodo()
    calibrador = value.cargar_calibrador()
    hist = ufcstats_ingest._emparejar(ufcstats_ingest.cargar()).sort_values("date")
    hist["clave"] = hist["fighter"].map(canonical_key)
    hist_por_clave = {clave: grupo for clave, grupo in hist.groupby("clave")}
    bio_por_id = {}
    bio_csv = C.DATA_PROCESSED / "ufcstats_bio.csv"
    if DB.exists(bio_csv):
        bio_df = DB.read_csv(bio_csv)
        bio_df["dob"] = pd.to_datetime(bio_df["dob"], errors="coerce")
        for r in bio_df.itertuples(index=False):
            m = re.fullmatch(r"https?://ufcstats\.com/fighter-details/([a-f0-9]{16})",
                             str(getattr(r, "fighter_url", "")))
            if not m:
                continue
            bio_por_id[m[1]] = {
                "dob": r.dob,
                "height_cm": numero(getattr(r, "height_cm", None)) or 0.0,
                "reach_cm": numero(getattr(r, "reach_cm", None)) or 0.0,
                "stance": disponible(getattr(r, "stance", None)) or "Orthodox",
            }
    elo_df = DB.read_csv(C.ELO_TABLE) if DB.exists(C.ELO_TABLE) else None
    return {
        "winner_model": winner_model,
        "method6_model": method6_model,
        "method6_cols": method6_cols,
        "calibrador": calibrador,
        "hist_por_clave": hist_por_clave,
        "bio_por_id": bio_por_id,
        "elo_df": elo_df,
        "cuotas_por_pelea": leer_cuotas_proximas(),
    }


def _ficha_proxima(resultado, fecha_ref, ctx):
    sub = ctx["hist_por_clave"].get(resultado.clave)
    if sub is None or sub.empty:
        return None
    sub = sub[sub["date"] < fecha_ref]
    if sub.empty:
        return None
    d = ufcstats_ingest._acumulado(sub)
    d["name"] = resultado.nombre
    d["days_since_last_fight"] = float((fecha_ref - sub["date"].max()).days)
    bio = ctx["bio_por_id"].get(resultado.id)
    if bio:
        d["height_cm"] = bio["height_cm"]
        d["reach_cm"] = bio["reach_cm"]
        d["stance"] = bio["stance"]
        if pd.notna(bio["dob"]):
            d["age"] = round((fecha_ref - bio["dob"]).days / 365.25, 1)
    return control_stats.enriquecer(d, fecha_ref)


def _elo_proximo(stats, fecha_ref, elo_df):
    if elo_df is not None:
        elo = card.elo_de_tabla(elo_df, stats["name"], oposicion.ultima_division(stats["name"], fecha_ref))
        if elo is not None:
            return elo
    w, l = float(stats.get("wins", 0)), float(stats.get("losses", 0))
    total = w + l
    if total == 0:
        return C.ELO_BASE
    return C.ELO_BASE + 350 * (w / total - 0.5) + 4 * min(total, 25)


def _cuotas_publicas_proxima(nombre_a, nombre_b, ufc_a, ufc_b, fecha_evento, cuotas_por_pelea):
    """(p_mercado_a, {"a": am_a, "b": am_b}) solo de BFO / The Odds API, nunca Betano."""
    pid = cruce.pelea_id(nombre_a, nombre_b)
    cots = cuotas_por_pelea.get(pid)
    if cots:
        resumen = cuotas_consenso.consenso(cots)
        if resumen:
            invertida = cruce.clave(nombre_a) > cruce.clave(nombre_b)
            lado_a, lado_b = ("b", "a") if invertida else ("a", "b")
            return float(resumen[lado_a]["prob"]), {
                "a": float(resumen[lado_a]["americana"]),
                "b": float(resumen[lado_b]["americana"]),
            }
    if fecha_evento:
        cuotas = cuotas_de(ufc_a, ufc_b, fecha_evento)
        if cuotas:
            return float(prob_sin_vig(cuotas[0], cuotas[1])[0]), {
                "a": float(cuotas[0]), "b": float(cuotas[1]),
            }
    return None, None


def estimar_pelea_proxima(pelea, fecha_evento, ctx, resolver=cruce.resolver):
    """Estima una pelea futura con los modelos entrenados; sin match único devuelve (None, motivo)."""
    if ctx["winner_model"] is None:
        return None, "Modelo entrenado no disponible"
    ra = resolver(pelea["a"], pelea["b"])
    rb = resolver(pelea["b"], pelea["a"])
    for r in (ra, rb):
        if r.motivo == "no_calza":
            return None, "Nombre sin coincidencia exacta"
        if r.motivo == "homonimo" or not r.id:
            return None, "Nombre ambiguo: hay más de un peleador con ese nombre"
    if ra.clave == rb.clave:
        return None, "Pelea sin dos peleadores distintos"

    fecha_ref = pd.Timestamp(fecha_evento) if fecha_evento else pd.Timestamp.now()
    stats_a = _ficha_proxima(ra, fecha_ref, ctx)
    stats_b = _ficha_proxima(rb, fecha_ref, ctx)
    if stats_a is None or stats_b is None:
        return None, "Debutante: sin peleas registradas en UFC"

    elo_a = _elo_proximo(stats_a, fecha_ref, ctx["elo_df"])
    elo_b = _elo_proximo(stats_b, fecha_ref, ctx["elo_df"])
    feat = ufcstats_ingest.features_pelea(stats_a, stats_b, elo_a, elo_b)
    feat.update(oposicion.features(ra.nombre, rb.nombre, fecha_ref))
    feat["reemplazo_diff"] = (
        reemplazos.flag(ra.nombre, fecha_ref, dias=21)
        - reemplazos.flag(rb.nombre, fecha_ref, dias=21)
    )
    X = pd.DataFrame([feat])
    cols = columnas_disponibles(X)
    p_modelo = float(probabilidad_ganador(ctx["winner_model"], X, cols)[0])

    p_mercado, cuotas_am = _cuotas_publicas_proxima(
        pelea["a"], pelea["b"], ra.nombre, rb.nombre, fecha_evento, ctx["cuotas_por_pelea"]
    )
    p_mezcla = (
        float(value.combinar(p_modelo, p_mercado, ctx["calibrador"]))
        if p_mercado is not None and ctx["calibrador"] is not None else None
    )

    probabilidades_metodo = None
    m6, cols6 = ctx["method6_model"], ctx["method6_cols"]
    if m6 is not None and cols6 and all(col in X for col in cols6):
        p6 = value._p6_simetrica(m6, X, cols6)
        probabilidades_metodo = {
            "a": {"ko_tko": float(p6[0]), "sumision": float(p6[1]), "decision": float(p6[2])},
            "b": {"ko_tko": float(p6[3]), "sumision": float(p6[4]), "decision": float(p6[5])},
        }

    division = disponible(pelea.get("peso")) or ""
    division_id = normalizar_division(division) or division
    es_titulo = bool(pelea["titulo"]) if pelea.get("titulo") is not None else False
    estimacion = armar_pelea(
        id_a=id_peleador(ra.nombre, division_id),
        id_b=id_peleador(rb.nombre, division_id),
        division=division,
        es_titulo=es_titulo,
        p_modelo=p_modelo,
        p_mercado=p_mercado,
        p_mezcla=p_mezcla,
        probabilidades_metodo=probabilidades_metodo,
        margen_incertidumbre=None,
        cuotas_americanas=cuotas_am,
        resultado=None,
    )
    return estimacion, None


def exportar_inicio(oficial, estimador=None, resolver=cruce.resolver, nombres_en_peleas=None):
    def evento(e, con_estimacion=False):
        estelar = (e.get("inicio") or {}).get("estelar")
        fecha = iso_epoch(estelar)[:10] if estelar else None
        peleas = []
        for p in e.get("peleas") or []:
            fila = {
                "a": p["a"], "b": p["b"], "division": disponible(p.get("peso")),
                "es_titulo": bool(p["titulo"]) if p.get("titulo") is not None else None,
                "seccion": disponible(p.get("seccion")),
                "rango_a": disponible(p.get("rango_a")), "rango_b": disponible(p.get("rango_b")),
                "pais_a": (p.get("pais_a") or {}).get("codigo"), "pais_b": (p.get("pais_b") or {}).get("codigo"),
            }
            if con_estimacion:
                division_id = normalizar_division(p.get("peso")) or ""
                if resolver is not None:
                    nombre_a, _ = _resolver_peleador(p["a"], p["b"], resolver, nombres_en_peleas)
                    nombre_b, _ = _resolver_peleador(p["b"], p["a"], resolver, nombres_en_peleas)
                else:
                    nombre_a = nombre_b = None
                fila["id_a"] = id_peleador(nombre_a, division_id) if nombre_a else None
                fila["id_b"] = id_peleador(nombre_b, division_id) if nombre_b else None
                est, motivo = estimador(p, fecha) if estimador is not None else (None, "Sin estimador")
                fila["estimacion"] = est
                fila["sin_estimacion"] = None if est is not None else motivo
            peleas.append(fila)
        return {
            "id": e["id"], "nombre": e["nombre"], "titular": disponible(e.get("titular")),
            # La fuente no trae el día local: la fecha sale del epoch del estelar, en UTC.
            "fecha": fecha,
            "lugar": disponible(e.get("lugar")), "inicio_estelar": iso_epoch(estelar),
            # Los eventos recientes vienen sin cartelera: ahí no se sabe si hubo título.
            "hay_titulo": any(p["es_titulo"] for p in peleas) if peleas else None,
            "peleas": peleas,
        }

    eventos = oficial["eventos"]
    return {
        "noticias": [{k: n.get(k) for k in ("id", "titulo", "url", "fecha", "autor")}
                     for n in oficial["noticias"]["notas"]],
        "proximos": [evento(e, con_estimacion=True) for e in eventos["proximos"]],
        "recientes": [evento(e, con_estimacion=False) for e in eventos["recientes"]],
        "consultado": iso_epoch(max(oficial["noticias"]["consultado"], eventos["consultado"])),
    }


def exportar_carteleras(peleas, buscador, valor):
    walkforward = {clave_pelea(r.date, r.fighter_a, r.fighter_b): r
                   for r in valor[valor.p_modelo.notna()].itertuples(index=False)}
    por_evento = defaultdict(list)
    for p in peleas:
        por_evento[p.date, p.event].append(p)
    pasadas = []
    for e in buscador["eventos"]:
        filas = []
        # UFCStats lista la estelar primero; se invierte para ir de la apertura a la estelar.
        for real in reversed(por_evento[e["fecha"], e["nombre"]]):
            wf = walkforward.get(clave_pelea(real.date, real.fighter_a, real.fighter_b))
            # Con walk-forward se respeta su orientación A/B, porque p_modelo es de A.
            a, b = (wf.fighter_a, wf.fighter_b) if wf else (real.fighter_a, real.fighter_b)
            division = real.weight_class
            id_a, id_b = id_peleador(a, division), id_peleador(b, division)
            p_modelo = numero(wf.p_modelo) if wf else None
            p_mercado = None
            if wf and pd.notna(wf.odds_a) and pd.notna(wf.odds_b):
                p_mercado = prob_sin_vig(wf.odds_a, wf.odds_b)[0]
            ganador = id_peleador(real.winner, division) if disponible(real.winner) else None
            filas.append({
                "a": a, "b": b, "id_a": id_a, "id_b": id_b, "division": disponible(division),
                "ganador": ganador, "metodo": disponible(real.method), "asalto": asalto(real),
                "p_modelo_a": p_modelo, "p_mercado_a": p_mercado,
                "acierto_modelo": acierto(p_modelo, ganador, id_a, id_b),
                "acierto_mercado": acierto(p_mercado, ganador, id_a, id_b),
            })
        pasadas.append({**e, "peleas": filas})
    return {"pasadas": pasadas, "proximas": "ver inicio.json → proximos (no se duplica)"}


def rendimiento(filas):
    # Solo filas con modelo y mercado, para que ambos acierten sobre las mismas peleas.
    return {"n": len(filas), "acierto_modelo": media([(f.p_modelo > 0.5) == f.y for f in filas]),
            "acierto_mercado": media([(f.p_mercado > 0.5) == f.y for f in filas])}


def leer_cuotas_y_recursos():
    con = sqlite3.connect(C.SQLITE_DB)
    try:
        cuotas = con.execute(
            "SELECT h.pelea_id, p.a, p.b, h.casa, h.timestamp, h.a_prob FROM cuotas_historial h "
            "JOIN cuotas_peleas p USING (pelea_id) "
            # Solo casas de apuestas: Betano no va a la web y los mercados de predicción no son casas.
            "WHERE h.fuente IN ('bfo', 'odds_api') "
            "ORDER BY h.pelea_id, h.casa, h.timestamp").fetchall()
        recursos = con.execute(
            "SELECT path, mtime_ns FROM _resources WHERE path LIKE 'data/raw/%'").fetchall()
    finally:
        con.close()
    return cuotas, recursos


ETIQUETAS_DATOS = {
    "kaggle_ufc": "Resultados y estadísticas de peleas",
    "bfo_odds": "Cuotas",
    "ufc_oficial": "Noticias y carteleras",
    "rankings_oficiales": "Rankings",
    "reemplazos_wiki": "Reemplazos de último momento (Wikipedia, CC BY-SA)",
}


def resumir_estado_datos(recursos, consultado=None):
    fuentes = {}
    for ruta, mtime in recursos:
        nombre = ruta.removeprefix("data/raw/").rsplit(".", 1)[0]
        etiqueta = (
            "Resultados y estadísticas de peleas"
            if nombre.startswith("ufcstats_")
            else ETIQUETAS_DATOS.get(nombre)
        )
        if etiqueta:
            fuentes[etiqueta] = max(fuentes.get(etiqueta, 0.0), mtime / 1e9)
    if consultado is not None:
        etiqueta = "Noticias y carteleras"
        fuentes[etiqueta] = max(fuentes.get(etiqueta, 0.0), float(consultado))
    return [{"fuente": f, "actualizado": iso_epoch(ts)} for f, ts in sorted(fuentes.items())]


def exportar_barra(
    evento,
    peleas,
    kaggle,
    valor,
    oficial,
    proximos,
):
    corte = evento["fecha"]
    fecha_actual = max((p.date for p in peleas), default=corte)
    rankings = DB.read_json(C.DATA_RAW / "rankings_oficiales.json")
    wiki = DB.read_json(C.DATA_RAW / "reemplazos_wiki.json")

    comparables = valor[valor.p_modelo.notna() & valor.odds_a.notna() & valor.odds_b.notna()].copy()
    comparables["p_mercado"] = [prob_sin_vig(a, b)[0] for a, b in zip(comparables.odds_a, comparables.odds_b)]
    filas = list(comparables.itertuples(index=False))

    historial, ratings, nombres, divisiones = acumular_historial(
        peleas, fecha_actual, kaggle, incluir_fecha=True
    )
    limite = date.fromisoformat(fecha_actual).toordinal() - 730  # sin retirados con racha vieja
    racha = []
    for id_, partidos in historial.items():
        n = racha_vigente([p["resultado"] for p in partidos])
        if n and date.fromisoformat(partidos[-1]["fecha"]).toordinal() >= limite:
            serie = ratings[id_]
            # El Elo es por división: si cambió de peso en esas 3 peleas, la resta no significa nada.
            ultimos = serie[-4:]
            subida = (round(ultimos[-1]["valor"] - ultimos[0]["valor"], 2)
                      if len(ultimos) == 4 and len({r["division"] for r in ultimos}) == 1 else None)
            racha.append({"id": id_, "nombre": nombres[id_], "division": divisiones[id_],
                          "racha": n, "elo_subida": subida})
    racha.sort(key=lambda r: (-r["racha"], r["elo_subida"] is None, -(r["elo_subida"] or 0)))

    def norm(texto):
        return re.sub(r"[^a-z0-9 ]", "", texto.lower())

    reemplazos = [{"evento": clave, "peleador": nombre}
                  for clave, nombres_wiki in wiki.items() for nombre in nombres_wiki
                  if clave == evento["nombre"]
                  or any(e["titular"] and norm(e["titular"]) in norm(clave) for e in proximos)]

    cuotas, recursos = leer_cuotas_y_recursos()
    grupos = defaultdict(list)
    for pelea, a, b, casa, _, prob in cuotas:
        grupos[pelea, a, b, casa].append(prob)
    movimientos = sorted(
        ({"pelea": pelea, "a": a, "b": b, "apertura_a": p[0], "ultima_a": p[-1],
          "cambio_pp": round((p[-1] - p[0]) * 100, 2)}
         for (pelea, a, b, casa), p in grupos.items() if len(p) > 1),
        key=lambda m: -abs(m["cambio_pp"]))[:8]

    consultado = max(oficial["noticias"]["consultado"], oficial["eventos"]["consultado"])
    estado_datos = resumir_estado_datos(recursos, consultado)

    divisiones_rank = rankings["divisiones"]
    return {
        "corte": corte,
        "rendimiento": {
            "ultimo_evento": {"nombre": evento["nombre"], "fecha": corte,
                              **rendimiento([f for f in filas if f.date == corte])},
            "acumulado": {"desde": min(f.date for f in filas), "hasta": corte, **rendimiento(filas)},
        },
        # Puesto 0 = campeón; "IC" marca al interino (mismo criterio que webui/catalogo.py).
        "campeones": [{"division": d["nombre"], "nombre": p["nombre"], "interino": p.get("tipo") == "IC"}
                      for d in divisiones_rank
                      if "Pound-for-Pound" not in d["nombre"] for p in d["peleadores"] if p["puesto"] == 0],
        "rankings_fecha": rankings["fecha"],
        "rankings": [{"division": d["nombre"],
                      "peleadores": [{"puesto": p["puesto"], "nombre": p["nombre"],
                                     "interino": p.get("tipo") == "IC"} for p in d["peleadores"]]}
                     for d in divisiones_rank],
        "en_racha": racha[:10],
        "reemplazos": reemplazos,
        "movimiento_cuotas": movimientos,
        "evidencia": [{"nivel": nivel, "nombre": t["nombre"], "resumen": t["resumen"], "detalle": t["detalle"]}
                      for nivel, t in sorted(TIERS.items(), key=lambda it: it[1]["orden"])],
        "estado_datos": estado_datos,
        # Métricas del README/CLAUDE.md del proyecto, no se recalculan acá.
        "modelo": {"accuracy": 0.669, "auc": 0.726, "brier": 0.211,
                   "nota": "No le gana al mercado; la única ventaja probada es apostar decisiones en el mercado de método."},
    }


# La web pública no nombra fuentes scrapeadas (decisión en .orquestar/cerebro.md); Wikipedia sí se puede.
FUENTES_PRIVADAS = re.compile(r"ufcstats|sherdog|betano|bestfightodds|bfo|kaggle|espn", re.IGNORECASE)


def fuentes_nombradas(objeto):
    """Claves o textos de un JSON público que nombran una fuente privada."""
    if isinstance(objeto, dict):
        return [x for k, v in objeto.items()
                for x in ([k] if FUENTES_PRIVADAS.search(k) else []) + fuentes_nombradas(v)]
    if isinstance(objeto, list):
        return [x for v in objeto for x in fuentes_nombradas(v)]
    return [objeto] if isinstance(objeto, str) and FUENTES_PRIVADAS.search(objeto) else []


def verificar(evento, perfiles, buscador, inicio=None, carteleras=None, barra=None):
    for datos in (evento, perfiles, buscador, inicio, carteleras, barra):
        fugas = fuentes_nombradas(datos)
        assert not fugas, fugas[:5]

    def claves(objeto, obligatorias):
        assert set(obligatorias.split()) <= objeto.keys(), objeto

    def suma(valores):
        assert all(v is not None and 0 <= v <= 1 for v in valores), valores
        assert abs(sum(valores) - 1) <= 0.001, valores

    def fechas(objeto, limite):
        if isinstance(objeto, dict):
            for k, v in objeto.items():
                if k == "fecha":
                    assert date.fromisoformat(v) <= limite, (v, limite)
                fechas(v, limite)
        elif isinstance(objeto, list):
            for v in objeto:
                fechas(v, limite)

    claves(evento, "nombre fecha lugar peleas")
    corte = date.fromisoformat(evento["fecha"])
    ids = {p["id"] for p in perfiles}
    assert len(ids) == len(perfiles)
    assert len(evento["peleas"]) >= 10
    for p in evento["peleas"]:
        claves(p, "id_a id_b division es_titulo probabilidades probabilidades_metodo "
               "margen_incertidumbre cuotas_americanas resultado")
        assert p["id_a"] != p["id_b"] and {p["id_a"], p["id_b"]} <= ids
        claves(p["resultado"], "ganador metodo asalto")
        assert p["resultado"]["ganador"] in (p["id_a"], p["id_b"], None)
        if p["cuotas_americanas"] is not None:
            claves(p["cuotas_americanas"], "a b")
        claves(p["probabilidades"], " ".join(PROBABILIDADES))
        for categoria in PROBABILIDADES:
            prob = p["probabilidades"][categoria]
            claves(prob, "a b")
            suma([prob["a"], prob["b"]])
        metodo = p["probabilidades_metodo"]
        claves(metodo, "a b")
        for lado in ("a", "b"):
            claves(metodo[lado], " ".join(METODOS))
        suma([metodo[lado][k] for lado in ("a", "b") for k in METODOS])

    evento_ids = {p["id_a"] for p in evento["peleas"]} | {p["id_b"] for p in evento["peleas"]}
    corte_proximo = {}
    if inicio is not None:
        for e in inicio["proximos"]:
            if not e.get("fecha"):
                continue
            f_ev = date.fromisoformat(e["fecha"])
            for p in e["peleas"]:
                for pid in (p.get("id_a"), p.get("id_b")):
                    if pid and pid not in evento_ids:
                        corte_proximo.setdefault(pid, f_ev)

    for p in perfiles:
        claves(p, "id nombre apodo pais division record edad estatura_cm alcance_cm guardia "
               "elo ultimas_peleas estadisticas debutante")
        claves(p["record"], "ganadas perdidas empates")
        assert p["pais"] is None or p["pais"] in ISO2
        assert isinstance(p["debutante"], bool)
        assert len(p["ultimas_peleas"]) <= 5
        for anterior in p["ultimas_peleas"]:
            claves(anterior, "fecha rival rival_id resultado metodo asalto")
        for rating in p["elo"]:
            claves(rating, "fecha valor division")
        assert p["estadisticas"].keys() == ESTADISTICAS.keys()
        for estadistica in p["estadisticas"].values():
            claves(estadistica, "peleador promedio_division")
        limite_perfil = corte if p["id"] in evento_ids else corte_proximo.get(p["id"], corte)
        fechas(p, limite_perfil)
    claves(buscador, "peleadores eventos")
    assert len(buscador["eventos"]) == 30
    assert len({e["id"] for e in buscador["eventos"]}) == 30
    assert len({p["id"] for p in buscador["peleadores"]}) == len(buscador["peleadores"])
    for p in buscador["peleadores"]:
        claves(p, "id nombre division record pais")
        claves(p["record"], "ganadas perdidas empates")
        assert p["pais"] is None or p["pais"] in ISO2
    for e in buscador["eventos"]:
        claves(e, "id nombre fecha")
    fechas(buscador, corte)
    if inicio is None:
        return

    def prob(v):
        assert v is None or 0 <= v <= 1, v

    claves(inicio, "noticias proximos recientes consultado")
    for n in inicio["noticias"]:
        claves(n, "id titulo url fecha autor")
        assert "imagen" not in n
    for e in inicio["proximos"] + inicio["recientes"]:
        claves(e, "id nombre titular fecha lugar inicio_estelar hay_titulo peleas")
        for p in e["peleas"]:
            claves(p, "a b division es_titulo seccion rango_a rango_b pais_a pais_b")
    for e in inicio["proximos"]:
        for p in e["peleas"]:
            claves(p, "id_a id_b estimacion sin_estimacion")
            if p["id_a"] is not None:
                assert p["id_a"] in ids, p
            if p["id_b"] is not None:
                assert p["id_b"] in ids, p
            assert (p["estimacion"] is None) != (p["sin_estimacion"] is None), p
            est = p["estimacion"]
            if est is not None:
                claves(est, "id_a id_b division es_titulo probabilidades probabilidades_metodo "
                       "margen_incertidumbre cuotas_americanas resultado")
                assert est["id_a"] != est["id_b"]
                assert est["id_a"] == p["id_a"] and est["id_b"] == p["id_b"]
                claves(est["probabilidades"], " ".join(PROBABILIDADES))
                suma([est["probabilidades"]["modelo"]["a"], est["probabilidades"]["modelo"]["b"]])
                for cat in ("mercado_sin_margen", "mezcla"):
                    pr = est["probabilidades"][cat]
                    if pr is not None:
                        claves(pr, "a b")
                        suma([pr["a"], pr["b"]])
                if est["cuotas_americanas"] is not None:
                    claves(est["cuotas_americanas"], "a b")
                if est["probabilidades_metodo"] is not None:
                    claves(est["probabilidades_metodo"], "a b")
                    for lado in ("a", "b"):
                        claves(est["probabilidades_metodo"][lado], " ".join(METODOS))
                    suma([est["probabilidades_metodo"][lado][k] for lado in ("a", "b") for k in METODOS])
    claves(carteleras, "pasadas proximas")
    assert len(carteleras["pasadas"]) == 30
    for e in carteleras["pasadas"]:
        claves(e, "id nombre fecha peleas")
        for p in e["peleas"]:
            claves(p, "a b id_a id_b division ganador metodo asalto p_modelo_a p_mercado_a "
                   "acierto_modelo acierto_mercado")
            prob(p["p_modelo_a"])
            prob(p["p_mercado_a"])
    claves(barra, "corte rendimiento campeones rankings_fecha rankings en_racha reemplazos "
           "movimiento_cuotas evidencia estado_datos modelo")
    claves(barra["rendimiento"], "ultimo_evento acumulado")
    for r in barra["rendimiento"].values():
        claves(r, "n acierto_modelo acierto_mercado")
        prob(r["acierto_modelo"])
        prob(r["acierto_mercado"])
    for c in barra["campeones"]:
        claves(c, "division nombre interino")
    for div in barra["rankings"]:
        claves(div, "division peleadores")
        for p in div["peleadores"]:
            claves(p, "puesto nombre interino")
    for m in barra["movimiento_cuotas"]:
        claves(m, "pelea a b casa apertura_a ultima_a cambio_pp")
        prob(m["apertura_a"])
        prob(m["ultima_a"])
    assert len(barra["en_racha"]) <= 10 and len(barra["movimiento_cuotas"]) <= 8
    assert [t["nivel"] for t in barra["evidencia"]] == sorted(TIERS)
    etiquetas_validas = set(ETIQUETAS_DATOS.values())
    for s in barra["estado_datos"]:
        claves(s, "fuente actualizado")
        assert s["fuente"] in etiquetas_validas, s
    claves(barra["modelo"], "accuracy auc brier nota")


def _cargar_carteleras():
    carteleras = {}
    for url, filas in DB.read_json(C.DATA_RAW / "ufcstats_events.json").items():
        if filas:
            dia = pd.Timestamp(filas[0]["date"]).date().isoformat()
            carteleras[dia, filas[0]["event"]] = (url, filas)
    return carteleras


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--verificar", action="store_true")
    args = parser.parse_args()
    if not C.SQLITE_DB.is_file():
        parser.error("Falta la copia local data/ufc.db")
    os.environ["UFC_DB"] = str(C.SQLITE_DB)
    peleas = leer_peleas()
    indice_peleas = _indice_nombres_peleas(peleas)
    kaggle = {clave_pelea(p.date, p.R_fighter, p.B_fighter): p
              for p in DB.read_csv(C.DATA_RAW / "kaggle_ufc.csv").itertuples(index=False)}
    carteleras = _cargar_carteleras()
    evento = construir_evento(peleas, kaggle, carteleras)
    emparejadas = _cargar_stats_emparejadas()
    perfiles, buscador = crear_perfiles(
        evento, peleas, kaggle, carteleras, emparejadas=emparejadas
    )
    SALIDA.mkdir(parents=True, exist_ok=True)
    oficial = DB.read_json(C.DATA_RAW / "ufc_oficial.json")
    perfiles = agregar_perfiles_proximos(
        perfiles, oficial, peleas, kaggle, emparejadas=emparejadas,
        nombres_en_peleas=indice_peleas,
    )
    valor = leer_walkforward(*WALKFORWARD)
    ctx_pred = cargar_contexto_prediccion()
    inicio = exportar_inicio(
        oficial,
        estimador=lambda p, fecha: estimar_pelea_proxima(p, fecha, ctx_pred),
        nombres_en_peleas=indice_peleas,
    )
    carteleras_json = exportar_carteleras(peleas, buscador, valor)
    barra = exportar_barra(
        evento, peleas, kaggle, valor, oficial, inicio["proximos"],
    )
    for nombre, datos in (("evento", evento), ("peleadores", perfiles), ("buscador", buscador),
                          ("inicio", inicio), ("carteleras", carteleras_json), ("barra", barra)):
        (SALIDA / f"{nombre}.json").write_text(
            json.dumps(datos, indent=2, ensure_ascii=False, allow_nan=False) + "\n", encoding="utf-8"
        )
    if args.verificar:
        verificar(*(json.loads((SALIDA / f"{nombre}.json").read_text(encoding="utf-8"))
                    for nombre in ("evento", "peleadores", "buscador", "inicio",
                                       "carteleras", "barra")))
        print(f"VERIFICAR OK | {evento['nombre']} | {evento['fecha']} | {len(evento['peleas'])} peleas")
        print(f"{len(perfiles)} fichas | {len(buscador['peleadores'])} peleadores en búsqueda | 30 eventos")


if __name__ == "__main__":
    main()
