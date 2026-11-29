import { lazy, Suspense, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties } from 'react'
import {
  apellido, desacuerdo, division, etiquetaPelea, fecha, metodoProbable, NOMBRE_METODO, nombreDe, pct, principal, puntos, vt,
  type Evento, type Pelea, type Peleador,
} from '../datos'
import { gsap, PRENSA, reducido, ScrollTrigger } from '../movimiento'
import { Barra, Cifra, Esq, Tipos } from './piezas'
import type { Linea } from './Tinta'

// three + R3F pesan; se cargan aparte para que la cartelera (el contenido) no los espere.
const Tinta = lazy(() => import('./Tinta'))
const compuestas = new Set<number>() // filas ya impresas: al volver de un detalle no se reimprimen

export default function Portada({ evento, peleadores, visible }: {
  evento: Evento | null; peleadores: Map<string, Peleador> | null; visible: boolean
}) {
  const [lienzoListo, setLienzoListo] = useState(false)
  const [heroActivo, setHeroActivo] = useState(true)
  const alListo = useCallback(() => setLienzoListo(true), [])
  const titulo = useRef<HTMLDivElement>(null)
  // Al volver de un detalle la portada estaba oculta: los disparadores de scroll deben medir de nuevo.
  useEffect(() => { if (visible) ScrollTrigger.refresh() }, [visible])

  const estelar = evento?.peleas[evento.peleas.length - 1]
  const lineas = useMemo<Linea[] | null>(() => {
    if (!evento || !estelar || !peleadores) return null
    const serie = evento.nombre.split(':')[0].trim().toUpperCase()
    return [
      { texto: serie, plancha: 'ambas', alto: 0.8, alinear: 'izq' },
      { texto: apellido(nombreDe(peleadores, estelar.id_a)).toUpperCase(), plancha: 'rosa', alto: 3, alinear: 'izq' },
      { texto: 'VS.', plancha: 'ambas', alto: 0.6, alinear: 'der' },
      { texto: apellido(nombreDe(peleadores, estelar.id_b)).toUpperCase(), plancha: 'tinta', alto: 3, alinear: 'der' },
    ]
  }, [evento, estelar, peleadores])

  // El shader solo corre mientras el afiche se ve: cuando la cartelera lo tapa entero, se congela.
  useEffect(() => {
    const revisar = () => setHeroActivo(scrollY < innerHeight * 1.02)
    addEventListener('scroll', revisar, { passive: true })
    return () => removeEventListener('scroll', revisar)
  }, [])

  // Titular "Cartelera": las letras entran y el ancho del tipo pasa de expandido a condensado con el scroll.
  useLayoutEffect(() => {
    if (!evento || reducido()) return
    const h = titulo.current!
    const ctx = gsap.context(() => {
      gsap.timeline({ scrollTrigger: { trigger: h, start: 'top 95%', end: 'top 35%', scrub: 0.6 } })
        .fromTo(h, { '--ancho': 150 }, { '--ancho': 62, ease: 'none' }, 0)
        .from(h.querySelectorAll('.tipos__letra'), { yPercent: 110, stagger: 0.04, ease: 'power2.out' }, 0)
    })
    return () => ctx.revert()
  }, [evento])

  const total = evento?.peleas.length ?? 0
  return (
    <main className="vista-portada" hidden={!visible}>
      <section className="portada" aria-labelledby="titulo-evento">
        <div className="portada__fija">
          {lineas && (
            <Suspense fallback={null}>
              <div className={`portada__lienzo ${lienzoListo ? 'es-listo' : ''}`}>
                <Tinta lineas={lineas} activo={visible && heroActivo} alListo={alListo} />
              </div>
            </Suspense>
          )}
          {!lienzoListo && <AficheEsqueleto />}
          <h1 id="titulo-evento" className="sr">
            {evento ? `${evento.nombre}, ${fecha(evento.fecha)}` : 'Cargando cartelera'}
          </h1>
          <div className="portada__pie">
            <div>
              <span className="rotulo">Cartelera</span>
              {evento ? <span>{fecha(evento.fecha)}<br />{evento.lugar ?? 'Lugar sin dato'}</span> : <><Esq w="12ch" /><Esq w="16ch" /></>}
            </div>
            <div>
              <span className="rotulo">Peleas con estimación</span>
              {evento ? <Cifra valor={total} className="portada__total" /> : <Esq w="2ch" h="1.6em" />}
            </div>
            <p className="portada__aviso">
              Estimaciones de un modelo estadístico hechas antes de cada pelea. Acierta cerca de 2 de cada 3 y
              <strong> no le gana al mercado</strong>. Úsalas para leer la pelea, no para apostar.
            </p>
            <span className="portada__bajar" aria-hidden="true">Baja: la cartelera se compone <i>↓</i></span>
          </div>
        </div>
      </section>

      <section className="cartelera" aria-labelledby="titulo-cartelera">
        <header className="cartelera__cab">
          <div ref={titulo} className="cartelera__titular"><Tipos as="h2" texto="Cartelera" className="cartelera__titulo" /></div>
          <p className="cartelera__bajada">
            {evento ? `${total} peleas, de la estelar a la apertura. ` : ''}
            El porcentaje es la probabilidad de ganar según la mezcla del modelo con el mercado sin margen.
          </p>
        </header>
        <ol className="cartelera__lista">
          {evento && peleadores
            ? [...evento.peleas].map((p, i) => ({ p, i })).reverse().map(({ p, i }, rango) => (
              <FilaPelea key={i} pelea={p} i={i} rango={rango} total={total} peleadores={peleadores} />
            ))
            : Array.from({ length: 6 }, (_, r) => <FilaEsqueleto key={r} rango={r} />)}
        </ol>
      </section>
      <footer className="pie">
        <p>Datos: UFCStats, BestFightOdds y cuotas históricas. Modelo propio validado fuera de muestra
          (acierto 0,67 · AUC 0,73). Sin fotos ni marcas oficiales: los retratos se generan a partir de iniciales.</p>
      </footer>
    </main>
  )
}

