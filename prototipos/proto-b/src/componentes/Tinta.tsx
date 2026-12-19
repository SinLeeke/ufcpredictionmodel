import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { PerformanceMonitor } from '@react-three/drei'
import { useEffect, useMemo, useRef, useState } from 'react'
import * as THREE from 'three'
import { reducido, tactil } from '../movimiento'

// Una línea del afiche. `plancha` decide en qué tinta se imprime: rosa (esquina A), tinta (esquina B) o ambas (sobreimpresión).
export type Linea = { texto: string; plancha: 'rosa' | 'tinta' | 'ambas'; alto: number; alinear: 'izq' | 'der' }

const vertex = /* glsl */ `
varying vec2 vUv;
void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }`

// Semitono a dos planchas (15° y 75°, como en serigrafía). El cursor corre la tinta: deforma el muestreo y engorda los
// puntos cerca; la velocidad y el scroll descuadran el registro entre planchas. Colores en sRGB directo (sin gestión).
const fragment = /* glsl */ `
uniform sampler2D uTex;
uniform vec2 uRes, uMouse;
uniform float uVel, uScroll, uTime, uCell, uIntro;
uniform vec3 uPapel, uRosa, uTinta;
varying vec2 vUv;
float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
}
mat2 rot(float a) { float c = cos(a), s = sin(a); return mat2(c, -s, s, c); }
float plancha(vec2 px, float ang, vec2 off, bool rosa, float cell, float spread) {
  vec2 q = rot(ang) * px / cell;
  vec2 centro = rot(-ang) * ((floor(q) + 0.5) * cell);
  // Cobertura promediada en la celda (mipmap): da el tamaño del punto, como una trama real.
  vec4 t = texture2D(uTex, (centro + off) / uRes, log2(cell) - 0.5);
  float cob = rosa ? t.r : t.g;
  float d = length(fract(q) - 0.5);
  float r = sqrt(cob) * 0.8 * uIntro + spread * step(0.02, cob + spread * 2.0);
  float aspereza = (noise(px * 0.45) - 0.5) * 0.09;
  return 1.0 - smoothstep(r - 0.05 + aspereza, r + 0.05 + aspereza, d);
}
void main() {
  vec2 px = vUv * uRes;
  vec2 m = uMouse * uRes;
  float radio = uRes.y * 0.17;
  float dist = length(px - m);
  float infl = exp(-dist * dist / (2.0 * radio * radio));
  vec2 n = vec2(noise(px * 0.005 + uTime * 0.18), noise(px * 0.005 + 7.3 - uTime * 0.14)) - 0.5;
  vec2 corrida = n * infl * (50.0 + 320.0 * uVel) * (uRes.y / 900.0);
  float registro = (3.0 + uScroll * 70.0 + uVel * 26.0 + (1.0 - uIntro) * 90.0) * (uRes.y / 900.0);
  vec2 dir = normalize(vec2(0.85, 0.5) + (uMouse - 0.5) * 1.6);
  float cell = uCell * (1.0 + uScroll * 2.2);
  float spread = infl * (0.10 + uVel * 0.35);
  float a = plancha(px, 0.2618, corrida + dir * registro, true, cell, spread);
  float b = plancha(px, 1.309, corrida * 0.6 - dir * registro, false, cell, spread);
  vec3 col = uPapel * mix(vec3(1.0), uRosa, a) * mix(vec3(1.0), uTinta, b * 0.96);
  // Grano del papel: fijo, no parpadea.
  col += (hash(floor(px)) - 0.5) * 0.045 + (noise(px * 0.02) - 0.5) * 0.03;
  gl_FragColor = vec4(col, 1.0);
}`

const hex = (h: string) => new THREE.Vector3(...[1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255))

// Compone el afiche en un canvas 2D: R = plancha rosa, G = plancha tinta. "ambas" pinta amarillo (R+G).
function componer(lineas: Linea[], w: number, h: number, dpr: number) {
  const c = document.createElement('canvas')
  c.width = w; c.height = h
  const ctx = c.getContext('2d')!
  ctx.fillStyle = '#000'; ctx.fillRect(0, 0, w, h)
  const movil = w / dpr < 700
  const padX = (movil ? 16 : 40) * dpr, arriba = (movil ? 92 : 104) * dpr, abajo = (movil ? 150 : 132) * dpr
  const anchoUtil = w - padX * 2, altoUtil = h - arriba - abajo
  const total = lineas.reduce((s, l) => s + l.alto, 0)
  const gap = altoUtil * 0.025
  const escalaAlto = (altoUtil - gap * (lineas.length - 1)) / total
  let y = arriba
  for (const l of lineas) {
    const tope = l.alto * escalaAlto
    ctx.font = `800 condensed 100px "Anybody Variable"`
    const m = ctx.measureText(l.texto)
    const capRel = (m.actualBoundingBoxAscent + m.actualBoundingBoxDescent) / 100
    // Lo que manda es el menor: llenar el ancho o el alto asignado a la línea.
    const size = Math.min((anchoUtil / m.width) * 100, tope / capRel)
    ctx.font = `800 condensed ${size}px "Anybody Variable"`
    const mm = ctx.measureText(l.texto)
    const x = l.alinear === 'izq' ? padX : w - padX - mm.width
    ctx.fillStyle = l.plancha === 'rosa' ? '#f00' : l.plancha === 'tinta' ? '#0f0' : '#ff0'
    ctx.fillText(l.texto, x, y + mm.actualBoundingBoxAscent)
    y += tope + gap
  }
  return c
}

