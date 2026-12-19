import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import gsap from 'gsap'
import { decimal, fechaLarga, fmtDecimal, type Extra, type Pelea } from './datos'
import { esMovimientoReducido } from './escena'
import { Letras } from './Letras'
import { Bandera, Boton, EstadoVacio } from './ui'

type Lado = 'a' | 'b'
type Guardado = { sel: Record<number, Lado>; monto: number }

const clp = (n: number) => Math.round(n).toLocaleString('es-CL', { style: 'currency', currency: 'CLP', maximumFractionDigits: 0 })
const porcentaje = (x: number) => `${(x * 100).toLocaleString('es-CL', { maximumFractionDigits: x < 0.01 ? 2 : 1 })} %`
const conSigno = (x: number) => `${x >= 0 ? '+' : '−'}${porcentaje(Math.abs(x))}`
const leer = (k: string): Guardado => {
  try { return { sel: {}, monto: 10000, ...JSON.parse(localStorage.getItem(k) ?? '{}') } } catch { return { sel: {}, monto: 10000 } }
}

// Cifra que se desliza del valor anterior al nuevo. El texto lo escribe solo el efecto, así React no pisa la animación.
function Numero({ valor, fmt }: { valor: number; fmt: (n: number) => string }) {
  const ref = useRef<HTMLSpanElement>(null)
  const mostrado = useRef<number | null>(null)
  useLayoutEffect(() => {
    const el = ref.current!
    const o = { n: mostrado.current ?? valor }
    const fijar = (n: number) => { mostrado.current = n; el.textContent = fmt(n) }
    if (esMovimientoReducido() || o.n === valor) { fijar(valor); return }
    const t = gsap.to(o, { n: valor, duration: 0.35, ease: 'power2.out', onUpdate: () => fijar(o.n), onComplete: () => fijar(valor) })
    return () => { t.kill() }
  }, [valor, fmt])
  return <span ref={ref} className="parlay-num" />
}

