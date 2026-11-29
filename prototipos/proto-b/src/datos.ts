// Tipos calcados de prototipos/datos/*.json (ver LEEME.md del exportador). Sin adaptador: la forma ya es buena.
export type Par = { a: number; b: number }
export type Metodo = { ko_tko: number; sumision: number; decision: number }
export type Pelea = {
  id_a: string
  id_b: string
  division: string
  es_titulo: boolean
  probabilidades: { modelo: Par; mercado_sin_margen: Par | null; mezcla: Par | null }
  probabilidades_metodo: { a: Metodo; b: Metodo } | null
  margen_incertidumbre: number | null
  cuotas_americanas_bfo: Par | null
  resultado: { ganador: string | null; metodo: string | null; asalto: number | null } | null
}
export type Evento = { nombre: string; fecha: string; lugar: string | null; peleas: Pelea[] }
export type Record = { ganadas: number; perdidas: number; empates: number }
export type Stat = { peleador: number | null; promedio_division: number | null }
export type Peleador = {
  id: string
  nombre: string
  division: string
  record: Record
  pais: string | null
  apodo: string | null
  edad: number | null
  estatura_cm: number | null
  alcance_cm: number | null
  guardia: string | null
  elo: { fecha: string; valor: number; division: string }[]
  ultimas_peleas: { fecha: string; rival: string; rival_id: string; resultado: string; metodo: string; asalto: number }[]
  estadisticas: { [k: string]: Stat }
}
export type Buscador = {
  peleadores: { id: string; nombre: string; division: string; record: Record; pais: string | null }[]
  eventos: { id: string; nombre: string; fecha: string }[]
}

// La espera simulada (1–2 s) es parte del encargo: muestra los esqueletos.
const esperar = (ms: number) => new Promise((r) => setTimeout(r, ms))
const cache = new Map<string, Promise<unknown>>()
function cargar<T>(nombre: string, demora: number): Promise<T> {
  if (!cache.has(nombre)) {
    cache.set(nombre, Promise.all([fetch(`/datos/${nombre}.json`).then((r) => {
      if (!r.ok) throw new Error(`No se pudo leer ${nombre}.json`)
      return r.json()
    }), esperar(demora)]).then(([d]) => d))
  }
  return cache.get(nombre) as Promise<T>
}
export const cargarEvento = () => cargar<Evento>('evento', 1500)
export const cargarPeleadores = () =>
  cargar<Peleador[]>('peleadores', 1200).then((l) => new Map(l.map((p) => [p.id, p])))
export const cargarBuscador = () => cargar<Buscador>('buscador', 500)

// ——— Formato en español de Chile ———
const DIVISIONES: { [k: string]: string } = {
  Flyweight: 'Peso mosca', Bantamweight: 'Peso gallo', Featherweight: 'Peso pluma', Lightweight: 'Peso ligero',
  Welterweight: 'Peso wélter', Middleweight: 'Peso medio', 'Light Heavyweight': 'Peso semipesado',
  Heavyweight: 'Peso pesado', "Women's Strawweight": 'Peso paja femenino', "Women's Flyweight": 'Peso mosca femenino',
  "Women's Bantamweight": 'Peso gallo femenino', "Women's Featherweight": 'Peso pluma femenino', 'Catch Weight': 'Peso pactado',
}
export const division = (d: string | null) => (d ? DIVISIONES[d] ?? d : 'Sin dato')
const METODOS: { [k: string]: string } = { Decision: 'Decisión', Submission: 'Sumisión', 'KO/TKO': 'KO/TKO', Other: 'Otro', DQ: 'Descalificación' }
export const metodo = (m: string | null) => (m ? METODOS[m] ?? m : 'sin dato')
const GUARDIAS: { [k: string]: string } = { Orthodox: 'Diestra', Southpaw: 'Zurda', Switch: 'Cambiante', 'Open Stance': 'Abierta' }
export const guardia = (g: string | null) => (g ? GUARDIAS[g] ?? g : 'sin dato')
const regiones = new Intl.DisplayNames(['es'], { type: 'region' })
export const pais = (c: string | null) => {
  if (!c) return 'sin dato'
  try { return regiones.of(c) ?? c } catch { return c }
}
export const fecha = (f: string, opciones: Intl.DateTimeFormatOptions = { day: 'numeric', month: 'long', year: 'numeric' }) =>
  new Date(f + 'T12:00:00').toLocaleDateString('es-CL', opciones)
