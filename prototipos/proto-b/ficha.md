# Ficha de dirección — proto-b · "Póster cinético"

**Idea.** La portada muestra el nombre del evento impreso a dos tintas, como un afiche de serigrafía cuyas
planchas se descuadran con el cursor y el scroll, para que se entienda que cada pelea es la tensión entre dos
lados y que una predicción es una estimación con registro imperfecto, no una certeza.

**Operación.** Inferir (metáfora: el *registro de color* = la incertidumbre del modelo) y secuenciar (la
cartelera se compone fila a fila, de preliminar a estelar, como tipos móviles en una prensa).

## Referencias (inspeccionadas con playwright-cli: fuentes, scripts, canvas y captura)

| # | URL | Técnica medida | Qué tomo | Qué no |
|---|---|---|---|---|
| 1 | https://locomotive.ca/en | Lenis + GSAP + Three.js (`lenisVersion`, `gsapVersions`, `__THREE__`), titular de 70 px y tipografía propia *LocomotiveNew*; el hero corta las letras en franjas desplazadas sobre WebGL | Tipografía partida y desplazada como efecto principal; scroll suave con Lenis | El fondo negro y la tipografía serif fina |
| 2 | https://darkroom.engineering (ex Studio Freight, autores de Lenis) | Titular justificado a todo el ancho (178 px), columnas de metadatos tipo diccionario debajo de una regla fina, mono de 9 px, una sola tinta sobre fondo | Composición de póster: titular que llena el ancho, regla, columnas chicas de datos | La monocromía rojo sobre negro |
| 3 | https://basement.studio | Next.js + Three.js con tres canvas; pantallas con tramado (dither) y semitono dentro de la escena; Geist / Geist Mono | Semitono y tramado como textura que se genera en shader, no como imagen | La escena 3D de habitación y la estética oscura |

## Paleta 60/30/10 (impresión a dos tintas)

| Rol | Hex | Uso |
|---|---|---|
| Papel (60 %) | `#EDE6D6` | Fondo de todo |
| Papel sombra | `#DDD3BE` | Esqueletos, cajas de datos |
| Tinta (30 %) | `#1E2B5E` | Texto, reglas, esquina azul, plancha 2 |
| Tinta suave | `#56608A` | Texto secundario (gris teñido de la tinta) |
| Rosa fluor (10 %) | `#FF4FA3` | Solo: esquina rosa, botón principal, dato clave. Nunca en texto chico |
| Rosa texto | `#C8206F` | Cuando el rosa tiene que ser texto (≥ 4,5:1 sobre papel) |
| Sobreimpresión | `multiply` de rosa sobre tinta | Donde se cruzan las planchas |

Las dos esquinas son las dos tintas: **rosa** = esquina A (roja en la fuente), **azul tinta** = esquina B.

## Tipografías (libres, servidas localmente con @fontsource-variable)
- Titulares y números: **Anybody** variable (wdth 50–150, wght 100–900). El ancho se anima: los titulares se
  comprimen y expanden como tipos de madera.
- Texto y datos: **Archivo** variable, `tabular-nums` en cifras.
- Escala: 12 / 15 / 22 / 44 / clamp(64px, 15vw, 260px).

## Fondo (uno solo)
Papel de serigrafía: grano fino generado en el mismo shader del hero y, fuera del hero, un ruido SVG estático
al 6 %. Nada de degradados.

## Elemento firma
**El registro descuadrado.** Las dos planchas de color (rosa y azul) nunca calzan del todo: el cursor corre la
tinta en la portada y, en el cara a cara, el descuadre del retrato es proporcional a la incertidumbre del
pronóstico (si no hay dato, queda en registro y dice "sin dato").

## Movimiento
1. **Portada:** el nombre del evento en semitono a dos tintas sobre un plano WebGL; el cursor corre la tinta
   (deformación local + desplazamiento de planchas) y el scroll aumenta el descuadre y comprime el ancho.
2. **Cartelera que se compone:** con ScrollTrigger cada fila entra como tipos móviles (letras que caen en su
   caja con stagger, la regla se dibuja, los porcentajes cuentan, las barras se entintan).
3. **Fila → cara a cara:** View Transitions; los nombres de la fila crecen hasta el titular del detalle.
4. Botones que se hunden 2 px como un tipo en la prensa.

## No se usará
Rojo y negro, degradados, resplandores, vidrio, tarjetas con ícono, píldora sobre el titular, cursivas,
sombras difusas, esquinas redondeadas, fotos o logos oficiales, lenguaje de apuestas ("pick", "lock",
"apuesta segura").

## Resultado de revisión
_(se completa al final)_
