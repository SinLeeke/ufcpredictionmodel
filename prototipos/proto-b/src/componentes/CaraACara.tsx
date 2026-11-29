import { useEffect, useState, type ReactNode } from 'react'
import {
  apellido, cargarFichas, desacuerdo, division, eloPrevio, ESTADISTICAS, etiquetaPelea, guardia, metodo, metodoProbable,
  NOMBRE_METODO, nombreDe, pais, pct, principal, puntos, record, vt, type Evento, type Metodo, type Par, type Peleador, type Pelea,
} from '../datos'
import { Barra, Boton, Cifra, Esq, Retrato } from './piezas'

export const copiarEnlace = () => navigator.clipboard.writeText(location.href)
const esperar = (ms: number) => new Promise((r) => setTimeout(r, ms))

export default function CaraACara({ evento, peleadores, i }: {
  evento: Evento | null; peleadores: Map<string, Peleador> | null; i: number
}) {
  const pelea = evento?.peleas[i]
  const [fichas, setFichas] = useState<(Peleador | null)[] | null>(null)
  const [verResultado, setVerResultado] = useState(false)
  useEffect(() => {
    if (!pelea) return
    let vivo = true
    cargarFichas([pelea.id_a, pelea.id_b]).then((f) => vivo && setFichas(f))
    return () => { vivo = false }
  }, [pelea])

  if (evento && !pelea) return <NoEncontrado />
  const total = evento?.peleas.length ?? 0
  const rango = total - 1 - i
  const a = pelea ? nombreDe(peleadores, pelea.id_a) : ''
  const b = pelea ? nombreDe(peleadores, pelea.id_b) : ''
  const des = pelea ? desacuerdo(pelea) : null
  // Firma: el retrato se descuadra en proporción al desacuerdo modelo–mercado (2 a 18 px).
  const desfase = des == null ? 0 : Math.max(2, Math.min(18, Math.round(des * 80)))
  const [fa, fb] = fichas ?? [null, null]

  return (
    <main className="vista-detalle cara">
      <nav className="detalle__nav" aria-label="Navegación del detalle">
        <a className="enlace-flecha" href="#/">← Cartelera</a>
        <Boton onClick={copiarEnlace} textoCargando="Copiando" textoListo="Enlace copiado">Copiar enlace</Boton>
      </nav>

      <p className="detalle__meta">
        {pelea ? <>{etiquetaPelea(rango, total)} · {division(pelea.division)}{pelea.es_titulo ? ' · Por el título' : ''}</> : <Esq w="28ch" />}
      </p>
      <h1 className="cara__titulo">
        {pelea ? <>
          <span className="cara__nombre cara__nombre--a" style={{ viewTransitionName: vt(pelea.id_a) }}>{a}</span>
          <span className="cara__vs">vs</span>
          <span className="cara__nombre cara__nombre--b" style={{ viewTransitionName: vt(pelea.id_b) }}>{b}</span>
        </> : <><Esq h="0.8em" w="80%" /><Esq h="0.8em" w="60%" /></>}
      </h1>

      {pelea && (
        <>
          <section className="duelo" aria-label="Probabilidad de ganar">
            <a className="duelo__retrato" href={`#/peleador/${pelea.id_a}`} aria-label={`Perfil de ${a}`}>
              <Retrato nombre={a} tinta="rosa" desfase={desfase} guardia={fa?.guardia} division={pelea.division} />
              <span className="duelo__ver">Perfil de {apellido(a)} →</span>
            </a>
            <div className="duelo__centro">
              <span className="rotulo">Probabilidad de ganar · mezcla modelo + mercado</span>
              <div className="duelo__cifras">
                <Cifra valor={pct(principal(pelea).a)} sufijo="%" className="duelo__pct duelo__pct--a" />
                <Cifra valor={pct(principal(pelea).b)} sufijo="%" className="duelo__pct duelo__pct--b" />
              </div>
              <Dividida par={principal(pelea)} />
              <p className="duelo__registro">
                Los retratos salen descuadrados en proporción a cuánto discrepan el modelo y el mercado: <b>{des == null ? "sin dato" : puntos(des)}</b>.
                Margen de incertidumbre: <b>sin dato</b> (los datos no lo traen).
              </p>
            </div>
            <a className="duelo__retrato" href={`#/peleador/${pelea.id_b}`} aria-label={`Perfil de ${b}`}>
              <Retrato nombre={b} tinta="tinta" desfase={-desfase} guardia={fb?.guardia} division={pelea.division} />
              <span className="duelo__ver">Perfil de {apellido(b)} →</span>
            </a>
          </section>

          <Bloque titulo="Tres lecturas" nota="El modelo solo, el mercado sin su margen y la mezcla de ambos, que es la que mejor acierta.">
            <Fuente etiqueta="Modelo" par={pelea.probabilidades.modelo} />
            <Fuente etiqueta="Mercado sin margen" par={pelea.probabilidades.mercado_sin_margen} />
            <Fuente etiqueta="Mezcla" par={pelea.probabilidades.mezcla} destacada />
          </Bloque>

          <Bloque titulo="Cómo terminaría" nota="Las seis salidas posibles suman 100 %. Lo más probable va marcado.">
            <Metodos pelea={pelea} a={a} b={b} />
          </Bloque>

          <Bloque titulo="Cinta" nota="Datos a la fecha de la pelea.">
            <Cinta fa={fa} fb={fb} cargando={!fichas} />
          </Bloque>

          <Bloque titulo="Frente a su división" nota="Tasas por minuto o porcentaje; la marca fina es el promedio de la división.">
            <Stats fa={fa} fb={fb} cargando={!fichas} />
          </Bloque>

          <Bloque titulo="Cuotas de referencia" nota="Cuotas americanas de BestFightOdds, solo como referencia del mercado.">
            <p className="cuotas">
              {pelea.cuotas_americanas_bfo
                ? <><span>{apellido(a)} <b>{fmtCuota(pelea.cuotas_americanas_bfo.a)}</b></span><span>{apellido(b)} <b>{fmtCuota(pelea.cuotas_americanas_bfo.b)}</b></span></>
                : <span>Sin dato para esta pelea.</span>}
            </p>
          </Bloque>

          <section className="resultado" aria-live="polite">
            <Boton primario permanecerListo textoCargando="Buscando el resultado" textoListo="Resultado a la vista"
              onClick={() => esperar(700).then(() => setVerResultado(true))}>
              Ver resultado real
            </Boton>
            {verResultado && <Resultado pelea={pelea} a={a} b={b} />}
          </section>
        </>
      )}
    </main>
  )
}

