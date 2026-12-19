import { useState } from 'react'
import {
  cinturon, division, record, divisionURL, idPorNombre, mismaDivision, fechaLarga, pct, probA, DIVISIONES, metodoHist, ponerDivision,
  type Buscador, type Evento, type Extra, type Pelea, type PeleaPasada, type Peleador,
} from './datos'
import { Bandera, Boton, Cinturon, Destacado, EstadoVacio } from './ui'
import { Letras } from './Letras'
import { nombreDe } from './Inicio'
import { faltan, useAhora } from './Lateral'
import { CuotaReferencia, Marcador, QueSignifica, favorito } from './Marcador'
import { marcarPelea, marcarPeleador } from './App'

type Props = { base: { evento: Evento; peleadores: Map<string, Peleador> } | null; extra: Extra | null; indice: Buscador | null }

const SinDatos = ({ que }: { que: string }) => <EstadoVacio titulo={que} />
const Filtro = () => {
  const d = divisionURL()
  return d ? (
    <div className="filtro-activo" role="status">
      <span>Filtrado por división: <b>{division(d)}</b></span>
      <Boton onClick={() => ponerDivision(null)}>Ver todas las divisiones</Boton>
    </div>
  ) : null
}
const SECCION = { estelar: 'Estelar', preliminares: 'Preliminares', early: 'Early' }

// Fila ancha de una pelea: rojo a la izquierda, azul a la derecha, división y VS al centro.
function FilaPelea({ href, a, b, paisA, paisB, rangoA, rangoB, division: d, titulo, extra, pelea, peleaIdx, pie, sin }: {
  href: string; a: string; b: string; paisA: string | null; paisB: string | null; rangoA?: string | null; rangoB?: string | null
  division: string | null; titulo: boolean; extra: Extra | null; pelea?: Pelea; peleaIdx?: number; pie?: React.ReactNode; sin?: string | null
}) {
  const lado = (n: string, p: string | null, r: string | null | undefined, c: 'roja' | 'azul') => (
    <div className={`fp-lado fp-${c}`}>
      <span className="fp-texto">
        <span className="fp-nombre" data-vt-esquina={peleaIdx != null ? c : undefined}>{n}<Bandera c={p} /></span>
        <span className="fp-meta">{r && <b className="fp-rango">{r}</b>}<Cinturon c={cinturon(extra?.barra, n)} /></span>
      </span>
    </div>
  )
  return (
    <a className="fila-pelea" href={href} data-oro={titulo} data-vt-pelea={peleaIdx} onClick={peleaIdx != null ? () => marcarPelea(document, peleaIdx) : undefined}>
      {lado(a, paisA, rangoA, 'roja')}
      <div className="fp-centro">
        <span className="fp-division">{division(d)}{titulo && <b> · Por el título</b>}</span>
        <span className="fp-vs">VS</span>
        {pelea ? <Marcador p={pelea} nombreA={a} nombreB={b} /> : <span className="fp-sin">{sin || 'Sin estimación'}</span>}
        {pie}
      </div>
      {lado(b, paisB, rangoB, 'azul')}
    </a>
  )
}

// que = quién acertó o falló, dicho en palabras pegado al resultado
const Marca = ({ ok, que }: { ok: boolean | null; que?: string }) =>
  <span className="marca-ok" data-ok={ok == null ? 'nulo' : ok}>{que ? `${que}: ` : ''}{ok == null ? 'sin dato' : ok ? 'acertó' : 'falló'}</span>

