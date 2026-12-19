// Estado del campo compartido entre las vistas y el lienzo WebGL.
// Es un objeto mutable a propósito: se lee en cada cuadro y no debe provocar renders de React.
export const campo = {
  p: 0.5, // probabilidad de la esquina roja que el campo muestra
  orden: 0, // 0 = campo libre entre los polos, 1 = ordenado dentro de la barra
  tenue: 0, // 0 = protagonista (portada), 1 = casi invisible detrás del contenido
  ancla: null as HTMLElement | null, // rectángulo real del DOM donde aterrizan las partículas
  mouse: { x: -9999, y: -9999 },
}

export const movil = () => window.matchMedia('(max-width: 720px), (pointer: coarse)').matches
export const movimientoReducido = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches
