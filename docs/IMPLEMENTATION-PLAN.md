# Plan de implementación — Página viva (rama `ui/alive`)

Fecha: 2026-12-04 · Fuentes: `.orquestar/brief.md` (reparto del jefe), `docs/TRD.md` (F1-F13, R1-R17),
`docs/APP-FLOW.md` (S#, J#), `docs/TESTING-GUIDE.md` (T-F#-NN). Pasos P01-P14 en 4 olas.

## 1 Reglas para builders

- **Solo los archivos asignados** al paso. Otro archivo = parar y anotarlo en "Dudas" del traspaso.
  Excepción: un script de verificación propio en `.orquestar/pNN.js` (no se versiona).
- **Un paso = un builder.** En una ola los archivos son disjuntos; nadie toca los de otro paso.
- **VERIFICAR una vez**, al final, con el comando del paso. Si falla, arreglar y repetir solo ese.
- **Traspaso** en `.foreman/traspasos/P##.md` con el formato de `foreman/core/plantillas/traspaso.md`
  (Hecho, Pendiente, Decisiones, Descartado, Dudas, Evidencia: comando, resultado, diff `+N -M`).
- Las casillas `[x]` las marca **el jefe** al cerrar cada ola (en paralelo, dos builders no editan
  este archivo a la vez).
- **R12 y marcadores de pruebas:** no renombrar ni mover `const NBSP_FINO =`, `const SILUETA =`,
  `function cargarFotos(`, `const claseConf =`, `function mejorMetodo(`, ni ninguna cadena que las
  pruebas buscan con `indexOf` (listarlas con `grep -ho "indexOf('[^']*'" tests/ui_*.test.cjs`).
- **Módulos nuevos** (`indice`, `detalle`, `cara`, `entrada` `.js`): scripts clásicos cargados tras
  `app.js`; usan sus globales (`S`, `MOV`, `reducir()`, `porTeclado`, `EASE_OUT`, `EASE_IN_OUT`, `$`,
  `$$`, `esc`, `pct`, `cuota`). Cargables en `node:vm` sin DOM: todo acceso a DOM dentro de
  `if (typeof document !== 'undefined')`; helpers puros como `function` de nivel superior. Se
  enganchan con un `MutationObserver` (childList) sobre `#peleas` y son idempotentes: tras cada
  repintado re-inyectan sin duplicar. `S.otraCartelera` true = otra cartelera; false = EN VIVO.
- Movimiento: R1-R8 del TRD. Datos de la pelea: `S.datos.peleas` por `id` (`data-combate`, `#pelea-<id>`).
- Visual: demo en http://127.0.0.1:8000 (si no responde, `python -m webui.server --demo` en segundo
  plano). Capturas con `NODE_PATH=$(npm root -g) node .orquestar/verificar.js <pestaña> [b|juez] [ancho] [png] [--abrir]`.
- **No `git commit`**: lo hace el jefe al cerrar cada ola. Nada fuera de lo permitido por R10.

## 2 Fases

### Ola 1 — Base y módulos independientes
- [x] **P01** — Arreglo de la cabecera
  - Features/pantallas: F11 · S1-S8 (cabecera común)
  - Archivos: `webui/static/style.css`
  - Cambio: en la cabecera (style.css 262-321) dar a `#titulo-cartelera` `min-width:0`, `flex:1 1 auto`,
    `overflow:hidden`, `text-overflow:ellipsis`, `white-space:nowrap`, y que `.cabecera-acciones`
    no lo aplaste. El `title` con el nombre completo ya lo pone app.js:580; no tocar JS.
  - Acepta: T-F11-01, T-F11-02 · R7, R13
  - VERIFICAR: `NODE_PATH=$(npm root -g) node .orquestar/p01.js` (capturas B/C a 1440 y 390; imprime
    ancho de `#titulo-cartelera` > 120 px a 1440, `scrollWidth ≤ 390` y visibilidad de `#btn-soltar`,
    `#reloj-caja`, `#vivo-caja`)
  - Skills: impeccable · Turnos: 30
