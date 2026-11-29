import { useEffect, useRef, useState } from 'react'
import gsap from 'gsap'
import { movimientoReducido } from './escena'
import {
  desacuerdo, division, esperar, ESTADISTICAS, guardia, METODO, metodoHist, pais, pct, probA, record,
  type Evento, type Metodos, type Peleador,
} from './datos'
import { Boton, Cuenta, useAlEntrar } from './ui'
import { marcarPeleador } from './App'
import { nombreDe } from './Inicio'

type Base = { evento: Evento; peleadores: Map<string, Peleador> } | null

const num = (u: '' | '%') => (x: number) => (u === '%' ? `${Math.round(x)} %` : x.toLocaleString('es-CL', { maximumFractionDigits: 2 }))

// Fila de barras enfrentadas: roja crece hacia la izquierda, azul hacia la derecha.
// La marca hueso es el promedio de la división, cuando existe.
function FilaFrente({ nombre, a, b, fmt, prom, max }: { nombre: string; a: number | null; b: number | null; fmt: (x: number) => string; prom?: number | null; max?: number }) {
  const tope = max ?? (Math.max(a ?? 0, b ?? 0, prom ?? 0) * 1.12 || 1)
  const marca = prom != null ? <i className="promedio" style={{ ['--x' as string]: prom / tope }} /> : null
  return (
    <div className="fila-frente">
      <div className="lado lado--r">
        <span className="valor">{a == null ? <span className="sin-dato">sin dato</span> : fmt(a)}</span>
        <span className="barra-r"><span data-v={(a ?? 0) / tope} />{marca}</span>
      </div>
      <span className="etiqueta nombre-fila">{nombre}</span>
      <div className="lado">
        <span className="barra-a"><span data-v={(b ?? 0) / tope} />{marca}</span>
        <span className="valor">{b == null ? <span className="sin-dato">sin dato</span> : fmt(b)}</span>
      </div>
    </div>
  )
}

// Llena las barras de un bloque al aparecer, escalonadas de arriba a abajo.
function useLlenar() {
  const ref = useRef<HTMLDivElement>(null)
  useAlEntrar(ref, () => {
    const barras = ref.current?.querySelectorAll<HTMLElement>('[data-v]')
    if (!barras) return
    barras.forEach((el, k) =>
      gsap.to(el, { scaleX: +el.dataset.v!, duration: movimientoReducido ? 0 : 0.9, delay: movimientoReducido ? 0 : (k >> 1) * 0.05, ease: 'power3.out' }),
    )
  })
  return ref
}

function Bloque({ titulo, children, nota, ancho }: { titulo: string; children: React.ReactNode; nota?: React.ReactNode; ancho?: boolean }) {
  const ref = useLlenar()
  return (
    <section className={`bloque aparece${ancho ? ' bloque--ancho' : ''}`} ref={ref}>
      <h2>{titulo}</h2>
      {children}
      {nota && <p className="nota">{nota}</p>}
    </section>
  )
}

function BloqueEsqueleto({ filas, titulo, ancho }: { filas: number; titulo: string; ancho?: boolean }) {
  return (
    <section className={`bloque${ancho ? ' bloque--ancho' : ''}`} aria-busy="true" aria-label={`Cargando ${titulo}`}>
      <h2>{titulo}</h2>
      <div className="tabla-frente">
        {Array.from({ length: filas }, (_, k) => (
          <div className="fila-frente" key={k}><span className="hueso-esq" style={{ height: 10 }} /><span className="hueso-esq" style={{ height: 10 }} /><span className="hueso-esq" style={{ height: 10 }} /></div>
        ))}
      </div>
      <span className="hueso-esq" style={{ height: 14, width: '70%' }} />
    </section>
  )
}

