# APP-FLOW — Página viva (rama `ui/alive`)

Fecha: 2026-12-04 · Fuentes: `docs/TRD.md` (F1-F13, R1-R17), `.orquestar/brief.md`, `webui/static/`.
Los IDs de este documento: S# pantallas, J# recorridos. Las pruebas T-F#-NN las define el plan.

## 1 Pantallas

La app corre en local (`python -m webui.server --demo`): no tiene sesión, cuentas ni roles. Todas las
pantallas son "público (local, sin sesión)"; por eso la columna Acceso no varía.

| ID | Pantalla | Propósito | Features | Acceso |
|----|----------|-----------|----------|--------|
| S1 | Inicio (`#tab-inicio`) | Portada de la cartelera cargada, resultados, vivo, noticias, próximas, eventos | F2, F3, F9, F1 (estelar) | público (local, sin sesión) |
| S2 | Cartelera (`#tab-cartelera`) | Resumen, índice de peleas, filas plegadas y combates desplegables | F1, F4, F5, F6, F7, F8, F10 | público (local, sin sesión) |
| S3 | Rankings (`#tab-rankings`) | Ranking por división (explorar.js) | F9 | público (local, sin sesión) |
| S4 | Peleadores / perfil (`#tab-peleadores`) | Búsqueda y perfil de peleador | F9 | público (local, sin sesión) |
| S5 | Combinada (`#tab-parlay`) | Armar y evaluar una combinada con las patas elegidas | F6 (cifras), F9 | público (local, sin sesión) |
| S6 | Cargar (`#tab-datos`) | Cargar o soltar una cartelera | F10, F9, F11 | público (local, sin sesión) |
| S7 | Mantenimiento (`#tab-mantenimiento`) | Estado de datos y tareas de la base | F9 | público (local, sin sesión) |
| S8 | Guía (`#tab-guia`) | Cómo leer la página y el vocabulario de confianza | — | público (local, sin sesión) |
| S9 | Opciones (`#panel-opciones`, diálogo) | Tema (claro/oscuro) y estilo (B / C) | R5, R7 | público (local, sin sesión) |
| S10 | Modal (`#modal`, `aria-modal`) | Detalle emergente con foco atrapado; Esc o "Cerrar" lo cierra | R6 | público (local, sin sesión) |

La cabecera (F11) es común a S1-S8: `#titulo-cartelera`, `#btn-soltar`, `#reloj-caja`, `#vivo-caja`.

## 2 Recorridos

### J1 Abrir la demo y entender quién gana la estelar
1. Abrir http://127.0.0.1:8000 con `--demo`: entra S1 con esqueleto (F9) y luego su contenido.
2. La cabecera muestra el nombre completo de la cartelera sin aplastarse (F11).
3. Lo primero bajo la cabecera es la portada: nombre, fecha, nº de peleas (F2).
4. La estelar dice "Gana X · 64 %" con verbo según confianza y el sello al lado (F1, P1 del TRD).
5. El otro nombre y su cifra quedan atenuados; debajo van confianza, valor y método probable (F1).
6. "Ver pronósticos" lleva a S2 (F2).
Sin cartelera: la portada es un vacío que explica y lleva a S6 (TRD §6, P6).

### J2 Recorrer la cartelera con el índice y anterior/siguiente
1. En S2 las filas plegadas se llenan y cuentan al entrar en pantalla, una vez por cartelera (F8).
2. El índice queda pegado bajo la cabecera y marca la pelea visible con `aria-current` (F4).
3. Clic o Enter en un chip salta a esa pelea; con teclado el salto es inmediato (F4, R6).
4. Abrir una pelea: aparecen "Anterior" y "Siguiente" con el nombre destino (F5).
5. "Siguiente" cierra la actual, abre la destino, la lleva a la vista y enfoca su título (F5, P4).
6. En la primera o última pelea el botón del extremo falta o está deshabilitado con su motivo (F5).
7. Con la barra superior escondida al bajar, el índice sube con ella sin dejar hueco (F4).

### J3 Comparar a dos peleadores en una pelea abierta y leer el detalle de la barra
1. En S2 abrir una pelea: el combate se despliega (animación existente) y las barras se llenan (F7).
2. El comparador en espejo A | B muestra probabilidad, récord, % de victorias, `slpm` y peleas
   registradas; el lado mayor lleva peso y palabra o ícono (F7).
