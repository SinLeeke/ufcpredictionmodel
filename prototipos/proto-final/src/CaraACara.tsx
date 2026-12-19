import { useEffect, useRef } from 'react'
import gsap from 'gsap'
import {
  cinturon, desacuerdo, division, esperar, ESTADISTICAS, fechaLarga, decimal, fmtDecimal, guardia, idPorNombre, METODO, metodoHist, mismaRama, pais, pct, probA, radar, record, tieneEstadisticas,
  type Buscador, type Evento, type Extra, type Metodos, type Peleador,
} from './datos'
import { mostrarPelea } from './escena'
import { Octagono } from './Octagono'
import { CuotaReferencia, Marcador, QueSignifica } from './Marcador'
import { Boton, Cinturon, Cuenta, EstadoVacio, Ficha, NombreFicha } from './ui'
import { marcarPeleador } from './App'

type Base = { evento: Evento; peleadores: Map<string, Peleador> } | null

const num = (u: '' | '%') => (x: number) => (u === '%' ? `${Math.round(x)} %` : x.toLocaleString('es-CL', { maximumFractionDigits: 2 }))
const VacioCelda = () => <span className="guion-vacio" aria-label="No disponible">—</span>
const minInicial = (s: string) => (s ? s[0].toLowerCase() + s.slice(1) : s)

// Fila de barras enfrentadas: roja crece hacia la izquierda, azul hacia la derecha.
// La marca hueso es el promedio de la división, cuando existe.
function FilaFrente({ nombre, a, b, fmt, prom, max, menosMejor }: { nombre: string; a: number | null; b: number | null; fmt: (x: number) => string; prom?: number | null; max?: number; menosMejor?: boolean }) {
  const tope = max ?? (Math.max(a ?? 0, b ?? 0, prom ?? 0) * 1.12 || 1)
  const gana = a == null || b == null || a === b ? null : (a > b) !== !!menosMejor ? 'a' : 'b'
  const marca = prom != null ? <i className="promedio" style={{ ['--x' as string]: prom / tope }} /> : null
  return (
    <div className="fila-frente">
      <div className="lado lado--r" data-gana={gana === 'a'}>
        <span className="valor">{a == null ? <VacioCelda /> : fmt(a)}</span>
        <span className="barra-r"><span data-v={(a ?? 0) / tope} />{marca}</span>
      </div>
      <span className="etiqueta nombre-fila">{nombre}</span>
      <div className="lado" data-gana={gana === 'b'}>
        <span className="barra-a"><span data-v={(b ?? 0) / tope} />{marca}</span>
        <span className="valor">{b == null ? <VacioCelda /> : fmt(b)}</span>
      </div>
    </div>
  )
}

function TablaUnLado({ f, lado, nombre }: { f: Peleador; lado: 'roja' | 'azul'; nombre: string }) {
  return (
    <div className="stats-unico" data-lado={lado}>
      <span className="etiqueta">Tasas en UFC · {nombre}</span>
      <div className="tabla-sola">
        {ESTADISTICAS.map((s) => {
          const st = f.estadisticas?.[s.clave]
          const v = st?.peleador ?? null
          const prom = st?.promedio_division ?? null
          const tope = Math.max(v ?? 0, prom ?? 0) * 1.25 || 1
          const fmt = num(s.unidad)
          return (
            <div className="fila-sola" key={s.clave} data-sobre={v != null && prom != null ? (v > prom) !== !!s.invertida : undefined}>
              <span className="etiqueta">{s.nombre}</span>
              <span className="barra-sola" data-lado={lado}>
                <span data-v={(v ?? 0) / tope} />
                {prom != null && <i className="promedio" style={{ ['--x' as string]: prom / tope }} />}
              </span>
              <span className="valor">{v == null ? <VacioCelda /> : fmt(v)}</span>
            </div>
          )
        })}
      </div>
    </div>
  )
}

