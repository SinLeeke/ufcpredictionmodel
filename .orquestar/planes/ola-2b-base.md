ROL: disenador — reglas en .orquestar/reglas/reglas-disenador.md
CEREBRO: .orquestar/cerebro.md (lee todo, es corto)

CONTEXTO: predictor de peleas de UFC que se va a publicar como web. Hoy es una herramienta local en webui/; NO la tomes como base visual y NO leas DESIGN.md ni PRODUCT.md para la estética: el dueño quiere una web nueva, alucinante, al nivel de los sitios premiados (Awwwards, FWA), con WebGL, scroll animado, transiciones continuas, botones que responden y esqueletos de carga que se ven bien. Estás haciendo UNO de tres prototipos; los otros dos siguen direcciones distintas, así que empuja la tuya al extremo en vez de ir a lo seguro.

FEEDBACK DEL USUARIO (manda sobre todo lo demás):
- Colores ligados a UFC: negro, rojo y blanco, con dorado para los títulos y rojo contra azul para las esquinas. Sin logo ni marca oficial.
- Secciones obligatorias, como en la app que ya usa: Inicio (noticias y próximas peleas con cuenta regresiva), Carteleras (próximas y pasadas), Peleadores (catálogo con filtro por división), Perfil, Cara a cara y buscador Ctrl+K.
- Nada de 3D vacío: el octágono o la escena muestra peleadores (siluetas), datos de la pelea o algo que pasa dentro. Una jaula vacía se ve como relleno.

DATOS REALES: los exporta otro agente a C:/Users/Juan/Downloads/ufc_predictor/prototipos/datos/ (evento.json, peleadores.json, buscador.json, LEEME.md). Si todavía no están, avanza con la dirección y el andamiaje y cópialos a tu prototipo cuando aparezcan (revisa cada tanto, sin dormir en bucle). No inventes cifras: si un campo viene null, el diseño lo muestra como "sin dato".

ENTREGA (todo dentro de prototipos/<tu-id>/ en tu worktree, y haz commit al terminar):
1. ficha.md con la dirección visual (skill direccion-visual, con datos de ui-ux-pro-max): 3 referencias reales de nivel premiado con URL y la técnica que usa cada una (inspecciónalas con las herramientas rea de captura e inspección de páginas o con WebFetch si no hay), paleta 60/30/10 con hex, tipografías (libres, servidas localmente), UN solo tratamiento de fondo, la idea de movimiento y qué la hace memorable.
2. App React + Vite + TypeScript con su propio package.json, que corre con `npm run dev -- --port <tu-puerto>`. Construye con impeccable y design-taste-frontend como guía de oficio. 3D con React Three Fiber + drei (y ShaderGradient, React Bits, Lenis o View Transitions si la ficha los pide). Movimiento con ux-interaccion al mando, más animate, choreograph, emil-design-eng y las skills gsap-core, gsap-timeline, gsap-scrolltrigger y gsap-plugins.
3. Debe funcionar todo esto:
   - Portada con el efecto principal (3D, shader o tipografía animada) que reacciona al cursor y al scroll.
   - Buscador que abre con Ctrl+K (y botón visible en móvil) con resultados animados, sobre buscador.json.
   - La cartelera completa del evento de evento.json, con la probabilidad de cada lado, el método más probable y la incertidumbre.
   - Un perfil de peleador y la vista cara a cara de dos peleadores de esa cartelera.
   - Transiciones entre vistas donde la tarjeta se expande hasta el detalle (shared element / View Transitions o Flip), no un corte.
   - Botones con todos sus estados: reposo, encima, presionado (se hunde un poco), foco visible, cargando y listo.
   - Esqueletos con la misma forma que el contenido final, que pasan al contenido sin saltos de layout (simula 1 a 2 s de espera).
   - Números que cuentan hasta su valor, barras que se llenan y gráficos que se dibujan al aparecer.
   - Móvil igual de cuidado (375 px), con versión liviana del 3D; y prefers-reduced-motion que lo suaviza todo.
   - Sin logos ni fotos oficiales de UFC: siluetas, iniciales o retratos generados por estilo. Textos en español de Chile, honestos: son estimaciones, el modelo no le gana al mercado; nada de lenguaje de casa de apuestas.
4. Revisión de rendimiento con animation-performance y gsap-performance (que vaya fluido en móvil).
5. Capturas con playwright-cli a 1440 y 375 px de cada vista (portada, buscador abierto, cartelera, perfil, cara a cara) en prototipos/<tu-id>/capturas/, y un video corto navegándolo (playwright-cli video-start / video-stop) en prototipos/<tu-id>/capturas/recorrido.webm. Mira tus capturas antes de darlas por buenas.
6. Pásalo por revision-web y por `npx impeccable detect`; corrige hasta que no quede ningún hallazgo de "rompe". Anota el resultado final de ambos en ficha.md, junto con el peso del bundle (npm run build) y cualquier límite conocido.

NO toques nada fuera de prototipos/<tu-id>/. No borres ni enlaces data/, models/ ni outputs/. No uses git worktree remove.
RESPONDE SOLO: DONE|BLOCKED, ruta de tu worktree y rama, comando para correrlo, dirección en 2 líneas, resultado de revision-web e impeccable detect, peso del build, ≤150 palabras.
