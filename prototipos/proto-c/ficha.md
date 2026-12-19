# Ficha de dirección — proto-c · TELEMETRÍA LUMINOSA

**Idea:** La portada muestra la pelea estelar como un campo de partículas tendido entre dos polos (esquina roja y esquina azul) que, al bajar, se ordena en una sola barra exacta de probabilidad, para que se entienda que el sitio convierte ruido en una medición, con su margen y sin promesas.

**Operación:** inferir (metáfora: campo de fuerzas → instrumento que mide) + diferenciar por polo (rojo/azul).
Técnica: la frontera de color del campo ya está en la probabilidad. Cada partícula tiene un valor `h ∈ [0,1]`; es roja si `h < p`. En el campo, `h` es su posición sobre la línea de fuerza; en la barra, es su posición horizontal. Por eso la frontera cae exactamente en el porcentaje, en las dos formas.

## Referencias (inspeccionadas: HTML descargado y revisado con grep el 2026-11-29)

| # | URL | Técnica comprobada | Qué tomo | Qué no |
|---|---|---|---|---|
| 1 | https://stripe.com | Sección de estadísticas: `stats-list__stat-value` con `font-variant-numeric: tabular-nums` (5 usos) sobre un fondo `stats-animation-gradient` que cambia de estado (`--night`, `--pre-dawn`, `--sunrise`, `--daytime`, `--dusk`, `--sunset`) | Cifras grandes tabulares que cuentan sin que salte el ancho; el fondo que cambia de tono según el dato | El morado corporativo, el globo, la grilla de tarjetas bento |
| 2 | https://www.apple.com/apple-fitness-plus/ | Animación ligada al scroll con anclas: `data-anim-keyframe='{"start":"a0t - 15vh", "end":"a0t", "opacity":[1,0], "anchors":[...]}'` y Lottie para los anillos | La coreografía anclada a la posición de un elemento (el campo se ordena hasta caer en el rectángulo real de la barra), no fundidos genéricos | Las fotos de producto a pantalla completa, el tono de marketing |
| 3 | https://vercel.com/ship (Vercel Ship 26) | Rótulos de instrumento: `font-mono` en 109 nodos, tipografía de display propia (`GeistPixel`, `font-pixel-circle`), grilla estricta (`grid-cols` ×77) | Metadatos en monoespaciada pequeña (unidades, fuentes, márgenes) junto a cifras grandes; alineación a una grilla estricta | El tema oscuro, la tipografía pixel, el tono de conferencia |

Referencia de lenguaje (sin inspección técnica, f1tv.formula1.com es una SPA que no entrega HTML útil): las gráficas de transmisión de F1 TV, con dos colores de equipo, la cifra grande y la diferencia en pequeño.

## Paleta 60/30/10 (tema claro)

| Rol | Hex | Uso |
|---|---|---|
| Principal 60 % — fondo | `#F2F4F7` | Fondo de página (hueso frío, gris con tinte azul) |
| Superficie | `#FFFFFF` | Paneles del instrumento |
| Línea fina | `#D3D9E2` | Reglas de 1 px, divisiones de escala |
| Secundario 30 % — tinta | `#0E1828` | Texto, reglas gruesas, cifras |
| Tinta suave | `#5A6577` | Texto secundario, rótulos mono |
| Acento 10 % | `#C8F03C` (lima eléctrica) | **Solo** el botón principal, la tecla Ctrl K y el dato que hay que mirar primero (el % del favorito). Siempre con tinta encima, nunca texto lima sobre claro |
| Polo rojo (dato) | `#E1382D` | Esquina roja: partículas, barra, línea de ELO |
| Polo azul (dato) | `#2152E3` | Esquina azul |

Rojo y azul son codificación de datos, no decoración: no aparecen en botones ni en titulares.

## Tipografías (libres, servidas localmente con @fontsource)

- **Titulares y cifras:** Archivo Variable (ejes `wght` 100–900 y `wdth` 62–125). Titulares ensanchados (`wdth` 118, peso 800, interlineado 0,95); cifras con `tabular-nums`.
- **Texto y rótulos:** IBM Plex Mono 400/500: unidades, fuentes, márgenes, metadatos. El texto corrido va en Archivo a ancho normal, peso 400, interlineado 1,55.
- Escala: 12 / 15 / 22 / 44 / clamp(56–168) px.

## Fondo (uno solo)

Un campo de partículas WebGL con un shader propio (React Three Fiber, `ShaderMaterial`, ~14 000 puntos en escritorio y 3 500 en móvil). Es el mismo lienzo fijo en todas las vistas: en la portada es el campo entre los dos polos, que con el scroll se ordena en la barra de la estelar; en las demás vistas queda en reposo, tenue, y se ordena en la barra de probabilidad de la vista (cara a cara). Sin degradados, sin resplandores, sin grilla de fondo.

## Elemento firma

Las partículas aterrizan en el rectángulo real del DOM de la barra de probabilidad (se mide con `getBoundingClientRect`), con la frontera roja/azul exactamente en el porcentaje. El cursor las aparta como un imán.

## Movimiento

1. **Entrada y scroll de la portada:** el campo respira entre los polos; las cifras cuentan hasta su valor; al bajar, el campo se ordena (scrub con ScrollTrigger) hasta formar la barra.
2. **Tarjeta → detalle:** View Transitions API. La fila de la pelea se expande hasta la cabecera del cara a cara; los nombres viajan a su lugar (`view-transition-name` compartido).
3. **Datos que se dibujan:** barras que se llenan con `scaleX`, línea de ELO que se traza con `stroke-dashoffset`, números con `tabular-nums` que cuentan. Botones que se hunden al presionar (`scale(0.97)`), con estados de carga y listo.

`prefers-reduced-motion`: el campo queda quieto y ya ordenado, sin conteos ni trazos (valor final directo), transiciones de vista en fundido corto.

## No se usará

Degradado azul→violeta, resplandores detrás del titular, tarjetas con ícono en fila, píldora encima del titular, palabras en cursiva, tema oscuro, sombras difusas, esquinas de 10 px (radio 2 px máximo), lenguaje de casa de apuestas («apuesta segura», «gana»), fotos o logos oficiales, cifras inventadas (un dato null se muestra como «sin dato»).

## Resultado de las revisiones

_Se completa al final._