export function Carteleras({ base, extra }: Props) {
  const ahora = useAhora()
  const d = divisionURL()
  const deDiv = (x: string | null) => !d || mismaDivision(x, d)
  const ev = base?.evento
  return (
    <article className="detalle seccion">
      <header className="cabecera-pagina">
        <h1 className="seccion-titulo"><Letras texto="Carteleras" /></h1>
        <p className="nota">Eventos anunciados con cuenta regresiva, la última cartelera analizada completa y el registro histórico pelea por pelea.</p>
      </header>
      <Filtro />
      <section className="bloque bloque--ancho">
        <h2>Próximas</h2>
        <QueSignifica />
        {!extra ? <span className="hueso-esq" style={{ height: 120 }} /> : !extra.inicio?.proximos.length ? <SinDatos que="Sin datos de próximas carteleras." /> :
          extra.inicio.proximos.map((e, k) => (
            <div className="cart-evento" key={e.id} data-oro={e.hay_titulo}>
              <div className="cart-cabeza">
                <h3><Letras texto={e.titular ?? e.nombre} /></h3>
                <span className="lat-cuenta">{faltan(e.inicio_estelar ?? e.fecha, ahora) ?? 'hora sin dato'}</span>
                <span className="esquina-meta">{e.nombre} · {fechaLarga(e.fecha.slice(0, 10))} · {e.lugar ?? 'lugar sin dato'}</span>
                <a className="boton cart-parlay" href={`#/parlay/${k}`}>Armar parlay de esta cartelera</a>
              </div>
              {(['estelar', 'preliminares', 'early'] as const).map((sec) => {
                const ps = e.peleas.map((p, j) => ({ p, j })).filter(({ p }) => (p.seccion ?? 'estelar') === sec && deDiv(p.division))
                return ps.length > 0 && (
                  <div className="fp-seccion" key={sec}>
                    <h4 className="fp-seccion-titulo">{SECCION[sec]}</h4>
                    {ps.map(({ p, j }) => (
                      <FilaPelea key={j} href={`#/proxima/${k}/${j}`} a={p.a} b={p.b} paisA={p.pais_a} paisB={p.pais_b} rangoA={p.rango_a} rangoB={p.rango_b}
                        division={p.division} titulo={p.es_titulo} extra={extra} pelea={p.estimacion ?? undefined} sin={p.sin_estimacion}
                        pie={<CuotaReferencia p={p.estimacion} />} />
                    ))}
                  </div>
                )
              })}
            </div>
          ))}
      </section>
      <section className="bloque bloque--ancho">
        <h2>Analizada con el modelo</h2>
        <p className="nota">La última cartelera con estimación completa y, en cada pelea, si su favorito ganó.</p>
        {ev ? (
          <div className="cart-evento">
            <div className="cart-cabeza"><h3><Letras texto={ev.nombre} /></h3><span className="esquina-meta">{fechaLarga(ev.fecha)} · {ev.lugar}</span></div>
            <div className="fp-seccion">
              {ev.peleas.map((p, i) => deDiv(p.division) && (
                <FilaPelea key={i} href={`#/pelea/${i}`} peleaIdx={i} a={nombreDe(base!.peleadores, p.id_a)} b={nombreDe(base!.peleadores, p.id_b)}
                  paisA={base!.peleadores.get(p.id_a)?.pais ?? null} paisB={base!.peleadores.get(p.id_b)?.pais ?? null}
                  division={p.division} titulo={p.es_titulo} extra={extra} pelea={p}
                  pie={<Marca que="La estimación" ok={p.resultado?.ganador ? (probA(p) >= 0.5) === (p.resultado.ganador === p.id_a) : null} />} />
              )).reverse()}
            </div>
          </div>
        ) : <span className="hueso-esq" style={{ height: 160 }} />}
      </section>
      <section className="bloque bloque--ancho">
        <h2>Pasadas</h2>
        <p className="nota">Pelea por pelea: si nuestro modelo acertó al ganador. Las casas de apuestas aciertan más seguido que nuestro modelo solo.<a href="#/historial">Ver el historial de aciertos por cartelera →</a></p>
        {!extra ? <span className="hueso-esq" style={{ height: 160 }} /> : !extra.carteleras?.pasadas.length ? <SinDatos que="Sin datos de carteleras pasadas." /> :
          extra.carteleras.pasadas.map((e) => {
            const ps = e.peleas.filter((p) => deDiv(p.division))
            const n = ps.filter((p) => p.acierto_modelo != null)
            if (!ps.length) return null
            return (
              <details className="cart-evento" key={e.id}>
                <summary className="cart-cabeza">
                  <h3>{e.nombre}</h3>
                  <span className="esquina-meta">
                    {fechaLarga(e.fecha)} · {n.length ? `nuestro modelo acertó ${n.filter((p) => p.acierto_modelo).length} de ${n.length} · casas ${n.filter((p) => p.acierto_mercado).length} de ${n.filter((p) => p.acierto_mercado != null).length}` : 'sin estimaciones'}
                  </span>
                </summary>
                <ul className="cart-peleas">
                  {ps.map((p, j) => (
                    <li key={j}>
                      <span><a href={`#/peleador/${p.id_a}`} className="c-roja">{p.a}</a> <span className="vs">vs.</span> <a href={`#/peleador/${p.id_b}`} className="c-azul">{p.b}</a></span>
                      <span className="esquina-meta">{p.ganador ? `Ganó ${p.ganador === p.id_a ? p.a : p.ganador === p.id_b ? p.b : p.ganador}${p.metodo ? ` · ${metodoHist(p.metodo)}` : ''}` : 'sin resultado'}{p.p_modelo_a != null ? ` · nuestro modelo: ${favorito(p.p_modelo_a, p.a, p.b)}` : ''}</span>
                      <Marca que="Modelo" ok={p.acierto_modelo} />
                    </li>
                  ))}
                </ul>
              </details>
            )
          })}
      </section>
    </article>
  )
}

