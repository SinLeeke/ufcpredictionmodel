# Decisiones de la parte de datos de la web pública

Arquitecto, ola 2 (2026-11-29). Principio: el visitante solo lee datos guardados; nunca dispara
scraping, modelos ni procesos. Precios y límites gratuitos según lo publicado por cada proveedor a
mediados de 2026: **confirmarlos el día que se contrate** (cambian seguido).

## (a) Base de datos → SQLite en WAL, en un solo servidor

| | SQLite WAL en VPS (Hetzner CAX11 ~4,5 €/mes; Oracle Always Free 0 $) | Postgres administrado (Neon / Supabase) | libSQL / Turso |
|---|---|---|---|
| Costo | Lo que cueste el servidor, que ya hace falta para la API | 0 $ en plan gratis; ~19–25 $/mes al pasarlo | 0 $ en plan gratis; ~5–9 $/mes al pasarlo |
| Límite gratuito | El disco (40 GB o 200 GB) | Neon 0,5 GB y se apaga sin uso (arranque en frío ~0,5–1 s); Supabase 500 MB y se pausa tras 7 días sin actividad | ~5 GB y cientos de millones de lecturas al mes |
| Latencia de lectura | Microsegundos (archivo local) | 1–50 ms por consulta, según región | Local con réplica embebida; remota si no |
| Esfuerzo | Mínimo: `sqlite3` ya está en el repo; respaldo = copiar un archivo (`.backup`) | Driver, credenciales, migrar SQL, un servicio más | Cliente nuevo; FTS5 en el plan en la nube sin verificar |
| Búsqueda tolerante | FTS5 `unicode61 remove_diacritics 2` (tildes, prefijos) + `trigram` (subcadenas y errores, orden por bm25) | `unaccent` + `pg_trgm` (`similarity`, índice GIN): la mejor para errores de tipeo | Como SQLite si trae FTS5 |

Por qué: la carga es casi toda de lectura y tiene un solo escritor (la ingesta). La base cabe de
sobra (<1 GB) y ya trabajamos con SQLite. Los planes gratuitos de Postgres se apagan o se pausan,
y el arranque en frío lo paga el visitante. `pg_trgm` busca un poco mejor, pero para ~5.500 nombres
basta con FTS5 + trigram. Con Postgres cambiaría esto: `INTEGER PRIMARY KEY` → `GENERATED ALWAYS AS
IDENTITY`; fechas `TEXT` → `timestamptz`; FTS5 → columna `unaccent(nombre)` con índice GIN `gin_trgm_ops`;
`INSERT OR IGNORE` → `ON CONFLICT DO NOTHING`; los índices parciales y los CHECK se quedan igual.

## (b) Stack del frente → React + Vite, con React Router v7 en modo framework

| | React + Vite (React Router v7, SSR/prerender) | Next.js |
|---|---|---|
| SEO de perfiles y eventos | HTML del servidor en `/peleadores/:slug` y `/carteleras/:slug` | Igual (SSR/ISR) |
| R3F, GSAP, Lenis | Solo en el cliente (`lazy` + `<ClientOnly>`), sin fricción | Hay que marcar `"use client"` y usar `dynamic(..., {ssr:false})`; los RSC no ayudan aquí |
| Simplicidad | Vite, la misma herramienta que usan los prototipos; poca magia | Más conceptos (RSC, caché de `fetch`, middleware) |
| Hospedaje | Node en el mismo VPS o en cualquier hosting | Su mejor caso es Vercel, y el plan Hobby no admite uso comercial (con donaciones queda en duda) |

Por qué: tiene el SEO que hace falta (perfiles y carteleras servidos en HTML con `<title>`, `og:` y
JSON-LD `SportsEvent`) sin atarse a Vercel, y la parte 3D/animada es de cliente de todos modos.
Las páginas de búsqueda y el cara a cara pueden ser solo de cliente.

## (c) Hospedaje → todo en un VPS detrás de Cloudflare

