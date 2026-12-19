# Estado de datos, entrenamiento y cuotas — diciembre 2026

Diagnóstico realizado el **2026-12-18** en modo solo lectura sobre `data/ufc.db` y `models/` (sin reentrenar ni modificar ningún `.pkl`), más la integración de cuotas públicas para próximas carteleras en `src/actualizar_web.py`.

---

## Resumen ejecutivo: qué está bien y qué está mal

### Qué está bien
- **Modelos de ganador y método (3 clases) alineados al código**: `winner_xgb.pkl`, `winner_xgb_split.pkl` y `method_xgb.pkl` coinciden bit a bit (`max_abs_diff = 0,000000`) con `modelado/train_model.py` (ventana de 5 años, 23 / 16 features, sin leakage; AUC fuera de muestra 2025–2026 = **0,7207**, bien por debajo del umbral de 0,85).
- **Línea base reproducible al 4.º decimal**: el walk-forward rápido (2021–2022) reproducido en memoria desde SQLite coincide exactamente en Log loss, Brier, Accuracy, AUC y ECE con `docs/diagnostico/linea-base-modelo.md`.
- **Calidad de oposición y grappling sí leen UFCStats** (`ufcstats_fights.csv` y `ufcstats_fight_stats.csv` llegan al **2026-09-26**, incorporando 299 peleas en 24 eventos posteriores a Kaggle).
- **Cuotas públicas conectadas en el flujo web**: se agregó `paso_cuotas` en `src/actualizar_web.py` usando `src/cuotas/` (BFO y The Odds API; nunca Betano). En vivo bajó **24 cotizaciones de BFO** y llenó `mercado_sin_margen`, `mezcla` y `cuotas_americanas_bfo` en **5 de las 6** peleas con línea publicada en BFO (antes: **0 / 45**). Sin nombres de fuentes scrapeadas en los textos de los JSON públicos.

### Qué está mal
1. **Kaggle lleva 8,5 meses detenido**: `mdabbert/ultimate-ufc-dataset` no se actualiza desde el **2026-04-01** (v181, última pelea **2026-03-28**). No existe versión nueva que bajar con `--refrescar-kaggle`.
2. **`elo_ratings.csv` está congelado al 2026-03-28**: contiene exactamente los 2.236 peleadores de Kaggle (0 de los 90 debutantes de UFCStats entre abril y septiembre 2026). En las próximas carteleras (ene–feb 2027), **80 de 122 peleadores (65,6 %)** ya pelearon después del 2026-03-28: **59** usan ELO congelado en marzo (ignorando **76 peleas individuales** de abr–sep 2026) y **21** caen al heurístico lineal W/L.
3. **`calibrador_mercado.pkl` de producción no coincide con el código actual**: es del **2026-08-04** y conserva el sesgo antiguo `intercepto = +0,07586` (`peso_mercado = 1,0656`, `peso_modelo = 0,1644`, `n = 4.744`), mientras que `src/value.py` usa `fit_intercept=False` (`intercepto = 0,0`, `peso_mercado = 1,0661`, `peso_modelo = 0,2215`, `n = 4.997`). En producción ya produce una anomalía visible: en *Sean Strickland vs Nassourdine Imavov* (`modelo = 37,1 %`, `mercado = 54,7 %`), la mezcla sube a **54,8 %** (por encima de ambos).
4. **Hueco de casi 3 meses en UFCStats (oct–dic 2026)**: `ufcstats_fights.csv` y `ufcstats_fight_stats.csv` llegan al **2026-09-26**, dejando fuera al menos **8 eventos recientes** listados en UFC.com entre `2026-10-18` y `2026-12-13` (incluidos UFC 333, 334 y 335, más UFC 332 del `2026-10-03`).
5. **Bloqueos operativos en el paso E**:
   - `src/ufcstats.py` resuelve un proof-of-work SHA-256 anti-bot (`_solve_challenge`), que no se ejecutó por política de no eludir desafíos anti-bot/PoW.
   - `.venv` quedó corrupto el `2026-12-18 04:03:52` (`pyvenv.cfg` apunta a Python 3.14.4 sobre binarios `cp312` de NumPy), por lo que `scripts\ejecutar_python.bat` falla en `import numpy` hasta recrear `.venv`.
   - `modelado/linea_base.py:188` lee `pd.read_csv(C.FEATURES_CSV)` en disco en vez de `DB.read_csv(C.FEATURES_CSV)` y lanza `FileNotFoundError` porque el CSV solo vive en SQLite.
   - `ODDS_API_KEY` no está configurada (`False`), por lo que solo BFO aporta cuotas; y BFO escribe `"Benoit Saint-Denis"` con guion (`no_calza` contra `"Benoit Saint Denis"` en UFCStats).