const fmtCuota = (c: number) => (c > 0 ? `+${c}` : `${c}`).replace('.0', '')

function Bloque({ titulo, nota, children }: { titulo: string; nota: string; children: ReactNode }) {
  return (
    <section className="bloque">
      <header className="bloque__cab"><h2>{titulo}</h2><p>{nota}</p></header>
      <div className="bloque__cuerpo">{children}</div>
    </section>
  )
}

function Dividida({ par }: { par: Par }) {
  return (
    <div className="fila__barra fila__barra--grande">
      <Barra valor={par.a} tinta="rosa" retraso={0.2} />
      <Barra valor={par.b} tinta="tinta" origen="der" retraso={0.2} />
    </div>
  )
}

function Fuente({ etiqueta, par, destacada }: { etiqueta: string; par: Par | null; destacada?: boolean }) {
  return (
    <div className={`fuente ${destacada ? 'fuente--destacada' : ''}`}>
      <span className="fuente__etiqueta">{etiqueta}</span>
      {par ? <>
        <Cifra valor={pct(par.a)} sufijo=" %" className="fuente__pct" />
        <Dividida par={par} />
        <Cifra valor={pct(par.b)} sufijo=" %" className="fuente__pct fuente__pct--b" />
      </> : <span className="fuente__sin">sin dato</span>}
    </div>
  )
}

function Metodos({ pelea, a, b }: { pelea: Pelea; a: string; b: string }) {
  const pm = pelea.probabilidades_metodo
  if (!pm) return <p>Sin dato de método para esta pelea.</p>
  const mp = metodoProbable(pelea)!
  const max = Math.max(...(['a', 'b'] as const).flatMap((l) => Object.values(pm[l])))
  return (
    <div className="espejo" role="table" aria-label="Probabilidad por método y lado">
      <div className="espejo__fila espejo__fila--cab" role="row">
        <span role="columnheader">{apellido(a)}</span><span role="columnheader">Método</span><span role="columnheader">{apellido(b)}</span>
      </div>
      {(Object.keys(NOMBRE_METODO) as (keyof Metodo)[]).map((k, j) => (
        <div className="espejo__fila" role="row" key={k}>
          <Lado valor={pm.a[k]} max={max} tinta="rosa" lado="a" fuerte={mp.lado === 'a' && mp.clave === k} retraso={j * 0.08} />
          <span className="espejo__etiqueta" role="rowheader">{NOMBRE_METODO[k]}</span>
          <Lado valor={pm.b[k]} max={max} tinta="tinta" lado="b" fuerte={mp.lado === 'b' && mp.clave === k} retraso={j * 0.08} />
        </div>
      ))}
    </div>
  )
}

