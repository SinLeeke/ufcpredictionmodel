import { useEffect, useRef, useState } from 'react'
import gsap from 'gsap'
import {
  anotarReciente, cinturon, guardarLista, idPorNombre, leerLista, radar, tieneEstadisticas, type Extra, division, ESTADISTICAS, fechaLarga, guardia, metodoHist, pais, record,
  type Buscador, type Evento, type Peleador,
} from './datos'
import { Boton, Cinturon, Cuenta, EstadoVacio, Ficha, NombreFicha } from './ui'
import { mostrarPelea } from './escena'
import { Letras } from './Letras'
import { Octagono } from './Octagono'

type Base = { evento: Evento; peleadores: Map<string, Peleador> } | null

// Serie de ELO como línea que se dibuja al aparecer (stroke-dashoffset) con gsap.matchMedia para prefers-reduced-motion en vivo.
function GraficoElo({ serie }: { serie: Peleador['elo'] }) {
  const ref = useRef<SVGSVGElement>(null)
  useEffect(() => {
    const svg = ref.current
    if (!svg || serie.length < 2) return
    const mm = gsap.matchMedia()
    mm.add(
      { normal: '(prefers-reduced-motion: no-preference)', reducido: '(prefers-reduced-motion: reduce)' },
      (ctx) => {
        const reducido = !!ctx.conditions?.reducido
        const linea = svg.querySelector<SVGPathElement>('.trazo')
        if (!linea) return
        if (reducido) {
          gsap.set(linea, { clearProps: 'strokeDasharray,strokeDashoffset' })
          gsap.set('.punto', { autoAlpha: 1, scale: 1 })
          return
        }
        const largo = linea.getTotalLength()
        gsap.fromTo(linea, { strokeDasharray: largo, strokeDashoffset: largo }, { strokeDashoffset: 0, duration: 0.85, ease: 'power2.out' })
        gsap.fromTo('.punto', { autoAlpha: 0, scale: 0.9, transformOrigin: '50% 50%' }, { autoAlpha: 1, scale: 1, duration: 0.22, stagger: { amount: 0.2, ease: 'power2.out' }, delay: 0.18 })
      },
      svg,
    )
    return () => mm.revert()
  }, [serie])
  if (serie.length < 2) return <p className="nota">{serie.length ? 'Solo hay un punto de ELO: no alcanza para una línea.' : 'Sin historial de ELO antes de esta noche.'}</p>
  const vals = serie.map((s) => s.valor)
  const min = Math.min(...vals), max = Math.max(...vals)
  const W = 600, H = 140, pad = 8
  const x = (k: number) => pad + (k / (serie.length - 1)) * (W - pad * 2)
  const y = (v: number) => H - pad - ((v - min) / (max - min || 1)) * (H - pad * 2)
  const d = serie.map((s, k) => `${k ? 'L' : 'M'}${x(k).toFixed(1)} ${y(s.valor).toFixed(1)}`).join(' ')
  return (
    <figure className="grafico-elo">
      <svg ref={ref} className="grafico" viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`ELO de ${Math.round(vals[0])} a ${Math.round(vals[vals.length - 1])} en ${serie.length} peleas`}>
        <line x1="0" x2={W} y1={y(1500)} y2={y(1500)} className="guia" />
        <path className="trazo" d={d} />
        {serie.map((s, k) => <circle key={k} className="punto" cx={x(k)} cy={y(s.valor)} r="3.5" />)}
      </svg>
      <figcaption className="grafico-pie etiqueta">
        <span>{fechaLarga(serie[0].fecha)}</span>
        <span>Máx. {Math.round(max)} · mín. {Math.round(min)}</span>
        <span>{fechaLarga(serie[serie.length - 1].fecha)}</span>
      </figcaption>
    </figure>
  )
}

