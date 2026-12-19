"""
espn.py
Actualiza el historial de peleas desde la API pública JSON de ESPN, sin
API key, sin cuenta y sin anti-bot. Reemplaza a los tres pasos de UFCStats
(eventos, fichas y estadísticas) cuando UFCStats bloquea las descargas.

Qué baja, por cada evento UFC terminado:
  * la pelea: fecha, evento, peleadores, ganador, método fino (U-DEC, S-DEC,
    KO/TKO, SUB...), round, tiempo y categoría  -> ufcstats_events.json
  * las estadísticas de cada peleador: KD, golpes sig./totales, derribos,
    sumisiones, reversiones, CONTROL y desglose por zona y posición
                                                 -> ufcstats_fightstats.json
  * la ficha de quien debuta: nacimiento, altura, alcance y guardia
                                                 -> ufcstats_fighters.json

Escribe en los MISMOS cachés y CSV que UFCStats, con el mismo formato, así que
el resto del proyecto (ingest, oposición, ELO, entrenamiento, web) no cambia.
NO borra ni pisa nada de lo ya recolectado: solo agrega lo que falta. Si un día
ya está cubierto por UFCStats, ese día manda UFCStats (ufcstats_events.claves_vigentes).

Verificado contra la base: en el evento del 2026-09-26 (que tienen las dos
fuentes) ganador, método, round, tiempo y TODAS las estadísticas coinciden
número por número con UFCStats, incluido el desglose cabeza/suelo y el control.

Lo que ESPN no trae y queda vacío en sus filas: los golpes por round (r1_sig,
r1_td...). No entran al modelo (CLAUDE.md: "datos por round... no entran").

Identidad: ESPN escribe algunos nombres distinto que UFCStats ("Ilimbek
Akylbek Uulu" / "Ilimbek Akylbek"). Se resuelve por match exacto con la
misma normalización del proyecto (fighter_names.canonical_key) y, si no hay,
por FECHA DE NACIMIENTO + un nombre o apellido en común, con candidato único.
Nunca por parecido de texto. Cada decisión queda en data/raw/espn_atletas.json.

Uso:
    python -m src.espn                       # trae lo que falta
    python -m src.espn --desde 2026-09-01    # revisa desde esa fecha
"""
from __future__ import annotations

import json
import sys
import time
import unicodedata
from datetime import date, datetime, timedelta
from pathlib import Path
from typing import Callable, Optional

import requests

sys.path.append(str(Path(__file__).resolve().parent.parent))
import config as C
from src import storage as DB
from src.fighter_names import _SPECIAL, canonical_key, normalize_name
from src.ufc_history import is_ufc_event

SITE = "https://site.api.espn.com/apis/site/v2/sports/mma/ufc"
CORE = "https://sports.core.api.espn.com/v2/sports/mma"
HEADERS = {**C.HEADERS, "User-Agent": "UFCFightPredictor/1.0"}
PAUSA = 0.25                 # entre peticiones: educado y aun así rápido
REVISAR_DIAS = 10            # se re-mira este margen antes de lo último guardado

EVENTS_CACHE = C.DATA_RAW / "ufcstats_events.json"
STATS_CACHE = C.DATA_RAW / "ufcstats_fightstats.json"
FIGHTERS_CACHE = C.DATA_RAW / "ufcstats_fighters.json"
ATLETAS = C.DATA_RAW / "espn_atletas.json"      # id ESPN -> nombre usado en la base
ESTADO = C.DATA_RAW / "espn_estado.json"        # id evento -> completo o no

# Contender Series (DWCS) vive APARTE: nunca entra a ufcstats_fights ni al modelo
# (CLAUDE.md: un debutante sin datos acierta 71 %, no hay que tapar ese proxy).
DWCS_INICIO = date(2026, 1, 1)
DWCS_EVENTS_CACHE = C.DATA_RAW / "dwcs_events.json"
DWCS_STATS_CACHE = C.DATA_RAW / "dwcs_fightstats.json"
DWCS_ESTADO = C.DATA_RAW / "dwcs_estado.json"
DWCS_FIGHTS_CSV = C.DWCS_FIGHTS_CSV
DWCS_STATS_CSV = C.DWCS_FIGHT_STATS_CSV
BIO_CSV = C.DATA_PROCESSED / "ufcstats_bio.csv"