- [x] **P02** — Vivo compacto sin datos
  - Features/pantallas: F3 · S1
  - Archivos: `webui/static/vivo.js`, `webui/static/vivo.css`
  - Cambio: sin peleas con cuotas (vivo.js:368) no llamar a `graficoVacio()` (387-401): `#vivo` queda
    como franja de una línea ≤ 64 px con la causa. Al llegar cuotas, abrir al gráfico una sola vez
    (altura como combate, `--dur-entrada`); los refrescos no reaniman. Mantener `module.exports`.
  - Acepta: T-F3-01 (T-F3-02, T-F3-03 en checklist) · R5, R8
  - VERIFICAR: `node --test tests/ui_vivo.test.cjs && NODE_PATH=$(npm root -g) node .orquestar/p02.js`
    (mide alto de `#vivo` ≤ 64 y que no hay `svg` vacío, B y C)
  - Skills: impeccable, animate · Turnos: 45
- [x] **P03** — Estados vacío/error en Rankings y Peleadores
  - Features/pantallas: F9 · S3, S4
  - Archivos: `webui/static/explorar.js`, `webui/static/explorar.css`
  - Cambio: helper puro `vacioExplorar(d)` antes de `async function cargarRankings(` (rango que ya
    carga `ui_explorar.test.cjs`): en demo sin base dice que la demo no trae base de peleadores (en vez
    de "0 peleadores encontrados", explorar.js:349). Error de `/api/*` con mensaje y "Reintentar" que
    repite la carga; esqueleto con la forma de las filas.
  - Acepta: T-F9-01, T-F9-02 (T-F9-03 en checklist) · R6, R7
  - VERIFICAR: `node --test tests/ui_explorar.test.cjs && NODE_PATH=$(npm root -g) node .orquestar/verificar.js peleadores b 390 .orquestar/logs/p03.png`
  - Skills: impeccable, ui-ux-pro-max · Turnos: 40
- [x] **P04** — Índice sticky con scroll-spy y anterior/siguiente
  - Features/pantallas: F4, F5 · S2
  - Archivos: `webui/static/indice.js`, `webui/static/indice.css`
  - Cambio: helper puro `vecinas(ids, id)` → `{ anterior, siguiente }` (null en extremos). Índice
    `.pelea-indice` (app.js:969) sticky bajo la cabecera; con `html.cab-oculta` (app.js:3422) sube sin
    hueco; las reglas se sobrescriben en indice.css. Scroll-spy con IntersectionObserver: chip con
    `aria-current="true"` + marca no cromática y desplazado a la vista. En la pelea abierta, botones
    "Anterior/Siguiente" con el nombre destino; cierran la actual, abren la destino, enfocan su título;
    con teclado sin animar, con mouse `--dur-viaje`.
  - Acepta: T-F4-02, T-F4-03, T-F4-04, T-F5-01, T-F5-02 (T-F4-01 en checklist) · R6, R13, R16
  - VERIFICAR: `node --check webui/static/indice.js && NODE_PATH=$(npm root -g) node .orquestar/p04.js`
    (baja la cartelera, lee `aria-current`, Tab+Enter en chip y en "Siguiente", `scrollWidth` a 1440/390)
  - Skills: animate, impeccable · Turnos: 60
- [x] **P05** — Detalle de la barra
  - Features/pantallas: F6 · S2
  - Archivos: `webui/static/detalle.js`, `webui/static/detalle.css`
  - Cambio: helper puro `textoDetalle(p)` → líneas modelo solo (`p_modelo_a`), la casa
    (`p_mercado_a`), combinado (`p_final_a`), cuotas (`cuota_a`, `cuota_b`); sin `mercado`, solo
    probabilidad final y "sin cuotas". Sobre `.duelo-barra` (`barraDuelo`, app.js:1710) de la pelea
    abierta: `tabindex="0"`, `aria-describedby`; abre con hover/foco/toque, cierra con Esc, salida o
    blur; entra `--dur-entrada`, sale `--dur-salida`, sin reanimar lo visible.
  - Acepta: T-F6-01, T-F6-02 (T-F6-03 en checklist) · R4, R6, R8, R14, R15
  - VERIFICAR: `node --check webui/static/detalle.js && NODE_PATH=$(npm root -g) node .orquestar/p05.js`
    (enfoca la barra, lee el detalle y `aria-describedby`, Esc lo cierra)
  - Skills: animate, impeccable · Turnos: 50

