import { lazy, Suspense, useEffect, useRef, useState } from 'react'
import { flushSync } from 'react-dom'
import gsap from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import Lenis from 'lenis'

// three + drei van en su propio chunk: el texto y la cartelera pintan antes que la arena.
const Arena = lazy(() => import('./Arena').then((m) => ({ default: m.Arena })))
import { escena, esMovimientoReducido, mostrarPelea } from './escena'
import { cargarBase, cargarBuscador, cargarExtra, type Buscador as Indice, type Evento, type Extra, type Peleador } from './datos'
import { Lateral } from './Lateral'
import { Carteleras, Historial, Peleadores, Rankings } from './Secciones'
import { Boton, EstadoVacio } from './ui'
import { Inicio } from './Inicio'
import { CaraACara } from './CaraACara'
import { Perfil } from './Perfil'
import { Buscador } from './Buscador'
import { Parlay } from './Parlay'
import { Accesibilidad } from './Accesibilidad'

gsap.registerPlugin(ScrollTrigger)

// Buscador cerrado, abierto con origen ('teclado' sin animación por frecuencia; 'puntero' con entrada corta), o eligiendo para comparar.
type Modo = false | 'teclado' | 'puntero' | { alElegir: (g: { id: string; nombre: string }) => void; ramaDe?: string | null }

export type Ruta =
  | { vista: 'inicio' | 'carteleras' | 'peleadores' | 'rankings' | 'historial' }
  | { vista: 'pelea'; i: number }
  | { vista: 'proxima'; e: number; j: number }
  | { vista: 'comparar'; a: string; b: string }
  | { vista: 'peleador'; id: string }
  | { vista: 'parlay'; e: number }

