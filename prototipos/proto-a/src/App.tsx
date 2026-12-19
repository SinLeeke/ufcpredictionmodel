import { lazy, Suspense, useEffect, useRef, useState } from 'react'
import { flushSync } from 'react-dom'
import gsap from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import Lenis from 'lenis'

// three + drei van en su propio chunk: el texto y la cartelera pintan antes que la arena.
const Arena = lazy(() => import('./Arena').then((m) => ({ default: m.Arena })))
import { escena, movimientoReducido } from './escena'
import { cargarBase, type Evento, type Peleador } from './datos'
import { Boton } from './ui'
import { Inicio } from './Inicio'
import { CaraACara } from './CaraACara'
import { Perfil } from './Perfil'
import { Buscador } from './Buscador'

gsap.registerPlugin(ScrollTrigger)

export type Ruta = { vista: 'inicio' } | { vista: 'pelea'; i: number } | { vista: 'peleador'; id: string }

function leer(hash: string): Ruta {
  const [, vista, arg] = hash.replace(/^#/, '').split('/')
  if (vista === 'pelea' && arg && !Number.isNaN(+arg)) return { vista: 'pelea', i: +arg }
  if (vista === 'peleador' && arg) return { vista: 'peleador', id: decodeURIComponent(arg) }
  return { vista: 'inicio' }
}
const clave = (r: Ruta) => (r.vista === 'inicio' ? 'inicio' : r.vista === 'pelea' ? `pelea/${r.i}` : `peleador/${r.id}`)

let lenis: Lenis | null = null
const irA = (y: number) => (lenis ? lenis.scrollTo(y, { immediate: true, force: true }) : window.scrollTo(0, y))

// Nombres de View Transition: la tarjeta de origen y la cabecera de destino comparten nombre
// para que el navegador la expanda en vez de cortar. Se ponen justo antes del cambio y se limpian al terminar.
export function marcarPelea(raiz: ParentNode, i: number) {
  const card = raiz.querySelector<HTMLElement>(`[data-vt-pelea="${i}"]`)
  if (!card) return
  card.style.viewTransitionName = 'vt-pelea'
  card.querySelector<HTMLElement>('[data-vt-esquina="roja"]')?.style.setProperty('view-transition-name', 'vt-roja')
  card.querySelector<HTMLElement>('[data-vt-esquina="azul"]')?.style.setProperty('view-transition-name', 'vt-azul')
}
export function marcarPeleador(el: HTMLElement | null) {
  el?.style.setProperty('view-transition-name', 'vt-perfil')
}

export default function App() {
  const [ruta, setRuta] = useState<Ruta>(() => leer(location.hash))
  const [base, setBase] = useState<{ evento: Evento; peleadores: Map<string, Peleador> } | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [buscando, setBuscando] = useState(false)
  const [solida, setSolida] = useState(false)
  const scrolls = useRef(new Map<string, number>())
  const actual = useRef(ruta)

  useEffect(() => {
    cargarBase().then(setBase, (e: Error) => setError(e.message))
  }, [])

  // Scroll suave + ScrollTrigger con el mismo reloj de GSAP (receta oficial de Lenis).
  useEffect(() => {
    if (movimientoReducido) return
    lenis = new Lenis({ lerp: 0.1 })
    lenis.on('scroll', ScrollTrigger.update)
    const tic = (t: number) => lenis?.raf(t * 1000)
    gsap.ticker.add(tic)
    gsap.ticker.lagSmoothing(0)
    return () => { gsap.ticker.remove(tic); lenis?.destroy(); lenis = null }
  }, [])

  useEffect(() => {
    const cambiar = () => {
      const nueva = leer(location.hash)
      const vieja = actual.current
      scrolls.current.set(clave(vieja), window.scrollY)
      const aplicar = () => {
        flushSync(() => { setRuta(nueva); setBuscando(false) })
        actual.current = nueva
        irA(scrolls.current.get(clave(nueva)) ?? 0)
        if (vieja.vista === 'pelea') marcarPelea(document, vieja.i)
        if (vieja.vista === 'peleador') marcarPeleador(document.querySelector(`[data-vt-peleador="${vieja.id}"]`))
      }
      if (!document.startViewTransition) { aplicar(); ScrollTrigger.refresh(); return }
      const vt = document.startViewTransition(aplicar)
      vt.finished.finally(() => {
        document.querySelectorAll<HTMLElement>('[data-vt-pelea], [data-vt-esquina], [data-vt-peleador]').forEach((e) => {
          // los de las cabeceras de detalle son fijos: se devuelven a su nombre original
          if (e.dataset.vtFijo) e.style.setProperty('view-transition-name', e.dataset.vtFijo)
          else e.style.removeProperty('view-transition-name')
        })
        ScrollTrigger.refresh()
      })
    }
    window.addEventListener('hashchange', cambiar)
    return () => window.removeEventListener('hashchange', cambiar)
  }, [])

  useEffect(() => {
    const teclas = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); setBuscando((b) => !b) }
    }
    const cursor = (e: PointerEvent) => {
      escena.cursor.x = (e.clientX / innerWidth) * 2 - 1
      escena.cursor.y = -((e.clientY / innerHeight) * 2 - 1)
    }
    const scroll = () => setSolida(window.scrollY > innerHeight * 0.5)
    addEventListener('keydown', teclas)
    addEventListener('pointermove', cursor, { passive: true })
    addEventListener('scroll', scroll, { passive: true })
    return () => { removeEventListener('keydown', teclas); removeEventListener('pointermove', cursor); removeEventListener('scroll', scroll) }
  }, [])

  useEffect(() => {
    escena.modo = ruta.vista === 'inicio' ? 'portada' : 'detalle'
    if (ruta.vista !== 'inicio') escena.energia = 1
    if (ruta.vista === 'inicio') lenis?.start()
  }, [ruta])

  const detalle = ruta.vista !== 'inicio'
  return (
    <>
      <Suspense fallback={null}><Arena quieta={detalle} /></Suspense>
      <div className="velo" data-on={detalle} />
      <div className="grano" aria-hidden="true" />
      <header className="barra" data-solida={detalle || solida}>
        <a className="marca" href="#/"><i aria-hidden="true" />Arena</a>
        <nav aria-label="Principal">
          <Boton onClick={() => setBuscando(true)} atajo="Ctrl K" aria-haspopup="dialog">Buscar</Boton>
        </nav>
      </header>
      <main>
        {error ? (
          <section className="detalle"><h2>No se pudieron leer los datos</h2><p className="nota">{error}. Revisa que existan los archivos en public/datos.</p></section>
        ) : ruta.vista === 'inicio' ? (
          <Inicio base={base} />
        ) : ruta.vista === 'pelea' ? (
          <CaraACara base={base} i={ruta.i} />
        ) : (
          <Perfil base={base} id={ruta.id} />
        )}
      </main>
      {buscando && <Buscador evento={base?.evento ?? null} peleadores={base?.peleadores ?? null} cerrar={() => setBuscando(false)} />}
    </>
  )
}
