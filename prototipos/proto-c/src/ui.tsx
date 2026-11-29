import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import gsap from 'gsap'
import { movimientoReducido } from './campo/estado'

/** true la primera vez que el elemento entra en pantalla. */
export function useVisible<T extends Element>(margen = '0px 0px -10% 0px') {
  const ref = useRef<T>(null)
  const [visto, setVisto] = useState(false)
  useEffect(() => {
    const el = ref.current
    if (!el || visto) return
    const io = new IntersectionObserver(([e]) => e.isIntersecting && setVisto(true), { rootMargin: margen })
    io.observe(el)
    return () => io.disconnect()
  }, [visto, margen])
  return [ref, visto] as const
}

// La espera simulada (1,2 a 1,8 s) solo ocurre la primera vez que se abre cada vista.
const yaCargado = new Set<string>()
export function useEspera(clave: string) {
  const [listo, setListo] = useState(() => yaCargado.has(clave))
  useEffect(() => {
    if (yaCargado.has(clave)) return setListo(true)
    setListo(false)
    const t = setTimeout(() => {
      yaCargado.add(clave)
      setListo(true)
    }, 1200 + Math.random() * 600)
    return () => clearTimeout(t)
  }, [clave])
  return listo
}

/** Número que cuenta hasta su valor al aparecer. Escribe en el DOM directo: no re-renderiza. */
export function Cuenta({ valor, formato, dur = 1.1, className }: { valor: number | null; formato: (x: number) => string; dur?: number; className?: string }) {
  const [ref, visto] = useVisible<HTMLSpanElement>()
  const actual = useRef<number | null>(null)
  useLayoutEffect(() => {
    const el = ref.current
    if (!el || valor == null) return
    if (!visto) {
      if (actual.current == null) el.textContent = formato(0)
      return
    }
    if (movimientoReducido()) {
      el.textContent = formato(valor)
      actual.current = valor
      return
    }
    const o = { v: actual.current ?? 0 }
    const tw = gsap.to(o, { v: valor, duration: dur, ease: 'power3.out', onUpdate: () => (el.textContent = formato(o.v)) })
    actual.current = valor
    return () => void tw.kill()
  }, [visto, valor, formato, dur, ref])
  return (
    <span ref={ref} className={`num ${className ?? ''}`}>
      {valor == null ? 'sin dato' : formato(valor)}
    </span>
  )
}

/** Barra roja/azul que se llena desde los extremos. */
export function BarraProb({ p, alto = 10, etiqueta }: { p: number; alto?: number; etiqueta: string }) {
  const [ref, visto] = useVisible<HTMLDivElement>()
  const a = useRef<HTMLElement>(null)
  const b = useRef<HTMLElement>(null)
  useLayoutEffect(() => {
    if (!a.current || !b.current) return
    const reducido = movimientoReducido()
    gsap.set(a.current, { scaleX: visto || reducido ? p : 0 })
    gsap.set(b.current, { scaleX: visto || reducido ? 1 - p : 0 })
    if (!visto || reducido) return
    const tl = gsap.timeline({ defaults: { duration: 0.9, ease: 'expo.out' } })
    tl.fromTo(a.current, { scaleX: 0 }, { scaleX: p }).fromTo(b.current, { scaleX: 0 }, { scaleX: 1 - p }, 0.08)
    return () => void tl.kill()
  }, [visto, p])
  return (
    <div ref={ref} className="barra" style={{ height: alto }} role="img" aria-label={etiqueta}>
      <i ref={a} />
      <b ref={b} />
    </div>
  )
}

type Estado = 'reposo' | 'cargando' | 'listo'
/** Botón con morfismo de estado: la etiqueta se convierte en giro y luego en check. */
export function Boton({ children, onClick, variante = 'prim', estado = 'reposo', className, ...resto }: {
  children: ReactNode
  onClick?: () => void
  variante?: 'prim' | 'sec' | 'fant'
  estado?: Estado
  className?: string
  [k: string]: unknown
}) {
  return (
    <button
      type="button"
      className={`btn btn-${variante} ${className ?? ''}`}
      data-estado={estado}
      aria-busy={estado === 'cargando'}
      onClick={estado === 'reposo' ? onClick : undefined}
      {...resto}
    >
      <span className="etq">{children}</span>
      <span className="estado estado-carga" aria-hidden="true"><span className="giro" /></span>
      <span className="estado estado-listo" aria-hidden="true">
        <svg width="18" height="18" viewBox="0 0 18 18" fill="none"><path d="M3.5 9.5l3.5 3.5 7.5-8" stroke="currentColor" strokeWidth="2.2" strokeLinecap="square" /></svg>
      </span>
      <span className="sr" aria-live="polite">{estado === 'cargando' ? 'Cargando' : estado === 'listo' ? 'Listo' : ''}</span>
    </button>
  )
}

/** Acción con espera: reposo → cargando → listo → (sigue). */
export function useAccion(ms = 900) {
  const [estado, setEstado] = useState<Estado>('reposo')
  const correr = (despues?: () => void) => {
    setEstado('cargando')
    setTimeout(() => {
      setEstado('listo')
      setTimeout(() => {
        despues?.()
        setEstado('reposo')
      }, 650)
    }, ms)
  }
  return [estado, correr] as const
}

