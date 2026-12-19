# Experimento pre-registrado: features simétricas (Paquete S) para el modelo de método

**Veredicto: NO FUNCIONÓ** — el Paquete S **no cumple** el criterio de adopción pre-registrado (`≥ 5/6` cortes ganados en log loss y ninguna AUC peor en promedio). Gana en **4 de 6 cortes** en log loss (consistente en las 3 semillas evaluadas: `42`, `7` y `123`), aunque mejora el promedio de log loss (`0.9646 → 0.9559`, `Δ = −0.0086`) y ambas AUCs promedio (`+0.0158` en termina vs decisión y `+0.0096` en KO vs sumisión). **No entra a producción.**

## Hipótesis y criterio pre-registrado

- **Hipótesis:** el modelo de método actual (`columnas_disponibles(df, con_oposicion=False, con_corto=False)`, 16 features) casi solo ve diferencias `X_A − X_B`; su única variable simétrica es `fight_finish_potential`. Sin niveles absolutos (`A + B`), dos noqueadores (`kd_rate` alto en ambos) producen `kd_rate_diff ≈ 0`, igual que dos peleadores de decisión. Tampoco ve el peso de la división, si es rama femenina ni si el combate está pactado a 5 asaltos.
- **Criterio de adopción (fijado antes de medir):** `BASE+S` debe ganar a `BASE` en log loss de 3 clases en **al menos 5 de 6 cortes** anuales (2021–2026) **y** no empeorar ninguna de las dos AUCs en promedio. Un solo paquete fijo; sin probar variantes ni elegir a posteriori.

## Definición del Paquete S y control anti-leakage

Todas las features agregadas son estrictamente **simétricas** (`f(A, B) = f(B, A)`), verificadas par a par en las 7.169 peleas de `features.csv`, y calculadas solo con información estrictamente anterior a la fecha del combate (`<` estricto vía `searchsorted(..., side="left")` / `bisect_left`) o metadatos pre-pelea.

| Feature | Definición simétrica | Fuente y garantía `<` estricto |
| --- | --- | --- |
| `kd_rate_sum` | `kd_per15(A) + kd_per15(B)` | `src.control_stats.stats_previas` (`searchsorted(..., side="left")`), misma tasa que `kd_rate_diff`. |
| `ko_infl_sum` | `ko_infl(A) + ko_infl(B)` | `src.oposicion.resumen` (últimas 5 peleas `< fecha`, `bisect_left`). |
| `sub_threat_sum` | `sub_per15(A) + sub_per15(B)` | Reconstruida desde `ufcstats_fight_stats.csv` + `ufcstats_fights.csv` (`searchsorted(..., side="left")`, `sub_att / dur_min * 15`, `0.0` sin historial). |
| `sub_infl_sum` | `sub_infl(A) + sub_infl(B)` | `src.oposicion.resumen` (últimas 5 peleas `< fecha`, `bisect_left`). |
| `finish_index_sum` | `a_finishes_b + b_finishes_a` | Reconstruida desde `ufcstats_fights.csv` (`bisect_left`): `(win_ko_rate + win_sub_rate) * lost_by_finish_rate` real de cada rival. |
| `ko_recibido_sum` | `ko_recibido(A) + ko_recibido(B)` | `src.oposicion.resumen` (fracción de últimas 5 peleas en que fue finalizado, `< fecha`). |
| `peso_division_lbs` | Límite de la división en libras (`115`–`265`; en `Catch Weight`, `(R_Weight_lbs + B_Weight_lbs) / 2`) | `kaggle_ufc.csv` (pre-pelea, 0 nulos). |
| `es_femenina` | `1` si `gender == "FEMALE"`, `0` si masculino | `kaggle_ufc.csv` (pre-pelea, 0 nulos). |
| `es_5_asaltos` | `1` si `no_of_rounds == 5`, `0` en caso contrario | `kaggle_ufc.csv` (asaltos pactados pre-pelea; nunca usa `finish_round`). |

