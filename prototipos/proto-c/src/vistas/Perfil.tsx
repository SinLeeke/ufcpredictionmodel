import { apellido, division, eloEn, ESTADISTICAS, fecha, GUARDIA, metodoTexto, num, pct, record, type Datos } from '../datos'
import { enlace, ir } from '../nav'
import { Boton, Cuenta, Esq, Firma, GraficoElo, useAccion, useEspera } from '../ui'
import { nombreDe, useCampo } from './comun'

const RES: { [k: string]: string } = { G: 'Ganó', P: 'Perdió', E: 'Empate', NC: 'Sin resultado' }

export default function Perfil({ datos, id }: { datos: Datos; id: string }) {
  const P = datos.peleadores.get(id)
  const breve = datos.buscador.peleadores.find((x) => x.id === id)
  const iPelea = datos.evento.peleas.findIndex((f) => f.id_a === id || f.id_b === id)
  const f = datos.evento.peleas[iPelea]
  const lado = f ? (f.id_a === id ? 'a' : 'b') : null
  const listo = useEspera(`perfil-${id}`)
  const [estado, correr] = useAccion(800)
  useCampo(f ? f.probabilidades.mezcla.a : 0.5, { tenue: 0.92 })

  const nombre = P?.nombre ?? breve?.nombre
  if (!nombre) return <div className="vista"><p>No encontramos a ese peleador. <a {...enlace('/cartelera')}>Ir a la cartelera</a></p></div>
  const rival = f ? (lado === 'a' ? f.id_b : f.id_a) : null
  const pPropia = f ? (lado === 'a' ? f.probabilidades.mezcla.a : f.probabilidades.mezcla.b) : null
  const eloActual = P?.elo.length ? P.elo[P.elo.length - 1].valor : null
  const rec = P?.record ?? breve?.record

  const datosFicha: [string, string][] = [
    ['División', division(P?.division ?? breve?.division)],
    ['País', P?.pais ?? breve?.pais ?? 'sin dato'],
    ['Edad', P?.edad != null ? `${P.edad} años` : 'sin dato'],
    ['Estatura', P?.estatura_cm != null ? `${num(P.estatura_cm, 0)} cm` : 'sin dato'],
    ['Alcance', P?.alcance_cm != null ? `${num(P.alcance_cm, 0)} cm` : 'sin dato'],
    ['Guardia', P?.guardia ? GUARDIA[P.guardia] ?? P.guardia : 'sin dato'],
  ]

  return (
    <div className="vista perfil">
      <header className="pf-cab">
        <Firma id={id} nombre={nombre} lado={lado} tam={112} />
        <div>
          <p className="mono">{nombre.split(' ')[0]}{P?.apodo ? ` «${P.apodo}»` : ''}</p>
          <h1 className="tit pf-nombre" style={{ viewTransitionName: `nom-${id}` }}>{apellido(nombre)}</h1>
          <p className="pf-record num"><b>{record(rec)}</b> <span className="mono">récord registrado (G-P-E)</span></p>
        </div>
        <div className="pf-cifra">
          <span className="mono">ELO antes de la cartelera</span>
          {listo ? <Cuenta valor={eloActual} formato={(x) => num(x, 0)} className="cifra-n" /> : <Esq h={72} w="4ch" className="cifra-n" />}
        </div>
      </header>

      {!P && <p className="aviso">Ficha breve: este prototipo solo trae historial completo de los 26 peleadores de la cartelera del {fecha(datos.evento.fecha)}.</p>}

      <dl className="pf-ficha">
        {datosFicha.map(([k, v]) => (
          <div key={k}><dt className="mono">{k}</dt><dd className={v === 'sin dato' ? 'sin' : ''}>{v}</dd></div>
        ))}
      </dl>

      {f && rival && (
        <section className="pf-prox">
          <p>
            <span className="mono">En esta cartelera</span>
            contra <b>{nombreDe(datos, rival)}</b>: la estimación le da <b className="num fav">{pct(pPropia)}</b>.
          </p>
          <Boton estado={estado} onClick={() => correr(() => ir(`/pelea/${iPelea}`))}>Comparar con su rival</Boton>
        </section>
      )}

      {P && (
        <>
          <section className="cc-bloque" aria-labelledby="t-pelo" aria-busy={!listo}>
            <h2 id="t-pelo" className="mono bloque-tit">ELO en el tiempo · {division(P.division).toLowerCase()} · {eloEn(P, P.division).length} peleas con ganador</h2>
            {listo ? <GraficoElo series={[{ nombre, lado, puntos: eloEn(P, P.division) }]} alto={200} /> : <Esq h={200} />}
          </section>

          <section className="cc-bloque" aria-labelledby="t-ult" aria-busy={!listo}>
            <h2 id="t-ult" className="mono bloque-tit">Últimas peleas</h2>
            {P.ultimas_peleas.length === 0 && <p className="sin">Sin peleas previas registradas.</p>}
            <ol className="ultimas">
              {P.ultimas_peleas.map((u) => (
                <li key={u.fecha + u.rival}>
                  {listo ? (
                    <span className="aparece ult-fila">
                      <span className={`ult-res ult-${u.resultado}`}>{RES[u.resultado] ?? u.resultado}</span>
                      <span className="ult-rival">{u.rival}</span>
                      <span className="mono">{metodoTexto(u.metodo)}{u.asalto ? ` · asalto ${u.asalto}` : ''}</span>
                      <span className="mono num">{fecha(u.fecha)}</span>
                    </span>
                  ) : <Esq h={24} />}
                </li>
              ))}
            </ol>
          </section>

          <section className="cc-bloque" aria-labelledby="t-pst" aria-busy={!listo}>
            <h2 id="t-pst" className="mono bloque-tit">Frente al promedio de su división</h2>
            {P.estadisticas == null && <p className="sin">Estadísticas: sin dato.</p>}
            <div className="barras-div">
              {P.estadisticas && ESTADISTICAS.map((s) => {
                const v = P.estadisticas?.[s.clave]
                const max = s.unidad === 'pct' ? 100 : Math.max(v?.peleador ?? 0, v?.promedio_division ?? 0) * 1.25 || 1
                const fmt = (x: number | null | undefined) => (x == null ? 'sin dato' : s.unidad === 'pct' ? `${num(x, 0)} %` : num(x, 2))
                return (
                  <div key={s.clave} className="bdiv">
                    <span className="mono">{s.nombre}{s.unidad === 'min' ? ' / min' : ''}</span>
                    {listo ? (
                      <>
                        <span className="bdiv-t" role="img" aria-label={`${fmt(v?.peleador)}; promedio de la división ${fmt(v?.promedio_division)}`}>
                          <i className={`crece bdiv-${lado ?? 'n'}`} style={{ width: `${Math.min((v?.peleador ?? 0) / max, 1) * 100}%` }} />
                          {v?.promedio_division != null && <u style={{ left: `${Math.min(v.promedio_division / max, 1) * 100}%` }} />}
                        </span>
                        <span className={`num ${v?.peleador == null ? 'sin' : ''}`}>{fmt(v?.peleador)}</span>
                      </>
                    ) : <><Esq h={10} /><Esq h={18} w="5ch" /></>}
                  </div>
                )
              })}
            </div>
          </section>
        </>
      )}
    </div>
  )
}
