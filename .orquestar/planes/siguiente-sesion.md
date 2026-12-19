# Plan para la próxima sesión — web pública (P2 en curso)

Fecha: 2026-11-29. Rama: `feat/web-publicable` (sin push). Retomar con `/orquestar-agentes continuar`.
Leer antes: `.orquestar/cerebro.md` (decisiones y cuidado) y este archivo.

## Dónde quedamos
- Ola 1 (diagnóstico) cerrada: `docs/diagnostico/resumen-ola1.md` y `docs/diagnostico/linea-base-modelo.md`.
- Ola 2a integrada: datos reales para prototipos (`prototipos/datos/`, `python -m src.exportar_prototipo`), decisiones de base, stack y hospedaje (`docs/decisiones.md`), esquema (`db/migraciones/0001_inicial.sql`) y contrato (`docs/api-contrato.md`). Suite: 443 en verde.
- Tres prototipos integrados en `prototipos/proto-a|b|c` (React + Vite). Se ven con `npx vite --port 518X` dentro de cada carpeta (ya tienen `node_modules`).
  - A · Arena nocturna (el más completo, con capturas). B · Póster cinético (completo, sin capturas). C · Telemetría luminosa (sin móvil; avance extra de Astra en la rama `archivo/proto-c-astra`).
- Agentes detenidos a pedido del usuario: no se sigue puliendo ninguna versión vieja.

## Veredicto del usuario sobre los prototipos
- "El diseño no está mal en sí, solo me perturba la jaula." A es la base visual; lo que sobra es el octágono 3D vacío.
- "Las otras dos tienen buenas ideas en general": se toman ideas de B y C (abajo).
- Feedback que va en TODO encargo de diseño (ya está en `ola-2b-base.md`):
  1. Colores ligados a UFC: negro, rojo y blanco, con dorado para los títulos y rojo contra azul para las esquinas. Sin logo ni marca oficial.
  2. Secciones de la app vieja: Inicio (noticias y próximas peleas con cuenta regresiva), Carteleras (próximas y pasadas), Peleadores (catálogo con filtro por división), Perfil, Cara a cara y buscador Ctrl+K.
  3. Nada de 3D vacío: la escena muestra peleadores, datos o algo que pasa.
- Nuevo: **una barra lateral con opciones** (lluvia de ideas abajo; el usuario elige).

## Qué hacer con la jaula (elegir una con el usuario)
| Opción | Idea | Por qué puede funcionar |
|---|---|---|
| J1 · Octágono de datos (recomendada) | El octágono deja de ser jaula y pasa a ser un radar de 8 lados: cada lado es una estadística (golpes, derribos, defensa, control, KO, sumisión, cardio, ELO). Rojo y azul se superponen dentro. | Llena el octágono con información real y es la firma de la web. Sirve en el cara a cara y en el perfil. |
| J2 · Lona vista desde arriba | Cámara cenital sobre la lona con las siluetas de los dos peleadores en sus esquinas; la luz de cada esquina crece con su probabilidad. | Mantiene la cámara de A, pero siempre hay alguien dentro. |
| J3 · Sin jaula, solo luces | Quitar el octágono. Quedan los focos rojo y azul de A y las siluetas, con el semitono de B como textura. | Lo más liviano en móvil. Se pierde la escena 3D. |

## Elección del usuario (2026-11-29, después del plan)
- **De A se queda:** las luces interactivas que siguen al cursor. En peleas por **campeonato las luces son doradas**; en las demás, las normales (rojo y azul por esquina).
- **De B se queda:** las letras que reaccionan al pasar el cursor por encima.
- **De C:** casi nada ("no mucho"). No tomar sus ideas salvo que el usuario lo pida.
- **Jaula: J1, octágono de datos.** Barra lateral: **todos** los bloques de la tabla de abajo (elegido el 2026-11-29). Paso 1 hecho.

## Ideas que se rescatan de B y C
- De B (Póster cinético): titulares gigantes que entran por letras; la cartelera se compone con el scroll como en una imprenta; el semitono WebGL donde el cursor corre la tinta, como textura de fondo y de los retratos; los números protagonistas que cuentan hasta su valor; y los retratos que se descuadran según cuánto discrepan el modelo y el mercado.
- De C (Telemetría): partículas que se ordenan hasta formar la barra de probabilidad; un fondo que se tiñe hacia el lado favorito; el ELO en el tiempo como una línea que se traza; y números tabulares de transmisión deportiva.
- De A (base): la cámara que baja con el scroll, las luces roja y azul que siguen al cursor y se encienden según la pelea en pantalla, y el medidor central con barras enfrentadas.

