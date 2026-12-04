# TRD — Página viva (rama `ui/alive`)

Fecha: 2026-12-04 · Alcance: `webui/static/` y documentación · No existe `docs/ERS.md`.

## 1 Resumen

Se rehace la experiencia de la página web para que se sienta viva, se lea mejor y se mueva con
propósito: el pronóstico de cada pelea se entiende plegado, el Inicio parte por lo útil, la
cartelera se navega con un índice que acompaña, y el movimiento que falta se completa con las reglas
ya escritas en DESIGN.md. Todo se ve y se verifica en los dos estilos: B "Transmisión" (por defecto)
y C "Tarjeta del juez" (`data-estilo="juez"`).

**No se toca:** el modelo, el entrenamiento, el pipeline de datos ni la lógica de predicción
(`src/`, `modelado/`, `config.py`, `webui/*.py`), el contrato JSON de `/api/*` ni el movimiento que ya
funciona (entrar a la jaula, conteos, despliegue de combates, pestañas, repetición).

## 2 Features

| ID | Feature | Prioridad | Descripción corta |
|----|---------|-----------|-------------------|
| F1 | Jerarquía del pronóstico en la fila plegada | Must | "Gana X · 64 %", perdedor atenuado, factores clave: confianza, valor, método probable |
| F2 | Inicio reordenado | Must | Portada de la cartelera cargada primero; resultados y columnas después |
| F3 | Vivo compacto sin datos | Must | Sin cuotas, "Movimiento de cuotas" ocupa una franja de una línea, no un gráfico vacío |
| F4 | Índice de peleas sticky con scroll-spy | Must | Índice pegado, chip activo según la pelea visible, desborde con scroll propio |
| F5 | Anterior / siguiente pelea | Should | Navegar entre peleas desde una pelea abierta |
| F6 | Detalle de la barra al pasar mouse o foco | Should | Modelo solo / la casa / combinado / cuota en un detalle anclado a la barra |
| F7 | Comparador cara a cara | Should | Barras en espejo con lo que trae `/api/estado` dentro de la pelea abierta |
| F8 | Barras y cifras de la fila al entrar en pantalla | Should | Se llenan y cuentan una vez por cartelera |
| F9 | Estados de carga, vacío y error coherentes | Must | Esqueleto, vacío que explica y error con "Reintentar" |
| F10 | Transición al cambiar de cartelera | Could | Fundido corto al cargar o soltar una cartelera; nunca en refrescos |
| F11 | Arreglo de la cabecera | Must | `#titulo-cartelera` no se aplasta a ningún ancho |
| F12 | DESIGN.md con reglas de movimiento | Must | "### Movimiento" ampliado con lo nuevo y las reglas no negociables |
| F13 | Docs de portafolio con capturas y GIFs | Should | `docs/portfolio.md` + medios, enlazado desde README |

## 3 Comportamiento esperado (lo construido, ver trazas en `.foreman/traspasos/P01-P13.md`)

### F1 Jerarquía del pronóstico en la fila plegada (P06)
- `veredictoFila(p)` da "Gana X · 64 %"; X es el nombre completo si mide ≤ 12 caracteres, si no el
  apellido. El perdedor se atenúa con `data-fav` en `.combate-nombres` (color `--txt2`, AA igual).
