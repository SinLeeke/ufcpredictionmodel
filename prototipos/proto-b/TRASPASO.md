# Traspaso proto-b — "Póster cinético"

Correr: `cd prototipos/proto-b && npm install && npm run dev -- --port 5172`
Datos: copiados en `public/datos/` desde `.orquestar/ola/20261129-010320-datos-proto/prototipos/datos/` (UFC Fight Night: Adesanya vs. Pyfer, 12 peleas, 26 fichas, 903 en buscador).

## Hecho (ENTREGA)
1. **ficha.md**: idea, 3 referencias inspeccionadas con playwright-cli (Locomotive, darkroom.engineering, Basement), paleta 60/30/10, Anybody + Archivo locales (@fontsource-variable), fondo, firma y movimiento. FALTA: sección "Resultado de revisión" al final.
2. **App React + Vite + TS**: compila (`npm run build` OK).
3. Funciona, revisado en capturas:
   - Portada: shader de semitono a dos planchas (R3F, `Tinta.tsx`) que reacciona al cursor (corre la tinta) y al scroll (descuadra y engruesa la trama). drei `PerformanceMonitor` baja a 1x.
   - Cartelera completa (estelar primero) que se compone con el scroll (GSAP + ScrollTrigger + Lenis): probabilidad por lado (mezcla), método más probable, incertidumbre ("sin dato", null en los datos) y desacuerdo modelo–mercado.
   - Buscador Ctrl+K y botón visible en móvil, con `<dialog>`, teclado, resultados animados y esqueletos.
   - Cara a cara (`#/pelea/i`) y perfil (`#/peleador/id`) con retratos generados (semitono procedural, sin fotos).
   - View Transitions: el nombre viaja fila → cara a cara → perfil (`view-transition-name` = id del peleador).
   - Botones con reposo, encima, presionado, foco, cargando y listo (`Boton` en `piezas.tsx`).
   - Esqueletos con la misma forma, con espera simulada de 1,5 s al inicio y 1,1 s por ficha nueva.
   - Cifras que cuentan, barras que se llenan y el ELO que se dibuja.
   - Móvil a 375 px revisado (sin scroll horizontal). Con movimiento reducido: shader estático, sin Lenis y animaciones de 0,01 ms.
4. `npx impeccable detect`: primera pasada con 3 hallazgos:
   - Ancho de línea: corregido (pie a 64ch).
   - Fondo crema: es una decisión de la ficha (papel de serigrafía), se mantiene.
   - Contenido oculto en reposo: corregido (las metas de fila entran con clip-path, ya no con opacity).
   - La segunda pasada quedó corriendo; hay que repetirla: `npx impeccable detect --no-advisory http://localhost:5172/`.

## Falta
- Repetir impeccable detect y anotar el resultado en ficha.md.
- revision-web: hice la pasada 1 (sin señales injustificadas). Faltan anotar las pasadas 2 y 3. Ya hay título por vista. No hay imagen Open Graph ni 404 propia (la ruta desconocida cae en la portada, y una pelea inexistente muestra "Pelea no encontrada").
- Revisión de rendimiento (animation-performance / gsap-performance): todo anima transform, opacity o clip-path, y el shader se congela cuando la cartelera lo tapa. Falta medirlo y anotarlo. El titular "Cartelera" anima font-stretch con scrub, lo que fuerza layout en un solo elemento.
- Peso del build: chunk principal de 396 kB (131 kB gzip) y Tinta (three/R3F, carga diferida) de 924 kB (245 kB gzip). Anotarlo en ficha.md.
- Capturas finales en `capturas/` a 1440 y 375 px (portada, buscador abierto, cartelera, perfil, cara a cara) y `capturas/recorrido.webm` (`playwright-cli video-start` / `video-stop`). Las `tmp-*.png` eran de trabajo y se borraron. Para 375 px: `playwright-cli -s=movil open --device="iPhone 13 Mini"`. Ojo: la captura de página completa no dispara las cifras de abajo; hay que hacer scroll antes.
- Comprobar en el navegador el arreglo del botón "Ver resultado real": no pasaba a "listo" por StrictMode, ya está corregido.

## Decisiones
- Paleta: papel #EDE6D6, tinta #1E2B5E y rosa fluor #FF4FA3. Rosa = esquina A y tinta = esquina B. Texto rosa en #B81A64 por contraste.
- La probabilidad principal es la mezcla; modelo y mercado van en "Tres lecturas".
- Firma: el descuadre del retrato es proporcional al desacuerdo modelo–mercado (dato real), porque `margen_incertidumbre` viene en null en las 12 peleas.
- El resultado real queda detrás del botón "Ver resultado real".
- Sin lenguaje de apuestas; aviso "no le gana al mercado" en la portada.

## Archivos clave
`src/App.tsx` (rutas por hash + View Transitions), `src/datos.ts` (tipos y formato es-CL), `src/movimiento.ts`,
`src/componentes/{Tinta,Portada,CaraACara,Perfil,Buscador,piezas}.tsx`, `src/estilos.css`, `ficha.md`.
