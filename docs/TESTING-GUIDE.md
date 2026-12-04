# Guía de pruebas — rama `ui/alive`

Fecha: 2026-12-04 · Complementa `docs/TRD.md` (F1-F13, R1-R17). Alcance: `webui/static/` y docs.

## 1 Cómo correr las pruebas

```bash
# Python (443 pruebas; ver nota de fallos previos). Con la demo DETENIDA:
# la demo escribe data/ufc.db y hace fallar tests/test_zz_base_real.py
python -m unittest discover -s tests -t .

# Interfaz: pruebas unitarias/integración con vm
node --test tests/*.test.cjs

# Contratos de datos de análisis
node tests/test_analisis.js

# Sintaxis de todos los scripts de la página
node --check webui/static/*.js
```

**Fallos previos (R11):** `unittest` termina con 2 fallos ajenos a la UI que no se tocan:
`test_scripts_simular` (CRLF en Linux) y `test_cuotas_fuentes` (Polymarket). Cualquier otro
fallo es de esta rama. La CI (`.github/workflows/pruebas.yml`) corre unittest, `node --check`
de `app.js` y `analisis.js`, `test_analisis.js` y solo `ui_cards.test.cjs`; queda pendiente que
corra `node --test tests/*.test.cjs` completo (`docs/IMPLEMENTATION-PLAN.md` §4).

**Verificación visual** (Playwright y Chromium ya están instalados en el entorno; no son
dependencia del proyecto, R9):

```bash
python -m webui.server --demo   # http://127.0.0.1:8000, sin red ni base
```

**Automatizado real:** `tests/ui_vida.test.cjs` (24 pruebas) cubre T-F1-01/02/03, T-F5-01, T-F6-01/02,
T-F7-01/02/03 y `retrasoEntrada` (F8). Los e2e marcados "manual (script local)" se hicieron con
scripts Playwright en `.orquestar/` que NO están versionados; para repetirlos: con la demo en
:8000, abrir Chromium con Playwright (`NODE_PATH=$(npm root -g)`), fijar ancho y `data-estilo`, y medir
`scrollWidth`, alturas y estilos del selector del caso.

Estilo B "Transmisión" es el predeterminado; estilo C "Tarjeta del juez" se activa con
`data-estilo="juez"` en `<html>`. Todo lo nuevo se captura en ambos, a 1440 y a 390 px.

## 2 Niveles

| Nivel | Qué prueba | Dónde |
|-------|------------|-------|
| Unitario | Helpers puros de `app.js` (formato, textos, umbrales) cargados con `vm` por marcadores de texto | `tests/ui_*.test.cjs` nuevos, mismo patrón que `ui_cards.test.cjs` |
| Integración | Render de plantillas (HTML en cadena) alimentadas con `webui/demo/*.json` | `tests/ui_*.test.cjs` nuevos |
| E2E / visual | Página real contra la demo: foco, scroll, hover, anchos, capturas B y C | Scripts Playwright locales `.orquestar/pNN.js` (no versionados, sin CI) y checklist de la sección 4 |

Reglas para las pruebas `vm`: cargar con `source.slice(source.indexOf('<marcador>'), ...)`; no
renombrar ni mover `const NBSP_FINO =`, `const SILUETA =`, `function cargarFotos(`,
`const claseConf =`, `function mejorMetodo(` (R12). Stubs mínimos, como `ico` en `ui_cards`.
`tests/ui_contraste.test.cjs` debe seguir verde (R7).

## 3 Casos por feature

