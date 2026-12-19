# Dirección visual — UFC Predictor (`proto-final`)

Vigente desde W19 (2026-12-18): "programa de mano". Reemplaza a la de cartel litográfico con Big Shoulders.
Las piezas viven en `src/final4.css`, que se carga al final y solo pisa tokens y componentes.

## 1. Idea y operación
- **Tipo de interfaz**: app web de datos deportivos (catálogo, buscador, comparador, historial, parlay) con portada de cartel.
- **Idea**: la portada muestra el video de las dos esquinas (rojo a la izquierda, azul a la derecha) con los apellidos de la estelar y sus banderas, para que se entienda que cada pelea es un cruce de dos peleadores medidos con honestidad.
- **Operación**: **diferenciar por ancho y por hoja**. Los nombres van ultracondensados y los rótulos expandidos, de la misma familia. Lo que manda en cada lista (el campeón o el #1, la estelar) va impreso en una hoja hueso con tinta negra sobre la noche.

## 2. Referencias reales
1. **Programas de mano de veladas de boxeo (Madison Square Garden, años 60 y 70)**. *Tomo*: hoja clara con tinta negra para el combate principal y mucho contraste entre el nombre gigante y los datos chicos. *No tomo*: el papel envejecido ni las ilustraciones.
2. **Gráficas de transmisión (tale of the tape, fichas de presentación de cada esquina)**. *Tomo*: la bandera del país de fondo, velada, detrás del nombre, una columna de datos con rótulo chico y valor grande, y el filo de color de la esquina. *No tomo*: biseles, brillos metálicos ni logos.
3. **UFC.com, listas de peleadores**. *Tomo*: la bandera plana 3:2 a la derecha del nombre, sin borde ni sombra. *No tomo*: marca, logo ni fotos.

## 3. Paleta 60 / 30 / 10 (contraste WCAG AA)
- **60 % noche**: `--fondo #0B0A09` · `--superficie #141210` · `--superficie-2 #1D1A17` · `--regla #34302B` · `--regla-fuerte #57504A`.
- **30 % hueso**: `--hueso #F2ECE1` (texto) · `--texto-2 #CFC6B7` · `--apagado #A39889`. En hoja: `--papel #EEE7DA` con `--tinta #13110F` (15,6:1) y `--tinta-2 #4A4239` (8,1:1). La hoja se usa solo en bloques destacados.
- **10 % con significado fijo**:
  - Acción: `--acento #D20A11` (botón principal, pestaña activa).
  - Esquinas: `--roja #E03124` / `--azul #2568EF`; texto `--roja-texto` / `--azul-texto`. Ficha sin país: `--roja-noche #3B100C` / `--azul-noche #0D1D3F`.
  - Títulos: `--oro #E2B23B` con `--oro-tinta`. Interino: filo doble dorado.
  - Evidencia: `--ok` / `--fallo` siempre con palabra, nunca solo color.

## 4. Tipografía
- **Una familia, dos anchos**: `Archivo Variable` (eje `wdth` 62–125).
  - Nombres, titulares y cifras: `wdth 62`, peso 900, mayúsculas, interlineado 0,84–0,9.
  - Rótulos, botones, chips y datos chicos: `wdth 112`, peso 700, mayúsculas, tracking 0,1–0,14 em.
  - Texto corrido: `wdth 100`, peso 400, 16 px, interlineado 1,55. Nunca en mayúsculas.
- Nombre de peleador en dos líneas: el nombre de pila arriba, chico y expandido, y el apellido abajo, gigante y condensado.

## 5. Piezas
- **Bandera** (`<Bandera>` en `ui.tsx`): SVG de `flag-icons` (MIT), plana, 3:2 recortada con `object-fit`, sin radio ni sombra, alineada a la línea media del nombre, alrededor de 0,8 em de alto (de 11 a 24 px). `alt` con el país en español (`Intl.DisplayNames`). Sin país, no se pinta nada. Va en listas, rankings, carteleras, cara a cara, perfil, buscador, barra lateral y parlay.
- **Ficha** (`<Ficha>`): cabecera del perfil y de cada esquina del cara a cara. La bandera grande va de fondo, velada hacia abajo, con el filo superior del color de la esquina (dorado si es campeón). Lleva el nombre en dos líneas y debajo "bandera · país · división". A la derecha, una columna de datos (Estatura, Edad, Alcance, Apodo, Guardia, Récord) con solo los que existen. Bajo 560 px de ancho, los datos pasan abajo en una grilla de 2. En el cara a cara, la esquina azul se lee en espejo. Sin país, fondo liso del color de la esquina.
- **Destacado** (`<Destacado>`): campeón o #1 al frente de cada división en Peleadores y Rankings, en hoja hueso con rótulo, apellido gigante, bandera y récord.
- **Héroe**: `arte/heroe.webm` o `.mp4` con póster `heroe.jpg` y un velo oscuro abajo y a la izquierda para el AA del titular. Con movimiento reducido, Save-Data o menos de 768 px se muestra solo el póster. Mientras el héroe está a la vista, el Canvas de la jaula queda en `frameloop="never"` y oculto. Al bajar, el video se apaga y vuelve la jaula.
- **Parlay**: lo común es "Sin cuota aún". Las peleas sin cuota se listan aparte como estado normal, y si no hay ninguna con cuota, el resumen explica que la fuente cotiza solo las estelares y una o dos semanas antes.

## 6. Movimiento
Sin cambios respecto de la anterior: entrada del titular con máscara, grúa de scroll en la portada, barras y cifras que nacen desde el 50 % y micro-respuestas al presionar de 160 ms o menos. Lo nuevo es el fundido de 420 ms del video al salir del héroe y que el destacado sube 2 px al pasar el cursor. Con `prefers-reduced-motion`, todo queda quieto.

## 7. Móvil (375 px primero)
- Barra inferior de 5 botones de al menos 62 px de alto. El `main` deja espacio para que no tape el final de la página.
- Nada desborda en horizontal. El riel de choque del marcador estaba ensanchando la página y obligaba al navegador a alejar el zoom; ahora está recortado con `overflow-x: clip`.
- Cara a cara en vertical: esquina roja, medidor y esquina azul.
- Parlay: las dos opciones de una pelea quedan lado a lado (nombre arriba y cuota grande abajo), de 76 px de alto.

## 8. Tema claro y accesibilidad (W23)
- **Tema claro = el programa impreso**: papel `#EFE8DC`, tinta carbón `#16130F`, rojo de acción `#C40910` y textos de esquina `#B0170B` / `#1C4FC4` (AA sobre papel). La hoja destacada se invierte: tinta negra con letra hueso. El dorado pasa a tinta (`#7A5608`). La jaula queda detrás de un velo de papel (0,94) y el video del héroe va aclarado y velado. Tokens en `src/accesibilidad.css`; los velos usan `rgb(var(--velo) / α)`.
- **Panel "Accesibilidad"** (cabecera y hoja "Más" en móvil): tema oscuro / claro / según el sistema, texto 100-115-130 %, alto contraste, reducir movimiento y subrayar enlaces. Se guarda en `localStorage` (`arena:a11y`) y lo aplica el script de `index.html` antes del primer pintado. Por defecto sigue `prefers-color-scheme`, `prefers-contrast` y `prefers-reduced-motion`. "Reducir movimiento" reescribe las consultas `prefers-reduced-motion` y recarga la página.
- **Lector de pantalla**: las esquinas se dicen en palabra ("Esquina roja:"), la cifra del marcador se lee completa ("54 % para Steve Garcia") y las cuentas regresivas se anuncian solo al cambiar el minuto.
- `npm run test:a11y`: axe-core en 5 rutas × 2 temas × 1440/375 px, cero violaciones serias o críticas.

## 9. No se usará
Fotos de peleadores, logos o marca de otros sitios, degradados azul→violeta, grises azulados, esquinas redondeadas, sombras de tarjeta, íconos o emojis de relleno, píldoras sobre titulares, cursivas decorativas, métricas optimistas inventadas ni los peleadores 3D dentro de la jaula.