**H1** (tras ola 1): cabecera sin aplastarse, vivo compacto, Rankings/Peleadores con estados,
índice sticky con anterior/siguiente y detalle de barra; `node --test tests/*.test.cjs` y
`node --check webui/static/*.js` verdes; capturas B/C 1440/390 revisadas por el jefe.

### Ola 2 — Cartelera: fila, cara a cara, entrada
- [x] **P06** — Jerarquía del pronóstico en la fila plegada
  - Features/pantallas: F1 · S2 (y la estelar de S1 en P09)
  - Archivos: `webui/static/app.js`, `webui/static/style.css`
  - Cambio: helper puro `veredictoFila(p)` justo antes de `function repartoPlegado(` (app.js:1967,
    dentro del rango `const claseConf =` … `function mejorMetodo(` que cargan las pruebas). Devuelve
    `{ lado, texto, cifra, factores }`. Verbo según `p.confianza`: fuerte/buena/justa → "Gana X";
    moneda → "Parejo · X"; NO FIABLE → "Sin datos fiables · X" (X = favorito por `p_a ≥ p_b`; cifra
    con `pct(x, 0)`). Factores en orden: sello, valor (`mercado.veredicto` o "sin cuotas"), método
    (`mejorMetodo(p.metodo)`). Usarlo en `combatePlegable` (1982); perdedor atenuado con AA; a 390 px
    elipsis en el nombre antes que la cifra y factores a segunda línea.
  - Acepta: T-F1-01, T-F1-02, T-F1-03, T-F1-04 · R7, R12, R13, R14, R15
  - VERIFICAR: `node --test tests/ui_cards.test.cjs tests/ui_contraste.test.cjs && NODE_PATH=$(npm root -g) node .orquestar/verificar.js cartelera juez 390 .orquestar/logs/p06.png`
  - Skills: impeccable, design-taste-frontend · Turnos: 55
- [x] **P07** — Comparador cara a cara
  - Features/pantallas: F7 · S2
  - Archivos: `webui/static/cara.js`, `webui/static/cara.css`
  - Cambio: helper puro `filasCara(p)` → filas probabilidad, récord W-L, % victorias, `slpm`,
    `n_peleas_hist` con `{ a, b, mayor }`; faltante = "—" sin barra (nunca 0); % victorias
    `wins/(wins+losses)` solo con ≥ 3 peleas con resultado, si no "—" con causa accesible. Inyecta en
    la pelea abierta; lado mayor con peso y palabra; barras scaleX 420 ms al abrir; acta en C,
    transmisión en B.
  - Acepta: T-F7-01, T-F7-02, T-F7-03 · R1, R5, R7, R13, R14, R15
  - VERIFICAR: `node --check webui/static/cara.js && NODE_PATH=$(npm root -g) node .orquestar/verificar.js cartelera juez 390 .orquestar/logs/p07.png --abrir`
  - Skills: impeccable, animate, ui-ux-pro-max · Turnos: 55
- [x] **P08** — Barras y cifras de la fila al entrar en pantalla
  - Features/pantallas: F8 · S2
  - Archivos: `webui/static/entrada.js`, `webui/static/entrada.css`
  - Cambio: helper puro `retrasoEntrada(i)` = `min(i, 12) × 28` ms. IntersectionObserver sobre las
    filas plegadas: la primera vez, barra con scaleX desde su esquina (como `llenarDesde`, app.js:1316)
    y cifra con `contar()` (1444); un registro por `S.claveCartelera` evita repetir. Sin efecto si
    `S.otraCartelera === false`, al cambiar de pestaña o con `reducir()` (cifra final, barra fundida).
  - Acepta: T-F8-01, T-F8-02 (checklist) · R1-R5, R8, R16
  - VERIFICAR: `node --check webui/static/entrada.js && NODE_PATH=$(npm root -g) node .orquestar/p08.js`
    (graba frames al bajar; confirma una sola animación por fila y ninguna tras un poll)
  - Skills: animate, choreograph, animation-performance · Turnos: 50

