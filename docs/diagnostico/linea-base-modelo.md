# Línea base del modelo de UFC

Se evaluaron **2.645 peleas** en seis cortes anuales, de 2021 a 2026. El último corte llega al 28 de marzo y contiene 115 peleas. En las 2.378 peleas con cuotas válidas de ganador, el log loss anual medio fue **0,6284** para el modelo, **0,5867** para el mercado sin margen y **0,5810** para la mezcla. La mezcla redujo el log loss del mercado en los seis cortes. El modelo de método de tres clases redujo el log loss de las tasas base en los seis cortes (**0,9646 frente a 1,0068**).

## Reproducción y protocolo

Desde la raíz del repositorio, con las dependencias instaladas y los CSV enlazados:

```sh
python -m modelado.linea_base
python -m modelado.linea_base --rapido
```

El segundo comando evalúa 2021 y 2022. Ambos ajustan en memoria las predicciones de 2016–2020 que alimentan los calibradores iniciales. La corrida usó Python 3.12.14, XGBoost 3.4.1, scikit-learn 1.9.1, pandas 3.0.6 y NumPy 2.5.3. El SHA-256 de `features.csv` fue `d28f2b7e67975d2658f4ccffbd49c4e48896fcb7c20c61b253ced7daf371293b`.

- Ganador y método de tres clases se reentrenan con las dos orientaciones y la ventana de cinco años que termina el 31 de diciembre anterior. Para cada pelea se promedian las predicciones de las dos orientaciones, invirtiendo el lado en ganador, y se mide una sola vez. Las tasas base de KO/TKO, sumisión y decisión se estiman en el entrenamiento de cada corte. [Entrenamiento](../../modelado/train_model.py), [simetrización](../../src/features.py).
- Se convierten las cuotas americanas a probabilidades implícitas y se comprueba que estén completas y sumen estrictamente más de 1 antes de normalizar. Para el mercado de método se aplica además el mínimo de 1,05 del proyecto. Los descartes se cuentan por mercado y año. Los modelos puros de la muestra completa incluyen también peleas sin cuotas válidas. [Ganador](../../modelado/backtest_valor.py), [método](../../modelado/backtest_metodo.py).
- La mezcla de ganador ajusta una regresión logística sin intercepto sobre los logits del modelo y del mercado. La mezcla de método usa el producto ponderado de las seis probabilidades y renormaliza. Para reproducir esa mezcla, el modelo de seis resultados (ganador × método) usa todo el historial previo según la configuración de producción. Su comparación a tres clases suma los dos lados de cada método. Ambos calibradores requieren 800 peleas con cuotas válidas y predicciones fuera de muestra, todas de años anteriores al corte. Las cachés existentes tenían diferencias de features frente al CSV actual, así que se recalcularon las predicciones. [Mezcla de ganador](../../modelado/backtest_valor.py), [mezcla de método](../../modelado/backtest_metodo.py).
- Cada fila «Promedio» da el número total de peleas y la media aritmética de las métricas anuales. La calibración agrupada mide P(gana A) en diez tramos de igual anchura y pondera la brecha absoluta por la fracción de peleas de cada tramo para el ECE. A es la primera esquina del CSV. El ECE agrupado y el promedio de los ECE anuales responden a agrupaciones distintas.

## Resultados por corte y calibración

Cortes evaluados 2021 / 2022 / 2023 / 2024 / 2025 / 2026. Última pelea del período 2026-03-28.

### Ganador · modelo, todas las peleas

| Año | N | Log loss | Brier | Accuracy | AUC | ECE |
| --- | --- | --- | --- | --- | --- | --- |
| 2021 | 494 | 0.6726 | 0.2400 | 0.5850 | 0.6104 | 0.0869 |
| 2022 | 506 | 0.6411 | 0.2253 | 0.6206 | 0.6689 | 0.0783 |
| 2023 | 504 | 0.6466 | 0.2274 | 0.5972 | 0.6555 | 0.0468 |
| 2024 | 513 | 0.6294 | 0.2199 | 0.6511 | 0.6987 | 0.0463 |
| 2025 | 513 | 0.6186 | 0.2153 | 0.6550 | 0.7098 | 0.0424 |
| 2026 | 115 | 0.5685 | 0.1917 | 0.7304 | 0.7809 | 0.0585 |
| Promedio | 2645 | 0.6295 | 0.2199 | 0.6399 | 0.6874 | 0.0599 |

### Calibración agrupada · Ganador · modelo, todas las peleas (ECE 0.0432)

