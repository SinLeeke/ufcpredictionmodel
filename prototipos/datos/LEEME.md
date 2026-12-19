# Datos históricos para los prototipos

Ejecuta `python -m src.exportar_prototipo --verificar` en la raíz con una copia local de `data/ufc.db`. Los nombres de archivo que siguen son recursos de esa base. La verificación vuelve a generar y leer los seis JSON. Los tres primeros (`evento`, `peleadores`, `buscador`) usan el corte histórico; `inicio`, `carteleras` y `barra` se describen al final.

El corte es el 28 de marzo de 2026. Las fichas y los récords del buscador usan resultados de días anteriores. La cartelera de ese día determina quién participa y en qué división. El país y la biometría son metadatos de ficha de las cachés locales, que carecen de versiones históricas.

## evento.json

| Campos | Fuente y cálculo |
| --- | --- |
| `nombre`, `fecha` | `data/processed/ufcstats_fights.csv`, unido a `data/processed/walkforward_valor.csv` por fecha y pareja de nombres canónicos. Se elige el evento más reciente con al menos 10 predicciones. |
| `lugar`, `es_titulo` | Columnas `location` y `title_bout` de `data/raw/kaggle_ufc.csv`, con la misma clave de unión. El lugar disponible es Seattle, Washington, USA. |
| `peleas`, `id_a`, `id_b`, `division` | Se conserva la orientación A/B del walk-forward y la división de UFCStats. Los IDs son slugs de los nombres canónicos de `src/fighter_names.py`. El orden se invierte desde la caché `data/raw/ufcstats_events.json` para ir de la apertura a la estelar. Si falta ese orden, se usa el del walk-forward. |
| `probabilidades.modelo` | `p_modelo` del walk-forward de valor para A y su complemento para B. |
| `probabilidades.mercado_sin_margen`, `probabilidades.mezcla` | `agregar_calibrado` de `modelado/backtest_valor.py` produce `p_mercado` y `p_calibrado` a partir de las cuotas históricas `odds_a` y `odds_b` del walk-forward, procedentes de Kaggle. Para la mezcla ajusta el calibrador con años previos. Se exporta el complemento para B. |
| `probabilidades_metodo` | Seis clases de `data/processed/walkforward_metodo.csv`. Las probabilidades representan ganar por KO/TKO, sumisión o decisión para cada lado. Suman 1 entre las seis. |
| `margen_incertidumbre` | Queda en `null` en las 12 peleas porque las cachés walk-forward carecen de intervalos o márgenes de incertidumbre. |
| `cuotas_americanas_bfo` | Solo `data/raw/bfo_odds.json` mediante `src/bfo_odds.py`. El cruce usa ambos nombres y admite un día de diferencia por huso horario. Siete combates quedan en `null` porque no tienen un cruce BFO en la caché. |
| `resultado.ganador`, `resultado.metodo`, `resultado.asalto` | `winner`, `method` y `round` de `data/processed/ufcstats_fights.csv`. El ganador usa el mismo slug que su esquina. |

UFCStats registra 13 combates. Ricky Simon vs. Adrian Yanez figura en las fichas y en el buscador. Su combate queda fuera de `evento.json` porque el walk-forward carece de una predicción para esa pareja.

## peleadores.json

| Campos | Fuente y cálculo |
| --- | --- |
| `id`, `nombre`, `division` | Slug canónico, nombre y división en la cartelera de `data/processed/ufcstats_fights.csv`. Incluye las 26 personas de la cartelera. |
| `apodo`, `edad`, `estatura_cm`, `alcance_cm`, `guardia` | `data/processed/ufcstats_bio.csv`. La edad se calcula en años cumplidos con la fecha de nacimiento. La ficha de origen carece de apodos y los 26 valores quedan en `null`. |
| `pais` | Códigos ISO 3166-1 alfa-2 de `data/raw/paises_peleadores.json`. Se usa el vínculo de ficha UFCStats cuando existe, o el nombre canónico si identifica un único país y carece de homónimos en la ficha biográfica. |
| `record`, `ultimas_peleas` | Historial visible en `data/processed/ufcstats_fights.csv`, con rival, fecha, resultado G/P/E/NC, método y asalto. Se cuentan decisiones sin ganador como empates y se recuperan empates técnicos señalados en `data/raw/kaggle_ufc.csv`. Los NC quedan fuera del récord G-P-E. Las últimas peleas se ordenan de la más reciente a la más antigua e incluyen hasta cinco. El récord se limita a la cobertura histórica de UFCStats. |
| `elo` | Serie por división recalculada con `EloSystem` de `src/features.py` y los ganadores y métodos de UFCStats. Cada punto es el valor tras una pelea histórica con ganador. `data/processed/elo_ratings.csv` guarda una foto sin fechas. |
| `estadisticas` | Ocho tasas de `data/processed/ufcstats_fight_stats.csv`, con duración y división de `ufcstats_fights.csv`. Se usa toda la cobertura previa al evento en la división de la cartelera, tanto para el peleador como para el agregado divisional. Se dividen sumas de golpes significativos, derribos o intentos de sumisión por minutos, o aciertos por intentos. La defensa es el porcentaje de intentos fallidos del rival. Las tasas divisionales se ponderan por el denominador de cada métrica. |

Las tasas personales de Lance Gibson Jr., Lerryan Douglas, Tofiq Musayev y Tyrell Fortune quedan en `null` por falta de estadísticas válidas en esa división antes del corte. Douglas y Fortune tienen listas vacías de ELO y últimas peleas porque el historial de UFCStats empieza en esa cartelera. `data/processed/fighters.csv` agrega carrera sin un corte histórico, por lo que se usan los datos por combate.