**H2** (tras ola 2): fila plegada con "Gana X · 64 %", cara a cara y entradas una vez por cartelera
en B y C; suites node verdes; `ui_contraste.test.cjs` verde.

### Ola 3 — Inicio, estados de Cartelera, transición y pruebas
- [x] **P09** — Inicio reordenado, esqueleto/error de Cartelera y transición
  - Features/pantallas: F2, F9, F10 · S1, S2, S6
  - Archivos: `webui/static/index.html`, `webui/static/app.js`, `webui/static/style.css`
  - Cambio: en `#tab-inicio` (index.html 142-177) orden portada → `#resultados` → `#vivo` →
    noticias/próximas/eventos; la portada (hoy `#inicio-actual`) con nombre, fecha, nº de peleas,
    estelar con `veredictoFila` y "Ver pronósticos" (`data-ir`); sin cartelera, vacío que lleva a
    Cargar. Columnas vacías de una línea. Esqueleto y error con "Reintentar" en Cartelera. Con
    `S.otraCartelera === true`, fundido + subida 8 px ≤ 240 ms antes de "Cartelera nueva"; nunca en el
    poll ni EN VIVO.
  - Acepta: T-F2-01, T-F2-02, T-F2-03, T-F9-02, T-F9-03, T-F10-01, T-F10-02 · R5, R8, R12
  - VERIFICAR: `node --test tests/*.test.cjs && NODE_PATH=$(npm root -g) node .orquestar/p09.js`
    (orden de Inicio, clic en "Ver pronósticos", sin transición tras 3 polls)
  - Skills: choreograph, impeccable, animate · Turnos: 60
- [x] **P10** — Pruebas de los helpers nuevos
  - Features/pantallas: F1, F4, F5, F6, F7, F8, F9
  - Archivos: `tests/ui_vida.test.cjs`
  - Cambio: con `vm` cargar de app.js `const NBSP_FINO =`…`const cls =`, `const claseConf =`…
    `function mejorMetodo(` y `function mejorMetodo(`…`function tabla(`; cargar enteros `indice.js`,
    `detalle.js`, `cara.js`, `entrada.js` en el mismo contexto. Probar `veredictoFila`, `vecinas`,
    `textoDetalle`, `filasCara`, `retrasoEntrada` con `webui/demo/*.json` y casos en línea.
  - Acepta: T-F1-01, T-F1-02, T-F1-03, T-F5-01, T-F6-01, T-F6-02, T-F7-01, T-F7-02, T-F7-03 · R11, R12
  - VERIFICAR: `node --test tests/*.test.cjs`
  - Skills: — · Turnos: 45

**H3** (tras ola 3): todas las pruebas verdes: `python -m unittest discover -s tests -t .` solo con
los 2 fallos previos; `node --test tests/*.test.cjs`, `node tests/test_analisis.js`,
`node --check webui/static/*.js`; `git diff` vacío en `src/`, `modelado/`, `config.py`, `webui/*.py`.

### Ola 4 — Documentación, verificación y cierre
- [x] **P11** — DESIGN.md con reglas de movimiento
  - Features/pantallas: F12
  - Archivos: `DESIGN.md`
  - Cambio: ampliar "### Movimiento" (DESIGN.md:589-647) con una fila por F3-F10 (propiedad,
    duración, curva, token), reglas R1-R5 y la lista de lo que no se anima (APP-FLOW §5).
  - Acepta: T-F12-01 · R17
  - VERIFICAR: `grep -cE "F(3|4|5|6|7|8|9|10)\b" DESIGN.md && wc -l DESIGN.md`
  - Skills: review-animations · Turnos: 35
- [ ] **P12** — Portafolio con capturas y GIFs
  - Features/pantallas: F13
  - Archivos: `docs/portfolio.md`, `docs/media/*`, `README.md`
  - Cambio: capturas B/C a 1440 y 390 px y GIFs cortos de F1, F4, F7 y la entrada a la jaula
    (Playwright + ffmpeg del entorno, sin dependencias); `docs/portfolio.md` ≤ ~200 líneas; enlace
    desde README.
  - Acepta: T-F13-01, T-F13-02 · R9, R17
  - VERIFICAR: `grep -oE "media/[^) ]+" docs/portfolio.md README.md | cut -d: -f2 | sed 's#^#docs/#' | xargs ls -1 && wc -l docs/portfolio.md`
  - Skills: slack-gif-creator · Turnos: 50