DWCS_FIGHTS_COLS = [
    "event", "date", "fighter_a", "fighter_b", "winner",
    "method", "method_detail", "round", "time", "weight_class", "fight_url",
]
DWCS_STATS_COLS = [
    "fight_url", "fighter", "kd", "sig_landed", "sig_att", "total_landed", "total_att",
    "td_landed", "td_att", "sub_att", "rev", "ctrl_sec",
    "head_landed", "head_att", "body_landed", "body_att", "leg_landed", "leg_att",
    "distance_landed", "distance_att", "clinch_landed", "clinch_att", "ground_landed", "ground_att",
    "r1_sig", "r1_td", "date", "event", "winner", "method", "weight_class",
    "r2_sig", "r2_td", "r3_sig", "r3_td", "r4_sig", "r4_td", "r5_sig", "r5_td", "won",
]

PREFIJO = "espn:"


# --------------------------------------------------------------------------- #
# Red
# --------------------------------------------------------------------------- #
class Cliente:
    """GET JSON con reintentos. Se inyecta otro en las pruebas (sin red)."""

    def __init__(self):
        self.s = requests.Session()
        self.s.headers.update(HEADERS)
        self.peticiones = 0

    def get(self, url: str, params: dict | None = None) -> Optional[dict]:
        for intento in range(C.MAX_RETRIES):
            try:
                r = self.s.get(url, params=params, timeout=C.REQUEST_TIMEOUT_SEC)
                self.peticiones += 1
                time.sleep(PAUSA)
                if r.status_code == 200:
                    return r.json()
                if r.status_code == 404:
                    return None
                if r.status_code in (429, 503):
                    time.sleep(3 * (intento + 1))
            except (requests.RequestException, ValueError):
                time.sleep(1.5 * (intento + 1))
        return None


# --------------------------------------------------------------------------- #
# Traducción ESPN -> formato UFCStats (funciones puras, probadas sin red)
# --------------------------------------------------------------------------- #
def metodo(resultado: dict | None) -> tuple[str, str]:
    """
    (method, method_detail) con las mismas etiquetas que ufcstats_events.

    Tipos vistos en ESPN: kotko, tko---doctors-stoppage, submission,
    decision---unanimous / split / majority, draw, no-contest, dq.
    Un empate de ESPN no dice si fue unánime o dividido: queda Decision sin
    detalle (sin ganador no mueve el ELO graduado de todos modos).
    """
    r = resultado or {}
    t = f"{r.get('name', '')} {r.get('displayName', '')}".lower()
    if "no-contest" in t or "no contest" in t or "overturn" in t:
        return "Other", "CNC"
    if "draw" in t:
        return "Decision", ""
    if "decision" in t:
        for clave, fino in (("unanimous", "U-DEC"), ("split", "S-DEC"), ("majority", "M-DEC")):
            if clave in t:
                return "Decision", fino
        return "Decision", ""
    if "sub" in t:
        return "Submission", "SUB"
    if "ko" in t:                       # kotko, tko---doctors-stoppage
        return "KO/TKO", "KO/TKO"
    if "dq" in t or "disqualif" in t:
        return "Other", "DQ"
    return "Other", ""


_CATEGORIAS = {"catchweight": "Catch Weight", "catch weight": "Catch Weight",
               "openweight": "Open Weight", "open weight": "Open Weight"}


def es_evento_dwcs(event: str | None) -> bool:
    """True para eventos de Dana White's Contender Series (mutuamente excluyente con UFC)."""
    if is_ufc_event(event) is True:
        return False
    name = " ".join(str(event or "").upper().split())
    return "CONTENDER SERIES" in name or name == "DWCS" or name.startswith("DWCS ")


def categoria(texto: str) -> str:
    t = " ".join(str(texto or "").split())
    if t.lower().startswith("w "):
        t = "Women's " + t[2:]
    return _CATEGORIAS.get(t.lower(), t)


def fecha_evento(iso: str) -> Optional[date]:
    """
    Día del evento. ESPN da la hora de inicio en UTC ('2026-10-24T14:00Z'):
    una cartelera de Las Vegas que arranca 01:00Z ya es el día siguiente en
    UTC. Restar 6 h deja en su día a América, Europa y Asia; UFCStats usa la
    fecha local del evento.
    """
    try:
        dt = datetime.strptime(str(iso)[:16], "%Y-%m-%dT%H:%M")
    except ValueError:
        return None
    return (dt - timedelta(hours=6)).date()


