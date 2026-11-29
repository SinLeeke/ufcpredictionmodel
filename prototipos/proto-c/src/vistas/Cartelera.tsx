import { useLayoutEffect, useRef } from 'react'
import gsap from 'gsap'
import { fecha, type Datos } from '../datos'
import { movimientoReducido } from '../campo/estado'
import { useEspera } from '../ui'
import { useCampo } from './comun'
import { FilaPelea } from './piezas'

export default function Cartelera({ datos }: { datos: Datos }) {
  const ev = datos.evento
  const listo = useEspera('cartelera')
  const lista = useRef<HTMLOListElement>(null)
  useCampo(ev.peleas[ev.peleas.length - 1].probabilidades.mezcla.a, { tenue: 0.9 })

  // las filas entran escalonadas una sola vez; los esqueletos ya ocupan su lugar exacto
  useLayoutEffect(() => {
    if (movimientoReducido() || !lista.current) return
    const tw = gsap.from(lista.current.children, { opacity: 0, y: 14, duration: 0.6, ease: 'expo.out', stagger: 0.035 })
    return () => void tw.kill()
  }, [])

  // de la estelar hacia la apertura, como se lee una cartelera
  const orden = ev.peleas.map((_, i) => i).reverse()
  return (
    <div className="vista cartelera">
      <header className="vista-cab">
        <p className="mono">{fecha(ev.fecha)}{ev.lugar ? ` · ${ev.lugar}` : ''}</p>
        <h1 className="tit vista-tit">{ev.nombre.replace(/^UFC Fight Night:\s*/, '')}</h1>
        <p className="vista-baj">
          {ev.peleas.length} peleas con estimación. La cifra es la mezcla de modelo y mercado; la marca hueca es el modelo,
          la llena el mercado, y Δ es la distancia entre ambos.
        </p>
      </header>
      <ol ref={lista} className="filas" aria-busy={!listo}>
        {orden.map((i) => <FilaPelea key={i} datos={datos} i={i} cargando={!listo} />)}
      </ol>
    </div>
  )
}
