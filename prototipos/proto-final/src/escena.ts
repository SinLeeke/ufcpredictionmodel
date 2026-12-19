// Estado mutable que comparten el DOM y la escena 3D. Va fuera de React a propósito:
// el scroll y el cursor cambian 60 veces por segundo y un setState por frame re-renderizaría todo.
export const escena = {
  progreso: 0, // 0 = techo de la arena, 1 = altura de la jaula
  cursor: { x: 0, y: 0 }, // -1..1
  modo: 'portada' as 'portada' | 'cartelera' | 'detalle',
  probRoja: 0.5, // pelea "encendida" en este momento
  energia: 0, // 0..1, cuánto se encienden las luces de esquina
  avance: 0, // 0..1 recorrido de la cartelera: la cámara entra a la jaula
  titulo: false, // pelea por campeonato en pantalla: luces doradas
  radar: { a: null as (number | null)[] | null, b: null as (number | null)[] | null, v: 0 }, // el octágono de datos de la lona
  repintar: () => {}, // la arena lo reemplaza por invalidate(): este archivo no importa three
}

// Cambia la pelea que manda en la arena (luces y radar de la lona).
export function mostrarPelea(a: (number | null)[] | null, b: (number | null)[] | null, titulo: boolean, probRoja = 0.5) {
  if (escena.radar.a !== a || escena.radar.b !== b) escena.radar = { a, b, v: escena.radar.v + 1 }
  escena.titulo = titulo
  escena.probRoja = probRoja
  escena.repintar()
}

const mq = (q: string) => typeof window !== 'undefined' && window.matchMedia(q).matches
const mqlReducido = typeof window !== 'undefined' ? window.matchMedia('(prefers-reduced-motion: reduce)') : null

export let movimientoReducido = mqlReducido?.matches ?? false
export const esMovimientoReducido = () => mqlReducido?.matches ?? movimientoReducido

mqlReducido?.addEventListener('change', (e) => {
  movimientoReducido = e.matches
  escena.repintar()
})

// Escena liviana: móvil o equipos con pocos núcleos. Sin conos volumétricos ni grano.
export const liviano = mq('(max-width: 767px)') || (navigator.hardwareConcurrency ?? 8) <= 4
