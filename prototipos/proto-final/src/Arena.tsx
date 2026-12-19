import { Canvas, invalidate, useFrame, useThree } from '@react-three/fiber'
import { SpotLight } from '@react-three/drei'
import { useEffect, useMemo, useRef, useState } from 'react'
import * as THREE from 'three'
import { escena, liviano, movimientoReducido } from './escena'

const R = 6 // radio de la jaula
const OCTO = Array.from({ length: 8 }, (_, k) => (k * Math.PI) / 4)
const ROJA = new THREE.Color('#e03124')
const AZUL = new THREE.Color('#2568ef')
const ORO = new THREE.Color('#e2b23b')

// Escala: R = 6 unidades para 15 pies de radio (jaula de 30 pies), o sea 1 unidad ≈ 0,76 m.
// Reja de 1,8 m ≈ 2,37 unidades; plataforma elevada ≈ 1,2 m ≈ 1,6 unidades.
const ALTO = 2.37
const PLATAFORMA = 1.6
const BORDE = 0.9 // lona que sobresale por fuera de la reja, la que se ve desde la grada

// Texturas dibujadas en canvas: cero descargas, cero assets que versionar.
function octagono(g: CanvasRenderingContext2D, cx: number, cy: number, r: number, giro = 0) {
  g.beginPath()
  OCTO.forEach((a, i) => {
    const x = cx + r * Math.cos(a + giro), y = cy + r * Math.sin(a + giro)
    i ? g.lineTo(x, y) : g.moveTo(x, y)
  })
  g.closePath()
}

// Las letras de la app vieja (webui/static/index.html:34): "UFC" en hueso y "PREDICTOR" en rojo de regla,
// sin el glifo. Van sobre una placa oscura para que se lean en una lona clara, como un panel impreso.
function logo(g: CanvasRenderingContext2D, x: number, y: number, alto: number, giro: number) {
  g.save()
  g.translate(x, y)
  g.rotate(giro)
  g.font = `800 ${alto}px "Big Shoulders Display", "Arial Narrow", sans-serif`
  const a = g.measureText('UFC '), b = g.measureText('PREDICTOR')
  const ancho = a.width + b.width
  g.fillStyle = 'rgba(20,18,16,0.92)'
  g.fillRect(-ancho / 2 - alto * 0.35, -alto * 0.72, ancho + alto * 0.7, alto * 1.36)
  g.fillStyle = '#d91e18'
  g.fillRect(-ancho / 2 - alto * 0.35, alto * 0.58, ancho + alto * 0.7, alto * 0.06) // la regla roja
  g.textBaseline = 'middle'
  g.fillStyle = '#f2ece1'
  g.fillText('UFC ', -ancho / 2, 0)
  g.fillStyle = '#e03124'
  g.fillText('PREDICTOR', -ancho / 2 + a.width, 0)
  g.restore()
}

function texturaLona() {
  const c = document.createElement('canvas')
  c.width = c.height = liviano ? 1024 : 2048
  const k = c.width / 1024
  const g = c.getContext('2d')!
  g.scale(k, k)
  const pintar = () => {
    g.fillStyle = '#dbd3c5' // lona clara cálida
    g.fillRect(0, 0, 1024, 1024)
    for (let i = 0; i < 6000; i++) {
      g.fillStyle = `rgba(0,0,0,${Math.random() * 0.035})`
      g.fillRect(Math.random() * 1024, Math.random() * 1024, 2, 2)
    }
    // anillos del radar: 25, 50 (promedio de la división, más marcado), 75 y 100 %
    for (const f of [0.25, 0.5, 0.75, 1]) {
      octagono(g, 512, 512, 470 * 0.94 * f)
      g.lineWidth = f === 0.5 ? 4 : 2
      g.strokeStyle = f === 0.5 ? '#6f685d' : '#a9a295'
      g.stroke()
    }
    g.strokeStyle = '#b3ac9f'
    g.lineWidth = 2
    for (const a of OCTO) { g.beginPath(); g.moveTo(512, 512); g.lineTo(512 + 442 * Math.cos(a), 512 + 442 * Math.sin(a)); g.stroke() }
    // la lona está girada 22,5° en la escena: el logo se contragira para quedar derecho frente a la cámara
    const giro = Math.PI / 8
    logo(g, 512, 512, 84, giro)
    for (const a of [Math.PI / 2, -Math.PI / 2]) {
      const r = 400
      logo(g, 512 + r * Math.cos(a + giro), 512 + r * Math.sin(a + giro), 26, giro)
    }
    t.needsUpdate = true
  }
  const t = new THREE.CanvasTexture(c)
  t.anisotropy = 4
  pintar()
  document.fonts.load('800 84px "Big Shoulders Display"').then(pintar, () => {})
  return t
}

