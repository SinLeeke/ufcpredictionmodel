# Contrato de la API pública (v1, solo lectura)

Base: `https://<dominio>/api/v1`. Solo `GET` (y `HEAD`); cualquier otro método → `405`. La API abre
la base en modo `ro`: nada de lo que pida un visitante dispara scraping, modelos ni escrituras.
JSON en UTF-8, fechas ISO 8601 en UTC, probabilidades entre 0 y 1, cuotas en formato decimal.
Los ejemplos son **datos simulados** con la forma real.

## Reglas comunes

**Probabilidades.** Toda respuesta que las trae incluye el bloque `modelo`:
```json
"modelo": { "version": "2026.11.29-xgb-a1b2c3", "calculado": "2026-11-29T06:12:00Z",
            "aviso": "Estimaciones estadísticas de un modelo, no garantías. No es asesoría de apuestas." }
```

**Paginación.** `limite` (1–50, por defecto 20) y `cursor` (opaco; se pasa el `siguiente` recibido).
Respuesta: `"pagina": {"limite": 20, "siguiente": "eyJmIjoiMjAyNi0xMC0wNCJ9" | null}`.

**Errores.** Siempre `{"error": {"codigo": "...", "mensaje": "...", "detalle": {...}?}}`.

| HTTP | `codigo` | Cuándo |
|---|---|---|
| 400 | `parametro_invalido` | Falta un parámetro, sobra longitud (`q` > 100) o el valor no es válido (`detalle.parametro`) |
| 404 | `no_encontrado` | El slug no existe |
| 405 | `metodo_no_permitido` | No es GET/HEAD |
| 429 | `demasiadas_peticiones` | Superó el límite (ver abajo); con `Retry-After` |
| 503 | `no_disponible` | Base en migración o respaldo; con `Retry-After` |

**Caché.** `ETag` débil = hash de (`actualizado` de la entidad, versión del modelo activa, última
captura de cuotas incluida). Si llega `If-None-Match` y coincide → `304` sin cuerpo.

| Ruta | `Cache-Control` |
|---|---|
| `/buscar` | `public, max-age=60` |
| `/carteleras?estado=proximas`, `/carteleras/{slug}` programada | `public, max-age=300, stale-while-revalidate=600` |
| `/carteleras?estado=pasadas`, `/carteleras/{slug}` terminada | `public, max-age=86400, stale-while-revalidate=604800` |
| `/peleadores/{slug}`, `/cara-a-cara` | `public, max-age=3600, stale-while-revalidate=86400` |
| `/estado` | `public, max-age=30` |

**Límite por IP.** 120 peticiones/min en general y 30/min en `/buscar` (ventana deslizante, en
memoria del proceso). La IP sale de `CF-Connecting-IP` solo si la petición viene de un rango de
Cloudflare; si no, del socket. Cabeceras `RateLimit-Limit`, `RateLimit-Remaining`, `RateLimit-Reset`.

**Cuotas.** Solo BFO y The Odds API. Se muestra la última captura de cada casa junto a su pelea,
nunca series completas ni descargas masivas: los términos de The Odds API prohíben redistribuirla
como producto de datos. `valor_esperado = p_modelo × cuota_decimal − 1`, calculado por la API con lo
guardado; `null` si no hay cuota o predicción.

---

## GET /buscar

| Parámetro | Tipo | Notas |
|---|---|---|
| `q` | texto, 2–100 | Obligatorio. Tolera tildes y errores (FTS5 + trigram) |
| `tipo` | `peleador` \| `evento` \| `todos` | Por defecto `todos` |
| `division` | código de `divisiones` | Solo filtra peleadores |
| `estado` | `activo` \| `inactivo` \| `retirado` | Solo filtra peleadores |
| `limite`, `cursor` | | Paginación |

```json
{
  "q": "jose aldo",
  "resultados": [
    { "tipo": "peleador", "slug": "jose-aldo", "nombre": "José Aldo", "apodo": "Junior",
      "division": { "codigo": "gallo", "nombre": "Peso gallo" }, "estado": "retirado",
      "record": { "victorias": 31, "derrotas": 9, "empates": 0, "sin_resultado": 0 },
      "nacimiento": "1986-09-09", "pais_codigo": "BR", "coincidencia": "exacta" },
    { "tipo": "evento", "slug": "ufc-301-2024-05-04", "nombre": "UFC 301: Pantoja vs. Erceg",
      "fecha": "2024-05-04", "estado": "terminado", "lugar": "Río de Janeiro, Brasil",
      "coincidencia": "aproximada" }
  ],
  "pagina": { "limite": 20, "siguiente": null }
}
```

