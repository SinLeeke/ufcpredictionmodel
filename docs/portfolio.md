# UFC Predictor: portafolio

Proyecto personal de un estudiante universitario, hecho por curiosidad y por diversión. Este
documento resume qué problema aborda, cómo se resolvió y qué tan bien funciona, con sus límites.

## Contexto

Es una aplicación que corre en el computador de quien la usa (`http://127.0.0.1:8000`), sin
cuentas ni servidores externos. Reúne datos públicos de UFC (UFCStats, cuotas históricas de
Kaggle, Wikipedia, Sherdog y cuotas de Betano), calcula una probabilidad de victoria por pelea
y la muestra en una interfaz web. No tiene relación con UFC ni con sus dueños.

## Problema

Una cartelera de UFC trae 8 a 14 peleas y las casas de apuestas publican una cuota para cada
una. Esa cuota ya resume mucha información, así que la pregunta útil no es "quién gana" sino
cuánto se puede confiar en una estimación propia, dónde coincide con el mercado y dónde no.
Un porcentaje suelto, sin su margen de error, induce a engaño.

## Objetivo

1. Estimar la probabilidad de victoria y la forma de terminar (KO/TKO, sumisión, decisión)
   de cada pelea de una cartelera.
2. Medir ese rendimiento contra datos que el modelo no vio, y contra el mercado.
3. Mostrarlo de forma que se lea en segundos y que no oculte la incertidumbre.

## Enfoque

**Datos.** Se combinan UFCStats (resultados y estadísticas oficiales), cuotas históricas de
Kaggle, Wikipedia (reemplazos de último minuto), Sherdog (peleas fuera de UFC) y cuotas de
Betano. Todo se normaliza a una base local.

**Elección de modelo.** Dos modelos XGBoost: uno binario para el ganador y otro de tres clases
para el método. Las variables son diferenciales entre los dos peleadores (ELO, estilo, forma
reciente). Sobre las probabilidades se corre una simulación Monte Carlo de 10.000 repeticiones
para armar las tablas por pelea. Se eligió un modelo de árboles sobre diferencias por dos
razones: funciona con pocos miles de filas y sus entradas se pueden explicar en pantalla.

**Validación.** Evaluación fuera de muestra con corte temporal: se entrena con el pasado y se
mide sobre peleas posteriores. El mercado se usa como vara de comparación, porque tiene
información que este sistema no va a tener. Un acierto muy por encima del mercado se trata
como sospecha de *leakage*, no como mérito.

**Por qué esta combinación.** El techo realista está cerca del ~69 % del mercado. Combinar el
modelo con la cuota es la versión más certera y es la que la interfaz muestra por defecto.

**La capa de interfaz (rama `ui/alive`).** La interfaz original mostraba los datos correctos
pero se sentía estática y obligaba a abrir cada pelea para saber qué decía el modelo. Se
rehízo el front-end (`webui/static/`) sin tocar el contrato JSON de `/api/*` ni el modelo.
Los requisitos están en [TRD.md](TRD.md):

- F1: la fila plegada de cada pelea ya dice "Gana X · 64 %", con el perdedor atenuado.
- F2: Inicio abre con la portada de la cartelera cargada; resultados y columnas van después.
- F4 y F5: índice de peleas pegado arriba que marca la pelea visible, y botones Anterior y
  Siguiente dentro de una pelea abierta.
- F6: al pasar el mouse o dar foco a una barra se ve el detalle (modelo solo, la casa,
  combinado, cuota).
- F7: comparador cara a cara con barras en espejo, dentro de la pelea.
- F8: las barras y cifras de la fila se llenan una vez al entrar en pantalla.
- F9 y F11: estados de carga, vacío y error coherentes, y la cabecera deja de aplastarse.
- F12: reglas de movimiento documentadas en `DESIGN.md`.

El movimiento usa tokens comunes de duración y curva, y respeta `prefers-reduced-motion`.
Hay dos estilos (transmisión y tarjeta del juez) y tema claro u oscuro.

## Resultado

Las cifras que siguen son las documentadas por el proyecto en el [README](../README.md)
(secciones "Los números, primero" y "Qué tan bien funciona (y qué no)"). **En esta revisión
no se re-entrenó ni se re-validó nada**, porque el clon no incluye `data/` ni `models/`. Lo
que se verificó aquí es la interfaz, no el modelo.

