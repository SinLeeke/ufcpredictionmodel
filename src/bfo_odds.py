"""
bfo_odds.py
Cuotas históricas desde BestFightOdds, para tapar el hueco que deja Kaggle.

POR QUÉ EXISTE
El dataset de Kaggle (`mdabbert/ultimate-ufc-dataset`) combina stats de UFCStats
con cuotas de bestfightodds.com. Sus stats las scrapeamos nosotros, pero las
CUOTAS no están en UFCStats — y el dataset va ~4 meses atrasado. Resultado: las
peleas más recientes se quedan sin cuotas, que es justo lo que hace falta para
seguir validando la única ventaja probada del proyecto (decisiones en el mercado
de método, ver backtest_metodo.py).

ALCANCE DELIBERADAMENTE CHICO: esto NO reemplaza a Kaggle. Solo baja los
peleadores que aparecen en el hueco (peleas posteriores al último dato de
Kaggle). Re-scrapear los 16 años completos significaría ~4.400 páginas y, peor,
recruzar 8.000 peleas por nombre entre dos fuentes: el cruce de nombres ya
provocó los dos bugs más caros de este proyecto (Ankalaev/Temirov en Sherdog y
los dos "Mike Davis"). No vale la pena para reconstruir algo que ya tenemos.

CÓMO
Una página por peleador (`/fighters/<slug>-<id>`) con su historial completo:
    Matchup | Open | Closing range | Movement | Event
Las cuotas vienen en formato americano. Se toma la de CIERRE (la última del
rango), que es la que mejor refleja la información disponible antes de pelear.

Uso:
    python -m src.bfo_odds            # baja solo el hueco (peleas sin cuota)
    python -m src.bfo_odds --revisar  # compara lo bajado contra Kaggle
"""
from __future__ import annotations

import json
import re
import sys
import time
import unicodedata
from pathlib import Path

import pandas as pd
import requests
from bs4 import BeautifulSoup

sys.path.append(str(Path(__file__).resolve().parent.parent))
import config as C
from src import storage as DB

BASE = "https://www.bestfightodds.com"
CACHE = C.DATA_RAW / "bfo_odds.json"
HEADERS = {
    "User-Agent": ("Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 "
                   "(KHTML, like Gecko) Chrome/124.0 Safari/537.36"),
    "Accept-Language": "en-US,en;q=0.9",
}
PAUSA = 1.0     # sitio chico: se va despacio a propósito


def _norm(s: str) -> str:
    s = unicodedata.normalize("NFKD", str(s)).encode("ascii", "ignore").decode()
    return re.sub(r"[^a-z0-9 ]", "", s.lower()).strip()


def _get(url: str) -> BeautifulSoup | None:
    for intento in range(3):
        try:
            r = requests.get(url, headers=HEADERS, timeout=25)
            if r.status_code == 200:
                return BeautifulSoup(r.text, "html.parser")
        except requests.RequestException:
            pass
        time.sleep(2.0 * (intento + 1))
    return None


def buscar_peleador(nombre: str) -> str | None:
    """URL de la ficha en BFO. Usa su buscador y exige match exacto del nombre."""
    soup = _get(f"{BASE}/search?query={requests.utils.quote(nombre)}")
    if soup is None:
        return None
    objetivo = _norm(nombre)
    for a in soup.find_all("a", href=True):
        if not a["href"].startswith("/fighters/"):
            continue
        # Match EXACTO. Devolver "el primero que se parezca" es exactamente el
        # bug que le asignó el récord de Ankalaev a Temirov en sherdog.py.
        if _norm(a.get_text(" ", strip=True)) == objetivo:
            return BASE + a["href"]
    return None


_RE_AM = re.compile(r"^[+-]\d{2,5}$")


def _cierre(celdas: list[str]) -> float | None:
    """
    Cuota de CIERRE de una fila. La tabla trae Open | Closing range (2 celdas) |
    Movement: se toma la ÚLTIMA americana válida, que es el cierre.
    """
    ams = [c for c in celdas if _RE_AM.match(c.strip())]
    return float(ams[-1]) if ams else None


