import { useEffect, useId, useMemo, useRef, useState, type CSSProperties, type ReactNode } from 'react'
import { alAparecer, ASIENTA, gsap, reducido } from '../movimiento'
import { iniciales } from '../datos'

const fmt = (v: number, d: number) => v.toLocaleString('es-CL', { minimumFractionDigits: d, maximumFractionDigits: d })

// Número que cuenta hasta su valor al aparecer. El valor final queda siempre en texto para lectores de pantalla.
export function Cifra({ valor, decimales = 0, sufijo = '', retraso = 0, className = '' }: {
  valor: number; decimales?: number; sufijo?: string; retraso?: number; className?: string
}) {
  const ref = useRef<HTMLSpanElement>(null)
  useEffect(() => {
    const el = ref.current!
    const o = { v: 0 }
    let tw: gsap.core.Tween | undefined
    const pintar = () => { el.textContent = fmt(o.v, decimales) + sufijo }
    const parar = alAparecer(el, () => {
      if (reducido()) { o.v = valor; pintar(); return }
      tw = gsap.to(o, { v: valor, duration: 1.2, delay: retraso, ease: 'power2.out', onUpdate: pintar })
    })
    return () => { parar(); tw?.kill() }
  }, [valor, decimales, sufijo, retraso])
  return (
    <span className={`cifra ${className}`}>
      <span aria-hidden="true" ref={ref}>{fmt(0, decimales) + sufijo}</span>
      <span className="sr">{fmt(valor, decimales) + sufijo}</span>
    </span>
  )
}

// Barra que se entinta desde su origen hasta `valor` (0–1).
export function Barra({ valor, tinta, origen = 'izq', retraso = 0, marca }: {
  valor: number; tinta: 'rosa' | 'tinta'; origen?: 'izq' | 'der'; retraso?: number; marca?: number
}) {
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const el = ref.current!
    const relleno = el.querySelector('.barra__relleno')!
    gsap.set(relleno, { scaleX: 0 })
    let tw: gsap.core.Tween | undefined
    const parar = alAparecer(el, () => {
      tw = gsap.to(relleno, { scaleX: valor, duration: reducido() ? 0 : 1.1, delay: retraso, ease: ASIENTA })
    })
    return () => { parar(); tw?.kill() }
  }, [valor, retraso])
  return (
    <div className={`barra barra--${origen}`} ref={ref} aria-hidden="true">
      <div className={`barra__relleno t-${tinta}`} />
      {marca != null && <div className="barra__marca" style={{ [origen === 'izq' ? 'left' : 'right']: `${marca * 100}%` }} />}
    </div>
  )
}

// Texto partido en letras para que la prensa las componga. Las letras van dentro de una máscara por palabra.
export function Tipos({ texto, className = '', style, as: Tag = 'span' }: {
  texto: string; className?: string; style?: CSSProperties; as?: 'span' | 'h1' | 'h2' | 'h3' | 'p'
}) {
  return (
    <Tag className={`tipos ${className}`} style={style} aria-label={texto}>
      {texto.split(' ').map((p, i) => (
        <span className="tipos__palabra" aria-hidden="true" key={i}>
          {[...p].map((c, j) => <span className="tipos__letra" key={j}>{c}</span>)}
          {' '}
        </span>
      ))}
    </Tag>
  )
}

