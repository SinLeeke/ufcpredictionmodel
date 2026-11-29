# Datos históricos para los prototipos

Ejecuta `python -m src.exportar_prototipo --verificar` en la raíz con una copia local de `data/ufc.db`. Los nombres de archivo que siguen son recursos de esa base. La verificación vuelve a generar y leer los tres JSON.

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