def _suma(m: dict, *claves: str) -> float:
    return float(sum(float(m.get(k) or 0) for k in claves))


def stats_peleador(json_stats: dict | None) -> Optional[dict]:
    """Estadísticas de un peleador en una pelea, con las columnas de UFCStats."""
    if not json_stats:
        return None
    m = {s.get("name"): s.get("value")
         for cat in (json_stats.get("splits") or {}).get("categories", [])
         for s in cat.get("stats", [])}
    if "sigStrikesAttempted" not in m:
        return None
    zonas = {"head": "Head", "body": "Body", "leg": "Leg"}
    posiciones = {"distance": "Distance", "clinch": "Clinch", "ground": "Ground"}
    fila = {
        "kd": _suma(m, "knockDowns"),
        "sig_landed": _suma(m, "sigStrikesLanded"), "sig_att": _suma(m, "sigStrikesAttempted"),
        "total_landed": _suma(m, "totalStrikesLanded"), "total_att": _suma(m, "totalStrikesAttempted"),
        "td_landed": _suma(m, "takedownsLanded"), "td_att": _suma(m, "takedownsAttempted"),
        "sub_att": _suma(m, "submissions"),
        "rev": _suma(m, "reversals"),
        "ctrl_sec": _suma(m, "timeInControl"),
    }
    # ESPN separa cada golpe por posición Y zona (sigGroundHeadStrikes...):
    # la zona suma las 3 posiciones y la posición suma las 3 zonas.
    for col, z in zonas.items():
        for tipo, sufijo in (("landed", "Landed"), ("att", "Attempted")):
            fila[f"{col}_{tipo}"] = _suma(m, *(f"sig{p}{z}Strikes{sufijo}" for p in posiciones.values()))
    for col, p in posiciones.items():
        for tipo, sufijo in (("landed", "Landed"), ("att", "Attempted")):
            fila[f"{col}_{tipo}"] = _suma(m, *(f"sig{p}{z}Strikes{sufijo}" for z in zonas.values()))
    return fila


def nombre_ascii(nombre: str) -> str:
    """UFCStats escribe los nombres sin tildes ('Jiri Prochazka'): igual acá."""
    v = unicodedata.normalize("NFKD", str(nombre).translate(_SPECIAL))
    return " ".join(v.encode("ascii", "ignore").decode().split())


def dob_texto(iso: str | None) -> str:
    """'1989-10-17T07:00Z' -> 'Oct 17, 1989' (formato de las fichas UFCStats)."""
    try:
        return datetime.strptime(str(iso)[:10], "%Y-%m-%d").strftime("%b %d, %Y")
    except ValueError:
        return ""


def ficha(atleta: dict, nombre: str, clave: str) -> dict:
    """Ficha biométrica en el formato de ufcstats_fighters.json."""
    def cm(pulgadas):
        try:
            return round(float(pulgadas) * 2.54, 1) if pulgadas else 0.0
        except (TypeError, ValueError):
            return 0.0
    guardia = (atleta.get("stance") or {}).get("text") if isinstance(atleta.get("stance"), dict) \
        else atleta.get("stance")
    return {"fighter_url": clave, "name": nombre, "dob": dob_texto(atleta.get("dateOfBirth")),
            "height_cm": cm(atleta.get("height")), "reach_cm": cm(atleta.get("reach")),
            "stance": guardia or "Orthodox"}


