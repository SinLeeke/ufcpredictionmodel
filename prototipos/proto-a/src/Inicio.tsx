import { useEffect, useLayoutEffect, useRef } from 'react'
import gsap from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import { escena, movimientoReducido } from './escena'
import { desacuerdo, division, fechaLarga, METODO, metodoProbable, pais, probA, record, type Evento, type Pelea, type Peleador } from './datos'
import { Cuenta, useAlEntrar } from './ui'
import { marcarPelea } from './App'

type Base = { evento: Evento; peleadores: Map<string, Peleador> } | null

export function Inicio({ base }: { base: Base }) {
  return (
    <>
      <Portada evento={base?.evento ?? null} />
      <Cartelera base={base} />
    </>
  )
}

function Portada({ evento }: { evento: Evento | null }) {
  const raiz = useRef<HTMLElement>(null)
  const [serie, cabeza] = evento ? evento.nombre.split(': ') : ['', '']
  const [l1, l2] = (cabeza ?? evento?.nombre ?? '').split(/ vs\.? /i)

  // El scroll de la portada es la grúa: baja la cámara del techo a la jaula.
  useLayoutEffect(() => {
    if (!raiz.current) return
    const ctx = gsap.context(() => {
      ScrollTrigger.create({
        trigger: raiz.current, start: 'top top', end: 'bottom bottom',
        onUpdate: (s) => { escena.progreso = s.progress; escena.energia = s.progress > 0.55 ? (s.progress - 0.55) / 0.45 * 0.6 : 0 },
      })
      if (movimientoReducido) return
      gsap.timeline({ scrollTrigger: { trigger: raiz.current, start: 'top top', end: 'bottom bottom', scrub: 0.6 } })
        // los planos se relevan sin solaparse: uno sale antes de que entre el siguiente
        .to('.plano-1', { yPercent: -14, opacity: 0, ease: 'none', duration: 0.14 }, 0.2)
        .fromTo('.plano-2', { yPercent: 14, opacity: 0 }, { yPercent: 0, opacity: 1, ease: 'none', duration: 0.12 }, 0.36)
        .to('.plano-2', { yPercent: -14, opacity: 0, ease: 'none', duration: 0.12 }, 0.6)
        .fromTo('.plano-3', { yPercent: 14, opacity: 0 }, { yPercent: 0, opacity: 1, ease: 'none', duration: 0.12 }, 0.76)
        .fromTo('.indicador-riel span', { scaleY: 0 }, { scaleY: 1, ease: 'none', duration: 1 }, 0)
    }, raiz)
    return () => ctx.revert()
  }, [])

  // Entrada: las líneas del titular suben desde su máscara, una tras otra.
  useLayoutEffect(() => {
    if (!evento || movimientoReducido || !raiz.current) return
    const ctx = gsap.context(() => {
      gsap.timeline({ defaults: { ease: 'expo.out' } })
        .from('.plano-1 .linea > span', { yPercent: 110, duration: 1.2, stagger: 0.09 })
        .from('.plano-1 .portada-pie', { opacity: 0, y: 12, duration: 0.8, stagger: 0.08 }, 0.35)
    }, raiz)
    return () => ctx.revert()
  }, [evento])

  return (
    <section className="portada" ref={raiz} aria-label="Portada">
      <div className="portada-fija">
        <div className="plano plano-1">
          {evento ? (
            <>
              <h1>
                <span className="linea"><span>{l1}</span></span>
                {l2 && <span className="linea"><span><span className="vs">vs.</span> {l2}</span></span>}
              </h1>
              <div className="portada-pie">
                <p>
                  {serie} en {evento.lugar ?? 'lugar sin dato'}, {fechaLarga(evento.fecha)}. Cada pelea trae una estimación: el modelo
                  mezclado con el mercado. Acierta cerca de dos de cada tres y no le gana al mercado; úsalo para leer la
                  noche, no para apostarla.
                </p>
                <div className="portada-dato">
                  <div><b><Cuenta valor={evento.peleas.length} /></b><span className="etiqueta">Peleas con estimación</span></div>
                </div>
              </div>
            </>
          ) : (
            <div aria-busy="true" aria-label="Cargando evento">
                            <span className="hueso-esq esq-titular" />
              <span className="hueso-esq esq-titular" style={{ width: '62%' }} />
              <div className="portada-pie">
                <span className="hueso-esq" style={{ width: 'min(46ch, 100%)', height: 76 }} />
                <span className="hueso-esq" style={{ width: 120, height: 62 }} />
              </div>
            </div>
          )}
        </div>
        <div className="plano plano-2" aria-hidden="true">
          <h2 className="plano-titular"><span style={{ color: 'var(--roja)' }}>Esquina roja.</span><br /><span style={{ color: 'var(--azul)' }}>Esquina azul.</span></h2>
          <p>Cada esquina se ilumina en proporción a su probabilidad. Lo que el modelo no sabe queda en penumbra.</p>
        </div>
        <div className="plano plano-3" aria-hidden="true">
          <h2 className="plano-titular">De la apertura<br />a la estelar.</h2>
          <p>Sigue bajando: entras a la jaula pelea por pelea.</p>
        </div>
        <div className="indicador" aria-hidden="true">
          <span className="etiqueta">Techo</span>
          <div className="indicador-riel"><span /></div>
          <span className="etiqueta">Jaula</span>
        </div>
      </div>
    </section>
  )
}