**Hallazgo anti-leakage descartado:** `R_avg_SUB_ATT` / `B_avg_SUB_ATT` de `kaggle_ufc.csv` (origen de `sub_threat_diff` en `BASE`) se auditó sobre debutantes con 0 peleas previas en UFC (`R_wins + R_losses + R_draw == 0`): 117 filas traen valor no nulo y su media es `0.830` cuando el debut termina por sumisión frente a `0.509` cuando termina por decisión unánime (por ejemplo, Bia Mesquita aparece con `3.2` el día de su debut en `2025-10-11`). Por contener fuga de carrera/pelea actual, **no se usó** en `Paquete S` y se reconstruyó `sub_threat_sum` exclusivamente desde `ufcstats_fight_stats.csv` con `<` estricto (cobertura 100 % en 2021–2026).

## Protocolo

Idéntico a `modelado/linea_base.py`:
- Cortes anuales `2021 / 2022 / 2023 / 2024 / 2025 / 2026` (última pelea `2026-03-28`, total `2.645` peleas etiquetadas).
- Ventana móvil de 5 años hasta el `31-12` del año anterior, entrenando con ambas orientaciones y sin balanceo de clases.
- Mismos hiperparámetros (`xgb_metodo()`) y semilla base (`42`), más verificación de ruido con 3 semillas (`42`, `7`, `123`).
- Predicción invariante al orden `A/B` promediando cada pelea con su espejo (negando solo las columnas antisimétricas; `fight_finish_potential` y las 9 columnas del Paquete S se conservan sin cambiar de signo).
- Control de reproducción: el `BASE` de este script reproduce exactamente los 6 cortes y el promedio de `docs/diagnostico/linea-base-modelo.md` (`0.9646` vs tasas base `1.0068`).

## Resultados por corte (semilla 42)

| Año | N | LL tasas base | LL BASE | LL BASE+S | ΔLL (S−B) | AUC fin BASE | AUC fin S | AUC KO/Sub BASE | AUC KO/Sub S | Acc BASE | Acc S |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 2021 | 494 | 0.9987 | 0.9744 | 0.9794 | +0.0050 | 0.6109 | 0.5908 | 0.6235 | 0.6346 | 0.5243 | 0.5405 |
| 2022 | 506 | 1.0471 | 1.0257 | 1.0023 | −0.0234 | 0.5920 | 0.6402 | 0.6117 | 0.6676 | 0.4822 | 0.5059 |
| 2023 | 504 | 1.0430 | 1.0254 | 1.0108 | −0.0146 | 0.6123 | 0.6375 | 0.5560 | 0.6244 | 0.5040 | 0.5000 |
| 2024 | 513 | 0.9847 | 0.9184 | 0.8983 | −0.0200 | 0.6511 | 0.6900 | 0.7744 | 0.7486 | 0.5653 | 0.5828 |
| 2025 | 513 | 1.0216 | 0.9131 | 0.9171 | +0.0040 | 0.7000 | 0.6938 | 0.7690 | 0.7566 | 0.5614 | 0.5673 |
| 2026 | 115 | 0.9457 | 0.9306 | 0.9278 | −0.0028 | 0.5575 | 0.5665 | 0.8158 | 0.7763 | 0.5391 | 0.5130 |
| **Promedio** | **2645** | **1.0068** | **0.9646** | **0.9559** | **−0.0086** | **0.6206** | **0.6365** | **0.6918** | **0.7014** | **0.5294** | **0.5349** |
| **Cortes gana S** | **6** | — | — | **4/6** | — | — | **4/6** | — | **3/6** | — | **4/6** |

## Calibración por clase: dice vs ocurre (semilla 42)

| Año | N | KO BASE | KO S | KO real | Sub BASE | Sub S | Sub real | Dec BASE | Dec S | Dec real |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 2021 | 494 | 0.2982 | 0.3008 | 0.3441 | 0.1772 | 0.1619 | 0.1478 | 0.5245 | 0.5373 | 0.5081 |
| 2022 | 506 | 0.3099 | 0.3037 | 0.3379 | 0.1639 | 0.1542 | 0.1937 | 0.5261 | 0.5421 | 0.4684 |
| 2023 | 504 | 0.3197 | 0.3127 | 0.3155 | 0.1759 | 0.1748 | 0.2024 | 0.5044 | 0.5125 | 0.4821 |
| 2024 | 513 | 0.3223 | 0.3214 | 0.2865 | 0.1709 | 0.1738 | 0.1618 | 0.5068 | 0.5048 | 0.5517 |
| 2025 | 513 | 0.3177 | 0.3173 | 0.3294 | 0.1735 | 0.1718 | 0.1774 | 0.5088 | 0.5109 | 0.4932 |
| 2026 | 115 | 0.3568 | 0.3626 | 0.3304 | 0.1807 | 0.1759 | 0.1043 | 0.4625 | 0.4615 | 0.5652 |
| **Agrupado** | **2645** | **0.3155** | **0.3135** | **0.3229** | **0.1727** | **0.1677** | **0.1735** | **0.5118** | **0.5188** | **0.5036** |

