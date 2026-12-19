"""Actualización de punta a punta: fuentes, exportación de JSON y deploy web.

Uso:
    python -m src.actualizar_web
    python -m src.actualizar_web --sin-deploy
    python -m src.actualizar_web --reentrenar --sin-deploy
"""
from __future__ import annotations

import argparse
from datetime import datetime
import os
from pathlib import Path
import shutil
import subprocess
import sys

import config as C
from src import ufc_oficial

ORIGEN_DATOS = C.ROOT / "prototipos" / "datos"
DESTINO_DATOS = C.ROOT / "prototipos" / "proto-final" / "public" / "datos"
WEB_DIR = C.ROOT / "prototipos" / "proto-final"
LOGS_DIR = C.OUTPUTS / "actualizar_web"


class Registrador:
    """Escribe cada línea en consola y en el log de la corrida a la vez."""

    def __init__(self, ruta: Path) -> None:
        ruta.parent.mkdir(parents=True, exist_ok=True)
        self.ruta = ruta
        self._fh = ruta.open("w", encoding="utf-8")

    def escribir(self, texto: str = "") -> None:
        print(texto, flush=True)
        self._fh.write(texto + "\n")
        self._fh.flush()

    def cerrar(self) -> None:
        self._fh.close()


def ejecutar_comando(cmd, log: Registrador, cwd: Path = C.ROOT, shell: bool = False) -> None:
    etiqueta = cmd if isinstance(cmd, str) else " ".join(str(c) for c in cmd)
    log.escribir(f"$ {etiqueta}")
    env = {**os.environ, "PYTHONIOENCODING": "utf-8", "PYTHONUTF8": "1"}
    proc = subprocess.Popen(
        cmd,
        cwd=str(cwd),
        env=env,
        shell=shell,
        stdout=subprocess.PIPE,
        stderr=subprocess.STDOUT,
        text=True,
        encoding="utf-8",
        errors="replace",
    )
    assert proc.stdout is not None
    for linea in proc.stdout:
        log.escribir(linea.rstrip("\r\n"))
    codigo = proc.wait()
    if codigo != 0:
        raise RuntimeError(f"Falló el comando (código {codigo}): {etiqueta}")


def ejecutar_modulo(modulo: str, log: Registrador, extra: list[str] | None = None) -> None:
    cmd = [sys.executable, "-m", modulo, *(extra or [])]
    ejecutar_comando(cmd, log, cwd=C.ROOT)


def paso_ufc_y_wikipedia(log: Registrador) -> None:
    log.escribir("[1/6] Refrescando UFC.com (noticias y próximos eventos) y Wikipedia (reemplazos)...")
    noticias = ufc_oficial.noticias(forzar=True)
    if noticias.get("desactualizado"):
        raise RuntimeError("No se pudieron refrescar las noticias de UFC.com.")
    eventos = ufc_oficial.eventos(forzar=True)
    if eventos.get("desactualizado"):
        raise RuntimeError("No se pudieron refrescar los eventos de UFC.com.")
    log.escribir(
        f"UFC.com OK: {len(noticias.get('notas', []))} noticias, "
        f"{len(eventos.get('proximos', []))} próximos eventos, "
        f"{len(eventos.get('recientes', []))} recientes."
    )
    ejecutar_modulo("src.reemplazos", log)


def paso_ufcstats(log: Registrador) -> None:
    log.escribir("[2/6] Actualizando historial UFC incremental desde ESPN (eventos, fichas y stats)...")
    ejecutar_modulo("src.espn", log)


def paso_reentrenar(log: Registrador, activo: bool) -> None:
    if not activo:
        log.escribir("[3/6] Reentrenamiento omitido (usa --reentrenar para refrescar Kaggle y entrenar).")
        return
    log.escribir("[3/6] Refrescando Kaggle y reentrenando modelos...")
    ejecutar_modulo("src.scraper", log, ["--refrescar-kaggle"])
    ejecutar_modulo("modelado.train_model", log)


