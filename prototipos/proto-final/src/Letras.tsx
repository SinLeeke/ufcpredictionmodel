import { Fragment, useEffect, useRef, type CSSProperties } from 'react'

// Idea de B (la tinta que corre el cursor), llevada al DOM: cada letra del titular se levanta y se
// descuadra en rojo y azul según qué tan cerca pasa el cursor. Sin WebGL para que sirva en cualquier titular.
// Escucha en window y se desactiva en vivo con prefers-reduced-motion o dispositivos táctiles.
export function Letras({ texto, className, style }: { texto: string; className?: string; style?: CSSProperties }) {
  const ref = useRef<HTMLSpanElement>(null)
  useEffect(() => {
    const el = ref.current
    if (!el) return
    const mql = window.matchMedia('(prefers-reduced-motion: no-preference) and (hover: hover) and (pointer: fine)')
    const letras = [...el.querySelectorAll<HTMLElement>('.letra')]
    let raf = 0
    let activo = false
    const limpiar = () => {
      cancelAnimationFrame(raf)
      if (activo) {
        letras.forEach((l) => l.style.setProperty('--d', '0'))
        activo = false
      }
    }
    const mover = (e: PointerEvent) => {
      if (!mql.matches) return
      cancelAnimationFrame(raf)
      raf = requestAnimationFrame(() => {
        const caja = el.getBoundingClientRect()
        const m = Math.max(caja.height, 60)
        const cerca = e.clientX > caja.left - m && e.clientX < caja.right + m && e.clientY > caja.top - m && e.clientY < caja.bottom + m
        if (!cerca) {
          limpiar()
          return
        }
        activo = true
        for (const l of letras) {
          const r = l.getBoundingClientRect()
          const d = Math.hypot(e.clientX - (r.left + r.width / 2), e.clientY - (r.top + r.height / 2))
          const radio = Math.max(r.height * 1.4, 80)
          l.style.setProperty('--d', Math.max(0, 1 - d / radio).toFixed(3))
        }
      })
    }
    const cambioMq = () => { if (!mql.matches) limpiar() }
    if (mql.matches) addEventListener('pointermove', mover, { passive: true })
    mql.addEventListener('change', (ev) => {
      cambioMq()
      if (ev.matches) addEventListener('pointermove', mover, { passive: true })
      else removeEventListener('pointermove', mover)
    })
    return () => {
      removeEventListener('pointermove', mover)
      mql.removeEventListener('change', cambioMq)
      limpiar()
    }
  }, [texto])
  return (
    <span ref={ref} className={`letras ${className ?? ''}`} style={style} aria-label={texto} role="text">
      {texto.split(' ').map((p, i, arr) => (
        <Fragment key={i}>
          <span className="palabra" aria-hidden="true">
            {[...p].map((c, j) => <span className="letra" key={j}>{c}</span>)}
          </span>
          {i < arr.length - 1 && <span aria-hidden="true" style={{ whiteSpace: 'pre-wrap' }}> </span>}
        </Fragment>
      ))}
    </span>
  )
}
