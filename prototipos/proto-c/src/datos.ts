// Tipos y lectura de los JSON exportados por src/exportar_prototipo.py (ver public/datos/LEEME.md).
type Par = { a: number; b: number }
export type Metodo = { ko_tko: number; sumision: number; decision: number }
export type Pelea = {
  id_a: string
  id_b: string
  division: string
  es_titulo: boolean
  probabilidades: { modelo: Par; mercado_sin_margen: Par; mezcla: Par }
  probabilidades_metodo: { a: Metodo; b: Metodo }
  margen_incertidumbre: number | null
  cuotas_americanas_bfo: Par | null
  resultado: { ganador: string | null; metodo: string | null; asalto: number | null }
}
export type Evento = { nombre: string; fecha: string; lugar: string | null; peleas: Pelea[] }
export type Record = { ganadas: number; perdidas: number; empates: number }
type Stat = { peleador: number | null; promedio_division: number | null }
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
  ultimas_peleas: { fecha: string; rival: string; rival_id: string; resultado: string; metodo: string; asalto: number | null }[]
  estadisticas: { [k: string]: Stat } | null
}
export type EntradaBusca = { id: string; nombre: string; division: string; record: Record; pais: string | null }
export type Buscador = { peleadores: EntradaBusca[]; eventos: { id: string; nombre: string; fecha: string }[] }
export type Datos = { evento: Evento; peleadores: Map<string, Peleador>; buscador: Buscador }

const leer = (f: string) =>
  fetch(`${import.meta.env.BASE_URL}datos/${f}`).then((r) => {
    if (!r.ok) throw new Error(`${f}: ${r.status}`)
    return r.json()
  })

export async function cargarDatos(): Promise<Datos> {
  const [evento, lista, buscador] = await Promise.all([leer('evento.json'), leer('peleadores.json'), leer('buscador.json')])
  return { evento, peleadores: new Map((lista as Peleador[]).map((p) => [p.id, p])), buscador }
}

// ——— formato en español de Chile ———
const DIV: { [k: string]: string } = {
  Strawweight: 'Paja', Flyweight: 'Mosca', Bantamweight: 'Gallo', Featherweight: 'Pluma', Lightweight: 'Ligero',
  Welterweight: 'Wélter', Middleweight: 'Mediano', 'Light Heavyweight': 'Semipesado', Heavyweight: 'Pesado', 'Catch Weight': 'Pactado',
}
export const division = (d: string | null | undefined) => {
  if (!d) return 'sin dato'
  const fem = d.startsWith("Women's ")
  const base = DIV[d.replace("Women's ", '')] ?? d
  return `Peso ${base.toLowerCase()}${fem ? ' femenino' : ''}`
}
export const pct = (x: number | null | undefined, dec = 1) =>
  x == null ? 'sin dato' : (x * 100).toLocaleString('es-CL', { minimumFractionDigits: dec, maximumFractionDigits: dec }) + ' %'
export const num = (x: number | null | undefined, dec = 1) =>
  x == null ? 'sin dato' : x.toLocaleString('es-CL', { minimumFractionDigits: dec, maximumFractionDigits: dec })
export const fecha = (iso: string) =>
  new Date(iso + 'T12:00:00').toLocaleDateString('es-CL', { day: 'numeric', month: 'short', year: 'numeric' }).replace('.', '')
export const record = (r: Record | null | undefined) => (r ? `${r.ganadas}-${r.perdidas}-${r.empates}` : 'sin dato')
export const apellido = (nombre: string) => {
  const partes = nombre.split(' ')
  return partes.length > 1 ? partes.slice(1).join(' ') : nombre
}
const METODO: { [k: string]: string } = { ko_tko: 'KO/TKO', sumision: 'sumisión', decision: 'decisión' }
const METODO_RES: { [k: string]: string } = { 'KO/TKO': 'KO/TKO', Submission: 'sumisión', Decision: 'decisión', 'Decision - Split': 'decisión dividida', 'Decision - Unanimous': 'decisión unánime', DQ: 'descalificación', Other: 'otro' }
export const metodoTexto = (m: string | null | undefined) => (m ? METODO_RES[m] ?? m.toLowerCase() : 'sin dato')
export const GUARDIA: { [k: string]: string } = { Orthodox: 'Ortodoxa', Southpaw: 'Zurda', Switch: 'Cambiante' }

// El ELO se calcula por división: mezclar divisiones dibuja saltos que no son cambios de nivel.
export const eloEn = (p: Peleador | undefined, div: string) => (p?.elo ?? []).filter((e) => e.division === div)

/** Método más probable entre las seis clases (lado + vía). */
export function metodoProbable(p: Pelea) {
  let mejor = { lado: 'a' as 'a' | 'b', via: 'decision', p: -1 }
  for (const lado of ['a', 'b'] as const)
    for (const [via, v] of Object.entries(p.probabilidades_metodo[lado])) if (v > mejor.p) mejor = { lado, via, p: v }
  return { ...mejor, texto: METODO[mejor.via] }
}

export const ESTADISTICAS: { clave: string; nombre: string; unidad: 'min' | 'pct'; menosEsMejor?: boolean }[] = [
  { clave: 'golpes_significativos_por_minuto', nombre: 'Golpes significativos', unidad: 'min' },
  { clave: 'golpes_recibidos_por_minuto', nombre: 'Golpes recibidos', unidad: 'min', menosEsMejor: true },
  { clave: 'precision_golpeo_pct', nombre: 'Precisión de golpeo', unidad: 'pct' },
  { clave: 'defensa_golpeo_pct', nombre: 'Defensa de golpeo', unidad: 'pct' },
  { clave: 'derribos_por_minuto', nombre: 'Derribos', unidad: 'min' },
  { clave: 'precision_derribos_pct', nombre: 'Precisión de derribo', unidad: 'pct' },
  { clave: 'defensa_derribos_pct', nombre: 'Defensa de derribo', unidad: 'pct' },
  { clave: 'intentos_sumision_por_minuto', nombre: 'Intentos de sumisión', unidad: 'min' },
]

/** Normaliza para buscar sin tildes ni mayúsculas. */
export const plano = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()