## GET /carteleras

| Parámetro | Tipo | Notas |
|---|---|---|
| `estado` | `proximas` \| `pasadas` | Obligatorio. Próximas: por fecha ascendente; pasadas: descendente |
| `limite`, `cursor` | | Paginación |

```json
{
  "carteleras": [
    { "slug": "ufc-fight-night-2026-12-05", "nombre": "UFC Fight Night: Ankalaev vs. Guskov",
      "fecha": "2026-12-05", "lugar": "Las Vegas, EE. UU.", "pais_codigo": "US", "estado": "programado",
      "n_peleas": 12,
      "estelar": { "a": { "slug": "magomed-ankalaev", "nombre": "Magomed Ankalaev" },
                   "b": { "slug": "bogdan-guskov", "nombre": "Bogdan Guskov" },
                   "division": "semipesado", "es_titulo": false, "p_a": 0.78 },
      "actualizado": "2026-11-29T06:10:00Z" }
  ],
  "modelo": { "version": "2026.11.29-xgb-a1b2c3", "calculado": "2026-11-29T06:12:00Z",
              "aviso": "Estimaciones estadísticas de un modelo, no garantías. No es asesoría de apuestas." },
  "pagina": { "limite": 20, "siguiente": "eyJmIjoiMjAyNi0xMi0wNSIsImkiOjgxMn0" }
}
```

## GET /carteleras/{slug}

Sin parámetros. `404` si no existe. En una cartelera terminada, `resultado` viene lleno y la
predicción es la que estaba vigente antes de la pelea.

```json
{
  "evento": { "slug": "ufc-fight-night-2026-12-05", "nombre": "UFC Fight Night: Ankalaev vs. Guskov",
              "fecha": "2026-12-05", "lugar": "Las Vegas, EE. UU.", "pais_codigo": "US",
              "estado": "programado", "actualizado": "2026-11-29T06:10:00Z" },
  "peleas": [
    {
      "orden": 1, "segmento": "estelar", "division": { "codigo": "semipesado", "nombre": "Peso semipesado" },
      "es_titulo": false, "asaltos": 5, "corto_aviso": false, "estado": "programada", "resultado": null,
      "a": { "slug": "magomed-ankalaev", "nombre": "Magomed Ankalaev", "pais_codigo": "RU",
             "record": { "victorias": 21, "derrotas": 2, "empates": 1, "sin_resultado": 1 }, "elo": 1712.4 },
      "b": { "slug": "bogdan-guskov", "nombre": "Bogdan Guskov", "pais_codigo": "UZ",
             "record": { "victorias": 17, "derrotas": 3, "empates": 0, "sin_resultado": 0 }, "elo": 1588.0 },
      "prediccion": {
        "p_a": 0.78, "p_b": 0.22,
        "intervalo_a": { "bajo": 0.64, "alto": 0.89, "nivel": 0.95, "simulaciones": 10000 },
        "incertidumbre": "media",
        "metodo": { "a_ko": 0.31, "a_sub": 0.06, "a_dec": 0.41, "b_ko": 0.14, "b_sub": 0.02, "b_dec": 0.06 },
        "metodo_probable": { "seleccion": "a_dec", "p": 0.41 },
        "p_termina": 0.53
      },
      "cuotas": [
        { "fuente": "odds_api", "casa": "draftkings", "capturado": "2026-11-29T05:40:00Z",
          "ganador": { "a": { "cuota": 1.30, "valor_esperado": 0.014 },
                       "b": { "cuota": 3.60, "valor_esperado": -0.208 } },
          "metodo": null },
        { "fuente": "bfo", "casa": "fanduel", "capturado": "2026-11-28T22:15:00Z",
          "ganador": { "a": { "cuota": 1.33, "valor_esperado": 0.037 },
                       "b": { "cuota": 3.40, "valor_esperado": -0.252 } },
          "metodo": { "a_ko": { "cuota": 3.10, "valor_esperado": -0.039 }, "a_sub": null,
                      "a_dec": { "cuota": 2.50, "valor_esperado": 0.025 },
                      "b_ko": { "cuota": 7.00, "valor_esperado": -0.020 }, "b_sub": null, "b_dec": null } }
      ]
    }
  ],
  "modelo": { "version": "2026.11.29-xgb-a1b2c3", "calculado": "2026-11-29T06:12:00Z",
              "aviso": "Estimaciones estadísticas de un modelo, no garantías. No es asesoría de apuestas." }
}
```
`incertidumbre`: `baja` si el ancho del intervalo es < 0,15, `media` si va de 0,15 a 0,30 y `alta` si es > 0,30.
`cuotas: []` cuando no hay precio: la pelea igual aparece, con su predicción.

