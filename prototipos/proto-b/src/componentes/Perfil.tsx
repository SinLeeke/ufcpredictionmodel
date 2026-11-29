import { useEffect, useState } from 'react'
import {
  cargarBuscador, cargarFichas, division, ESTADISTICAS, fecha, guardia, metodo, nombreDe, pais, vt, type Evento, type Peleador,
} from '../datos'
import { copiarEnlace } from './CaraACara'
import { Barra, Boton, Cifra, Esq, GraficoElo, Retrato } from './piezas'

type Breve = { id: string; nombre: string; division: string; record: Peleador['record']; pais: string | null }

export default function Perfil({ evento, peleadores, id }: {
  evento: Evento | null; peleadores: Map<string, Peleador> | null; id: string
}) {
  const [ficha, setFicha] = useState<Peleador | null | undefined>(undefined)
  const [breve, setBreve] = useState<Breve | null>(null)
  useEffect(() => {
    let vivo = true
    cargarFichas([id]).then(([f]) => {
      if (!vivo) return
      setFicha(f)
      // Fuera de esta cartelera solo existe la fila del buscador.
      if (!f) cargarBuscador().then((b) => vivo && setBreve(b.peleadores.find((p) => p.id === id) ?? null))
    })
    return () => { vivo = false }
  }, [id])

  const idx = evento?.peleas.findIndex((p) => p.id_a === id || p.id_b === id) ?? -1
  const tinta = idx >= 0 && evento!.peleas[idx].id_b === id ? 'tinta' : 'rosa'
  const nombre = ficha?.nombre ?? breve?.nombre ?? (peleadores?.has(id) ? nombreDe(peleadores, id) : null)
  const cargando = ficha === undefined
  const elo = ficha ? ficha.elo.filter((e) => e.division === ficha.division) : []

  return (
    <main className={`vista-detalle perfil perfil--${tinta}`}>
      <nav className="detalle__nav" aria-label="Navegación del perfil">
        <a className="enlace-flecha" href={idx >= 0 ? `#/pelea/${idx}` : '#/'}>{idx >= 0 ? '← Su pelea' : '← Cartelera'}</a>
        <Boton onClick={copiarEnlace} textoCargando="Copiando" textoListo="Enlace copiado">Copiar enlace</Boton>
      </nav>

      <p className="detalle__meta">
        {ficha ? <>{division(ficha.division)} · {pais(ficha.pais)} · Guardia {guardia(ficha.guardia).toLowerCase()}</>
          : breve ? <>{division(breve.division)} · {pais(breve.pais)}</> : <Esq w="30ch" />}
      </p>
      <h1 className="perfil__nombre" style={{ viewTransitionName: vt(id) }}>
        {nombre ?? (cargando ? <Esq h="0.8em" w="70%" /> : 'Peleador no encontrado')}
      </h1>
      {ficha?.apodo && <p className="perfil__apodo">“{ficha.apodo}”</p>}

      <section className="perfil__cabeza">
        {nombre ? <Retrato nombre={nombre} tinta={tinta} desfase={4} guardia={ficha?.guardia} division={ficha?.division ?? breve?.division} className="perfil__retrato" />
          : <Esq className="perfil__retrato" h="auto" />}
        <div className="perfil__record" aria-label="Récord en UFC">
          {(['ganadas', 'perdidas', 'empates'] as const).map((k, j) => {
            const r = ficha?.record ?? breve?.record
            return (
              <div className="perfil__marca" key={k}>
                {r ? <Cifra valor={r[k]} retraso={j * 0.12} className={`perfil__num ${k === 'ganadas' ? `t-${tinta}-texto` : ''}`} /> : <Esq w="1.2ch" h="0.82em" className="perfil__num" />}
                <span className="rotulo">{k}</span>
              </div>
            )
          })}
          <p className="perfil__nota">Récord dentro de la cobertura de UFCStats, a la fecha de la cartelera.</p>
        </div>
      </section>

      {!cargando && !ficha && (
        <p className="perfil__limite">
          Este prototipo solo tiene la ficha completa de quienes pelearon en la cartelera del
          {evento ? ` ${fecha(evento.fecha)}` : ' evento cargado'}. De {nombre ?? 'este peleador'} hay nombre, división, récord y país.
        </p>
      )}

      {(cargando || ficha) && (
        <>
          <section className="bloque">
            <header className="bloque__cab"><h2>ELO en su división</h2><p>Valor tras cada pelea con ganador, hasta la fecha del evento.</p></header>
            <div className="bloque__cuerpo">
              {cargando ? <Esq h="200px" /> : elo.length > 1
                ? <div className="perfil__elo">
                  <GraficoElo puntos={elo} tinta={tinta} />
                  <div className="perfil__elo-ejes">
                    <span>{fecha(elo[0].fecha, { month: 'short', year: 'numeric' })}</span>
                    <span>Último: <Cifra valor={Math.round(elo[elo.length - 1].valor)} className="perfil__elo-valor" /></span>
                    <span>{fecha(elo[elo.length - 1].fecha, { month: 'short', year: 'numeric' })}</span>
                  </div>
                </div>
                : <p className="sin-dato">Sin historial: su registro en UFCStats empieza en esta cartelera.</p>}
            </div>
          </section>

          <section className="bloque">
            <header className="bloque__cab"><h2>Frente a su división</h2><p>La marca fina es el promedio de la división.</p></header>
            <div className="bloque__cuerpo stats-lista">
              {ESTADISTICAS.map((s, j) => {
                const v = ficha?.estadisticas[s.clave]
                const max = Math.max(1e-6, v?.peleador ?? 0, v?.promedio_division ?? 0) * 1.15
                return (
                  <div className="stat" key={s.clave}>
                    <span className="stat__nombre">{s.nombre}</span>
                    {cargando ? <><Esq w="5ch" className="stat__valor" /><Esq h="10px" /></>
                      : v?.peleador == null ? <><span className="stat__valor sin-dato">sin dato</span><Barra valor={0} tinta={tinta} /></>
                        : <>
                          <Cifra valor={v.peleador} decimales={s.decimales} sufijo={s.unidad === '%' ? ' %' : ''} className="stat__valor" />
                          <Barra valor={v.peleador / max} tinta={tinta} retraso={j * 0.05} marca={v.promedio_division == null ? undefined : v.promedio_division / max} />
                        </>}
                  </div>
                )
              })}
            </div>
          </section>

          <section className="bloque">
            <header className="bloque__cab"><h2>Últimas peleas</h2><p>De la más reciente a la más antigua.</p></header>
            <div className="bloque__cuerpo">
              {cargando ? <ol className="ultimas">{Array.from({ length: 5 }, (_, k) => <li key={k}><Esq w="100%" /></li>)}</ol>
                : ficha!.ultimas_peleas.length === 0 ? <p className="sin-dato">Sin peleas previas registradas.</p>
                  : <ol className="ultimas">
                    {ficha!.ultimas_peleas.map((u) => (
                      <li key={u.fecha + u.rival_id}>
                        <span className={`ultimas__res ultimas__res--${u.resultado}`} aria-label={{ G: 'Ganó', P: 'Perdió', E: 'Empate' }[u.resultado] ?? u.resultado}>{u.resultado}</span>
                        <span className="ultimas__rival">{u.rival}</span>
                        <span className="ultimas__met">{metodo(u.metodo)} · asalto {u.asalto}</span>
                        <span className="ultimas__fecha">{fecha(u.fecha, { day: 'numeric', month: 'short', year: 'numeric' })}</span>
                      </li>
                    ))}
                  </ol>}
            </div>
          </section>
        </>
      )}
    </main>
  )
}