| Pieza | Dónde | Costo/mes |
|---|---|---|
| API FastAPI (solo lectura, `mode=ro`) + frente SSR (Node) + ingesta | 1 VPS ARM (Hetzner CAX11, 2 vCPU/4 GB); Oracle Always Free como opción de 0 $ (riesgo de que reclamen la instancia si queda ociosa) | ~4,5 € |
| HTTPS | Caddy (certificado Let's Encrypt automático) + proxy de Cloudflare (gratis) | 0 |
| Dominio | `.cl` en NIC Chile (~10.000 CLP/año) o `.com` en Cloudflare Registrar (~10 $/año) | ~1 $ |
| Respaldos | `sqlite3 .backup` diario a Cloudflare R2 (10 GB gratis) | 0 |
| Despliegue | GitHub Actions al hacer push a `main`: tests → SSH con clave de despliegue → `git pull`, build del frente, migraciones pendientes, `systemctl restart` | 0 |

Total: **~6 $/mes** (0 $ + dominio con Oracle). Caddy y Cloudflare cachean según `Cache-Control` (ver `docs/api-contrato.md`).

## (d) Ingesta → `python -m ingesta`, con un temporizador systemd en el VPS

- **Un comando**: `python -m ingesta [--fuente ufcstats|bfo|odds_api|wikipedia] [--desde AAAA-MM-DD]`. Orden: UFCStats (eventos, carteleras anunciadas, peleas, estadísticas, biografías) → cuotas (BFO, The Odds API) → ELO → métricas → predicciones + Monte Carlo (solo peleas programadas nuevas o que cambiaron, y pares de activos) → buscador.
- **Idempotente**: UPSERT por clave natural (`ufcstats_id`, UNIQUE de `cuotas`). Correr dos veces no duplica nada. Cada fuente va en su propia transacción: si falla, se revierte y lo demás sigue (`ingestas.estado = 'parcial'`).
- **Incremental**: `actualizaciones.cursor` guarda el último evento o el último ETag leído. Solo se rescrapea desde ahí más los eventos programados.
- **Registro**: una fila de `actualizaciones` por fuente y ejecución. La vista `estado_fuentes` la sirve en `/api/v1/estado`.
- **Cambio de formato**: cada parser revisa columnas y selectores obligatorios y compara `firma_formato`. Si faltan o salen 0 filas donde antes había, marca `formato`, guarda el error y no toca los datos previos.
- **Programación**: timer diario a las 06:00 UTC. En semana de evento, cuotas cada 6 h, y cada 1 h el día de la pelea. Así The Odds API no pasa de ~300 de sus 500 créditos/mes. Va en el VPS porque es el único que escribe la base; GitHub Actions solo despliega.
- **Aviso**: la ingesta hace ping a Healthchecks.io (gratis): `/fail` si alguna fuente queda en `fallo` o `formato`, y aviso por correo si no llega ningún ping en 30 h.
- **Fuera**: Betano (decisión del usuario; además el CHECK de `cuotas.fuente` lo impide), UFC.com, Sherdog y Polymarket (sus términos prohíben el scraping). Las fotos no se usan.

## Preguntas abiertas
1. ¿Cara a cara de **cualquier** par? Se precalculan los pares de activos de la misma división (~25.000). Para los demás, la API devuelve `prediccion: null` con un motivo, sin calcular en vivo. ¿Sirve así?
2. ~~Wikipedia (reemplazos de corto aviso) es CC BY-SA y exige atribución. ¿Entra en la web pública?~~ Sí (usuario, 2026-12-18), con atribución visible junto al bloque de reemplazos.
3. BFO no da licencia expresa (`docs/fuentes-y-uso.md`). ¿Se publica igual o solo The Odds API?
4. ¿Hetzner (~4,5 €) u Oracle gratis?

## Traspaso
- Hecho: este archivo, `db/migraciones/0001_inicial.sql` (VERIFICAR del encargo) y `docs/api-contrato.md`.
- Pendiente: el paquete `ingesta/` (no existe), el aplicador de migraciones (lee `schema_migraciones`), migrar los recursos de `data/ufc.db` a este esquema, la API `/api/v1` en un archivo nuevo (no `webui/server.py`) y responder las preguntas abiertas.