## GET /peleadores/{slug}

| Parámetro | Tipo | Notas |
|---|---|---|
| `peleas` | 1–25 | Cuántas peleas recientes devolver (por defecto 10) |

```json
{
  "peleador": {
    "slug": "magomed-ankalaev", "nombre": "Magomed Ankalaev", "apodo": null, "nacimiento": "1992-06-02",
    "altura_cm": 191, "alcance_cm": 191, "guardia": "zurda", "pais_codigo": "RU",
    "division": { "codigo": "semipesado", "nombre": "Peso semipesado" }, "estado": "activo",
    "estilo": "golpeador",
    "record": { "victorias": 21, "derrotas": 2, "empates": 1, "sin_resultado": 1 },
    "record_ufc": { "victorias": 13, "derrotas": 1, "empates": 1, "sin_resultado": 1 },
    "actualizado": "2026-11-29T06:10:00Z"
  },
  "calificacion": {
    "actual": 1712.4,
    "serie": [ { "fecha": "2018-03-17", "elo": 1484.0 }, { "fecha": "2025-03-08", "elo": 1698.1 },
               { "fecha": "2026-06-27", "elo": 1712.4 } ]
  },
  "ultimas_peleas": [
    { "fecha": "2026-06-27", "evento": { "slug": "ufc-317-2026-06-27", "nombre": "UFC 317" },
      "rival": { "slug": "alex-pereira", "nombre": "Alex Pereira" }, "resultado": "victoria",
      "metodo": "dec", "metodo_detalle": "Decisión unánime", "asalto": 5, "tiempo": "5:00",
      "es_titulo": true, "elo_antes": 1698.1, "elo_despues": 1712.4 }
  ],
  "estadisticas": {
    "muestra": { "peleas": 14, "minutos": 201.5 },
    "metricas": [
      { "metrica": "slpm", "nombre": "Golpes significativos conectados por minuto", "valor": 3.92,
        "promedio_division": 3.61, "desviacion_division": 1.10, "percentil_division": 0.62 },
      { "metrica": "str_def", "nombre": "Defensa de golpes", "valor": 0.58,
        "promedio_division": 0.53, "desviacion_division": 0.07, "percentil_division": 0.71 },
      { "metrica": "td_avg", "nombre": "Derribos por 15 min", "valor": 1.20,
        "promedio_division": 1.05, "desviacion_division": 0.90, "percentil_division": 0.58 }
    ],
    "division_calculada": "2026-11-29T06:11:00Z"
  },
  "proxima_pelea": {
    "evento": { "slug": "ufc-fight-night-2026-12-05", "nombre": "UFC Fight Night: Ankalaev vs. Guskov", "fecha": "2026-12-05" },
    "rival": { "slug": "bogdan-guskov", "nombre": "Bogdan Guskov" },
    "p_victoria": 0.78
  },
  "modelo": { "version": "2026.11.29-xgb-a1b2c3", "calculado": "2026-11-29T06:12:00Z",
              "aviso": "Estimaciones estadísticas de un modelo, no garantías. No es asesoría de apuestas." }
}
```
Las tasas usan solo las peleas con estadísticas y duración conocidas (`muestra`), así que pueden no
coincidir con las oficiales. `proxima_pelea: null` si no tiene una anunciada.

## GET /cara-a-cara

| Parámetro | Tipo | Notas |
|---|---|---|
| `a`, `b` | slug | Obligatorios y distintos (`400` si son iguales; `404` si alguno no existe) |

La predicción solo sale si está precalculada (pelea anunciada o par de activos de la misma división).
Si no, `prediccion: null` con `motivo`. Nunca se calcula al momento.