def historial(url: str) -> list[dict]:
    """
    Peleas de esa ficha: [{rival, fecha, cuota_propia, cuota_rival}].

    La tabla alterna: fila del peleador, fila del rival, y encabezados con el
    nombre del evento y la fecha. Se recorre en pares.
    """
    soup = _get(url)
    if soup is None:
        return []
    filas = []
    for tr in soup.select("table tr"):
        celdas = [td.get_text(" ", strip=True) for td in tr.find_all(["td", "th"])]
        if celdas:
            filas.append(celdas)

    out, i = [], 0
    while i < len(filas) - 1:
        a, b = filas[i], filas[i + 1]
        ca, cb = _cierre(a), _cierre(b)
        if ca is None or cb is None:
            i += 1
            continue
        # La fecha aparece al final de la fila del rival ('Feb 26th 2026').
        m = re.search(r"([A-Z][a-z]{2})\s+(\d{1,2})(?:st|nd|rd|th)?\s+(\d{4})",
                      " ".join(b))
        fecha = None
        if m:
            try:
                fecha = pd.Timestamp(f"{m.group(1)} {m.group(2)} {m.group(3)}").date()
            except ValueError:
                fecha = None
        # El nombre del rival es el texto inicial de su fila, sin las cuotas.
        rival = re.split(r"[+-]\d{2,5}", b[0])[0].strip() if b else ""
        out.append({"rival": _norm(rival), "fecha": str(fecha) if fecha else "",
                    "cuota_propia": ca, "cuota_rival": cb})
        i += 2
    return out


def _hueco() -> pd.DataFrame:
    """Peleas de UFCStats posteriores al último dato con cuotas de Kaggle."""
    h = DB.read_csv(C.DATA_PROCESSED / "ufcstats_fights.csv")
    h["date"] = pd.to_datetime(h["date"])
    k_path = C.DATA_RAW / "kaggle_ufc.csv"
    if not DB.exists(k_path):
        raise SystemExit("Falta data/raw/kaggle_ufc.csv (corre 'python -m src.scraper').")
    k = DB.read_csv(k_path, low_memory=False)
    corte = pd.to_datetime(k["date"]).max()
    return h[h["date"] > corte].copy()


def _pendientes(gap: pd.DataFrame, cache: dict) -> list[str]:
    """
    Peleadores del hueco cuya ficha hay que (re)bajar: los que nunca se bajaron
    y los que VOLVIERON A PELEAR después de la última pelea que trae su ficha
    guardada. Antes solo se miraba si estaban en el caché, así que la segunda
    pelea de alguien dentro del hueco no conseguía cuota nunca.

    Una ficha guardada vacía significa que BFO no tiene a ese peleador: no se
    insiste.
    """
    ultima = pd.concat([gap[["fighter_a", "date"]].rename(columns={"fighter_a": "f"}),
                        gap[["fighter_b", "date"]].rename(columns={"fighter_b": "f"})]
                       ).groupby("f")["date"].max()
    out = []
    for nombre, fecha in sorted(ultima.items()):
        guardadas = cache.get(_norm(nombre))
        if guardadas is None:
            out.append(nombre)
            continue
        fechas = [r["fecha"] for r in guardadas if r.get("fecha")]
        if fechas and pd.Timestamp(max(fechas)) < pd.Timestamp(fecha) - pd.Timedelta(days=1):
            out.append(nombre)
    return out


def construir(limite: int | None = None) -> dict:
    cache = DB.read_json(CACHE) if DB.exists(CACHE) else {}
    gap = _hueco()
    peleadores = sorted(set(gap["fighter_a"]) | set(gap["fighter_b"]))
    pendientes = _pendientes(gap, cache)
    if limite:
        pendientes = pendientes[:limite]
    print(f"[bfo] hueco: {len(gap)} peleas, {len(peleadores)} peleadores | "
          f"en caché: {len(cache)} | a bajar: {len(pendientes)}")

    for i, nombre in enumerate(pendientes, 1):
        url = buscar_peleador(nombre)
        time.sleep(PAUSA)
        cache[_norm(nombre)] = historial(url) if url else []
        time.sleep(PAUSA)
        if i % 20 == 0:
            print(f"    {i}/{len(pendientes)}...")
            DB.write_text(CACHE, json.dumps(cache, ensure_ascii=False), encoding="utf-8")
    DB.write_text(CACHE, json.dumps(cache, ensure_ascii=False), encoding="utf-8")
    con = sum(1 for v in cache.values() if v)
    print(f"[bfo] {len(cache)} peleadores en caché ({con} con historial) -> {CACHE}")
    return cache