| Tramo P(gana A) | N | Prob. media | Tasa real |
| --- | --- | --- | --- |
| [0.0, 0.1) | 3 | 0.0803 | 0.0000 |
| [0.1, 0.2) | 47 | 0.1658 | 0.1915 |
| [0.2, 0.3) | 185 | 0.2579 | 0.2757 |
| [0.3, 0.4) | 364 | 0.3508 | 0.4121 |
| [0.4, 0.5) | 581 | 0.4539 | 0.5129 |
| [0.5, 0.6) | 603 | 0.5479 | 0.5871 |
| [0.6, 0.7) | 499 | 0.6467 | 0.6774 |
| [0.7, 0.8) | 258 | 0.7447 | 0.7868 |
| [0.8, 0.9) | 98 | 0.8383 | 0.8673 |
| [0.9, 1.0] | 7 | 0.9113 | 0.8571 |

### Ganador · modelo, muestra de mercado

| Año | N | Log loss | Brier | Accuracy | AUC | ECE |
| --- | --- | --- | --- | --- | --- | --- |
| 2021 | 491 | 0.6737 | 0.2406 | 0.5845 | 0.6086 | 0.0877 |
| 2022 | 487 | 0.6420 | 0.2258 | 0.6201 | 0.6667 | 0.0812 |
| 2023 | 410 | 0.6419 | 0.2250 | 0.6171 | 0.6701 | 0.0501 |
| 2024 | 381 | 0.6297 | 0.2199 | 0.6430 | 0.6972 | 0.0549 |
| 2025 | 496 | 0.6165 | 0.2144 | 0.6613 | 0.7143 | 0.0477 |
| 2026 | 113 | 0.5664 | 0.1907 | 0.7345 | 0.7849 | 0.0681 |
| Promedio | 2378 | 0.6284 | 0.2194 | 0.6434 | 0.6903 | 0.0649 |

### Calibración agrupada · Ganador · modelo, muestra de mercado (ECE 0.0439)

| Tramo P(gana A) | N | Prob. media | Tasa real |
| --- | --- | --- | --- |
| [0.0, 0.1) | 3 | 0.0803 | 0.0000 |
| [0.1, 0.2) | 42 | 0.1652 | 0.2143 |
| [0.2, 0.3) | 174 | 0.2575 | 0.2759 |
| [0.3, 0.4) | 330 | 0.3507 | 0.4091 |
| [0.4, 0.5) | 513 | 0.4540 | 0.5107 |
| [0.5, 0.6) | 539 | 0.5477 | 0.5937 |
| [0.6, 0.7) | 446 | 0.6469 | 0.6749 |
| [0.7, 0.8) | 230 | 0.7448 | 0.7913 |
| [0.8, 0.9) | 94 | 0.8384 | 0.8617 |
| [0.9, 1.0] | 7 | 0.9113 | 0.8571 |

### Ganador · mercado sin margen

| Año | N | Log loss | Brier | Accuracy | AUC | ECE |
| --- | --- | --- | --- | --- | --- | --- |
| 2021 | 491 | 0.6293 | 0.2200 | 0.6375 | 0.6893 | 0.0566 |
| 2022 | 487 | 0.6024 | 0.2078 | 0.6838 | 0.7229 | 0.0604 |
| 2023 | 410 | 0.5859 | 0.2001 | 0.7024 | 0.7519 | 0.0512 |
| 2024 | 381 | 0.5907 | 0.2022 | 0.7008 | 0.7542 | 0.0532 |
| 2025 | 496 | 0.5875 | 0.2015 | 0.6855 | 0.7500 | 0.0423 |
| 2026 | 113 | 0.5244 | 0.1737 | 0.7611 | 0.8265 | 0.0764 |
| Promedio | 2378 | 0.5867 | 0.2009 | 0.6952 | 0.7491 | 0.0567 |

### Calibración agrupada · Ganador · mercado sin margen (ECE 0.0307)

| Tramo P(gana A) | N | Prob. media | Tasa real |
| --- | --- | --- | --- |
| [0.0, 0.1) | 1 | 0.0801 | 0.0000 |
| [0.1, 0.2) | 63 | 0.1683 | 0.1111 |
| [0.2, 0.3) | 177 | 0.2568 | 0.2542 |
| [0.3, 0.4) | 369 | 0.3496 | 0.3360 |
| [0.4, 0.5) | 351 | 0.4466 | 0.4644 |
| [0.5, 0.6) | 419 | 0.5542 | 0.6038 |
| [0.6, 0.7) | 476 | 0.6518 | 0.6513 |
| [0.7, 0.8) | 358 | 0.7460 | 0.8156 |
| [0.8, 0.9) | 156 | 0.8410 | 0.9103 |
| [0.9, 1.0] | 8 | 0.9093 | 1.0000 |

### Ganador · mezcla modelo + mercado

