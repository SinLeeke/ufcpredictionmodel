import { ABRIR_A11Y, IconoAcceso } from './Accesibilidad'
import { useEffect, useState, type ReactNode } from 'react'
import {
  desacuerdo, division, divisionURL, DIVISIONES, fechaLarga, idPorNombre, leerLista, METODO, metodoProbable, normal, pct, ponerDivision, probA,
  type Buscador, type Evento, type Extra, type Guardado, type Pelea, type Peleador,
} from './datos'
import { nombreDe } from './Inicio'
import { favorito } from './Marcador'
import type { Ruta } from './App'
import { Bandera } from './ui'

type Base = { evento: Evento; peleadores: Map<string, Peleador> } | null
type Props = { base: Base; extra: Extra | null; indice: Buscador | null; ruta: Ruta; buscar: () => void; elegir: (cb: (g: Guardado) => void, ramaDe?: string | null) => void }

const ICONOS: Record<string, string> = {
  inicio: 'M7 2h6l5 5v6l-5 5H7l-5-5V7z',
  carteleras: 'M2 4h16M2 10h16M2 16h10',
  peleadores: 'M10 3a3.5 3.5 0 1 1 0 7a3.5 3.5 0 1 1 0-7M3 18c.5-4 3.2-6 7-6s6.5 2 7 6',
  rankings: 'M2 18V11h5v7M7.5 18V4h5v14M13 18V8h5v10',
  pelea: 'M10 2v16M2 6h5v8H2M13 6h5v8h-5',
  historial: 'M2 18h16M4 18v-6M8 18V6M12 18v-9M16 18V3',
  parlay: 'M2 5h16v3.5a1.5 1.5 0 0 0 0 3V15H2v-3.5a1.5 1.5 0 0 0 0-3zM12 5v2M12 9v2M12 13v2', // boleto con línea de corte
  mas: 'M3 5h14M3 10h14M3 15h14',
  evento: 'M3 4h14v13H3zM3 8h14M7 2v4M13 2v4',
  mercado: 'M2 15l5-5 4 3 7-8M13 5h5v5',
  modelo: 'M10 2l7 4v8l-7 4-7-4V6z M10 10v8 M3 6l7 4 7-4',
  tuyo: 'M10 3l2.2 4.6 5 .7-3.6 3.5.9 5L10 14.4 5.5 16.8l.9-5L2.8 8.3l5-.7z',
}
export const Icono = ({ n }: { n: string }) => (
  <svg className="icono" viewBox="0 0 20 20" aria-hidden="true"><path d={ICONOS[n]} /></svg>
)

// Reloj compartido para las cuentas regresivas.
export function useAhora(ms = 1000) {
  const [t, setT] = useState(() => Date.now())
  useEffect(() => { const i = setInterval(() => setT(Date.now()), ms); return () => clearInterval(i) }, [ms])
  return t
}
export function faltan(iso: string | null | undefined, ahora: number) {
  if (!iso) return null
  const d = new Date(iso.length === 10 ? `${iso}T22:00:00Z` : iso).getTime() - ahora
  if (Number.isNaN(d)) return null
  if (d <= 0) return 'Ya ocurrió · datos sin actualizar'
  const s = Math.floor(d / 1000)
  const dd = Math.floor(s / 86400), hh = Math.floor((s % 86400) / 3600), mm = Math.floor((s % 3600) / 60)
  return `${dd} d ${String(hh).padStart(2, '0')} h ${String(mm).padStart(2, '0')} m ${String(s % 60).padStart(2, '0')} s`
}

function faltanSimple(iso: string | null | undefined, ahora: number) {
  if (!iso) return null
  const d = new Date(iso.length === 10 ? `${iso}T22:00:00Z` : iso).getTime() - ahora
  if (Number.isNaN(d)) return null
  if (d <= 0) return 'En curso o recién finalizado'
  const s = Math.floor(d / 1000)
  const dd = Math.floor(s / 86400), hh = Math.floor((s % 86400) / 3600), mm = Math.floor((s % 3600) / 60)
  if (dd >= 2) return `Faltan ${dd} días · ${hh} h`
  if (dd === 1) return `Falta 1 día · ${hh} h`
  if (hh >= 1) return `Hoy · faltan ${hh} h ${mm} min`
  return `Hoy · en ${Math.max(1, mm)} min`
}

const NIVEL: Record<string, string> = { A: 'Probado', B: 'Sin ventaja clara', C: 'Ruido', D: 'Sin validar' }