---

## A) Frescura de fuentes y alcance del último entrenamiento

Estado observado en `data/ufc.db` (`_resources` y tablas `cuotas_*`) y en `models/` al **2026-12-18**:

| Fuente / Tabla | Registros | Primera fecha | Última fecha de datos | Última escritura en DB (UTC) | Estado al 2026-12-18 |
|---|---:|---|---|---|---|
| `data/raw/kaggle_ufc.csv` | 7.177 peleas | 2010-03-21 | **2026-03-28** | 2026-10-02 22:11:10 | Atrasada **8,5 meses** (265 días) |
| `data/processed/features.csv` | 14.338 filas (7.169 peleas) | 2010-03-21 | **2026-03-28** | 2026-10-02 22:11:24 | SHA-256 idéntico a la línea base (`d28f2b7e…93b`) |
| `data/processed/elo_ratings.csv` | 3.074 filas (2.236 peleadores) | — | **2026-03-28** (de Kaggle) | 2026-10-02 22:11:20 | Congelado: 0 de 90 debutantes post-marzo |
| `data/processed/ufcstats_fights.csv` | 8.909 peleas | 1994-03-11 | **2026-09-26** | 2026-10-02 22:10:18 | **299 peleas / 24 eventos** post-2026-03-28; faltan oct–dic 2026 |
| `data/processed/ufcstats_fight_stats.csv` | 17.776 filas (8.888 peleas) | 1994-03-11 | **2026-09-26** | 2026-10-02 22:10:57 | Mismo corte `2026-09-26`; faltan oct–dic 2026 |
| `data/processed/ufcstats_bio.csv` | 4.628 peleadores | — | s/fecha por fila | 2026-10-02 22:10:35 | Desfasada respecto a debutantes oct–dic 2026 |
| `data/raw/bfo_odds.json` (histórico) | 373 peleadores / 4.125 entradas | 2007-09-22 | **2026-08-29** | 2026-08-03 23:54:30 | Caché histórica sin uso para ene–feb 2027 |
| `cuotas_historial` (BFO, antes de D) | 140 filas | 2026-10-04 | 2026-10-04 (eventos hasta 2026-12-12) | 2026-10-04 03:20:48 | Sin cotizaciones para 2027 antes de D |
| `cuotas_historial` (BFO, tras D) | 164 filas (+24) | 2026-10-04 | **2026-12-18** (eventos hasta 2027-02-20) | 2026-12-18 07:10:41 | Actualizada en vivo |
| `cuotas_historial` (The Odds API) | 0 filas | — | — | — | `ODDS_API_KEY` ausente en entorno/`.env` |
| `data/raw/ufc_oficial.json` | 8 próximos / 8 recientes | 2026-10-18 | **2027-03-07** | 2026-12-18 06:38:11 | Al día |
| `data/raw/rankings_oficiales.json` | 13 divisiones | — | **2026-10-03** (`manual`) | 2026-10-04 00:23:13 | Atrasada 2,5 meses |
| `data/raw/reemplazos_wiki.json` | 790 eventos | — | Corte oct-2026 | 2026-10-02 22:11:08 | Sin eventos ene–feb 2027 |
| `data/processed/walkforward_valor.csv` | 4.997 peleas | 2016-01-02 | **2026-03-28** | 2026-08-04 00:35:39 | Anterior a reconstrucción de `features.csv` (2026-10-02) |

### Consulta de versión nueva en Kaggle (sin reemplazar)
Consulta de solo lectura a `https://www.kaggle.com/api/v1/datasets/view/mdabbert/ultimate-ufc-dataset`:
- **HTTP 200** · `currentVersionNumber = 181` · `lastUpdated = 2026-04-01T23:37:51.8Z` · `totalBytes = 3.205.223`.
- **Conclusión**: **NO hay versión nueva** del dataset en Kaggle desde abril de 2026; además no existe `~/.kaggle/kaggle.json` en este equipo.

