import { useEffect, useRef, useState, type ReactNode, type RefObject } from 'react'
import gsap from 'gsap'
import { movimientoReducido } from './escena'

type Estado = 'reposo' | 'cargando' | 'listo'

// Botón con sus seis estados: reposo, encima y presionado (CSS), foco visible (CSS),
// cargando y listo (aquí). Si onClick devuelve una promesa, el botón la sigue.
export function Boton({
  children, onClick, variante, atajo, etiquetaListo = 'Listo', className, ...resto
}: {
  children: ReactNode
  onClick?: () => void | Promise<unknown>
  variante?: 'principal'
  atajo?: string
  etiquetaListo?: string
  className?: string
  'aria-label'?: string
  'aria-haspopup'?: 'dialog'
}) {
  const [estado, setEstado] = useState<Estado>('reposo')
  const vivo = useRef(true)
  useEffect(() => () => { vivo.current = false }, [])
  const pulsar = async () => {
    if (estado !== 'reposo') return
    const r = onClick?.()
    if (!(r instanceof Promise)) return
    setEstado('cargando')
    try {
      await r
      if (!vivo.current) return
      setEstado('listo')
      setTimeout(() => vivo.current && setEstado('reposo'), 1600)
    } catch {
      if (vivo.current) setEstado('reposo')
    }
  }
  return (
    <button
      type="button"
      className={`boton ${className ?? ''}`}
      data-variante={variante}
      data-estado={estado}
      aria-busy={estado === 'cargando'}
      onClick={pulsar}
      {...resto}
    >
      <span className="rotulo">{children}</span>
      {atajo && <span className="atajo rotulo">{atajo}</span>}
      {estado !== 'reposo' && (
        <span className="estado" aria-live="polite">
          {estado === 'cargando' ? <span className="giro" /> : <span className="listo-marca" />}
          <span className="solo-lector">{estado === 'cargando' ? 'Cargando' : etiquetaListo}</span>
        </span>
      )}
    </button>
  )
}

// Llama una vez cuando el elemento entra en pantalla.
export function useAlEntrar(ref: RefObject<Element | null>, cb: () => void, margen = '-15% 0px') {
  const guardado = useRef(cb)
  guardado.current = cb
  useEffect(() => {
    const el = ref.current
    if (!el) return
    const io = new IntersectionObserver(([e]) => {
      if (e.isIntersecting) { guardado.current(); io.disconnect() }
    }, { rootMargin: margen })
    io.observe(el)
    return () => io.disconnect()
  }, [ref, margen])
}

// Número que cuenta hasta su valor al aparecer. null se muestra como "sin dato".
export function Cuenta({ valor, decimales = 0, sufijo = '', retraso = 0 }: { valor: number | null | undefined; decimales?: number; sufijo?: string; retraso?: number }) {
  const ref = useRef<HTMLSpanElement>(null)
  const fmt = (n: number) => n.toLocaleString('es-CL', { minimumFractionDigits: decimales, maximumFractionDigits: decimales }) + sufijo
  useAlEntrar(ref, () => {
    if (valor == null || !ref.current) return
    if (movimientoReducido) { ref.current.textContent = fmt(valor); return }
    const o = { n: 0 }
    gsap.to(o, { n: valor, duration: 1.1, delay: retraso, ease: 'power3.out', onUpdate: () => { if (ref.current) ref.current.textContent = fmt(o.n) } })
  }, '0px')
  if (valor == null) return <span className="sin-dato">sin dato</span>
  // el ancho final se reserva con el valor real para que contar no mueva el layout
  return <span ref={ref} style={{ display: 'inline-block', minWidth: `${fmt(valor).length}ch`, textAlign: 'right' }}>{fmt(0)}</span>
}

export function iniciales(nombre: string) {
  const p = nombre.split(/\s+/).filter(Boolean)
  return ((p[0]?.[0] ?? '') + (p.length > 1 ? p[p.length - 1][0] : '')).toUpperCase()
}

// Retrato generado: silueta de hombros y cabeza, recortada por la luz de su esquina. Nada de fotos oficiales.
export function Retrato({ nombre, lado }: { nombre: string; lado: 'roja' | 'azul' }) {
  const color = lado === 'roja' ? 'var(--roja)' : 'var(--azul)'
  const id = `luz-${lado}`
  return (
    <div className="retrato" aria-hidden="true">
      <svg viewBox="0 0 120 160" preserveAspectRatio="xMidYMax slice">
        <defs>
          <linearGradient id={id} x1={lado === 'roja' ? 0 : 1} x2={lado === 'roja' ? 1 : 0} y1="0" y2="0">
            <stop offset="0" stopColor={color} stopOpacity="0.9" />
            <stop offset="0.7" stopColor="#2a3038" />
          </linearGradient>
        </defs>
        <path d="M60 30c13 0 22 10 22 25s-9 30-22 30-22-15-22-30 9-25 22-25Zm-48 130c2-33 20-52 48-52s46 19 48 52Z" fill={`url(#${id})`} />
        <text x="60" y="150" textAnchor="middle" fill="#e6e3dc" opacity="0.9" style={{ fontFamily: 'var(--f-titular)' }} fontWeight="900" fontSize="26">{iniciales(nombre)}</text>
      </svg>
    </div>
  )
}