function Estadisticas({ f }: { f: Peleador }) {
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const raiz = ref.current
    if (!raiz) return
    const mm = gsap.matchMedia()
    let io: IntersectionObserver | null = null
    mm.add(
      { normal: '(prefers-reduced-motion: no-preference)', reducido: '(prefers-reduced-motion: reduce)' },
      (ctx) => {
        const reducido = !!ctx.conditions?.reducido
        const els = [...raiz.querySelectorAll<HTMLElement>('[data-v]')]
        if (!els.length) return
        if (reducido) {
          gsap.set(els, { scaleX: (_, el: HTMLElement) => +el.dataset.v! })
          return
        }
        io = new IntersectionObserver(([e]) => {
          if (!e.isIntersecting) return
          io?.disconnect()
          ctx.add(() => {
            gsap.to(els, {
              scaleX: (_, el: HTMLElement) => +el.dataset.v!,
              duration: 0.62,
              stagger: { amount: 0.16, ease: 'power2.out' },
              ease: 'power3.out',
              overwrite: 'auto',
            })
          })
        }, { rootMargin: '-8% 0px' })
        io.observe(raiz)
        return () => io?.disconnect()
      },
      raiz,
    )
    return () => {
      io?.disconnect()
      mm.revert()
    }
  }, [f.id])
  return (
    <div className="tabla-sola" ref={ref}>
      {ESTADISTICAS.map((s) => {
        const st = f.estadisticas?.[s.clave]
        const v = st?.peleador ?? null, prom = st?.promedio_division ?? null
        const tope = Math.max(v ?? 0, prom ?? 0) * 1.25 || 1
        const fmt = (n: number) => (s.unidad === '%' ? `${Math.round(n)} %` : n.toLocaleString('es-CL', { maximumFractionDigits: 2 }))
        return (
          <div className="fila-sola" key={s.clave} data-sobre={v != null && prom != null ? (v > prom) !== !!s.invertida : undefined}>
            <span className="etiqueta">{s.nombre}</span>
            <span className="barra-sola"><span data-v={(v ?? 0) / tope} />{prom != null && <i className="promedio" style={{ ['--x' as string]: prom / tope }} />}</span>
            <span className="valor">{v == null ? <span className="guion-vacio" aria-label="No disponible">—</span> : fmt(v)}</span>
          </div>
        )
      })}
    </div>
  )
}

