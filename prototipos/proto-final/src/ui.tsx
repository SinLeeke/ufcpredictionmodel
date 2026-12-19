import { useEffect, useRef, useState, type ReactNode, type RefObject } from 'react'
import gsap from 'gsap'
import { esMovimientoReducido } from './escena'
import { pais } from './datos'
import { Letras } from './Letras'

type Estado = 'reposo' | 'cargando' | 'listo'

// Botón con sus seis estados: reposo, encima y presionado (CSS), foco visible (CSS),
// cargando y listo (aquí). Si onClick devuelve una promesa, el botón la sigue.
export function Boton({
  children, onClick, variante, atajo, etiquetaListo = 'Listo', className, disabled, ...resto
}: {
  children: ReactNode
  onClick?: () => void | Promise<unknown>
  variante?: 'principal'
  atajo?: string
  etiquetaListo?: string
  className?: string
  disabled?: boolean
  'aria-label'?: string
  'aria-haspopup'?: 'dialog'
  'aria-pressed'?: boolean
}) {
  const [estado, setEstado] = useState<Estado>('reposo')
  const vivo = useRef(true)
  useEffect(() => () => { vivo.current = false }, [])
  const pulsar = async () => {
    if (disabled || estado !== 'reposo') return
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
      disabled={disabled}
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
export function useAlEntrar(ref: RefObject<Element | null>, cb: () => void, margen = '-12% 0px') {
  const guardado = useRef(cb)
  useEffect(() => { guardado.current = cb })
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

// Número que cuenta hasta su valor al aparecer. Parte mostrando el valor real en SSR/montaje
// y anima en 650 ms para que nunca quede congelado en 0 si se monta tarde o sin scroll.
export function Cuenta({ valor, decimales = 0, sufijo = '', retraso = 0 }: { valor: number | null | undefined; decimales?: number; sufijo?: string; retraso?: number }) {
  const ref = useRef<HTMLSpanElement>(null)
  const fmt = (n: number) => n.toLocaleString('es-CL', { minimumFractionDigits: decimales, maximumFractionDigits: decimales }) + sufijo

  useEffect(() => {
    const el = ref.current
    if (valor == null || !el) return
    const formatear = (n: number) => n.toLocaleString('es-CL', { minimumFractionDigits: decimales, maximumFractionDigits: decimales }) + sufijo
    if (esMovimientoReducido()) {
      el.textContent = formatear(valor)
      return
    }
    let tween: gsap.core.Tween | null = null
    const animar = () => {
      const o = { n: 0 }
      tween = gsap.to(o, {
        n: valor,
        duration: 0.65,
        delay: Math.min(retraso, 0.2),
        ease: 'power3.out',
        onUpdate: () => { if (ref.current) ref.current.textContent = formatear(o.n) },
        onComplete: () => { if (ref.current) ref.current.textContent = formatear(valor) },
      })
    }
    const io = new IntersectionObserver(([e]) => {
      if (e.isIntersecting) {
        io.disconnect()
        animar()
      }
    }, { rootMargin: '0px' })
    io.observe(el)
    return () => {
      io.disconnect()
      tween?.kill()
    }
  }, [valor, decimales, sufijo, retraso])

  if (valor == null) return <span className="sin-dato">sin dato</span>
  return (
    <span ref={ref} style={{ display: 'inline-block', minWidth: `${fmt(valor).length}ch`, textAlign: 'right' }}>
      {fmt(valor)}
    </span>
  )
}

export function iniciales(nombre: string) {
  const p = nombre.split(/\s+/).filter(Boolean)
  return ((p[0]?.[0] ?? '') + (p.length > 1 ? p[p.length - 1][0] : '')).toUpperCase()
}

// Sin fotos (decisión 2026-12-18): bloque de iniciales de tamaño fijo, así ambas esquinas alinean el nombre.
export function Retrato({ nombre, lado, franja, oro }: {
  nombre: string
  lado: 'roja' | 'azul'
  franja?: string
  oro?: { interino: boolean } | null
}) {
  return (
    <div className="retrato" data-lado={lado} data-oro={oro ? (oro.interino ? 'interino' : 'campeon') : undefined} aria-hidden="true">
      <span className="retrato-ini">{iniciales(nombre)}</span>
      {franja && <span className="retrato-franja">{franja}</span>}
    </div>
  )
}

export const AvatarEsquina = ({ nombre, lado }: { nombre: string | null; lado: 'roja' | 'azul' }) => (
  <span className="cara-avatar" data-lado={lado} aria-hidden="true">{nombre ? iniciales(nombre) : '?'}</span>
)

// Dorado lleno = campeón; contorno dorado = interino.
export const Cinturon = ({ c }: { c: { interino: boolean } | null }) =>
  c ? <span className="cinturon" data-interino={c.interino}>{c.interino ? 'Interino' : 'Campeón'}</span> : null

// Estado vacío o de error consistente con acción de salida.
export function EstadoVacio({ titulo, detalle, accion }: { titulo: string; detalle?: string; accion?: { rotulo: string; href?: string; onClick?: () => void } }) {
  return (
    <div className="estado-vacio" role="status">
      <p className="ev-titulo">{titulo}</p>
      {detalle && <p className="nota">{detalle}</p>}
      {accion && (
        accion.href
          ? <a className="boton" href={accion.href}>{accion.rotulo}</a>
          : <Boton onClick={accion.onClick}>{accion.rotulo}</Boton>
      )}
    </div>
  )
}

// Banderas de flag-icons (MIT). Vite emite cada SVG como archivo propio (no-inline) y el navegador
// solo descarga las que se pintan. Las de flag-icons son 4:3; el CSS las recorta a 3:2 con object-fit.
const BANDERAS = import.meta.glob<string>('/node_modules/flag-icons/flags/4x3/*.svg', { eager: true, query: '?url&no-inline', import: 'default' })
export const banderaURL = (c?: string | null) => (c ? BANDERAS[`/node_modules/flag-icons/flags/4x3/${c.toLowerCase()}.svg`] ?? null : null)

// Sin país o sin SVG: nada, ni un hueco.
export function Bandera({ c, className }: { c?: string | null; className?: string }) {
  const u = banderaURL(c)
  if (!u) return null
  const n = pais(c!)
  return <img className={`bandera ${className ?? ''}`} src={u} alt={n} title={n} width={21} height={14} loading="lazy" decoding="async" />
}

// Nombre en dos líneas: nombre de pila arriba y apellido abajo, más grueso. "Jr." y similares van con el apellido.
export function partirNombre(nombre: string): [string, string] {
  const p = nombre.trim().split(/\s+/)
  if (p.length < 2) return ['', nombre]
  const corte = p.length > 2 && /^(jr\.?|sr\.?|ii|iii|iv)$/i.test(p[p.length - 1]) ? p.length - 2 : p.length - 1
  return [p.slice(0, corte).join(' '), p.slice(corte).join(' ')]
}
export function NombreFicha({ nombre, tras }: { nombre: string; tras?: ReactNode }) {
  const [pila, apellido] = partirNombre(nombre)
  return (
    <>
      {pila && <span className="ficha-pila">{pila} </span>}
      <span className="ficha-apellido"><Letras texto={apellido} />{tras}</span>
    </>
  )
}

// Cabecera de peleador sin foto: la bandera grande de fondo (velada), el nombre en dos líneas y una columna
// de datos con solo los que existen. Sin país, fondo liso del color de la esquina.
export function Ficha({ lado, codPais, linea, titulo, datos, children, oro }: {
  lado: 'roja' | 'azul'
  codPais: string | null | undefined
  linea: ReactNode
  titulo: ReactNode
  datos: [string, ReactNode][]
  children?: ReactNode
  oro?: boolean
}) {
  const u = banderaURL(codPais)
  return (
    <div className="ficha" data-lado={lado} data-con-pais={!!u} data-oro={oro || undefined}>
      {u && <img className="ficha-fondo" src={u} alt="" aria-hidden="true" />}
      <div className="ficha-id">
        {titulo}
        <p className="ficha-linea">{u && <Bandera c={codPais} />}{linea}</p>
        {children}
      </div>
      {datos.length > 0 && (
        <dl className="ficha-datos">
          {datos.map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}
        </dl>
      )}
    </div>
  )
}

// Campeón o #1 al frente de una división: tipografía, récord y bandera, sin foto.
export function Destacado({ nombre, href, codPais, rec, rotulo, oro }: {
  nombre: string; href?: string | null; codPais?: string | null; rec?: string | null; rotulo: string; oro?: 'campeon' | 'interino'
}) {
  const cuerpo = (
    <>
      <span className="dest-rotulo">{rotulo}</span>
      <span className="dest-nombre"><NombreFicha nombre={nombre} tras={<Bandera c={codPais} />} /></span>
      {rec && <span className="dest-record"><small>Récord</small> {rec}</span>}
    </>
  )
  return href
    ? <a className="destacado" href={href} data-oro={oro}>{cuerpo}</a>
    : <div className="destacado" data-oro={oro}>{cuerpo}</div>
}