// Reja chain-link: rombos con alambre negro sobre transparente. La luz la atraviesa porque es solo un alphaMap.
function texturaMalla() {
  const c = document.createElement('canvas')
  c.width = c.height = 64
  const g = c.getContext('2d')!
  g.fillStyle = '#000'
  g.fillRect(0, 0, 64, 64)
  g.strokeStyle = '#fff'
  g.lineWidth = 5
  g.beginPath()
  g.moveTo(32, 0); g.lineTo(64, 32); g.lineTo(32, 64); g.lineTo(0, 32); g.closePath()
  g.stroke()
  const t = new THREE.CanvasTexture(c)
  t.wrapS = t.wrapT = THREE.RepeatWrapping
  t.repeat.set(liviano ? 10 : 16, liviano ? 7 : 11)
  return t
}

const NEGRO_ACOLCHADO = '#151311'
const METAL = '#332e29'

// Un lado de la reja: malla, riel superior acolchado y borde inferior acolchado. Las puertas llevan marco.
function Lado({ k, malla, lado, rm }: { k: number; malla: THREE.Texture; lado: number; rm: number }) {
  const phi = OCTO[k] + Math.PI / 8
  const puerta = k === 1 || k === 5
  const ancho = lado - 0.36 // descuenta la mitad de cada poste
  return (
    <group position={[rm * Math.cos(phi), 0, rm * Math.sin(phi)]} rotation={[0, -phi - Math.PI / 2, 0]}>
      <mesh position={[0, ALTO / 2 + 0.1, 0]}>
        <planeGeometry args={[ancho, ALTO - 0.2]} />
        <meshStandardMaterial color="#1b1d21" alphaMap={malla} transparent side={THREE.DoubleSide} depthWrite={false} metalness={0.7} roughness={0.4} />
      </mesh>
      <mesh position={[0, ALTO, 0]}>
        <boxGeometry args={[lado, 0.24, 0.26]} />
        <meshStandardMaterial color={NEGRO_ACOLCHADO} roughness={0.85} />
      </mesh>
      <mesh position={[0, 0.16, 0]}>
        <boxGeometry args={[lado, 0.32, 0.22]} />
        <meshStandardMaterial color={NEGRO_ACOLCHADO} roughness={0.85} />
      </mesh>
      {puerta && (
        <group position={[0, 0, 0.06]}>
          {[-0.62, 0.62].map((x) => (
            <mesh key={x} position={[x, ALTO / 2, 0]}>
              <boxGeometry args={[0.08, ALTO - 0.1, 0.08]} />
              <meshStandardMaterial color={METAL} metalness={0.8} roughness={0.3} />
            </mesh>
          ))}
          <mesh position={[0, ALTO - 0.2, 0]}>
            <boxGeometry args={[1.32, 0.08, 0.08]} />
            <meshStandardMaterial color={METAL} metalness={0.8} roughness={0.3} />
          </mesh>
          <mesh position={[0.5, ALTO * 0.5, 0.06]}>
            <boxGeometry args={[0.06, 0.22, 0.05]} />
            <meshStandardMaterial color="#5a6068" metalness={0.9} roughness={0.25} />
          </mesh>
        </group>
      )}
    </group>
  )
}

// Jaula de MMA (plataforma con faldón, lona clara con logo, 8 postes acolchados, reja, dos puertas) y, dentro,
// el radar de 8 ejes: cada vértice de la lona es una estadística; los polígonos son los peleadores en pantalla.
// Low-poly a propósito: postes de 8 caras y la reja es un plano por lado con alphaMap.
function Jaula() {
  const lona = useMemo(texturaLona, [])
  const malla = useMemo(texturaMalla, [])
  const lado = 2 * R * Math.sin(Math.PI / 8)
  const rm = R * Math.cos(Math.PI / 8)
  return (
    <group>
      {/* faldón de la plataforma */}
      <mesh position={[0, -PLATAFORMA / 2, 0]}>
        <cylinderGeometry args={[R + BORDE, R + BORDE + 0.05, PLATAFORMA, 8, 1, true]} />
        <meshStandardMaterial color="#110f0d" roughness={0.9} side={THREE.DoubleSide} />
      </mesh>
      {/* franja roja a lo largo del faldón */}
      <mesh position={[0, -0.32, 0]}>
        <cylinderGeometry args={[R + BORDE + 0.01, R + BORDE + 0.01, 0.07, 8, 1, true]} />
        <meshStandardMaterial color="#d91e18" emissive="#d91e18" emissiveIntensity={0.25} side={THREE.DoubleSide} />
      </mesh>
      {/* borde de lona fuera de la reja */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.005, 0]}>
        <circleGeometry args={[R + BORDE, 8]} />
        <meshStandardMaterial color="#bdb7ab" roughness={0.9} />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.01, 0]}>
        <circleGeometry args={[R, 8]} />
        <meshStandardMaterial map={lona} roughness={0.85} />
      </mesh>
      {OCTO.map((a, k) => {
        const esquina = k === 3 ? ROJA : k === 7 ? AZUL : null
        return (
          <group key={`p${k}`} position={[R * Math.cos(a), 0, R * Math.sin(a)]}>
            <mesh position={[0, ALTO / 2 + 0.05, 0]}>
              <cylinderGeometry args={[0.2, 0.22, ALTO + 0.1, 8]} />
              <meshStandardMaterial color={esquina ?? NEGRO_ACOLCHADO} emissive={esquina ?? '#000'} emissiveIntensity={esquina ? 0.3 : 0} roughness={0.8} />
            </mesh>
            {/* remate */}
            <mesh position={[0, ALTO + 0.18, 0]}>
              <cylinderGeometry args={[0.15, 0.24, 0.16, 8]} />
              <meshStandardMaterial color={METAL} metalness={0.7} roughness={0.35} />
            </mesh>
          </group>
        )
      })}
      {OCTO.map((_, k) => <Lado key={`m${k}`} k={k} malla={malla} lado={lado} rm={rm} />)}
      <RadarLona />
    </group>
  )
}

