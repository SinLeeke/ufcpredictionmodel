# Investigación de fuentes de datos y APIs de MMA/UFC (W11)

**Fecha de investigación:** 2026-12-18  
**Objetivo:** Identificar APIs o datasets de MMA/UFC con licencia o términos que permitan reemplazar el scraping de UFCStats (protegido por anti-bot) para una web pública personal sin fines comerciales (con posible monetización futura mediante donaciones) que muestre datos de peleas/carteleras y entrene un modelo predictivo.

**Requisitos clave evaluados:**
- **Por pelea (mínimo):** evento, fecha, ambos peleadores, división, ganador, método (KO/TKO, sumisión, decisión), asalto.
- **Ideal:** estadísticas por pelea (golpes significativos, derribos, tiempo de control, knockdowns) y fichas de peleador (altura, alcance, fecha de nacimiento, guardia).
- **Carteleras futuras** y **historial desde ~2010** como mínimo.
- **Plus:** cuotas de apuestas.

---

## 1. Tabla comparativa

| Fuente | Cobertura y fichas | Historial desde | Stats por pelea (sig. strikes, TD, ctrl, KD) | Carteleras futuras | Cuotas | Plan gratis | Precio pago (desde) | Límites de peticiones | Términos (web pública / ML / atribución) | Frescura | Formato |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **FighterAPI** (`fighterapi.com`) | UFC, Bellator (2009–2024), PFL (2012+). Fichas (altura, alcance, guardia, Elo). | **2000** (UFC) | **Sí** (global y por asalto; algunos huecos en 2016–2019). | **Sí** | **Sí** (apertura/cierre/actual, cobertura parcial) | **Sí:** 500 créditos/mes (sin tarjeta; 1–10 créd./req). | **$19/mes** (Starter, 10k créd.) o recargas desde **$5** (2k créd.). | 60 req/min (se reduce con <100 créd.). | Permite almacenar localmente, entrenar ML y mostrar analítica derivada; prohíbe revender feed crudo. Independiente (sin derechos oficiales UFC). | Diaria (~10:00 UTC, sin live en tiempo real). | JSON (REST + MCP). |
| **MMA Fight Data API** (`mmadataapi.com` / UFCalendar) | UFC, PFL, OKTAGON, BKFC, RIZIN, KSW. Fichas, scorecards, rankings (2013+). | **1993** (UFC) | **Sí** (por asalto: golpes sig., derribos, control). | **Sí** | **Sí** (consenso apertura/cierre; histórico en Pro). | **Sí:** 100 req/mes (sin tarjeta, no expira). | **$19/mes** ($190/año) Hobby (30k req/mes); $49/mes Pro. | Free: 10 req/min; Hobby: 60 req/min; Pro: 300 req/min. | Independiente (sin afiliación oficial UFC); cuotas solo informativas. Cláusulas exactas de ML/atribución no verificadas en detalle. | Mediana ~30 s tras decisión oficial UFC (Pro añade WebSockets/webhooks). | JSON (REST, WebSockets, MCP, SDKs Python/TS). |
| **Cito API** (`citoapi.com`) | UFC (+ DWCS, Road to UFC) y 14+ promotoras (PFL, Bellator, ONE, OKTAGON, RIZIN, etc.). | **1993** (UFC 1) | **Sí** (por asalto: cabeza/cuerpo/pierna, distancia/clinch/suelo, TD, control, scorecards). | **Sí** | **Sí** (~24 casas, histórico de líneas). | **Sí:** 500 req/mes (sin tarjeta), pero **solo 30 días de histórico** en Free. | **$59/mes** Pro (250k req/mes); $100/mes Scale; $299/mes CSV/Parquet. | Free: 10 req/min. | En planes pagos permite guardar en BD privada, entrenar ML y mostrar estadísticas/predicciones públicas; prohíbe revender datos crudos. Independiente (no oficial UFC). | Tiempo real (Free: 60 s delay; Pro+: live REST/WebSockets/webhooks). | JSON (REST, WebSockets, MCP); CSV/Parquet en plan $299. |
| **API-Sports / API-MMA** (`api-sports.io`) | MMA global (incl. UFC), fichas, equipos/gimnasios, resultados. | **Sin verificar pre-2022** (API lanzada en 2024; Free limita temporadas). | **Parcial/variable** (resultados, método, asalto, endpoint `/fights/statistics`; menor profundidad que APIs de nicho). | **Sí** | **Sí** (pre-partido y en vivo). | **Sí:** 100 req/día (sin tarjeta, reinicia 00:00 UTC). | **$19/mes** Pro (7.500 req/día); $29 Ultra; $39 Mega. | Pro: 300 req/min; Ultra: 450 req/min; Mega: 900 req/min. | Permite uso comercial y web pública incluso en plan Free; prohíbe multicuentas para evadir límites. Ley francesa. Sin cláusula explícita verificada sobre ML. | En vivo / continuo en eventos. | JSON (REST, solo `GET`). |
| **Kaggle UFC Datasets (2026)** | UFC eventos, peleas, fichas, bonos (y datasets auxiliares de cuotas/scorecards). | **1994** (hasta 2026) | **Sí** (por pelea y por asalto, según dataset). | **No** (salvo algunos repos/notebooks manuales) | Solo en datasets auxiliares separados. | **Sí** (100% gratis). | $0 | Descarga directa / API Kaggle (límites estándar de cuenta). | Licencias abiertas (**CC0: Public Domain** o **MIT**): permiten web pública y ML sin atribución (CC0) o con aviso (MIT). *Advertencia:* compilados desde scraping de terceros. | Estático / periódico (depende del mantenedor). | CSV. |
| **GitHub / Hugging Face UFC Datasets** | UFC peleas, fichas, odds (`shortlikeafox`), scorecards (`UFC-DataLab`), histórico Cito (`aidancoit9203`). | **1993–1994** | **Sí** (según repo). | Parcial (`upcoming.csv` en `ultimate_ufc_dataset`). | Parcial (`ultimate_ufc_dataset`). | **Sí** (100% gratis). | $0 | Sin límite de API (descarga Git/HTTP). | **Apache-2.0**, **MIT** o **CC-BY-4.0** (exige atribución). Misma advertencia de procedencia por scraping de terceros. | Periódica / irregular (depende del autor). | CSV / Parquet. |
| **SportsData.io MMA** (`sportsdata.io`) | UFC / MMA, fichas, rankings, resultados, eventos. | **~2019+** (no cubre era 1993–2010 por defecto; requiere consulta). | **Sí** (golpes sig., totales, KD, TD, control, sumisiones, por asalto). | **Sí** | **Sí** | **Solo trial con datos mezclados** (*scrambled*; inusable en producción/ML). | **Sin precio público** (cotización B2B; otros deportes desde ~$49/mes). | Sin tope estricto en planes pagos (según contrato). | Licencia B2B estricta por caso de uso; prohíbe redistribución o usar trial en web pública/análisis. | Tiempo real (live). | JSON / XML (REST). |
| **Sportradar MMA v2** (`sportradar.com`) | Oficial/empresarial: UFC + DWCS, fichas, rankings, probabilidades. | **1993** (linaje UFC; alcance en trial limitado). | **Sí** (`/sport_events/{id}/summary`: golpes sig., TD, control, KD, método). | **Sí** | En paquetes de odds separados. | **Trial de 30 días** (solo pruebas, límites estrictos). | **Sin precio público** (B2B empresarial; típicamente miles de USD/año). | Estrictos en trial; por contrato en producción. | B2B estricto bajo Master Terms; prohíbe redistribución/caching fuera de licencia y exige cumplimiento de atribución según contrato. | Tiempo real (live). | JSON / XML (REST). |
| **TheSportsDB** (`thesportsdb.com`) | Metadatos y arte (posters, banners, bios básicas) de UFC (liga `4443`) y otras promotoras. | Variable (crowdsourced). | **No** (trata cada evento UFC como un solo objeto; sin stats por pelea ni desglose fiable de método/asalto). | **Sí** (a nivel evento/cartelera básica). | **No** | **Sí:** $0 (solo desarrollo/pruebas; funciones restringidas). | **$9–$11,50/mes** (Single Dev vía Patreon); $20–$29/mes Small Business. | Free: **30 req/min** (429 y ban temporal de 1 min si se excede). | Free solo para desarrollo/pruebas; apps públicas en tiendas requieren pago; prohíbe quitar avisos de copyright/marcas y prohíbe scraping del sitio. | Crowdsourced (irregular); livescore retrasado 2 min en pago. | JSON (REST). |
| **Goalserve** (`goalserve.com`) | Multi-deporte (20+ deportes, incl. MMA/UFC y Boxeo): calendarios, resultados, cuotas. | Limitado a resultados/cuotas recientes (no archivo analítico profundo). | **No / muy limitado** (enfocado en resultados y cuotas, no micro-stats por asalto). | **Sí** | **Sí** (20+ casas). | **Trial de 14 días** (bajo solicitud a ventas). | **~$500/mes** (Odds) o **~$800/mes** (Full Package; ~$4.000/año). | Según contrato comercial (SLA 99%). | Comercial estricto; prohíbe redistribución o reventa del feed crudo. | Tiempo real / pre-partido. | XML / JSON (REST). |
| **The Odds API** (`the-odds-api.com`) *(Complemento)* | Solo **cuotas y partidos próximos** (`mma_mixed_martial_arts`). Sin fichas ni stats. | **Junio 2020** (solo histórico de cuotas, en planes pagos). | **No** | **Sí** (listado de peleas con cuotas). | **Sí** (`h2h` y totales limitados). | **Sí:** 500 créditos/mes (sin tarjeta). | **~$30/mes** (20.000 créditos/mes). | Basado en créditos por región/mercado. | Sujeto a ToS y guías de atribución/enlaces de casas de apuestas. | Continuo / en vivo. | JSON (REST). |