export { Peleadores } from './Peleadores'

export function Rankings({ extra, indice }: Props) {
  const d = divisionURL()
  // Libra por libra primero y después por peso, separando rama masculina y femenina.
  const orden = (x: string) => /pound/i.test(x) ? -1 : DIVISIONES.findIndex((v) => mismaDivision(x, v))
  const r = extra?.barra?.rankings.filter((x) => !d || mismaDivision(x.division, d)).slice().sort((a, b) => orden(a.division) - orden(b.division))
  const ramas = r && (['Masculino', 'Femenino'] as const).map((rama) => ({ rama, l: r.filter((x) => /women|mujer|femenin/i.test(x.division) === (rama === 'Femenino')) })).filter((g) => g.l.length)
  return (
    <article className="detalle seccion">
      <header className="cabecera-pagina">
        <h1 className="seccion-titulo"><Letras texto="Rankings" /></h1>
        <p className="nota">Rankings oficiales al {extra?.barra?.rankings_fecha ? fechaLarga(extra.barra.rankings_fecha) : 'corte actual'}. Son los de la organización, no del modelo.</p>
      </header>
      <Filtro />
      {!extra ? <span className="hueso-esq" style={{ height: 200 }} /> : !r?.length ? (
        <EstadoVacio titulo="Sin datos de rankings para este filtro" accion={d ? { rotulo: 'Ver todas las divisiones', onClick: () => ponerDivision(null) } : undefined} />
      ) : (
        <>
          {ramas!.map(({ rama, l }) => (
          <section className="rama" key={rama}>
          <h2 className="rama-titulo">{rama}</h2>
          <div className="bloques bloques--rank">
            {l.map((x) => (
              <section className="bloque" key={x.division}>
                <h2><Letras texto={division(x.division)} /></h2>
                {x.peleadores[0] && (() => {
                  // el campeón (o el #1 de libra por libra) va al frente con tipografía, récord y bandera
                  const p = x.peleadores[0]
                  const id = idPorNombre(indice, p.nombre)
                  const ficha = id ? indice?.peleadores.find((y) => y.id === id) : undefined
                  const campeon = p.puesto === 0 || p.puesto === 'C'
                  return <Destacado nombre={p.nombre} href={id ? `#/peleador/${id}` : null} codPais={ficha?.pais} rec={ficha?.record ? record(ficha.record) : null}
                    rotulo={campeon ? (p.interino ? 'Campeón interino' : 'Campeón') : `#${p.puesto}`} oro={campeon ? (p.interino ? 'interino' : 'campeon') : undefined} />
                })()}
                <ol className="ranking">
                  {x.peleadores.slice(1).map((p) => {
                    const campeon = p.puesto === 0 || p.puesto === 'C'
                    // sin match exacto y único, la fila queda sin enlace: los homónimos ya causaron bugs
                    const id = idPorNombre(indice, p.nombre)
                    const cod = id ? indice?.peleadores.find((y) => y.id === id)?.pais : null
                    return (
                      <li key={`${p.puesto}-${p.nombre}`} data-campeon={campeon} data-interino={!!p.interino}>
                        <span className="puesto">{campeon ? 'C' : p.puesto}</span>
                        {id ? <a href={`#/peleador/${id}`} data-vt-peleador={id} onClick={(e) => marcarPeleador(e.currentTarget)}>{p.nombre}<Bandera c={cod} /></a> : <span>{p.nombre}</span>}
                        {(campeon || p.interino) && <Cinturon c={{ interino: !!p.interino }} />}
                      </li>
                    )
                  })}
                </ol>
              </section>
            ))}
          </div>
          </section>
          ))}
        </>
      )}
    </article>
  )
}

