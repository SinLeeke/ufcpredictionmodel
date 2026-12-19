# Contrato de datos del proto-final (2026-11-29)

Lo escribe `python -m src.exportar_prototipo` en `prototipos/datos/`. Los tres JSON actuales
(`evento.json`, `peleadores.json`, `buscador.json`) **no cambian de forma**. Se agregan tres.
Todo sale de `data/ufc.db` (recursos y tablas), nunca de un Excel o CSV suelto.
Fechas en ISO (`YYYY-MM-DD` o ISO con Z). Probabilidades en 0–1. `null` cuando no hay dato, nunca 0 inventado.

## inicio.json
```
{
  "noticias": [{"id","titulo","url","fecha","autor"}],          // ufc_oficial.json → noticias.notas, SIN "imagen" (no usamos imágenes de UFC)
  "proximos": [{"id","nombre","titular","fecha","lugar","inicio_estelar","hay_titulo",
                "peleas":[{"a","b","division","es_titulo","seccion","rango_a","rango_b","pais_a","pais_b"}]}],
                                                                  // ufc_oficial.json → eventos.proximos; inicio_estelar = ISO desde el epoch
  "recientes": [ misma forma que proximos ],                      // eventos.recientes
  "consultado": "ISO"                                             // cuándo se bajó la fuente
}
```

## carteleras.json
```
{
  "pasadas": [{"id","nombre","fecha","peleas":[
      {"a","b","id_a","id_b","division","ganador","metodo","asalto",
       "p_modelo_a","p_mercado_a","acierto_modelo","acierto_mercado"}]}],
       // los mismos 30 eventos de buscador.json → eventos; peleas de ufcstats_fights.csv;
       // p_* del walk-forward de valor si existe la pareja (si no, null y acierto null)
  "proximas": "ver inicio.json → proximos (no se duplica)"
}
```

## barra.json
```
{
  "corte": "2026-03-28",
  "rendimiento": {"ultimo_evento": {"nombre","fecha","n","acierto_modelo","acierto_mercado"},
                  "acumulado": {"desde","hasta","n","acierto_modelo","acierto_mercado"}},
                  // walkforward_valor: acierto = p>0,5 coincide con el ganador; mercado = p_mercado
  "campeones": [{"division","nombre"}],                  // rankings_oficiales.json (puesto 0 o "C" de cada división; sin P4P)
  "rankings_fecha": "2026-10-03",
  "rankings": [{"division","peleadores":[{"puesto","nombre"}]}],   // rankings_oficiales.json completo (incluye P4P), para la página Rankings
  "en_racha": [{"id","nombre","division","racha","elo_subida"}],   // top 10 racha de victorias vigente al corte; elo_subida en las últimas 3 peleas
  "reemplazos": [{"evento","peleador"}],                // reemplazos_wiki.json, solo el evento de evento.json y los proximos si están
  "movimiento_cuotas": [{"pelea","a","b","casa","apertura_a","ultima_a","cambio_pp"}],  // tabla cuotas_historial (primera vs última captura por pelea y casa); top 8 por |cambio|
  "evidencia": [{"nivel":"A|B|C|D","nombre","resumen","detalle"}],  // copiado de TIERS en webui/parlay.py, importado, no reescrito
  "estado_datos": [{"fuente","actualizado"}],           // _resources.mtime_ns por recurso de data/raw y "consultado" de ufc_oficial
  "modelo": {"accuracy":0.669,"auc":0.726,"brier":0.211, "nota":"No le gana al mercado; la única ventaja probada es apostar decisiones en el mercado de método."}
}
```

Lo que la UI calcula sola a partir de `evento.json` (no va en barra.json): peleas más parejas
(|p_mezcla − 0,5| menor), desacuerdo modelo–mercado (|p_modelo − p_mercado| mayor), peleas por título
(`es_titulo`). Seguidos y búsquedas recientes viven en localStorage (permitido para funcionalidad).