| Año | N | Log loss | Brier | Accuracy | AUC | ECE |
| --- | --- | --- | --- | --- | --- | --- |
| 2021 | 491 | 0.6282 | 0.2196 | 0.6375 | 0.6905 | 0.0415 |
| 2022 | 487 | 0.5988 | 0.2065 | 0.6756 | 0.7254 | 0.0554 |
| 2023 | 410 | 0.5805 | 0.1980 | 0.7049 | 0.7547 | 0.0379 |
| 2024 | 381 | 0.5867 | 0.2006 | 0.7034 | 0.7564 | 0.0561 |
| 2025 | 496 | 0.5814 | 0.1994 | 0.6835 | 0.7554 | 0.0416 |
| 2026 | 113 | 0.5107 | 0.1695 | 0.7611 | 0.8232 | 0.0899 |
| Promedio | 2378 | 0.5810 | 0.1989 | 0.6943 | 0.7509 | 0.0537 |

### Calibración agrupada · Ganador · mezcla modelo + mercado (ECE 0.0201)

| Tramo P(gana A) | N | Prob. media | Tasa real |
| --- | --- | --- | --- |
| [0.0, 0.1) | 7 | 0.0868 | 0.0000 |
| [0.1, 0.2) | 98 | 0.1562 | 0.1429 |
| [0.2, 0.3) | 220 | 0.2591 | 0.3045 |
| [0.3, 0.4) | 322 | 0.3474 | 0.3509 |
| [0.4, 0.5) | 323 | 0.4465 | 0.4675 |
| [0.5, 0.6) | 341 | 0.5539 | 0.5953 |
| [0.6, 0.7) | 440 | 0.6520 | 0.6545 |
| [0.7, 0.8) | 377 | 0.7470 | 0.7533 |
| [0.8, 0.9) | 212 | 0.8436 | 0.8915 |
| [0.9, 1.0] | 38 | 0.9184 | 0.9211 |

### Método · tres clases, todas las peleas etiquetadas

| Año | N | Log loss modelo | Log loss tasas base |
| --- | --- | --- | --- |
| 2021 | 494 | 0.9744 | 0.9987 |
| 2022 | 506 | 1.0257 | 1.0471 |
| 2023 | 504 | 1.0254 | 1.0430 |
| 2024 | 513 | 0.9184 | 0.9847 |
| 2025 | 513 | 0.9131 | 1.0216 |
| 2026 | 115 | 0.9306 | 0.9457 |
| Promedio | 2645 | 0.9646 | 1.0068 |

### Método · tres clases, muestra de mercado

| Año | N | Log loss modelo | Log loss tasas base | Log loss mercado | Log loss mezcla |
| --- | --- | --- | --- | --- | --- |
| 2021 | 470 | 0.9757 | 0.9991 | 0.9627 | 0.9541 |
| 2022 | 442 | 1.0091 | 1.0316 | 0.9591 | 0.9500 |
| 2023 | 383 | 1.0434 | 1.0514 | 0.9833 | 0.9816 |
| 2024 | 338 | 0.9135 | 0.9827 | 0.9439 | 0.9132 |
| 2025 | 315 | 0.9032 | 1.0120 | 0.9431 | 0.9095 |
| 2026 | 63 | 0.8684 | 0.9209 | 0.9063 | 0.8659 |
| Promedio | 2011 | 0.9522 | 0.9996 | 0.9498 | 0.9291 |

### Método · seis resultados, muestra de mercado

| Año | N | Log loss modelo | Log loss mercado | Log loss mezcla |
| --- | --- | --- | --- | --- |
| 2021 | 470 | 1.6079 | 1.5631 | 1.5436 |
| 2022 | 442 | 1.6117 | 1.5344 | 1.5137 |
| 2023 | 383 | 1.6451 | 1.5817 | 1.5682 |
| 2024 | 338 | 1.5370 | 1.4885 | 1.4475 |
| 2025 | 315 | 1.5495 | 1.5284 | 1.4914 |
| 2026 | 63 | 1.4395 | 1.4246 | 1.3534 |
| Promedio | 2011 | 1.5651 | 1.5201 | 1.4863 |

### Control de cuotas · ganador

| Año | Válidas | Incompletas | Formato inválido | Suma ≤ 1 | 1 < suma < 1,05 |
| --- | --- | --- | --- | --- | --- |
| 2021 | 491 | 1 | 0 | 2 | 0 |
| 2022 | 487 | 19 | 0 | 0 | 0 |
| 2023 | 410 | 88 | 0 | 6 | 0 |
| 2024 | 381 | 130 | 0 | 2 | 0 |
| 2025 | 496 | 14 | 0 | 3 | 0 |
| 2026 | 113 | 1 | 0 | 1 | 0 |
| Total | 2378 | 253 | 0 | 14 | 0 |

