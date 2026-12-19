# Resumen del diagnóstico (ola 1, 2026-11-29)

## Datos y scraping
- Scrapean: `src/scraper.py`, `src/ufcstats*.py` (UFCStats), `src/ufc_oficial.py` y `src/title_bouts.py` (UFC.com), `src/sherdog.py`, `src/bfo_odds.py` y `src/cuotas/fuentes/bfo.py` (BestFightOdds), `src/betano_scraper.py` y `src/cuotas/fuentes/betano.py`, `src/cuotas/fuentes/odds_api.py` (The Odds API), `src/cuotas/fuentes/polymarket.py`, `src/reemplazos.py` (Wikipedia). `webui/fotos.py` descarga fotos de ESPN, UFC.com, Sherdog y Wikipedia **cuando el usuario pide una foto**.
- Endpoints de `webui/server.py` que hoy disparan red o procesos desde el navegador: `POST /api/cartelera/{betano,ufc,anterior,cuotas}`, `POST /api/refrescar`, `POST /api/auto`, `POST /api/vivo`, `GET /api/foto/{nombre}`, `GET /api/betano/carteleras`, `GET /api/cuotas`, `POST /api/tareas/lanzar` (lanza scripts: no puede existir en público).
- Almacenamiento: `src/storage.py` guarda cada CSV/JSON como recurso dentro de `data/ufc.db` (tabla `_resources` + una tabla por CSV). No hay esquema normalizado. Inventario: `docs/diagnostico/inventario-datos.md`. Modelos en `models/*.pkl`.
- Excel: **no hay** ni código (`openpyxl`, `to_excel`, `read_excel`) ni archivos `.xlsx` en el repo.
- Secretos: ninguno escrito en archivos versionados; `ODDS_API_KEY` se lee del entorno.

## Interfaz
- FastAPI (`webui/server.py`, puerto 8000) + HTML/JS/CSS sueltos en `webui/static/` sin bundler (`app.js` ~3.500 líneas, `style.css` ~2.400). Sin CDN.
- No sirve para React Three Fiber ni animación avanzada mantenible: se migra el frente a React.

## Legal (hechos con fuente, recopilados por scout)
| Fuente | Qué dicen sus términos |
|---|---|
| UFC.com / ufcespanol.com | Prohíbe scraping ("page-scrape", "robot", "spider"), reproducción comercial y uso de sus marcas |
| Sherdog | Prohíbe sistemas automatizados y distribuir su contenido; las fotos son contenido de la empresa |
| Polymarket | Prohíbe scraping y explotar comercialmente sus datos |
| The Odds API | Permite mostrar sus datos en una web (incluso comercial); prohíbe revenderlos como producto de datos |
| BestFightOdds | Términos sin cláusula de scraping ni licencia; robots permite todo |
| UFCStats, ESPN, Kaggle, Betano | Términos no encontrados |
| Betano en Chile | Fuente secundaria: la Corte Suprema ordenó bloquear 23 sitios de apuestas, Betano entre ellos |

## Modelo (línea base, 6 cortes 2021–2026)
Detalle y comando en `docs/diagnostico/linea-base-modelo.md`.

| | Acierto | AUC | Log loss | Brier | ECE |
|---|---|---|---|---|---|
| Modelo | 0,640 | 0,687 | 0,630 | 0,220 | 0,043 |
| Mercado sin margen | 0,695 | 0,749 | 0,587 | 0,201 | 0,031 |
| Mezcla | 0,694 | 0,751 | 0,581 | 0,199 | 0,020 |

El README cita 0,669 / 0,726 de un solo corte: hay que corregirlo.

## Decisiones del usuario en P1
- Datos restaurados desde la copia del 2026-10-04 (se borraron por un error del jefe al quitar worktrees con junctions).
- Diseño: tres direcciones nuevas de verdad; **no** partir de DESIGN.md ni PRODUCT.md.
- Betano no aparece en la web pública: solo BFO y The Odds API.
- Base de datos diseñada de cero (no partir de `plan-fase3.md`).
- Documentos a crear: APP-FLOW, TESTING-GUIDE e IMPLEMENTATION-PLAN (sin TRD).
