// Tipos de los JSON que exporta `python -m src.exportar_prototipo` (ver public/datos/LEEME.md).
export type Par = { a: number; b: number }
export type Metodos = { ko_tko: number; sumision: number; decision: number }
export type Pelea = {
  id_a: string
  id_b: string
  division: string
  es_titulo: boolean
  probabilidades: { modelo: Par; mercado_sin_margen: Par | null; mezcla: Par | null }
  probabilidades_metodo: { a: Metodos; b: Metodos } | null
  margen_incertidumbre: number | null
  cuotas_americanas_bfo: Par | null
  resultado: { ganador: string | null; metodo: string | null; asalto: number | null } | null
}
export type Evento = { nombre: string; fecha: string; lugar: string | null; peleas: Pelea[] }
export type Record3 = { ganadas: number; perdidas: number; empates: number }
export type Stat = { peleador: number | null; promedio_division: number | null }
export type Peleador = {
  id: string
  nombre: string
  division: string
  record: Record3 | null
  pais: string | null
  apodo: string | null
  edad: number | null
  estatura_cm: number | null
  alcance_cm: number | null
  guardia: string | null
  elo: { fecha: string; valor: number; division: string }[]
  ultimas_peleas: { fecha: string; rival: string; rival_id: string; resultado: string; metodo: string | null; asalto: number | null }[]
  estadisticas: Record<string, Stat>
}
export type Buscador = {
  peleadores: { id: string; nombre: string; division: string; record: Record3 | null; pais: string | null }[]
  eventos: { id: string; nombre: string; fecha: string }[]
}

const pedir = <T,>(f: string): Promise<T> =>
  fetch(`${import.meta.env.BASE_URL}datos/${f}`).then((r) => {
    if (!r.ok) throw new Error(`No se pudo leer ${f}`)
    return r.json()
  })

// Espera simulada para mostrar los esqueletos (el encargo pide 1 a 2 s).
export const esperar = (ms = 1200) => new Promise((r) => setTimeout(r, ms))

let base: Promise<{ evento: Evento; peleadores: Map<string, Peleador> }> | null = null
export function cargarBase() {
  base ??= Promise.all([pedir<Evento>('evento.json'), pedir<Peleador[]>('peleadores.json'), esperar(1400)]).then(
    ([evento, lista]) => ({ evento, peleadores: new Map(lista.map((p) => [p.id, p])) }),
  )
  return base
}

let indice: Promise<Buscador> | null = null
export const cargarBuscador = () => (indice ??= pedir<Buscador>('buscador.json'))

// ---------- Lectura de una pelea ----------

// La cifra principal es la mezcla modelo + mercado: es lo que mejor acierta (ver README del modelo).
export const probA = (p: Pelea) => (p.probabilidades.mezcla ?? p.probabilidades.modelo).a

export function metodoProbable(p: Pelea) {
  if (!p.probabilidades_metodo) return null
  let mejor = { lado: 'a' as 'a' | 'b', clave: 'decision' as keyof Metodos, prob: -1 }
  for (const lado of ['a', 'b'] as const)
    for (const clave of ['ko_tko', 'sumision', 'decision'] as const) {
      const prob = p.probabilidades_metodo[lado][clave]
      if (prob > mejor.prob) mejor = { lado, clave, prob }
    }
  return mejor
}

// Sin margen exportado, lo único honesto que mide la duda es cuánto discrepan modelo y mercado.
export const desacuerdo = (p: Pelea) =>
  p.probabilidades.mercado_sin_margen ? Math.abs(p.probabilidades.modelo.a - p.probabilidades.mercado_sin_margen.a) : null

// ---------- Textos ----------

export const METODO: Record<keyof Metodos, string> = { ko_tko: 'KO/TKO', sumision: 'Sumisión', decision: 'Decisión' }

const DIVISION: Record<string, string> = {
  Flyweight: 'Mosca', Bantamweight: 'Gallo', Featherweight: 'Pluma', Lightweight: 'Ligero',
  Welterweight: 'Wélter', Middleweight: 'Mediano', 'Light Heavyweight': 'Semipesado', Heavyweight: 'Pesado',
  "Women's Strawweight": 'Paja femenino', "Women's Flyweight": 'Mosca femenino',
  "Women's Bantamweight": 'Gallo femenino', "Women's Featherweight": 'Pluma femenino',
}
export const division = (d: string | null | undefined) => (d ? DIVISION[d] ?? d : 'sin dato')

const GUARDIA: Record<string, string> = { Orthodox: 'Ortodoxa', Southpaw: 'Zurda', Switch: 'Cambiante', 'Open Stance': 'Abierta' }
export const guardia = (g: string | null) => (g ? GUARDIA[g] ?? g : 'sin dato')

const METODO_HIST: Record<string, string> = { Decision: 'Decisión', Submission: 'Sumisión', 'KO/TKO': 'KO/TKO', DQ: 'Descalificación' }
export const metodoHist = (m: string | null) => (m ? METODO_HIST[m] ?? m : 'sin dato')

const regiones = new Intl.DisplayNames(['es'], { type: 'region' })
export const pais = (c: string | null) => {
  if (!c) return 'sin dato'
  try { return regiones.of(c) ?? c } catch { return c }
}

export const record = (r: Record3 | null) => (r ? `${r.ganadas}-${r.perdidas}-${r.empates}` : 'sin dato')

export const fechaLarga = (f: string) =>
  new Date(`${f}T12:00:00`).toLocaleDateString('es-CL', { day: 'numeric', month: 'long', year: 'numeric' })

export const pct = (x: number) => `${Math.round(x * 100)} %`

export const ESTADISTICAS: { clave: string; nombre: string; unidad: '' | '%' }[] = [
  { clave: 'golpes_significativos_por_minuto', nombre: 'Golpes sig. por minuto', unidad: '' },
  { clave: 'golpes_recibidos_por_minuto', nombre: 'Golpes recibidos por minuto', unidad: '' },
  { clave: 'precision_golpeo_pct', nombre: 'Precisión de golpeo', unidad: '%' },
  { clave: 'defensa_golpeo_pct', nombre: 'Defensa de golpeo', unidad: '%' },
  { clave: 'derribos_por_minuto', nombre: 'Derribos por minuto', unidad: '' },
  { clave: 'precision_derribos_pct', nombre: 'Precisión de derribo', unidad: '%' },
  { clave: 'defensa_derribos_pct', nombre: 'Defensa de derribo', unidad: '%' },
  { clave: 'intentos_sumision_por_minuto', nombre: 'Intentos de sumisión por minuto', unidad: '' },
]