// Llena las barras de un bloque al aparecer, con escalonado no uniforme y limpieza gsap.matchMedia al desmontar.
function useLlenar() {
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
        const barras = [...raiz.querySelectorAll<HTMLElement>('[data-v]')]
        if (!barras.length) return
        if (reducido) {
          gsap.set(barras, { scaleX: (_, el: HTMLElement) => +el.dataset.v! })
          return
        }
        io = new IntersectionObserver(([e]) => {
          if (!e.isIntersecting) return
          io?.disconnect()
          ctx.add(() => {
            gsap.to(barras, {
              scaleX: (_, el: HTMLElement) => +el.dataset.v!,
              duration: 0.62,
              stagger: (k) => Math.pow((k >> 1) / Math.max(barras.length >> 1, 1), 0.78) * 0.14,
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
  }, [])
  return ref
}

function Bloque({ titulo, children, nota, ancho }: { titulo: string; children: React.ReactNode; nota?: React.ReactNode; ancho?: boolean }) {
  const ref = useLlenar()
  return (
    <section className={`bloque${ancho ? ' bloque--ancho' : ''}`} ref={ref}>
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

type RutaCara = { vista: 'pelea'; i: number } | { vista: 'proxima'; e: number; j: number } | { vista: 'comparar'; a: string; b: string }

// Un solo cara a cara para tres orígenes: una pelea analizada (con estimación), una pelea anunciada
// (con o sin estimación según datos disponibles) y dos peleadores cualquiera desde el comparador.
export function CaraACara({ base, extra, indice, ruta }: { base: Base; extra: Extra | null; indice: Buscador | null; ruta: RutaCara }) {
  const medidor = useRef<HTMLDivElement>(null)
  const listo = true

  const pPasada = ruta.vista === 'pelea' ? base?.evento.peleas[ruta.i] : undefined
  const prox = ruta.vista === 'proxima' ? extra?.inicio?.proximos[ruta.e] : undefined
  const pp = ruta.vista === 'proxima' ? prox?.peleas[ruta.j] : undefined
  const p = pPasada ?? pp?.estimacion ?? undefined
  const nombreId = (id: string) => base?.peleadores.get(id)?.nombre ?? indice?.peleadores.find((x) => x.id === id)?.nombre ?? id.replace(/-/g, ' ')
  const [idA, idB] = pPasada
    ? [pPasada.id_a, pPasada.id_b]
    : pp
      ? [
          pp.id_a ?? pp.estimacion?.id_a ?? idPorNombre(indice, pp.a),
          pp.id_b ?? pp.estimacion?.id_b ?? idPorNombre(indice, pp.b),
        ]
      : ruta.vista === 'comparar'
        ? [ruta.a, ruta.b]
        : [null, null]
  const [nA, nB] = pp ? [pp.a, pp.b] : [idA ? nombreId(idA) : null, idB ? nombreId(idB) : null]
  const ra = idA ? base?.peleadores.get(idA) : undefined
  const rb = idB ? base?.peleadores.get(idB) : undefined
  const cortoA = !ra && idA ? indice?.peleadores.find((x) => x.id === idA) : undefined
  const cortoB = !rb && idB ? indice?.peleadores.find((x) => x.id === idB) : undefined
  const titulo = !!(pPasada?.es_titulo || pp?.es_titulo)
  const divA = ra?.division ?? cortoA?.division ?? null
  const divB = rb?.division ?? cortoB?.division ?? null
  const div = pPasada?.division ?? pp?.division ?? divA ?? divB
  const cargando = !base || (ruta.vista === 'proxima' && !extra) || (ruta.vista === 'comparar' && !indice)
  const noExiste = !cargando && !nA
  const ramaMixta = !cargando && ruta.vista === 'comparar' && !mismaRama(divA, divB)
  const claveRuta = ruta.vista === 'pelea' ? `p-${ruta.i}` : ruta.vista === 'proxima' ? `x-${ruta.e}-${ruta.j}` : `c-${ruta.a}-${ruta.b}`

  const a = p ? probA(p) : 0.5
  useEffect(() => {
    if (cargando || ramaMixta) return
    mostrarPelea(radar(ra), radar(rb), titulo, a)
    const el = medidor.current
    if (!p || !el) return
    const mm = gsap.matchMedia()
    mm.add(
      {
        movil: '(max-width: 767px)',
        reducido: '(prefers-reduced-motion: reduce)',
      },
      (ctx) => {
        const movil = !!ctx.conditions?.movil
        const reducido = !!ctx.conditions?.reducido
        if (movil) {
          gsap.set(['.r', '.a', '.corte'], { clearProps: 'transform' })
          if (reducido) {
            gsap.set('.r', { scaleX: a })
            gsap.set('.a', { scaleX: 1 - a })
            gsap.set('.corte', { xPercent: a * 100 })
            return
          }
          gsap.fromTo('.r', { scaleX: 0.5 }, { scaleX: a, duration: 0.78, ease: 'expo.out', delay: 0.08, overwrite: 'auto' })
          gsap.fromTo('.a', { scaleX: 0.5 }, { scaleX: 1 - a, duration: 0.78, ease: 'expo.out', delay: 0.08, overwrite: 'auto' })
          gsap.fromTo('.corte', { xPercent: 50 }, { xPercent: a * 100, duration: 0.78, ease: 'expo.out', delay: 0.08, overwrite: 'auto' })
        } else {
          gsap.set(['.r', '.a', '.corte'], { clearProps: 'transform' })
          if (reducido) {
            gsap.set('.r', { scaleY: a })
            gsap.set('.a', { scaleY: 1 - a })
            gsap.set('.corte', { yPercent: a * 100 })
            return
          }
          gsap.fromTo('.r', { scaleY: 0.5 }, { scaleY: a, duration: 0.78, ease: 'expo.out', delay: 0.08, overwrite: 'auto' })
          gsap.fromTo('.a', { scaleY: 0.5 }, { scaleY: 1 - a, duration: 0.78, ease: 'expo.out', delay: 0.08, overwrite: 'auto' })
          gsap.fromTo('.corte', { yPercent: 50 }, { yPercent: a * 100, duration: 0.78, ease: 'expo.out', delay: 0.08, overwrite: 'auto' })
        }
      },
      el,
    )
    return () => mm.revert()
  }, [p, a, ra, rb, titulo, cargando, ramaMixta])

  if (noExiste) return (
    <section className="detalle">
      <a className="boton volver" href="#/carteleras">← Volver a carteleras</a>
      <EstadoVacio titulo="Esa pelea no está en los datos" detalle="El índice solicitado no corresponde a ningún combate exportado." accion={{ rotulo: 'Ver todas las carteleras', href: '#/carteleras' }} />
    </section>
  )
  if (ramaMixta) return (
    <section className="detalle">
      <a className="boton volver" href="#/peleadores">← Peleadores</a>
      <EstadoVacio titulo="Comparación entre distinta rama" detalle="Solo se comparan peleadores dentro de la misma rama (masculina o femenina)." accion={{ rotulo: 'Elegir en Peleadores', href: '#/peleadores' }} />
    </section>
  )

  const fav = a >= 0.5 ? 'a' : 'b'
  const dif = p ? desacuerdo(p) : null
  const volver = ruta.vista === 'pelea' ? ['#/', '← Cartelera'] : ruta.vista === 'proxima' ? ['#/carteleras', '← Carteleras'] : ['#/peleadores', '← Peleadores']
  const tienePerfil = (id: string | null) => !!id && (!!base?.peleadores.has(id) || !!indice?.peleadores.some((x) => x.id === id))

  const esquina = (
    lado: 'roja' | 'azul',
    id: string | null,
    nombre: string | null,
    f?: Peleador,
    corto?: Buscador['peleadores'][number],
    rango?: string | null,
    paisFallback?: string | null,
  ) => {
    const rec = f?.record ?? corto?.record ?? null
    const codPais = f?.pais ?? corto?.pais ?? paisFallback ?? null
    const debut = !!(f?.debutante || corto?.debutante)
    const enlazable = tienePerfil(id)
    const divEsq = f?.division ?? corto?.division ?? null
    const partes = [rango, codPais ? pais(codPais) : null, divEsq ? division(divEsq) : null].filter(Boolean)
    const cinto = cinturon(extra?.barra, nombre)
    const datos = ([
      ['Estatura', f?.estatura_cm != null ? `${Math.round(f.estatura_cm)} cm` : null],
      ['Edad', f?.edad != null ? `${f.edad} años` : null],
      ['Alcance', f?.alcance_cm != null ? `${Math.round(f.alcance_cm)} cm` : null],
      ['Apodo', f?.apodo ? `«${f.apodo}»` : null],
      ['Guardia', f?.guardia ? guardia(f.guardia) : null],
      ['Récord', rec ? record(rec) : null],
    ] as [string, string | null][]).filter((x): x is [string, string] => x[1] != null)
    return (
      <div className={`esquina esquina--${lado}`}>
        <Ficha
          lado={lado}
          oro={!!cinto}
          codPais={codPais}
          linea={partes.length ? partes.join(' · ') : nombre && !enlazable ? 'Perfil por incorporar' : ' '}
          datos={datos}
          titulo={nombre ? (enlazable && id ? (
            <a
              href={`#/peleador/${id}`}
              className="ficha-nombre enlace-nombre"
              data-vt-esquina={lado} data-vt-fijo={`vt-${lado}`} data-vt-peleador={id}
              style={{ viewTransitionName: `vt-${lado}` }}
              onClick={(e) => marcarPeleador(e.currentTarget)}
            >
              <NombreFicha nombre={nombre} />
            </a>
          ) : <span className="ficha-nombre"><NombreFicha nombre={nombre} /></span>) : (
            <span className="hueso-esq esq-nombre" style={{ height: '5rem' }} />
          )}
        >
          {(debut || cinto) && <span className="perfil-meta">{debut && <span className="sello-debut">Debuta en UFC</span>}<Cinturon c={cinto} /></span>}
        </Ficha>
      </div>
    )
  }

  const statsA = tieneEstadisticas(ra)
  const statsB = tieneEstadisticas(rb)
  const debutaEnTexto = !!(pp?.sin_estimacion && /debut/i.test(pp.sin_estimacion))
  const textoFaltaStats = (f?: Peleador, corto?: Buscador['peleadores'][number]) =>
    f?.debutante || corto?.debutante
      ? 'Debuta en UFC: aún no hay estadísticas de pelea'
      : 'Aún no hay estadísticas de pelea registradas en UFC'
  const detalleFaltaStats = (f?: Peleador, corto?: Buscador['peleadores'][number]) =>
    f?.debutante || corto?.debutante
      ? 'Las tasas por minuto y porcentajes frente a su división se calculan después de su primer combate oficial en UFC.'
      : 'Este perfil todavía no incluye desglose de golpeo, derribo ni defensa por minuto.'

  const recA = ra?.record ?? cortoA?.record ?? null
  const recB = rb?.record ?? cortoB?.record ?? null
  const paisCodA = ra?.pais ?? cortoA?.pais ?? pp?.pais_a ?? null
  const paisCodB = rb?.pais ?? cortoB?.pais ?? pp?.pais_b ?? null
  const filasFisicas = ([
    ['Edad', ra?.edad != null ? `${ra.edad} años` : null, rb?.edad != null ? `${rb.edad} años` : null],
    ['Estatura', ra?.estatura_cm != null ? `${Math.round(ra.estatura_cm)} cm` : null, rb?.estatura_cm != null ? `${Math.round(rb.estatura_cm)} cm` : null],
    ['Alcance', ra?.alcance_cm != null ? `${Math.round(ra.alcance_cm)} cm` : null, rb?.alcance_cm != null ? `${Math.round(rb.alcance_cm)} cm` : null],
    ['Guardia', ra?.guardia ? guardia(ra.guardia) : null, rb?.guardia ? guardia(rb.guardia) : null],
  ] as const).filter(([, va, vb]) => va != null || vb != null)
  const filasContexto = ([
    ['Récord', recA ? record(recA) : null, recB ? record(recB) : null],
    ['País', paisCodA ? pais(paisCodA) : null, paisCodB ? pais(paisCodB) : null],
    ['Ranking', pp?.rango_a ?? null, pp?.rango_b ?? null],
    [
      pPasada ? 'Cuota de cierre' : 'Cuota de referencia',
      p?.cuotas_americanas ? fmtDecimal(decimal(p.cuotas_americanas.a)) : null,
      p?.cuotas_americanas ? fmtDecimal(decimal(p.cuotas_americanas.b)) : null,
    ],
  ] as const).filter(([, va, vb]) => va != null || vb != null)
  const filasFicha = [...filasFisicas, ...filasContexto]
  const tieneFisA = filasFisicas.some(([, va]) => va != null)
  const tieneFisB = filasFisicas.some(([, , vb]) => vb != null)
  const faltaFisicaDe =
    tieneFisA && !tieneFisB
      ? { lado: 'azul' as const, nombre: nB, debut: !!(rb?.debutante || cortoB?.debutante) }
      : !tieneFisA && tieneFisB
        ? { lado: 'roja' as const, nombre: nA, debut: !!(ra?.debutante || cortoA?.debutante) }
        : null

  const metodos = (['ko_tko', 'sumision', 'decision'] as (keyof Metodos)[])
  const pm = p?.probabilidades_metodo
  const topeMetodo = pm ? Math.max(...metodos.flatMap((m) => [pm.a[m], pm.b[m]])) * 1.12 : 1
  const etiqueta = cargando ? 'Cargando' : `${division(div)}${titulo ? ' · por el título' : ''}${pPasada && ruta.vista === 'pelea' ? ` · pelea ${ruta.i + 1}` : ''}`
  return (
    <article className="detalle" data-titulo={titulo}>
      <a className="boton volver" href={volver[0]}>{volver[1]}</a>
      {nA && <h1 className="solo-lector">{nA} contra {nB}</h1>}
      <header className="cara" data-vt-pelea={ruta.vista === 'pelea' ? ruta.i : undefined} data-vt-fijo="vt-pelea" style={{ viewTransitionName: 'vt-pelea' }}>
        {esquina('roja', idA, nA, ra, cortoA, pp?.rango_a, pp?.pais_a)}
        <div className="cara-medidor" ref={medidor}>
          <span className="etiqueta">{etiqueta}</span>
          {p ? (
            <>
              <div className="cara-columna" aria-hidden="true"><span className="r" /><span className="a" /><span className="corte" /></div>
              <div>
                <div className="cara-cifra"><Cuenta valor={Math.round(Math.max(a, 1 - a) * 100)} retraso={0.35} /><small> %</small></div>
                <span className="etiqueta">para {fav === 'a' ? nA : nB}</span>
                {prox && <span className="etiqueta cara-fecha">{fechaLarga(prox.fecha.slice(0, 10))}</span>}
              </div>
            </>
          ) : (
            <div className="cara-sin">
              <span className="cara-vs">vs.</span>
              <span className="etiqueta">{cargando ? ' ' : prox ? `${fechaLarga(prox.fecha.slice(0, 10))} · sin estimación` : 'Comparación · sin estimación'}</span>
            </div>
          )}
          {ruta.vista === 'proxima' && !cargando && <CuotaReferencia p={p} />}
        </div>
        {esquina('azul', idB, nB, rb, cortoB, pp?.rango_b, pp?.pais_b)}
      </header>
      <p className="nota">
        {p
          ? 'Es una estimación, no un pronóstico seguro: la mezcla del modelo con el mercado acierta cerca de dos de cada tres peleas y no le gana al mercado.'
          : pp?.sin_estimacion
            ? `Sin estimación para este combate (${minInicial(pp.sin_estimacion)}). Se comparan los datos disponibles de cada esquina.`
            : prox
              ? 'Sin estimación disponible todavía para este combate anunciado. Se comparan las estadísticas registradas de cada esquina.'
              : 'Comparación directa entre dos perfiles del catálogo: se enfrentan sus estadísticas e historial, sin cuota ni pelea programada.'}
      </p>

      <div className="bloques" key={claveRuta}>
        {!cargando && listo ? (
          <>
            <Bloque ancho titulo="El octágono" nota="Cada vértice es una estadística dividida por el promedio de la división antes de la pelea: el anillo marcado es el promedio y el borde, el doble. Golpes recibidos va invertido (más afuera = recibe menos). Punteado = sin datos, no cero.">
              <Octagono
                titulo={titulo}
                roja={{ nombre: nA ?? '', v: radar(ra), motivo: ra?.debutante || cortoA?.debutante ? 'debuta en UFC' : undefined }}
                azul={{ nombre: nB ?? '', v: radar(rb), motivo: rb?.debutante || cortoB?.debutante ? 'debuta en UFC' : undefined }}
              />
            </Bloque>
            {p && (
              <>
                <Bloque ancho titulo="La estimación">
                  <Marcador grande p={p} nombreA={nA ?? ''} nombreB={nB ?? ''} />
                  <QueSignifica />
                </Bloque>
                {pm && (
                  <Bloque titulo="Cómo termina" nota="Las seis opciones juntas suman 100 %.">
                    <div className="tabla-frente">
                      {metodos.map((m) => (
                        <FilaFrente key={m} nombre={METODO[m]} a={pm.a[m] ?? null} b={pm.b[m] ?? null} fmt={pct} max={topeMetodo} />
                      ))}
                    </div>
                  </Bloque>
                )}
                <Bloque titulo="Incertidumbre" nota="Si nuestro modelo y las casas discrepan mucho, la cifra final es menos firme.">
                  <div>
                    <div className="par"><span className="etiqueta">Modelo vs. casas</span><span>{dif == null ? <span className="nota">Sin cuota de referencia para comparar</span> : <><b><Cuenta valor={Math.round(dif * 100)} /></b> <span className="nota">puntos de diferencia</span></>}</span></div>
                    <div className="par"><span className="etiqueta">Intervalo propio</span><span className="nota">El modelo da probabilidades puntuales, sin banda de error</span></div>
                  </div>
                </Bloque>
              </>
            )}
            <Bloque
              ancho
              titulo="Estadísticas en la división"
              nota={statsA || statsB ? 'La marca clara en cada barra es el promedio de la división antes de la pelea.' : undefined}
            >
              {statsA && statsB ? (
                <div className="tabla-frente">
                  {ESTADISTICAS.map((s) => (
                    <FilaFrente
                      key={s.clave} nombre={s.nombre} fmt={num(s.unidad)} menosMejor={s.invertida}
                      a={ra?.estadisticas[s.clave]?.peleador ?? null} b={rb?.estadisticas[s.clave]?.peleador ?? null}
                      prom={ra?.estadisticas[s.clave]?.promedio_division ?? rb?.estadisticas[s.clave]?.promedio_division ?? null}
                    />
                  ))}
                </div>
              ) : statsA && !statsB ? (
                <div className="stats-parcial" data-falta="azul">
                  <TablaUnLado f={ra!} lado="roja" nombre={nA ?? 'Esquina roja'} />
                  <div className="falta-lado" data-lado="azul">
                    <span className="etiqueta">Esquina azul · {nB}</span>
                    <p className="falta-titulo">{textoFaltaStats(rb, cortoB)}</p>
                    <p className="nota">{detalleFaltaStats(rb, cortoB)}</p>
                  </div>
                </div>
              ) : !statsA && statsB ? (
                <div className="stats-parcial" data-falta="roja">
                  <div className="falta-lado" data-lado="roja">
                    <span className="etiqueta">Esquina roja · {nA}</span>
                    <p className="falta-titulo">{textoFaltaStats(ra, cortoA)}</p>
                    <p className="nota">{detalleFaltaStats(ra, cortoA)}</p>
                  </div>
                  <TablaUnLado f={rb!} lado="azul" nombre={nB ?? 'Esquina azul'} />
                </div>
              ) : ra?.debutante || rb?.debutante || cortoA?.debutante || cortoB?.debutante ? (
                <div className="stats-ambos-faltan">
                  <div className="falta-lado" data-lado="roja">
                    <span className="etiqueta">Esquina roja · {nA}</span>
                    <p className="falta-titulo">{textoFaltaStats(ra, cortoA)}</p>
                    <p className="nota">{detalleFaltaStats(ra, cortoA)}</p>
                  </div>
                  <div className="falta-lado" data-lado="azul">
                    <span className="etiqueta">Esquina azul · {nB}</span>
                    <p className="falta-titulo">{textoFaltaStats(rb, cortoB)}</p>
                    <p className="nota">{detalleFaltaStats(rb, cortoB)}</p>
                  </div>
                </div>
              ) : (
                <div className="falta-lado" data-lado="neutro">
                  <p className="falta-titulo">
                    {debutaEnTexto
                      ? 'Debuta en UFC: aún no hay estadísticas de pelea'
                      : 'Aún no hay estadísticas de pelea desglosadas para este cruce'}
                  </p>
                  <p className="nota">
                    {debutaEnTexto
                      ? 'Al menos una esquina hace su estreno en el octágono y los perfiles detallados todavía no registran tasas por minuto.'
                      : 'Los perfiles disponibles de este combate aún no incluyen tasas por minuto en UFC. Abajo se muestra la ficha registrada.'}
                  </p>
                </div>
              )}
            </Bloque>
            <Bloque titulo="Ficha">
              {faltaFisicaDe && (
                <p className="ficha-aviso" data-lado={faltaFisicaDe.lado}>
                  Faltan los datos físicos de <b>{faltaFisicaDe.nombre}</b>
                  {faltaFisicaDe.debut ? ' (debuta en UFC)' : ''}.
                </p>
              )}
              {filasFicha.length > 0 ? (
                <div className="tabla-frente">
                  {filasFicha.map(([n, va, vb]) => (
                    <div className="fila-frente fila-texto" key={n}>
                      <span className="valor-r">{va ?? <VacioCelda />}</span>
                      <span className="etiqueta nombre-fila">{n}</span>
                      <span>{vb ?? <VacioCelda />}</span>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="nota">Aún no hay datos físicos ni récord publicados para este cruce.</p>
              )}
            </Bloque>
            {pPasada && (
              <Bloque titulo="Lo que pasó" nota="La estimación se calculó solo con datos anteriores a la pelea (validación walk-forward).">
                <p className="resultado-real">
                  {pPasada.resultado?.ganador
                    ? <>Ganó <b>{nombreId(pPasada.resultado.ganador)}</b> por {metodoHist(pPasada.resultado.metodo)}{pPasada.resultado.asalto ? ` en el asalto ${pPasada.resultado.asalto}` : ''}. {(pPasada.resultado.ganador === pPasada.id_a) === (a >= 0.5) ? 'La estimación lo tenía como favorito' : `La estimación favorecía a ${fav === 'a' ? nA : nB}`} ({pct(Math.max(a, 1 - a))}).</>
                    : 'Sin resultado registrado.'}
                </p>
              </Bloque>
            )}
          </>
        ) : (
          <>
            <BloqueEsqueleto titulo="El octágono" filas={8} ancho />
            <BloqueEsqueleto titulo="La estimación" filas={3} />
            <BloqueEsqueleto titulo="Cómo termina" filas={3} />
          </>
        )}
      </div>
      <div className="acciones">
        <Boton variante="principal" etiquetaListo="Enlace copiado" onClick={() => navigator.clipboard.writeText(location.href).then(() => esperar(400))}>Copiar enlace</Boton>
        <a className="boton" href={volver[0]}>Volver</a>
      </div>
    </article>
  )
}

