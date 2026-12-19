# Traspaso: proto-final

Es la base visual de proto-a (`ficha.md`) con lo que eligió el usuario el 2026-11-29. Sin commit.

## Cómo verlo
```
cd prototipos/proto-final
npx vite --port 5184
```
Rutas: `#/` inicio, `#/carteleras`, `#/peleadores`, `#/rankings`, `#/pelea/<0-11>` (cara a cara con estimación),
`#/proxima/<evento>/<pelea>` (pelea anunciada; `#/proxima/0/0` es por el título), `#/comparar/<id>/<id>`, `#/peleador/<id>`.
Ctrl+K abre el buscador. La división va en la URL (`?div=Lightweight`).

## Qué quedó
- **Octágono de datos (J1)**: `Octagono.tsx` (SVG, en el cara a cara y en el perfil) y la lona 3D de `Arena.tsx` (sin la jaula). Muestran las 8 tasas de `peleadores.json` divididas por el promedio de la división (el anillo marcado es el promedio). Golpes recibidos va invertido. Si no hay datos, el contorno sale punteado y nunca en cero.
- **Luces de A**: siguen al cursor también en el detalle. Son doradas cuando la pelea en pantalla es por el título (`escena.titulo`, `mostrarPelea()` en `escena.ts`).
- **Letras de B**: `Letras.tsx` se usa en titulares y nombres. Las letras se levantan y se separan en rojo y azul cerca del cursor. Se apagan en táctil y con movimiento reducido.
- **Colores**: el acento pasa de sodio a rojo, el dorado (`--oro`) se usa solo para títulos y rojo/azul para las esquinas. Está todo en `src/final.css`, que se carga después de `index.css`.
- **Secciones**: Inicio (próximas peleas con cuenta regresiva, noticias con titular y enlace, sin imágenes, y la cartelera analizada), Carteleras (próximas, analizada y pasadas, con lo que acertaron el modelo y el mercado), Peleadores (903, filtro por nombre y división), Rankings, Perfil (botón Seguir), Cara a cara y Comparar.
- **Barra lateral** (`Lateral.tsx`): tiene todos los bloques pedidos. Se pliega a íconos. En móvil pasa a una barra inferior con un panel "Más". Seguidos, recientes y plegado se guardan en localStorage.
- **Datos**: `inicio.json`, `carteleras.json` y `barra.json` se cargan de forma tolerante (`cargarExtra`); si falta alguno, su bloque dice "sin datos". Ya existen y están copiados a `public/datos/`.

## Iteración 2 (pedidos del usuario)
- **Jaula de MMA** (`Arena.tsx`, a escala de 30 pies, con 1 unidad ≈ 0,76 m): plataforma elevada con faldón y franja roja, borde de lona por fuera de la reja, 8 postes acolchados con remate (las esquinas son roja y azul), reja chain-link negra de unos 1,8 m hecha con una textura alfa repetida, riel superior y borde inferior acolchados, y dos puertas con marco en lados opuestos. La lona es clara y lleva "UFC PREDICTOR" en grande, con las letras de la app vieja (UFC en hueso, PREDICTOR en rojo, sobre una placa oscura y sin el glifo); se repite chico cerca de dos bordes. El radar J1 sigue encima. Todo es low-poly y en móvil la textura es de 1024 px.
- **Dorado para campeones** (`cinturon()` en datos.ts, `<Cinturon>` en ui.tsx): el campeón va en dorado lleno y el interino con contorno dorado y la etiqueta INTERINO. Sale en rankings, en el bloque de campeones, en el catálogo, en el perfil (con una franja de división pegada al avatar), en las próximas carteleras y en el cara a cara. El cruce es por nombre exacto.
- **Rankings y campeones enlazados** al perfil con `idPorNombre`, que exige un match exacto y único. Hoy quedan enlazadas 203 de 206 filas.
- **Barra lateral** en 4 grupos plegables (Próximo evento · Mercado y valor · Modelo y datos · Tuyo). El orden de los grupos cambia según la página y se abre solo el primero. Cada grupo plegado muestra una línea de resumen, y cada bloque muestra hasta 3 filas más un botón "ver más".
- **Barras**: las tres lecturas se rediseñaron. La mezcla es la barra gruesa con la cifra grande, el modelo va lleno y el mercado rayado; todas tienen la marca del 50 % y se rellenan al entrar. En el cara a cara, el lado que está mejor en cada estadística se destaca (en golpes recibidos, menos es mejor). En el perfil, las barras sobre el promedio van en hueso y las de abajo, apagadas.