# --------------------------------------------------------------------------- #
# Identidad: nombre ESPN -> nombre que ya usa la base
# --------------------------------------------------------------------------- #
class Identidades:
    def __init__(self, eventos: dict, fichas: dict, atletas: dict):
        self.atletas = atletas
        self.por_clave: dict[str, str] = {}
        self.por_dob: dict[str, list[str]] = {}
        self.con_ficha: set[str] = set()
        cuenta_fichas: dict[str, int] = {}
        for f in fichas.values():
            n = str(f.get("name") or "").strip()
            if not n:
                continue
            ck = canonical_key(n)
            cuenta_fichas[ck] = cuenta_fichas.get(ck, 0) + 1
            self.con_ficha.add(ck)
            self.por_clave.setdefault(ck, n)
            d = str(f.get("dob") or "").strip()
            if d:
                self.por_dob.setdefault(d, []).append(n)
        cuenta_atletas: dict[str, set[str]] = {}
        for eid, a in atletas.items():
            n = str((a or {}).get("nombre") or "").strip()
            if n:
                cuenta_atletas.setdefault(canonical_key(n), set()).add(str(eid))
        self.homonimos: set[str] = (
            {k for k, c in cuenta_fichas.items() if c > 1}
            | {k for k, s in cuenta_atletas.items() if len(s) > 1}
        )
        for k, peleas in eventos.items():
            if str(k).startswith(PREFIJO):
                continue
            for p in peleas:
                for n in (p.get("fighter_a"), p.get("fighter_b")):
                    if n:
                        self.por_clave.setdefault(canonical_key(n), n)

    def conocido(self, id_espn: str) -> Optional[str]:
        a = self.atletas.get(str(id_espn))
        return a["nombre"] if a else None

    def exacto(self, nombre_espn: str) -> Optional[str]:
        return self.por_clave.get(canonical_key(nombre_espn))

    def por_nacimiento(self, nombre_espn: str, dob: str) -> Optional[str]:
        """Mismo nacimiento y un nombre o apellido en común, candidato único."""
        if not dob:
            return None
        mio = set(normalize_name(nombre_espn).split())
        candidatos = [n for n in self.por_dob.get(dob, [])
                      if mio & set(normalize_name(n).split())]
        return candidatos[0] if len(set(candidatos)) == 1 else None

    def registrar(self, id_espn: str, nombre: str, nombre_espn: str, como: str, dob: str = ""):
        self.atletas[str(id_espn)] = {"nombre": nombre, "espn": nombre_espn, "como": como, "dob": dob}
        self.por_clave.setdefault(canonical_key(nombre), nombre)

    def tiene_ficha(self, nombre: str) -> bool:
        return canonical_key(nombre) in self.con_ficha


# --------------------------------------------------------------------------- #
# Sincronización
# --------------------------------------------------------------------------- #
def _leer(path) -> dict:
    return DB.read_json(path) if DB.exists(path) else {}


def _ultima_fecha(eventos: dict) -> Optional[date]:
    import pandas as pd
    fechas = pd.to_datetime([p.get("date") for v in eventos.values() for p in v[:1]],
                            format="mixed", errors="coerce")
    fechas = fechas[~pd.isna(fechas)]
    return fechas.max().date() if len(fechas) else None


def listar_eventos(cli: Cliente, desde: date, hasta: date) -> list[dict]:
    """Eventos UFC del rango, en tramos de 60 días (el scoreboard pagina mal)."""
    out, ini = {}, desde
    while ini <= hasta:
        fin = min(ini + timedelta(days=59), hasta)
        j = cli.get(f"{SITE}/scoreboard", {"dates": f"{ini:%Y%m%d}-{fin:%Y%m%d}", "limit": 200})
        if j is None:
            raise ConnectionError("ESPN no respondió al listar eventos (¿sin internet?).")
        for ev in j.get("events", []):
            out[str(ev.get("id"))] = ev
        ini = fin + timedelta(days=1)
    return sorted(out.values(), key=lambda e: e.get("date", ""))


def _resolver(cli: Cliente, ids: Identidades, fichas: dict, id_espn: str,
              nombre_espn: str, avisos: list) -> str:
    nombre = ids.conocido(id_espn)
    if nombre:
        return nombre
    nombre = ids.exacto(nombre_espn)
    atleta = None
    if nombre is None or not ids.tiene_ficha(nombre) or canonical_key(nombre) in ids.homonimos:
        atleta = cli.get(f"{CORE}/athletes/{id_espn}") or {}
    dob = dob_texto((atleta or {}).get("dateOfBirth"))
    como = "exacto"
    if nombre is None:
        nombre = ids.por_nacimiento(nombre_espn, dob)
        como = "nacimiento"
        if nombre:
            avisos.append(f"  '{nombre_espn}' (ESPN) = '{nombre}' (misma fecha de nacimiento {dob})")
    if nombre is None:
        nombre, como = nombre_ascii(nombre_espn), "nuevo"
        avisos.append(f"  nuevo en la base: {nombre}")
    ids.registrar(id_espn, nombre, nombre_espn, como, dob)
    # Ficha solo para quien no tiene: lo ya guardado de UFCStats no se toca.
    if atleta and not ids.tiene_ficha(nombre):
        clave = f"{PREFIJO}atleta/{id_espn}"
        fichas[clave] = ficha(atleta, nombre, clave)
        ids.con_ficha.add(canonical_key(nombre))
    return nombre