const raton = { x: 0.62, y: 0.45, tx: 0.62, ty: 0.45, vel: 0, ultimo: 0 }
function escucharRaton() {
  const mover = (e: PointerEvent) => {
    const nx = e.clientX / innerWidth, ny = 1 - e.clientY / innerHeight
    raton.vel = Math.min(1.5, raton.vel + Math.hypot(nx - raton.tx, ny - raton.ty) * 6)
    raton.tx = nx; raton.ty = ny; raton.ultimo = performance.now()
  }
  addEventListener('pointermove', mover, { passive: true })
  return () => removeEventListener('pointermove', mover)
}

function Plano({ lineas, alListo }: { lineas: Linea[]; alListo: () => void }) {
  const { size, gl, invalidate } = useThree()
  const quieto = reducido(), movil = tactil()
  const mat = useMemo(() => new THREE.ShaderMaterial({
    vertexShader: vertex, fragmentShader: fragment, depthTest: false, depthWrite: false,
    uniforms: {
      uTex: { value: null }, uRes: { value: new THREE.Vector2(1, 1) }, uMouse: { value: new THREE.Vector2(0.62, 0.45) },
      uVel: { value: 0 }, uScroll: { value: 0 }, uTime: { value: 0 }, uIntro: { value: quieto ? 1 : 0 },
      uCell: { value: 6 }, uPapel: { value: hex('#EDE6D6') }, uRosa: { value: hex('#FF4FA3') }, uTinta: { value: hex('#1E2B5E') },
    },
  }), [quieto])
  const tex = useRef<THREE.CanvasTexture | null>(null)
  const listo = useRef(false)

  useEffect(() => escucharRaton(), [])
  useEffect(() => {
    let vivo = true
    const dpr = gl.getPixelRatio()
    const w = Math.round(size.width * dpr), h = Math.round(size.height * dpr)
    document.fonts.load('800 100px "Anybody Variable"').then(() => {
      if (!vivo) return
      // Textura nueva en cada tamaño: WebGL2 reserva la textura inmutable y no acepta cambiar sus dimensiones.
      tex.current?.dispose()
      const t = new THREE.CanvasTexture(componer(lineas, w, h, dpr))
      t.minFilter = THREE.LinearMipmapLinearFilter
      tex.current = t
      mat.uniforms.uTex.value = t
      mat.uniforms.uRes.value.set(w, h)
      mat.uniforms.uCell.value = (movil ? 4 : 6) * dpr
      invalidate()
      if (!listo.current) { listo.current = true; alListo() }
    })
    return () => { vivo = false }
  }, [size.width, size.height, lineas, gl, mat, movil, invalidate, alListo])
  useEffect(() => () => { tex.current?.dispose(); mat.dispose() }, [mat])

  useFrame((st, dt) => {
    const u = mat.uniforms
    if (quieto) return
    const t = st.clock.elapsedTime
    if (listo.current) u.uIntro.value = Math.min(1, u.uIntro.value + dt / 1.6)
    // En pantallas táctiles sin toque reciente, el "cursor" deriva solo para que la tinta siga viva.
    if (movil && performance.now() - raton.ultimo > 2500) {
      raton.tx = 0.5 + 0.3 * Math.sin(t * 0.35); raton.ty = 0.55 + 0.22 * Math.cos(t * 0.27); raton.vel = Math.max(raton.vel, 0.04)
    }
    const k = 1 - Math.exp(-dt * 7)
    raton.x += (raton.tx - raton.x) * k; raton.y += (raton.ty - raton.y) * k
    raton.vel *= Math.exp(-dt * 2.2)
    u.uMouse.value.set(raton.x, raton.y)
    u.uVel.value += (raton.vel - u.uVel.value) * k
    u.uScroll.value += (Math.min(1.2, scrollY / innerHeight) - u.uScroll.value) * k
    u.uTime.value = t
  })
  return (
    <mesh frustumCulled={false} material={mat}>
      <planeGeometry args={[2, 2]} />
    </mesh>
  )
}

export default function Tinta({ lineas, activo, alListo }: { lineas: Linea[]; activo: boolean; alListo: () => void }) {
  const quieto = reducido()
  const [dpr, setDpr] = useState(Math.min(tactil() ? 2 : 1.75, devicePixelRatio))
  return (
    <Canvas
      className="tinta"
      dpr={dpr}
      gl={{ antialias: false, alpha: false, powerPreference: 'high-performance' }}
      flat linear
      frameloop={activo && !quieto ? 'always' : 'demand'}
      aria-hidden="true"
    >
      {/* Si el equipo no sostiene los cuadros, baja a 1x: la trama se ve igual de gruesa, cuesta la mitad. */}
      <PerformanceMonitor onDecline={() => setDpr(1)} />
      <Plano lineas={lineas} alListo={alListo} />
    </Canvas>
  )
}