- Factores (`.fila-factores`): sello de confianza, valor ("Con valor +x %" si VALOR y ev > 0; "Sin
  valor"; "Sin cuotas" sin mercado, texto largo en `title`) y método. El reparto lleva `data-num`.
- A 390 px los factores bajan a una segunda línea; el nombre se corta antes que la cifra.

### F2 Inicio reordenado (P09)
- Orden real: portada (`#inicio-actual`: nombre, fecha, nº de peleas, apuestas sugeridas, estelar con
  F1 y "Ver pronósticos" `data-ir`) → Resultados → Movimiento de cuotas (`#vivo`) → Noticias,
  Próximas y Eventos. Sin cartelera, la portada es un vacío con `data-ir="datos"`.
- Columnas sin contenido: `vacioColumna()`, una línea con causa. Entrada una vez por visita.

### F3 Vivo compacto sin datos (P02)
- Sin peleas con cuotas, `#vivo` es una franja de 59 px (título, causa, Actualizar), sin SVG.
  A ≤ 560 px la causa es corta ("Sin peleas con cuotas guardadas.") y no hay botón.
- Al llegar cuotas la altura se anima una vez (WAAPI, `MOV.entrada`, interrumpible); los refrescos no
  reanima; con reduced-motion salta. Con opciones pero sin pelea elegida queda el gráfico vacío.

### F4 Índice de peleas sticky con scroll-spy (P04)
- `.pelea-indice` pegado bajo la cabecera; con `.cab-oculta` sube con `translate` (`--dur-viaje`).
- La actual es la última sección cuyo top pasó la línea bajo cabecera+índice; chip con
  `aria-current="true"`, marca invertida y subrayado. Sobre la primera pelea no hay chip activo.
- Scroll propio del índice; la página no se ensancha. Teclado: salto inmediato.

### F5 Anterior / siguiente (P04)
- Botones al pie de `.combate-contenido` con el nombre destino; `vecinas(ids,id)` es puro. Se
  inyectan síncronos al pintar, para todas las peleas, sin duplicar (MutationObserver).

### F6 Detalle de la barra (P05, P13)
- Un nodo `#detalle-barra` (`role="tooltip"`, `popover="manual"`) reutilizado; tabla A | B con
  cabecera de apellidos (`tablaDetalle(p)`) y filas modelo solo, la casa, combinado y cuotas; sin
  `mercado`: probabilidad final y "Sin cuotas".
- Abre con hover (120 ms de espera), foco (instantáneo) o toque; cierra con Esc, salida, blur o
  toque fuera. Barras de pelea abierta: `tabindex=0` + `aria-describedby`. En la fila plegada
  (dentro del `summary`) solo con mouse (`hover:hover` y `pointer:fine`), sin `tabindex`.
- Entra `MOV.entrada` (translateY 4 px + scale .97), sale `MOV.salida`; entre barras solo se mueve.

### F7 Comparador cara a cara (P07, P13)
- Sección con rótulo visible "Cara a cara" (`h4.cara-titulo`, B y juez); `filasCara(p)` da 5 filas:
  probabilidad, récord, % victorias, `slpm`, peleas. Dato faltante "—" sin barra, con causa.
- Récord solo texto, sin barra ni mayor. Mayor: peso 800 + barra plena + palabra para lector; en
  juez el menor va rayado. Anima solo al abrir con mouse: 420 ms, escalón 28 ms, origen al centro.
  Teclado sin animar; reduced-motion fundido; un refresco EN VIVO no reanima (`data-animada`).

### F8 Barras y cifras al entrar en pantalla (P08)
- IntersectionObserver (0,3) sobre `#peleas [data-combate]`; filas fuera de vista quedan
  `.entrada-pendiente` hasta entrar. Barra scaleX 420 ms; cifras con `contar()` (`--dur-conteo`).
- Registro `vistas` por `S.claveCartelera` (no por `S.otraCartelera`): EN VIVO, volver a subir o
  cambiar de pestaña no repite. `retrasoEntrada(i)`: 28 ms, tope 12. Reduced-motion: fundido 160 ms.

### F9 Estados de carga, vacío y error (P03, P09)
- Rankings y Peleadores: vacío sin base ("Sin base local", cita README › Construir la base),
  "Sin resultados" con filtro, esqueleto de filas y error con "Reintentar" real.
- Cartelera: `esqueletoCartelera()` al arrancar y `errorCartelera()` con "Reintentar" (→ `tick()`).

### F10 Transición al cambiar de cartelera (P09)
- `transicionCartelera()`: fundido + 8 px, `MOV.entrada`, `EASE_OUT`; solo con `S.otraCartelera` y
  `S.claveAnterior` definido (no en primera carga ni poll). Reduced-motion: solo fundido.

### F11 Arreglo de la cabecera (P01)
- `#titulo-cartelera` con `min-width:120px` y elipsis; `title` con el nombre completo.
- 1361-1520 px oculta el texto del reloj (queda el punto; texto en `title`); 1361-1620 px con EN
  VIVO o repetición visibles oculta la caja de cartelera. A 390 px la caja ya está oculta.

### F12 DESIGN.md (P11, P13)
- "### Movimiento" cubre F3-F10 y R1-R5, R8 más "Lo que no se anima"; F2 y F10 confirmadas.

### F13 Docs de portafolio (P12, en curso)
- `docs/portfolio.md` (≤ ~200 líneas) con capturas a 1440 y 390 px en B y C y GIFs; README lo enlaza.

## 4 Requerimientos no funcionales

| ID | Tipo | Requerimiento medible |
|----|------|-----------------------|
| R1 | Rendimiento de animación | Solo se animan `transform` y `opacity`; además, clip-path, altura de `<details>` y trazo SVG, ya sancionados. Ninguna animación nueva toca width, height, top, left ni margin |
| R2 | Duraciones | Movimiento nuevo de UI ≤ 300 ms; conteo 560 ms y barras 420 ms como hoy. Solo tokens `--dur-*`, `--ease-*` y `MOV`; ningún valor suelto en ms |
| R3 | Escalonado | Desfase 28 ms con tope de 12 filas en toda entrada en lista |
| R4 | Interrupción | Toda animación parte del valor visible (transición CSS o WAAPI); no se apilan animaciones sobre el mismo elemento |
| R5 | Menos movimiento | Con `prefers-reduced-motion: reduce` no hay desplazamientos ni escalas; quedan fundidos y el destello de EN VIVO |
| R6 | Teclado | Todo control nuevo es alcanzable con Tab y usable con Enter/Espacio/Esc; nada se anima por una acción de teclado; foco visible en ambos estilos |
| R7 | Accesibilidad | Contraste WCAG AA (4,5:1 texto, 3:1 elementos de interfaz) en los dos temas y los dos estilos; el color nunca es la única señal; `tests/ui_contraste.test.cjs` verde |
| R8 | Alta frecuencia | El poll de 2 s, el refresco de EN VIVO, el hover repetido y los filtros no disparan animaciones nuevas |
| R9 | Dependencias | Cero dependencias nuevas, cero CDN, cero paso de build; la página abre sin red |
| R10 | Contrato | `git diff` vacío en `src/`, `modelado/`, `config.py`, `webui/*.py`; `/api/*` sin cambios |
| R11 | Pruebas | `python -m unittest discover -s tests -t .` solo con los 2 fallos previos; `node --test tests/*.test.cjs`, `node tests/test_analisis.js` y `node --check webui/static/*.js` en verde |
| R12 | Marcadores | No se renombran ni mueven `const NBSP_FINO =`, `const SILUETA =`, `function cargarFotos(`, `const claseConf =`, `function mejorMetodo(` |
| R13 | Responsivo | A 390 px, `document.documentElement.scrollWidth ≤ 390` en todas las pestañas, en B y C |
| R14 | Formato | Coma decimal es-CL y espacio fino antes de "%" en toda cifra nueva |
| R15 | Cifras | `font-variant-numeric: tabular-nums` en toda cifra nueva |
| R16 | Scroll | Scroll-spy (F4) y entradas (F8) usan IntersectionObserver; ningún listener de scroll lee layout en cada evento |
| R17 | Docs | Docs nuevos o tocados en español, ≤ ~200 líneas, con IDs cruzados |

## 5 Stack y restricciones

- HTML, CSS y JS vanilla, sin build, sin CDN, como hoy.
- **Sin librería de animación** (decisión del jefe): CSS transitions y WAAPI (`element.animate()`) ya
  cubren todo lo pedido, ya están en `app.js` con `MOV`, `reducir()` y `EASE_*`, y una librería
  rompería el principio "Local y sin red" y añadiría peso sin necesidad.
- Archivos permitidos: `webui/static/*`, `DESIGN.md`, `docs/*`, `README.md` y pruebas nuevas
  `tests/ui_*.test.cjs`. Cualquier otro archivo queda fuera.
- Pruebas nuevas cargan trozos de `app.js` por marcadores de texto, como las existentes.
- Cómo verlo: `python -m webui.server --demo` → http://127.0.0.1:8000, con capturas en B y C.


## 6 Decisiones y supuestos

- 2026-12-04 — Se mantienen los dos estilos (B y C); todo lo nuevo se verifica en ambos.
- 2026-12-04 — Sin librería de animación: CSS transitions + WAAPI. Movimiento existente no se rehace.
- 2026-12-04 — F7 usa solo `/api/estado`; no llama a `/api/peleadores/{id}` (no existe en demo).
- 2026-12-04 — Los 2 fallos previos (`test_scripts_simular` por CRLF, `test_cuotas_fuentes` por
  Polymarket) no se tocan. La skill `redesign-existing-projects` no existe; se usó `design-taste-frontend`.
- 2026-12-04 — (P1) F1: fuerte/buena/justa "Gana X"; moneda "Parejo · X"; NO FIABLE "Sin datos
  fiables · X"; siempre con cifra y sello. (P2) Medios en `docs/media/`. (P3) Capturas con Playwright
  y ffmpeg del entorno, no son dependencia. (P4) Anterior/Siguiente cierra la actual y abre la destino.
  (P5) % de victorias solo con ≥ 3 peleas con resultado. (P6) Sin cartelera, portada vacía que lleva a Cargar.
- 2026-12-04 — F6 también en la fila plegada, solo con mouse; el índice (F4) acompaña a la barra superior.

Decisiones de la implementación (2026-12-04, de los traspasos):
- 2026-12-04 — Inyección síncrona al pintar: `cara.js` e `indice.js` insertan cara a cara y
  Anterior/Siguiente en TODAS las peleas dentro del MutationObserver, antes de que
  `desplegarCombate` mida la altura; así abrir una pelea no salta de altura (P13).
- 2026-12-04 — Tokens `--dur-viaje` en lugar de `.28s` sueltos: índice, cabecera, aviso y guía-índice
  suben sincronizados a 300 ms (P13; R2).
- 2026-12-04 — Barras de cara/entrada usan 420 ms literal, sin token `--dur-*`: pendiente (R2, §4 del plan).
- 2026-12-04 — Perdedor atenuado por `data-fav` del padre: el test de marcadores exige `<b data-lado>`
  sin atributos (P06).
- 2026-12-04 — Registro de filas vistas por `S.claveCartelera`: `app.js` deja `S.otraCartelera` en
  false antes de que corra el observer (P08).
- 2026-12-04 — Detalle de la barra con `pointer-events:none`; los 120 ms de salida hacen de puente (P05).
- 2026-12-04 — `tests/test_zz_base_real` falla si la demo corre a la vez (escribe `data/ufc.db`):
  correr la suite Python con el servidor detenido (P14).
- 2026-12-04 — Los scripts Playwright `.orquestar/pNN.js` no se versionan; la cobertura versionada
  es `tests/ui_vida.test.cjs` (P10).

## 7 Preguntas abiertas

- Ninguna al cerrar el TRD. Pendientes de trabajo futuro: `docs/IMPLEMENTATION-PLAN.md` §4.
