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
  cuotas_americanas: Par | null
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
  debutante?: boolean
  elo: { fecha: string; valor: number; division: string }[]
  ultimas_peleas: { fecha: string; rival: string; rival_id: string; resultado: string; metodo: string | null; asalto: number | null }[]
  estadisticas: Record<string, Stat>
}
export type Buscador = {
  peleadores: { id: string; nombre: string; division: string; record: Record3 | null; pais: string | null; debutante?: boolean }[]
  eventos: { id: string; nombre: string; fecha: string }[]
}

const pedir = <T,>(f: string): Promise<T> =>
  fetch(`${import.meta.env.BASE_URL}datos/${f}`).then((r) => {
    if (!r.ok) throw new Error(`No se pudo leer ${f}`)
    return r.json()
  })

// Espera simulada para mostrar los esqueletos (el encargo pide 1 a 2 s).
export const esperar = (ms = 700) => new Promise((r) => setTimeout(r, ms))

let base: Promise<{ evento: Evento; peleadores: Map<string, Peleador> }> | null = null
export function cargarBase() {
  base ??= Promise.all([pedir<Evento>('evento.json'), pedir<Peleador[]>('peleadores.json'), esperar(600)]).then(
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

// Diccionario cerrado: la fuente mezcla inglés y traducciones automáticas ("De peso pesado", "Peso de la mujer").
// Lo que no esté aquí se muestra tal cual, sin inventar.
const DIVISION: Record<string, string> = {
  Flyweight: 'Peso mosca', Bantamweight: 'Peso gallo', Featherweight: 'Peso pluma', Lightweight: 'Peso ligero',
  Welterweight: 'Peso wélter', Middleweight: 'Peso medio', 'Light Heavyweight': 'Peso semipesado', Heavyweight: 'Peso pesado',
  "Women's Strawweight": 'Peso paja femenino', "Women's Flyweight": 'Peso mosca femenino',
  "Women's Bantamweight": 'Peso gallo femenino', "Women's Featherweight": 'Peso pluma femenino', 'Catch Weight': 'Peso acordado',
  'De peso pesado': 'Peso pesado', 'Gallo de las mujeres': 'Peso gallo femenino', Ligero: 'Peso ligero',
  'Peso de la mujer': 'Peso paja femenino', 'Peso welter': 'Peso wélter',
  "Men's Pound-for-Pound": 'Libra por libra masculino', "Women's Pound-for-Pound": 'Libra por libra femenino',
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
// Cuota americana a decimal: +110 → 2,10; −110 → 1,91.
export const decimal = (am: number) => (am > 0 ? 1 + am / 100 : 1 + 100 / -am)
export const fmtDecimal = (d: number) => d.toLocaleString('es-CL', { minimumFractionDigits: 2, maximumFractionDigits: 2 })

export const ESTADISTICAS: { clave: string; nombre: string; unidad: '' | '%'; invertida?: boolean; corto?: string }[] = [
  { clave: 'golpes_significativos_por_minuto', nombre: 'Golpes sig. por minuto', unidad: '' },
  { clave: 'golpes_recibidos_por_minuto', nombre: 'Golpes recibidos por minuto', unidad: '', invertida: true },
  { clave: 'precision_golpeo_pct', nombre: 'Precisión de golpeo', unidad: '%' },
  { clave: 'defensa_golpeo_pct', nombre: 'Defensa de golpeo', unidad: '%' },
  { clave: 'derribos_por_minuto', nombre: 'Derribos por minuto', unidad: '' },
  { clave: 'precision_derribos_pct', nombre: 'Precisión de derribo', unidad: '%' },
  { clave: 'defensa_derribos_pct', nombre: 'Defensa de derribo', unidad: '%' },
  { clave: 'intentos_sumision_por_minuto', nombre: 'Intentos de sumisión por minuto', unidad: '' },
]

export const CORTO = ['Golpes/min', 'Recibe/min', 'Precisión', 'Defensa', 'Derribos/min', 'Prec. derribo', 'Def. derribo', 'Sumisión/min']

export const tieneEstadisticas = (f?: Peleador | null) =>
  !!f && ESTADISTICAS.some((s) => f.estadisticas?.[s.clave]?.peleador != null)

// Radar del octágono: cada eje es la tasa del peleador dividida por la de su división, con el promedio en 0,5.
// "Recibidos por minuto" va invertido (menos es mejor). null = sin dato, nunca cero inventado.
export function radar(f: Peleador | undefined, promedio = false): (number | null)[] | null {
  if (!f) return null
  const v = ESTADISTICAS.map(({ clave, invertida }) => {
    const st = f.estadisticas?.[clave]
    const x = promedio ? st?.promedio_division : st?.peleador
    const m = st?.promedio_division
    if (x == null || m == null || m === 0) return null
    const r = invertida ? (x === 0 ? 2 : m / x) : x / m
    return Math.max(0.04, Math.min(1, r / 2))
  })
  return v.every((x) => x == null) ? null : v
}

// ---------- Datos que genera otro agente (contrato-proto-final.md): si faltan, el bloque dice "sin datos" ----------

export type PeleaProxima = { a: string; b: string; id_a?: string | null; id_b?: string | null; division: string | null; es_titulo: boolean; seccion: string | null; rango_a: string | null; rango_b: string | null; pais_a: string | null; pais_b: string | null; estimacion?: Pelea | null; sin_estimacion?: string | null }
export type EventoProximo = { id: string; nombre: string; titular: string | null; fecha: string; lugar: string | null; inicio_estelar: string | null; hay_titulo: boolean; peleas: PeleaProxima[] }
export type Inicio = { noticias: { id: string; titulo: string; url: string; fecha: string | null; autor: string | null }[]; proximos: EventoProximo[]; recientes: EventoProximo[]; consultado: string | null }
export type PeleaPasada = { a: string; b: string; id_a: string; id_b: string; division: string; ganador: string | null; metodo: string | null; asalto: number | null; p_modelo_a: number | null; p_mercado_a: number | null; acierto_modelo: boolean | null; acierto_mercado: boolean | null }
export type Carteleras = { pasadas: { id: string; nombre: string; fecha: string; peleas: PeleaPasada[] }[] }
type Acierto = { n: number; acierto_modelo: number | null; acierto_mercado: number | null }
export type Barra = {
  corte: string
  rendimiento: { ultimo_evento: Acierto & { nombre: string; fecha: string }; acumulado: Acierto & { desde: string; hasta: string } } | null
  campeones: { division: string; nombre: string; interino?: boolean }[]
  rankings_fecha: string | null
  rankings: { division: string; peleadores: { puesto: number | string; nombre: string; interino?: boolean }[] }[]
  en_racha: { id: string; nombre: string; division: string; racha: number; elo_subida: number | null }[]
  reemplazos: { evento: string; peleador: string }[]
  movimiento_cuotas: { pelea: string; a: string; b: string; casa: string; apertura_a: number; ultima_a: number; cambio_pp: number }[]
  evidencia: { nivel: 'A' | 'B' | 'C' | 'D'; nombre: string; resumen: string; detalle: string }[]
  estado_datos: { fuente: string; actualizado: string }[]
  modelo: { accuracy: number; auc: number; brier: number; nota: string }
}
export type Extra = { inicio: Inicio | null; carteleras: Carteleras | null; barra: Barra | null }

const opcional = <T,>(f: string) => pedir<T>(f).catch(() => null)
let extra: Promise<Extra> | null = null
export const cargarExtra = () =>
  (extra ??= Promise.all([opcional<Inicio>('inicio.json'), opcional<Carteleras>('carteleras.json'), opcional<Barra>('barra.json')])
    .then(([inicio, carteleras, barra]) => ({ inicio, carteleras, barra })))

// Cruce por nombre exacto tras normalización compartida (el CLAUDE.md del repo prohíbe el cruce difuso).
const ESPECIALES: Record<string, string> = {
  ł: 'l', Ł: 'L', ø: 'o', Ø: 'O', đ: 'd', Đ: 'D', ð: 'd', Ð: 'D',
  þ: 'th', Þ: 'Th', ß: 'ss', æ: 'ae', Æ: 'Ae', œ: 'oe', Œ: 'Oe', ı: 'i',
  '’': "'", '‘': "'", '`': "'", '´': "'",
}
export const normal = (s: string) =>
  s
    .replace(/[łŁøØđĐðÐþÞßæÆœŒı’‘`´]/g, (c) => ESPECIALES[c] ?? c)
    .normalize('NFKD')
    .replace(/\p{Diacritic}/gu, '')
    .replace(/[-.]/g, '')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim()
export function idPorNombre(b: Buscador | null, nombre: string) {
  if (!b) return null
  const t = normal(nombre)
  if (!t) return null
  const hits = b.peleadores.filter((p) => normal(p.nombre) === t)
  return hits.length === 1 ? hits[0].id : null // homónimos: mejor sin enlace que con el peleador equivocado
}

export const DIVISIONES = ['Flyweight', 'Bantamweight', 'Featherweight', 'Lightweight', 'Welterweight', 'Middleweight', 'Light Heavyweight', 'Heavyweight', "Women's Strawweight", "Women's Flyweight", "Women's Bantamweight", "Women's Featherweight"]

// La división elegida vive en la URL (#/ruta?div=...) para poder compartirla.
// inicio.json y barra.json traen la división en español ("Peso gallo"); evento.json en inglés. Se comparan por su nombre en español.
const clave = (d: string) => normal(division(d)).replace(/^peso /, '')
export const mismaDivision = (a: string | null, b: string) => !!a && clave(a) === clave(b)
const esFemenina = (d: string) => /women|femenino/i.test(d) || /women|femenino/i.test(division(d))
export function mismaRama(divA: string | null | undefined, divB: string | null | undefined): boolean {
  if (!divA?.trim() || !divB?.trim()) return true
  return esFemenina(divA) === esFemenina(divB)
}
export const divisionURL = () => new URLSearchParams(location.hash.split('?')[1] ?? '').get('div')
export function ponerDivision(d: string | null) {
  const ruta = location.hash.split('?')[0] || '#/'
  location.hash = d ? `${ruta}?div=${encodeURIComponent(d)}` : ruta
}

// Seguidos y búsquedas recientes: localStorage permitido para funcionalidad (decisión del usuario, 2026-11-29).
export type Guardado = { id: string; nombre: string }
export const leerLista = (k: 'seguidos' | 'recientes'): Guardado[] => {
  try { return JSON.parse(localStorage.getItem(`arena.${k}`) ?? '[]') } catch { return [] }
}
export function guardarLista(k: 'seguidos' | 'recientes', l: Guardado[]) {
  localStorage.setItem(`arena.${k}`, JSON.stringify(l))
  dispatchEvent(new Event('arena-listas'))
}
export const anotarReciente = (g: Guardado) => guardarLista('recientes', [g, ...leerLista('recientes').filter((x) => x.id !== g.id)].slice(0, 6))


// Campeón o interino vigente según barra.json (rankings oficiales). Cruce por nombre exacto normalizado.
export type Cinturon = { interino: boolean; division: string } | null
export function cinturon(b: Barra | null | undefined, nombre: string | null | undefined): Cinturon {
  if (!b || !nombre) return null
  const t = normal(nombre)
  const c = b.campeones.find((x) => normal(x.nombre) === t)
  if (c) return { interino: !!c.interino, division: c.division }
  for (const r of b.rankings) {
    const f = r.peleadores.find((x) => x.interino && normal(x.nombre) === t)
    if (f) return { interino: true, division: r.division }
  }
  return null
}