### Control de cuotas · método

| Año | Válidas | Incompletas | Formato inválido | Suma ≤ 1 | 1 < suma < 1,05 |
| --- | --- | --- | --- | --- | --- |
| 2021 | 470 | 23 | 0 | 1 | 0 |
| 2022 | 442 | 63 | 0 | 1 | 0 |
| 2023 | 383 | 119 | 0 | 1 | 1 |
| 2024 | 338 | 175 | 0 | 0 | 0 |
| 2025 | 315 | 30 | 0 | 166 | 2 |
| 2026 | 63 | 1 | 0 | 51 | 0 |
| Total | 2011 | 411 | 0 | 220 | 3 |

## Auditoría de posibles fugas

| Columnas | Evidencia y riesgo |
| --- | --- |
| `striking_efficiency_diff`, `grappling_efficiency_diff` | La ingesta usa la última defensa disponible por peleador en `defense_stats.csv`, sin fecha por observación. La defensa de UFCStats respeta un corte estricto por fecha, pero si tiene menos de 20 intentos de golpeo o de 3 derribos conserva el valor de respaldo. Al reconstruir las 2.645 peleas, ambas columnas coincidieron con el CSV. Sustituir el respaldo por la aproximación de la fila de Kaggle cambiaría 12 peleas en golpeo y 30 en grappling. La dependencia del respaldo está comprobada. Su fecha efectiva en cada pelea queda por determinar. [Ingesta](../../src/kaggle_ingest.py#L146), [defensa previa](../../src/control_stats.py#L122). |
| `streak_diff`, `striking_efficiency_diff`, `grappling_efficiency_diff`, `sub_threat_diff`, `finish_index_diff`, `fight_finish_potential` | Se construyen con contadores y promedios de Kaggle de la propia fila. Si la fuente los cerró tras la pelea o los rellenó con agregados de carrera, incluirían el combate evaluado o resultados posteriores. La ingesta usa esos valores sin desplazarlos y el CSV derivado carece de marcas que certifiquen su fecha de cálculo. [Lectura de estadísticas](../../src/kaggle_ingest.py#L90), [features](../../src/features.py#L155). |
| `age_diff`, `reach_diff`, `height_diff`, `stance_southpaw_edge` | Se toman de la fila de Kaggle. Una ficha actualizada después puede incluir correcciones o cambios de guardia y mediciones. La edad es verificable con fecha de nacimiento y fecha del evento. [Lectura de estadísticas](../../src/kaggle_ingest.py#L90). |
| `reemplazo_diff` | El reemplazo puede conocerse antes de la pelea. Se reconstruye con el texto vigente de Wikipedia del evento, por lo que una edición posterior puede ampliar la cobertura histórica del dato. [Consulta y caché](../../src/reemplazos.py#L79), [emparejamiento](../../src/reemplazos.py#L149). |
| `market_edge`, `odds_a`, `odds_b`, `odds_a_ko`, `odds_a_sub`, `odds_a_dec`, `odds_b_ko`, `odds_b_sub`, `odds_b_dec` | El CSV carece de hora y casa de captura. La prueba de margen comprueba la coherencia de precios, y su disponibilidad antes del evento requiere verificar la fuente. El modelo usa una lista de features que excluye estas columnas. [Ingesta de cuotas](../../src/kaggle_ingest.py#L304), [lista de columnas](../../src/features.py#L336). |
| `y`, `method` | Son datos posteriores a la pelea por definición. Se usan como etiquetas. `date`, `fighter_a` y `fighter_b` se usan como metadatos del combate. [Ingesta](../../src/kaggle_ingest.py#L304), [lista de columnas](../../src/features.py#L336). |
| `elo_diff`, `days_since_last_fight_diff`, `ctrl_diff`, `ctrl_vs_def_diff`, `ground_share_diff`, `kd_rate_diff`, `opp_elo_diff`, `opp_elo_max_diff`, `ko_infl_diff`, `sub_infl_diff`, `ko_recibido_diff`, `momentum_diff` | La ingesta calcula el ELO antes de actualizar con el resultado y la inactividad desde la pelea anterior. En control y oposición, la búsqueda estricta por fecha excluye el día actual y los siguientes. Si se sustituyera la ingesta por `make_training_matrix` con fichas y ELO finales, sus valores históricos perderían esa protección. [ELO e inactividad](../../src/kaggle_ingest.py#L238), [control](../../src/control_stats.py#L122), [oposición](../../src/oposicion.py#L253), [constructor alternativo](../../src/features.py#L207). |

## Traspaso

Línea base y auditoría terminadas. Para cerrar la revisión de fugas quedan por documentar la fecha de las observaciones del respaldo defensivo y los criterios temporales de los campos importados de Kaggle.
