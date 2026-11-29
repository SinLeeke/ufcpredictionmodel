import { Component, lazy, Suspense, useEffect, useState, type ReactNode } from 'react'
import { cargarDatos, type Datos } from './datos'
import { enlace, useRuta } from './nav'
import { campo } from './campo/estado'
import Buscador from './Buscador'
import Portada from './vistas/Portada'
import Cartelera from './vistas/Cartelera'
import CaraACara from './vistas/CaraACara'
import Perfil from './vistas/Perfil'

const Campo = lazy(() => import('./campo/Campo'))

// Sin WebGL la página sigue entera: las barras del DOM se pintan sólidas (ver .con-webgl en CSS).
class SinWebgl extends Component<{ children: ReactNode }, { error: boolean }> {
  state = { error: false }
  static getDerivedStateFromError() { return { error: true } }
  render() { return this.state.error ? null : this.props.children }
}

export default function App() {
  const ruta = useRuta()
  const [datos, setDatos] = useState<Datos | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [busca, setBusca] = useState(false)

  useEffect(() => { cargarDatos().then(setDatos, (e) => setError(String(e))) }, [])

  useEffect(() => {
    const tecla = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); setBusca((b) => !b) }
    }
    const mover = (e: PointerEvent) => { if (e.pointerType === 'mouse') { campo.mouse.x = e.clientX; campo.mouse.y = e.clientY } }
    const salir = () => { campo.mouse.x = campo.mouse.y = -9999 }
    window.addEventListener('keydown', tecla)
    window.addEventListener('pointermove', mover, { passive: true })
    document.addEventListener('pointerleave', salir)
    return () => {
      window.removeEventListener('keydown', tecla)
      window.removeEventListener('pointermove', mover)
      document.removeEventListener('pointerleave', salir)
    }
  }, [])

  const [, seccion, param] = ruta.split('/')
  let vista: ReactNode = null
  if (datos) {
    if (seccion === 'cartelera') vista = <Cartelera datos={datos} />
    else if (seccion === 'pelea') vista = <CaraACara datos={datos} indice={Number(param)} />
    else if (seccion === 'peleador') vista = <Perfil datos={datos} id={param} />
    else vista = <Portada datos={datos} />
  }

  return (
    <>
      <SinWebgl><Suspense fallback={null}><Campo /></Suspense></SinWebgl>
      <div className="app">
        <a className="saltar" href="#contenido">Saltar al contenido</a>
        <header className="cab">
          <a className="marca" {...enlace('/')}>
            <b>TELEMETRÍA</b>
            <span className="mono">estimaciones de pelea</span>
          </a>
          <nav aria-label="Principal">
            <a className="navlink" {...enlace('/cartelera')} aria-current={seccion === 'cartelera' ? 'page' : undefined}>Cartelera</a>
            <button type="button" className="btn btn-fant btn-busca" onClick={() => setBusca(true)} aria-label="Buscar (Ctrl K)">
              <span className="etq">
                <svg width="15" height="15" viewBox="0 0 18 18" aria-hidden="true"><circle cx="7.5" cy="7.5" r="5.5" fill="none" stroke="currentColor" strokeWidth="2" /><path d="M11.8 11.8L16 16" stroke="currentColor" strokeWidth="2" /></svg>
                <span className="solo-ancho">Buscar</span>
                <kbd className="tecla solo-ancho">Ctrl K</kbd>
              </span>
            </button>
          </nav>
        </header>
        <main id="contenido">
          {error && <p className="aviso">No se pudieron leer los datos ({error}).</p>}
          {!datos && !error && <div className="pre" aria-busy="true" />}
          {vista}
        </main>
        <footer className="pie">
          <p className="mono">Cómo leer esto</p>
          <p>
            Son estimaciones de un modelo estadístico entrenado con peleas pasadas, mezcladas con la lectura del mercado. En
            validación temporal acierta entre 66 y 69 % de las peleas y no le gana al mercado. Sirven para entender una pelea,
            no para apostar.
          </p>
          <p className="mono">Datos: UFCStats, Kaggle y BestFightOdds hasta el 28 mar 2026. Sin fotos ni marcas oficiales.</p>
        </footer>
      </div>
      {datos && <Buscador datos={datos} abierto={busca} cerrar={() => setBusca(false)} />}
    </>
  )
}
