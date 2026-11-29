import gsap from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import Lenis from 'lenis'

gsap.registerPlugin(ScrollTrigger)

export const reducido = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches
export const tactil = () => window.matchMedia('(pointer: coarse)').matches

// Curvas de la casa: la "prensa" entra rápido y asienta suave.
export const PRENSA = 'expo.out'
export const ASIENTA = 'power3.out'

let lenis: Lenis | null = null
export function iniciarScroll() {
  if (reducido() || lenis) return
  lenis = new Lenis({ lerp: 0.11, wheelMultiplier: 0.9 })
  lenis.on('scroll', ScrollTrigger.update)
  gsap.ticker.add((t) => lenis?.raf(t * 1000))
  gsap.ticker.lagSmoothing(0)
}
export function irArriba(y = 0) {
  if (lenis) lenis.scrollTo(y, { immediate: true, force: true })
  else window.scrollTo(0, y)
}
export const pausarScroll = (si: boolean) => (si ? lenis?.stop() : lenis?.start())

// Ejecuta `fn` una vez cuando el elemento entra en pantalla. Con movimiento reducido, de inmediato.
export function alAparecer(el: Element, fn: () => void, margen = '0px 0px -4% 0px') {
  if (reducido()) { fn(); return () => {} }
  const io = new IntersectionObserver((es) => {
    if (es.some((e) => e.isIntersecting)) { io.disconnect(); fn() }
  }, { rootMargin: margen })
  io.observe(el)
  return () => io.disconnect()
}

export { gsap, ScrollTrigger }