function leer(hash: string): Ruta {
  const [, vista, x, y] = hash.replace(/^#/, '').split('?')[0].split('/').map(decodeURIComponent)
  if (vista === 'pelea' && x && !Number.isNaN(+x)) return { vista: 'pelea', i: +x }
  if (vista === 'proxima' && x && y) return { vista: 'proxima', e: +x, j: +y }
  if (vista === 'comparar' && x && y) return { vista: 'comparar', a: x, b: y }
  if (vista === 'peleador' && x) return { vista: 'peleador', id: x }
  if (vista === 'parlay' && x && !Number.isNaN(+x)) return { vista: 'parlay', e: +x }
  if (vista === 'carteleras' || vista === 'peleadores' || vista === 'rankings' || vista === 'historial') return { vista }
  return { vista: 'inicio' }
}
const clave = (r: Ruta) => Object.values(r).join('/')
// Bloques y filas que aparecen al hacer scroll (solo los que nacen bajo el pliegue).
const REVELAR = '.detalle .bloque, .fila-pelea, .tabla-pel > li, .parlay-peleas > li, .hist-item'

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
  const [buscando, setBuscando] = useState<Modo>(false)
  const [extra, setExtra] = useState<Extra | null>(null)
  const [indice, setIndice] = useState<Indice | null>(null)
  const [, setFiltro] = useState(0) // re-render al cambiar solo el ?div= de la URL
  const [solida, setSolida] = useState(false)
  const [heroe, setHeroe] = useState(true) // el video de portada está a la vista
  const scrolls = useRef(new Map<string, number>())
  const actual = useRef(ruta)

  useEffect(() => {
    cargarBase().then(setBase, (e: Error) => setError(e.message))
    cargarExtra().then(setExtra)
    cargarBuscador().then(setIndice, () => setIndice({ peleadores: [], eventos: [] }))
  }, [])

  // Scroll suave + ScrollTrigger con el mismo reloj de GSAP (receta oficial de Lenis).
  useEffect(() => {
    const mm = gsap.matchMedia()
    mm.add('(prefers-reduced-motion: no-preference)', () => {
      lenis = new Lenis({ lerp: 0.1 })
      lenis.on('scroll', ScrollTrigger.update)
      const tic = (t: number) => lenis?.raf(t * 1000)
      gsap.ticker.add(tic)
      gsap.ticker.lagSmoothing(0)
      return () => { gsap.ticker.remove(tic); lenis?.destroy(); lenis = null }
    })
    return () => mm.revert()
  }, [])

  useEffect(() => {
    let vtActiva: ViewTransition | null = null
    let turno = 0
    let respaldo: number | null = null

    const limpiarVT = () => {
      document.querySelectorAll<HTMLElement>('[data-vt-pelea], [data-vt-esquina], [data-vt-peleador]').forEach((e) => {
        // los de las cabeceras de detalle son fijos: se devuelven a su nombre original
        if (e.dataset.vtFijo) e.style.setProperty('view-transition-name', e.dataset.vtFijo)
        else e.style.removeProperty('view-transition-name')
      })
    }

    const limpiarRespaldo = () => {
      if (respaldo != null) {
        clearTimeout(respaldo)
        respaldo = null
      }
    }

    const cambiar = () => {
      const nueva = leer(location.hash)
      const vieja = actual.current
      if (clave(nueva) === clave(vieja)) { setFiltro((n) => n + 1); return }
      const id = ++turno
      limpiarRespaldo()
      scrolls.current.set(clave(vieja), window.scrollY)
      actual.current = nueva

      let aplicada = false
      const aplicar = (conMarcas: boolean) => {
        if (aplicada || id !== turno) return
        aplicada = true
        limpiarRespaldo()
        try {
          flushSync(() => { setRuta(nueva); setBuscando(false) })
        } catch {
          setRuta(nueva)
          setBuscando(false)
        }
        irA(scrolls.current.get(clave(nueva)) ?? 0)
        if (conMarcas) {
          if (vieja.vista === 'pelea') marcarPelea(document, vieja.i)
          if (vieja.vista === 'peleador') marcarPeleador(document.querySelector(`[data-vt-peleador="${vieja.id}"]`))
        }
      }

      const sinVT =
        typeof document.startViewTransition !== 'function' ||
        esMovimientoReducido() ||
        document.visibilityState === 'hidden' ||
        vtActiva !== null

      if (sinVT) {
        if (vtActiva) {
          const previa = vtActiva
          vtActiva = null
          try { previa.skipTransition() } catch {}
        }
        aplicar(false)
        limpiarVT()
        ScrollTrigger.refresh()
        return
      }

      let vt: ViewTransition
      try {
        vt = document.startViewTransition(() => aplicar(true))
      } catch {
        aplicar(false)
        limpiarVT()
        ScrollTrigger.refresh()
        return
      }
      vtActiva = vt

      const fallback = () => {
        if (!aplicada && id === turno) {
          aplicar(false)
          limpiarVT()
          ScrollTrigger.refresh()
        }
      }

      respaldo = window.setTimeout(() => {
        if (!aplicada && id === turno) {
          if (vtActiva === vt) vtActiva = null
          try { vt.skipTransition() } catch {}
          fallback()
        }
      }, 180)

      vt.updateCallbackDone?.catch(fallback)
      vt.ready?.catch(fallback)
      Promise.resolve(vt.finished).catch(fallback).finally(() => {
        if (vtActiva === vt) {
          vtActiva = null
          limpiarVT()
          ScrollTrigger.refresh()
        }
      })
    }

    const inicial = leer(location.hash)
    if (clave(inicial) !== clave(actual.current)) {
      actual.current = inicial
      setRuta(inicial)
    }

    window.addEventListener('hashchange', cambiar)
    return () => {
      window.removeEventListener('hashchange', cambiar)
      limpiarRespaldo()
      if (vtActiva) {
        try { vtActiva.skipTransition() } catch {}
        vtActiva = null
      }
    }
  }, [])

  // Revelado al hacer scroll, una sola vez y escalonado corto. Lo visible al cargar no se toca, así nada
  // sobre el pliegue espera; opacidad y transform no mueven el layout. Con movimiento reducido no corre.
  const revelados = useRef<ScrollTrigger[]>([])
  useEffect(() => () => { revelados.current.forEach((t) => t.kill()); revelados.current = [] }, [ruta])
  useEffect(() => {
    if (esMovimientoReducido()) return
    const raf = requestAnimationFrame(() => {
      const nuevos = gsap.utils.toArray<HTMLElement>(REVELAR).filter((el) => {
        if (el.dataset.revelado) return false
        el.dataset.revelado = '1'
        return el.getBoundingClientRect().top > innerHeight
      })
      if (!nuevos.length) return
      gsap.set(nuevos, { opacity: 0, y: 14 })
      revelados.current.push(...ScrollTrigger.batch(nuevos, {
        start: 'top 94%',
        once: true,
        onEnter: (lote) => gsap.to(lote, { opacity: 1, y: 0, duration: 0.32, ease: 'power2.out', stagger: 0.04, overwrite: true, clearProps: 'opacity,transform' }),
      }))
    })
    return () => cancelAnimationFrame(raf)
  }, [ruta, base, extra, indice])

  useEffect(() => {
    const teclas = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); setBuscando((b: Modo) => (b ? false : 'teclado')) }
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
    // las vistas sin pelea apagan el radar de la lona y el dorado; cara a cara y perfil lo vuelven a encender
    if (!['pelea', 'proxima', 'comparar', 'peleador'].includes(ruta.vista)) mostrarPelea(null, null, false)
    if (ruta.vista === 'inicio') lenis?.start()
  }, [ruta])

  const detalle = ruta.vista !== 'inicio'
  const props = { base, extra, indice }
  return (
    <>
      <a className="enlace-salto" href="#contenido" onClick={(e) => { e.preventDefault(); document.getElementById('contenido')?.focus() }}>Saltar al contenido</a>
      <Suspense fallback={null}><Arena quieta={detalle} pausada={!detalle && heroe} /></Suspense>
      <div className="velo" data-on={detalle} />
      <div className="grano" aria-hidden="true" />
      <Lateral {...props} ruta={ruta} buscar={() => setBuscando('puntero')} elegir={(cb, ramaDe) => setBuscando({ alElegir: cb, ramaDe })} />
      <header className="barra" data-solida={detalle || solida}>
        <a className="marca" href="#/"><i aria-hidden="true" />Arena<small>Cartel y datos</small></a>
        <nav aria-label="Herramientas">
          <Accesibilidad />
          <Boton onClick={() => setBuscando('puntero')} atajo="Ctrl K" aria-haspopup="dialog">Buscar</Boton>
        </nav>
      </header>
      <main id="contenido" tabIndex={-1}>
        {error ? (
          <section className="detalle">
            <EstadoVacio
              titulo="No se pudieron leer los datos"
              detalle={`${error}. Revisa que existan los archivos JSON en public/datos.`}
              accion={{ rotulo: 'Reintentar carga', onClick: () => location.reload() }}
            />
          </section>
        ) : ruta.vista === 'inicio' ? (
          <Inicio {...props} alHeroe={setHeroe} />
        ) : ruta.vista === 'carteleras' ? (
          <Carteleras {...props} />
        ) : ruta.vista === 'peleadores' ? (
          <Peleadores {...props} />
        ) : ruta.vista === 'rankings' ? (
          <Rankings {...props} />
        ) : ruta.vista === 'historial' ? (
          <Historial {...props} />
        ) : ruta.vista === 'parlay' ? (
          <Parlay extra={extra} e={ruta.e} />
        ) : ruta.vista === 'peleador' ? (
          <Perfil base={base} id={ruta.id} indice={indice} extra={extra} />
        ) : (
          <CaraACara {...props} ruta={ruta as Extract<Ruta, { vista: 'pelea' | 'proxima' | 'comparar' }>} />
        )}
      </main>
      {buscando && (
        <Buscador
          evento={base?.evento ?? null} peleadores={base?.peleadores ?? null} cerrar={() => setBuscando(false)}
          instantaneo={buscando === 'teclado'}
          ramaDe={typeof buscando === 'object' ? buscando.ramaDe : undefined}
          alElegir={typeof buscando === 'object' ? (g) => { buscando.alElegir(g); setBuscando(false) } : undefined}
        />
      )}
    </>
  )
}