export function Parlay({ extra, e }: { extra: Extra | null; e: number }) {
  const ev = extra?.inicio?.proximos[e]
  const clave = `arena.parlay.${ev?.id ?? e}`
  const [estado, setEstado] = useState<Guardado>(() => leer(clave))
  useEffect(() => setEstado(leer(clave)), [clave])
  useEffect(() => { if (ev) localStorage.setItem(clave, JSON.stringify(estado)) }, [clave, estado, ev])

  if (!extra) return <section className="detalle"><span className="hueso-esq" style={{ height: 240 }} /></section>
  if (!ev) return (
    <section className="detalle">
      <a className="boton volver" href="#/carteleras">← Carteleras</a>
      <EstadoVacio titulo="Esa cartelera no está en los datos" accion={{ rotulo: 'Ver próximas carteleras', href: '#/carteleras' }} />
    </section>
  )

  // Solo entran peleas con cuota y con las dos lecturas (mezcla y mercado sin margen).
  const piernas = ev.peleas.flatMap((p, j) => {
    const est = p.estimacion
    return est?.cuotas_americanas && est.probabilidades.mezcla && est.probabilidades.mercado_sin_margen
      ? [{ j, a: p.a, b: p.b, ca: p.pais_a, cb: p.pais_b, est: est as Pelea & { cuotas_americanas: { a: number; b: number } } }] : []
  })
  const conCuota = new Set(piernas.map((x) => x.j))
  const sinCuota = ev.peleas.map((p, j) => ({ p, j })).filter(({ j }) => !conCuota.has(j))
  const elegidas = piernas.filter((x) => estado.sel[x.j])
  const cuota = elegidas.reduce((c, x) => c * decimal(x.est.cuotas_americanas[estado.sel[x.j]]), 1)
  const pModelo = elegidas.reduce((c, x) => c * x.est.probabilidades.mezcla![estado.sel[x.j]], 1)
  const pMercado = elegidas.reduce((c, x) => c * x.est.probabilidades.mercado_sin_margen![estado.sel[x.j]], 1)
  const retorno = estado.monto * cuota
  const ve = pModelo * cuota - 1
  const hay = elegidas.length > 0

  const elegir = (j: number, lado: Lado) => setEstado((s) => {
    const sel = { ...s.sel }
    if (sel[j] === lado) delete sel[j]
    else sel[j] = lado
    return { ...s, sel }
  })

  return (
    <article className="detalle seccion parlay">
      <a className="boton volver" href="#/carteleras">← Carteleras</a>
      <header className="cabecera-pagina">
        <h1 className="seccion-titulo"><Letras texto="Parlay" /></h1>
        <p className="nota">{ev.titular ?? ev.nombre} · {fechaLarga(ev.fecha.slice(0, 10))}. Elige el ganador de una o más peleas de esta cartelera para ver la cuota combinada y la probabilidad de acertarlas todas.</p>
      </header>
      <p className="parlay-aviso" role="note">
        Calculadora informativa: no es una recomendación ni un lugar para apostar. Nuestro modelo no le gana al mercado de ganador, y cada pierna suma la comisión de la casa, así que un parlay pierde dinero en promedio.
      </p>
      <div className="parlay-cuerpo" data-vacio={!piernas.length || undefined}>
          <section className="bloque" aria-labelledby="parlay-peleas">
            <h2 id="parlay-peleas">{piernas.length ? `Peleas con cuota · ${piernas.length}` : 'Peleas de la cartelera'}</h2>
            {piernas.length > 0 && <ul className="parlay-peleas">
              {piernas.map(({ j, a, b, ca, cb, est }) => (
                <li key={j}>
                  {(['a', 'b'] as const).map((lado) => (
                    <button key={lado} type="button" className="parlay-opcion" data-lado={lado === 'a' ? 'roja' : 'azul'}
                      aria-pressed={estado.sel[j] === lado} data-pierna={j} onClick={() => elegir(j, lado)}>
                      <span className="parlay-nombre"><span className="solo-lector">{lado === 'a' ? 'Esquina roja: ' : 'Esquina azul: '}</span>{lado === 'a' ? a : b}<Bandera c={lado === 'a' ? ca : cb} /></span>
                      <b><span className="solo-lector">, cuota </span>{fmtDecimal(decimal(est.cuotas_americanas[lado]))}</b>
                    </button>
                  ))}
                </li>
              ))}
            </ul>}
            {sinCuota.length > 0 && (
              <>
                <h3 className="parlay-sin-titulo etiqueta">Sin cuota aún · {sinCuota.length} de {ev.peleas.length}</h3>
                <ul className="parlay-sincuota">
                  {sinCuota.map(({ p, j }) => (
                    <li key={j}>
                      <span className="c-roja">{p.a}<Bandera c={p.pais_a} /></span>
                      <span className="vs">vs.</span>
                      <span className="c-azul">{p.b}<Bandera c={p.pais_b} /></span>
                    </li>
                  ))}
                </ul>
              </>
            )}
          </section>
          {!piernas.length ? (
            <aside className="bloque parlay-resumen" aria-label="Por qué no hay cuotas">
              <h2>Todavía no se puede combinar</h2>
              <p className="nota">La fuente de cuotas suele publicar solo las peleas estelares y recién una o dos semanas antes del evento. Cuando aparezca la primera cuota, esa pelea se podrá elegir aquí.</p>
              <a className="boton" href="#/carteleras">Ver próximas carteleras</a>
            </aside>
          ) : (
          <aside className="bloque parlay-resumen" aria-labelledby="parlay-resumen">
            <h2 id="parlay-resumen">Tu combinada · {elegidas.length} {elegidas.length === 1 ? 'pierna' : 'piernas'}</h2>
            <label className="parlay-monto">
              <span className="etiqueta">Monto apostado (CLP)</span>
              <input type="text" inputMode="numeric" autoComplete="off" value={estado.monto ? estado.monto.toLocaleString('es-CL') : ''}
                onChange={(ev) => setEstado((s) => ({ ...s, monto: Number(ev.target.value.replace(/\D/g, '').slice(0, 10)) }))} />
            </label>
            <dl className="parlay-cifras">
              <div><dt>Cuota combinada</dt><dd data-parlay="cuota">{hay ? <Numero valor={cuota} fmt={fmtDecimal} /> : '—'}</dd></div>
              <div><dt>Retorno</dt><dd data-parlay="retorno">{hay ? <Numero valor={retorno} fmt={clp} /> : '—'}</dd></div>
              <div><dt>Ganancia</dt><dd>{hay ? <Numero valor={retorno - estado.monto} fmt={clp} /> : '—'}</dd></div>
            </dl>
            <p className="solo-lector" aria-live="polite">{hay ? `Retorno ${clp(retorno)}, cuota combinada ${fmtDecimal(cuota)}` : 'Sin piernas elegidas'}</p>
            <h3 className="etiqueta">Probabilidad de acertar todo</h3>
            <dl className="parlay-cifras">
              <div><dt>Nuestro modelo</dt><dd>{hay ? <Numero valor={pModelo} fmt={porcentaje} /> : '—'}</dd></div>
              <div><dt>Mercado sin margen</dt><dd>{hay ? <Numero valor={pMercado} fmt={porcentaje} /> : '—'}</dd></div>
              <div><dt>Valor esperado</dt><dd data-signo={hay ? (ve >= 0 ? 'mas' : 'menos') : undefined}>{hay ? <Numero valor={ve} fmt={conSigno} /> : '—'}</dd></div>
            </dl>
            <p className="nota">Valor esperado = probabilidad de nuestro modelo × cuota combinada − 1, por cada peso apostado.</p>
            {hay && <Boton onClick={() => setEstado((s) => ({ ...s, sel: {} }))}>Quitar todas</Boton>}
          </aside>
          )}
        </div>
    </article>
  )
}