export function Perfil({ base, id, indice, extra }: { base: Base; id: string; indice: Buscador | null; extra: Extra | null }) {
  const [sigo, setSigo] = useState(() => leerLista('seguidos').some((g) => g.id === id))
  const [pulso, setPulso] = useState(false)
  const [aviso, setAviso] = useState('')
  useEffect(() => { setSigo(leerLista('seguidos').some((g) => g.id === id)); setPulso(false); setAviso('') }, [id])
  const f = base?.peleadores.get(id)
  const listo = !!base

  const i = base ? base.evento.peleas.findIndex((p) => p.id_a === id || p.id_b === id) : -1
  let proxMatch: { e: number; j: number; lado: 'roja' | 'azul' } | null = null
  if (i < 0 && extra?.inicio?.proximos) {
    outer: for (const [ek, evP] of extra.inicio.proximos.entries()) {
      for (const [jk, pp] of evP.peleas.entries()) {
        const ia = pp.id_a ?? pp.estimacion?.id_a ?? idPorNombre(indice, pp.a)
        const ib = pp.id_b ?? pp.estimacion?.id_b ?? idPorNombre(indice, pp.b)
        if (ia === id || ib === id) {
          proxMatch = { e: ek, j: jk, lado: ib === id ? 'azul' : 'roja' }
          break outer
        }
      }
    }
  }
  const lado = i >= 0 ? (base!.evento.peleas[i].id_b === id ? 'azul' : 'roja') : (proxMatch?.lado ?? 'roja')
  const hrefCara = i >= 0 ? `#/pelea/${i}` : proxMatch ? `#/proxima/${proxMatch.e}/${proxMatch.j}` : null
  const corto = !f ? indice?.peleadores.find((p) => p.id === id) : undefined
  const nombre = f?.nombre ?? corto?.nombre
  const debut = !!(f?.debutante || corto?.debutante)
  const conStats = tieneEstadisticas(f)
  const cinto = cinturon(extra?.barra, nombre)
  const ultimoElo = f?.elo.length ? f.elo[f.elo.length - 1].valor : null
  const cifrasDisponibles = f ? [
    ...(f.record ? [
      { valor: f.record.ganadas, rotulo: 'Ganadas', r: 0 },
      { valor: f.record.perdidas, rotulo: 'Perdidas', r: 0.08 },
      { valor: f.record.empates, rotulo: 'Empates', r: 0.16 },
    ] : []),
    ...(f.edad != null ? [{ valor: f.edad, rotulo: 'Años', r: 0.24 }] : []),
    ...(f.estatura_cm != null && (debut || !conStats) ? [{ valor: Math.round(f.estatura_cm), rotulo: 'Estatura (cm)', r: 0.28 }] : []),
    ...(f.alcance_cm != null ? [{ valor: Math.round(f.alcance_cm), rotulo: 'Alcance (cm)', r: 0.32 }] : []),
    ...(ultimoElo != null ? [{ valor: Math.round(ultimoElo), rotulo: 'Nivel ELO (todos parten en 1500)', r: 0.4 }] : []),
  ] : []
  // En la lona: el peleador (rojo) contra el promedio de su división (azul).
  useEffect(() => { if (base) mostrarPelea(radar(f), radar(f, true), false) }, [base, f])
  useEffect(() => { if (nombre) anotarReciente({ id, nombre }) }, [id, nombre])
  const seguir = () => {
    const nuevo = !sigo
    const l = leerLista('seguidos').filter((g) => g.id !== id)
    guardarLista('seguidos', nuevo ? [{ id, nombre: nombre! }, ...l] : l)
    setSigo(nuevo)
    setAviso(nuevo ? `Siguiendo a ${nombre}` : `Dejaste de seguir a ${nombre}`)
    setPulso(true)
    setTimeout(() => setPulso(false), 240)
  }

  return (
    <article className="detalle">
      <a className="boton volver" href={hrefCara ?? '#/'}>{hrefCara ? '← Su pelea' : '← Cartelera'}</a>
      <header className="perfil-cabeza" data-oro={!!cinto}>
        <Ficha
          lado={lado}
          oro={!!cinto}
          codPais={(f ?? corto)?.pais}
          titulo={nombre ? (
            <h1 className="ficha-nombre" data-vt-peleador={id} data-vt-fijo="vt-perfil" style={{ viewTransitionName: 'vt-perfil' }}><NombreFicha nombre={nombre} /></h1>
          ) : (
            <span className="hueso-esq esq-titular" style={{ height: 'clamp(3rem, 7vw, 6rem)' }} />
          )}
          linea={f || corto ? [(f ?? corto)!.pais ? pais((f ?? corto)!.pais) : null, division((f ?? corto)!.division)].filter(Boolean).join(' · ') : ' '}
          datos={([
            ['Estatura', f?.estatura_cm != null ? `${Math.round(f.estatura_cm)} cm` : null],
            ['Edad', f?.edad != null ? `${f.edad} años` : null],
            ['Alcance', f?.alcance_cm != null ? `${Math.round(f.alcance_cm)} cm` : null],
            ['Apodo', f?.apodo ? `«${f.apodo}»` : null],
            ['Guardia', f?.guardia ? guardia(f.guardia) : null],
            ['Récord', (f ?? corto)?.record ? record((f ?? corto)!.record) : null],
          ] as [string, string | null][]).filter((x): x is [string, string] => x[1] != null)}
        >
          {(debut || cinto) && (
            <div className="perfil-meta">
              {debut && <span className="sello-debut">Debuta en UFC</span>}
              <Cinturon c={cinto} />
            </div>
          )}
        </Ficha>
        <div className="perfil-titulo">
          {nombre && (
            <div className="acciones">
              <Boton className={pulso ? 'pulso-ok' : undefined} variante={sigo ? undefined : 'principal'} onClick={seguir} aria-pressed={sigo} aria-label={sigo ? `Dejar de seguir a ${nombre}` : `Seguir a ${nombre}`}>
                {sigo ? 'Siguiendo' : 'Seguir peleador'}
              </Boton>
              <span className="solo-lector" aria-live="polite">{aviso}</span>
              {hrefCara && <a className="boton" href={hrefCara}>Ver su cara a cara</a>}
            </div>
          )}
        </div>
      </header>

      {base && !f && indice && !corto ? (
        <EstadoVacio
          titulo="Peleador no encontrado"
          detalle="No existe un registro con ese identificador en los datos exportados."
          accion={{ rotulo: 'Abrir catálogo de peleadores', href: '#/peleadores' }}
        />
      ) : base && !f ? (
        <section className="bloque">
          <h2><Letras texto="Ficha corta" /></h2>
          <div className="cifras">
            <div className="cifra"><b>{corto ? record(corto.record) : <span className="hueso-esq" style={{ height: 40, width: 100 }} />}</b><span className="etiqueta">Récord G-P-E</span></div>
          </div>
          <p className="nota">De este perfil figuran los datos básicos del catálogo (división, récord y país), sin desglose de estadísticas por minuto.</p>
          {nombre && <Octagono roja={{ nombre, v: null }} azul={{ nombre: 'Promedio de la división', v: null }} />}
        </section>
      ) : (
        <>
          {(!f || cifrasDisponibles.length > 0) && (
            <div className="cifras">
              {f && listo ? (
                cifrasDisponibles.map((c) => (
                  <div className="cifra" key={c.rotulo}><b><Cuenta valor={c.valor} retraso={c.r} /></b><span className="etiqueta">{c.rotulo}</span></div>
                ))
              ) : (
                Array.from({ length: 6 }, (_, k) => <div className="cifra" key={k}><span className="hueso-esq" style={{ height: 40, width: 72 }} /><span className="hueso-esq" style={{ height: 12, width: 90, marginTop: 6 }} /></div>)
              )}
            </div>
          )}
          <div className="bloques">
            <section className="bloque bloque--ancho">
              <h2>El octágono</h2>
              {f && listo ? (
                <Octagono
                  roja={{ nombre: f.nombre, v: radar(f), motivo: f.debutante ? 'debuta en UFC' : undefined }}
                  azul={{ nombre: `Promedio ${division(f.division).toLowerCase()}`, v: radar(f, true) }}
                />
              ) : <span className="hueso-esq" style={{ height: 320 }} />}
              <p className="nota">Sus 8 tasas contra el promedio de su división (anillo marcado). Golpes recibidos va invertido: más afuera = recibe menos. Punteado = sin datos, no cero.</p>
            </section>
            <section className="bloque">
              <h2>Nivel en el tiempo (ELO)</h2>
              {f && listo ? <GraficoElo serie={f.elo} /> : <span className="hueso-esq" style={{ height: 172 }} />}
              <p className="nota">El ELO es un puntaje de nivel: sube al ganar y baja al perder, más si el rival era bueno. Todos parten en 1500 (la línea punteada).</p>
            </section>
            <section className="bloque">
              <h2>Estadísticas</h2>
              {f && listo ? (
                conStats ? (
                  <>
                    <Estadisticas f={f} />
                    <p className="nota">La marca clara es el promedio de la división. Guardia: {guardia(f.guardia)}; estatura: {f.estatura_cm != null ? `${Math.round(f.estatura_cm)} cm` : 'no registrada'}.</p>
                  </>
                ) : (
                  <div className="falta-lado" data-lado={lado}>
                    <p className="falta-titulo">{f.debutante ? 'Debuta en UFC: aún no hay estadísticas de pelea' : 'Aún no hay estadísticas de pelea registradas en UFC'}</p>
                    <p className="nota">
                      Las tasas de golpeo, derribo y defensa se calculan tras su primer combate oficial.
                      {(f.guardia || f.estatura_cm != null) && ` Ficha registrada: ${[f.guardia ? `guardia ${guardia(f.guardia).toLowerCase()}` : null, f.estatura_cm != null ? `${Math.round(f.estatura_cm)} cm` : null].filter(Boolean).join(' · ')}.`}
                    </p>
                  </div>
                )
              ) : <div className="tabla-sola">{ESTADISTICAS.map((s) => <div className="fila-sola" key={s.clave}><span className="hueso-esq" style={{ height: 10 }} /><span className="hueso-esq" style={{ height: 10 }} /><span className="hueso-esq" style={{ height: 10 }} /></div>)}</div>}
            </section>
            <section className="bloque">
              <h2>Últimas peleas</h2>
              <div className="historial">
                {f && listo ? (
                  f.ultimas_peleas.length ? f.ultimas_peleas.map((u, k) => (
                    <div className="historial-fila aparece" key={k} style={{ animationDelay: `${Math.min(140, Math.round(Math.pow(k, 0.72) * 44))}ms` }}>
                      <span className="r" data-v={u.resultado}>{u.resultado}</span>
                      <span>
                        {base!.peleadores.has(u.rival_id) ? <a href={`#/peleador/${u.rival_id}`}>{u.rival}</a> : u.rival}
                        <span className="esquina-meta"> · {metodoHist(u.metodo)}{u.asalto ? `, asalto ${u.asalto}` : ''}</span>
                      </span>
                      <span className="esquina-meta">{new Date(`${u.fecha}T12:00:00`).toLocaleDateString('es-CL', { month: 'short', year: 'numeric' })}</span>
                    </div>
                  )) : <p className="nota">{f.debutante ? 'Debuta en UFC: aún no registra combates previos en la organización.' : 'Su historial en los datos empieza esta noche.'}</p>
                ) : (
                  Array.from({ length: 5 }, (_, k) => <div className="historial-fila" key={k}><span className="hueso-esq" style={{ height: 18 }} /><span className="hueso-esq" style={{ height: 12 }} /><span className="hueso-esq" style={{ height: 12, width: 64 }} /></div>)
                )}
              </div>
            </section>
          </div>
          {hrefCara && <div className="acciones"><a className="boton" data-variante="principal" href={hrefCara}>Ver su cara a cara</a></div>}
        </>
      )}
    </article>
  )
}