def bajar_evento(cli: Cliente, ev: dict, ids: Identidades, fichas: dict,
                 avisos: list) -> tuple[list, dict, bool]:
    """(peleas, stats por fight_url, completo) de un evento del scoreboard."""
    eid = str(ev["id"])
    dia = fecha_evento(ev.get("date", ""))
    peleas, stats, completo = [], {}, True
    for comp in ev.get("competitions", []):
        estado_tipo = (comp.get("status") or {}).get("type") or {}
        if not estado_tipo.get("completed"):
            completo = False
            continue
        cid = str(comp["id"])
        base = f"{CORE}/leagues/ufc/events/{eid}/competitions/{cid}"
        st = cli.get(f"{base}/status")
        if st is None:
            completo = False
            continue
        rivales = comp.get("competitors", [])
        if len(rivales) != 2:
            continue
        nombres = [_resolver(cli, ids, fichas, str(r["id"]), r["athlete"]["fullName"], avisos)
                   for r in rivales]
        # UFCStats pone al GANADOR primero; corte.py y la repetición cuentan con eso.
        orden = [1, 0] if rivales[1].get("winner") else [0, 1]
        ganador = any(r.get("winner") for r in rivales)
        met, fino = metodo(st.get("result"))
        url = f"{PREFIJO}pelea/{cid}"
        peleas.append({
            "event": ev.get("name", ""), "date": f"{dia:%B %d, %Y}" if dia else "",
            "fighter_a": nombres[orden[0]], "fighter_b": nombres[orden[1]],
            "winner": nombres[orden[0]] if ganador else "",
            "method": met, "method_detail": fino,
            "round": str(st.get("period") or ""), "time": str(st.get("displayClock") or ""),
            "weight_class": categoria((comp.get("type") or {}).get("text")
                                      or (comp.get("type") or {}).get("abbreviation")),
            "fight_url": url,
        })
        filas = []
        for i in orden:
            s = stats_peleador(cli.get(f"{base}/competitors/{rivales[i]['id']}/statistics"))
            if s is None:
                break
            filas.append({"fight_url": url, "fighter": nombres[i], **s})
        if len(filas) == 2:
            stats[url] = filas
        else:
            completo = False         # sin stats todavía: se reintenta la próxima vez
    return peleas, stats, completo and bool(peleas)


def escribir_dwcs_csv(dwcs_eventos: dict, dwcs_stats: dict):
    """Arma dwcs_fights.csv y dwcs_fight_stats.csv aparte de UFCStats (sin red)."""
    import pandas as pd

    rows = [f for peleas in dwcs_eventos.values() for f in peleas]
    df_fights = pd.DataFrame(rows).reindex(columns=DWCS_FIGHTS_COLS)
    if not df_fights.empty:
        df_fights["date"] = pd.to_datetime(df_fights["date"], format="mixed", errors="coerce")
        df_fights = df_fights.dropna(subset=["date"]).sort_values("date")
    DB.to_csv(df_fights, DWCS_FIGHTS_CSV, index=False)

    meta = {f["fight_url"]: f for peleas in dwcs_eventos.values() for f in peleas if f.get("fight_url")}
    filas = []
    for u, fs in dwcs_stats.items():
        if u not in meta:
            continue
        info = meta[u]
        for f in fs:
            filas.append({**f, "date": info.get("date", ""), "event": info.get("event", ""),
                          "winner": info.get("winner", ""), "method": info.get("method", ""),
                          "weight_class": info.get("weight_class", "")})
    df_stats = pd.DataFrame(filas)
    if not df_stats.empty:
        df_stats["date"] = pd.to_datetime(df_stats["date"], format="mixed", errors="coerce")
        df_stats["won"] = (df_stats["fighter"] == df_stats["winner"]).astype(int)
        df_stats = df_stats.sort_values("date").reindex(columns=DWCS_STATS_COLS)
    else:
        df_stats = pd.DataFrame(columns=DWCS_STATS_COLS)
    DB.to_csv(df_stats, DWCS_STATS_CSV, index=False)
    return df_fights, df_stats