def cuotas_de(fighter_a: str, fighter_b: str, fecha) -> tuple[float, float] | None:
    """(cuota_a, cuota_b) americanas de esa pelea, o None si no está."""
    if not DB.exists(CACHE):
        return None
    cache = DB.read_json(CACHE)
    a, b = _norm(fighter_a), _norm(fighter_b)
    f = pd.Timestamp(fecha).normalize()
    # ±1 día: BFO fecha en hora de EE.UU. y los eventos en Abu Dhabi o
    # Australia caen un día antes o después en UFCStats. Medido: la mitad de
    # las peleas del hueco que quedaban sin cuota eran esto. Nadie pelea con
    # el mismo rival dos días seguidos, así que la ventana no inventa cruces.
    for yo, rival, invertir in ((a, b, False), (b, a, True)):
        for reg in cache.get(yo, []):
            if reg["rival"] == rival and reg["fecha"] and \
                    abs((pd.Timestamp(reg["fecha"]) - f).days) <= 1:
                ca, cb = reg["cuota_propia"], reg["cuota_rival"]
                return (cb, ca) if invertir else (ca, cb)
    return None


# --------------------------------------------------------------------------- #
# Archivo por EVENTO: una página por cartelera, con la última cuota de cada casa
# --------------------------------------------------------------------------- #
# Lo usa modelado/walkforward_reciente.py. La ficha por peleador trae el "closing
# range", cuya última cifra es la MEJOR cuota entre casas: los dos lados suman
# ~1,00 y casi nada pasa el filtro de mercado real. La página del evento trae la
# cuota de cierre de cada casa por separado.
EVENTOS_CACHE = C.DATA_RAW / "bfo_eventos.json"
# Los intercambios (Polymarket, Kalshi...) no son casas: cotizan sin margen y la
# página de un evento pasado muestra su precio DESPUÉS de la pelea (Ulberg -5285
# en UFC 327): eso es el resultado, no una cuota de cierre.
_INTERCAMBIOS = re.compile(r"polymarket|kalshi|novig|prophet|sporttrade|betfair|exchange", re.I)


def eventos_ufc(desde, hasta) -> list[tuple[str, str]]:
    """[(fecha, url)] de las carteleras UFC (sin las de jiu-jitsu) entre dos fechas,
    según el sitemap de eventos de BFO: una sola petición."""
    soup = _get(f"{BASE}/sitemap-events.xml")
    if soup is None:
        return []
    d, h = str(pd.Timestamp(desde).date()), str(pd.Timestamp(hasta).date())
    out = []
    for u in soup.find_all("url"):
        loc, fecha = u.find("loc"), u.find("lastmod")
        if loc is None or fecha is None:
            continue
        slug = loc.get_text(strip=True).rsplit("/", 1)[-1]
        f = fecha.get_text(strip=True)[:10]
        if slug.startswith("ufc-") and not slug.startswith("ufc-bjj") and d <= f <= h:
            out.append((f, loc.get_text(strip=True)))
    return sorted(out)


def _americana(texto: str) -> float | None:
    m = re.search(r"[+-]\d{2,5}", texto)
    return float(m.group()) if m else None