| | Acierto | Brier |
|---|:---:|:---:|
| Modelo solo | 66-69 % | 0,211-0,213 |
| Mercado solo (Betano) | ~69 % | 0,197 |
| Modelo + mercado | ~70 % | 0,195 |
| Solo picks de confianza ≥ 75 % | ~81-86 % | sin dato |

- Modelo: `Acc 0,662`, `AUC 0,718`, `Brier 0,213` sobre 628 peleas de 2025-2026 fuera de
  muestra. Reentrenar con los mismos datos mueve estas cifras unos ±0,008.
- Sobre las 12 carteleras más recientes (abril a septiembre de 2026): 71/112 (63 %) en
  global y 55/76 (72 %) en los picks ≥ 60 %. Según la noche, el acierto fue de 50 % a 89 %.
- Esas cifras vienen de una corrección: una versión anterior mostraba 73 % y 86 %, medidas
  con un backtest que tenía tres fugas de información.

## Capturas

Son de la aplicación real con la cartelera de demo (`--demo`).

![Inicio con la portada de la cartelera cargada, la pelea estelar con su veredicto y las secciones de resultados y cuotas](media/inicio-portada.jpg)

*Inicio (F2): portada con la pelea estelar y su veredicto "Gana X · %".*

![Cartelera con el índice de peleas arriba y filas que dicen quién gana y con qué porcentaje, con barras rojas y azules](media/cartelera-veredictos.jpg)

*Cartelera (F1, F4, F8): cada fila dice quién gana y con cuánta probabilidad, con su etiqueta de confianza.*

![Una pelea abierta en estilo juez con el acta, el cara a cara de estadísticas y los botones Anterior y Siguiente](media/pelea-juez-cara-a-cara.jpg)

*Pelea abierta en estilo juez (F5, F7): acta, cara a cara y navegación entre peleas.*

![Cartelera en un teléfono de 390 píxeles de ancho, estilo juez y tema oscuro](media/movil-juez-oscuro.jpg)

*390 px, estilo juez, tema oscuro.*

![Detalle emergente de una barra con la probabilidad del modelo solo, de la casa, combinada y la cuota de cada peleador](media/detalle-barra.jpg)

*Detalle de la barra al pasar el mouse (F6).*

![Animación que baja por la cartelera mientras las barras se llenan y el índice marca la pelea visible](media/entrada-cartelera.gif)

*Bajar por la cartelera: las barras se llenan y el índice sigue la pelea visible (F4, F8).*

![Animación que abre una pelea, muestra las barras del cara a cara y pasa a la siguiente con el botón Siguiente](media/pelea-siguiente.gif)

*Abrir una pelea y pasar a la siguiente (F5, F7).*

## Limitaciones

- Es una estimación con margen de error, no una predicción ni un consejo de apuestas. Quien
  apueste lo hace bajo su propia responsabilidad.
- No le gana al mercado apostando al ganador: sobre 4.744 apuestas, +1,0 % de ROI ± 7,5, es
  decir empate técnico. Filtrar por "donde el modelo discrepa fuerte" pierde 8,1 %.
- La única ventaja que resistió el test estadístico es el mercado de método (+15,4 % de ROI,
  t = 3,0). Ese mercado tiene 22 % de comisión, límites bajos y casas que cierran cuentas
  ganadoras; el ROI no dice cuánto volumen aceptan.
- No cubre otras ligas (Bellator, PFL, ONE) y no sabe de lesiones, cortes de peso fallidos ni
  cambios de gimnasio.
- Un backtest y el rendimiento real pueden separarse mucho: FightEdge publica 76,8 % en
  backtest y 65,5 % en vivo.
- En esta revisión no se re-validó el modelo (ver Resultado). Las capturas usan datos de demo,
  no una cartelera real.

## Cómo probarlo

```bash
python -m webui.server --demo
```

Luego abre `http://127.0.0.1:8000`. El modo `--demo` carga una cartelera de ejemplo incluida
en el repositorio, así que no necesita `data/` ni `models/`. El resto de la instalación está
en el [README](../README.md).