const estadoOk = (ok: boolean | null): 'true' | 'false' | 'nulo' => (ok == null ? 'nulo' : ok ? 'true' : 'false')
const textoOk = (ok: boolean | null) => (ok == null ? 'sin dato' : ok ? 'acertó' : 'falló')
const sinSufijo = (n: string) => n.replace(/\s+(Jr\.?|Sr\.?|II|III|IV)$/i, '')
const lecturaFav = (pA: number, a: string, b: string) => favorito(pA, sinSufijo(a), sinSufijo(b))
const ordinalAsalto = (n: number) => `${n}.${n === 1 || n === 3 ? 'er' : 'º'} asalto`
const metodoEs = (m: string | null) => (m === 'Other' ? 'Otro' : metodoHist(m))

function cierrePelea(p: PeleaPasada) {
  const met = p.metodo ? `${metodoEs(p.metodo)}${p.asalto != null ? ` en el ${ordinalAsalto(p.asalto)}` : ''}` : null
  if (!p.ganador) return met ? `Sin ganador · ${met}` : 'Sin ganador'
  return met ?? 'Resultado sin método'
}

function resumenCartelera(n: number, ok: number, nk: number, okk: number) {
  const mod = n > 0 ? <>El modelo acertó <b>{ok} de {n}</b></> : <>El modelo: sin estimaciones</>
  const cas = nk > 0 ? <>Las casas acertaron <b>{okk} de {nk}</b></> : <>Las casas: sin cuotas</>
  return <>{mod} · {cas}</>
}

function notaHonesta(n: number, ok: number, nk: number, okk: number) {
  if (!n || !nk) return null
  if (okk * n > ok * nk) return `Las casas acertaron más en esta cartelera (${pct(okk / nk)} frente a ${pct(ok / n)}).`
  if (ok * nk > okk * n) return `Nuestro modelo acertó más en esta cartelera (${pct(ok / n)} frente a ${pct(okk / nk)}).`
  return `Acertaron la misma proporción en esta cartelera (${pct(ok / n)}).`
}