function Cartelera({ base }: { base: Base }) {
  const raiz = useRef<HTMLElement>(null)
  useLayoutEffect(() => {
    if (!raiz.current) return
    const st = ScrollTrigger.create({
      trigger: raiz.current, start: 'top bottom', end: 'bottom bottom',
      onUpdate: (s) => { escena.avance = s.progress },
      onLeaveBack: () => { escena.avance = 0 },
    })
    return () => st.kill()
  }, [base])

  const peleas = base?.evento.peleas ?? []
  const total = peleas.length
  return (
    <section className="cartelera" id="cartelera" ref={raiz} aria-labelledby="titulo-cartelera">
      <div className="cartelera-cabeza">
        <h2 id="titulo-cartelera">La cartelera</h2>
        <p>
          La cifra grande es la estimación final (modelo mezclado con el mercado). Debajo, el final más probable y cuánto
          discrepan el modelo y el mercado: mientras más discrepan, menos firme es la lectura.
        </p>
      </div>
      <div className="segmento">
        <div className="segmento-titulo"><h3>Camino a la estelar</h3><span className="etiqueta">{base ? `${total - 1} peleas` : '…'}</span></div>
        {base
          ? peleas.slice(0, -1).map((p, i) => <Tarjeta key={i} p={p} i={i} total={total} pel={base.peleadores} />)
          : Array.from({ length: 4 }, (_, i) => <TarjetaEsqueleto key={i} />)}
      </div>
      <div className="segmento">
        <div className="segmento-titulo"><h3>Estelar</h3><span className="etiqueta">Cierre de la noche</span></div>
        {base ? <Tarjeta p={peleas[total - 1]} i={total - 1} total={total} pel={base.peleadores} estelar /> : <TarjetaEsqueleto estelar />}
      </div>
    </section>
  )
}

export function nombreDe(pel: Map<string, Peleador>, id: string) {
  return pel.get(id)?.nombre ?? id.replace(/-/g, ' ')
}

