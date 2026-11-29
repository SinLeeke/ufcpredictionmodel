import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { PerformanceMonitor } from '@react-three/drei'
import { useMemo, useRef, useState } from 'react'
import * as THREE from 'three'
import { campo, movil, movimientoReducido } from './estado'

// Todo en píxeles CSS del viewport: así las partículas pueden aterrizar en el rectángulo
// exacto de un elemento del DOM, sin traducir entre mundo 3D y pantalla.
const vertex = /* glsl */ `
  attribute float aH;    // posición en la línea de fuerza y en la barra (0..1)
  attribute float aV;    // posición vertical dentro de la barra (0..1)
  attribute float aLine; // qué línea de fuerza (-1..1)
  attribute float aSeed;
  uniform vec2 uRes;
  uniform float uTime, uP, uOrden, uTenue, uMov, uDpr, uTam;
  uniform vec4 uRect;
  uniform vec2 uMouse;
  varying float vLado;
  varying float vAlfa;

  void main() {
    float h = aH + 0.012 * sin(uTime * 0.6 + aSeed * 6.2831) * uMov;
    vec2 polo1 = vec2(uRes.x * 0.14, uRes.y * 0.58);
    vec2 polo2 = vec2(uRes.x * 0.86, uRes.y * 0.58);
    float arco = sin(3.14159 * clamp(h, 0.0, 1.0));
    vec2 libre = mix(polo1, polo2, h);
    libre.y += aLine * arco * uRes.y * 0.38;
    libre.y += sin(uTime * 0.45 + h * 11.0 + aLine * 4.0) * 7.0 * uMov * arco;
    libre.x += cos(uTime * 0.3 + aSeed * 40.0) * 4.0 * uMov;

    // la frontera roja/azul queda en uP tanto en el campo como en la barra
    float lado = step(uP, aH);
    float hueco = mix(-1.5, 1.5, lado);
    vec2 barra = vec2(uRect.x + aH * uRect.z + hueco, uRect.y + aV * uRect.w);

    // llegada escalonada: cada partícula se ordena con su propio retraso
    float o = clamp(uOrden * 1.5 - aSeed * 0.5, 0.0, 1.0);
    o = o * o * (3.0 - 2.0 * o);
    vec2 pos = mix(libre, barra, o);

    // el cursor aparta las partículas como un imán; menos cuando ya están ordenadas
    vec2 d = pos - uMouse;
    float dist = length(d);
    float radio = 130.0;
    pos += normalize(d + 0.0001) * max(radio - dist, 0.0) * 0.55 * (1.0 - o * 0.85);

    vec2 clip = pos / uRes * 2.0 - 1.0;
    gl_Position = vec4(clip.x, -clip.y, 0.0, 1.0);
    gl_PointSize = uTam * uDpr * mix(1.0, 1.15, o);
    vLado = lado;
    vAlfa = mix(0.78, 0.16, uTenue) * mix(0.55 + 0.45 * arco, 1.0, o);
  }
`

const fragment = /* glsl */ `
  uniform vec3 uRojo, uAzul;
  varying float vLado;
  varying float vAlfa;
  void main() {
    vec2 c = gl_PointCoord - 0.5;
    if (dot(c, c) > 0.25) discard;
    gl_FragColor = vec4(mix(uRojo, uAzul, vLado), vAlfa);
  }
`

function Particulas({ n }: { n: number }) {
  const mat = useRef<THREE.ShaderMaterial>(null)
  const { size, gl } = useThree()
  const reducido = useMemo(movimientoReducido, [])

  const geo = useMemo(() => {
    const g = new THREE.BufferGeometry()
    const h = new Float32Array(n), v = new Float32Array(n), line = new Float32Array(n), seed = new Float32Array(n)
    for (let i = 0; i < n; i++) {
      h[i] = (i + Math.random()) / n
      v[i] = Math.random()
      // 13 líneas de fuerza por lado, más juntas cerca del eje, con un poco de grano
      const k = Math.floor(Math.random() * 13)
      line[i] = (Math.random() < 0.5 ? -1 : 1) * (Math.pow((k + 0.6) / 13, 1.35) + (Math.random() - 0.5) * 0.018)
      seed[i] = Math.random()
    }
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3))
    g.setAttribute('aH', new THREE.BufferAttribute(h, 1))
    g.setAttribute('aV', new THREE.BufferAttribute(v, 1))
    g.setAttribute('aLine', new THREE.BufferAttribute(line, 1))
    g.setAttribute('aSeed', new THREE.BufferAttribute(seed, 1))
    return g
  }, [n])

  const uniforms = useMemo(
    () => ({
      uRes: { value: new THREE.Vector2(1, 1) },
      uTime: { value: 0 },
      uP: { value: campo.p },
      uOrden: { value: reducido ? 1 : 0 },
      uTenue: { value: campo.tenue },
      uMov: { value: reducido ? 0 : 1 },
      uDpr: { value: 1 },
      uTam: { value: 2.1 },
      uRect: { value: new THREE.Vector4(0, -100, 1, 1) },
      uMouse: { value: new THREE.Vector2(-9999, -9999) },
      uRojo: { value: new THREE.Color('#E1382D') },
      uAzul: { value: new THREE.Color('#2152E3') },
    }),
    [reducido],
  )

  useFrame((_, dt) => {
    // R3F copia el objeto uniforms al material: hay que escribir en el del material, no en el memo
    if (!mat.current) return
    const u = mat.current.uniforms as typeof uniforms
    const k = reducido ? 1 : 1 - Math.exp(-dt * 6) // amortiguado: los cambios de vista se ven fluir
    u.uTime.value += dt
    u.uRes.value.set(size.width, size.height)
    u.uDpr.value = gl.getPixelRatio()
    u.uP.value += (campo.p - u.uP.value) * k
    // sin ancla no hay barra donde aterrizar: el campo queda libre
    const meta = campo.ancla ? (reducido ? Math.max(campo.orden, 1) : campo.orden) : 0
    u.uOrden.value += (meta - u.uOrden.value) * (reducido ? 1 : 1 - Math.exp(-dt * 4))
    u.uTenue.value += (campo.tenue - u.uTenue.value) * k
    if (campo.ancla) {
      const r = campo.ancla.getBoundingClientRect()
      u.uRect.value.set(r.left, r.top, r.width, r.height)
    }
    const m = u.uMouse.value
    m.x += (campo.mouse.x - m.x) * (1 - Math.exp(-dt * 10))
    m.y += (campo.mouse.y - m.y) * (1 - Math.exp(-dt * 10))
  })

  return (
    <points geometry={geo} frustumCulled={false}>
      <shaderMaterial ref={mat} vertexShader={vertex} fragmentShader={fragment} uniforms={uniforms} transparent depthTest={false} depthWrite={false} />
    </points>
  )
}

export default function Campo() {
  const liviano = useMemo(movil, [])
  const [n, setN] = useState(liviano ? 3600 : 14000)
  return (
    <Canvas
      className="campo"
      aria-hidden="true"
      dpr={liviano ? 1 : [1, 1.75]}
      gl={{ alpha: true, antialias: false, powerPreference: 'low-power' }}
      onCreated={() => document.documentElement.classList.add('con-webgl')}
      style={{ position: 'fixed', inset: 0, pointerEvents: 'none' }}
    >
      {/* si el equipo no da, se baja la densidad en vez de perder cuadros */}
      <PerformanceMonitor onDecline={() => setN((x) => Math.max(2400, Math.round(x * 0.6)))} />
      <Particulas key={n} n={n} />
    </Canvas>
  )
}