// Historial: cómo le fue al modelo cartelera por cartelera, junto al mercado. Si el mercado acierta más, se ve.
export function Historial({ extra }: Props) {
  const [abiertas, setAbiertas] = useState<Record<string, boolean>>({})
  const alternar = (id: string) => setAbiertas((prev) => ({ ...prev, [id]: !prev[id] }))
  const pasadas = extra?.carteleras?.pasadas ?? []
  const filas = pasadas.map((e) => {
    const m = e.peleas.filter((p) => p.acierto_modelo != null)
    const k = e.peleas.filter((p) => p.acierto_mercado != null)
    return { e, n: m.length, ok: m.filter((p) => p.acierto_modelo).length, nk: k.length, okk: k.filter((p) => p.acierto_mercado).length }
  })
  const suma = filas.reduce((s, f) => ({ n: s.n + f.n, ok: s.ok + f.ok, nk: s.nk + f.nk, okk: s.okk + f.okk }), { n: 0, ok: 0, nk: 0, okk: 0 })
  const acum = extra?.barra?.rendimiento?.acumulado
  const serie = filas.filter((f) => f.n > 0).slice().sort((a, b) => a.e.fecha.localeCompare(b.e.fecha))
  const W = 600, H = 150, paso = W / Math.max(serie.length, 1)
  return (
    <article className="detalle seccion">
      <header className="cabecera-pagina">
        <h1 className="seccion-titulo"><Letras texto="Historial" /></h1>
        <p className="nota">Acertar = quien figuraba como favorito ganó la pelea. Comparamos a nuestro modelo frente a las casas de apuestas, cartelera por cartelera.</p>
      </header>
      {!extra ? <span className="hueso-esq" style={{ height: 200 }} /> : !filas.length ? <EstadoVacio titulo="Sin datos de carteleras pasadas" /> : (
        <>
          <div className="hist-resumen">
            <div><span className="etiqueta">Nuestro modelo</span><b>{suma.ok} de {suma.n}</b><span className="hist-sub">peleas acertadas en estas {filas.length} carteleras ({suma.n ? pct(suma.ok / suma.n) : '—'})</span></div>
            <div><span className="etiqueta">Casas de apuestas</span><b>{suma.okk} de {suma.nk}</b><span className="hist-sub">peleas acertadas en las mismas carteleras ({suma.nk ? pct(suma.okk / suma.nk) : '—'})</span></div>
            {acum && acum.acierto_modelo != null && acum.acierto_mercado != null && (
              <div><span className="etiqueta">Desde {acum.desde.slice(0, 4)} · {acum.n.toLocaleString('es-CL')} peleas</span>
                <b>{Math.round(acum.acierto_modelo * 100)} y {Math.round(acum.acierto_mercado * 100)}</b>
                <span className="hist-sub">de cada 100 aciertan nuestro modelo y las casas. {acum.acierto_mercado > acum.acierto_modelo ? 'Las casas aciertan más.' : 'Nuestro modelo acierta más.'}</span></div>
            )}
          </div>
          <figure className="hist-grafico">
            <svg viewBox={`0 0 ${W} ${H + 20}`} role="img" aria-label="Acierto por cartelera en el tiempo: columnas de nuestro modelo y de las casas de apuestas">
              <line x1="0" x2={W} y1={H * 0.5} y2={H * 0.5} className="guia" />
              {serie.map((f, i) => {
                const retraso = Math.round(Math.pow(i / Math.max(serie.length - 1, 1), 0.65) * 170)
                return (
                  <g key={f.e.id} transform={`translate(${i * paso + paso * 0.15},0)`}>
                    <rect className="col-modelo" x="0" width={paso * 0.34} y={H - (f.ok / f.n) * H} height={(f.ok / f.n) * H} style={{ animationDelay: `${retraso}ms` }} />
                    {f.nk > 0 && <rect className="col-mercado" x={paso * 0.36} width={paso * 0.34} y={H - (f.okk / f.nk) * H} height={(f.okk / f.nk) * H} style={{ animationDelay: `${retraso + 35}ms` }} />}
                  </g>
                )
              })}
              <text x="0" y={H + 16} className="oct-txt">{serie[0] ? fechaLarga(serie[0].e.fecha) : ''}</text>
              <text x={W} y={H + 16} className="oct-txt" textAnchor="end">{serie.length ? fechaLarga(serie[serie.length - 1].e.fecha) : ''}</text>
            </svg>
            <figcaption className="octagono-pie"><span><i className="m-prom" style={{ background: 'var(--hueso)' }} />Nuestro modelo</span><span><i className="m-prom" />Casas de apuestas</span><span>Altura = parte de la cartelera acertada · línea punteada: la mitad</span></figcaption>
          </figure>
          <ul className="hist-lista">
            {filas.map(({ e, n, ok, nk, okk }) => {
              const abierta = !!abiertas[e.id]
              const idBoton = `hist-btn-${e.id}`
              const idPanel = `hist-panel-${e.id}`
              const gana = n > 0 && nk > 0 ? (ok * nk > okk * n ? 'modelo' : ok * nk < okk * n ? 'mercado' : 'empate') : undefined
              const honesto = notaHonesta(n, ok, nk, okk)
              return (
                <li key={e.id} className="hist-item" data-abierta={abierta}>
                  <button
                    type="button"
                    id={idBoton}
                    className="hist-fila"
                    aria-expanded={abierta}
                    aria-controls={idPanel}
                    onClick={() => alternar(e.id)}
                  >
                    <span className="hist-nombre"><b>{e.nombre}</b><span className="esquina-meta">{fechaLarga(e.fecha)}</span></span>
                    <span className="hist-cuadros" aria-label={`Modelo: ${ok} de ${n}`}>
                      {e.peleas.map((p, j) => <i key={j} data-ok={estadoOk(p.acierto_modelo)} />)}
                    </span>
                    <span className="hist-cifra" data-gana={gana}>
                      Modelo <b>{n ? `${ok} de ${n}` : '—'}</b> · Casas <b>{nk ? `${okk} de ${nk}` : '—'}</b>
                    </span>
                    <span className="hist-signo" aria-hidden="true" />
                  </button>
                  <div
                    id={idPanel}
                    role="region"
                    aria-labelledby={idBoton}
                    className="hist-despliegue"
                    data-abierta={abierta}
                    inert={!abierta}
                    onKeyDown={(ev) => {
                      if (ev.key === 'Escape' && abierta) {
                        ev.stopPropagation()
                        setAbiertas((prev) => ({ ...prev, [e.id]: false }))
                        document.getElementById(idBoton)?.focus()
                      }
                    }}
                  >
                    <div className="hist-despliegue-int">
                      <div className="hist-detalle">
                        <div className="hist-detalle-cabeza">
                          <div className="hist-resumen-card">
                            <p className="hist-frase">{resumenCartelera(n, ok, nk, okk)}</p>
                            {honesto && <p className="hist-honesto" data-gana={gana}>{honesto}</p>}
                          </div>
                          <div className="hist-tiras">
                            <div className="hist-tira">
                              <span className="hist-tira-rotulo"><b className="ley-modelo" aria-hidden="true">▲</b> Modelo</span>
                              <span className="hist-cuadros" aria-label={`Aciertos del modelo pelea por pelea: ${ok} de ${n}`}>
                                {e.peleas.map((p, j) => <i key={j} data-ok={estadoOk(p.acierto_modelo)} title={`${p.a} vs. ${p.b}`} />)}
                              </span>
                            </div>
                            <div className="hist-tira">
                              <span className="hist-tira-rotulo"><b className="ley-mercado" aria-hidden="true">▼</b> Casas</span>
                              <span className="hist-cuadros" aria-label={`Aciertos de las casas pelea por pelea: ${okk} de ${nk}`}>
                                {e.peleas.map((p, j) => <i key={j} data-ok={estadoOk(p.acierto_mercado)} title={`${p.a} vs. ${p.b}`} />)}
                              </span>
                            </div>
                          </div>
                        </div>
                        <ul className="hist-peleas">
                          {e.peleas.map((p, j) => {
                            const ganaA = p.ganador != null && p.ganador === p.id_a
                            const ganaB = p.ganador != null && p.ganador === p.id_b
                            const ganadorEsq = ganaA ? 'roja' : ganaB ? 'azul' : 'nulo'
                            const estadoA = ganaA ? 'ganador' : ganaB ? 'perdedor' : 'neutro'
                            const estadoB = ganaB ? 'ganador' : ganaA ? 'perdedor' : 'neutro'
                            const okMod = estadoOk(p.acierto_modelo)
                            const okMer = estadoOk(p.acierto_mercado)
                            return (
                              <li key={j} className="hist-pelea" data-ganador={ganadorEsq}>
                                <div className="hist-combate">
                                  <div className="hist-duelo">
                                    <span className="hist-esquina">
                                      <a href={`#/peleador/${p.id_a}`} className="hist-peleador" data-esquina="roja" data-estado={estadoA}>{p.a}</a>
                                      {ganaA && <span className="hist-gano" data-esquina="roja">Ganó</span>}
                                    </span>
                                    <span className="hist-vs">vs.</span>
                                    <span className="hist-esquina">
                                      <a href={`#/peleador/${p.id_b}`} className="hist-peleador" data-esquina="azul" data-estado={estadoB}>{p.b}</a>
                                      {ganaB && <span className="hist-gano" data-esquina="azul">Ganó</span>}
                                    </span>
                                  </div>
                                  <div className="hist-metodo">
                                    <span className="hist-div">{division(p.division)}</span>
                                    <span aria-hidden="true">·</span>
                                    <span className="hist-cierre">{cierrePelea(p)}</span>
                                  </div>
                                </div>
                                <div className="hist-lecturas">
                                  <div className="hist-lectura" data-ok={okMod}>
                                    <span className="hist-quien">
                                      <b className="ley-modelo" aria-hidden="true">▲</b> Nuestro modelo:{' '}
                                      <b>{p.p_modelo_a != null ? lecturaFav(p.p_modelo_a, p.a, p.b) : 'sin estimación'}</b>
                                    </span>
                                    <span className="hist-marca" data-ok={okMod}><i aria-hidden="true" />{textoOk(p.acierto_modelo)}</span>
                                  </div>
                                  <div className="hist-lectura" data-ok={okMer}>
                                    <span className="hist-quien">
                                      <b className="ley-mercado" aria-hidden="true">▼</b> Casas de apuestas:{' '}
                                      <b>{p.p_mercado_a != null ? lecturaFav(p.p_mercado_a, p.a, p.b) : 'sin cuota'}</b>
                                    </span>
                                    <span className="hist-marca" data-ok={okMer}><i aria-hidden="true" />{textoOk(p.acierto_mercado)}</span>
                                  </div>
                                </div>
                              </li>
                            )
                          })}
                        </ul>
                      </div>
                    </div>
                  </div>
                </li>
              )
            })}
          </ul>
        </>
      )}
    </article>
  )
}