## Barra lateral (regla del usuario, aclarada el 2026-11-29)
"Nada de datos locales" se refería a no sacar el contenido de Excel/CSV sueltos: **todo dato de peleas, cuotas y predicciones sale de la base**. localStorage y cookies **sí** se permiten para funcionalidad (seguidos, búsquedas recientes, preferencias de vista); las preferencias también pueden ir en la URL para compartir. El usuario quiere **muchas funciones ligadas al propósito** (predecir peleas con honestidad). Candidatas:

| Bloque | Qué muestra | Tablas |
|---|---|---|
| Navegación | Inicio, Carteleras, Peleadores, Rankings, Cara a cara (colapsable a íconos; barra inferior en móvil) | — |
| Próximo evento | Nombre, cuenta regresiva y pelea estelar; dorado si hay título en juego | eventos, peleas |
| Peleas por título | Las próximas peleas de campeonato, con luz dorada | peleas |
| Campeones actuales | Campeón de cada división | peleadores, peleas |
| Peleas más parejas | Las 3 del próximo evento con probabilidad más cercana a 50 % | predicciones |
| Desacuerdo modelo–mercado | Donde el modelo y el mercado sin margen más discrepan, con aviso de que no es una recomendación | predicciones, cuotas |
| Valor según evidencia | Selecciones clasificadas Probado / Sin ventaja clara / Ruido / Sin validar, nunca por cuánto pagan | predicciones, cuotas |
| Movimiento de cuotas | Mayores cambios desde la apertura | cuotas (momento de captura) |
| Cómo le fue al modelo | Acierto del último evento y acumulado, junto al del mercado (hoy 64 % frente a 69,5 %) | predicciones, peleas |
| Resultados recientes | Último evento: qué acertó y qué falló | peleas, predicciones |
| En racha | Peleadores con más victorias seguidas y mayor subida de ELO | calificaciones, peleas |
| Reemplazos de corto aviso | Peleas del próximo evento con reemplazo | peleas |
| Seguidos | Peleadores que el usuario sigue y sus próximas peleas (lista en localStorage; datos desde la base) | peleadores, peleas |
| Búsquedas recientes | Últimos peleadores y peleas abiertos (localStorage) | — |
| Comparador rápido | Elegir dos peleadores (desde el buscador) y abrir el cara a cara | peleadores |
| Filtro por división | Se aplica a carteleras, peleadores y rankings (en la URL) | divisiones |
| Estado de los datos | Última actualización por fuente y aviso si alguna falló | actualizaciones, fuentes |
| Confianza | "Cómo funciona el modelo", versión del modelo y aviso de juego responsable | versiones_modelo |

Al retomar: mostrar esta tabla y que el usuario marque cuáles entran (puede ser todas). Lo que no tenga tabla en el esquema se agrega en la migración 0002.

## Pasos siguientes (en orden)
1. Mostrar al usuario J1–J3 y la lista de la barra lateral; anotar lo que elija en `cerebro.md`.
2. Revisar si la base restaurada trae noticias para Inicio (el Inicio viejo usaba RSS y og:image; en público solo titular y enlace a la fuente, sin imágenes de UFC). Si no hay, ampliar `src/exportar_prototipo.py` (Codex) con noticias, carteleras próximas y pasadas y el catálogo de peleadores.
3. Un solo prototipo final ("proto-final"): base A + la jaula elegida + ideas de B y C + barra lateral + secciones y colores UFC. Rol diseño con UN agente (no tres en paralelo: 3 Opus se comieron ~45 % de la ventana de 5 h de Claude en 25 min). Modelo: Claude Opus si hay cuota; si no, Codex Astra high.
4. Cerrar P2 con el usuario: aprobar la base y responder las 4 preguntas abiertas de `docs/decisiones.md` (cara a cara precalculado por división, Wikipedia, BFO, Hetzner u Oracle) y si se repiten Glicko-2, el flag de 5 asaltos y la calibración post-hoc (por defecto, no).
5. Recién ahí, ola 3: ingesta y migraciones, API de lectura, sistema de diseño a partir del prototipo final y experimentos del modelo.

## Cuidado al retomar
- Nunca `git worktree remove --force`. "compartir" de ola.py enlaza todas las carpetas listadas en cada worktree: desmontar cada junction antes de quitarlo.
- Antigravity tiene cuota aparte para Claude (se agotó rápido); Gemini va con la suya.
- Ramas para borrar cuando el usuario quiera: `worktree-agent-*` (ya integradas). Se archiva `archivo/proto-c-astra`.