def _txt(val) -> str:
    if val is None or (isinstance(val, float) and val != val):
        return ""
    s = str(val).strip()
    return "" if s.lower() == "nan" else s


def _norm_dob(valor) -> str:
    s = _txt(valor)
    if not s:
        return ""
    import pandas as pd
    ts = pd.to_datetime(s, format="mixed", errors="coerce")
    return "" if pd.isna(ts) else f"{ts:%Y-%m-%d}"


def _es_homonimo(clave: str, atletas: dict) -> bool:
    if DB.exists(BIO_CSV):
        nombres = DB.read_csv(BIO_CSV, usecols=["name"])["name"].dropna().astype(str)
        if sum(1 for n in nombres if canonical_key(n) == clave) > 1:
            return True
    if DB.exists(FIGHTERS_CACHE):
        fichas = _leer(FIGHTERS_CACHE)
        if sum(1 for f in fichas.values() if canonical_key(_txt(f.get("name"))) == clave) > 1:
            return True
    ids_misma_clave = {str(k) for k, v in atletas.items()
                       if canonical_key(_txt((v or {}).get("nombre"))) == clave}
    return len(ids_misma_clave) > 1


_ASALTOS_ES = {"1": "1.er asalto", "2": "2.º asalto", "3": "3.er asalto",
               "4": "4.º asalto", "5": "5.º asalto"}


def _formato_resumen_dwcs(record: str, peleas: list[dict]) -> str:
    ultima = peleas[-1]
    met = {"KO/TKO": "KO", "Submission": "Sumisión", "Decision": "Decisión"}.get(
        ultima["method"],
        "Sin resultado" if ultima["method_detail"] == "CNC" else (ultima["method_detail"] or ultima["method"]),
    )
    asalto = _ASALTOS_ES.get(ultima["round"], f"{ultima['round']}.º asalto" if ultima["round"] else "")
    detalle = ", ".join(p for p in (met, asalto) if p)
    if not detalle:
        return f"Contender Series: {record}"
    pref = "última: " if len(peleas) > 1 else ""
    return f"Contender Series: {record} ({pref}{detalle})"


def historial_dwcs(nombre: str, dob: str | None = None,
                   id_espn: str | None = None) -> Optional[dict]:
    """
    Historial de solo lectura en Dana White's Contender Series.

    Cruce por nombre exacto (canonical_key). Si el nombre corresponde a un
    homónimo conocido (en fichas/biometría o en espn_atletas) exige desempate
    explícito (dob o id_espn) con candidato único; ante cualquier ambigüedad
    devuelve None en vez de adivinar.
    """
    txt = _txt(nombre)
    if not txt or not DB.exists(DWCS_FIGHTS_CSV):
        return None
    clave = canonical_key(txt)
    if not clave:
        return None

    atletas = _leer(ATLETAS)
    dob_req = _norm_dob(dob)
    id_req = _txt(id_espn)
    candidatos = [(str(k), v) for k, v in atletas.items()
                  if canonical_key(_txt((v or {}).get("nombre"))) == clave]

    if _es_homonimo(clave, atletas):
        # Homónimo: nunca se responde sin desempate explícito ni si hay >1 id ESPN.
        if not dob_req and not id_req:
            return None
        if len(candidatos) != 1:
            return None
        cid_espn, datos = candidatos[0]
        if id_req and cid_espn != id_req:
            return None
        if dob_req and _norm_dob((datos or {}).get("dob")) != dob_req:
            return None
    elif (dob_req or id_req) and candidatos:
        cid_espn, datos = candidatos[0]
        if id_req and cid_espn != id_req:
            return None
        dob_conocido = _norm_dob((datos or {}).get("dob"))
        if dob_req and dob_conocido and dob_conocido != dob_req:
            return None

    df = DB.read_csv(DWCS_FIGHTS_CSV)
    if df.empty:
        return None
    mask = (df["fighter_a"].map(lambda x: canonical_key(_txt(x)) == clave)
            | df["fighter_b"].map(lambda x: canonical_key(_txt(x)) == clave))
    sub = df[mask]
    if sub.empty:
        return None

    import pandas as pd
    sub = sub.copy()
    sub["_dt"] = pd.to_datetime(sub["date"], format="mixed", errors="coerce")
    sub = sub.sort_values("_dt", kind="stable")

    wins = losses = draws_nc = 0
    peleas = []
    nombre_base = txt
    for _, row in sub.iterrows():
        fa, fb, w = _txt(row.get("fighter_a")), _txt(row.get("fighter_b")), _txt(row.get("winner"))
        soy_a = canonical_key(fa) == clave
        nombre_base = fa if soy_a else fb
        rival = fb if soy_a else fa
        if not w:
            resultado = "NC/D"
            draws_nc += 1
        elif canonical_key(w) == clave:
            resultado = "W"
            wins += 1
        else:
            resultado = "L"
            losses += 1
        rnd = _txt(row.get("round"))
        if rnd.endswith(".0"):
            rnd = rnd[:-2]
        rnd = rnd if rnd.isdigit() else ""
        fecha_iso = f"{row['_dt']:%Y-%m-%d}" if pd.notna(row["_dt"]) else _txt(row.get("date"))
        peleas.append({
            "date": fecha_iso,
            "event": _txt(row.get("event")),
            "rival": rival,
            "resultado": resultado,
            "method": _txt(row.get("method")),
            "method_detail": _txt(row.get("method_detail")),
            "round": rnd,
            "time": _txt(row.get("time")),
            "weight_class": _txt(row.get("weight_class")),
        })

    record = f"{wins}-{losses}" if draws_nc == 0 else f"{wins}-{losses}-{draws_nc}"
    return {
        "nombre": nombre_base,
        "record": record,
        "wins": wins,
        "losses": losses,
        "draws_nc": draws_nc,
        "peleas": peleas,
        "resumen": _formato_resumen_dwcs(record, peleas),
    }


