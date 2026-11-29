# Ficha de dirección — proto-a "ARENA NOCTURNA"

**Idea:** La portada muestra una arena a oscuras donde solo existe lo que la luz toca, para que se entienda que cada pelea es una estimación que se ilumina con datos. Lo que el modelo no sabe queda en penumbra.

**Operación:** secuenciar (técnica: descenso de cámara ligado al scroll, del techo de la arena a la lona; la cartelera se recorre en el orden de la noche, de preliminares a estelar) + diferenciar (esquina roja contra esquina azul como dos fuentes de luz que compiten por el mismo octágono).

## Referencias (inspeccionadas el 2026-11-29 bajando el HTML y los bundles con curl)

| Sitio | Técnica observada | Qué tomo | Qué no |
|---|---|---|---|
| https://www.igloo.inc | `App3D-*.js` (1,5 MB) con three.js: cámara que recorre una curva `CatmullRom` ligada al scroll (195 usos de scroll), `fog`, `transmission`/`refraction` para el hielo, mallas DRACO y texturas KTX2 | El scroll como grúa de cámara: no se "baja la página", se baja la cámara. Niebla para dar profundidad sin modelar nada | El hielo/refracción (caro y ajeno al tema), la carga pesada de assets |
| https://lusion.co | Astro + `hoisted.*.js` (1,25 MB) con three.js: ~100 `ShaderMaterial` propios, `fog`, `dither`, `bloom`, `InstancedMesh`, `AudioContext` | Luz que responde al cursor en una escena oscura, dither para que los degradados de luz no se vean en bandas, instancias para repetir piezas (postes, malla) baratas | El sonido, los objetos lúdicos flotantes |
| https://activetheory.net | Motor propio (Hydra) con configuración `uil.*.json`, el HTML solo trae el cargador; tipografía `nbarchitekt` | Una pantalla = una escena; tipografía técnica pequeña acompañando un 3D enorme; transiciones continuas sin cortes | El motor propio y la navegación críptica |

## Paleta 60/30/10

| Rol | Hex | Uso |
|---|---|---|
| Principal 60 % — fondo, penumbra | `#07090C` | Fondo de la arena y de toda la página |
| Superficie | `#0E1217` | Tarjetas, buscador, esqueletos |
| Línea | `#232A33` | Reglas, bordes de 1 px |
| Secundario 30 % — texto hueso frío | `#E6E3DC` | Titulares y texto |
| Texto apagado | `#8A9099` | Etiquetas, metadatos |
| Esquina roja (dato) | `#E0412F` | Solo luz y barras del lado rojo |
| Esquina azul (dato) | `#3A7BFF` | Solo luz y barras del lado azul |
| **Acento 10 % — luz de sodio** | `#FFB13B` | Solo el medidor de probabilidad central, el botón principal y el foco visible |

Rojo y azul son datos, no decoración: nunca aparecen como bloques de fondo, solo como luz (conos, reflejos en la lona) y como longitud de barra.

## Tipografías (servidas localmente con @fontsource)
- Titulares: **Big Shoulders Display** 800/900, mayúsculas condensadas, interlineado 0,9.
- Texto y cifras: **Archivo Variable** 400/600, cifras tabulares (`font-variant-numeric: tabular-nums`).
- Escala: 12 / 15 / 20 / 40 / clamp(64–200).
- Descartadas a propósito: Bebas Neue y Barlow Condensed (las que sugiere ui-ux-pro-max para "sports": las usa todo el mundo).

## Fondo (uno solo)
La propia arena en WebGL: oscuridad con niebla y conos de luz volumétricos (React Three Fiber + drei `SpotLight` volumétrico), más grano fino en el compositor. Nada de degradados ni resplandores CSS en el resto de la página: el resto vive sobre `#07090C` con la escena difuminada detrás.

## Elemento firma
El **medidor central de probabilidad**: una franja vertical de luz de sodio entre las dos barras enfrentadas, que se desliza hacia el lado favorecido y se enciende con la cifra. Es lo mismo que hacen las luces de la arena, en 2D.

## Movimiento
1. **Grúa de cámara**: el scroll de la portada baja la cámara desde el techo hasta la altura de la jaula (scrub con GSAP ScrollTrigger sobre Lenis). Las luces roja y azul siguen al cursor con retardo.
2. **Entrada a la jaula**: en la cartelera, cada pelea "se enciende" al entrar en pantalla: la barra se llena hacia el lado favorecido, la cifra cuenta hasta su valor y la incertidumbre aparece como un halo de grano alrededor del punto de corte.
3. **Tarjeta → detalle**: View Transitions API con `view-transition-name` compartido; la tarjeta se expande hasta el cara a cara o el perfil, nunca un corte.

## Móvil y movimiento reducido
- < 768 px o `hardwareConcurrency <= 4`: escena liviana (sin conos volumétricos, dpr 1, sin grano, menos postes) y la cámara se mueve por scroll igual.
- `prefers-reduced-motion`: cámara fija a media altura, sin seguimiento del cursor, las cifras aparecen sin contar y las transiciones son fundidos cortos.

## No se usará
Degradado azul→violeta, resplandor detrás del titular, tarjetas con íconos en fila, píldora sobre el titular, palabra en cursiva, glassmorfismo, esquinas redondeadas grandes (radio máx. 2 px), logos o fotos oficiales (solo iniciales y siluetas), lenguaje de casa de apuestas ("apuesta segura", "pick", "lock").

## Resultados de revisión
- `npx impeccable detect` sobre `/`, `#/pelea/11` y `#/peleador/israel-adesanya`: 0 hallazgos (antes: un antetítulo sobre un titular, glow de color, tracking ancho y un salto h1→h3; los cuatro corregidos).
- revision-web: sin hallazgos de "rompe". "Molesta" corregido: la arena seguía dibujando cada frame tras el velo en detalle; ahora pasa a `frameloop="demand"`.
- Build: JS 1.322 kB (375 kB gzip), CSS 20 kB, fuentes woff2 locales. Límite: un solo chunk con three.