function hash(s: string) {
  let h = 2166136261
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619)
  return () => ((h = Math.imul(h ^ (h >>> 15), 2246822507) >>> 0), h / 4294967296)
}

/** Retrato generado: una firma de telemetría única por peleador (sin fotos), con sus iniciales. */
export function Firma({ id, nombre, lado, tam = 56 }: { id: string; nombre: string; lado: 'a' | 'b' | null; tam?: number }) {
  const r = hash(id)
  const color = lado === 'a' ? 'var(--rojo)' : lado === 'b' ? 'var(--azul)' : 'var(--tinta)'
  const n = 9
  const ini = nombre.split(' ').map((x) => x[0]).slice(0, 2).join('')
  return (
    <svg className="firma" width={tam} height={tam} viewBox="0 0 56 56" aria-hidden="true">
      <rect x="0.75" y="0.75" width="54.5" height="54.5" fill="var(--sup)" stroke="var(--tinta)" strokeWidth="1.5" />
      {Array.from({ length: n }, (_, i) => {
        const h = 6 + r() * 26
        return <rect key={i} x={6 + i * 5} y={50 - h} width="3" height={h} fill={color} opacity={0.25 + r() * 0.75} />
      })}
      <text x="6" y="17" fontFamily="var(--f-mono)" fontSize="11" fontWeight="500" fill="var(--tinta)">{ini}</text>
    </svg>
  )
}

type Serie = { nombre: string; lado: 'a' | 'b' | null; puntos: { fecha: string; valor: number }[] }
const colorLado = (l: 'a' | 'b' | null) => (l === 'a' ? 'var(--rojo)' : l === 'b' ? 'var(--azul)' : 'var(--tinta)')

/** ELO en el tiempo: las líneas se trazan de izquierda a derecha (máscara) al aparecer. */
export function GraficoElo({ series, alto = 180 }: { series: Serie[]; alto?: number }) {
  const [ref, visto] = useVisible<HTMLDivElement>()
  const svg = useRef<SVGSVGElement>(null)
  const con = series.filter((s) => s.puntos.length > 0)
  const todos = con.flatMap((s) => s.puntos)
  const t = (f: string) => new Date(f).getTime()
  const t0 = Math.min(...todos.map((p) => t(p.fecha))), t1 = Math.max(...todos.map((p) => t(p.fecha)))
  const v0 = Math.min(...todos.map((p) => p.valor)) - 15, v1 = Math.max(...todos.map((p) => p.valor)) + 15
  const W = 600
  const x = (f: string) => (t1 === t0 ? W / 2 : 4 + ((t(f) - t0) / (t1 - t0)) * (W - 8))
  const y = (v: number) => alto - 10 - ((v - v0) / (v1 - v0 || 1)) * (alto - 20)
  useLayoutEffect(() => {
    const el = svg.current
    if (!el || movimientoReducido()) return
    gsap.set(el, { clipPath: 'inset(0 100% 0 0)' })
    if (!visto) return
    const tw = gsap.to(el, { clipPath: 'inset(0 0% 0 0)', duration: 1.6, ease: 'power2.inOut' })
    return () => void tw.kill()
  }, [visto])
  if (todos.length === 0) return <p className="mono vacio" style={{ height: alto }}>ELO: sin dato (el historial empieza en esta cartelera)</p>
  const desc = con.map((s) => `${s.nombre}: de ${s.puntos[0].valor.toFixed(0)} a ${s.puntos[s.puntos.length - 1].valor.toFixed(0)}`).join('; ')
  return (
    <div ref={ref} className="elo" style={{ height: alto }}>
      <svg ref={svg} viewBox={`0 0 ${W} ${alto}`} preserveAspectRatio="none" role="img" aria-label={`ELO en el tiempo. ${desc}`}>
        {[0.25, 0.5, 0.75].map((f) => (
          <line key={f} x1="0" x2={W} y1={f * alto} y2={f * alto} stroke="var(--linea)" strokeWidth="1" vectorEffect="non-scaling-stroke" />
        ))}
        {con.map((s) => (
          <path key={s.nombre} fill="none" stroke={colorLado(s.lado)} strokeWidth="2.5" vectorEffect="non-scaling-stroke" strokeLinejoin="round"
            d={s.puntos.map((p, i) => `${i ? 'L' : 'M'}${x(p.fecha).toFixed(1)},${y(p.valor).toFixed(1)}`).join(' ')} />
        ))}
      </svg>
      <span className="elo-eje mono num" style={{ top: 0 }}>{Math.round(v1)}</span>
      <span className="elo-eje mono num" style={{ bottom: 0 }}>{Math.round(v0)}</span>
      <span className="elo-fecha mono" style={{ left: 0 }}>{new Date(t0).getFullYear()}</span>
      <span className="elo-fecha mono" style={{ right: 0 }}>{new Date(t1).getFullYear()}</span>
    </div>
  )
}

/** Bloque de esqueleto: mismo tamaño que el contenido que reemplaza. */
export const Esq = ({ w = '100%', h, className = '' }: { w?: string | number; h: number | string; className?: string }) => (
  <span className={`esq ${className}`} style={{ display: 'block', width: w, height: h }} aria-hidden="true" />
)