def sincronizar(desde: date | None = None, hasta: date | None = None,
                cli: Cliente | None = None, escribir: bool = True,
                log: Callable[[str], None] = print) -> dict:
    cli = cli or Cliente()
    eventos, stats, fichas = _leer(EVENTS_CACHE), _leer(STATS_CACHE), _leer(FIGHTERS_CACHE)
    atletas, estado = _leer(ATLETAS), _leer(ESTADO)
    dwcs_eventos, dwcs_stats = _leer(DWCS_EVENTS_CACHE), _leer(DWCS_STATS_CACHE)
    dwcs_estado = _leer(DWCS_ESTADO)
    ids = Identidades(eventos, fichas, atletas)

    hasta = hasta or date.today()
    if desde is None:
        ultima_ufc = _ultima_fecha(eventos) or date(2026, 1, 1)
        desde_ufc = ultima_ufc - timedelta(days=REVISAR_DIAS)
        ultima_dwcs = _ultima_fecha(dwcs_eventos)
        desde_dwcs = (ultima_dwcs - timedelta(days=REVISAR_DIAS)) if ultima_dwcs else DWCS_INICIO
        desde_lista = min(desde_ufc, desde_dwcs)
    else:
        desde_ufc = desde_dwcs = desde_lista = desde
    from src.ufcstats_events import _fecha_evento
    dias_ufcstats = {_fecha_evento(v) for k, v in eventos.items() if not str(k).startswith(PREFIJO)}

    lista = listar_eventos(cli, desde_lista, hasta)
    pendientes_ufc, pendientes_dwcs = [], []
    for ev in lista:
        dia = fecha_evento(ev.get("date", ""))
        if dia is None:
            continue
        clave = f"{PREFIJO}evento/{ev['id']}"
        nombre_ev = ev.get("name")
        if is_ufc_event(nombre_ev) is True:
            if dia < desde_ufc or f"{dia:%Y-%m-%d}" in dias_ufcstats:
                continue                                      # fuera de rango o ya está desde UFCStats
            if estado.get(str(ev["id"]), {}).get("completo") and clave in eventos:
                continue
            pendientes_ufc.append(ev)
        elif es_evento_dwcs(nombre_ev):
            if dia < desde_dwcs:
                continue
            if dwcs_estado.get(str(ev["id"]), {}).get("completo") and clave in dwcs_eventos:
                continue
            pendientes_dwcs.append(ev)
    log(f"[espn] {desde_lista:%Y-%m-%d} a {hasta:%Y-%m-%d}: {len(lista)} eventos listados | "
        f"a bajar: {len(pendientes_ufc)} UFC, {len(pendientes_dwcs)} DWCS")

    avisos: list[str] = []
    nuevas_ufc = 0
    for ev in pendientes_ufc:
        peleas, st, completo = bajar_evento(cli, ev, ids, fichas, avisos)
        if not peleas:
            log(f"  {ev.get('name')}: sin peleas terminadas todavía")
            continue
        clave = f"{PREFIJO}evento/{ev['id']}"
        nuevas_ufc += len(peleas) - len(eventos.get(clave, []))
        eventos[clave] = peleas
        stats.update(st)
        estado[str(ev["id"])] = {"completo": completo, "peleas": len(peleas),
                                 "nombre": ev.get("name", "")}
        log(f"  {peleas[0]['date']} | {ev.get('name')}: {len(peleas)} peleas, "
            f"{len(st)} con estadísticas{'' if completo else ' (incompleto, se reintenta)'}")

    nuevas_dwcs = 0
    for ev in pendientes_dwcs:
        peleas, st, completo = bajar_evento(cli, ev, ids, fichas, avisos)
        if not peleas:
            log(f"  [DWCS] {ev.get('name')}: sin peleas terminadas todavía")
            continue
        clave = f"{PREFIJO}evento/{ev['id']}"
        nuevas_dwcs += len(peleas) - len(dwcs_eventos.get(clave, []))
        dwcs_eventos[clave] = peleas
        dwcs_stats.update(st)
        dwcs_estado[str(ev["id"])] = {"completo": completo, "peleas": len(peleas),
                                      "nombre": ev.get("name", "")}
        log(f"  [DWCS] {peleas[0]['date']} | {ev.get('name')}: {len(peleas)} peleas, "
            f"{len(st)} con estadísticas{'' if completo else ' (incompleto, se reintenta)'}")

    if avisos:
        log("[espn] identidades resueltas (revisa si algo no calza):")
        for a in avisos:
            log(a)

    resumen = {
        "eventos": len(pendientes_ufc),
        "peleas_nuevas": nuevas_ufc,
        "dwcs_eventos": len(pendientes_dwcs),
        "dwcs_peleas_nuevas": nuevas_dwcs,
        "peticiones": cli.peticiones,
    }
    if not escribir:
        return resumen
    if pendientes_ufc:
        for path, valor in ((EVENTS_CACHE, eventos), (STATS_CACHE, stats), (ESTADO, estado)):
            DB.write_text(path, json.dumps(valor, ensure_ascii=False), encoding="utf-8")
    if pendientes_dwcs:
        for path, valor in ((DWCS_EVENTS_CACHE, dwcs_eventos), (DWCS_STATS_CACHE, dwcs_stats),
                            (DWCS_ESTADO, dwcs_estado)):
            DB.write_text(path, json.dumps(valor, ensure_ascii=False), encoding="utf-8")
    if pendientes_ufc or pendientes_dwcs:
        for path, valor in ((FIGHTERS_CACHE, fichas), (ATLETAS, ids.atletas)):
            DB.write_text(path, json.dumps(valor, ensure_ascii=False), encoding="utf-8")

    # Los CSV de UFC se rearman SOLO con eventos UFC; DWCS va a sus CSV propios.
    from src import ufcstats_events, ufcstats_fighters, ufcstats_fightstats
    if eventos:
        ufcstats_events.escribir_csv(eventos)
    if fichas:
        ufcstats_fighters.escribir_csv(fichas)
    if eventos and stats:
        ufcstats_fightstats.escribir_csv(eventos, stats)
    if dwcs_eventos or pendientes_dwcs:
        df_dwcs, _ = escribir_dwcs_csv(dwcs_eventos, dwcs_stats)
        log(f"[espn] DWCS: {len(df_dwcs)} peleas -> {DWCS_FIGHTS_CSV}")
    log(f"[espn] listo: {nuevas_ufc} peleas UFC nuevas, {nuevas_dwcs} DWCS nuevas, "
        f"{cli.peticiones} peticiones a ESPN")
    return resumen


if __name__ == "__main__":
    d = None
    if "--desde" in sys.argv:
        d = datetime.strptime(sys.argv[sys.argv.index("--desde") + 1], "%Y-%m-%d").date()
    try:
        sincronizar(desde=d)
    except ConnectionError as e:
        raise SystemExit(f"[espn] {e}")