function Tarjeta({ p, i, total, pel, estelar }: { p: Pelea; i: number; total: number; pel: Map<string, Peleador>; estelar?: boolean }) {
  const ref = useRef<HTMLAnchorElement>(null)
  const a = probA(p)
  const top = metodoProbable(p)
  const dif = desacuerdo(p)
  const ra = pel.get(p.id_a), rb = pel.get(p.id_b)

  useAlEntrar(ref, () => {
    const el = ref.current
    if (!el) return
    el.dataset.encendida = 'true'
    const d = movimientoReducido ? 0 : 1.1
    gsap.to(el.querySelector('.medidor-roja'), { scaleX: a, duration: d, ease: 'power3.out' })
    gsap.to(el.querySelector('.medidor-azul'), { scaleX: 1 - a, duration: d, ease: 'power3.out' })
    gsap.fromTo(el.querySelector('.medidor-corte'), { xPercent: 50, opacity: 0 }, { xPercent: a * 100, opacity: 1, duration: d, ease: 'power3.out' })
  })

  // La pelea que cruza el centro de la pantalla es la que enciende las luces de la arena.
  useEffect(() => {
    const el = ref.current
    if (!el) return
    const io = new IntersectionObserver(([e]) => {
      if (e.isIntersecting) { escena.probRoja = a; escena.energia = 1 }
    }, { rootMargin: '-45% 0px -45% 0px' })
    io.observe(el)
    return () => io.disconnect()
  }, [a])

  const fav = a >= 0.5 ? 'a' : 'b'
  return (
    <a
      ref={ref}
      href={`#/pelea/${i}`}
      className="pelea"
      data-estelar={!!estelar}
      data-vt-pelea={i}
      onClick={() => marcarPelea(document, i)}
      aria-label={`Pelea ${i + 1}: ${nombreDe(pel, p.id_a)} contra ${nombreDe(pel, p.id_b)}. Ver cara a cara.`}
    >
      <div className="esquina esquina--roja">
        <span className="esquina-marca" />
        <span className="esquina-nombre" data-vt-esquina="roja">{nombreDe(pel, p.id_a)}</span>
        <span className="esquina-meta">{record(ra?.record ?? null)} · {pais(ra?.pais ?? null)}</span>
      </div>
      <div className="centro">
        <div className="centro-pie"><span>{String(i + 1).padStart(2, '0')} / {total}</span><span>{division(p.division)}{p.es_titulo ? ' · por el título' : ''}</span></div>
        <div className="centro-cifras" data-fav={fav}>
          <span><Cuenta valor={Math.round(a * 100)} /><small> %</small></span>
          <span><Cuenta valor={Math.round((1 - a) * 100)} /><small> %</small></span>
        </div>
        <div className="medidor" aria-hidden="true">
          <span className="medidor-roja" />
          <span className="medidor-azul" />
          <span className="medidor-corte" />
        </div>
        <div className="centro-pie">
          <span>Más probable: <b>{top ? `${nombreDe(pel, top.lado === 'a' ? p.id_a : p.id_b).split(' ').slice(-1)[0]} por ${METODO[top.clave].toLowerCase()}` : 'sin dato'}</b></span>
          <span>Modelo vs. mercado: <b>{dif == null ? 'sin dato' : `${Math.round(dif * 100)} pts`}</b></span>
        </div>
      </div>
      <div className="esquina esquina--azul">
        <span className="esquina-marca" />
        <span className="esquina-nombre" data-vt-esquina="azul">{nombreDe(pel, p.id_b)}</span>
        <span className="esquina-meta">{record(rb?.record ?? null)} · {pais(rb?.pais ?? null)}</span>
      </div>
    </a>
  )
}

function TarjetaEsqueleto({ estelar }: { estelar?: boolean }) {
  return (
    <div className="pelea" data-encendida="true" data-estelar={!!estelar} aria-busy="true" aria-label="Cargando pelea">
      <div className="esquina esquina--roja">
        <span className="hueso-esq" style={{ width: 18, height: 3 }} />
        <span className="hueso-esq esq-nombre" />
        <span className="hueso-esq" style={{ width: 90, height: 12 }} />
      </div>
      <div className="centro">
        <span className="hueso-esq" style={{ height: 18 }} />
        <span className="hueso-esq" style={{ height: 40 }} />
        <span className="hueso-esq" style={{ height: 14 }} />
        <span className="hueso-esq" style={{ height: 18 }} />
      </div>
      <div className="esquina esquina--azul">
        <span className="hueso-esq" style={{ width: 18, height: 3 }} />
        <span className="hueso-esq esq-nombre" />
        <span className="hueso-esq" style={{ width: 90, height: 12 }} />
      </div>
    </div>
  )
}