### Hasta qué fecha llegó el último entrenamiento
Todos los `.pkl` en disco (`models/`, fecha de restauración `2026-11-29 03:59:42 UTC`) son byte a byte idénticos a los blobs de `_resources` en `data/ufc.db`:
- `winner_xgb.pkl` y `method_xgb.pkl`: entrenados el `2026-10-02 22:11:30 UTC` con la ventana de 5 años **`2021-04-10` a `2026-03-28`** (5.054 filas = 2.527 peleas).
- `winner_xgb_split.pkl`: entrenado el `2026-10-02 22:11:27 UTC` con la ventana de 5 años **`2019-12-31` a `2024-12-31`** (corte temporal de medición).
- `calibrador_mercado.pkl`, `calibrador_metodo.pkl` y `metodo6_xgb.pkl`: entrenados el `2026-08-04 00:35:40–00:36:07 UTC` (sobre datos también hasta `2026-03-28`, pero **dos meses antes** de la última regeneración de `features.csv` y del cambio `fit_intercept=False`).

---

## B) Predicción de próximas peleas: procedencia, fechas y brecha del ELO

En `src/exportar_prototipo.py` (`estimar_pelea_proxima`, `_ficha_proxima`, `_elo_proximo`), cada bloque de features proviene de una fuente distinta:

| Bloque de features | Función / módulo | Fuente real | Fecha efectiva de datos | ¿Ve abr–sep 2026? | ¿Ve oct–dic 2026? |
|---|---|---|---|---|---|
| Golpeo, derribos, sumisiones, racha, fin, inactividad (`slpm`, `str_acc`, `streak_diff`, `days_since_last_fight_diff`, …) | `_ficha_proxima` (`ufcstats_ingest._acumulado`) | `ufcstats_fights.csv` + `ufcstats_fight_stats.csv` | **2026-09-26** | Sí | No |
| Biometría (`age_diff`, `height_cm`, `reach_cm`, `stance`) | `_ficha_proxima` (`bio_por_id`) | `ufcstats_bio.csv` | 2026-10-02 (edad calculada a `fecha_evento`) | Sí | Parcial (sin altas oct–dic) |
| Grappling y defensa real (`ctrl_diff`, `ctrl_vs_def_diff`, `ground_share_diff`, `kd_rate_diff`) | `control_stats.enriquecer` | `ufcstats_fight_stats.csv` + `ufcstats_fights.csv` | **2026-09-26** | Sí | No |
| Calidad de oposición (`opp_elo_diff`, `opp_elo_max_diff`, `ko_infl_diff`, `sub_infl_diff`, `ko_recibido_diff`, `momentum_diff`) | `oposicion.features` | `ufcstats_fights.csv` (reconstruye ELO cronológico propio) | **2026-09-26** | Sí | No |
| **ELO principal (`elo_diff`)** | `_elo_proximo` (`card.elo_de_tabla`) | **`elo_ratings.csv`** (generado por `kaggle_ingest.py`); respaldo heurístico W/L si no está en la tabla | **2026-03-28** (veteranos) / 2026-09-26 (debutantes post-marzo vía heurístico) | **NO** (veteranos congelados) | No |
| Corto aviso (`reemplazo_diff`) | `reemplazos.flag(..., dias=21)` | `reemplazos_wiki.json` | 2026-10-02 | Sí | No |
| Cuotas y mezcla (`p_mercado`, `p_mezcla`) | `_cuotas_publicas_proxima` | `cuotas_historial` (`bfo`, `odds_api`; respaldo `bfo_odds.json`) | **2026-12-18** (tras D) | N/A | Sí (ene–feb 2027) |

### Medición exacta sobre las próximas carteleras (`ufc_oficial.json` al 2026-12-18)
Carteleras próximas anunciadas: **8 eventos** (6 con combates entre `2027-01-17` y `2027-02-21`, 2 vacíos en `2027-02-28` y `2027-03-07`), **61 peleas** y **122 peleadores únicos**.

| Métrica | Todos los combates (61 peleas / 122 peleadores) | Solo combates estimables (45 peleas / 90 peleadores) |
|---|---:|---:|
| Peleas estimables por el modelo | 45 / 61 (73,8 %) | 45 / 45 (100 %) |
| No estimables (debutante / sin match / homónimo) | 16 (12 / 3 / 1) | 0 |
| Peleadores con ≥1 pelea en UFCStats tras `2026-03-28` | **80 / 122 (65,6 %)** | **66 / 90 (73,3 %)** |
| — de ellos, **en `elo_ratings.csv` con ELO congelado en 2026-03-28** | **59 peleadores** (76 peleas ignoradas; 17 con ≥2 peleas) | **50 peleadores** |
| — de ellos, **debutantes post-2026-03-28** (fuera de `elo_ratings.csv`, caen a heurístico W/L) | **21 peleadores** | **16 peleadores** |
| Peleas con ≥1 peleador afectado por ELO congelado en marzo 2026 | **41 / 61 (67,2 %)** | — |
| Peleas con ≥1 debutante post-marzo en heurístico W/L | **17 / 61 (27,9 %)** | — |