type EstadoBoton = 'reposo' | 'cargando' | 'listo'
// Botón con todos sus estados. Si onClick devuelve una promesa, pasa por "cargando" y luego "listo".
export function Boton({ children, onClick, primario, textoCargando = 'Un momento', textoListo = 'Listo', className = '', etiqueta, permanecerListo }: {
  children: ReactNode; onClick?: () => void | Promise<unknown>; primario?: boolean; textoCargando?: string; textoListo?: string
  className?: string; etiqueta?: string; permanecerListo?: boolean
}) {
  const [estado, setEstado] = useState<EstadoBoton>('reposo')
  const vivo = useRef(true)
  // Se reactiva al montar: StrictMode monta, desmonta y vuelve a montar.
  useEffect(() => { vivo.current = true; return () => { vivo.current = false } }, [])
  const click = async () => {
    if (estado === 'cargando' || !onClick) return
    const r = onClick()
    if (!(r instanceof Promise)) return
    setEstado('cargando')
    // Un mínimo de 500 ms: si es instantáneo, el usuario no alcanza a leer que algo pasó.
    try { await Promise.all([r, new Promise((ok) => setTimeout(ok, 500))]) } catch { if (vivo.current) setEstado('reposo'); return }
    if (!vivo.current) return
    setEstado('listo')
    if (!permanecerListo) setTimeout(() => vivo.current && setEstado('reposo'), 1800)
  }
  return (
    <button type="button" className={`boton ${primario ? 'boton--primario' : ''} ${className}`} data-estado={estado}
      onClick={click} aria-busy={estado === 'cargando'} aria-disabled={estado === 'cargando'} aria-label={etiqueta}>
      <span className="boton__pila">
        <span className="boton__texto">{children}</span>
        <span className="boton__texto boton__texto--cargando" aria-hidden={estado !== 'cargando'}>
          {textoCargando}<span className="puntos"><i>.</i><i>.</i><i>.</i></span>
        </span>
        <span className="boton__texto boton__texto--listo" aria-hidden={estado !== 'listo'}>
          <svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true"><path d="M2 8.5l4 4 8-9" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="square" pathLength={1} /></svg>
          {textoListo}
        </span>
      </span>
      <span className="sr" aria-live="polite">{estado === 'cargando' ? textoCargando : estado === 'listo' ? textoListo : ''}</span>
    </button>
  )
}

// Retrato generado: busto en semitono de una tinta e iniciales en la otra, con el registro descuadrado `desfase` px.
// Zurdos se espejan; el ancho de hombros crece con la división. Nada de fotos.
const ANCHO_DIVISION: { [k: string]: number } = {
  Flyweight: 0.86, Bantamweight: 0.9, Featherweight: 0.94, Lightweight: 0.98, Welterweight: 1.02, Middleweight: 1.06,
  'Light Heavyweight': 1.1, Heavyweight: 1.16,
}
export function Retrato({ nombre, tinta, desfase = 0, guardia, division, className = '' }: {
  nombre: string; tinta: 'rosa' | 'tinta'; desfase?: number; guardia?: string | null; division?: string; className?: string
}) {
  const ancho = ANCHO_DIVISION[division?.replace("Women's ", '') ?? ''] ?? 1
  const otra = tinta === 'rosa' ? 'tinta' : 'rosa'
  const puntos = useMemo(() => tramaBusto(nombre, ancho, guardia === 'Southpaw'), [nombre, ancho, guardia])
  return (
    <svg className={`retrato ${className}`} viewBox="0 0 200 240" role="img" aria-label={`Retrato generado de ${nombre}`}
      style={{ '--desfase': `${desfase}px` } as CSSProperties}>
      <rect width="200" height="240" className="f-papel2" />
      <path d={puntos} className={`f-${tinta}`} />
      <text x="100" y="228" textAnchor="middle" className={`retrato__iniciales f-${otra}`}>{iniciales(nombre)}</text>
    </svg>
  )
}