En calibración global, `BASE+S` sobreestima ligeramente las decisiones (`+1.52` pp frente a `+0.82` pp en `BASE`) y subestima ligeramente las sumisiones (`−0.58` pp frente a `−0.08` pp en `BASE`), mientras KO queda prácticamente igual (`−0.94` pp vs `−0.74` pp).

## Verificación de ruido entre semillas (promedios 2021–2026)

| Semilla | LL BASE | LL BASE+S | ΔLL | Cortes gana S (LL) | AUC fin BASE | AUC fin S | AUC KO/Sub BASE | AUC KO/Sub S | Acc BASE | Acc S | Cumple criterio |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 42 | 0.9646 | 0.9559 | −0.0086 | 4/6 | 0.6206 | 0.6365 | 0.6918 | 0.7014 | 0.5294 | 0.5349 | NO |
| 7 | 0.9660 | 0.9567 | −0.0093 | 4/6 | 0.6179 | 0.6379 | 0.6916 | 0.7008 | 0.5239 | 0.5336 | NO |
| 123 | 0.9646 | 0.9568 | −0.0078 | 4/6 | 0.6196 | 0.6360 | 0.6936 | 0.7025 | 0.5266 | 0.5339 | NO |

El resultado no es ruido de semilla: las 3 semillas coinciden en **4/6 cortes ganados en log loss** (pierde en 2021 y 2025) y en mejoras medias estables (`ΔLL` entre `−0.0078` y `−0.0093`, `ΔAUC fin` entre `+0.0158` y `+0.0200`, `ΔAUC KO/Sub` entre `+0.0089` y `+0.0096`). En 2024–2026, sin embargo, `AUC KO/Sub` de `BASE+S` cae por debajo de `BASE` en los 3 cortes (`3/6` global).

## Veredicto

- **Criterio 1 (`≥ 5/6` cortes ganados en log loss):** **NO CUMPLE** (`4/6` en semilla 42 y `4/6` en las 3 semillas).
- **Criterio 2 (no empeorar ninguna AUC en promedio):** **CUMPLE** (`AUC fin +0.0158`, `AUC KO/Sub +0.0096`).
- **Decisión final:** **NO FUNCIONÓ** según la regla pre-registrada. No se modifica `src/`, `config.py` ni `models/`.

## Qué NO se probó

Para evitar comparaciones múltiples y sobreajuste a los cortes 2021–2026, **no** se probó nada fuera del Paquete S único:
- No se hicieron ablaciones ni subconjuntos del Paquete S (por ejemplo, probar solo división/peso/5 asaltos sin tasas de `oposicion`, o quitar `es_5_asaltos`, que en el modelo de ganador ya había fallado en `CLAUDE.md`).
- No se ajustaron hiperparámetros de `xgb_metodo()` (profundidad, regularización, tasa de aprendizaje ni `colsample_bytree` al subir de 16 a 25 features).
- No se evaluó la mezcla con cuotas de mercado (modelo de 6 salidas ni `log-opinion pool`).
- No se usó `R_avg_SUB_ATT + B_avg_SUB_ATT` de Kaggle por fuga verificada en debutantes, ni se corrigió el posible leakage heredado en `BASE` (las 16 columnas originales se mantuvieron intactas para una comparación fiel contra `linea_base.py`).
- No se probaron ventanas distintas de 5 años, balanceo de clases ni calibración post-hoc.

## Reproducción

```bash
py -3 -m modelado.experimento_metodo_simetricas
```