const Ayuda = ({ texto }: { texto: string }) => <span className="ayuda" tabIndex={0} role="note" aria-label={texto} data-texto={texto}>?</span>

// Bloque lateral: jerarquía clara, explicación directa en palabras simples y filas sin truncado agresivo.
function Bloque({ titulo, dato, sub, filas, maxFilas = 3, todo, todoTexto = 'Ver todo →', ayuda, oro, children }: {
  titulo: string; dato?: ReactNode; sub?: ReactNode; filas?: ReactNode[]; maxFilas?: number; todo?: string; todoTexto?: string; ayuda?: string; oro?: boolean; children?: ReactNode
}) {
  return (
    <section className="lb" data-oro={!!oro}>
      <h3 className="lb-titulo">{titulo}{ayuda && <Ayuda texto={ayuda} />}</h3>
      {dato != null && <div className="lb-dato">{dato}</div>}
      {sub && <div className="lb-sub">{sub}</div>}
      {filas && filas.length > 0 && <ul className="lb-filas">{filas.slice(0, maxFilas)}</ul>}
      {children}
      {todo && <a className="lb-todo" href={todo}>{todoTexto}</a>}
    </section>
  )
}

type Pestana = 'evento' | 'mercado' | 'modelo' | 'peleadores' | 'tuyo'
const PESTANAS: [Pestana, string][] = [['evento', 'Evento'], ['mercado', 'Mercado'], ['modelo', 'Modelo'], ['peleadores', 'Peleadores'], ['tuyo', 'Tuyo']]
const INICIAL: Record<Ruta['vista'], Pestana> = {
  inicio: 'evento', carteleras: 'modelo', historial: 'modelo', pelea: 'evento', proxima: 'evento', comparar: 'tuyo',
  peleador: 'peleadores', peleadores: 'peleadores', rankings: 'peleadores', parlay: 'mercado',
}
const leerPestana = (v: Ruta['vista']) => (localStorage.getItem(`arena.pestana.${v}`) as Pestana | null) ?? INICIAL[v]