```json
{
  "a": { "slug": "magomed-ankalaev", "nombre": "Magomed Ankalaev", "division": "semipesado", "estado": "activo",
         "record": { "victorias": 21, "derrotas": 2, "empates": 1, "sin_resultado": 1 }, "elo": 1712.4,
         "altura_cm": 191, "alcance_cm": 191, "edad": 34, "guardia": "zurda" },
  "b": { "slug": "jiri-prochazka", "nombre": "Jiří Procházka", "division": "semipesado", "estado": "activo",
         "record": { "victorias": 31, "derrotas": 5, "empates": 1, "sin_resultado": 0 }, "elo": 1655.9,
         "altura_cm": 193, "alcance_cm": 203, "edad": 34, "guardia": "ortodoxa" },
  "comparacion": [
    { "metrica": "slpm", "a": 3.92, "b": 5.91, "promedio_division": 3.61 },
    { "metrica": "str_def", "a": 0.58, "b": 0.44, "promedio_division": 0.53 },
    { "metrica": "td_avg", "a": 1.20, "b": 0.40, "promedio_division": 1.05 }
  ],
  "enfrentamientos": [],
  "rivales_comunes": [
    { "rival": { "slug": "alex-pereira", "nombre": "Alex Pereira" },
      "a": [ { "fecha": "2026-06-27", "resultado": "victoria", "metodo": "dec" } ],
      "b": [ { "fecha": "2024-06-29", "resultado": "derrota", "metodo": "ko" } ] }
  ],
  "prediccion": {
    "p_a": 0.61, "p_b": 0.39,
    "intervalo_a": { "bajo": 0.46, "alto": 0.75, "nivel": 0.95, "simulaciones": 10000 },
    "incertidumbre": "media",
    "metodo": { "a_ko": 0.22, "a_sub": 0.05, "a_dec": 0.34, "b_ko": 0.25, "b_sub": 0.06, "b_dec": 0.08 },
    "metodo_probable": { "seleccion": "a_dec", "p": 0.34 },
    "supuestos": { "asaltos": 3, "division": "semipesado" }
  },
  "motivo": null,
  "modelo": { "version": "2026.11.29-xgb-a1b2c3", "calculado": "2026-11-29T06:12:00Z",
              "aviso": "Estimaciones estadísticas de un modelo, no garantías. No es asesoría de apuestas." }
}
```
Sin predicción: `"prediccion": null, "motivo": "par_no_precalculado"` (o `"peleador_inactivo"`), y el bloque `modelo` no se incluye.

## GET /estado

Sin parámetros. Sale de la vista `estado_fuentes`.

```json
{
  "fuentes": [
    { "fuente": "ufcstats", "nombre": "UFCStats", "ultima_ok": "2026-11-29T06:05:00Z",
      "ultimo_intento": "2026-11-29T06:00:00Z", "ultimo_estado": "ok", "error": null, "atrasada": false },
    { "fuente": "bfo", "nombre": "BestFightOdds", "ultima_ok": "2026-11-28T06:07:00Z",
      "ultimo_intento": "2026-11-29T06:06:00Z", "ultimo_estado": "formato",
      "error": "Falta la tabla de cuotas en la portada", "atrasada": true },
    { "fuente": "odds_api", "nombre": "The Odds API", "ultima_ok": "2026-11-29T06:08:00Z",
      "ultimo_intento": "2026-11-29T06:08:00Z", "ultimo_estado": "ok", "error": null, "atrasada": false },
    { "fuente": "modelo", "nombre": "Modelo y Monte Carlo", "ultima_ok": "2026-11-29T06:12:00Z",
      "ultimo_intento": "2026-11-29T06:09:00Z", "ultimo_estado": "ok", "error": null, "atrasada": false }
  ],
  "ultima_ingesta": { "inicio": "2026-11-29T06:00:00Z", "fin": "2026-11-29T06:12:30Z", "estado": "parcial" },
  "modelo_activo": { "version": "2026.11.29-xgb-a1b2c3", "corte_datos": "2026-11-22" },
  "consultado": "2026-11-29T09:31:00Z"
}
```
`atrasada`: `true` si `ultima_ok` tiene más de 30 h (o más de 2 h en las cuotas el día del evento).
`error` es un texto corto para mostrar; nunca un traceback.
