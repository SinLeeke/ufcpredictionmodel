import { useEffect, useRef } from 'react'
import gsap from 'gsap'
import { decimal, fmtDecimal, pct, type Pelea } from './datos'
import { Cuenta } from './ui'

const apellido = (n: string) => n.split(' ').slice(-1)[0]
// Una probabilidad dicha en palabras: siempre a favor de quien la lectura da como favorito ("58 % Pyfer").
export const favorito = (pA: number, a: string, b: string, corto = true) => Math.round(pA * 100) === 50 ? '50 % · pareja' :
  `${pct(Math.max(pA, 1 - pA))} ${pA >= 0.5 ? (corto ? apellido(a) : a) : (corto ? apellido(b) : b)}`

// Marcador de transmisión: una sola cifra protagonista (la probabilidad del favorito según la estimación final)
// y debajo, en chico y con su nombre pegado, las dos lecturas que la forman. La barra nace en el 50 % y se corre
// hacia el favorito usando solo transformaciones de GPU (scaleX y xPercent) sin recalcular variables en hijos.
export function Marcador({ p, nombreA, nombreB, grande }: { p: Pelea; nombreA: string; nombreB: string; grande?: boolean }) {
  const ref = useRef<HTMLDivElement>(null)
  const final = (p.probabilidades.mezcla ?? p.probabilidades.modelo).a
  const modelo = p.probabilidades.modelo.a
  const mercado = p.probabilidades.mercado_sin_margen?.a ?? null
  const dif = mercado == null ? null : Math.round(Math.abs(modelo - mercado) * 100)
  const ganaA = final >= 0.5

  useEffect(() => {
    const el = ref.current
    if (!el) return
    const mm = gsap.matchMedia()
    let io: IntersectionObserver | null = null
    mm.add(
      { normal: '(prefers-reduced-motion: no-preference)', reducido: '(prefers-reduced-motion: reduce)' },
      (ctx) => {
        const reducido = !!ctx.conditions?.reducido
        const aplicar = (animado: boolean) => {
          el.dataset.encendido = 'true'
          if (!animado || reducido) {
            gsap.set('.mb-roja', { scaleX: final })
            gsap.set('.mb-azul', { scaleX: 1 - final })
            gsap.set('.mb-choque-riel', { xPercent: final * 100 })
            return
          }
          gsap.fromTo('.mb-roja', { scaleX: 0.5 }, { scaleX: final, duration: 0.72, ease: 'expo.out', delay: 0.05, overwrite: 'auto' })
          gsap.fromTo('.mb-azul', { scaleX: 0.5 }, { scaleX: 1 - final, duration: 0.72, ease: 'expo.out', delay: 0.05, overwrite: 'auto' })
          gsap.fromTo('.mb-choque-riel', { xPercent: 50 }, { xPercent: final * 100, duration: 0.72, ease: 'expo.out', delay: 0.05, overwrite: 'auto' })
        }
        if (reducido) {
          aplicar(false)
          return
        }
        gsap.set('.mb-roja', { scaleX: 0.5 })
        gsap.set('.mb-azul', { scaleX: 0.5 })
        gsap.set('.mb-choque-riel', { xPercent: 50 })
        io = new IntersectionObserver(([e]) => {
          if (!e.isIntersecting) return
          io?.disconnect()
          ctx.add(() => aplicar(true))
        }, { rootMargin: '-8% 0px' })
        io.observe(el)
        return () => io?.disconnect()
      },
      el,
    )
    return () => {
      io?.disconnect()
      mm.revert()
    }
  }, [final])

  const fav = ganaA ? nombreA : nombreB
  return (
    <div className="marcador" ref={ref} data-grande={!!grande} data-titulo={p.es_titulo} data-lado={ganaA ? 'roja' : 'azul'}
      style={{ ['--m' as string]: modelo, ['--k' as string]: mercado ?? 0.5 }}>
      <div className="marcador-cifras">
        {/* el lector recibe la cifra final dicha completa, no el conteo animado ni el apellido suelto */}
        <span className="solo-lector">{Math.round(Math.max(final, 1 - final) * 100)} % para {fav}, probabilidad estimada.</span>
        <span className="mc-fav" aria-hidden="true"><Cuenta valor={Math.round(Math.max(final, 1 - final) * 100)} /><small>%</small></span>
        <span className="mc-que" aria-hidden="true"><b>{grande ? fav : apellido(fav)}</b> gana<em>probabilidad estimada</em></span>
      </div>
      <div className="marcador-barra" aria-hidden="true">
        <span className="mb-roja" />
        <span className="mb-azul" />
        <i className="mb-mitad" />
        <span className="mb-choque-riel"><i className="mb-choque" /></span>
        <i className="mb-modelo" />
        {mercado != null && <i className="mb-mercado" />}
      </div>
      <div className="marcador-desglose">
        <span><b className="ley-modelo">▲</b> Nuestro modelo: <b>{favorito(modelo, nombreA, nombreB)}</b></span>
        <span><b className="ley-mercado">▼</b> Casas de apuestas: <b>{mercado == null ? 'sin cuota' : favorito(mercado, nombreA, nombreB)}</b></span>
        {dif != null && dif >= 10 && <span className="md-aviso">No coinciden: {dif} puntos de diferencia</span>}
      </div>
    </div>
  )
}

// Cuota decimal de cada esquina y lo que implica sin la comisión de la casa. No nombra casas ni fuentes.
export function CuotaReferencia({ p }: { p?: Pelea | null }) {
  const am = p?.cuotas_americanas
  if (!am) return <span className="cuota-ref" data-vacia="true">Sin cuota aún</span>
  const sm = p.probabilidades.mercado_sin_margen
  return (
    <span className="cuota-ref">
      <span className="cuota-ref-titulo">Cuota de referencia del mercado</span>
      <span className="cuota-ref-par">
        <span className="c-roja"><b>{fmtDecimal(decimal(am.a))}</b>{sm && <small>{pct(sm.a)} sin margen</small>}</span>
        <span className="c-azul"><b>{fmtDecimal(decimal(am.b))}</b>{sm && <small>{pct(sm.b)} sin margen</small>}</span>
      </span>
    </span>
  )
}

export function QueSignifica() {
  return (
    <details className="que-significa">
      <summary>¿Cómo se leen estas cifras?</summary>
      <p><b>La cifra grande</b> es la probabilidad de que gane el favorito. Mezcla nuestro modelo con las casas de apuestas.</p>
      <p><b>▲ Nuestro modelo</b>: lo calcula el programa solo con las estadísticas de cada peleador. <b>▼ Casas de apuestas</b>: lo que dicen sus cuotas, sin la comisión que se quedan.</p>
      <p>El favorito de la cifra grande gana cerca de 2 de cada 3 peleas. Las casas, por sí solas, aciertan más que nuestro modelo solo: esto sirve para leer la noche, no para ganarles apostando.</p>
    </details>
  )
}