// Mismo esqueleto que el afiche: cuatro bandas en las proporciones de sus líneas.
function AficheEsqueleto() {
  return (
    <div className="afiche-esq" aria-hidden="true">
      <Esq w="38%" h="8%" /><Esq w="92%" h="30%" /><Esq w="12%" h="6%" className="der" /><Esq w="60%" h="30%" className="der" />
    </div>
  )
}

const tamNombre = (n: string) => ({ '--n': n.length } as CSSProperties)

function FilaPelea({ pelea, i, rango, total, peleadores }: {
  pelea: Pelea; i: number; rango: number; total: number; peleadores: Map<string, Peleador>
}) {
  const ref = useRef<HTMLAnchorElement>(null)
  const a = nombreDe(peleadores, pelea.id_a), b = nombreDe(peleadores, pelea.id_b)
  const p = principal(pelea)
  const mp = metodoProbable(pelea)
  const des = desacuerdo(pelea)

  // La prensa: la regla se traza, las letras caen en su caja y los datos asientan. Una sola vez por fila.
  useLayoutEffect(() => {
    if (compuestas.has(i) || reducido()) return
    const el = ref.current!
    const ctx = gsap.context(() => {
      const tl = gsap.timeline({ paused: true, onComplete: () => { compuestas.add(i) } })
        .from(el.querySelector('.fila__regla'), { scaleX: 0, duration: 0.7, ease: PRENSA })
        .from(el.querySelectorAll('.fila__nombre .tipos__letra'), {
          yPercent: -115, rotate: () => gsap.utils.random(-14, 14), duration: 0.6, ease: 'power4.out',
          stagger: { each: 0.018, from: 'random' },
        }, 0.08)
        .from(el.querySelectorAll('.fila__meta > *, .fila__vs, .fila__inc'), { clipPath: 'inset(0 0 100% 0)', y: 6, duration: 0.45, stagger: 0.05, ease: 'power2.out', clearProps: 'clipPath' }, 0.2)
      ScrollTrigger.create({ trigger: el, start: 'top 88%', once: true, onEnter: () => tl.play() })
    }, el)
    return () => ctx.revert()
  }, [i])

  return (
    <li className={`fila fila--r${Math.min(rango, 2)}`}>
      <a ref={ref} className="fila__enlace" href={`#/pelea/${i}`} aria-label={`${a} contra ${b}. Ver cara a cara`}>
        <span className="fila__regla" />
        <div className="fila__meta">
          <span className="rotulo">{etiquetaPelea(rango, total)}</span>
          <span>{division(pelea.division)}{pelea.es_titulo ? ' · Por el título' : ''}</span>
          <span className="fila__metodo">
            {mp ? <>Más probable: <b>{apellido(mp.lado === 'a' ? a : b)} por {mp.clave === 'ko_tko' ? 'KO/TKO' : NOMBRE_METODO[mp.clave].toLowerCase()}</b> ({pct(mp.prob)} %)</> : 'Método: sin dato'}
          </span>
        </div>
        <div className="fila__nombres">
          <Tipos texto={a} className="fila__nombre fila__nombre--a" style={{ ...tamNombre(a), viewTransitionName: vt(pelea.id_a) }} />
          <span className="fila__vs">vs</span>
          <Tipos texto={b} className="fila__nombre fila__nombre--b" style={{ ...tamNombre(b), viewTransitionName: vt(pelea.id_b) }} />
        </div>
        <div className="fila__prob">
          <Cifra valor={pct(p.a)} sufijo=" %" className="fila__pct fila__pct--a" />
          <div className="fila__barra">
            <Barra valor={p.a} tinta="rosa" retraso={0.15} />
            <Barra valor={p.b} tinta="tinta" origen="der" retraso={0.15} />
          </div>
          <Cifra valor={pct(p.b)} sufijo=" %" className="fila__pct fila__pct--b" />
        </div>
        <div className="fila__inc">
          <span>Incertidumbre: <b>sin dato</b></span>
          <span>Desacuerdo modelo–mercado: <b>{des == null ? 'sin dato' : puntos(des)}</b></span>
          <span className="fila__ver" aria-hidden="true">Cara a cara →</span>
        </div>
      </a>
    </li>
  )
}

function FilaEsqueleto({ rango }: { rango: number }) {
  return (
    <li className={`fila fila--r${Math.min(rango, 2)} fila--esq`} aria-hidden="true">
      <div className="fila__enlace">
        <span className="fila__regla" />
        <div className="fila__meta"><Esq w="7ch" /><Esq w="12ch" /><Esq w="24ch" className="fila__metodo" /></div>
        <div className="fila__nombres">
          <span className="fila__nombre" style={tamNombre('xxxxxxxxxxxx')}><Esq w="100%" h="100%" /></span>
          <span className="fila__vs">vs</span>
          <span className="fila__nombre fila__nombre--b" style={tamNombre('xxxxxxxxxxxx')}><Esq w="100%" h="100%" /></span>
        </div>
        <div className="fila__prob"><Esq w="3ch" h="1em" className="fila__pct" /><div className="fila__barra"><Esq h="100%" /></div><Esq w="3ch" h="1em" className="fila__pct" /></div>
        <div className="fila__inc"><Esq w="18ch" /><Esq w="26ch" /></div>
      </div>
    </li>
  )
}