- [x] **P13** — Verificación visual y de movimiento
  - Features/pantallas: F1-F11 · S1-S10, J1-J5
  - Archivos: `webui/static/*.css`, `indice.js`, `detalle.js`, `cara.js`, `entrada.js` (solo arreglos
    puntuales) y `.orquestar/p13.js`
  - Cambio: recorrer todas las pestañas en B/C, 1440/390, claro/oscuro y reduced-motion; detector de
    impeccable y revisión de review-animations; arreglar lo puntual y listar lo demás en el traspaso.
  - Acepta: checklist de TESTING-GUIDE §4 · R1-R8, R13
  - VERIFICAR: `node --test tests/*.test.cjs && NODE_PATH=$(npm root -g) node .orquestar/p13.js`
    (todas las pestañas, B/C, 390 px: `scrollWidth ≤ 390` y cero errores de consola)
  - Skills: impeccable, review-animations, animation-performance, find-animation-opportunities · Turnos: 60
- [ ] **P14** — Docs al día con lo construido
  - Features/pantallas: todas
  - Archivos: `docs/TRD.md`, `docs/APP-FLOW.md`, `docs/TESTING-GUIDE.md`, `docs/IMPLEMENTATION-PLAN.md`
  - Cambio: ajustar decisiones, columna "Automatizado" y estado real de cada paso; cada doc ≤ ~200
    líneas, en español, con IDs cruzados.
  - Acepta: R17
  - VERIFICAR: `wc -l docs/TRD.md docs/APP-FLOW.md docs/TESTING-GUIDE.md docs/IMPLEMENTATION-PLAN.md`
  - Skills: — · Turnos: 30

**H4** (final): docs y `docs/portfolio.md` al día; H3 sigue verde; el jefe abre un PR **draft** de
`ui/alive` a `main`.

## 3 Preguntas abiertas

Resueltas por el jefe el 2026-12-04 (también en TRD §6):
- F1: los tres verbos llevan la cifra ("Gana X · 64 %", "Parejo · X · 52 %", "Sin datos fiables ·
  X · 62 %").
- F1: `mercado.veredicto` se resume en palabra corta con el criterio de Combinada (app.js:2333) y el
  texto completo queda en `title`/texto accesible.
- F6: también en la fila plegada, **solo con mouse** (`hover: hover` y `pointer: fine`) y sin
  `tabindex` dentro del `<summary>`; con teclado el mismo dato está en la barra de la pelea abierta.
- P13: corre solo (sin otro builder en paralelo), así que puede hacer arreglos puntuales en `app.js`
  e `index.html` además de los listados.
- T-F9-03 y las e2e marcadas "no" quedan en la checklist manual.

## 4 Pendiente (trabajo futuro)

Lo no hecho al cerrar P13 (P12 y P14 en curso; ver TRD §6 y `docs/TESTING-GUIDE.md`):
- Token `--dur-*` para los 420 ms de las barras de F7 y F8 (hoy literal; cumple R2 a medias).
- CI con todas las pruebas de UI: hoy `pruebas.yml` solo corre `ui_cards.test.cjs`; usar
  `node --test tests/*.test.cjs`.
- Avisos preexistentes del detector de impeccable: 122 `font-size` y 41 colores fuera de DESIGN.md,
  fuentes Consolas y Cascadia Mono, radio `.7cqw` en `style.css`, `border-top` con redondeo en
  `explorar.css`.
- Versionar los e2e de Playwright (hoy en `.orquestar/`, sin versionar) para T-F2-02, T-F4-0x, etc.
- T-F6-03 y T-F9-03 quedan manuales (checklist de `docs/TESTING-GUIDE.md` §4).
- Ancho de `#titulo-cartelera` < 120 px en B a 1280 y 1024 px (F11; P01 lo dejó fuera de alcance).