## buscador.json

- `peleadores` incluye 903 personas con combate en `data/processed/ufcstats_fights.csv` desde el 1 de enero de 2023 hasta el corte inclusive. Reutiliza los campos de las fichas y toma la división del último combate hasta el corte. Los dos Bruno Silva se distinguen por sus grupos de divisiones. Hay 353 países en `null` por falta de una identificación inequívoca con código ISO en la caché.
- `eventos` incluye los últimos 30 eventos registrados en ese CSV hasta el corte, con `nombre` y `fecha` del CSV e `id` de `data/raw/ufcstats_events.json`. Si falta el identificador en la caché, se construye a partir de la fecha y el slug del nombre.

## inicio.json

| Campos | Fuente y cálculo |
| --- | --- |
| `noticias` | `noticias.notas` de `data/raw/ufc_oficial.json`, sin el campo `imagen`. |
| `proximos`, `recientes` | `eventos.proximos` y `eventos.recientes` del mismo recurso. `fecha` e `inicio_estelar` salen del epoch del estelar en UTC, así que un evento nocturno en Estados Unidos puede mostrar el día siguiente. `division` es el `peso` tal como lo escribe la fuente (mezcla español e inglés). `pais_a` y `pais_b` son el código ISO. Los recientes no traen cartelera: `peleas` queda vacío y `hay_titulo` en `null`. |
| `proximos[].peleas[].estimacion` | Objeto con la misma forma que una pelea de `evento.json` (`id_a`, `id_b`, `division`, `es_titulo`, `probabilidades`, `probabilidades_metodo`, `margen_incertidumbre`, `cuotas_americanas_bfo`, `resultado: null`), calculado con los modelos ya entrenados de `models/`, stats locales de UFCStats y cuotas solo de BestFightOdds / The Odds API (nunca Betano). Vale `null` si falta coincidencia exacta única en UFCStats (incluidos homónimos sin desempate) o si alguno es debutante sin peleas registradas. |
| `proximos[].peleas[].sin_estimacion` | `null` cuando `estimacion` está presente; en caso contrario, motivo corto en español (`"Nombre sin coincidencia exacta"`, `"Nombre ambiguo: hay más de un peleador con ese nombre"`, `"Debutante: sin peleas registradas en UFC"`, etc.). |
| `consultado` | El mayor de los `consultado` de noticias y eventos, en ISO. |

## carteleras.json

| Campos | Fuente y cálculo |
| --- | --- |
| `pasadas` | Los mismos 30 eventos de `buscador.json`. Las peleas salen de `data/processed/ufcstats_fights.csv`, de la apertura a la estelar. Si existe la pareja en `data/processed/walkforward_valor.csv` se usa su orientación A/B. |
| `p_modelo_a`, `p_mercado_a` | `p_modelo` del walk-forward y las cuotas `odds_a` y `odds_b` sin margen (`src/odds.py`). Valen `null` si la pareja no está o no tiene cuotas. |
| `acierto_modelo`, `acierto_mercado` | `true` si la probabilidad mayor a 0,5 coincide con el ganador de UFCStats. `null` si falta la probabilidad o no hay ganador. |
| `proximas` | Texto que remite a `inicio.json`; no se duplica. |

## barra.json

| Campos | Fuente y cálculo |
| --- | --- |
| `corte` | Fecha de `evento.json`. |
| `rendimiento` | `data/processed/walkforward_valor.csv`, solo filas con modelo y cuotas. Acierto = la probabilidad mayor a 0,5 coincide con `y`; el mercado usa las cuotas sin margen. El último evento es el de `evento.json`; el acumulado cubre todo el walk-forward. |
| `campeones`, `rankings_fecha`, `rankings` | `data/raw/rankings_oficiales.json`. Campeón = puesto 0 de cada división, sin los pound-for-pound. `rankings` copia todo, con P4P. Es la foto actual, no la del corte. |
| `en_racha` | Racha de victorias vigente al corte según el historial de UFCStats. Solo quien peleó en los dos años previos. `elo_subida` es el cambio de Elo en las últimas 3 peleas; queda `null` con menos de 4 puntos o si cambió de división. Los 10 con más racha. |
| `reemplazos` | `data/raw/reemplazos_wiki.json`, solo el evento de `evento.json` y los próximos de `inicio.json`. Los nombres van como los guarda la fuente (minúsculas, con algún ruido de la página). |
| `movimiento_cuotas` | Tabla `cuotas_historial` unida a `cuotas_peleas`. Primera y última captura por pelea y casa, con la probabilidad implícita de A (`a_prob`, con margen). `cambio_pp` en puntos porcentuales; los 8 mayores en valor absoluto. |
| `evidencia` | `TIERS` de `webui/parlay.py`, importado. |
| `estado_datos` | Etiquetas públicas en español agrupadas con la fecha más reciente: `Resultados y estadísticas de peleas` (`ufcstats_*`, `kaggle_ufc`), `Cuotas` (`bfo_odds`), `Noticias y carteleras` (`ufc_oficial` y `consultado`), `Rankings` (`rankings_oficiales`) y `Reemplazos de último momento (Wikipedia, CC BY-SA)` (`reemplazos_wiki`). No publica cachés internas. |
| `modelo` | Métricas fijas del proyecto (accuracy 0,669, AUC 0,726, Brier 0,211); no se recalculan. |
