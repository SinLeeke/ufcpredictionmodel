import { useEffect, useRef, useState } from 'react'
import gsap from 'gsap'
import { movimientoReducido } from './escena'
import {
  cargarBuscador, division, esperar, ESTADISTICAS, fechaLarga, guardia, metodoHist, pais, record,
  type Buscador, type Evento, type Peleador,
} from './datos'
import { Cuenta, Retrato, useAlEntrar } from './ui'

type Base = { evento: Evento; peleadores: Map<string, Peleador> } | null

// Serie de ELO como línea que se dibuja al aparecer (stroke-dashoffset).
function GraficoElo({ serie }: { serie: Peleador['elo'] }) {
  const ref = useRef<SVGSVGElement>(null)
  useAlEntrar(ref, () => {
    const linea = ref.current?.querySelector<SVGPathElement>('.trazo')
    if (!linea) return
    const largo = linea.getTotalLength()
    gsap.fromTo(linea, { strokeDasharray: largo, strokeDashoffset: largo }, { strokeDashoffset: 0, duration: movimientoReducido ? 0 : 1.6, ease: 'power2.inOut' })
    gsap.fromTo(ref.current!.querySelectorAll('.punto'), { opacity: 0 }, { opacity: 1, duration: 0.3, stagger: movimientoReducido ? 0 : 0.04, delay: movimientoReducido ? 0 : 0.4 })
  })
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
  useAlEntrar(ref, () => {
    ref.current?.querySelectorAll<HTMLElement>('[data-v]').forEach((el, k) =>
      gsap.to(el, { scaleX: +el.dataset.v!, duration: movimientoReducido ? 0 : 0.9, delay: movimientoReducido ? 0 : k * 0.05, ease: 'power3.out' }),
    )
  })
  return (
    <div className="tabla-sola" ref={ref}>
      {ESTADISTICAS.map((s) => {
        const st = f.estadisticas[s.clave]
        const v = st?.peleador ?? null, prom = st?.promedio_division ?? null
        const tope = Math.max(v ?? 0, prom ?? 0) * 1.25 || 1
        const fmt = (n: number) => (s.unidad === '%' ? `${Math.round(n)} %` : n.toLocaleString('es-CL', { maximumFractionDigits: 2 }))
        return (
          <div className="fila-sola" key={s.clave}>
            <span className="etiqueta">{s.nombre}</span>
            <span className="barra-sola"><span data-v={(v ?? 0) / tope} />{prom != null && <i className="promedio" style={{ ['--x' as string]: prom / tope }} />}</span>
            <span className="valor">{v == null ? <span className="sin-dato">sin dato</span> : fmt(v)}</span>
          </div>
        )
      })}
    </div>
  )
}