const punto = (k: number, r: number) => new THREE.Vector3(R * 0.94 * r * Math.cos(OCTO[k]), 0.04, R * 0.94 * r * Math.sin(OCTO[k]))

// Un lado del radar. Sin datos: contorno punteado en el promedio (0,5), nunca un polígono en cero.
function Poligono({ v, color, alto }: { v: (number | null)[] | null; color: THREE.Color; alto: number }) {
  const { relleno, borde, punteado } = useMemo(() => {
    const vacio = !v
    const pts = OCTO.map((_, k) => punto(k, v?.[k] ?? 0.5).setY(0.04 + alto))
    const borde = new THREE.BufferGeometry().setFromPoints([...pts, pts[0]])
    const forma = new THREE.Shape(pts.map((p) => new THREE.Vector2(p.x, -p.z)))
    return { relleno: vacio ? null : new THREE.ShapeGeometry(forma), borde, punteado: vacio }
  }, [v, alto])
  const linea = useMemo(() => {
    const l = new THREE.Line(borde, punteado
      ? new THREE.LineDashedMaterial({ color, dashSize: 0.25, gapSize: 0.2, transparent: true, opacity: 0.8 })
      : new THREE.LineBasicMaterial({ color }))
    if (punteado) l.computeLineDistances()
    return l
  }, [borde, punteado, color])
  return (
    <>
      {relleno && (
        <mesh geometry={relleno} rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.04 + alto, 0]}>
          <meshBasicMaterial color={color} transparent opacity={0.28} depthWrite={false} side={THREE.DoubleSide} />
        </mesh>
      )}
      <primitive object={linea} />
    </>
  )
}

function RadarLona() {
  const [r, setR] = useState(escena.radar)
  useFrame(() => { if (escena.radar.v !== r.v) setR(escena.radar) })
  useEffect(() => { escena.repintar = () => { if (escena.radar.v !== r.v) setR(escena.radar); invalidate() } }, [r])
  if (!r.a && !r.b && r.v === 0) return null
  return (
    <group>
      <Poligono v={r.a} color={ROJA} alto={0} />
      <Poligono v={r.b} color={AZUL} alto={0.01} />
    </group>
  )
}

// Público: puntos tenues en una grada que sube con el radio. Da profundidad sin modelar a nadie.
function Publico() {
  const geo = useMemo(() => {
    const n = liviano ? 700 : 2600
    const pos = new Float32Array(n * 3)
    for (let i = 0; i < n; i++) {
      const r = 11 + Math.random() * 18
      const a = Math.random() * Math.PI * 2
      pos.set([r * Math.cos(a), (r - 11) * 0.55 + Math.random() * 0.6, r * Math.sin(a)], i * 3)
    }
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3))
    return g
  }, [])
  return (
    <points geometry={geo}>
      <pointsMaterial color="#a89e91" size={0.07} sizeAttenuation transparent opacity={0.45} depthWrite={false} />
    </points>
  )
}

const curva = new THREE.CatmullRomCurve3([
  new THREE.Vector3(0, 27, 0.6),
  new THREE.Vector3(4, 18, 6),
  new THREE.Vector3(3, 8.5, 11),
  new THREE.Vector3(0, 2.8, 11.8),
])
const DETALLE = new THREE.Vector3(0, 10.5, 8.5) // desde arriba: se lee el radar de la lona