export const pct = (x: number) => Math.round(x * 100)
export const record = (r: Record) => `${r.ganadas}-${r.perdidas}-${r.empates}`
export const apellido = (n: string) => {
  const partes = n.replace(/ Jr\.?$/, '').split(' ')
  return partes.length > 1 ? partes.slice(1).join(' ') : n
}
export const iniciales = (n: string) => n.split(' ').filter(Boolean).slice(0, 2).map((p) => p[0]).join('')
export const normalizar = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()

// La probabilidad que se muestra primero es la mezcla modelo+mercado (la que mejor acierta); si falta, la del modelo.
export const principal = (p: Pelea): Par => p.probabilidades.mezcla ?? p.probabilidades.modelo

// Método más probable entre las seis clases (lado × método), que suman 1.
export function metodoProbable(p: Pelea) {
  if (!p.probabilidades_metodo) return null
  let mejor = { lado: 'a' as 'a' | 'b', clave: 'decision' as keyof Metodo, prob: -1 }
  for (const lado of ['a', 'b'] as const)
    for (const clave of ['ko_tko', 'sumision', 'decision'] as const) {
      const v = p.probabilidades_metodo[lado][clave]
      if (v > mejor.prob) mejor = { lado, clave, prob: v }
    }
  return mejor
}
export const NOMBRE_METODO: { [k in keyof Metodo]: string } = { ko_tko: 'KO/TKO', sumision: 'Sumisión', decision: 'Decisión' }

// Desacuerdo modelo–mercado en puntos: dato real que sí existe, a diferencia del margen de incertidumbre (null).
export const desacuerdo = (p: Pelea) =>
  p.probabilidades.mercado_sin_margen ? Math.abs(p.probabilidades.modelo.a - p.probabilidades.mercado_sin_margen.a) : null

export const ESTADISTICAS: { clave: string; nombre: string; unidad: string; decimales: number; menosEsMejor?: boolean }[] = [
  { clave: 'golpes_significativos_por_minuto', nombre: 'Golpes significativos por minuto', unidad: '', decimales: 2 },
  { clave: 'golpes_recibidos_por_minuto', nombre: 'Golpes recibidos por minuto', unidad: '', decimales: 2, menosEsMejor: true },
  { clave: 'precision_golpeo_pct', nombre: 'Precisión de golpeo', unidad: '%', decimales: 0 },
  { clave: 'defensa_golpeo_pct', nombre: 'Defensa de golpeo', unidad: '%', decimales: 0 },
  { clave: 'derribos_por_minuto', nombre: 'Derribos por minuto', unidad: '', decimales: 2 },
  { clave: 'precision_derribos_pct', nombre: 'Precisión de derribos', unidad: '%', decimales: 0 },
  { clave: 'defensa_derribos_pct', nombre: 'Defensa de derribos', unidad: '%', decimales: 0 },
  { clave: 'intentos_sumision_por_minuto', nombre: 'Intentos de sumisión por minuto', unidad: '', decimales: 2 },
]

export const nombreDe = (m: Map<string, Peleador> | null, id: string) =>
  m?.get(id)?.nombre ?? id.split('-').map((s) => s[0]?.toUpperCase() + s.slice(1)).join(' ')
// Mismo nombre de transición en la fila, el cara a cara y el perfil: así el nombre "viaja" entre vistas.
export const vt = (id: string) => 'n-' + id.replace(/[^a-z0-9-]/gi, '')
export const etiquetaPelea = (rango: number, total: number) =>
  rango === 0 ? 'Estelar' : rango === 1 ? 'Coestelar' : `Pelea ${total - rango} de ${total}`

// Ficha individual: la primera vez que se pide cada peleador se simula la latencia de una API (esqueletos).
const fichasVistas = new Set<string>()
export async function cargarFichas(ids: string[]) {
  const m = await cargarPeleadores()
  const nuevas = ids.some((id) => !fichasVistas.has(id))
  ids.forEach((id) => fichasVistas.add(id))
  if (nuevas) await esperar(1100)
  return ids.map((id) => m.get(id) ?? null)
}
export const eloPrevio = (f: Peleador) => (f.elo.length ? f.elo[f.elo.length - 1].valor : null)
export const puntos = (x: number) => (pct(x) === 1 ? '1 punto' : `${pct(x)} puntos`)