export function Lateral({ base, extra, indice, ruta, buscar, elegir }: Props) {
  const [plegada, setPlegada] = useState(() => localStorage.getItem('arena.plegada') === '1')
  const [abierta, setAbierta] = useState(false) // panel en móvil
  const [listas, setListas] = useState(() => ({ seguidos: leerLista('seguidos'), recientes: leerLista('recientes') }))
  const [comp, setComp] = useState<[Guardado | null, Guardado | null]>([null, null])
  const [pestana, setPestana] = useState<Pestana>(() => leerPestana(ruta.vista))
  const ahora = useAhora(15000)
  useEffect(() => {
    const f = () => setListas({ seguidos: leerLista('seguidos'), recientes: leerLista('recientes') })
    addEventListener('arena-listas', f)
    return () => removeEventListener('arena-listas', f)
  }, [])
  useEffect(() => setAbierta(false), [ruta])
  useEffect(() => {
    if (!abierta) return
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') setAbierta(false) }
    addEventListener('keydown', esc)
    return () => removeEventListener('keydown', esc)
  }, [abierta])
  useEffect(() => setPestana(leerPestana(ruta.vista)), [ruta.vista])
  const elegirPestana = (p: Pestana) => { localStorage.setItem(`arena.pestana.${ruta.vista}`, p); setPestana(p) }
  const plegar = () => setPlegada((p) => { localStorage.setItem('arena.plegada', p ? '0' : '1'); return !p })

  const ev = base?.evento
  const pel = base?.peleadores
  const proximos = extra?.inicio?.proximos ?? []
  const prox = proximos[0]
  const estelarProx = prox?.peleas[0] // la fuente lista la estelar primero
  const barra = extra?.barra
  const div = divisionURL()
  const estelar = ev ? ev.peleas.length - 1 : 0

  const nav: [string, string, string][] = [
    ['inicio', 'Inicio', '#/'], ['carteleras', 'Carteleras', '#/carteleras'], ['peleadores', 'Peleadores', '#/peleadores'],
    ['rankings', 'Rankings', '#/rankings'], ['pelea', 'Cara a cara', `#/pelea/${estelar}`], ['historial', 'Historial', '#/historial'],
    ['parlay', 'Parlay', '#/parlay/0'],
  ]
  const activa = (k: string) => ruta.vista === k || (k === 'pelea' && (ruta.vista === 'proxima' || ruta.vista === 'comparar'))
  const conDiv = (h: string) => (div && h !== '#/' && !h.startsWith('#/pelea') ? `${h}?div=${encodeURIComponent(div)}` : h)

  const titulos = proximos.flatMap((e, k) => e.peleas.map((p, j) => ({ e, p, k, j }))).filter((x) => x.p.es_titulo)
  const parejas = ev ? ev.peleas.map((p, i) => ({ p, i })).sort((x, y) => Math.abs(probA(x.p) - 0.5) - Math.abs(probA(y.p) - 0.5)).slice(0, 3) : []
  const evRefProx = ruta.vista === 'proxima' ? proximos[ruta.e] : prox
  const idxRefProx = ruta.vista === 'proxima' ? ruta.e : 0
  const discProx = (evRefProx?.peleas ?? [])
    .map((pp, j) => ({ pp, j, d: pp.estimacion ? desacuerdo(pp.estimacion) : null }))
    .filter((x) => x.d != null)
    .sort((x, y) => y.d! - x.d!)
  const discrepanEv = ev ? ev.peleas.map((p, i) => ({ p, i, d: desacuerdo(p) })).filter((x) => x.d != null).sort((x, y) => y.d! - x.d!) : []
  const conResultado = ev?.peleas.filter((p) => p.resultado?.ganador) ?? []
  const acierta = (pa: number, p: (typeof conResultado)[number]) => (pa >= 0.5) === (p.resultado!.ganador === p.id_a)
  const okFinal = conResultado.filter((p) => acierta(probA(p), p)).length
  const proxDe = (nombre: string) => {
    for (const [k, e] of proximos.entries())
      for (const [j, p] of e.peleas.entries())
        if (normal(p.a) === normal(nombre) || normal(p.b) === normal(nombre)) return { e, k, j }
    return null
  }
  const acum = barra?.rendimiento?.acumulado
  const cuenta = prox ? faltanSimple(prox.inicio_estelar ?? prox.fecha, ahora) : null
  const codDe = (id: string | null | undefined) => (id ? indice?.peleadores.find((x) => x.id === id)?.pais ?? pel?.get(id)?.pais : null)
  const vs = (a: string, b: string) => `${a.split(' ').slice(-1)[0]} vs. ${b.split(' ').slice(-1)[0]}`
  const mov = barra?.movimiento_cuotas ?? []
  const evid = (barra?.evidencia ?? []).slice().sort((x, y) => x.nivel.localeCompare(y.nivel))
  const reemplazos = barra?.reemplazos ?? []

  // Contexto específico cuando el usuario está en una vista de Cara a cara (#/pelea, #/proxima, #/comparar).
  const ctxCara: {
    nomA: string
    nomB: string
    divTxt: string
    esTit: boolean
    fechaTxt: string | null
    cuentaTxt: string | null
    est: Pelea | null
    sinTxt: string
    resultadoTxt: string | null
  } | null = (() => {
    if (ruta.vista === 'pelea') {
      const pAct = ev?.peleas[ruta.i]
      if (!pAct || !pel) return null
      const nomA = nombreDe(pel, pAct.id_a)
      const nomB = nombreDe(pel, pAct.id_b)
      const ganador = pAct.resultado?.ganador ? nombreDe(pel, pAct.resultado.ganador) : null
      return {
        nomA,
        nomB,
        divTxt: division(pAct.division),
        esTit: pAct.es_titulo,
        fechaTxt: ev ? `${fechaLarga(ev.fecha)} · ${ev.nombre}` : null,
        cuentaTxt: null,
        est: pAct,
        sinTxt: 'Sin estimación registrada',
        resultadoTxt: ganador ? `Resultado: ganó ${ganador}` : null,
      }
    }
    if (ruta.vista === 'proxima') {
      const evP = proximos[ruta.e]
      const ppAct = evP?.peleas[ruta.j]
      if (!evP || !ppAct) return null
      return {
        nomA: ppAct.a,
        nomB: ppAct.b,
        divTxt: division(ppAct.division),
        esTit: ppAct.es_titulo,
        fechaTxt: `${fechaLarga(evP.fecha.slice(0, 10))} · ${evP.nombre}`,
        cuentaTxt: faltanSimple(evP.inicio_estelar ?? evP.fecha, ahora),
        est: ppAct.estimacion ?? null,
        sinTxt: ppAct.sin_estimacion || 'Sin estimación disponible aún',
        resultadoTxt: null,
      }
    }
    if (ruta.vista === 'comparar') {
      const fa = pel?.get(ruta.a)
      const fb = pel?.get(ruta.b)
      const ca = indice?.peleadores.find((x) => x.id === ruta.a)
      const cb = indice?.peleadores.find((x) => x.id === ruta.b)
      const dA = fa?.division ?? ca?.division
      const dB = fb?.division ?? cb?.division
      return {
        nomA: fa?.nombre ?? ca?.nombre ?? ruta.a.replace(/-/g, ' '),
        nomB: fb?.nombre ?? cb?.nombre ?? ruta.b.replace(/-/g, ' '),
        divTxt: dA && dB && division(dA) !== division(dB) ? `${division(dA)} / ${division(dB)}` : division(dA ?? dB),
        esTit: false,
        fechaTxt: 'Comparación directa del catálogo',
        cuentaTxt: null,
        est: null,
        sinTxt: 'Duelo libre: se comparan estadísticas e historial, sin cuota ni fecha',
        resultadoTxt: null,
      }
    }
    return null
  })()

  // Peleas hermanas de la misma cartelera cuando se mira un Cara a cara de evento.
  const bloqueCarteleraActual = (() => {
    if (ruta.vista === 'proxima') {
      const evP = proximos[ruta.e]
      if (!evP || evP.peleas.length <= 1) return null
      const ini = Math.max(0, Math.min(ruta.j - 2, evP.peleas.length - 5))
      const tramo = evP.peleas.map((p, j) => ({ p, j })).slice(ini, ini + 5)
      return (
        <Bloque
          titulo="En esta cartelera"
          sub={`${evP.peleas.length} combates en ${evP.nombre}.`}
          maxFilas={5}
          todo="#/carteleras"
          todoTexto="Ver cartelera completa →"
          filas={tramo.map(({ p, j }) => (
            <li key={j} data-activa={j === ruta.j}>
              <a href={`#/proxima/${ruta.e}/${j}`} aria-current={j === ruta.j ? 'location' : undefined}>{vs(p.a, p.b)}</a>
              <span>{p.estimacion ? favorito(probA(p.estimacion), p.a, p.b) : 'sin est.'}</span>
            </li>
          ))}
        />
      )
    }
    if (ruta.vista === 'pelea' && ev && pel && ev.peleas.length > 1) {
      const ordenadas = ev.peleas.map((p, i) => ({ p, i })).reverse()
      const pos = ordenadas.findIndex((x) => x.i === ruta.i)
      const ini = Math.max(0, Math.min(pos - 2, ordenadas.length - 5))
      const tramo = ordenadas.slice(ini, ini + 5)
      return (
        <Bloque
          titulo="En esta cartelera"
          sub={`${ev.peleas.length} combates medidos en ${ev.nombre}.`}
          maxFilas={5}
          todo="#/"
          todoTexto="Ver cartelera completa →"
          filas={tramo.map(({ p, i }) => {
            const na = nombreDe(pel, p.id_a)
            const nb = nombreDe(pel, p.id_b)
            return (
              <li key={i} data-activa={i === ruta.i}>
                <a href={`#/pelea/${i}`} aria-current={i === ruta.i ? 'location' : undefined}>{vs(na, nb)}</a>
                <span>{favorito(probA(p), na, nb)}</span>
              </li>
            )
          })}
        />
      )
    }
    return null
  })()

  const contenido: Record<Pestana, ReactNode> = {
    evento: (
      <>
        {bloqueCarteleraActual}
        <Bloque
          titulo="Peleas por título"
          oro={titulos.length > 0}
          dato={titulos.length > 0 ? `${titulos.length} ${titulos.length === 1 ? 'pelea' : 'peleas'}` : undefined}
          sub={titulos.length > 0 ? 'Con cinturón oficial en las próximas carteleras.' : 'No hay combates por cinturón en las próximas fechas publicadas.'}
          todo="#/carteleras"
          todoTexto="Ver próximas carteleras →"
          filas={titulos.map(({ e, p, k, j }) => (
            <li key={`${k}-${j}`}><a href={`#/proxima/${k}/${j}`}>{vs(p.a, p.b)}</a><span>{fechaLarga(e.fecha.slice(0, 10))}</span></li>
          ))}
        />
        <Bloque
          titulo="Combates más parejos"
          dato={parejas[0] ? `${pct(Math.max(probA(parejas[0].p), 1 - probA(parejas[0].p)))} / ${pct(Math.min(probA(parejas[0].p), 1 - probA(parejas[0].p)))}` : undefined}
          sub="Peleas cerca del 50 % donde nadie llega como favorito claro."
          todo="#/"
          filas={parejas.map(({ p, i }) => {
            const na = nombreDe(pel!, p.id_a)
            const nb = nombreDe(pel!, p.id_b)
            return <li key={i}><a href={`#/pelea/${i}`}>{vs(na, nb)}</a><span>{favorito(probA(p), na, nb)}</span></li>
          })}
        />
        <Bloque
          titulo="Cambios de corto aviso"
          dato={reemplazos.length > 0 ? `${reemplazos.length}` : undefined}
          sub={reemplazos.length > 0 ? 'Quien entra con pocos días de aviso gana cerca de 4 de cada 10 veces.' : 'Sin reemplazos de último minuto reportados.'}
          filas={reemplazos.map((r, k) => <li key={k}><b>{r.peleador}</b><span>{r.evento}</span></li>)}
        />
      </>
    ),
    mercado: (
      <>
        {discProx.length > 0 ? (
          <Bloque
            titulo="Modelo vs. casas"
            dato={`${Math.round(discProx[0].d! * 100)} pts`}
            sub={<>de diferencia máxima en {evRefProx?.nombre ?? 'la próxima fecha'}. Cuando no coinciden, las casas suelen acertar más. <span className="lb-tag">No es recomendación</span></>}
            todo="#/carteleras"
            filas={discProx.map(({ pp, j, d }) => (
              <li key={j}><a href={`#/proxima/${idxRefProx}/${j}`}>{vs(pp.a, pp.b)}</a><span>{Math.round(d! * 100)} pts</span></li>
            ))}
          />
        ) : (
          <Bloque
            titulo="Modelo vs. casas"
            dato={discrepanEv[0] ? `${Math.round(discrepanEv[0].d! * 100)} pts` : undefined}
            sub={<>de diferencia máxima entre modelo y cuotas. Cuando discrepan, las casas suelen tener la razón. <span className="lb-tag">No es recomendación</span></>}
            todo="#/"
            filas={discrepanEv.map(({ p, i, d }) => (
              <li key={i}><a href={`#/pelea/${i}`}>{vs(nombreDe(pel!, p.id_a), nombreDe(pel!, p.id_b))}</a><span>{Math.round(d! * 100)} pts</span></li>
            ))}
          />
        )}
        <Bloque
          titulo="Qué mostró la evidencia"
          sub="Resultados probados con peleas pasadas, ordenados por respaldo real:"
        >
          {evid.length > 0 ? (
            <ul className="lb-apiladas">
              {evid.slice(0, 3).map((x) => (
                <li key={x.nivel}>
                  <b>{NIVEL[x.nivel] ?? x.nombre}</b>
                  <span>{x.detalle.split('. ')[0]}.</span>
                </li>
              ))}
            </ul>
          ) : <p className="lb-sub">Sin pruebas cargadas.</p>}
        </Bloque>
        <Bloque
          titulo="Movimiento de cuotas"
          ayuda="pp = puntos porcentuales: la resta entre dos probabilidades. Si las casas daban a un peleador 40 % al abrir las apuestas y hoy le dan 53,5 %, se movió +13,5 pp a su favor. Se mide sin el margen de la casa. Un movimiento grande suele indicar dinero entrando o una noticia (lesión, cambio de peso), no una certeza."
          dato={mov[0] ? `${mov[0].cambio_pp >= 0 ? '+' : '−'}${Math.abs(mov[0].cambio_pp).toLocaleString('es-CL', { maximumFractionDigits: 1 })} pp` : undefined}
          sub={mov.length > 0 ? 'Cuánto cambió la probabilidad de las casas desde que abrieron las apuestas.' : 'Sin movimientos de cuota registrados en este corte.'}
          filas={mov.map((m, k) => (
            <li key={k}><span>{vs(m.a, m.b)}</span><b>{m.cambio_pp >= 0 ? '+' : '−'}{Math.abs(m.cambio_pp).toLocaleString('es-CL', { maximumFractionDigits: 1 })} pp</b></li>
          ))}
        />
      </>
    ),
    modelo: (
      <>
        <Bloque
          titulo="Quién acierta más"
          todo="#/historial"
          todoTexto="Ver historial cartelera por cartelera →"
          ayuda={`AUC ${(barra?.modelo.auc ?? 0.726).toLocaleString('es-CL')} · Brier ${(barra?.modelo.brier ?? 0.211).toLocaleString('es-CL')}. ${barra?.modelo.nota ?? ''}`}
          dato={acum ? (
            <div className="lb-comparativa">
              <div className="lb-comp-par" data-destacado="true">
                <span className="etiqueta">Casas de apuestas</span>
                <b>{acum.acierto_mercado == null ? '—' : pct(acum.acierto_mercado)}</b>
                <small>{acum.acierto_mercado == null ? '' : `${Math.round(acum.acierto_mercado * 100)} de cada 100`}</small>
              </div>
              <div className="lb-comp-par">
                <span className="etiqueta">Nuestro modelo</span>
                <b>{acum.acierto_modelo == null ? '—' : pct(acum.acierto_modelo)}</b>
                <small>{acum.acierto_modelo == null ? '' : `${Math.round(acum.acierto_modelo * 100)} de cada 100`}</small>
              </div>
            </div>
          ) : undefined}
          sub={acum
            ? `En ${acum.n.toLocaleString('es-CL')} peleas reales desde ${acum.desde.slice(0, 4)}, acertar significa que ganó quien era favorito. Las casas superan al modelo solo; mezclados llegan al ${pct(barra?.modelo.accuracy ?? 0.669)}.`
            : 'Sin registro histórico cargado.'}
        />
        <Bloque
          titulo="Última cartelera medida"
          dato={conResultado.length ? `${okFinal} de ${conResultado.length}` : undefined}
          sub={ev ? `peleas acertadas por la estimación en ${ev.nombre} (${fechaLarga(ev.fecha)}).` : 'Sin resultados medidos.'}
          todo="#/historial"
          filas={conResultado.slice().reverse().map((p) => {
            const i = ev!.peleas.indexOf(p)
            const ok = acierta(probA(p), p)
            return <li key={i}><a href={`#/pelea/${i}`}>{nombreDe(pel!, p.resultado!.ganador!).split(' ').slice(-1)[0]} ganó</a><span data-ok={ok}>{ok ? 'Acertó' : 'Falló'}</span></li>
          })}
        />
        <Bloque
          titulo="Datos y alcance"
          sub={`Corte del modelo: ${fechaLarga(barra?.corte ?? ev?.fecha ?? '2026-03-28')}.`}
          filas={[
            ...(['inicio', 'carteleras', 'barra'] as const).filter((k) => extra && !extra[k]).map((k) => <li key={k} className="lb-falla"><span>{k}.json</span><b>no disponible</b></li>),
            ...(barra?.estado_datos ?? []).slice().sort((a, b) => b.actualizado.localeCompare(a.actualizado)).map((s) => <li key={s.fuente}><span>{s.fuente}</span><b>{new Date(s.actualizado).toLocaleDateString('es-CL')}</b></li>),
          ]}
        >
          <span className="lb-tag">Solo análisis · +18</span>
        </Bloque>
      </>
    ),
    peleadores: (
      <>
        <Bloque
          titulo="Campeones actuales"
          oro
          sub={barra ? `${barra.campeones.length} divisiones con cinturón vigente.` : 'Cargando campeones…'}
          todo="#/rankings"
          todoTexto="Ver todos los rankings →"
        >
          {(barra?.campeones ?? []).length > 0 && (
            <ul className="lb-apiladas lb-apiladas--oro">
              {(barra?.campeones ?? []).slice(0, 4).map((c) => {
                const id = idPorNombre(indice, c.nombre)
                return (
                  <li key={c.division} data-interino={!!c.interino}>
                    <b>{id ? <a href={`#/peleador/${id}`}>{c.nombre}<Bandera c={codDe(id)} /></a> : c.nombre}</b>
                    <span>{division(c.division)}{c.interino ? ' · interino' : ''}</span>
                  </li>
                )
              })}
            </ul>
          )}
        </Bloque>
        <Bloque
          titulo="Rachas activas"
          sub="Más victorias seguidas hoy en UFC."
          maxFilas={4}
          todo="#/peleadores"
          todoTexto="Abrir catálogo →"
          filas={(barra?.en_racha ?? []).map((r) => (
            <li key={r.id}><a href={`#/peleador/${r.id}`}>{r.nombre}<Bandera c={codDe(r.id)} /></a><span>{r.racha} seguidas</span></li>
          ))}
        />
      </>
    ),
    tuyo: (
      <>
        <Bloque titulo="Comparar dos peleadores" sub="Elige dos perfiles de la misma rama para enfrentarlos.">
          <div className="lat-comp">
            {([0, 1] as const).map((k) => {
              const otro = comp[k ? 0 : 1]
              const divOtro = otro ? (pel?.get(otro.id)?.division ?? indice?.peleadores.find((x) => x.id === otro.id)?.division ?? null) : null
              return (
                <button key={k} type="button" className="boton" data-lado={k ? 'azul' : 'roja'} onClick={() => elegir((g) => setComp((c) => (k ? [c[0], g] : [g, c[1]])), divOtro)}>
                  <span className="rotulo">{comp[k]?.nombre ?? (k ? 'Elegir esquina azul' : 'Elegir esquina roja')}</span>
                </button>
              )
            })}
            {comp[0] && comp[1] && <a className="boton" data-variante="principal" href={`#/comparar/${comp[0].id}/${comp[1].id}`}>Abrir cara a cara</a>}
          </div>
        </Bloque>
        <Bloque titulo="Filtrar por división" sub="Se mantiene en la dirección al cambiar entre carteleras, peleadores y rankings.">
          <select className="lat-select" value={div ?? ''} onChange={(e) => ponerDivision(e.target.value || null)} aria-label="Filtrar por división">
            <option value="">Todas las divisiones</option>
            {DIVISIONES.map((d) => <option key={d} value={d}>{division(d)}</option>)}
          </select>
        </Bloque>
        <Bloque
          titulo="Tus seguidos"
          sub={listas.seguidos.length === 0 ? 'Usa «Seguir peleador» en cualquier perfil para guardarlo en este navegador.' : `${listas.seguidos.length} ${listas.seguidos.length === 1 ? 'guardado' : 'guardados'}.`}
          filas={listas.seguidos.map((g) => {
            const x = proxDe(g.nombre)
            return <li key={g.id}><a href={`#/peleador/${g.id}`}>{g.nombre}<Bandera c={codDe(g.id)} /></a>{x ? <a href={`#/proxima/${x.k}/${x.j}`}>{fechaLarga(x.e.fecha.slice(0, 10))}</a> : <span>sin fecha</span>}</li>
          })}
        />
        <Bloque
          titulo="Vistos hace poco"
          sub={listas.recientes.length === 0 ? 'Aquí quedan a mano los últimos perfiles visitados.' : undefined}
          filas={listas.recientes.map((g) => <li key={g.id}><a href={`#/peleador/${g.id}`}>{g.nombre}<Bandera c={codDe(g.id)} /></a></li>)}
        >
          <button type="button" className="lb-todo lb-boton" onClick={buscar}>Buscar peleador (Ctrl K) →</button>
        </Bloque>
      </>
    ),
  }

  return (
    <>
      {abierta && <div className="lat-fondo" onClick={() => setAbierta(false)} aria-hidden="true" />}
      <aside className="lateral" data-plegada={plegada} data-abierta={abierta} aria-label="Barra lateral">
        <div className="lat-cabeza">
          <button type="button" className="lat-plegar" onClick={plegar} aria-expanded={!plegada} aria-label={plegada ? 'Expandir barra lateral' : 'Contraer barra lateral'} title={plegada ? 'Expandir' : 'Contraer'}>
            <Icono n="mas" /><span>Contraer</span>
          </button>
          <button type="button" className="lat-cerrar boton lat-a11y" onClick={() => dispatchEvent(new Event(ABRIR_A11Y))} aria-haspopup="dialog"><IconoAcceso /><span>Accesibilidad</span></button>
          <button type="button" className="lat-cerrar boton" onClick={() => setAbierta(false)}>Cerrar</button>
        </div>
        <nav className="lat-nav" aria-label="Secciones">
          {nav.map(([k, t, h]) => (
            <a key={k} href={conDiv(h)} aria-current={activa(k) ? 'page' : undefined} title={t}><Icono n={k} /><span>{t}</span></a>
          ))}
        </nav>
        <div className="lat-cuerpo" data-lenis-prevent>
          {ctxCara ? (
            <section className="ahora ahora--contexto" data-oro={ctxCara.esTit} aria-label="Contexto de esta pelea">
              <span className="lb-titulo">Esta pelea · {ctxCara.divTxt}{ctxCara.esTit ? ' · Título' : ''}</span>
              <div className="ctx-duelo">
                <span className="ctx-esq" data-lado="roja">{ctxCara.nomA}</span>
                <span className="ctx-esq" data-lado="azul">{ctxCara.nomB}</span>
              </div>
              {ctxCara.fechaTxt && <span className="ctx-fecha">{ctxCara.fechaTxt}</span>}
              {ctxCara.cuentaTxt && <span className="ahora-cuenta" aria-live="polite">{ctxCara.cuentaTxt}</span>}
              {ctxCara.est ? (() => {
                const pFin = probA(ctxCara.est)
                const pMod = ctxCara.est.probabilidades.modelo.a
                const pMer = ctxCara.est.probabilidades.mercado_sin_margen?.a ?? null
                const top = metodoProbable(ctxCara.est)
                const difPts = desacuerdo(ctxCara.est)
                return (
                  <div className="ctx-est">
                    <div className="ctx-fav">
                      <b>{favorito(pFin, ctxCara.nomA, ctxCara.nomB)}</b>
                      <span>probabilidad estimada</span>
                    </div>
                    <div className="ctx-desglose">
                      <div><span>▲ Nuestro modelo</span><b>{favorito(pMod, ctxCara.nomA, ctxCara.nomB)}</b></div>
                      <div><span>▼ Casas de apuestas</span><b>{pMer == null ? 'sin cuota' : favorito(pMer, ctxCara.nomA, ctxCara.nomB)}</b></div>
                      {top && (
                        <div><span>Cierre probable</span><b>{(top.lado === 'a' ? ctxCara.nomA : ctxCara.nomB).split(' ').slice(-1)[0]} · {METODO[top.clave]}</b></div>
                      )}
                    </div>
                    {difPts != null && difPts >= 0.1 && (
                      <span className="ctx-aviso">Modelo y casas difieren {Math.round(difPts * 100)} pts</span>
                    )}
                  </div>
                )
              })() : (
                <p className="ctx-sin">{ctxCara.sinTxt}</p>
              )}
              {ctxCara.resultadoTxt && <span className="ctx-res">{ctxCara.resultadoTxt}</span>}
            </section>
          ) : (
            <a className="ahora" href="#/proxima/0/0" data-oro={!!estelarProx?.es_titulo}>
              <span className="lb-titulo">Próximo evento{prox ? ` · ${prox.nombre}` : ''}</span>
              {prox ? (
                <>
                  <b className="ahora-estelar">{estelarProx ? <>{estelarProx.a.split(' ').slice(-1)[0]}<Bandera c={estelarProx.pais_a} /> vs. {estelarProx.b.split(' ').slice(-1)[0]}<Bandera c={estelarProx.pais_b} /></> : prox.titular ?? prox.nombre}</b>
                  <span className="ahora-cuenta" aria-live="polite">{cuenta ?? 'Horario por confirmar'}</span>
                  <span className="lb-sub">{fechaLarga(prox.fecha.slice(0, 10))}{estelarProx?.division ? ` · ${division(estelarProx.division)}` : ''}{estelarProx?.es_titulo ? ' · Por el título' : ''}</span>
                </>
              ) : <span className="lb-sub">Sin próximos eventos anunciados.</span>}
            </a>
          )}
          <div
            className="pestanas"
            role="tablist"
            aria-label="Paneles de la barra"
            onKeyDown={(e) => {
              if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return
              e.preventDefault()
              const idx = PESTANAS.findIndex(([x]) => x === pestana)
              const sig = PESTANAS[(idx + (e.key === 'ArrowRight' ? 1 : PESTANAS.length - 1)) % PESTANAS.length][0]
              elegirPestana(sig)
              document.getElementById(`pt-${sig}`)?.focus()
            }}
          >
            {PESTANAS.map(([k, t]) => (
              <button key={k} type="button" role="tab" id={`pt-${k}`} tabIndex={pestana === k ? 0 : -1} aria-selected={pestana === k} aria-controls="panel-lateral" onClick={() => elegirPestana(k)} title={t}>
                <Icono n={k} /><span>{t}</span>
              </button>
            ))}
          </div>
          <div className="panel-lateral" key={pestana} id="panel-lateral" role="tabpanel" aria-labelledby={`pt-${pestana}`}>{contenido[pestana]}</div>
        </div>
      </aside>
      <nav className="inferior" aria-label="Secciones">
        {nav.slice(0, 4).map(([k, t, h]) => (
          <a key={k} href={conDiv(h)} aria-current={activa(k) ? 'page' : undefined}><Icono n={k} /><span>{t}</span></a>
        ))}
        <button type="button" onClick={() => setAbierta(true)} aria-expanded={abierta}><Icono n="mas" /><span>Más</span></button>
      </nav>
    </>
  )
}