def peleas_evento(url: str) -> list[dict] | None:
    """[{a, b, casas: {casa: [cuota_a, cuota_b]}}] de la página del evento, o None
    si BFO no respondió (para no guardar un vacío falso en el caché)."""
    soup = _get(url)
    if soup is None:
        return None
    tablas = [t for t in soup.find_all("table") if t.get("class") == ["odds-table"]]
    if not tablas:
        return []
    filas = tablas[0].find_all("tr")
    casas = [th.get_text(" ", strip=True) for th in filas[0].find_all("th")[1:]]
    # Filas de peleador = las que no son props ("pr"); van de a dos, A y B.
    lados = [tr for tr in filas[1:] if "pr" not in (tr.get("class") or []) and tr.find("th")]
    out = []
    for fa, fb in zip(lados[::2], lados[1::2]):
        ca = [_americana(td.get_text(" ", strip=True)) for td in fa.find_all("td")]
        cb = [_americana(td.get_text(" ", strip=True)) for td in fb.find_all("td")]
        por_casa = {casa: [x, y] for casa, x, y in zip(casas, ca, cb)
                    if x is not None and y is not None and not _INTERCAMBIOS.search(casa)}
        out.append({"a": fa.find("th").get_text(" ", strip=True),
                    "b": fb.find("th").get_text(" ", strip=True), "casas": por_casa})
    return out


def prob_implicita(am: float) -> float:
    return 100.0 / (am + 100.0) if am > 0 else -am / (-am + 100.0)


def _a_americana(p: float) -> float:
    return round(-100.0 * p / (1 - p) if p >= 0.5 else 100.0 * (1 - p) / p)


def cierre_consenso(casas: dict) -> tuple[float, float] | None:
    """
    (cuota_a, cuota_b) americanas: la mediana de cada lado entre casas, sacada
    sobre la probabilidad implícita (la mediana de -110 y +105 en americano daría
    -3). Una casa con la línea vieja o al revés no la mueve como a un promedio.
    """
    if not casas:
        return None
    def med(xs):
        xs = sorted(xs)
        return (xs[(len(xs) - 1) // 2] + xs[len(xs) // 2]) / 2
    return (_a_americana(med(prob_implicita(v[0]) for v in casas.values())),
            _a_americana(med(prob_implicita(v[1]) for v in casas.values())))


def archivo_eventos(desde, hasta, cerrado_hasta=None) -> dict:
    """
    {url: {fecha, peleas}} de las carteleras UFC entre dos fechas, con caché en
    disco: solo se pide la página de los eventos que faltan. Solo se guardan los
    ya cerrados (hasta `cerrado_hasta`): las cuotas de uno por venir todavía se mueven.
    """
    cache = DB.read_json(EVENTOS_CACHE) if DB.exists(EVENTOS_CACHE) else {}
    tope = str(pd.Timestamp(cerrado_hasta or hasta).date())
    eventos = eventos_ufc(desde, hasta)
    nuevos = [(f, u) for f, u in eventos if u not in cache and f <= tope]
    for i, (fecha, url) in enumerate(nuevos, 1):
        peleas = peleas_evento(url)
        time.sleep(PAUSA)
        if peleas is None:
            print(f"    [bfo] sin respuesta: {url}")
            continue
        cache[url] = {"fecha": fecha, "peleas": peleas}
        if i % 10 == 0:
            DB.write_text(EVENTOS_CACHE, json.dumps(cache, ensure_ascii=False), encoding="utf-8")
    if nuevos:
        DB.write_text(EVENTOS_CACHE, json.dumps(cache, ensure_ascii=False), encoding="utf-8")
    d, h = str(pd.Timestamp(desde).date()), str(pd.Timestamp(hasta).date())
    return {u: e for u, e in cache.items() if d <= e["fecha"] <= h}


def revisar() -> None:
    """Cuántas peleas del hueco quedaron con cuota."""
    gap = _hueco()
    ok = 0
    for r in gap.itertuples(index=False):
        if cuotas_de(r.fighter_a, r.fighter_b, r.date):
            ok += 1
    print(f"\nPeleas del hueco con cuota recuperada: {ok}/{len(gap)} "
          f"({100*ok/max(len(gap),1):.0f}%)")


if __name__ == "__main__":
    if "--revisar" in sys.argv:
        revisar()
    else:
        lim = next((int(a) for a in sys.argv[1:] if a.isdigit()), None)
        construir(limite=lim)
        revisar()