def paso_cuotas(log: Registrador) -> None:
    """Actualiza cuotas públicas de próximos eventos (BFO y The Odds API; nunca Betano)."""
    from src.cuotas.capa import Capa
    from src.cuotas.fuentes.bfo import BFO
    from src.cuotas.fuentes.odds_api import OddsAPI

    log.escribir("[4/6] Actualizando cuotas de próximos eventos (BFO y The Odds API)...")
    fuentes = [BFO(), OddsAPI()]
    capa = Capa(fuentes=fuentes)
    for fuente in fuentes:
        if not fuente.activa():
            motivo = fuente.motivo_inactiva() or "fuente inactiva"
            log.escribir(f"[AVISO] {fuente.nombre}: {motivo}; se omite.")
            continue
        crudas = fuente.ejecutar()
        motivo_err = fuente.estado(False).get("motivo")
        if crudas is None:
            log.escribir(f"[AVISO] {fuente.nombre}: {motivo_err or 'sin respuesta'}; se continúa.")
            continue
        stats = capa.ingerir(fuente, crudas)
        log.escribir(
            f"{fuente.nombre} OK: {len(crudas)} cotizaciones "
            f"(guardadas={stats['guardadas']}, iguales={stats['iguales']}, "
            f"descartadas={stats['descartadas']}, rechazadas={stats['rechazadas']})."
        )
        if motivo_err:
            log.escribir(f"[AVISO] {fuente.nombre}: {motivo_err}")


def paso_exportar_y_copiar(log: Registrador) -> None:
    log.escribir("[5/6] Prediciendo las carteleras recién terminadas, exportando JSON y copiando a public/datos/...")
    # Agrega al historial las carteleras nuevas (sin fugas); sale con error si el acierto delata una.
    ejecutar_modulo("modelado.walkforward_reciente", log)
    ejecutar_modulo("src.exportar_prototipo", log, ["--verificar"])
    DESTINO_DATOS.mkdir(parents=True, exist_ok=True)
    archivos = sorted(ORIGEN_DATOS.glob("*.json"))
    if not archivos:
        raise RuntimeError(f"No se encontraron archivos JSON en {ORIGEN_DATOS}")
    for origen in archivos:
        shutil.copy2(origen, DESTINO_DATOS / origen.name)
    log.escribir(f"Copiados {len(archivos)} JSON a {DESTINO_DATOS}: {', '.join(a.name for a in archivos)}")


def paso_deploy(log: Registrador, omitir: bool) -> None:
    if omitir:
        log.escribir("[6/6] Build y deploy omitidos (--sin-deploy).")
        return
    log.escribir("[6/6] Compilando web y publicando en Vercel (producción)...")
    if os.name == "nt":
        ejecutar_comando(["cmd", "/c", "npm run build"], log, cwd=WEB_DIR)
        ejecutar_comando(["cmd", "/c", "vercel deploy --prod --yes"], log, cwd=WEB_DIR)
    else:
        ejecutar_comando(["npm", "run", "build"], log, cwd=WEB_DIR)
        ejecutar_comando(["vercel", "deploy", "--prod", "--yes"], log, cwd=WEB_DIR)


def parsear_args(argv: list[str] | None = None) -> argparse.Namespace:
    parser = argparse.ArgumentParser(description="Actualiza datos, predicciones y web de UFC Predictor.")
    parser.add_argument(
        "--reentrenar",
        action="store_true",
        help="Incluye src.scraper --refrescar-kaggle y modelado.train_model.",
    )
    parser.add_argument(
        "--sin-deploy",
        action="store_true",
        help="Omite npm run build y vercel deploy --prod --yes.",
    )
    return parser.parse_args(argv)


def main(argv: list[str] | None = None) -> int:
    args = parsear_args(argv)
    ruta_log = LOGS_DIR / f"{datetime.now():%Y-%m-%d_%H%M}.log"
    log = Registrador(ruta_log)
    try:
        log.escribir(f"Inicio actualizar_web | log: {ruta_log}")
        paso_ufc_y_wikipedia(log)
        paso_ufcstats(log)
        paso_reentrenar(log, activo=args.reentrenar)
        paso_cuotas(log)
        paso_exportar_y_copiar(log)
        paso_deploy(log, omitir=args.sin_deploy)
        log.escribir("ACTUALIZAR WEB OK")
        return 0
    except Exception as exc:
        log.escribir(f"[ERROR] {exc}")
        return 1
    finally:
        log.cerrar()


if __name__ == "__main__":
    raise SystemExit(main())
