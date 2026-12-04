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

## 3 Comportamiento esperado

### F1 Jerarquía del pronóstico en la fila plegada
- Plegada, cada fila dice primero quién gana: el nombre del favorito del modelo con su probabilidad
  final ("Gana Gamrot · 64 %"); el otro nombre y su cifra quedan atenuados, con contraste AA igual.
- Debajo o al lado van los factores clave en este orden: sello de confianza (vocabulario de
  PRODUCT.md), valor según `mercado.veredicto` (o "sin cuotas"), método probable (`metodo`).
- La barra de reparto se mantiene, con el lado ganador marcado por algo más que color.
- En C el lápiz sigue encerrando al ganador; en B la jerarquía se lee con tipografía y peso.
- A 390 px la fila cabe sin scroll horizontal: el nombre del ganador se corta con elipsis antes que
  la cifra, y los factores bajan a una segunda línea.

### F2 Inicio reordenado
- Con cartelera cargada, lo primero bajo la cabecera es su portada: nombre, fecha, número de peleas,
  estelar con su pronóstico (formato F1) y el botón "Ver pronósticos", que lleva a Cartelera.
- Después van los resultados de las últimas carteleras, luego Movimiento de cuotas (F3) y al final
  Noticias, Próximas y Eventos.
- Las columnas sin contenido muestran su estado vacío de una línea (F9), no textos sueltos.
- La entrada de Inicio sigue ocurriendo una vez por visita, como hoy, en ambos estilos.

### F3 Vivo compacto sin datos
- Sin peleas con cuotas, `#vivo` es una franja de una línea (≤ 64 px de alto) que dice que no hay
  cuotas en vivo y por qué; no aparece el gráfico SVG vacío de ~300 px.
- Cuando llegan cuotas, el bloque se abre al gráfico completo una sola vez (altura animada como un
  combate); los refrescos siguientes no lo vuelven a animar.

### F4 Índice de peleas sticky con scroll-spy
- Al bajar por la cartelera el índice queda pegado bajo la cabecera; cuando la barra superior se
  esconde al bajar, el índice sube con ella y no deja hueco.
- El chip de la pelea visible queda marcado (`aria-current="true"` y una marca que no es solo color);
  si queda fuera del índice, el índice se desplaza para mostrarlo.
- Los chips que no caben se recorren con scroll horizontal propio del índice; la página no se
  ensancha (a 1440 y a 390 px).
- Click o Enter en un chip lleva a esa pelea; con teclado el salto es inmediato.

### F5 Anterior / siguiente pelea
- Una pelea abierta muestra "Anterior" y "Siguiente" con el nombre de la pelea destino; en los
  extremos el botón correspondiente no aparece o está deshabilitado con su motivo.
- Activarlo abre la pelea destino, la lleva a la vista y le pasa el foco a su título.
- Con teclado no hay animación; con mouse, el desplazamiento usa `--dur-viaje`.

### F6 Detalle de la barra al pasar mouse o foco
- Al pasar el mouse o enfocar la barra aparece un detalle con: el modelo solo (`p_modelo_a`), le da
  la casa (`p_mercado_a`), combinado (`p_final_a`) y las cuotas (`cuota_a`, `cuota_b`).
- Sin `mercado`, el detalle muestra solo la probabilidad final y "sin cuotas".
- Se cierra con Esc, al salir el mouse o al perder el foco; está asociado a la barra con
  `aria-describedby`. A 390 px se abre con un toque y se cierra con otro toque o fuera.
- Entra en `--dur-entrada` y sale en `--dur-salida`; repetir el hover no reanima nada que ya esté
  visible.

### F7 Comparador cara a cara
- Dentro de la pelea abierta, filas en espejo A | B con: probabilidad final, récord (W-L),
  % de victorias (wins / (wins + losses)), golpes por minuto (`slpm`) y peleas registradas
  (`n_peleas_hist`).
- En cada fila el lado mayor se marca con peso y palabra o ícono, no solo color.
- Un dato que falta se muestra como "—" sin barra; nunca como 0.
- Las barras se llenan al abrir la pelea (420 ms, igual que las de método). En C se dibuja como
  acta; en B como gráfica de transmisión. A 390 px las filas no desbordan.

### F8 Barras y cifras de la fila al entrar en pantalla
- La primera vez que una fila plegada entra en pantalla, su barra se llena desde su esquina y su
  cifra cuenta de 0 a su valor (`--dur-conteo`), escalonado 28 ms con tope de 12 filas.