// Semitono real: grilla girada 15° donde el radio de cada punto sale de una luz simulada sobre un busto.
// La cabeza se inclina y desplaza según el nombre (estable) y a los zurdos la luz les llega del otro lado.
function tramaBusto(nombre: string, ancho: number, zurdo: boolean) {
  let h = 0
  for (const c of nombre) h = (h * 31 + c.charCodeAt(0)) >>> 0
  const dx = ((h % 13) - 6) * 0.9, rx = 34 + (h % 5), ry = 43 + ((h >> 3) % 5)
  const luz = zurdo ? [150, 40] : [50, 40]
  const dentro = (x: number, y: number) => {
    if (((x - 100 - dx) / rx) ** 2 + ((y - 84) / ry) ** 2 <= 1) return true
    // cuello y trapecio: se abre en diagonal hasta el ancho de hombros, que depende de la división
    return y > 112 && Math.abs(x - 100 - dx * (y < 150 ? 0.5 : 0)) <= Math.min(84 * ancho, 15 + Math.max(0, y - 140) * 2.7)
  }
  const paso = 6.4, ang = (15 * Math.PI) / 180, co = Math.cos(ang), si = Math.sin(ang)
  let d = ''
  for (let i = -30; i < 60; i++)
    for (let j = -30; j < 60; j++) {
      const x = i * paso * co - j * paso * si, y = i * paso * si + j * paso * co
      if (x < 0 || x > 200 || y < 0 || y > 240 || !dentro(x, y)) continue
      const r = paso * (0.18 + 0.36 * Math.min(1, Math.hypot(x - luz[0], y - luz[1]) / 210))
      d += `M${(x - r).toFixed(1)} ${y.toFixed(1)}a${r.toFixed(2)} ${r.toFixed(2)} 0 1 0 ${(2 * r).toFixed(2)} 0a${r.toFixed(2)} ${r.toFixed(2)} 0 1 0 ${(-2 * r).toFixed(2)} 0`
    }
  return d
}

// Historial de ELO: la línea se dibuja al aparecer y la trama de abajo se entinta después.
export function GraficoElo({ puntos, tinta }: { puntos: { fecha: string; valor: number }[]; tinta: 'rosa' | 'tinta' }) {
  const ref = useRef<HTMLDivElement>(null)
  const id = useId().replace(/:/g, '')
  const W = 600, H = 200, P = 8
  const vals = puntos.map((p) => p.valor)
  const min = Math.min(...vals), max = Math.max(...vals)
  const x = (i: number) => P + (i / Math.max(1, puntos.length - 1)) * (W - 2 * P)
  const y = (v: number) => H - P - ((v - min) / Math.max(1, max - min)) * (H - 2 * P)
  const linea = puntos.map((p, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)} ${y(p.valor).toFixed(1)}`).join(' ')
  const area = `${linea} L${x(puntos.length - 1)} ${H} L${x(0)} ${H} Z`
  useEffect(() => {
    const svg = ref.current!
    const trazo = svg.querySelector('.elo__linea')!, relleno = svg.querySelector('.elo__area')!, punto = svg.querySelector('.elo__punto')!
    gsap.set(trazo, { strokeDashoffset: 1 }); gsap.set([relleno, punto], { opacity: 0 })
    let tl: gsap.core.Timeline | undefined
    const parar = alAparecer(svg, () => {
      const d = reducido() ? 0 : 1
      tl = gsap.timeline()
        .to(trazo, { strokeDashoffset: 0, duration: 1.6 * d, ease: 'power2.inOut' })
        .to(relleno, { opacity: 1, duration: 0.5 * d }, '-=0.4')
        .to(punto, { opacity: 1, duration: 0.2 * d }, '<')
    })
    return () => { parar(); tl?.kill() }
  }, [puntos])
  return (
    <div ref={ref} className="elo" aria-hidden="true">
      <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none">
        <defs>
          <pattern id={`e${id}`} width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(15)">
            <circle cx="3" cy="3" r="1.3" className={`f-${tinta}`} />
          </pattern>
        </defs>
        <path className="elo__area" d={area} fill={`url(#e${id})`} />
        <path className={`elo__linea s-${tinta}`} d={linea} pathLength={1} vectorEffect="non-scaling-stroke" />
      </svg>
      {/* fuera del SVG para que no se deforme con preserveAspectRatio="none" */}
      <span className={`elo__punto t-${tinta}`} style={{ left: `${(x(puntos.length - 1) / W) * 100}%`, top: `${(y(vals[vals.length - 1]) / H) * 100}%` }} />
    </div>
  )
}

export const Esq = ({ w = '100%', h = '1em', className = '' }: { w?: string; h?: string; className?: string }) => (
  <span className={`esq ${className}`} style={{ width: w, height: h }} aria-hidden="true" />
)