Ejemplos de peleadores próximos con **2 peleas posteriores al 2026-03-28** que `elo_ratings.csv` no ve: *Joshua Van* (UFC 336), *Joanderson Brito*, *Marwan Rahiki*, *Modestas Bukauskas* (UFN 2027-02-07), *Charles Jourdain*, *Ryan Gandra*, *Brunno Ferreira* (UFC 337), *Ryan Spann* (UFN 2027-01-17), *Daniil Donchenko* (UFN 2027-01-24) y *Alex Perez* (UFN 2027-02-14).

**Asimetría crítica**: al predecir hoy una pelea de enero 2027, `oposicion.features` usa un ELO actualizado al `2026-09-26`, mientras `elo_diff` del mismo peleador sigue congelado al `2026-03-28` — y además ningún componente ve aún los eventos de `2026-10-03` a `2026-12-13` (8 eventos en `recientes` de UFC.com).

---

## C) Auditoría del entrenamiento y comparación contra la línea base

### 1. Evaluación fuera de muestra (`evaluar_modelo.py`, solo lectura)
Corrida sobre `models/winner_xgb_split.pkl` (entrenado `<= 2024-12-31`, ventana de 5 años, sin escribir en `models/`):

| Corte | N | Log loss | Brier | Accuracy | AUC | ECE | Referencia línea base (`docs/diagnostico/linea-base-modelo.md`) |
|---|---:|---:|---:|---:|---:|---:|---|
| 2025 (train ≤ 2024) | 513 | 0,6186 | 0,2153 | 0,6550 | 0,7098 | 0,0424 | **Idéntico** (0,6186 / 0,2153 / 0,6550 / 0,7098 / 0,0424) |
| 2026 (train ≤ 2024) | 115 | 0,5856 | 0,1991 | 0,7217 | 0,7623 | 0,0672 | En línea base el corte 2026 entrena hasta ≤ 2025 (LL 0,5685, AUC 0,7809) |
| **2025+2026 combinado** | **628** | **0,6125** | **0,2124** | **0,6672** | **0,7207** | **0,0435** | Sin leakage (AUC 0,7207 ≪ 0,85); calibración "realista" en los 6 tramos (50–100 %) |

### 2. Reproducción de `linea_base --rapido` (2021–2022)
- `python -m modelado.linea_base --rapido` falló directamente con `FileNotFoundError` porque la línea 188 ejecuta `pd.read_csv(C.FEATURES_CSV)` en disco y `features.csv` solo existe dentro de `data/ufc.db`.
- Al ejecutar exactamente la misma lógica en memoria leyendo `DB.read_csv(C.FEATURES_CSV)`, todas las métricas de 2021 y 2022 coincidieron al **4.º decimal** con `docs/diagnostico/linea-base-modelo.md`:
  - Ganador todas las peleas: 2021 (`N=494`, LL `0,6726`, Brier `0,2400`, Acc `0,5850`, AUC `0,6104`, ECE `0,0869`); 2022 (`N=506`, LL `0,6411`, Brier `0,2253`, Acc `0,6206`, AUC `0,6689`, ECE `0,0783`).
  - Mezcla modelo+mercado: 2021 (LL `0,6282`, AUC `0,6905`); 2022 (LL `0,5988`, AUC `0,7254`).
  - Método 3 clases: 2021 (`0,9744` vs base `0,9987`); 2022 (`1,0257` vs base `1,0471`).
  - Método 6 clases (muestra de mercado): 2021 (`1,6079` / mkt `1,5631` / mezcla `1,5436`); 2022 (`1,6117` / mkt `1,5344` / mezcla `1,5137`).

### 3. Coincidencia entre los `.pkl` en producción y el código actual (verificado en memoria)

