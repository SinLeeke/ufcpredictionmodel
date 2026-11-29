import { useCallback, useEffect, useRef, useState } from 'react'
import { flushSync } from 'react-dom'
import { cargarEvento, cargarPeleadores, nombreDe, type Evento, type Peleador } from './datos'
import { iniciarScroll, irArriba } from './movimiento'
import Portada from './componentes/Portada'
import CaraACara from './componentes/CaraACara'
import Perfil from './componentes/Perfil'
import Buscador from './componentes/Buscador'

export type Ruta = { vista: 'portada' } | { vista: 'pelea'; i: number } | { vista: 'peleador'; id: string }
function leer(hash: string): Ruta {
  const [, vista, arg] = hash.replace(/^#/, '').split('/')
  if (vista === 'pelea' && arg && !isNaN(+arg)) return { vista, i: +arg }
  if (vista === 'peleador' && arg) return { vista, id: decodeURIComponent(arg) }
  return { vista: 'portada' }
}
const clave = (r: Ruta) => (r.vista === 'pelea' ? `p${r.i}` : r.vista === 'peleador' ? `f${r.id}` : 'portada')

export default function App() {
  const [ruta, setRuta] = useState<Ruta>(() => leer(location.hash))
  const [evento, setEvento] = useState<Evento | null>(null)
  const [peleadores, setPeleadores] = useState<Map<string, Peleador> | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [buscando, setBuscando] = useState(false)
  const actual = useRef(ruta)
  const scrolls = useRef(new Map<string, number>())

  useEffect(() => {
    iniciarScroll()
    Promise.all([cargarEvento(), cargarPeleadores()])
      .then(([e, p]) => { setEvento(e); setPeleadores(p) })
      .catch((e: Error) => setError(e.message))
  }, [])

  // Cada cambio de vista pasa por una View Transition: los nombres con el mismo view-transition-name viajan
  // de la fila al titular. La posición de scroll de cada vista se guarda para volver al mismo punto.
  useEffect(() => {
    const cambiar = () => {
      const nueva = leer(location.hash)
      scrolls.current.set(clave(actual.current), scrollY)
      const aplicar = () => {
        flushSync(() => setRuta(nueva))
        actual.current = nueva
        irArriba(scrolls.current.get(clave(nueva)) ?? 0)
      }
      if (document.startViewTransition) document.startViewTransition(aplicar)
      else aplicar()
    }
    addEventListener('hashchange', cambiar)
    return () => removeEventListener('hashchange', cambiar)
  }, [])

  // Título por vista: lo que se comparte o queda en el historial dice qué pelea o peleador es.
  useEffect(() => {
    const p = ruta.vista === 'pelea' ? evento?.peleas[ruta.i] : null
    document.title = p ? `${nombreDe(peleadores, p.id_a)} vs ${nombreDe(peleadores, p.id_b)} — Tinta`
      : ruta.vista === 'peleador' ? `${nombreDe(peleadores, ruta.id)} — Tinta`
        : evento ? `${evento.nombre} — Tinta` : 'Tinta — pronósticos de peleas'
  }, [ruta, evento, peleadores])

  useEffect(() => {
    const tecla = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); setBuscando((b) => !b) }
    }
    addEventListener('keydown', tecla)
    return () => removeEventListener('keydown', tecla)
  }, [])
  const cerrarBuscador = useCallback(() => setBuscando(false), [])

  return (
    <>
      <a className="saltar" href="#contenido">Saltar al contenido</a>
      <header className="cabecera">
        <a className="marca" href="#/" aria-label="Tinta, volver a la cartelera">
          <span className="marca__punto" aria-hidden="true" />TINTA
          <span className="marca__bajada">pronósticos de peleas</span>
        </a>
        <button type="button" className="boton boton--buscar" onClick={() => setBuscando(true)} aria-haspopup="dialog">
          <span className="boton__pila"><span className="boton__texto">
            <svg viewBox="0 0 16 16" width="15" height="15" aria-hidden="true"><circle cx="6.5" cy="6.5" r="4.8" fill="none" stroke="currentColor" strokeWidth="2" /><path d="M10 10l4.5 4.5" stroke="currentColor" strokeWidth="2" /></svg>
            Buscar<kbd>Ctrl K</kbd>
          </span></span>
        </button>
      </header>

      <div id="contenido">
        {error && <p className="error" role="alert">No se pudieron cargar los datos ({error}). Recarga la página.</p>}
        <Portada evento={evento} peleadores={peleadores} visible={ruta.vista === 'portada'} />
        {ruta.vista === 'pelea' && <CaraACara evento={evento} peleadores={peleadores} i={ruta.i} key={ruta.i} />}
        {ruta.vista === 'peleador' && <Perfil evento={evento} peleadores={peleadores} id={ruta.id} key={ruta.id} />}
      </div>

      <Buscador abierto={buscando} alCerrar={cerrarBuscador} evento={evento} />
    </>
  )
}