- Ocurre una vez por cartelera: volver a subir, refrescar EN VIVO o cambiar de pestaña no la repite.
- Con "menos movimiento" la cifra aparece final y la barra solo se funde.

### F9 Estados de carga, vacío y error
- Carga: esqueleto con la forma del contenido (filas, columnas), sin saltos de diseño al llegar.
- Vacío: una frase que explica la causa y el siguiente paso. En demo, Rankings y Peleadores dicen
  que la demo no trae base de peleadores, en vez de "0 peleadores encontrados".
- Error: mensaje claro y botón "Reintentar" que repite la carga sin recargar la página.
- Mismo lenguaje visual en B y en C; contraste AA.

### F10 Transición al cambiar de cartelera
- Al cargar otra cartelera o soltarla, el contenido viejo se funde y el nuevo entra subiendo 8 px,
  en ≤ 240 ms en total; después corren las entradas ya existentes ("Cartelera nueva").
- El poll de `/api/estado` cada 2 s y el refresco de EN VIVO no disparan esta transición.

### F11 Arreglo de la cabecera
- A 1440 px `#titulo-cartelera` muestra el nombre completo de la cartelera; no quedan "(" ni "×"
  sueltos.
- A anchos menores el título se corta con elipsis y conserva el nombre completo en `title`;
  `#btn-soltar`, el reloj y el indicador EN VIVO siguen visibles y usables a 390 px.

### F12 DESIGN.md con reglas de movimiento
- "### Movimiento" incluye cada animación nueva (F3, F4, F5, F6, F7, F8, F9, F10) con propiedad,
  duración, curva y token.
- Contiene las reglas no negociables de R1-R5 y la lista de lo que no se anima.

### F13 Docs de portafolio
- `docs/portfolio.md` (≤ ~200 líneas) muestra la página con capturas a 1440 y 390 px en B y C, y GIFs
  cortos de F1, F4, F7 y la entrada a la jaula.
- El README enlaza a `docs/portfolio.md`; ningún enlace a medios queda roto.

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

- 2026-12-04 — Se mantienen los dos estilos (B y C) aunque el dueño llame "Tarjeta del juez" al
  actual; todo lo nuevo se verifica con capturas en ambos.
- 2026-12-04 — Ninguna librería de animación; CSS transitions + WAAPI.
- 2026-12-04 — El comparador (F7) usa solo los datos de `/api/estado` (récord, `slpm`,
  `n_peleas_hist`, probabilidad); no llama a `/api/peleadores/{id}`, que no existe en demo.
- 2026-12-04 — La skill `redesign-existing-projects` no existe; se usó `design-taste-frontend`.
- 2026-12-04 — Los 2 fallos previos de pruebas (`test_scripts_simular` por CRLF en Linux y
  `test_cuotas_fuentes` por Polymarket) no se tocan.
- 2026-12-04 — El movimiento que ya funciona no se rehace; se completa donde falta y se documenta.
- 2026-12-04 — El índice (F4) acompaña a la barra superior que se esconde al bajar.

- 2026-12-04 — (P1 resuelta) F1 usa un verbo según la confianza, para no vender seguridad:
  fuerte/buena/justa → "Gana X"; moneda → "Parejo · X"; NO FIABLE → "Sin datos fiables · X". El sello
  de confianza va siempre al lado.
- 2026-12-04 — (P2 resuelta) Los medios nuevos van a `docs/media/`, como pidió el dueño;
  `docs/capturas/` queda intacta.
- 2026-12-04 — (P3 resuelta) Capturas y GIFs se generan con Playwright y ffmpeg ya instalados en el
  entorno, sin agregarlos como dependencia del proyecto.
- 2026-12-04 — (P4 resuelta) "Siguiente/Anterior" cierra la pelea actual y abre la destino: la página
  no crece sin control y el foco queda en un solo lugar.
- 2026-12-04 — (P5 resuelta) El % de victorias se muestra solo con 3 o más peleas con resultado; si
  no, "—" con la causa en el texto accesible.
- 2026-12-04 — (P6 resuelta) Sin cartelera cargada, la portada es un estado vacío que explica y lleva
  a Cargar; después siguen los resultados.

- 2026-12-04 — (plan) Los verbos de F1 llevan siempre la cifra; el valor de `mercado.veredicto` se
  resume en palabra corta como en Combinada; F6 también va en la fila plegada, solo con mouse.

## 7 Preguntas abiertas

- Ninguna abierta al cerrar el TRD: las seis del arquitecto se resolvieron arriba (P1-P6). Si el
  dueño prefiere otra opción, cada decisión está aislada en su F#.