export function CaraACara({ base, i }: { base: Base; i: number }) {
  const [listo, setListo] = useState(false)
  const medidor = useRef<HTMLDivElement>(null)
  const p = base?.evento.peleas[i]
  useEffect(() => { setListo(false); esperar(1100).then(() => setListo(true)) }, [i])

  const a = p ? probA(p) : 0.5
  useEffect(() => {
    if (!p || !medidor.current) return
    gsap.fromTo(medidor.current, { '--p': 0.5 }, { '--p': a, duration: movimientoReducido ? 0 : 1.4, ease: 'expo.out', delay: movimientoReducido ? 0 : 0.35 })
  }, [p, a])

  if (base && !p) return <section className="detalle"><a className="boton volver" href="#/">Volver a la cartelera</a><h2>Esa pelea no está en la cartelera</h2></section>

  const ra = p ? base!.peleadores.get(p.id_a) : undefined
  const rb = p ? base!.peleadores.get(p.id_b) : undefined
  const fav = a >= 0.5 ? 'a' : 'b'
  const dif = p ? desacuerdo(p) : null

  const esquina = (lado: 'roja' | 'azul', id: string | undefined, f?: Peleador) => (
    <div className={`esquina esquina--${lado}`}>
      <span className="esquina-marca" />
      {p && id ? (
        <a
          href={`#/peleador/${id}`}
          className="esquina-nombre enlace-nombre"
          data-vt-esquina={lado} data-vt-fijo={`vt-${lado}`} data-vt-peleador={id}
          style={{ viewTransitionName: `vt-${lado}` }}
          onClick={(e) => marcarPeleador(e.currentTarget)}
        >
          {nombreDe(base!.peleadores, id)}
        </a>
      ) : (
        <span className="hueso-esq esq-nombre" style={{ height: '5rem' }} />
      )}
      <span className="esquina-meta">{f ? `${record(f.record)} · ${pais(f.pais)}` : ' '}</span>
    </div>
  )

  const metodos = (['ko_tko', 'sumision', 'decision'] as (keyof Metodos)[])
  const pm = p?.probabilidades_metodo
  const topeMetodo = pm ? Math.max(...metodos.flatMap((m) => [pm.a[m], pm.b[m]])) * 1.12 : 1
  return (
    <article className="detalle">
      <a className="boton volver" href="#/">← Cartelera</a>
      {p && <h1 className="solo-lector">{nombreDe(base!.peleadores, p.id_a)} contra {nombreDe(base!.peleadores, p.id_b)}</h1>}
      <header className="cara" data-vt-pelea={i} data-vt-fijo="vt-pelea" style={{ viewTransitionName: 'vt-pelea' }}>
        {esquina('roja', p?.id_a, ra)}
        <div className="cara-medidor" ref={medidor} style={{ ['--p' as string]: 0.5 }}>
          <span className="etiqueta">{p ? `${division(p.division)} · pelea ${i + 1}` : 'Cargando'}</span>
          <div className="cara-columna" aria-hidden="true"><span className="r" /><span className="a" /><span className="corte" /></div>
          <div>
            <div className="cara-cifra">{p ? <><Cuenta valor={Math.round(Math.max(a, 1 - a) * 100)} retraso={0.35} /><small> %</small></> : '—'}</div>
            <span className="etiqueta">{p ? `para ${nombreDe(base!.peleadores, fav === 'a' ? p.id_a : p.id_b)}` : ' '}</span>
          </div>
        </div>
        {esquina('azul', p?.id_b, rb)}
      </header>
      <p className="nota">
        Es una estimación, no un pronóstico seguro: la mezcla del modelo con el mercado acierta cerca de dos de cada tres
        peleas y no le gana al mercado.
      </p>

      <div className="bloques">
        {p && listo ? (
          <>
            <Bloque titulo="Tres lecturas" nota="Mercado sin margen: las cuotas de cierre convertidas a probabilidad, sin la comisión de la casa.">
              <div className="tabla-frente">
                <FilaFrente nombre="Modelo" a={p.probabilidades.modelo.a} b={p.probabilidades.modelo.b} fmt={pct} max={1} />
                <FilaFrente nombre="Mercado" a={p.probabilidades.mercado_sin_margen?.a ?? null} b={p.probabilidades.mercado_sin_margen?.b ?? null} fmt={pct} max={1} />
                <FilaFrente nombre="Mezcla" a={p.probabilidades.mezcla?.a ?? null} b={p.probabilidades.mezcla?.b ?? null} fmt={pct} max={1} />
              </div>
            </Bloque>
            <Bloque titulo="Cómo termina" nota="Las seis opciones juntas suman 100 %.">
              <div className="tabla-frente">
                {metodos.map((m) => (
                  <FilaFrente key={m} nombre={METODO[m]} a={p.probabilidades_metodo?.a[m] ?? null} b={p.probabilidades_metodo?.b[m] ?? null} fmt={pct} max={topeMetodo} />
                ))}
              </div>
            </Bloque>
            <Bloque titulo="Incertidumbre" nota="Con mucha discrepancia entre modelo y mercado, la cifra final es menos firme.">
              <div>
                <div className="par"><span className="etiqueta">Margen exportado</span><span><span className="sin-dato">sin dato</span> <span className="nota">· el modelo no calcula intervalos</span></span></div>
                <div className="par"><span className="etiqueta">Modelo vs. mercado</span><span>{dif == null ? <span className="sin-dato">sin dato</span> : <><b><Cuenta valor={Math.round(dif * 100)} /></b> <span className="nota">puntos de diferencia</span></>}</span></div>
              </div>
            </Bloque>
            <Bloque ancho titulo="Estadísticas en la división" nota="La marca clara en cada barra es el promedio de la división antes de esta noche.">
              <div className="tabla-frente">
                {ESTADISTICAS.map((s) => (
                  <FilaFrente
                    key={s.clave} nombre={s.nombre} fmt={num(s.unidad)}
                    a={ra?.estadisticas[s.clave]?.peleador ?? null} b={rb?.estadisticas[s.clave]?.peleador ?? null}
                    prom={ra?.estadisticas[s.clave]?.promedio_division ?? rb?.estadisticas[s.clave]?.promedio_division ?? null}
                  />
                ))}
              </div>
            </Bloque>
            <Bloque titulo="Ficha">
              <div className="tabla-frente">
                {([
                  ['Edad', (f?: Peleador) => (f?.edad != null ? `${f.edad} años` : null)],
                  ['Estatura', (f?: Peleador) => (f?.estatura_cm != null ? `${Math.round(f.estatura_cm)} cm` : null)],
                  ['Alcance', (f?: Peleador) => (f?.alcance_cm != null ? `${Math.round(f.alcance_cm)} cm` : null)],
                  ['Guardia', (f?: Peleador) => (f?.guardia ? guardia(f.guardia) : null)],
                ] as const).map(([n, g]) => (
                  <div className="fila-frente fila-texto" key={n}>
                    <span className="valor-r">{g(ra) ?? <span className="sin-dato">sin dato</span>}</span>
                    <span className="etiqueta nombre-fila">{n}</span>
                    <span>{g(rb) ?? <span className="sin-dato">sin dato</span>}</span>
                  </div>
                ))}
                <div className="fila-frente fila-texto">
                  <span className="valor-r">{p.cuotas_americanas_bfo ? fmtCuota(p.cuotas_americanas_bfo.a) : <span className="sin-dato">sin dato</span>}</span>
                  <span className="etiqueta nombre-fila">Cuota de cierre</span>
                  <span>{p.cuotas_americanas_bfo ? fmtCuota(p.cuotas_americanas_bfo.b) : <span className="sin-dato">sin dato</span>}</span>
                </div>
              </div>
            </Bloque>
            <Bloque titulo="Lo que pasó" nota="La estimación se calculó solo con datos anteriores a la pelea (validación walk-forward).">
              <p className="resultado-real">
                {p.resultado?.ganador
                  ? <>Ganó <b>{nombreDe(base!.peleadores, p.resultado.ganador)}</b> por {metodoHist(p.resultado.metodo)}{p.resultado.asalto ? ` en el asalto ${p.resultado.asalto}` : ''}. {(p.resultado.ganador === p.id_a) === (a >= 0.5) ? 'La estimación lo tenía como favorito' : `La estimación favorecía a ${nombreDe(base!.peleadores, a >= 0.5 ? p.id_a : p.id_b)}`} ({pct(Math.max(a, 1 - a))}).</>
                  : 'Sin resultado registrado.'}
              </p>
            </Bloque>
          </>
        ) : (
          <>
            <BloqueEsqueleto titulo="Tres lecturas" filas={3} />
            <BloqueEsqueleto titulo="Cómo termina" filas={3} />
            <BloqueEsqueleto titulo="Incertidumbre" filas={2} />
            <BloqueEsqueleto titulo="Estadísticas en la división" filas={8} ancho />
            <BloqueEsqueleto titulo="Ficha" filas={5} />
            <BloqueEsqueleto titulo="Lo que pasó" filas={1} />
          </>
        )}
      </div>
      <div className="acciones">
        <Boton variante="principal" etiquetaListo="Enlace copiado" onClick={() => navigator.clipboard.writeText(location.href).then(() => esperar(400))}>Copiar enlace</Boton>
        <a className="boton" href="#/">Volver a la cartelera</a>
      </div>
    </article>
  )
}

const fmtCuota = (c: number) => (c > 0 ? `+${c}` : `${c}`).replace('-', '−')