3. Un dato faltante es "—" sin barra; el % de victorias exige 3 o más peleas (F7, P5).
4. Pasar el mouse o enfocar la barra de reparto abre el detalle: modelo solo, la casa, combinado,
   cuotas (F6). Sin cuotas: solo la probabilidad final y "sin cuotas".
5. Esc, salir del mouse o perder el foco lo cierra; a 390 px se abre y cierra con un toque (F6).

### J4 Cargar una cartelera desde Cargar y ver la transición
1. Ir a S6 por la pestaña (o por un `data-ir="datos"`).
2. Cargar una cartelera: durante la carga se ve esqueleto (F9); si falla, error con "Reintentar" (F9).
3. Al llegar, el contenido viejo se funde y el nuevo entra subiendo 8 px (F10).
4. Corren las entradas ya existentes ("Cartelera nueva"); el título de la cabecera se actualiza (F11).
5. Soltarla repite la transición hacia el estado vacío de S1 (F10, F2).
El poll de `/api/estado` cada 2 s no repite esto (F10, R8).

### J5 Armar una combinada
1. En S2 elegir peleas con cuota: cada pata es un control alcanzable con Tab; Enter o Espacio la suma.
2. Ir a S5: la lista de patas muestra las elegidas; sin patas, estado vacío que explica el paso.
3. Se leen probabilidad conjunta y valor con cifras es-CL (R14, R15).
4. Quitar una pata actualiza el resultado sin animación nueva (R8).

## 3 Navegación

- Pestañas (`.tab`, orden S1-S8): clic, o Enter/Espacio con foco; la pestaña activa cambia con
  `aria-selected`. Cambiar de pestaña no repite F8 ni la entrada de Inicio (una vez por visita).
- `data-ir`: atributo en enlaces internos (hoy `datos` y `guia`) que activa la pestaña indicada;
  es el camino de "Ver pronósticos" (S1 → S2) y de los avisos que mandan a S6 o S8.
- Índice de peleas (S2): chips en una fila con scroll horizontal propio; la página no se ensancha
  a 1440 ni a 390 px (F4, R13). El chip activo se desplaza a la vista del índice (R16, IntersectionObserver).
- Foco y teclado: todo control nuevo se alcanza con Tab y funciona con Enter/Espacio/Esc (R6);
  foco visible en B y C. S9 se cierra con Esc y devuelve el foco a su botón; S10 atrapa Tab y se
  cierra con Esc. Ninguna acción de teclado se anima (R6).

## 4 Estados por pantalla

| S# | Vacío | Cargando | Error | Sin permiso |
|----|-------|----------|-------|-------------|
| S1 | Portada que explica y lleva a Cargar; columnas con vacío de una línea; vivo en franja ≤ 64 px (F2, F3, F9) | Esqueleto de portada, filas y columnas, sin saltos (F9) | Mensaje + "Reintentar" sin recargar (F9) | no aplica, app local sin roles |
| S2 | "Sin cartelera cargada" con enlace a S6 (F9) | Esqueleto de filas plegadas (F9) | Mensaje + "Reintentar" (F9) | no aplica, app local sin roles |
| S3 | En demo: "la demo no trae base de peleadores", no "0 encontrados" (F9) | Esqueleto de filas | Mensaje + "Reintentar" | no aplica, app local sin roles |
| S4 | Igual que S3; búsqueda sin resultados dice qué probar (F9) | Esqueleto del perfil | Mensaje + "Reintentar"; el perfil exige base y no existe en demo (TRD §6) | no aplica, app local sin roles |
| S5 | Sin patas: explica cómo elegirlas en S2 | Esqueleto del resultado | Mensaje + "Reintentar" | no aplica, app local sin roles |
| S6 | Sin cartelera: invita a cargar | Esqueleto mientras carga (F9) | Error de la carga + "Reintentar" | no aplica, app local sin roles |
| S7 | Sin tareas ni datos: frase que explica | Esqueleto del estado | Mensaje + "Reintentar" | no aplica, app local sin roles |
| S8 | Contenido estático: no tiene vacío | no aplica | no aplica | no aplica, app local sin roles |
| S9 | no aplica | no aplica | no aplica | no aplica, app local sin roles |
| S10 | Sin contenido: no se abre | Esqueleto del cuerpo si el detalle tarda | Mensaje dentro del cuerpo + "Reintentar" | no aplica, app local sin roles |

