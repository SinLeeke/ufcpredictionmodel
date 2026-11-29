// Estado mutable que comparten el DOM y la escena 3D. Va fuera de React a propósito:
// el scroll y el cursor cambian 60 veces por segundo y un setState por frame re-renderizaría todo.
export const escena = {
  progreso: 0, // 0 = techo de la arena, 1 = altura de la jaula
  cursor: { x: 0, y: 0 }, // -1..1
  modo: 'portada' as 'portada' | 'cartelera' | 'detalle',
  probRoja: 0.5, // pelea "encendida" en este momento
  energia: 0, // 0..1, cuánto se encienden las luces de esquina
  avance: 0, // 0..1 recorrido de la cartelera: la cámara entra a la jaula
}

const mq = (q: string) => typeof window !== 'undefined' && window.matchMedia(q).matches

export const movimientoReducido = mq('(prefers-reduced-motion: reduce)')
// Escena liviana: móvil o equipos con pocos núcleos. Sin conos volumétricos ni grano.
export const liviano = mq('(max-width: 767px)') || (navigator.hardwareConcurrency ?? 8) <= 4