## Iteración 3
- **Rueda del mouse**: el buscador lleva `data-lenis-prevent`; la lista y la barra lateral se desplazan con la rueda (comprobado). En vez de "Esta noche", el buscador dice "Cartelera del 28-03-2026".
- **Letras**: escuchan en `window`, así reaccionan en todos los titulares (nombres en el perfil, la cartelera y los cara a cara, títulos de sección y de evento). El desplazamiento rojo/azul quedó acotado (0,035 em) y la máscara de la portada usa `overflow-clip-margin` para no cortar las capas.
- **Marcador** (`Marcador.tsx`, que reemplaza las barras viejas en la cartelera, el cara a cara y la lista de la cartelera analizada): la barra nace en el 50 % y avanza hacia el favorito, las cifras cuentan hasta su valor y el choque rojo/azul tiene luz (dorada si es por el título). Encima de la barra, ▲ marca nuestro modelo; debajo, ▼ las casas de apuestas sin su comisión. Al pasar el cursor aparece el desglose: "Nuestro modelo… · Casas de apuestas (sin su comisión)… · Discrepan N puntos". Debajo hay un "¿Qué significa?" plegable.
- **Historial** (`#/historial`, en la navegación, en la pestaña Modelo y en Carteleras): el acumulado de las 30 carteleras y el de 2016–2026, columnas del modelo contra el mercado en el tiempo y, por cartelera, cuadritos verde/rojo con "x/n modelo · y/n mercado". Al hacer clic se abre pelea por pelea. Hoy el mercado acierta más (71 % frente a 67 %) y así se muestra.
- **Barra lateral** según la especificación: navegación arriba, una tarjeta "Ahora" (próximo evento, cuenta regresiva y estelar; dorada si es por el título) y 5 pestañas (Evento · Mercado · Modelo · Peleadores · Tuyo). Se ve una pestaña a la vez. La inicial depende de la página y la elección se guarda por página en localStorage. Cada bloque tiene un título chico, un dato grande, hasta 3 filas y "Ver todo". Los textos explicativos están en el "?" y la barra entera se contrae a íconos.
- **Filas de pelea anchas** en Carteleras: rojo a la izquierda y azul a la derecha, avatar de iniciales con código de país, ranking, y al centro la división grande con VS (en dorado y con "POR EL TÍTULO" si corresponde). Van agrupadas en Estelar · Preliminares · Early. Si hay probabilidad muestran una mini barra; si no, "Sin estimación".
- **Divisiones**: un diccionario cerrado en `datos.ts` pasa todo a español correcto (también lo que viene en inglés de evento, peleadores y buscador). Lo que no está en el diccionario se muestra tal cual.

## Verificado
`npx tsc -b && npx vite build` pasan. En la 5184 se cargaron inicio, proxima, pelea, perfil, carteleras, peleadores, rankings y comparar sin errores en consola. Por pedido del usuario no se tomaron capturas.

## Qué falta o hay que saber
- Las "próximas" de `inicio.json` son de octubre de 2026 y hoy ya pasaron: la cuenta regresiva dice "Ya ocurrió · datos sin actualizar". Hay que regenerar `inicio.json`.
- Las peleas anunciadas no traen estimación (el modelo llega hasta el corte del 28-03-2026). Casi nadie tiene ficha en `peleadores.json` (solo 26 personas), así que su octágono sale punteado.
- Hay un reemplazo con texto sucio en `barra.json` ("alexia thainara according"): viene del export, no de la UI.
- El nivel de evidencia se mapea A=Probado, B=Sin ventaja clara, C=Ruido, D=Sin validar.
- El chunk de three pesa más de 500 kB (heredado de proto-a). No se probó en un móvil real ni se revisó la vista a 390 px.
