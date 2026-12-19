# Cerebro — ufc_predictor (ufcpredictionmodel)

Máximo ~60 líneas. Solo lo que NO se deduce leyendo el código.

## Estado
- 2026-11-29 — Encargo "web premiada + lista para publicar" en 6 olas. Ola 1 cerrada (P1 respondida). Ola 2: 3 prototipos + arquitecto, hacia P2. Ola 2a integrada (datos de prototipos, test Polymarket, decisiones/esquema/contrato); suite 443 en verde. Faltan los 3 prototipos (worktrees en .claude/worktrees/agent-*, ramificados de main 9e49e74).
- Diagnóstico: docs/diagnostico/resumen-ola1.md. Línea base: docs/diagnostico/linea-base-modelo.md (python -m modelado.linea_base).

- 2026-11-29 — Sesión cerrada en P2. Plan para retomar: .orquestar/planes/siguiente-sesion.md (jaula, ideas de B y C, barra lateral, prototipo final único).

- 2026-12-19 — Web redesplegada (rediseño W10 + rutas W13). Datos al día vía ESPN (src.espn; DWCS aparte en dwcs_*). Antigravity con permiso de comandos py/npx/npm. Pendiente: pestañas de la barra lateral aún se aprietan a ~760 px; etiqueta TECHO/JAULA se monta sobre el texto en la portada angosta; fase de revisión de Carbon (revision-web/unslop) no se corrió; registrar tarea programada (el usuario decide); reentrenar con datos frescos según docs/diagnostico/estado-datos-2026-12.md.

## Decisiones
- 2026-12-18 — Si Antigravity se queda sin cuota, las tareas pendientes (W18, W19, W23) siguen con Claude Opus en esfuerzo alto (usuario). Sin fotos de peleadores: solo aceptaría retratos oficiales UFC, que no tienen licencia libre.
- 2026-11-29 — Olas en paralelo; rol diseno siempre Claude Opus — lo pidió el usuario.
- 2026-11-29 — Diseño libre: tres direcciones nuevas, sin partir de DESIGN.md ni PRODUCT.md — el usuario quiere una web nueva, no un lavado de cara.
- 2026-11-29 — Feedback de los prototipos: (1) colores ligados a UFC (negro, rojo, blanco, dorado para títulos; rojo/azul esquinas), sin logo; (2) conservar las secciones de la app vieja: Inicio con noticias y próximas peleas, Carteleras próximas y pasadas, Peleadores (catálogo); (3) nada de 3D vacío: el octágono o escena debe mostrar peleadores o datos. Va en todo encargo de diseño.
- 2026-11-29 — Prototipo final: luces interactivas de A (doradas en peleas por título, rojo/azul en las demás) + letras reactivas al cursor de B; de C casi nada. Jaula: J1, octágono de datos (radar de 8 stats, rojo/azul superpuestos). Barra lateral: TODOS los bloques (próximo evento, mercado y valor, modelo y datos, seguidos/recientes/comparador/filtro/campeones/racha).
- 2026-11-29 — Barra lateral con muchas funciones ligadas al propósito. El contenido sale de la base (no de Excel/CSV); localStorage y cookies SÍ para funcionalidad (seguidos, recientes, preferencias) — aclaración del usuario, antes se había entendido "sin cookies".
- 2026-11-29 — Betano fuera de la web pública (solo BFO y The Odds API) — riesgo legal en Chile.
- 2026-11-29 — Base de datos de cero, sin plan-fase3.md — decisión del usuario.
- 2026-11-29 — Docs: APP-FLOW, TESTING-GUIDE e IMPLEMENTATION-PLAN (sin TRD), después de P2.
- 2026-11-29 — Sin fotos ni logos oficiales en la web: siluetas o iniciales — términos de UFC.com y Sherdog.
- 2026-11-29 — Agentes de diseño por Agent tool (necesitan terminal: npm, playwright); externos y arquitecto por ola.py (herdr).

- 2026-11-29 — Un solo prototipo (proto-final) y un solo agente de diseño por iteración; nada de variantes — "mucho gasto", dijo el usuario.

- 2026-11-29 — Iteración 2 del proto-final: jaula realista (postes, malla, lona con logo PROPIO) con el radar sobre la lona; dorado para campeones e interinos; barra lateral en grupos plegables; barras rediseñadas — feedback del usuario al verlo.

- 2026-12-18 — Web en Vercel (proto-final, público). Builders: todo a Antigravity Neon; Claude solo lidera (poca cuota) — pedido del usuario.
- 2026-12-18 — La web pública no nombra fuentes scrapeadas (UFCStats, Sherdog, Betano, BFO, Kaggle); Wikipedia sí, por la licencia — pedido del usuario.

## Convenciones no obvias
- Todo se corre con `python -m` desde la raíz (ver CLAUDE.md del repo).
- data/, models/, outputs/ no se versionan: en un worktree no existen. Para leer la base, copiar C:/Users/Juan/Downloads/ufc_predictor/data/ufc.db al worktree; NUNCA enlazar (junction).
- La suite se corre con `python -m pytest tests` (sin `tests`, recoge backups/ y falla).

## Cuidado
- Antigravity tiene cuota APARTE para modelos de terceros (Claude dentro de agy): se agotó en ~10 min con 2 Opus. Gemini sigue con la suya.
- "compartir" de ola.py enlaza TODAS las carpetas listadas en CADA worktree: desmontar cada junction (PowerShell LinkType=Junction → cmd /c rmdir) antes de quitar el worktree.
- 3 Opus en paralelo se comieron ~45 % de la ventana de 5 h de Claude en 25 min: diseño de a uno, o repartir entre proveedores.
- NUNCA `git worktree remove --force` con junctions dentro: borró data/models/outputs reales el 2026-11-29. Respaldar data/ completa antes de cada ola.
- backtest_valor.py y backtest_metodo.py ESCRIBEN pkl en models/: no correrlos en experimentos.
- Con UFC_DB global se rompe test_storage (parchea C.ROOT).
- Ideas ya medidas que fallaron (CLAUDE.md): Glicko-2, flag 5 asaltos, calibración post-hoc. El encargo pide reevaluarlas: pendiente de respuesta (default: no repetir).
- La base restaurada el 2026-11-29 trae esquemas "str" (pandas 3); con pandas 2.3 los vacíos se leían como el texto "None" (empates contaban como derrotas). Arreglado en src/storage.read_csv con test.
- Cuotas de método 2025: 166 filas suman ≤1 (corruptas); filtrar siempre.
