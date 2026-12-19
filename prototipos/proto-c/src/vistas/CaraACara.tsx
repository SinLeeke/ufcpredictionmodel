import { useRef, useState } from 'react'
import { apellido, division, eloEn, ESTADISTICAS, GUARDIA, metodoTexto, num, pct, record, type Datos } from '../datos'
import { enlace, ir } from '../nav'
import { Boton, Cuenta, Esq, Firma, GraficoElo, useAccion, useEspera } from '../ui'
import { dispersion, lectura, nombreDe, useCampo } from './comun'
import { Escala, Espejo, Fuentes } from './piezas'

const fmtPct = (x: number) => pct(x)

export default function CaraACara({ datos, indice }: { datos: Datos; indice: number }) {
  const ev = datos.evento
  const f = ev.peleas[indice]
  const ancla = useRef<HTMLDivElement>(null)
  const listo = useEspera(`pelea-${indice}`)
  const [copia, copiar] = useAccion(600)
  const [verRes, setVerRes] = useState(false)
  useCampo(f ? f.probabilidades.mezcla.a : 0.5, { ancla, tenue: 0.05 })
  if (!f) return <div className="vista"><p>No existe esa pelea en la cartelera. <a {...enlace('/cartelera')}>Volver a la cartelera</a></p></div>

  const A = datos.peleadores.get(f.id_a), B = datos.peleadores.get(f.id_b)
  const na = nombreDe(datos, f.id_a), nb = nombreDe(datos, f.id_b)
  const p = f.probabilidades.mezcla.a
  const pm = f.probabilidades_metodo
  const maxMet = Math.max(...Object.values(pm.a), ...Object.values(pm.b))
  const r = f.resultado
  const n = ev.peleas.length

  const lado = (id: string, nombre: string, l: 'a' | 'b', P = l === 'a' ? A : B) => (
    <a className={`cc-lado cc-lado-${l}`} {...enlace(`/peleador/${id}`)} aria-label={`Perfil de ${nombre}`}>
      <Firma id={id} nombre={nombre} lado={l} tam={72} />
      <span className="mono">{nombre.split(' ')[0]}{P?.pais ? ` · ${P.pais}` : ''}</span>
      <b className="tit cc-nombre" style={{ viewTransitionName: `nom-${id}` }}>{apellido(nombre)}</b>
      <span className="mono">{record(P?.record)} · ver perfil →</span>
    </a>
  )

  const cm = (v: number | null | undefined, u = ' cm') => (v == null ? 'sin dato' : num(v, 0) + u)
  return (
    <div className="vista cc">
      <section className="cc-cab" style={{ viewTransitionName: `pelea-${indice}` }}>
        <p className="mono cc-lugar">
          {indice === n - 1 ? 'Estelar' : indice === n - 2 ? 'Coestelar' : `Pelea ${indice + 1} de ${n}`} · {division(f.division)}
          {f.es_titulo ? ' · por el título' : ''}
        </p>
        <div className="cc-duelo">
          {lado(f.id_a, na, 'a')}
          <span className="cc-vs mono">contra</span>
          {lado(f.id_b, nb, 'b')}
        </div>
        <div className="cc-cifras">
          <Cuenta valor={p} formato={fmtPct} className={`cifra-n ${p >= 0.5 ? 'fav' : ''}`} />
          <Cuenta valor={1 - p} formato={fmtPct} className={`cifra-n ${p < 0.5 ? 'fav' : ''}`} />
        </div>
        <div className="ancla" ref={ancla} role="img" aria-label={`${na} ${pct(p)}, ${nb} ${pct(1 - p)}`}>
          <span className="ancla-a" style={{ width: `${p * 100}%` }} />
          <span className="ancla-b" style={{ width: `${(1 - p) * 100}%` }} />
          <span className="ancla-corte" style={{ left: `${p * 100}%` }} />
        </div>
        <Escala />
        <p className="cc-lectura">{lectura(datos, f)}</p>
      </section>

      <section className="cc-bloque" aria-labelledby="t-fuentes" aria-busy={!listo}>
        <h2 id="t-fuentes" className="mono bloque-tit">Tres lecturas</h2>
        {listo ? (
          <div className="aparece">
            <Fuentes f={f} na={na} nb={nb} />
            <dl className="medicion-datos">
              <div><dt className="mono">Margen de incertidumbre</dt><dd className="sin">sin dato</dd></div>
              <div><dt className="mono">Distancia modelo–mercado</dt><dd className="num">{num(dispersion(f) * 100)} pts</dd></div>
              <div>
                <dt className="mono">Cuotas de referencia (BFO)</dt>
                <dd className={`num ${f.cuotas_americanas_bfo ? '' : 'sin'}`}>
                  {f.cuotas_americanas_bfo ? `${fmtCuota(f.cuotas_americanas_bfo.a)} / ${fmtCuota(f.cuotas_americanas_bfo.b)}` : 'sin dato'}
                </dd>
              </div>
            </dl>
          </div>
        ) : (
          <div><div className="fuentes">{[0, 1, 2].map((k) => <Esq key={k} h={22} />)}</div><Esq h={64} className="esq-dl" /></div>
        )}
      </section>

      <section className="cc-bloque" aria-labelledby="t-metodo" aria-busy={!listo}>
        <h2 id="t-metodo" className="mono bloque-tit">Cómo terminaría · seis desenlaces</h2>
        <div className="espejos">
          {(['ko_tko', 'sumision', 'decision'] as const).map((k) =>
            listo ? <Espejo key={k} nombre={k === 'ko_tko' ? 'KO/TKO' : k === 'sumision' ? 'Sumisión' : 'Decisión'} a={pm.a[k]} b={pm.b[k]} max={maxMet} fmt={(x) => pct(x)} />
              : <Esq key={k} h={30} />,
          )}
        </div>
      </section>

      <section className="cc-bloque" aria-labelledby="t-fisico" aria-busy={!listo}>
        <h2 id="t-fisico" className="mono bloque-tit">Ficha</h2>
        <dl className="ficha">
          {[
            ['Récord registrado', record(A?.record), record(B?.record)],
            ['Edad', A?.edad != null ? `${A.edad} años` : 'sin dato', B?.edad != null ? `${B.edad} años` : 'sin dato'],
            ['Estatura', cm(A?.estatura_cm), cm(B?.estatura_cm)],
            ['Alcance', cm(A?.alcance_cm), cm(B?.alcance_cm)],
            ['Guardia', A?.guardia ? GUARDIA[A.guardia] ?? A.guardia : 'sin dato', B?.guardia ? GUARDIA[B.guardia] ?? B.guardia : 'sin dato'],
          ].map(([k, a, b]) => (
            <div key={k}>
              {listo ? <><dd className={`num ${a === 'sin dato' ? 'sin' : ''}`}>{a}</dd><dt className="mono">{k}</dt><dd className={`num ${b === 'sin dato' ? 'sin' : ''}`}>{b}</dd></>
                : <Esq h={22} />}
            </div>
          ))}
        </dl>
      </section>

      <section className="cc-bloque" aria-labelledby="t-stats" aria-busy={!listo}>
        <h2 id="t-stats" className="mono bloque-tit">Por minuto y en porcentaje · la marca es el promedio de la división</h2>
        <div className="espejos">
          {ESTADISTICAS.map((s) => {
            const a = A?.estadisticas?.[s.clave]?.peleador ?? null, b = B?.estadisticas?.[s.clave]?.peleador ?? null
            const prom = A?.estadisticas?.[s.clave]?.promedio_division ?? B?.estadisticas?.[s.clave]?.promedio_division ?? null
            const max = s.unidad === 'pct' ? 100 : Math.max(a ?? 0, b ?? 0, prom ?? 0) * 1.1
            return listo
              ? <Espejo key={s.clave} nombre={s.nombre} a={a} b={b} prom={prom} max={max} fmt={(x) => (x == null ? 'sin dato' : s.unidad === 'pct' ? `${num(x, 0)} %` : num(x, 2))} />
              : <Esq key={s.clave} h={30} />
          })}
        </div>
      </section>

      <section className="cc-bloque" aria-labelledby="t-elo" aria-busy={!listo}>
        <h2 id="t-elo" className="mono bloque-tit">ELO en el tiempo · solo en {division(f.division).toLowerCase()}</h2>
        <div className="leyenda mono"><span className="ley-a">{na}</span><span className="ley-b">{nb}</span></div>
        {listo
          ? <GraficoElo series={[{ nombre: na, lado: 'a', puntos: eloEn(A, f.division) }, { nombre: nb, lado: 'b', puntos: eloEn(B, f.division) }]} />
          : <Esq h={180} />}
      </section>

      <section className="cc-bloque cc-final">
        <div className="acciones">
          <Boton estado={copia} onClick={() => copiar(() => void navigator.clipboard?.writeText(location.href).catch(() => {}))}>Copiar enlace</Boton>
          <Boton variante="sec" aria-expanded={verRes} aria-controls="resultado" onClick={() => setVerRes((v) => !v)}>
            {verRes ? 'Ocultar resultado' : 'Ver qué pasó'}
          </Boton>
          <Boton variante="fant" onClick={() => ir('/cartelera')}>← Cartelera</Boton>
        </div>
        <p id="resultado" className="resultado" hidden={!verRes}>
          {r.ganador
            ? <>Ganó <b>{nombreDe(datos, r.ganador)}</b> por {metodoTexto(r.metodo)}{r.asalto ? ` en el asalto ${r.asalto}` : ''}. La estimación le daba {pct(r.ganador === f.id_a ? p : 1 - p)}.</>
            : 'Resultado: sin dato.'}
        </p>
      </section>
    </div>
  )
}

const fmtCuota = (x: number) => (x > 0 ? `+${x}` : `${x}`)