| ID | Feature | Dado / Cuando / Entonces | Nivel | Automatizado |
|----|---------|--------------------------|-------|--------------|
| T-F1-01 | F1 | Dado confianza fuerte/buena/justa, cuando se pinta la fila plegada, entonces dice "Gana X · 64 %" con coma decimal y espacio fino | unit | sí (`ui_vida`) |
| T-F1-02 | F1 | Dado confianza moneda o NO FIABLE, cuando se pinta la fila, entonces dice "Parejo · X" o "Sin datos fiables · X", con el sello al lado | unit | sí (`ui_vida`) |
| T-F1-03 | F1 | Dada una pelea sin `mercado`, cuando se pinta, entonces el factor de valor dice "sin cuotas" y sigue el método (`metodo`) | integración | sí (`ui_vida`) |
| T-F1-04 | F1 / R13 | Dado 390 px, cuando se ve la fila en B y C, entonces no hay scroll horizontal, el nombre se corta con elipsis antes que la cifra y los factores bajan | e2e | manual (script local) |
| T-F2-01 | F2 | Dada una cartelera cargada, cuando se abre Inicio, entonces el orden es portada, resultados, Movimiento de cuotas, noticias/próximas/eventos | integración | manual |
| T-F2-02 | F2 | Dada la portada, cuando se pulsa "Ver pronósticos", entonces se abre Cartelera | e2e | manual (script local) |
| T-F2-03 | F2 | Dado que no hay cartelera, cuando se abre Inicio, entonces la portada es un vacío que explica y lleva a Cargar | integración | manual |
| T-F3-01 | F3 | Dada una demo sin cuotas, cuando se abre Inicio, entonces `#vivo` mide ≤ 64 px y no hay SVG vacío | e2e | manual (script local) |
| T-F3-02 | F3 | Dado que llegan cuotas, cuando se abre `#vivo`, entonces la altura se anima una sola vez; el refresco siguiente no reanima (R8) | e2e | manual |
| T-F3-03 | F3 / R5 | Dado reduced-motion, cuando llegan cuotas, entonces el bloque aparece sin desplazamiento | e2e | manual |
| T-F4-01 | F4 | Dada la cartelera, cuando se baja, entonces el índice queda pegado y sube con la barra que se esconde, sin hueco | e2e | manual |
| T-F4-02 | F4 | Dada una pelea visible, cuando entra al viewport, entonces su chip tiene `aria-current="true"` y marca no cromática | e2e | manual (script local) |
| T-F4-03 | F4 / R13 | Dados 1440 y 390 px con 8 chips, cuando se mide, entonces el índice tiene scroll propio y `scrollWidth` de la página ≤ ancho | e2e | manual (script local) |
| T-F4-04 | F4 / R6 | Dado foco en un chip, cuando se pulsa Enter, entonces salta a la pelea sin animación y el foco es visible | e2e | manual (script local) |
| T-F5-01 | F5 | Dada la pelea 1 abierta, cuando se mira, entonces "Anterior" no aparece o está deshabilitado con motivo; "Siguiente" nombra la pelea 2 | unit | sí (`ui_vida`) |
| T-F5-02 | F5 / R6 | Dada una pelea abierta, cuando se activa "Siguiente" con teclado, entonces cierra la actual, abre la destino sin animar y enfoca su título | e2e | manual (script local) |
| T-F6-01 | F6 | Dada una pelea con `mercado`, cuando se enfoca la barra, entonces el detalle trae modelo solo, la casa, combinado y cuotas, con `aria-describedby` | integración | sí (`ui_vida`) |
| T-F6-02 | F6 | Dada una pelea sin `mercado`, cuando se enfoca la barra, entonces el detalle dice solo la probabilidad final y "sin cuotas" | unit | sí (`ui_vida`) |
| T-F6-03 | F6 / R8 | Dado hover repetido, cuando entra y sale 5 veces, entonces no se apilan animaciones; Esc cierra; a 390 px abre con un toque | e2e | manual |
| T-F7-01 | F7 | Dados `wins`, `losses` y `slpm` de ambos lados, cuando se pinta el comparador, entonces hay filas A \| B y el lado mayor lleva peso y palabra | integración | sí (`ui_vida`) |
| T-F7-02 | F7 | Dado un dato faltante, cuando se pinta, entonces muestra "—" sin barra, nunca 0 | unit | sí (`ui_vida`) |
| T-F7-03 | F7 | Dado un peleador con menos de 3 peleas con resultado, cuando se calcula el % de victorias, entonces es "—" con causa en el texto accesible; con 3 o más, wins/(wins+losses) con coma y espacio fino | unit | sí (`ui_vida`) |
| T-F8-01 | F8 | Dada una fila que entra en pantalla, cuando ocurre la primera vez, entonces la cifra cuenta 0 a su valor y se escalona 28 ms con tope de 12 filas | e2e | manual |
| T-F8-02 | F8 / R5 / R8 | Dado reduced-motion o un refresco EN VIVO o cambio de pestaña, cuando vuelve la fila, entonces la cifra aparece final y nada se repite | e2e | manual |
| T-F9-01 | F9 | Dada la demo, cuando se abre Rankings o Peleadores, entonces dice que la demo no trae base, no "0 peleadores encontrados" | integración | manual (script local) |
| T-F9-02 | F9 | Dado un error de `/api/*`, cuando se muestra, entonces hay mensaje y "Reintentar" que repite la carga sin recargar | e2e | manual (script local) |
| T-F9-03 | F9 / R7 | Dada la carga, cuando se ve el esqueleto, entonces tiene la forma del contenido, sin salto de diseño y con contraste AA en B y C | e2e | manual |
| T-F10-01 | F10 | Dado cargar o soltar una cartelera, cuando cambia el contenido, entonces dura ≤ 240 ms y el nuevo sube 8 px | e2e | manual |
| T-F10-02 | F10 / R8 | Dado el poll de 2 s o el refresco EN VIVO, cuando se actualiza, entonces no hay transición | e2e | manual (script local) |
| T-F11-01 | F11 | Dado 1440 px, cuando se ve la cabecera, entonces `#titulo-cartelera` muestra el nombre completo, sin "(" ni "×" sueltos | e2e | manual (script local) |
| T-F11-02 | F11 / R13 | Dado 390 px, cuando se carga una cartelera, entonces el título se corta con elipsis, `title` trae el nombre completo y `#btn-soltar`, reloj y EN VIVO son visibles | e2e | manual (script local) |
| T-F12-01 | F12 | Dado DESIGN.md, cuando se revisa "### Movimiento", entonces cubre F3-F10 con propiedad, duración, curva y token, más R1-R5 | integración | manual |
| T-F13-01 | F13 | Dados README y `docs/portfolio.md`, cuando se siguen los enlaces, entonces ningún medio en `docs/media/` está roto | integración | manual |
| T-F13-02 | F13 / R17 | Dado `docs/portfolio.md`, cuando se cuenta, entonces está en español y ≤ ~200 líneas | integración | manual |