Los estados usan el mismo lenguaje visual en B y C, con contraste AA (F9, R7).

## 5 Transiciones y movimiento

Tokens: `--dur-entrada` 240 ms, `--dur-salida` 160 ms, `--dur-viaje` 300 ms, `--dur-conteo` 560 ms,
escalón 28 ms con tope de 12 filas (R3), barras 420 ms. Solo tokens `--dur-*`, `--ease-*` y `MOV` (R2).
Toda animación parte del valor visible y no se apila (R4). Con "menos movimiento" (R5) no hay
desplazamientos ni escalas: quedan fundidos y el destello de EN VIVO.

| Transición | Qué se mueve / propósito | Propiedad | Duración / token | Curva | Reduced-motion | Cuándo NO se anima |
|------------|--------------------------|-----------|------------------|-------|----------------|--------------------|
| Entrada de Inicio (F2) | Portada y bloques; orienta la lectura | opacity, transform | `--dur-entrada`, escalón 28 ms (R3) | `--ease-*` de entrada | solo fundido | Segunda visita; refrescos (R8) |
| Vivo se abre (F3) | Franja pasa al gráfico completo | altura sancionada (como combate) | `--dur-entrada` | `--ease-*` de entrada | sin altura animada, aparece | Refrescos siguientes de EN VIVO (R8) |
| Barra y cifra de fila (F8) | Barra desde su esquina; cifra 0 → valor | transform (scaleX), texto por `contar()` | barras 420 ms; `--dur-conteo` 560 ms; escalón 28 ms, tope 12 | `--ease-*` de barras | cifra final, barra solo se funde | Ya vista en la cartelera; poll de 2 s; cambio de pestaña (R8) |
| Chip activo del índice (F4) | Marca y desplazamiento del chip | transform, opacity | `--dur-salida` para la marca; scroll del índice por `--dur-viaje` | `--ease-*` de viaje | sin desplazamiento, salto | Al navegar con teclado; sin listener de scroll que lea layout (R16) |
| Salto a pelea por chip (F4) | Lleva la pelea a la vista | scroll | `--dur-viaje` | `--ease-*` de viaje | salto directo | Con teclado: inmediato (R6) |
| Anterior / siguiente (F5) | Cierra la actual, abre y lleva la destino | scroll, altura de `<details>` | `--dur-viaje` | `--ease-*` de viaje | salto directo | Con teclado: sin animación (R6) |
| Despliegue de combate (existente) | Abre el detalle de la pelea | altura de `<details>` sancionada | `MOV` existente | la existente | solo fundido | Filtros (R8) |
| Comparador (F7) | Barras en espejo se llenan | transform (scaleX) | 420 ms | igual que barras de método | solo fundido | Al reabrir lo ya visible; dato faltante "—" sin barra |
| Detalle de la barra (F6) | Aparece anclado a la barra | opacity, transform | entra `--dur-entrada`; sale `--dur-salida` | `--ease-*` de entrada / salida | solo fundido | Hover repetido sobre lo ya visible (R8) |
| Cambio de cartelera (F10) | Contenido viejo se funde, el nuevo sube 8 px | opacity, transform | ≤ 240 ms en total (`--dur-entrada`) | `--ease-*` de entrada | solo fundido | Poll de 2 s y refresco de EN VIVO (R8) |
| Esqueleto → contenido (F9) | Reemplazo sin saltos | opacity | `--dur-salida` | lineal corta | igual | Reintentos que fallan de nuevo |
| Entrada a la jaula (existente) | Octágono de la estelar | clip-path, trazo SVG sancionados | `MOV` existente | la existente | solo fundido | No se rehace (TRD §1) |
| Tema / estilo (S9) | Fundido de página | opacity | 200 ms | lineal | vale igual (solo opacidad) | Con teclado, o sin View Transitions |

Regla general (F12, R1): solo `transform` y `opacity`, más clip-path, altura de `<details>` y trazo SVG;
nada nuevo toca width, height, top, left ni margin. Cada fila de arriba debe quedar en
"### Movimiento" de `DESIGN.md` (F12).