| Artefacto en `models/` | Fecha en DB | Coincide con código actual | Evidencia |
|---|---|---|---|
| `winner_xgb_split.pkl` | 2026-10-02 | **Sí (exacto)** | `max_abs_diff = 0,000000` frente a `xgb_ganador()` con ventana 5 años (`<= 2024-12-31`, 23 features) |
| `winner_xgb.pkl` | 2026-10-02 | **Sí (exacto)** | `max_abs_diff = 0,000000` frente a `ajustar_modelos(ventana(df, 2026-03-28))` (5.054 filas, 23 features) |
| `method_xgb.pkl` | 2026-10-02 | **Sí (exacto)** | `max_abs_diff = 0,000000` frente a `ajustar_modelos(...)` (16 features, sin balanceo) |
| `metodo6_xgb.pkl` | 2026-08-04 | **Parcial (deriva menor)** | Mismas 17 features, pero `max_abs_diff = 0,0413` (`mean = 0,0055`) por ser anterior a la regeneración de `features.csv` del 2026-10-02 |
| **`calibrador_mercado.pkl`** | **2026-08-04** | **NO (sesgo activo)** | Prod: `intercepto=0,0759, peso_mercado=1,0656, peso_modelo=0,1644, n=4744` vs código actual (`src/value.py:179`, sin intercepto): `intercepto=0,0, peso_mercado=1,0661, peso_modelo=0,2215, n=4997` |
| `calibrador_metodo.pkl` | 2026-08-04 | Parcial (datos previos) | `peso_mercado=0,9489, peso_modelo=0,4460, n=3367` (anterior a 2026-10-02) |

Nota técnica adicional: los `.pkl` de XGBoost muestran un `UserWarning` de serialización por cambio de versión de XGBoost al cargarlos con `pickle`.

---

## D) Cuotas públicas para próximas carteleras

- **Cambio aplicado**: se incorporó `paso_cuotas(log)` en `src/actualizar_web.py` (paso `[4/6]`, justo antes de exportar los JSON). Instancia `Capa(fuentes=[BFO(), OddsAPI()])` — **nunca Betano ni Polymarket**. Cuando `ODDS_API_KEY` no está definida, imprime un `[AVISO]` con `fuente.motivo_inactiva()` y continúa con BFO sin abortar.
- **Resultado en vivo (`2026-12-18`)**:
  - BFO devolvió **24 cotizaciones** (`guardadas=24, descartadas=0, rechazadas=0`) correspondientes a 6 combates próximos de 2027.
  - The Odds API se omitió con aviso (`Falta ODDS_API_KEY en el .env`).
  - Al exportar `inicio.json`, **5 de 45 peleas estimables** (antes **0 / 45**) quedaron con `probabilidades.mercado_sin_margen`, `probabilidades.mezcla` y `cuotas_americanas_bfo` poblados:
    1. `2027-01-17` *Yair Rodriguez vs Steve Garcia* (`mod 30,4 %` · `mkt 47,6 %` · `mez 45,9 %` · `+110 / -110`)
    2. `2027-01-24` *Sean Brady vs Gabriel Bonfim* (`mod 60,6 %` · `mkt 42,3 %` · `mez 45,5 %` · `+136 / -136`)
    3. `2027-02-07` *Bogdan Guskov vs Robert Whittaker* (`mod 47,5 %` · `mkt 43,9 %` · `mez 45,0 %` · `+128 / -128`)
    4. `2027-02-21` *Sean Strickland vs Nassourdine Imavov* (`mod 37,1 %` · `mkt 54,7 %` · `mez 54,8 %` · `-121 / +121`)
    5. `2027-02-21` *Jorge Masvidal vs Mike Perry* (`mod 53,8 %` · `mkt 38,6 %` · `mez 40,3 %` · `+159 / -159`)
  - La 6.ª pelea listada en BFO (*Benoit Saint-Denis vs Quillan Salkilld*, `2027-02-06`) no cruzó porque BFO escribe `"Benoit Saint-Denis"` con guion (`no_calza` contra `"Benoit Saint Denis"` en `ufcstats_bio.csv`).
- **Auditoría de textos públicos**: los 6 JSON exportados en `prototipos/proto-final/public/datos/` (`barra.json`, `buscador.json`, `carteleras.json`, `evento.json`, `inicio.json`, `peleadores.json`) tienen **0 menciones** a fuentes scrapeadas en sus valores de texto.

---

## E) Ejecución de actualización y estado de JSON públicos

- **Qué se ejecutó y dejó listo**:
  - Se actualizó el paso de cuotas (`paso_cuotas`) contra BFO en vivo y se corrió `src.exportar_prototipo --verificar` + copia a `prototipos/proto-final/public/datos/` (los 6 JSON actualizados y verificados con `VERIFICAR OK`).