Transversales (R5, R6, R8, R13) sin feature propia: reduced-motion en T-F3-03 y T-F8-02;
teclado en T-F4-04 y T-F5-02; alta frecuencia en T-F6-03, T-F8-02 y T-F10-02; 390 px en
T-F1-04, T-F4-03 y T-F11-02. Además, el script e2e recorre todas las pestañas a 390 px en B y C
y verifica `document.documentElement.scrollWidth ≤ 390` (R13).

## 4 Checklist manual por recorrido

Hacer cada recorrido en B y C, 1440 y 390 px, tema claro y oscuro.

**J1 — Abrir la demo y entender quién gana la estelar**
- [ ] Inicio muestra primero la portada con la estelar y su "Gana X" (T-F2-01, T-F1-01).
- [ ] No hay gráfico vacío grande; `#vivo` es una franja (T-F3-01).
- [ ] La entrada a la jaula ocurre una vez por visita y no se rehizo.

**J2 — Recorrer la cartelera con índice y anterior/siguiente**
- [ ] El índice queda pegado, el chip activo cambia al bajar y la página no se ensancha (T-F4-01..03).
- [ ] Tab llega a chips y a "Anterior/Siguiente"; Enter salta sin animar (T-F4-04, T-F5-02).
- [ ] Las filas llenan barras y cuentan una sola vez (T-F8-01).

**J3 — Comparar peleadores y leer el detalle de la barra**
- [ ] El detalle de la barra abre con hover, foco y toque; Esc lo cierra (T-F6-01..03).
- [ ] El comparador marca el lado mayor con peso y palabra; "—" para faltantes (T-F7-01..03).
- [ ] Sin mercado el detalle dice "sin cuotas".

**J4 — Cargar una cartelera y ver la transición**
- [ ] Soltar y volver a cargar funde y entra subiendo 8 px (T-F10-01).
- [ ] Esqueleto al cargar, error con "Reintentar" al cortar la red (T-F9-02..03).
- [ ] El poll de 2 s no dispara transición (T-F10-02).

**J5 — Armar una combinada**
- [ ] Agregar y quitar piernas no dispara animaciones nuevas ni rompe el 390 px (R8, R13).
- [ ] Cifras con coma es-CL, espacio fino antes de "%" y `tabular-nums` (R14, R15).
- [ ] Foco visible en todos los controles (R6).

**Siempre:** con `prefers-reduced-motion: reduce` no hay desplazamientos ni escalas, solo
fundidos y el destello de EN VIVO (R5). Probar con Chromium emulando la preferencia.

## 5 Datos de prueba

- `webui/demo/*.json` — verificado por el jefe: `betano_gamrot_salkilld` (8 peleas: 2 fuerte,
  1 buena, 2 justa, 3 NO FIABLE), `betano_medic_rodriguez` (4: 3 fuerte, 1 justa) y
  `manual_con_avisos` (12: 1 fuerte, 2 buena, 2 justa, **2 moneda**, 5 NO FIABLE). T-F1-02 se prueba
  con `--demo manual`; todas traen `mercado` y ninguna es por el título.
- `cards/ejemplo_con_cuotas.csv` — cartelera con cuotas para T-F3-02, T-F6-01 y el vivo.
- `tests/fixtures/` — fixtures existentes para las pruebas Python y Node.
- Casos límite se arman en línea: dato faltante, < 3 peleas, sin `mercado`, nombre muy largo.

## 6 Definición de terminado (DoD)

Una feature F# está terminada cuando:
- [ ] Sus casos T-F#-NN automatizados están en `tests/ui_*.test.cjs` y pasan; el resto está
  marcado en la checklist (R11).
- [ ] `python -m unittest discover -s tests -t .` solo falla en los 2 previos; `node --test`,
  `test_analisis.js` y `node --check` en verde (R11, R12).
- [ ] Solo `transform`/`opacity` más lo sancionado, duraciones con tokens `--dur-*` y `MOV`,
  escalonado 28 ms tope 12, sin interrupciones apiladas (R1-R4).
- [ ] Reduced-motion, teclado y alta frecuencia cumplen (R5, R6, R8) y el contraste AA pasa
  `ui_contraste.test.cjs` en B, C, claro y oscuro (R7).
- [ ] Cero dependencias, CDN o build; la página abre sin red (R9).
- [ ] `git diff` vacío en `src/`, `modelado/`, `config.py`, `webui/*.py` (R10).
- [ ] Sin scroll horizontal a 390 px en todas las pestañas, B y C (R13).
- [ ] Cifras con coma es-CL, espacio fino y `tabular-nums` (R14, R15); sin listener de scroll
  que lea layout (R16).
- [ ] Docs nuevos o tocados en español, ≤ ~200 líneas, con IDs cruzados (R17).
