"""Exporta una cartelera histórica y sus fichas desde la copia SQLite local."""

import argparse
import json
import os
from collections import Counter, defaultdict
from datetime import date
from math import isfinite

import pandas as pd

import config as C
from modelado.backtest_valor import agregar_calibrado
from src import storage as DB
from src.bfo_odds import cuotas_de
from src.features import EloSystem
from src.fighter_names import canonical_key
from src.ufcstats_ingest import _emparejar
from webui.paises import ISO2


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


def disponible(valor):
    return valor if pd.notna(valor) and valor != "" else None


def numero(valor):
    return float(valor) if pd.notna(valor) and isfinite(valor) else None


def leer_peleas():
    peleas = DB.read_csv(C.DATA_PROCESSED / "ufcstats_fights.csv")
    peleas = peleas.dropna(subset=["date", "fighter_a", "fighter_b"])
    return list(peleas.sort_values("date", kind="stable").itertuples(index=False))


def construir_evento(peleas, kaggle, carteleras):
    por_pelea = {clave_pelea(p.date, p.fighter_a, p.fighter_b): p for p in peleas}
    valor = DB.read_csv(C.DATA_PROCESSED / "walkforward_valor.csv")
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
        for p in DB.read_csv(C.DATA_PROCESSED / "walkforward_metodo.csv").itertuples(index=False)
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
        probabilidades = {}
        for etiqueta, columna in PROBABILIDADES.items():
            prob = numero(getattr(p if etiqueta == "modelo" else calibrada, columna, None))
            probabilidades[etiqueta] = {"a": prob, "b": None if prob is None else 1 - prob}

        lados = ("A", "B")
        if metodo and canonical_key(metodo.fighter_a) != canonical_key(a):
            lados = ("B", "A")
        probabilidades_metodo = {
            lado: {etiqueta: numero(getattr(metodo, f"p_{origen}_{columna}", None))
                   for etiqueta, columna in METODOS.items()}
            for lado, origen in zip(("a", "b"), lados)
        }
        cuotas = cuotas_de(a, b, fecha)
        ganador = disponible(real.winner)
        filas.append({
            "id_a": id_peleador(a, division),
            "id_b": id_peleador(b, division),
            "division": division,
            "es_titulo": bool(meta.title_bout) if meta and pd.notna(meta.title_bout) else None,
            "probabilidades": probabilidades,
            "probabilidades_metodo": probabilidades_metodo,
            "margen_incertidumbre": None,
            "cuotas_americanas_bfo": dict(zip(("a", "b"), cuotas)) if cuotas else None,
            "resultado": {"ganador": id_peleador(ganador, division) if ganador else None,
                          "metodo": disponible(real.method), "asalto": asalto(real)},
        })
    return {"nombre": nombre, "fecha": fecha,
            "lugar": next(iter(lugares)) if len(lugares) == 1 else None, "peleas": filas}


def asalto(pelea):
    return int(pelea.round) if pd.notna(pelea.round) and pelea.round > 0 else None


def acumular_historial(peleas, fecha, kaggle):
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
        if p.date == fecha:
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


def preparar_stats(peleas, fecha):
    duraciones = []
    for p in peleas:
        if p.date >= fecha or not asalto(p) or not disponible(p.time):
            continue
        minutos, segundos = map(int, p.time.split(":"))
        duracion = 5 * (p.round - 1) + minutos + segundos / 60
        if duracion > 0:
            duraciones.append((p.fight_url, duracion, p.weight_class))
    tiempos = pd.DataFrame(duraciones, columns=["fight_url", "minutos", "division"])
    stats = DB.read_csv(C.DATA_PROCESSED / "ufcstats_fight_stats.csv")
    stats = stats[stats.date.lt(fecha)].merge(tiempos, on="fight_url")
    stats = _emparejar(stats[stats.groupby("fight_url").fighter.transform("size").eq(2)])
    stats["id"] = [id_peleador(r.fighter, r.division) for r in stats.itertuples(index=False)]
    return stats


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


