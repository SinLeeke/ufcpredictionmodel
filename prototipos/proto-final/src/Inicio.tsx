import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import gsap from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import { escena, esMovimientoReducido, mostrarPelea } from './escena'
import { Letras } from './Letras'
import { Marcador, QueSignifica } from './Marcador'
import { faltan, useAhora } from './Lateral'
import {
  division, fechaLarga, idPorNombre, METODO, metodoProbable, pais, pct, probA, radar, record,
  type Buscador, type Evento, type EventoProximo, type Extra, type Pelea, type PeleaProxima, type Peleador,
} from './datos'
import { Bandera, Cuenta, EstadoVacio, useAlEntrar } from './ui'
import { marcarPelea } from './App'

type Base = { evento: Evento; peleadores: Map<string, Peleador> } | null

function noPaso(e: EventoProximo, ahora: number) {
  const iso = e.inicio_estelar ?? e.fecha
  if (!iso) return false
  const t = new Date(iso.length === 10 ? `${iso}T23:59:59Z` : iso).getTime()
  return !Number.isNaN(t) && t > ahora
}

export function Inicio({ base, extra, indice, alHeroe }: { base: Base; extra: Extra | null; indice: Buscador | null; alHeroe?: (v: boolean) => void }) {
  const { proximo, proxIdx } = useMemo(() => {
    const proximos = extra?.inicio?.proximos ?? []
    const ahora = Date.now()
    const idx = proximos.findIndex((e) => noPaso(e, ahora))
    return { proximo: idx >= 0 ? proximos[idx] : null, proxIdx: idx }
  }, [extra])

  return (
    <>
      <Portada evento={base?.evento ?? null} proximo={proximo} proxIdx={proxIdx} extraCargado={extra !== null} base={base} indice={indice} alHeroe={alHeroe} />
      <Agenda extra={extra} />
      <Cartelera base={base} proximo={proximo} proxIdx={proxIdx} extraCargado={extra !== null} indice={indice} />
    </>
  )
}

const fuente = (u: string) => { try { return new URL(u).hostname.replace(/^www\./, '') } catch { return 'fuente' } }

