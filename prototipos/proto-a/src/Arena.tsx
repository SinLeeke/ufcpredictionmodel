import { Canvas, invalidate, useFrame, useThree } from '@react-three/fiber'
import { SpotLight } from '@react-three/drei'
import { useEffect, useMemo, useRef, useState } from 'react'
import * as THREE from 'three'
import { escena, liviano, movimientoReducido } from './escena'

const R = 6 // radio de la jaula
const OCTO = Array.from({ length: 8 }, (_, k) => (k * Math.PI) / 4)
const ROJA = new THREE.Color('#e0412f')
const AZUL = new THREE.Color('#3a7bff')

// Texturas dibujadas en canvas: cero descargas, cero assets que versionar.
function texturaLona() {
  const c = document.createElement('canvas')
  c.width = c.height = 1024
  const g = c.getContext('2d')!
  g.fillStyle = '#2a2f36'
  g.fillRect(0, 0, 1024, 1024)
  for (let i = 0; i < 9000; i++) {
    g.fillStyle = `rgba(255,255,255,${Math.random() * 0.025})`
    g.fillRect(Math.random() * 1024, Math.random() * 1024, 2, 2)
  }
  const anillo = (r: number, ancho: number, color: string) => {
    g.beginPath()
    OCTO.forEach((a, i) => {
      const x = 512 + r * Math.cos(a), y = 512 + r * Math.sin(a)
      i ? g.lineTo(x, y) : g.moveTo(x, y)
    })
    g.closePath()
    g.lineWidth = ancho
    g.strokeStyle = color
    g.stroke()
  }
  anillo(470, 10, '#262c34')
  anillo(150, 3, '#20252c')
  return new THREE.CanvasTexture(c)
}

function texturaMalla() {
  const c = document.createElement('canvas')
  c.width = c.height = 64
  const g = c.getContext('2d')!
  g.fillStyle = '#000'
  g.fillRect(0, 0, 64, 64)
  g.strokeStyle = '#fff'
  g.lineWidth = 3
  g.beginPath()
  g.moveTo(0, 0); g.lineTo(64, 64)
  g.moveTo(64, 0); g.lineTo(0, 64)
  g.stroke()
  const t = new THREE.CanvasTexture(c)
  t.wrapS = t.wrapT = THREE.RepeatWrapping
  t.repeat.set(14, 5)
  return t
}

function Jaula() {
  const lona = useMemo(texturaLona, [])
  const malla = useMemo(texturaMalla, [])
  const lado = 2 * R * Math.sin(Math.PI / 8)
  const rm = R * Math.cos(Math.PI / 8)
  return (
    <group>
      {/* plataforma y lona */}
      <mesh position={[0, -0.35, 0]}>
        <cylinderGeometry args={[R + 1.6, R + 1.9, 0.7, 8]} />
        <meshStandardMaterial color="#0b0d10" roughness={0.9} />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.01, 0]}>
        <circleGeometry args={[R, 8]} />
        <meshStandardMaterial map={lona} roughness={0.82} />
      </mesh>
      {OCTO.map((a, k) => {
        const esquina = k === 3 ? ROJA : k === 7 ? AZUL : null
        return (
          <mesh key={`p${k}`} position={[R * Math.cos(a), 1.1, R * Math.sin(a)]}>
            <cylinderGeometry args={[0.09, 0.09, 2.2, 10]} />
            <meshStandardMaterial
              color={esquina ?? '#2a3038'}
              emissive={esquina ?? '#000'}
              emissiveIntensity={esquina ? 0.6 : 0}
              roughness={0.4}
              metalness={0.6}
            />
          </mesh>
        )
      })}
      {OCTO.map((a, k) => {
        const phi = a + Math.PI / 8
        return (
          <group key={`m${k}`} position={[rm * Math.cos(phi), 0, rm * Math.sin(phi)]} rotation={[0, -phi - Math.PI / 2, 0]}>
            <mesh position={[0, 1.05, 0]}>
              <planeGeometry args={[lado, 1.9]} />
              <meshStandardMaterial color="#7a828c" alphaMap={malla} transparent side={THREE.DoubleSide} depthWrite={false} metalness={0.5} roughness={0.5} />
            </mesh>
            <mesh position={[0, 2.15, 0]}>
              <boxGeometry args={[lado, 0.14, 0.14]} />
              <meshStandardMaterial color="#1c2127" roughness={0.6} />
            </mesh>
          </group>
        )
      })}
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
      <pointsMaterial color="#9aa1aa" size={0.07} sizeAttenuation transparent opacity={0.5} depthWrite={false} />
    </points>
  )
}

function Parrilla() {
  const lado = 2 * 7.5 * Math.sin(Math.PI / 8)
  const rm = 7.5 * Math.cos(Math.PI / 8)
  return (
    <group position={[0, 9.5, 0]}>
      {OCTO.map((a, k) => {
        const phi = a + Math.PI / 8
        return (
          <mesh key={k} position={[rm * Math.cos(phi), 0, rm * Math.sin(phi)]} rotation={[0, -phi - Math.PI / 2, 0]}>
            <boxGeometry args={[lado, 0.25, 0.25]} />
            <meshStandardMaterial color="#14181d" emissive="#8a9099" emissiveIntensity={0.02} />
          </mesh>
        )
      })}
    </group>
  )
}

const curva = new THREE.CatmullRomCurve3([
  new THREE.Vector3(0, 27, 0.6),
  new THREE.Vector3(4, 18, 6),
  new THREE.Vector3(3, 8.5, 11),
  new THREE.Vector3(0, 2.8, 11.8),
])
const DETALLE = new THREE.Vector3(0, 1.5, 8.2)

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
      objetivo.set(0, 1.3, 0)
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
      <SpotLight position={[0, 11, 0]} color="#f4ecdc" intensity={260} {...comun} angle={0.5} opacity={0.3} />
      <SpotLight ref={roja} position={[-7, 9.5, -3.2]} color="#e0412f" {...comun} />
      <SpotLight ref={azul} position={[7, 9.5, 3.2]} color="#3a7bff" {...comun} />
    </>
  )
}

// En detalle la arena queda tras un velo: cuando la cámara llega a su pose deja de dibujar cada frame.
export function Arena({ quieta }: { quieta: boolean }) {
  const [demanda, setDemanda] = useState(movimientoReducido)
  useEffect(() => {
    invalidate() // con movimiento reducido la cámara salta a su pose en un solo frame
    if (!quieta) { setDemanda(movimientoReducido); return }
    const t = setTimeout(() => setDemanda(true), 2200)
    return () => clearTimeout(t)
  }, [quieta])
  return (
    <div className="lienzo" aria-hidden="true">
      <Canvas
        frameloop={demanda ? 'demand' : 'always'}
        dpr={liviano ? [1, 1.25] : [1, 1.75]}
        gl={{ antialias: !liviano, powerPreference: 'high-performance' }}
        camera={{ fov: 42, position: [0, 27, 0.6], near: 0.1, far: 120 }}
      >
        <color attach="background" args={['#07090c']} />
        <fogExp2 attach="fog" args={['#07090c', 0.034]} />
        <Camara />
        <Luces />
        {/* girada 22,5° para que la cámara mire un lado plano y no un poste */}
        <group rotation={[0, Math.PI / 8, 0]}>
          <Jaula />
          <Parrilla />
        </group>
        <Publico />
      </Canvas>
    </div>
  )
}
