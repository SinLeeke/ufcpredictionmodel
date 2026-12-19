# Traspaso — proto-a "ARENA NOCTURNA"

Cortado por cuota de Claude (2026-11-29). Rama: `worktree-agent-ab5419ae8aec1ca4e`.

## Correr
```
cd prototipos/proto-a
npm install
npm run dev -- --port 5171
```
Rutas: `#/` portada + cartelera, `#/pelea/<0-11>` cara a cara, `#/peleador/<slug>` perfil. Ctrl+K abre el buscador.

## Archivos clave (src/)
- `Arena.tsx`: escena R3F (jaula octogonal, malla y lona dibujadas en canvas, público con puntos, 3 SpotLight volumétricos de drei y cámara por una curva CatmullRom). Prop `quieta` pasa a `frameloop="demand"` en detalle.
- `escena.ts`: estado mutable DOM↔3D (progreso, cursor, probRoja, energía, avance) y los flags `liviano` y `movimientoReducido`.
- `App.tsx`: router por hash, View Transitions (`marcarPelea`/`marcarPeleador` ponen nombres compartidos), Lenis + ScrollTrigger y Ctrl+K.
- `Inicio.tsx`: portada (grúa de cámara y 3 planos de texto con scrub) y cartelera (cada tarjeta se enciende al entrar; la del centro manda las luces).
- `CaraACara.tsx`: barras enfrentadas, medidor central con `--p` animado por GSAP, tres lecturas, método, incertidumbre, estadísticas vs. división, ficha y resultado real.
- `Perfil.tsx`: retrato generado, cifras que cuentan, ELO dibujado (stroke-dashoffset), estadísticas y últimas peleas. Ficha corta para quien no está en la cartelera.
- `Buscador.tsx`: combobox modal sobre `public/datos/buscador.json`.
- `datos.ts`: tipos de los JSON, carga con espera simulada (1,4 s base; 1–1,1 s por detalle) y textos en español.
- `ui.tsx`: `Boton` (reposo, encima, presionado, foco, cargando y listo), `Cuenta`, `useAlEntrar`, `Retrato`.
- `public/datos/`: copia de los JSON de datos-proto (de `.orquestar/ola/20261129-010320-datos-proto/prototipos/datos/`, porque aún no estaban en `prototipos/datos/`).

## Decisiones
- La cifra principal es `mezcla`; modelo y mercado van como lecturas secundarias.
- `margen_incertidumbre` viene null en las 12 peleas: se muestra "sin dato", y como proxy honesto la diferencia modelo–mercado en puntos.
- Los datos no separan preliminares de la principal: los segmentos son "Camino a la estelar" (1–11) y "Estelar" (12, la del nombre del evento).
- Rojo y azul solo como luz y barras; el acento sodio `#FFB13B` va solo en el medidor, el botón principal y el foco. Sin glow (impeccable lo marcó y se quitó).
- Fuentes por import JS en main.tsx: el `@import` CSS de paquetes npm falla en este Vite.

## ENTREGA, punto por punto
1. ficha.md: HECHO (referencias inspeccionadas con curl sobre los bundles, paleta, tipos, fondo y movimiento). Resultados abajo en la ficha.
2. App React + Vite + TS en 5171: HECHO.
3. Funcionalidad: HECHA y verificada con capturas en scratchpad (no en el repo): portada 3D con cursor y scroll, Ctrl+K más botón, cartelera completa (prob, método e incertidumbre), perfil, cara a cara, View Transitions tarjeta→detalle, botones con todos sus estados, esqueletos (medido: 6 bloques de 0 a 900 ms, 0 a 1,5 s), cuentas, barras y gráfico, móvil a 390 px sin scroll horizontal, prefers-reduced-motion (sin Lenis, cámara fija, sin planos 2-3).
4. Rendimiento: HECHO (cortes del medidor pasados a transform; arena en demand en detalle; escena liviana en móvil). FALTA: medir en un móvil real.
5. FALTA: capturas definitivas en `capturas/` a 1440 y 375 px (portada, buscador abierto, cartelera, perfil, cara a cara) y `capturas/recorrido.webm` (playwright-cli video-start/video-stop).
6. impeccable detect: 0 hallazgos en las 3 vistas. revision-web: sin hallazgos de "rompe". FALTA volver a capturar tras los últimos cambios (arena en demand, h2, text-wrap) y confirmar que no se rompió nada visualmente.

## Límites conocidos
- Bundle: 1.322 kB JS (375 kB gzip) en un chunk; three + drei pesan. Pendiente: separar la arena con `lazy()`.
- `Ctrl K` se muestra igual en Mac (también funciona con Cmd+K).
- El ELO de algunos peleadores mezcla divisiones (dato real del export); el gráfico no lo separa.