- **Por qué quedó bloqueado el comando completo `scripts\ejecutar_python.bat -m src.actualizar_web --sin-deploy`**:
  1. **Challenge anti-bot PoW de UFCStats**: `paso_ufcstats` invoca `src/ufcstats.py::_solve_challenge`, que computa un proof-of-work SHA-256 para sortear `"Checking your browser"` en `ufcstats.com`. No se ejecutó ese paso para respetar la restricción de no eludir desafíos anti-bot/PoW (en sintonía con la investigación `W11` de fuentes con licencia).
  2. **`.venv` roto por mezcla de versiones**: a las `2026-12-18 04:03:52` se reescribió `.venv\pyvenv.cfg` apuntando a Python `3.14.4` mientras `.venv\Lib\site-packages\numpy\_core` conserva binarios `cp312`. Como `scripts\ejecutar_python.bat` prioriza `.venv\Scripts\python.exe`, falla inmediatamente con `ModuleNotFoundError: No module named 'numpy._core._multiarray_umath'`.

---

## Recomendaciones ordenadas por impacto

1. **[Alto impacto · inmediato] Regenerar `calibrador_mercado.pkl` (y `metodo6_xgb.pkl` / `calibrador_metodo.pkl`)**: ejecutar `modelado.backtest_valor` y `modelado.backtest_metodo` (previa autorización del jefe) para eliminar el sesgo activo `intercepto = +0,0759` que hoy distorsiona `p_mezcla` hacia la esquina A (ejemplo real: Strickland 54,8 % por encima de modelo y mercado).
2. **[Alto impacto · arquitectura de datos] Desacoplar `elo_ratings.csv` de Kaggle**: dado que `mdabbert/ultimate-ufc-dataset` está congelado desde el `2026-04-01` y hoy **65,6 % de los peleadores próximos** ya pelearon tras esa fecha, continuar el ELO cronológico sobre `ufcstats_fights.csv` (o la API con licencia que elija `W11`) a partir de `2026-03-28`. Como documenta `CLAUDE.md`, no hace falta reentrenar el XGBoost por acierto con esas ~300 filas, pero **sí** mantener el ELO al día al predecir.
3. **[Alto impacto · operación] Definir reemplazo con licencia para UFCStats y reparar `.venv`**: incorporar la fuente elegida en `docs/fuentes-api-mma.md` para cubrir el hueco `2026-09-27` a `2026-12-18` (≥8 eventos faltantes), y recrear `.venv` desde cero con una sola versión de Python (`3.14` o `3.12`) para que `scripts\ejecutar_python.bat` vuelva a funcionar.
4. **[Medio impacto] Configurar `ODDS_API_KEY` en `.env` y agregar alias `"Benoit Saint-Denis"` en `src/cuotas/cruce.py`**: amplía cobertura de cuotas para las próximas carteleras (hoy BFO solo publica 6 peleas tempranas de 61 anunciadas) y resuelve el único `no_calza` detectado hoy.
5. **[Bajo impacto · mantenimiento] Corregir lectura SQLite en `modelado/linea_base.py:188`**: cambiar `pd.read_csv(C.FEATURES_CSV, parse_dates=["date"])` por `DB.read_csv(C.FEATURES_CSV)` para que `python -m modelado.linea_base --rapido` vuelva a correr sin exportar CSV manuales, y migrar el guardado de XGBoost de `pickle` a `save_model` JSON cuando se reentrene.

---

## Qué NO se midió

- **Impacto real en accuracy/AUC del ELO congelado sobre peleas de abril–diciembre 2026**: se midió cuántos peleadores y combates próximos están afectados (59 congelados / 76 peleas perdidas + 21 en heurístico W/L), pero no se corrió un backtest sobre los 24 eventos de abril–septiembre 2026 comparando ELO congelado vs ELO actualizado.
- **Peleas y bajas de octubre–diciembre 2026**: al no ejecutar el scraper anti-bot de UFCStats, no se midió cuántos peleadores de las carteleras 2027 pelearon entre el `2026-09-27` y el `2026-12-18` (los 80/122 reportados son una cota inferior).
- **Cobertura real de The Odds API**: sin `ODDS_API_KEY` en el entorno no se midió cuántas peleas adicionales de enero–febrero 2027 devolvería The Odds API respecto a las 6 de BFO.
- **Reentrenamiento completo ni `linea_base` en los 6 cortes (2021–2026)**: por instrucción explícita no se tocó `models/` ni se corrieron `train_model` / `backtest_*`; se verificó el split 2025–2026 completo con `evaluar_modelo` y la reproducción exacta de 2021–2022 (`--rapido`) en memoria.
