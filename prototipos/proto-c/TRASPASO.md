# Traspaso — proto-c · TELEMETRÍA LUMINOSA

Cortado por cuota (2026-11-29). Rama `worktree-agent-aeb53cc53eb1ba8e8`, carpeta `prototipos/proto-c/`.

## Correr
```
cd prototipos/proto-c
npm install
npm run dev -- --port 5173
```
`npm run build` compila sin errores (última vez antes de los ajustes finales de CSS).

## Hecho
- `ficha.md`: dirección completa (3 referencias inspeccionadas por HTML: Stripe, Apple Fitness+, Vercel Ship 26; paleta 60/30/10; Archivo Variable + IBM Plex Mono locales; fondo único; movimiento). Falta solo la sección «Resultado de las revisiones».
- Datos reales copiados a `public/datos/` (evento, peleadores, buscador, LEEME).
- App React 19 + Vite 6 + TS + R3F 9 + drei + GSAP:
  - **Campo de partículas** (`src/campo/Campo.tsx`, shader propio): campo dipolar entre polo rojo (lado A) y azul (lado B); cada partícula tiene `h`, roja si `h < p`; con el scroll (ScrollTrigger) aterriza en el rectángulo DOM de `.ancla` con la frontera exacta en p. Cursor las aparta. Móvil 3600 partículas y dpr 1; `PerformanceMonitor` baja densidad. Movimiento reducido: quieto y ordenado.
  - Portada, Cartelera (12 peleas, mezcla, método probable, Δ modelo–mercado, margen «sin dato»), Cara a cara (3 lecturas, 6 desenlaces en espejo, ficha, 8 stats vs división, ELO de ambos, «Ver qué pasó», copiar enlace), Perfil (ELO, últimas 5, stats vs división, botón Comparar con estados), Buscador Ctrl+K (`<dialog>`, flechas, Enter, Esc, botón visible en móvil).
  - View Transitions con `view-transition-name` compartido (`pelea-i`, `nom-id`) en `src/nav.ts`.
  - Botones: reposo/encima/presionado/foco/cargando/listo (`Boton` + `useAccion` en `src/ui.tsx`).
  - Esqueletos con la forma del contenido (`useEspera`, 1,2–1,8 s la primera vez por vista); cifras que cuentan (`Cuenta`), barras que se llenan, ELO revelado con clip-path.
- Visto en navegador a 1440: portada, medición, cartelera, cara a cara y perfil se ven bien.

## Falta (lista de ENTREGA)
1. Ficha: anotar resultados de revisión, peso del bundle y límites.
2. App: verificar en navegador los últimos ajustes (nombre del cara a cara a `clamp(32px,4.6vw,76px)`, recuadro `.pf-prox`, ELO filtrado por división con `eloEn`, margen de `.fuentes + .medicion-datos`). Correr `npm run build` de nuevo.
3. Revisar 375 px (no se miró aún): portada, filas de cartelera, espejos, buscador.
4. Revisar el buscador abierto y el esqueleto (no se capturaron).
5. Revisión de rendimiento (animation-performance, gsap-performance).
6. Capturas 1440 y 375 de portada, buscador, cartelera, perfil, cara a cara en `capturas/`, y `capturas/recorrido.webm` (playwright-cli video-start/stop). Usar sesión propia: `playwright-cli -s=protoc ...`.
7. `revision-web` y `npx impeccable detect`; corregir lo que «rompe»; anotar en ficha.md.

## Decisiones
- Rojo = lado A del walk-forward, azul = lado B (no es la esquina oficial).
- La cifra principal es la **mezcla** modelo+mercado; modelo y mercado se muestran aparte.
- `margen_incertidumbre` es null en todo: se muestra «sin dato» y, como dato real aparte, la distancia modelo–mercado (Δ pts). Nunca un «±».
- ELO por división (la serie trae `division`; mezclar divisiones dibujaba caídas falsas).
- Acento lima `#C8F03C` solo en botón principal, tecla Ctrl K y subrayado del favorito.
- **Trampa de R3F**: copia el objeto `uniforms` al material; en `useFrame` hay que escribir en `mat.current.uniforms`, no en el memo (los float no se actualizaban).

## Límites conocidos
- Chunk `three` 945 kB (254 kB gzip), cargado en diferido; drei no suma peso.
- Sin favicon (404 en consola).

## Archivos clave
`ficha.md`, `src/campo/Campo.tsx`, `src/campo/estado.ts`, `src/nav.ts`, `src/ui.tsx`, `src/datos.ts`, `src/vistas/{Portada,Cartelera,CaraACara,Perfil,piezas,comun}.tsx`, `src/Buscador.tsx`, `src/estilos.css`, `src/vistas.css`.