function Camara() {
  const { camera } = useThree()
  const mira = useRef(new THREE.Vector3())
  const destino = useMemo(() => new THREE.Vector3(), [])
  const objetivo = useMemo(() => new THREE.Vector3(), [])
  const p = useRef(movimientoReducido ? 0.7 : 0)
  useFrame((_, dt) => {
    const k = movimientoReducido ? 1 : 1 - Math.exp(-dt * 3.2)
    const meta = movimientoReducido ? 0.7 : escena.progreso
    p.current += (meta - p.current) * k
    if (escena.modo === 'detalle') {
      destino.copy(DETALLE)
      objetivo.set(0, 0, 0.6)
    } else {
      curva.getPoint(Math.min(1, Math.max(0, p.current)), destino)
      // en la cartelera la cámara sigue entrando hacia la lona
      destino.z -= escena.avance * 4.2
      destino.y -= escena.avance * 0.9
      objetivo.set(0, p.current * 1.1, 0)
    }
    if (!movimientoReducido) {
      destino.x += escena.cursor.x * 0.6
      destino.y += escena.cursor.y * 0.3
    }
    camera.position.lerp(destino, k)
    mira.current.lerp(objetivo, k)
    camera.lookAt(mira.current)
  })
  return null
}

function Luces() {
  const roja = useRef<THREE.SpotLight>(null)
  const azul = useRef<THREE.SpotLight>(null)
  const prob = useRef(0.5)
  const energia = useRef(0)
  useFrame((_, dt) => {
    const k = 1 - Math.exp(-dt * 2.5)
    prob.current += (escena.probRoja - prob.current) * k
    energia.current += (escena.energia - energia.current) * k
    const cx = movimientoReducido ? 0 : escena.cursor.x * 3.2
    const cz = movimientoReducido ? 0 : -escena.cursor.y * 2.6
    // cada esquina ilumina en proporción a su probabilidad cuando hay una pelea encendida
    const base = 140
    const extra = 520 * energia.current
    // pelea por el título: las dos esquinas pasan a luz dorada
    roja.current?.color.lerp(escena.titulo ? ORO : ROJA, k)
    azul.current?.color.lerp(escena.titulo ? ORO : AZUL, k)
    if (roja.current) {
      roja.current.target.position.set(-1.6 + cx, 0, -0.6 + cz)
      roja.current.target.updateMatrixWorld()
      roja.current.intensity = base + extra * prob.current
    }
    if (azul.current) {
      azul.current.target.position.set(1.6 + cx, 0, 0.6 + cz)
      azul.current.target.updateMatrixWorld()
      azul.current.intensity = base + extra * (1 - prob.current)
    }
  })
  const comun = { angle: 0.42, penumbra: 0.75, distance: 26, attenuation: 14, anglePower: 5, decay: 1.4, volumetric: !liviano, opacity: 0.55 }
  return (
    <>
      <ambientLight intensity={0.05} />
      <SpotLight position={[0, 11, 0]} color="#f5ede0" intensity={260} {...comun} angle={0.5} opacity={0.3} />
      <SpotLight ref={roja} position={[-7, 9.5, -3.2]} color="#e03124" {...comun} />
      <SpotLight ref={azul} position={[7, 9.5, 3.2]} color="#2568ef" {...comun} />
    </>
  )
}

// En detalle la arena queda tras un velo: cuando la cámara llega a su pose deja de dibujar cada frame.
// pausada: el video del héroe la tapa entera, así que no se dibuja ningún frame mientras se ve.
export function Arena({ quieta, pausada = false }: { quieta: boolean; pausada?: boolean }) {
  const [demanda, setDemanda] = useState(movimientoReducido)
  useEffect(() => {
    invalidate() // con movimiento reducido la cámara salta a su pose en un solo frame
    setDemanda(movimientoReducido)
  }, [quieta])
  return (
    <div className="lienzo" aria-hidden="true" data-pausada={pausada || undefined}>
      <Canvas
        frameloop={pausada ? 'never' : demanda ? 'demand' : 'always'}
        dpr={liviano ? [1, 1.25] : [1, 1.75]}
        gl={{ antialias: !liviano, powerPreference: 'high-performance' }}
        camera={{ fov: 42, position: [0, 27, 0.6], near: 0.1, far: 120 }}
      >
        <color attach="background" args={['#0a0908']} />
        <fogExp2 attach="fog" args={['#0a0908', 0.034]} />
        <Camara />
        <Luces />
        {/* girada 22,5° para que la cámara mire un lado plano y no un poste */}
        <group rotation={[0, Math.PI / 8, 0]}>
          <Jaula />
        </group>
        <Publico />
      </Canvas>
    </div>
  )
}