def crear_perfiles(evento, peleas, kaggle, carteleras):
    fecha = evento["fecha"]
    historial, ratings, nombres, divisiones = acumular_historial(peleas, fecha, kaggle)
    bio = defaultdict(list)
    for p in DB.read_csv(C.DATA_PROCESSED / "ufcstats_bio.csv").itertuples(index=False):
        bio[canonical_key(p.name)].append(p)
    paises = DB.read_json(C.DATA_RAW / "paises_peleadores.json")
    pais_por_nombre = defaultdict(set)
    for p in paises["atletas"].values():
        if p.get("codigo") in ISO2 and p.get("atleta"):
            pais_por_nombre[canonical_key(p["atleta"])].add(p["codigo"])

    def ficha(id_, division):
        nombre = nombres[id_]
        clave = canonical_key(nombre)
        bios = bio[clave]
        codigo = None
        if len(bios) == 1:
            ficha_id = bios[0].fighter_url.rsplit("/", 1)[-1]
            pais = paises["fichas"].get(ficha_id) or paises["atletas"].get(
                paises["vinculos"].get(ficha_id), {})
            if canonical_key(pais.get("atleta", "")) == clave and pais.get("codigo") in ISO2:
                codigo = pais["codigo"]
        if codigo is None and len(bios) <= 1 and len(pais_por_nombre[clave]) == 1:
            codigo = next(iter(pais_por_nombre[clave]))
        cuenta = Counter(p["resultado"] for p in historial[id_])
        return {"id": id_, "nombre": nombre, "division": division,
                "record": {campo: cuenta[s] for campo, s in
                           zip(("ganadas", "perdidas", "empates"), "GPE")},
                "pais": codigo}

    stats = preparar_stats(peleas, fecha)
    tasas_division = {wc: tasas(datos) for wc, datos in stats.groupby("division")}
    seleccionados = {}
    for p in peleas:
        if (p.date, p.event) == (fecha, evento["nombre"]):
            for nombre in (p.fighter_a, p.fighter_b):
                seleccionados[id_peleador(nombre, p.weight_class)] = p.weight_class
    perfiles = []
    corte = date.fromisoformat(fecha)
    for id_, wc in sorted(seleccionados.items()):
        perfil = ficha(id_, wc)
        bios = bio[canonical_key(perfil["nombre"])]
        b = bios[0] if len(bios) == 1 else None
        nac = disponible(getattr(b, "dob", None))
        nacimiento = date.fromisoformat(nac) if nac else None
        edad = None
        if nacimiento and nacimiento <= corte:
            antes_del_cumple = (corte.month, corte.day) < (nacimiento.month, nacimiento.day)
            edad = corte.year - nacimiento.year - antes_del_cumple
        propias = tasas(stats[stats.id.eq(id_) & stats.division.eq(wc)])
        comparacion = tasas_division.get(wc, {})
        perfiles.append({
            **perfil, "apodo": disponible(getattr(b, "nickname", None)), "edad": edad,
            "estatura_cm": numero(getattr(b, "height_cm", None)) or None,
            "alcance_cm": numero(getattr(b, "reach_cm", None)) or None,
            "guardia": disponible(getattr(b, "stance", None)),
            "elo": ratings[id_], "ultimas_peleas": historial[id_][-5:][::-1],
            "estadisticas": {k: {"peleador": v, "promedio_division": comparacion.get(k)}
                             for k, v in propias.items()},
        })

    activos = {id_peleador(nombre, p.weight_class)
               for p in peleas if "2023-01-01" <= p.date <= fecha
               for nombre in (p.fighter_a, p.fighter_b)}
    eventos = sorted({(p.date, p.event) for p in peleas if p.date <= fecha}, reverse=True)[:30]
    eventos_busqueda = []
    for dia, nombre in eventos:
        url, _ = carteleras.get((dia, nombre), ("", []))
        id_evento = url.rsplit("/", 1)[-1] if url else dia + "-" + canonical_key(nombre).replace(" ", "-")
        eventos_busqueda.append({"id": id_evento, "nombre": nombre, "fecha": dia})
    buscador = {
        "peleadores": [ficha(id_, divisiones[id_]) for id_ in sorted(activos)],
        "eventos": eventos_busqueda,
    }
    return perfiles, buscador