function Lado({ valor, max, tinta, lado, fuerte, retraso, decimales = 0, sufijo = ' %', escala = 100, marca }: {
  valor: number | null; max: number; tinta: 'rosa' | 'tinta'; lado: 'a' | 'b'; fuerte?: boolean; retraso?: number
  decimales?: number; sufijo?: string; escala?: number; marca?: number | null
}) {
  return (
    <div className={`espejo__lado espejo__lado--${lado} ${fuerte ? 'es-fuerte' : ''}`} role="cell">
      {valor == null ? <span className="espejo__sin">sin dato</span> : <Cifra valor={valor * escala} decimales={decimales} sufijo={sufijo} />}
      <Barra valor={valor == null ? 0 : valor / max} tinta={tinta} origen={lado === 'a' ? 'der' : 'izq'} retraso={retraso}
        marca={marca == null ? undefined : marca / max} />
    </div>
  )
}

const cm = (v: number | null) => (v == null ? 'sin dato' : `${Math.round(v)} cm`)
const FILAS_CINTA: [string, (f: Peleador) => string][] = [
  ['Récord en UFC', (f) => record(f.record)],
  ['Edad', (f) => (f.edad == null ? 'sin dato' : `${f.edad} años`)],
  ['Estatura', (f) => cm(f.estatura_cm)],
  ['Alcance', (f) => cm(f.alcance_cm)],
  ['Guardia', (f) => guardia(f.guardia)],
  ['País', (f) => pais(f.pais)],
  ['ELO previo', (f) => { const e = eloPrevio(f); return e == null ? 'sin dato' : Math.round(e).toLocaleString('es-CL') }],
]
function Cinta({ fa, fb, cargando }: { fa: Peleador | null; fb: Peleador | null; cargando: boolean }) {
  return (
    <div className="espejo espejo--cinta" role="table" aria-label="Cinta de medidas" aria-busy={cargando}>
      {FILAS_CINTA.map(([etq, f]) => (
        <div className="espejo__fila" role="row" key={etq}>
          <span className="espejo__valor espejo__valor--a" role="cell">{cargando ? <Esq w="9ch" /> : fa ? f(fa) : 'sin dato'}</span>
          <span className="espejo__etiqueta" role="rowheader">{etq}</span>
          <span className="espejo__valor" role="cell">{cargando ? <Esq w="9ch" /> : fb ? f(fb) : 'sin dato'}</span>
        </div>
      ))}
    </div>
  )
}

function Stats({ fa, fb, cargando }: { fa: Peleador | null; fb: Peleador | null; cargando: boolean }) {
  return (
    <div className="espejo" role="table" aria-label="Estadísticas frente al promedio de la división" aria-busy={cargando}>
      {ESTADISTICAS.map((s, j) => {
        const va = fa?.estadisticas[s.clave], vb = fb?.estadisticas[s.clave]
        const max = Math.max(1e-6, ...[va?.peleador, vb?.peleador, va?.promedio_division, vb?.promedio_division].filter((x): x is number => x != null)) * 1.12
        const suf = s.unidad === '%' ? ' %' : ''
        return (
          <div className="espejo__fila" role="row" key={s.clave}>
            {cargando ? <span className="espejo__lado espejo__lado--a" role="cell"><Esq w="5ch" /><Esq h="10px" /></span>
              : <Lado valor={va?.peleador ?? null} max={max} tinta="rosa" lado="a" escala={1} decimales={s.decimales} sufijo={suf} retraso={j * 0.05} marca={va?.promedio_division} />}
            <span className="espejo__etiqueta" role="rowheader">{s.nombre}</span>
            {cargando ? <span className="espejo__lado espejo__lado--b" role="cell"><Esq w="5ch" /><Esq h="10px" /></span>
              : <Lado valor={vb?.peleador ?? null} max={max} tinta="tinta" lado="b" escala={1} decimales={s.decimales} sufijo={suf} retraso={j * 0.05} marca={vb?.promedio_division} />}
          </div>
        )
      })}
    </div>
  )
}

function Resultado({ pelea, a, b }: { pelea: Pelea; a: string; b: string }) {
  const r = pelea.resultado
  if (!r || !r.ganador) return <p className="resultado__texto">Sin ganador registrado (empate o sin resultado).</p>
  const ganoA = r.ganador === pelea.id_a
  const prob = principal(pelea)[ganoA ? 'a' : 'b']
  return (
    <div className="resultado__texto">
      <p className="resultado__linea">Ganó <b className={ganoA ? 't-rosa-texto' : ''}>{ganoA ? a : b}</b> por {metodo(r.metodo).toLowerCase()}
        {r.asalto ? ` en el asalto ${r.asalto}` : ''}.</p>
      <p>La mezcla le daba {pct(prob)} % antes de la pelea{prob < 0.5 ? ': fue una sorpresa para la estimación.' : '.'}</p>
    </div>
  )
}

function NoEncontrado() {
  return (
    <main className="vista-detalle">
      <h1 className="cara__titulo">Pelea no encontrada</h1>
      <p><a className="enlace-flecha" href="#/">← Volver a la cartelera</a></p>
    </main>
  )
}