---

## 2. Detalle por candidata

### 2.1. FighterAPI (`fighterapi.com`)
- **Qué cubre:** UFC, Bellator (2009–2024) y PFL (desde 2012). Incluye eventos, orden de cartelera, método, asalto, tiempo, árbitro, tarjetas de jueces, fichas (altura, alcance, guardia, gimnasio), rating Elo pre/post pelea, carteleras futuras y cuotas (cobertura parcial). Fuente: [sportsapis.dev](https://sportsapis.dev), [fighterapi.com](https://fighterapi.com).
- **Desde qué año:** UFC desde **2000** (PFL desde 2012, Bellator 2009–2024).
- **Estadísticas por pelea:** Sí, globales y por asalto (golpes por zona/posición, derribos, tiempo de control, pases de guardia, inversiones, intentos de sumisión). Nota: existe un subconjunto de peleas antiguas (principalmente 2016–2019) sin hoja estadística completa.
- **Precio y plan gratis:** Free con **500 créditos/mes** (sin tarjeta; cada consulta cuesta 1–10 créditos). Starter **$19/mes** (10.000 créditos), Pro **$49/mes** (30.000), Scale **$149/mes** (125.000). Recargas puntuales sin vencimiento desde **$5** (2.000 créditos).
- **Límites:** 60 req/min (se reduce automáticamente si el saldo cae por debajo de 100 créditos).
- **Términos de uso:** Permite almacenamiento local, entrenamiento de modelos de ML y aplicaciones (incluso comerciales) que muestren analítica o predicciones derivadas. Prohíbe revender o redistribuir los datos crudos como API/feed competidor. Es independiente (no tiene licencia oficial de UFC/TKO).
- **Frescura y formato:** Actualización diaria por lote alrededor de las **10:00 UTC** (sin resultados en vivo durante la transmisión). Formato **JSON** vía REST y servidor MCP.

### 2.2. MMA Fight Data API (`mmadataapi.com`, de UFCalendar)
- **Qué cubre:** UFC, PFL, OKTAGON, BKFC, RIZIN y KSW. Incluye calendarios, carteleras futuras, fichas, resultados, estadísticas por asalto, tarjetas oficiales de jueces, rankings históricos UFC (desde 2013) y cuotas de consenso (apertura/cierre). Fuente: [mmadataapi.com](https://mmadataapi.com).
- **Desde qué año:** UFC desde **1993** (con 100% de cobertura de stats/asaltos en eventos recientes y cobertura variable de scorecards/cuotas antiguas).
- **Estadísticas por pelea:** Sí, por asalto (golpes significativos, derribos, tiempo de control).
- **Precio y plan gratis:** Free **$0 permanente** (100 req/mes, sin tarjeta, sin cargos por exceso — devuelve `429`). Hobby **$19/mes** ($190/año, 30.000 req/mes), Pro **$49/mes** ($490/año, 200.000 req/mes, suma webhooks, WebSockets y endpoints avanzados como histórico de cuotas y stats de posición), Business **$149/mes**.
- **Límites:** Free 10 req/min; Hobby 60 req/min; Pro 300 req/min; Business 600 req/min.
- **Términos de uso:** Servicio independiente (no afiliado ni licenciado por UFC). Las cuotas son únicamente informativas. Facturación vía Paddle.
- **Frescura y formato:** Resultados UFC actualizados en una mediana de **~30 segundos** tras la decisión oficial (~83% en menos de 1 minuto). Formato **JSON** (REST, WebSockets en Pro+, MCP y SDKs oficiales de Python y TypeScript).

### 2.3. Cito API (`citoapi.com`)
- **Qué cubre:** UFC (incluyendo DWCS y Road to UFC) y 14+ promotoras adicionales (PFL, Bellator, ONE, OKTAGON, BKFC, RIZIN, Cage Warriors, LFA, KSW). Incluye carteleras futuras, pesajes, fichas, scorecards y cuotas de ~24 casas. Fuente: [citoapi.com](https://citoapi.com/ufc-api/).
- **Desde qué año:** **1993** (UFC 1) hasta la actualidad.
- **Estadísticas por pelea:** Sí, granulares por asalto (golpes significativos por objetivo cabeza/cuerpo/pierna y por posición distancia/clinch/suelo, derribos, tiempo de control, knockdowns, scorecards).
- **Precio y plan gratis:** Free **$0/mes** (500 llamadas/mes, 10 req/min, **solo 30 días de histórico** y 60 s de retraso). Pro **$59/mes** (250k llamadas/mes), Scale **$100/mes** (1M llamadas/mes + WebSockets), Quant/Business **$299/mes** (3M llamadas + exportaciones masivas CSV/Parquet).
- **Términos de uso:** Agregador independiente (no afiliado a UFC/Zuffa/TKO). En planes pagos permite almacenar en bases de datos privadas, entrenar modelos de ML y publicar páginas de estadísticas/predicciones; prohíbe revender el feed crudo o redistribuir archivos masivos como API competidora. Además mantiene un dataset público en Hugging Face (`aidancoit9203/ufc-dataset`) bajo licencia **CC-BY-4.0**.
- **Frescura y formato:** Tiempo real en planes pagos (REST, WebSockets, 8 webhooks firmados); 60 s de retraso en Free. Formato **JSON** (y CSV/Parquet en plan Quant).

### 2.4. API-Sports / API-MMA (`api-sports.io`)
- **Qué cubre:** Eventos y peleas de MMA (incluyendo UFC), categorías/divisiones, fichas de peleadores (`/fighters`), equipos/gimnasios (`/teams`), carteleras futuras y cuotas (`/odds`). Base URL: `https://v1.mma.api-sports.io/`. Fuente: [api-sports.io](https://api-sports.io/documentation/mma), [api-sports.io/terms-of-service](https://api-sports.io/terms-of-service).
- **Desde qué año:** **No verificado con certeza para pre-2022.** La API-MMA se lanzó a inicios de 2024 y el plan gratuito restringe las temporadas históricas disponibles; es probable que el archivo histórico no cubra desde 2010 con la misma profundidad que APIs especializadas en UFC.
- **Estadísticas por pelea:** Incluye endpoint de peleas y estadísticas (`/fights`, `/fights/statistics`), resultados, método y asalto, aunque fuentes comparativas señalan menor profundidad de micro-estadísticas en vivo que APIs dedicadas exclusivamente a MMA.
- **Precio y plan gratis:** Free **$0/mes** (100 req/día, reinicia 00:00 UTC, sin tarjeta). Pro **$19/mes** (7.500 req/día), Ultra **$29/mes** (75.000 req/día), Mega **$39/mes** (150.000 req/día).
- **Límites:** Free 100 req/día; Pro 300 req/min; Ultra 450 req/min; Mega 900 req/min. Solo admite peticiones `GET` con header `x-apisports-key`.
- **Términos de uso:** Permite uso comercial e integración en webs/apps públicas incluso desde el plan gratuito. Prohíbe compartir cuentas o crear múltiples cuentas para evadir el límite gratuito. Regido por ley francesa.
- **Frescura y formato:** Actualización continua/en vivo en eventos. Formato **JSON** (REST).

### 2.5. Kaggle "UFC" Datasets actualizados en 2026 (y repos GitHub / Hugging Face)
- **Candidatos principales verificados:**
  - **UFC DATASETS 1994-2026** ([kaggle.com/datasets/neelagiriaditya/ufc-datasets-1994-2026](https://www.kaggle.com/datasets/neelagiriaditya/ufc-datasets-1994-2026)): eventos, peleas, estadísticas por asalto, fichas de peleadores y bonos. Licencia: **CC0: Public Domain**.
  - **UFC Dataset (1994 - 2026)** ([kaggle.com/datasets/jose_silva/ufc-dataset-1994-2026](https://www.kaggle.com/datasets/jose_silva/ufc-dataset-1994-2026)): colección limpia lista para feature engineering, fichas físicas, récords y métricas de golpeo/derribos. Licencia: **MIT**.
  - **UFC 2025/2026 Dataset: Fights, Fighters & Events** ([kaggle.com/datasets/apoorvaornal/ufc-2025-dataset-fights-fighters-events](https://www.kaggle.com/datasets/apoorvaornal/ufc-2025-dataset-fights-fighters-events)): archivos crudos y limpios con clasificación de estilos. Licencia: **CC0: Public Domain**.
  - **GitHub `shortlikeafox/ultimate_ufc_dataset`** ([github.com/shortlikeafox/ultimate_ufc_dataset](https://github.com/shortlikeafox/ultimate_ufc_dataset)): combina resultados, stats, rankings y cuotas (`ufc-master.csv`, `upcoming.csv`). Licencia: **Apache-2.0**.
  - **GitHub `komaksym/UFC-DataLab`** ([github.com/komaksym/UFC-DataLab](https://github.com/komaksym/UFC-DataLab)): stats y scorecards oficiales por OCR. Licencia: **MIT**.
  - **Hugging Face `aidancoit9203/ufc-dataset`** (ecosistema Cito API): histórico desde UFC 1 (1993). Licencia: **CC-BY-4.0** (exige atribución).
- **Ventajas y limitaciones:** Cubren **1993/1994–2026** gratis, con estadísticas completas por pelea y por asalto en formato **CSV/Parquet**, ideales para entrenar modelos de ML. **No sirven por sí solos para carteleras futuras confiables** ni actualización automática post-evento (salvo actualización manual del autor).
- **Matiz legal importante:** Aunque las licencias CC0/MIT/Apache-2.0/CC-BY-4.0 cubren la compilación publicada por el autor del dataset (y en jurisdicciones como EE. UU. los hechos/estadísticas deportivas puras no tienen copyright per se), la mayoría de estos datasets se originan en scraping de fuentes públicas de terceros. Para una web personal no comercial con donaciones el riesgo práctico es muy bajo, pero conviene no depender de un único dataset estático para producción continua.

### 2.6. SportsData.io MMA
- **Qué cubre:** UFC / MMA (eventos numerados, Fight Nights, DWCS), fichas, rankings, resultados, carteleras futuras y cuotas. Fuente: [sportsdata.io/developers/api-documentation/mma](https://sportsdata.io/developers/api-documentation/mma), [sportsdata.io/legal/terms-of-service](https://sportsdata.io/legal/terms-of-service).
- **Desde qué año:** La documentación de MMA maneja temporadas recientes (~**2019 en adelante**); el histórico profundo de los años 2000/2010 no está garantizado por defecto y requiere consulta comercial.
- **Estadísticas por pelea:** Sí, muy completas (golpes significativos y totales intentados/conectados, knockdowns, derribos, tiempo de control, sumisiones, inversiones, por asalto).
- **Precio y plan gratis:** **Sin plan gratuito usable en producción.** El Free Trial entrega datos **mezclados/aleatorizados (*scrambled*)**, únicamente para probar el esquema. No publica tarifas de MMA; requiere cotización de ventas según caso de uso.
- **Términos de uso:** Estrictamente B2B por contrato; prohíbe usar el trial en webs públicas o análisis real y prohíbe redistribución no autorizada.
- **Frescura y formato:** Tiempo real; **JSON / XML**.

### 2.7. Sportradar MMA v2
- **Qué cubre:** Feed oficial/empresarial centrado en UFC y DWCS: calendarios, carteleras futuras, resultados en vivo, fichas, rankings semanales y probabilidades de victoria. Fuente: [developer.sportradar.com/sports-api/reference/mma-overview](https://developer.sportradar.com/sports-api/reference/mma-overview), [developer.sportradar.com/sportradar-updates/docs/terms-and-conditions](https://developer.sportradar.com/sportradar-updates/docs/terms-and-conditions).
- **Desde qué año:** Trazabilidad histórica de UFC desde **1993** en su infraestructura (alcance reducido en cuentas trial).
- **Estadísticas por pelea:** Sí (`/sport_events/{id}/summary`: golpes significativos, derribos, tiempo de control, knockdowns, método, por asalto).
- **Precio y plan gratis:** Trial autogestionado de **30 días** solo para pruebas. Producción exclusivamente por contrato B2B a medida (típicamente miles a decenas de miles de USD/año).
- **Términos de uso:** Master Terms B2B estrictos; prohibido uso público/comercial con clave trial, restricciones fuertes de caché y redistribución, atribución según contrato.
- **Frescura y formato:** Tiempo real; **JSON / XML**.

### 2.8. TheSportsDB
- **Qué cubre:** Base de datos comunitaria (crowdsourced) de metadatos e imágenes (posters, banners, retratos) que incluye UFC (`league_id=4443`) y otras promotoras. Fuente: [thesportsdb.com](https://www.thesportsdb.com), [patreon.com](https://www.patreon.com).
- **Desde qué año:** Variable e incompleto según aportes comunitarios.
- **Estadísticas por pelea:** **No.** Trata cada evento UFC como un único registro `event`; `strResult` suele estar vacío o en texto libre, sin desglose estructurado de cada combate ni golpes significativos/derribos/control.
- **Precio y plan gratis:** Free **$0** (30 req/min, solo desarrollo/pruebas). Pago vía Patreon: Single Developer **$9–$11,50/mes**, Small Business **$20–$29/mes**, Corporate $71,50–$143+/mes.
- **Términos de uso:** El plan gratis es solo para desarrollo/pruebas; publicar apps requiere pago. Prohíbe quitar avisos de copyright/marcas y prohíbe scraping del sitio.
- **Veredicto:** **No sirve** como fuente de datos ni para entrenar modelos; solo útil como complemento opcional de imágenes/posters.

### 2.9. Goalserve
- **Qué cubre:** Paquetes multi-deporte (20+ deportes, incluyendo MMA/UFC y Boxeo): calendarios, resultados finales y cuotas de 20+ casas. Fuente: [goalserve.com](https://www.goalserve.com).
- **Estadísticas por pelea:** Muy limitadas (orientado a resultados y apuestas, no a analítica de golpeo/grappling por asalto).
- **Precio y plan gratis:** Trial de **14 días** bajo solicitud. No vende MMA barato por separado: Odds API desde **~$500/mes** ($2.500/año) y Full Package desde **~$800/mes** (~$4.000/año).
- **Frescura y formato:** Tiempo real / pre-partido; **XML / JSON**. **Descartada** por precio y falta de stats profundas.

### 2.10. The Odds API *(Complemento para cuotas)*
- **Qué cubre:** Cuotas en vivo y pre-partido (y listado de peleas futuras) bajo `mma_mixed_martial_arts`. No trae resultados detallados, método, asalto, fichas ni estadísticas. Fuente: [the-odds-api.com](https://the-odds-api.com).
- **Desde qué año:** Histórico de cuotas MMA desde **junio 2020** (solo en planes pagos).
- **Precio y límites:** Free **500 créditos/mes** ($0, sin tarjeta); planes pagos desde **~$30/mes** (20.000 créditos/mes).
- **Uso ideal:** Complemento gratuito ideal para sumar cuotas actuales a las carteleras futuras.

---

## 3. Recomendación ordenada

### 1) Mejor opción GRATIS (arquitectura híbrida — $0/mes)
No existe una API comercial oficial gratuita con histórico completo desde 2010 + stats por pelea + carteleras futuras sin restricciones. La combinación gratuita más sólida y legalmente limpia para una web personal + modelo ML es:
1. **Histórico para entrenamiento (1994–2026):** **Kaggle (`neelagiriaditya/ufc-datasets-1994-2026`, CC0)** o **Hugging Face (`aidancoit9203/ufc-dataset`, CC-BY-4.0 con atribución)** — aportan 100% de las estadísticas por pelea/asalto y fichas para entrenar el modelo localmente.
2. **Carteleras futuras y actualización semanal post-evento:** **FighterAPI Free** (500 créditos/mes, cubre carteleras futuras, resultados y stats diarias, permite guardar en caché local y entrenar ML) o **mmadataapi.com Free** (100 req/mes, suficiente cacheando 1 evento UFC por semana). Como respaldo gratuito de carteleras/resultados: **API-Sports API-MMA Free** (100 req/día, permite uso web público).
3. **Cuotas (plus):** **The Odds API Free** (500 créditos/mes para cuotas de carteleras futuras).

### 2) Mejor opción BARATA ($5–$19/mes, todo en una sola fuente)
Si prefieres simplificar el pipeline con una sola API con historial profundo (desde 1993/2000), estadísticas por pelea, fichas, carteleras futuras y cuotas:
1. **MMA Fight Data API (`mmadataapi.com`) — Plan Hobby ($19/mes o $190/año):** 30.000 req/mes (60 req/min), UFC desde **1993**, stats por asalto, scorecards, rankings desde 2013, cuotas consenso y actualización en ~30 segundos tras cada pelea.
2. **FighterAPI (`fighterapi.com`) — Starter ($19/mes, 10.000 créditos) o pago por uso ($5 por 2.000 créditos sin vencimiento):** UFC desde **2000** (más PFL y Bellator), stats por asalto, fichas (altura, alcance, guardia), Elo, carteleras futuras y términos explícitamente amigables con almacenamiento local, entrenamiento de ML y apps con analítica derivada. La recarga de **$5 sin vencimiento** es probablemente la opción de pago más barata del mercado para una web personal con caché.
3. **API-Sports API-MMA — Plan Pro ($19/mes):** Buena alternativa si solo necesitas resultados, fichas básicas, carteleras y cuotas con términos comerciales claros, pero **solo después de verificar** qué temporadas históricas incluye `/seasons` y si su nivel de stats por pelea cubre tus features de ML.

### 3) Descartadas para este caso de uso
- **Sportradar MMA** y **SportsData.io MMA:** Precios B2B fuera de escala para un proyecto personal (y el trial de SportsData.io viene *scrambled*; el de Sportradar dura 30 días).
- **Goalserve:** ~$500–$800/mes y sin estadísticas profundas por pelea.
- **TheSportsDB:** No modela combates individuales ni trae estadísticas por pelea.
- **Cito API (pago):** Excelente producto técnico, pero su plan Pro arranca en **$59/mes** (3x más caro que `mmadataapi.com` y `FighterAPI`), y su Free limita el histórico a 30 días.

---

## 4. Qué NO se pudo verificar

Sin crear cuentas, solicitar claves ni contactar ventas (restricción de la tarea), quedaron sin verificación directa:
1. **API-Sports / API-MMA (`/seasons` y esquema exacto de `/fights/statistics`):** No fue posible consultar la lista exacta de años históricos cargados en `v1.mma.api-sports.io/seasons` (especialmente si hay datos anteriores a 2022–2024) ni confirmar si el plan Pro expone todos los campos de golpes significativos, tiempo de control y knockdowns por pelea.
2. **Cláusulas exactas sobre entrenamiento de ML y donaciones en ToS completos:**
   - En **mmadataapi.com**, **API-Sports**, **The Odds API** y **TheSportsDB** no se pudo inspeccionar cláusula por cláusula si el entrenamiento de modelos de ML o la recepción de donaciones (Ko-fi/Patreon/BuyMeACoffee) reclasifican el uso de personal a comercial.
   - En **Sportradar** y **SportsData.io**, los permisos exactos de caché, atribución y ML dependen del contrato bilateral (*Order Form*) y no son públicos.
3. **Tarifas exactas de SportsData.io (MMA), Sportradar (MMA) y Discovery Lab:** No publican precios fijos; requieren cotización de ventas.
4. **Cobertura exacta de los huecos 2016–2019 en FighterAPI** y porcentaje exacto de peleas históricas con cuotas completas en `FighterAPI` y `mmadataapi.com`.
5. **Fecha exacta del último evento cargado en 2026** dentro de cada CSV de Kaggle y GitHub (`neelagiriaditya/ufc-datasets-1994-2026`, `jose_silva/ufc-dataset-1994-2026`, `shortlikeafox/ultimate_ufc_dataset`, `komaksym/UFC-DataLab`), ya que las páginas requieren inspección directa del archivo/commit más reciente.

---

## 5. Enlaces de referencia

- **FighterAPI:** [https://fighterapi.com](https://fighterapi.com) | Docs: [https://fighterapi.com/docs](https://fighterapi.com/docs) | Referencia comparativa: [https://sportsapis.dev](https://sportsapis.dev)
- **MMA Fight Data API (UFCalendar):** [https://mmadataapi.com](https://mmadataapi.com)
- **Cito API:** [https://citoapi.com/ufc-api/](https://citoapi.com/ufc-api/)
- **API-Sports / API-MMA:** [https://api-sports.io](https://api-sports.io) | Docs MMA: [https://api-sports.io/documentation/mma](https://api-sports.io/documentation/mma) | ToS: [https://api-sports.io/terms-of-service](https://api-sports.io/terms-of-service)
- **SportsData.io MMA:** [https://sportsdata.io/sports/mma-api-ufl-ufc](https://sportsdata.io/sports/mma-api-ufl-ufc) | Docs: [https://sportsdata.io/developers/api-documentation/mma](https://sportsdata.io/developers/api-documentation/mma) | ToS: [https://sportsdata.io/legal/terms-of-service](https://sportsdata.io/legal/terms-of-service)
- **Sportradar MMA v2:** [https://developer.sportradar.com/sports-api/reference/mma-overview](https://developer.sportradar.com/sports-api/reference/mma-overview) | Términos: [https://developer.sportradar.com/sportradar-updates/docs/terms-and-conditions](https://developer.sportradar.com/sportradar-updates/docs/terms-and-conditions)
- **TheSportsDB:** [https://www.thesportsdb.com](https://www.thesportsdb.com) | Patreon: [https://www.patreon.com/thesportsdb](https://www.patreon.com/thesportsdb)
- **Goalserve:** [https://www.goalserve.com](https://www.goalserve.com)
- **The Odds API:** [https://the-odds-api.com](https://the-odds-api.com)
- **Kaggle (2026):**
  - [https://www.kaggle.com/datasets/neelagiriaditya/ufc-datasets-1994-2026](https://www.kaggle.com/datasets/neelagiriaditya/ufc-datasets-1994-2026)
  - [https://www.kaggle.com/datasets/jose_silva/ufc-dataset-1994-2026](https://www.kaggle.com/datasets/jose_silva/ufc-dataset-1994-2026)
  - [https://www.kaggle.com/datasets/apoorvaornal/ufc-2025-dataset-fights-fighters-events](https://www.kaggle.com/datasets/apoorvaornal/ufc-2025-dataset-fights-fighters-events)
- **GitHub / Hugging Face:**
  - [https://github.com/shortlikeafox/ultimate_ufc_dataset](https://github.com/shortlikeafox/ultimate_ufc_dataset)
  - [https://github.com/komaksym/UFC-DataLab](https://github.com/komaksym/UFC-DataLab)
  - [https://huggingface.co/datasets/aidancoit9203/ufc-dataset](https://huggingface.co/datasets/aidancoit9203/ufc-dataset)