export function Perfil({ base, id }: { base: Base; id: string }) {
  const [listo, setListo] = useState(false)
  const [indice, setIndice] = useState<Buscador | null>(null)
  useEffect(() => { setListo(false); esperar(1000).then(() => setListo(true)) }, [id])
  const f = base?.peleadores.get(id)
  useEffect(() => { if (base && !f) cargarBuscador().then(setIndice) }, [base, f])

  const i = base ? base.evento.peleas.findIndex((p) => p.id_a === id || p.id_b === id) : -1
  const lado = i >= 0 && base!.evento.peleas[i].id_b === id ? 'azul' : 'roja'
  const corto = !f ? indice?.peleadores.find((p) => p.id === id) : undefined
  const nombre = f?.nombre ?? corto?.nombre
  const ultimoElo = f?.elo.length ? f.elo[f.elo.length - 1].valor : null

  return (
    <article className="detalle">
      <a className="boton volver" href={i >= 0 ? `#/pelea/${i}` : '#/'}>{i >= 0 ? '← Su pelea' : '← Cartelera'}</a>
      <header className="perfil-cabeza">
        {nombre ? <Retrato nombre={nombre} lado={lado} /> : <span className="retrato hueso-esq" />}
        <div className="perfil-titulo">
          {nombre ? (
            <h1 className="esquina-nombre" data-vt-peleador={id} data-vt-fijo="vt-perfil" style={{ viewTransitionName: 'vt-perfil' }}>{nombre}</h1>
          ) : (
            <span className="hueso-esq esq-titular" style={{ height: 'clamp(3rem, 9vw, 9rem)' }} />
          )}
          <span className="esquina-meta">{f || corto ? `${division((f ?? corto)!.division)} · ${pais((f ?? corto)!.pais)}` : ' '}</span>
        </div>
      </header>

      {base && !f && indice && !corto ? (
        <p className="nota">No hay un peleador con ese identificador en los datos exportados.</p>
      ) : base && !f ? (
        <section className="bloque">
          <h2>Ficha corta</h2>
          <div className="cifras">
            <div className="cifra"><b>{corto ? record(corto.record) : <span className="hueso-esq" style={{ height: 40, width: 100 }} />}</b><span className="etiqueta">Récord G-P-E</span></div>
          </div>
          <p className="nota">En este prototipo solo las 26 personas de la cartelera del 28 de marzo de 2026 tienen ficha completa. Del resto se conoce lo que trae el buscador: división, récord y país.</p>
        </section>
      ) : (
        <>
          <div className="cifras">
            {f && listo ? (
              <>
                <div className="cifra"><b><Cuenta valor={f.record?.ganadas ?? null} /></b><span className="etiqueta">Ganadas</span></div>
                <div className="cifra"><b><Cuenta valor={f.record?.perdidas ?? null} retraso={0.08} /></b><span className="etiqueta">Perdidas</span></div>
                <div className="cifra"><b><Cuenta valor={f.record?.empates ?? null} retraso={0.16} /></b><span className="etiqueta">Empates</span></div>
                <div className="cifra"><b><Cuenta valor={f.edad} retraso={0.24} /></b><span className="etiqueta">Años</span></div>
                <div className="cifra"><b><Cuenta valor={f.alcance_cm == null ? null : Math.round(f.alcance_cm)} retraso={0.32} /></b><span className="etiqueta">Alcance (cm)</span></div>
                <div className="cifra"><b><Cuenta valor={ultimoElo == null ? null : Math.round(ultimoElo)} retraso={0.4} /></b><span className="etiqueta">ELO antes de la noche</span></div>
              </>
            ) : (
              Array.from({ length: 6 }, (_, k) => <div className="cifra" key={k}><span className="hueso-esq" style={{ height: 40, width: 72 }} /><span className="hueso-esq" style={{ height: 12, width: 90, marginTop: 6 }} /></div>)
            )}
          </div>
          <div className="bloques">
            <section className="bloque">
              <h2>ELO en el tiempo</h2>
              {f && listo ? <GraficoElo serie={f.elo} /> : <span className="hueso-esq" style={{ height: 172 }} />}
            </section>
            <section className="bloque">
              <h2>Estadísticas</h2>
              {f && listo ? <Estadisticas f={f} /> : <div className="tabla-sola">{ESTADISTICAS.map((s) => <div className="fila-sola" key={s.clave}><span className="hueso-esq" style={{ height: 10 }} /><span className="hueso-esq" style={{ height: 10 }} /><span className="hueso-esq" style={{ height: 10 }} /></div>)}</div>}
              <p className="nota">La marca clara es el promedio de la división. Guardia: {f ? guardia(f.guardia) : '…'}; estatura: {f?.estatura_cm != null ? `${Math.round(f.estatura_cm)} cm` : 'sin dato'}.</p>
            </section>
            <section className="bloque">
              <h2>Últimas peleas</h2>
              <div className="historial">
                {f && listo ? (
                  f.ultimas_peleas.length ? f.ultimas_peleas.map((u, k) => (
                    <div className="historial-fila aparece" key={k} style={{ animationDelay: `${k * 60}ms` }}>
                      <span className="r" data-v={u.resultado}>{u.resultado}</span>
                      <span>
                        {base!.peleadores.has(u.rival_id) ? <a href={`#/peleador/${u.rival_id}`}>{u.rival}</a> : u.rival}
                        <span className="esquina-meta"> · {metodoHist(u.metodo)}{u.asalto ? `, asalto ${u.asalto}` : ''}</span>
                      </span>
                      <span className="esquina-meta">{new Date(`${u.fecha}T12:00:00`).toLocaleDateString('es-CL', { month: 'short', year: 'numeric' })}</span>
                    </div>
                  )) : <p className="nota">Su historial en los datos empieza esta noche.</p>
                ) : (
                  Array.from({ length: 5 }, (_, k) => <div className="historial-fila" key={k}><span className="hueso-esq" style={{ height: 18 }} /><span className="hueso-esq" style={{ height: 12 }} /><span className="hueso-esq" style={{ height: 12, width: 64 }} /></div>)
                )}
              </div>
            </section>
          </div>
          {i >= 0 && <div className="acciones"><a className="boton" data-variante="principal" href={`#/pelea/${i}`}>Ver su cara a cara</a></div>}
        </>
      )}
    </article>
  )
}