def verificar(evento, perfiles, buscador):
    def claves(objeto, obligatorias):
        assert set(obligatorias.split()) <= objeto.keys(), objeto

    def suma(valores):
        assert all(v is not None and 0 <= v <= 1 for v in valores), valores
        assert abs(sum(valores) - 1) <= 0.001, valores

    def fechas(objeto):
        if isinstance(objeto, dict):
            for k, v in objeto.items():
                if k == "fecha":
                    assert date.fromisoformat(v) <= corte, v
                fechas(v)
        elif isinstance(objeto, list):
            for v in objeto:
                fechas(v)

    claves(evento, "nombre fecha lugar peleas")
    corte = date.fromisoformat(evento["fecha"])
    ids = {p["id"] for p in perfiles}
    assert len(ids) == len(perfiles)
    assert len(evento["peleas"]) >= 10
    for p in evento["peleas"]:
        claves(p, "id_a id_b division es_titulo probabilidades probabilidades_metodo "
               "margen_incertidumbre cuotas_americanas_bfo resultado")
        assert p["id_a"] != p["id_b"] and {p["id_a"], p["id_b"]} <= ids
        claves(p["resultado"], "ganador metodo asalto")
        assert p["resultado"]["ganador"] in (p["id_a"], p["id_b"], None)
        if p["cuotas_americanas_bfo"] is not None:
            claves(p["cuotas_americanas_bfo"], "a b")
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

    for p in perfiles:
        claves(p, "id nombre apodo pais division record edad estatura_cm alcance_cm guardia "
               "elo ultimas_peleas estadisticas")
        claves(p["record"], "ganadas perdidas empates")
        assert p["pais"] is None or p["pais"] in ISO2
        assert len(p["ultimas_peleas"]) <= 5
        for anterior in p["ultimas_peleas"]:
            claves(anterior, "fecha rival rival_id resultado metodo asalto")
        for rating in p["elo"]:
            claves(rating, "fecha valor division")
        assert p["estadisticas"].keys() == ESTADISTICAS.keys()
        for estadistica in p["estadisticas"].values():
            claves(estadistica, "peleador promedio_division")
    fechas(perfiles)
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
    fechas(buscador)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--verificar", action="store_true")
    args = parser.parse_args()
    if not C.SQLITE_DB.is_file():
        parser.error("Falta la copia local data/ufc.db")
    os.environ["UFC_DB"] = str(C.SQLITE_DB)
    peleas = leer_peleas()
    kaggle = {clave_pelea(p.date, p.R_fighter, p.B_fighter): p
              for p in DB.read_csv(C.DATA_RAW / "kaggle_ufc.csv").itertuples(index=False)}
    carteleras = {}
    for url, filas in DB.read_json(C.DATA_RAW / "ufcstats_events.json").items():
        if filas:
            dia = pd.Timestamp(filas[0]["date"]).date().isoformat()
            carteleras[dia, filas[0]["event"]] = (url, filas)
    evento = construir_evento(peleas, kaggle, carteleras)
    perfiles, buscador = crear_perfiles(evento, peleas, kaggle, carteleras)
    SALIDA.mkdir(parents=True, exist_ok=True)
    for nombre, datos in (("evento", evento), ("peleadores", perfiles), ("buscador", buscador)):
        (SALIDA / f"{nombre}.json").write_text(
            json.dumps(datos, indent=2, ensure_ascii=False, allow_nan=False) + "\n", encoding="utf-8"
        )
    if args.verificar:
        verificar(*(json.loads((SALIDA / f"{nombre}.json").read_text(encoding="utf-8"))
                    for nombre in ("evento", "peleadores", "buscador")))
        print(f"VERIFICAR OK | {evento['nombre']} | {evento['fecha']} | {len(evento['peleas'])} peleas")
        print(f"{len(perfiles)} fichas | {len(buscador['peleadores'])} peleadores en búsqueda | 30 eventos")


if __name__ == "__main__":
    main()
