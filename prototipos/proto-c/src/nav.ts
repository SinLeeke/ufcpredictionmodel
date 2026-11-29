import { useSyncExternalStore, type MouseEvent } from 'react'
import { flushSync } from 'react-dom'
import { movimientoReducido } from './campo/estado'

// Rutas por hash (#/cartelera, #/pelea/3, #/peleador/joe-pyfer): sirven en cualquier hosting estático.
const leer = () => location.hash.replace(/^#/, '') || '/'
let ruta = leer()
const oyentes = new Set<() => void>()
const avisar = () => oyentes.forEach((f) => f())

function aplicar(nueva: string, empujar: boolean) {
  const cambiar = () => {
    if (empujar) history.pushState(null, '', '#' + nueva)
    ruta = nueva
    flushSync(avisar)
    window.scrollTo(0, 0)
  }
  // La API de View Transitions hace que la fila crezca hasta el detalle; sin ella, cambio directo.
  if (!document.startViewTransition) return cambiar()
  document.documentElement.dataset.vt = movimientoReducido() ? 'suave' : 'completa'
  document.startViewTransition(cambiar)
}

window.addEventListener('popstate', () => aplicar(leer(), false))

export const ir = (nueva: string) => nueva !== ruta && aplicar(nueva, true)
export const useRuta = () => useSyncExternalStore((f) => (oyentes.add(f), () => oyentes.delete(f)), () => ruta)

/** onClick para <a href="#/..."> que navega con transición en vez de saltar. */
export const enlace = (destino: string) => ({
  href: '#' + destino,
  onClick: (e: MouseEvent) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return
    e.preventDefault()
    ir(destino)
  },
})