// Lo que viene y lo que se dice: próximas peleas con cuenta regresiva y noticias (titular + enlace, sin imágenes).
function Agenda({ extra }: { extra: Extra | null }) {
  const ahora = useAhora()
  const proximos = extra?.inicio?.proximos ?? []
  const noticias = extra?.inicio?.noticias ?? []
  return (
    <section className="agenda" aria-label="Próximas peleas y noticias">
      <div className="agenda-col">
        <h2><Letras texto="Próximas peleas" /></h2>
        {!extra ? <span className="hueso-esq" style={{ height: 180 }} /> : !proximos.length ? (
          <EstadoVacio titulo="Sin próximas carteleras" detalle="No hay eventos anunciados en la exportación actual." accion={{ rotulo: 'Ver carteleras pasadas', href: '#/carteleras' }} />
        ) : (
          <ul className="agenda-lista">
            {proximos.slice(0, 4).map((e, k) => (
              <li key={e.id} data-oro={e.hay_titulo}>
                <a href={`#/proxima/${k}/0`}>
                  <b>{e.titular ?? e.nombre}</b>
                  <span className="esquina-meta">{e.nombre} · {fechaLarga(e.fecha.slice(0, 10))}{e.hay_titulo ? ' · título en juego' : ''}</span>
                </a>
                <span className="lat-cuenta" aria-hidden="true">{faltan(e.inicio_estelar ?? e.fecha, ahora) ?? 'hora sin dato'}</span>
                <span className="solo-lector">{faltan(e.inicio_estelar ?? e.fecha, ahora)?.replace(/ \d+ s$/, '') ?? 'hora sin dato'}</span>
              </li>
            ))}
          </ul>
        )}
        <a className="boton" href="#/carteleras">Todas las carteleras</a>
      </div>
      <div className="agenda-col">
        <h2><Letras texto="Noticias" /></h2>
        {!extra ? <span className="hueso-esq" style={{ height: 180 }} /> : !noticias.length ? (
          <EstadoVacio titulo="Sin noticias cargadas" detalle="La caché local no trae titulares recientes." />
        ) : (
          <ul className="agenda-lista">
            {noticias.slice(0, 6).map((n) => (
              <li key={n.id}>
                <a href={n.url} target="_blank" rel="noopener noreferrer">
                  <b>{n.titulo}</b>
                  <span className="esquina-meta">{n.fecha ? fechaLarga(n.fecha.slice(0, 10)) : 'fecha sin dato'}{n.autor ? ` · ${n.autor}` : ''} · {fuente(n.url)} ↗</span>
                </a>
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  )
}

// Video solo con movimiento permitido, sin ahorro de datos y desde 768 px; si no, el póster fijo.
const conVideo = () =>
  !esMovimientoReducido() && innerWidth >= 768 && !(navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData
const ARTE = `${import.meta.env.BASE_URL}arte/heroe`

function Portada({ evento, proximo, proxIdx, extraCargado, base, indice, alHeroe }: {
  evento: Evento | null; proximo: EventoProximo | null; proxIdx: number; extraCargado: boolean; base: Base; indice: Buscador | null; alHeroe?: (v: boolean) => void
}) {
  const raiz = useRef<HTMLElement>(null)
  const video = useRef<HTMLVideoElement>(null)
  const [mostrarVideo] = useState(conVideo)
  const avisar = useRef(alHeroe)
  avisar.current = alHeroe
  // El héroe (video) y la jaula 3D no se dibujan a la vez: al salir del primer plano el video se va y la jaula vuelve.
  const ponerHeroe = (v: boolean) => {
    const el = raiz.current
    if (!el || el.dataset.heroe === String(v)) return
    el.dataset.heroe = String(v)
    avisar.current?.(v)
    if (video.current) { if (v) video.current.play().catch(() => {}); else video.current.pause() }
  }
  useEffect(() => () => avisar.current?.(false), [])
  const estelarProx = proximo?.peleas[0] ?? null
  const estelarEv = !proximo && evento ? evento.peleas[evento.peleas.length - 1] ?? null : null
  const [serie, cabeza] = evento ? evento.nombre.split(': ') : ['', '']
  const [l1, l2] = proximo
    ? (/ vs\.? /i.test(proximo.titular ?? '')
        ? proximo.titular!.split(/ vs\.? /i)
        : estelarProx
          ? [estelarProx.a, estelarProx.b]
          : [proximo.nombre, ''])
    : evento
      ? (cabeza ?? evento.nombre).split(/ vs\.? /i)
      : ['', '']

  const clavePortada = proximo ? `p:${proximo.id}` : extraCargado && evento ? `e:${evento.nombre}` : null
  const conEst = proximo ? proximo.peleas.filter((p) => p.estimacion).length : 0

  const idA = estelarProx ? (estelarProx.id_a ?? estelarProx.estimacion?.id_a ?? idPorNombre(indice, estelarProx.a)) : estelarEv?.id_a ?? null
  const idB = estelarProx ? (estelarProx.id_b ?? estelarProx.estimacion?.id_b ?? idPorNombre(indice, estelarProx.b)) : estelarEv?.id_b ?? null
  const ra = idA ? base?.peleadores.get(idA) : undefined
  const rb = idB ? base?.peleadores.get(idB) : undefined
  const esTitulo = !!(estelarProx?.es_titulo ?? estelarEv?.es_titulo)
  const pA = estelarProx ? (estelarProx.estimacion ? probA(estelarProx.estimacion) : 0.5) : estelarEv ? probA(estelarEv) : 0.5
  const escenaEstelar = useRef({ ra, rb, esTitulo, pA })
  escenaEstelar.current = { ra, rb, esTitulo, pA }

  useEffect(() => {
    if (!clavePortada) return
    const id = requestAnimationFrame(() => mostrarPelea(radar(ra), radar(rb), esTitulo, pA))
    return () => cancelAnimationFrame(id)
  }, [clavePortada, ra, rb, esTitulo, pA])

  // El scroll de la portada es la grúa: baja la cámara del techo a la jaula. Usa gsap.matchMedia para respetar prefers-reduced-motion en vivo.
  useLayoutEffect(() => {
    if (!raiz.current) return
    const mm = gsap.matchMedia()
    mm.add(
      { normal: '(prefers-reduced-motion: no-preference)', reducido: '(prefers-reduced-motion: reduce)' },
      (context) => {
        const reducido = !!context.conditions?.reducido
        ScrollTrigger.create({
          trigger: raiz.current, start: 'top top', end: 'bottom bottom',
          onUpdate: (s) => { escena.progreso = s.progress; escena.energia = s.progress > 0.55 ? (s.progress - 0.55) / 0.45 * 0.6 : 0; ponerHeroe(s.progress < 0.24) },
          onEnterBack: () => {
            const s = escenaEstelar.current
            mostrarPelea(radar(s.ra), radar(s.rb), s.esTitulo, s.pA)
          },
        })
        if (reducido) return
        gsap.timeline({ scrollTrigger: { trigger: raiz.current, start: 'top top', end: 'bottom bottom', scrub: 0.55 } })
          .to('.plano-1', { yPercent: -12, autoAlpha: 0, ease: 'none', duration: 0.14 }, 0.2)
          .fromTo('.plano-2', { yPercent: 12, autoAlpha: 0 }, { yPercent: 0, autoAlpha: 1, ease: 'none', duration: 0.12 }, 0.36)
          .to('.plano-2', { yPercent: -12, autoAlpha: 0, ease: 'none', duration: 0.12 }, 0.6)
          .fromTo('.plano-3', { yPercent: 12, autoAlpha: 0 }, { yPercent: 0, autoAlpha: 1, ease: 'none', duration: 0.12 }, 0.76)
          .fromTo('.indicador-riel span', { scaleY: 0 }, { scaleY: 1, ease: 'none', duration: 1 }, 0)
      },
      raiz,
    )
    return () => mm.revert()
  }, [])

  // Entrada coreografiada (Lead: titular con máscara; Decoración: regla con clip-path; Soporte: pie y cifras con solape no uniforme).
  useLayoutEffect(() => {
    if (!clavePortada || !raiz.current) return
    const mm = gsap.matchMedia()
    mm.add('(prefers-reduced-motion: no-preference)', () => {
      gsap.timeline({ defaults: { ease: 'expo.out' } })
        .from('.plano-1 .linea > span', { yPercent: 105, duration: 0.85, stagger: (i) => i * 0.07, clearProps: 'transform' })
        .from('.plano-1 .portada-meta', { clipPath: 'inset(0 100% 0 0)', duration: 0.55, clearProps: 'clipPath' }, 0.16)
        .from('.plano-1 .portada-pie > div:first-child', { autoAlpha: 0, y: 10, duration: 0.55, clearProps: 'transform,opacity,visibility' }, 0.24)
        .from('.plano-1 .portada-dato', { autoAlpha: 0, y: 8, duration: 0.5, clearProps: 'transform,opacity,visibility' }, 0.31)
    }, raiz)
    return () => mm.revert()
  }, [clavePortada])

  const paisA = ra?.pais ?? estelarProx?.pais_a ?? null
  const paisB = rb?.pais ?? estelarProx?.pais_b ?? null
  const duelo = (l: 'roja' | 'azul', nombre: string, cod: string | null, f: Peleador | undefined, rango: string | null | undefined) => (
    <div data-lado={l}>
      <dt>{nombre} <Bandera c={cod} /></dt>
      <dd>{[rango, f?.record ? `${record(f.record)}` : null, cod ? pais(cod) : null].filter(Boolean).join(' · ') || 'Sin ficha aún'}</dd>
    </div>
  )
  const nomA = estelarProx?.a ?? ra?.nombre ?? null
  const nomB = estelarProx?.b ?? rb?.nombre ?? null

  return (
    <section className="portada" ref={raiz} aria-label="Portada" data-heroe="true">
      <div className="heroe-fondo" aria-hidden="true">
        {mostrarVideo ? (
          <video ref={video} autoPlay muted loop playsInline preload="metadata" poster={`${ARTE}.jpg`}>
            <source src={`${ARTE}.webm`} type="video/webm" />
            <source src={`${ARTE}.mp4`} type="video/mp4" />
          </video>
        ) : <img src={`${ARTE}.jpg`} alt="" />}
      </div>
      <div className="portada-fija">
        <div className="plano plano-1">
          {proximo ? (
            <>
              <h1>
                <span className="linea"><span><Letras texto={l1} /></span></span>
                {l2 && <span className="linea"><span><span className="vs">vs.</span> <Letras texto={l2} /></span></span>}
              </h1>
              <div className="portada-meta" data-oro={esTitulo}>
                <span className="portada-sello" data-oro={esTitulo}>{esTitulo ? 'Pelea por el título' : 'Próxima cartelera'}</span>
                <span className="etiqueta">{proximo.nombre} · {fechaLarga(proximo.fecha.slice(0, 10))}{proximo.lugar ? ` · ${proximo.lugar}` : ''}</span>
              </div>
              {nomA && nomB && <dl className="portada-duelo">{duelo('roja', nomA, paisA, ra, estelarProx?.rango_a)}{duelo('azul', nomB, paisB, rb, estelarProx?.rango_b)}</dl>}
              <div className="portada-pie">
                <div>
                  <p>
                    Cada pelea con datos muestra la probabilidad del favorito mezclando nuestro modelo con las casas de apuestas.
                    Acierta cerca de 2 de cada 3 peleas y no supera a las casas; sirve para leer la noche, no para apostarla.
                  </p>
                  <div className="portada-acciones">
                    {estelarProx && <a className="boton" data-variante="principal" href={`#/proxima/${proxIdx}/0`}>Ver cara a cara estelar</a>}
                    <button type="button" className="boton" onClick={() => document.getElementById('cartelera')?.scrollIntoView({ behavior: esMovimientoReducido() ? 'auto' : 'smooth' })}>Recorrer cartelera</button>
                  </div>
                </div>
                <div className="portada-dato">
                  <div><b><Cuenta valor={proximo.peleas.length} /></b><span className="etiqueta">Peleas en cartelera</span></div>
                  {conEst > 0 && <div><b><Cuenta valor={conEst} /></b><span className="etiqueta">Con estimación</span></div>}
                </div>
              </div>
            </>
          ) : extraCargado && evento ? (
            <>
              <h1>
                <span className="linea"><span><Letras texto={l1} /></span></span>
                {l2 && <span className="linea"><span><span className="vs">vs.</span> <Letras texto={l2} /></span></span>}
              </h1>
              <div className="portada-meta" data-oro={esTitulo}>
                <span className="portada-sello" data-oro={esTitulo}>{esTitulo ? 'Estelar por el título' : 'Cartelera analizada'}</span>
                <span className="etiqueta">{serie} · {fechaLarga(evento.fecha)}{evento.lugar ? ` · ${evento.lugar}` : ''}</span>
              </div>
              {nomA && nomB && <dl className="portada-duelo">{duelo('roja', nomA, paisA, ra, estelarProx?.rango_a)}{duelo('azul', nomB, paisB, rb, estelarProx?.rango_b)}</dl>}
              <div className="portada-pie">
                <div>
                  <p>
                    Probabilidad del favorito mezclando nuestro modelo con las casas de apuestas.
                    Acierta cerca de 2 de cada 3 peleas y no supera a las casas; sirve para leer la noche, no para apostarla.
                  </p>
                  <div className="portada-acciones">
                    {evento.peleas.length > 0 && <a className="boton" data-variante="principal" href={`#/pelea/${evento.peleas.length - 1}`}>Ver cara a cara estelar</a>}
                    <button type="button" className="boton" onClick={() => document.getElementById('cartelera')?.scrollIntoView({ behavior: esMovimientoReducido() ? 'auto' : 'smooth' })}>Recorrer cartelera</button>
                  </div>
                </div>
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

function Cartelera({ base, proximo, proxIdx, extraCargado, indice }: {
  base: Base; proximo: EventoProximo | null; proxIdx: number; extraCargado: boolean; indice: Buscador | null
}) {
  const raiz = useRef<HTMLElement>(null)
  useLayoutEffect(() => {
    if (!raiz.current) return
    const st = ScrollTrigger.create({
      trigger: raiz.current, start: 'top bottom', end: 'bottom bottom',
      onUpdate: (s) => { escena.avance = s.progress },
      onLeaveBack: () => { escena.avance = 0 },
    })
    return () => st.kill()
  }, [base, proximo])

  if (proximo) {
    const items = proximo.peleas.map((p, j) => ({ p, j }))
    const total = items.length
    const ev = base?.evento
    return (
      <section className="cartelera" id="cartelera" ref={raiz} aria-labelledby="titulo-cartelera">
        <div className="cartelera-cabeza">
          <h2 id="titulo-cartelera"><Letras texto="Próxima cartelera" /></h2>
          <p className="etiqueta">{proximo.nombre} · {fechaLarga(proximo.fecha.slice(0, 10))}{proximo.lugar ? ` · ${proximo.lugar}` : ''}</p>
          <p>
            En cada pelea con estimación, la cifra grande es la probabilidad de que gane el favorito. Debajo, por separado, lo que dicen
            nuestro modelo (▲ en la barra) y las casas de apuestas (▼).
          </p>
          <QueSignifica />
        </div>
        {total > 1 && (
          <div className="segmento">
            <div className="segmento-titulo"><h3><Letras texto="Camino a la estelar" /></h3><span className="etiqueta">{`${total - 1} peleas`}</span></div>
            {items.slice(1).reverse().map(({ p, j }, orden) => (
              <TarjetaProxima key={j} p={p} j={j} proxIdx={proxIdx} orden={orden} total={total} base={base} indice={indice} />
            ))}
          </div>
        )}
        {total > 0 ? (
          <div className="segmento">
            <div className="segmento-titulo"><h3><Letras texto="Estelar" /></h3><span className="etiqueta">Cierre de la noche</span></div>
            <TarjetaProxima p={items[0].p} j={items[0].j} proxIdx={proxIdx} orden={total - 1} total={total} base={base} indice={indice} estelar />
          </div>
        ) : (
          <p className="sin-dato bloque-vacio">Peleas por anunciar.</p>
        )}
        {ev && (
          <div className="segmento">
            <div className="segmento-titulo">
              <h3><Letras texto="Última cartelera analizada" /></h3>
              <span className="etiqueta">{ev.nombre} · {fechaLarga(ev.fecha)}</span>
            </div>
            <p className="nota">{ev.lugar ? `${ev.lugar} · ` : ''}{ev.peleas.length} peleas con estimación completa del modelo y casas de apuestas.</p>
            <ul className="agenda-lista">
              {ev.peleas.slice().reverse().map((p, k) => {
                const i = ev.peleas.length - 1 - k
                const a = probA(p)
                const fav = a >= 0.5 ? nombreDe(base!.peleadores, p.id_a) : nombreDe(base!.peleadores, p.id_b)
                return (
                  <li key={i} data-oro={p.es_titulo}>
                    <a href={`#/pelea/${i}`}>
                      <b>{nombreDe(base!.peleadores, p.id_a)} vs. {nombreDe(base!.peleadores, p.id_b)}</b>
                      <span className="esquina-meta">{division(p.division)}{p.es_titulo ? ' · por el título' : ''}</span>
                    </a>
                    <span className="esquina-meta">{fav.split(' ').slice(-1)[0]} {pct(Math.max(a, 1 - a))}</span>
                  </li>
                )
              })}
            </ul>
          </div>
        )}
      </section>
    )
  }

  const peleas = base?.evento.peleas ?? []
  const total = peleas.length
  return (
    <section className="cartelera" id="cartelera" ref={raiz} aria-labelledby="titulo-cartelera">
      <div className="cartelera-cabeza">
        <h2 id="titulo-cartelera"><Letras texto="La cartelera" /></h2>
        <p>
          En cada pelea, la cifra grande es la probabilidad de que gane el favorito. Debajo, por separado, lo que dicen
          nuestro modelo (▲ en la barra) y las casas de apuestas (▼).
        </p>
        <QueSignifica />
      </div>
      <div className="segmento">
        <div className="segmento-titulo"><h3><Letras texto="Camino a la estelar" /></h3><span className="etiqueta">{extraCargado && base ? `${total - 1} peleas` : '…'}</span></div>
        {extraCargado && base
          ? peleas.slice(0, -1).map((p, i) => <Tarjeta key={i} p={p} i={i} total={total} pel={base.peleadores} />)
          : Array.from({ length: 4 }, (_, i) => <TarjetaEsqueleto key={i} />)}
      </div>
      <div className="segmento">
        <div className="segmento-titulo"><h3><Letras texto="Estelar" /></h3><span className="etiqueta">Cierre de la noche</span></div>
        {extraCargado && base ? <Tarjeta p={peleas[total - 1]} i={total - 1} total={total} pel={base.peleadores} estelar /> : <TarjetaEsqueleto estelar />}
      </div>
    </section>
  )
}

function TarjetaProxima({ p, j, proxIdx, orden, total, base, indice, estelar }: {
  p: PeleaProxima; j: number; proxIdx: number; orden: number; total: number; base: Base; indice: Buscador | null; estelar?: boolean
}) {
  const ref = useRef<HTMLAnchorElement>(null)
  const idA = p.id_a ?? p.estimacion?.id_a ?? idPorNombre(indice, p.a)
  const idB = p.id_b ?? p.estimacion?.id_b ?? idPorNombre(indice, p.b)
  const ra = idA ? base?.peleadores.get(idA) : undefined
  const rb = idB ? base?.peleadores.get(idB) : undefined
  const a = p.estimacion ? probA(p.estimacion) : 0.5
  const top = p.estimacion ? metodoProbable(p.estimacion) : null
  const meta = (f: Peleador | undefined, pCod: string | null, rango: string | null) =>
    [rango, f ? record(f.record) : null].filter(Boolean).join(' · ') || (pCod ? pais(pCod) : 'Sin ficha aún')

  useAlEntrar(ref, () => {
    const el = ref.current
    if (!el) return
    el.dataset.encendida = 'true'
  })

  useEffect(() => {
    const el = ref.current
    if (!el) return
    const io = new IntersectionObserver(([e]) => {
      if (e.isIntersecting) { escena.energia = 1; mostrarPelea(radar(ra), radar(rb), p.es_titulo, a) }
    }, { rootMargin: '-45% 0px -45% 0px' })
    io.observe(el)
    return () => io.disconnect()
  }, [a, ra, rb, p.es_titulo])

  return (
    <a
      ref={ref}
      href={`#/proxima/${proxIdx}/${j}`}
      className="pelea"
      data-estelar={!!estelar}
      data-titulo={p.es_titulo}
    >
      <div className="esquina esquina--roja">
        <span className="esquina-marca" /><span className="solo-lector">Esquina roja:</span>
        <span className="esquina-nombre"><Letras texto={p.a} /><Bandera c={ra?.pais ?? p.pais_a} /></span>
        <span className="esquina-meta">{meta(ra, p.pais_a, p.rango_a)}</span>
      </div>
      <div className="centro">
        <div className="centro-pie"><span>{String(orden + 1).padStart(2, '0')} / {total}</span><span>{division(p.division)}{p.es_titulo ? ' · por el título' : ''}</span></div>
        {p.estimacion ? (
          <>
            <Marcador p={p.estimacion} nombreA={p.a} nombreB={p.b} />
            <div className="centro-pie">
              <span>Más probable: <b>{top ? `${(top.lado === 'a' ? p.a : p.b).split(' ').slice(-1)[0]} por ${METODO[top.clave].toLowerCase()}` : 'sin dato'}</b></span>
            </div>
          </>
        ) : (
          <span className="sin-dato">{p.sin_estimacion || 'Sin estimación'}</span>
        )}
      </div>
      <div className="esquina esquina--azul">
        <span className="esquina-marca" /><span className="solo-lector">Esquina azul:</span>
        <span className="esquina-nombre"><Letras texto={p.b} /><Bandera c={rb?.pais ?? p.pais_b} /></span>
        <span className="esquina-meta">{meta(rb, p.pais_b, p.rango_b)}</span>
      </div>
      <span className="solo-lector">Ver cara a cara.</span>
    </a>
  )
}

export function nombreDe(pel: Map<string, Peleador>, id: string) {
  return pel.get(id)?.nombre ?? id.replace(/-/g, ' ')
}

function Tarjeta({ p, i, total, pel, estelar }: { p: Pelea; i: number; total: number; pel: Map<string, Peleador>; estelar?: boolean }) {
  const ref = useRef<HTMLAnchorElement>(null)
  const a = probA(p)
  const top = metodoProbable(p)
  const ra = pel.get(p.id_a), rb = pel.get(p.id_b)

  useAlEntrar(ref, () => {
    const el = ref.current
    if (!el) return
    el.dataset.encendida = 'true'
  })

  // La pelea que cruza el centro de la pantalla es la que enciende las luces de la arena.
  useEffect(() => {
    const el = ref.current
    if (!el) return
    const io = new IntersectionObserver(([e]) => {
      if (e.isIntersecting) { escena.energia = 1; mostrarPelea(radar(ra), radar(rb), p.es_titulo, a) }
    }, { rootMargin: '-45% 0px -45% 0px' })
    io.observe(el)
    return () => io.disconnect()
  }, [a, ra, rb, p.es_titulo])

  return (
    <a
      ref={ref}
      href={`#/pelea/${i}`}
      className="pelea"
      data-estelar={!!estelar}
      data-titulo={p.es_titulo}
      data-vt-pelea={i}
      onClick={() => marcarPelea(document, i)}
    >
      <div className="esquina esquina--roja">
        <span className="esquina-marca" /><span className="solo-lector">Esquina roja:</span>
        <span className="esquina-nombre" data-vt-esquina="roja"><Letras texto={nombreDe(pel, p.id_a)} /><Bandera c={ra?.pais} /></span>
        <span className="esquina-meta">{record(ra?.record ?? null)}</span>
      </div>
      <div className="centro">
        <div className="centro-pie"><span>{String(i + 1).padStart(2, '0')} / {total}</span><span>{division(p.division)}{p.es_titulo ? ' · por el título' : ''}</span></div>
        <Marcador p={p} nombreA={nombreDe(pel, p.id_a)} nombreB={nombreDe(pel, p.id_b)} />
        <div className="centro-pie">
          <span>Más probable: <b>{top ? `${nombreDe(pel, top.lado === 'a' ? p.id_a : p.id_b).split(' ').slice(-1)[0]} por ${METODO[top.clave].toLowerCase()}` : 'sin dato'}</b></span>
        </div>
      </div>
      <div className="esquina esquina--azul">
        <span className="esquina-marca" /><span className="solo-lector">Esquina azul:</span>
        <span className="esquina-nombre" data-vt-esquina="azul"><Letras texto={nombreDe(pel, p.id_b)} /><Bandera c={rb?.pais} /></span>
        <span className="esquina-meta">{record(rb?.record ?? null)}</span>
      </div>
      <span className="solo-lector">Ver cara a cara.</span>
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
