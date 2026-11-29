import { useLayoutEffect, useRef } from 'react'
import gsap from 'gsap'
import { apellido, division, pct, record, type Datos, type Pelea } from '../datos'
import { campo, movimientoReducido } from '../campo/estado'
import { enlace } from '../nav'
import { BarraProb, Esq, Firma, useVisible } from '../ui'
import { dispersion, nombreDe, textoMetodo } from './comun'

/** Escala de instrumento bajo la barra grande. */
export const Escala = () => (
  <div className="escala mono num" aria-hidden="true">
    {[0, 25, 50, 75, 100].map((v) => <span key={v} style={{ left: `${v}%` }}>{v}</span>)}
  </div>
)

/** Las tres lecturas de una pelea, cada una en su propia barra. */
export function Fuentes({ f, na, nb }: { f: Pelea; na: string; nb: string }) {
  const filas = [
    ['Modelo', f.probabilidades.modelo],
    ['Mercado sin comisión', f.probabilidades.mercado_sin_margen],
    ['Mezcla (la que se muestra)', f.probabilidades.mezcla],
  ] as const
  return (
    <div className="fuentes">
      {filas.map(([nombre, v]) => (
        <div className="fuente" key={nombre}>
          <span className="mono">{nombre}</span>
          <span className="num fuente-a">{pct(v.a)}</span>
          <BarraProb p={v.a} alto={6} etiqueta={`${nombre}: ${na} ${pct(v.a)}, ${nb} ${pct(v.b)}`} />
          <span className="num fuente-b">{pct(v.b)}</span>
        </div>
      ))}
    </div>
  )
}

/** Marca dónde caen modelo y mercado: la dispersión entre ambos es la incertidumbre que sí conocemos. */
function Dispersion({ f }: { f: Pelea }) {
  const mo = f.probabilidades.modelo.a, me = f.probabilidades.mercado_sin_margen.a
  const lo = Math.min(mo, me), hi = Math.max(mo, me)
  return (
    <span className="disp" role="img" aria-label={`Modelo ${pct(mo)}, mercado ${pct(me)}`}>
      <span className="disp-rango" style={{ left: `${lo * 100}%`, width: `${(hi - lo) * 100}%` }} />
      <span className="disp-mo" style={{ left: `${mo * 100}%` }} />
      <span className="disp-me" style={{ left: `${me * 100}%` }} />
      <span className="disp-mid" />
    </span>
  )
}

export function FilaPelea({ datos, i, cargando }: { datos: Datos; i: number; cargando: boolean }) {
  const f = datos.evento.peleas[i]
  const n = datos.evento.peleas.length
  const A = datos.peleadores.get(f.id_a), B = datos.peleadores.get(f.id_b)
  const na = nombreDe(datos, f.id_a), nb = nombreDe(datos, f.id_b)
  const p = f.probabilidades.mezcla.a
  const m = textoMetodo(datos, f)
  const lugar = i === n - 1 ? 'Estelar' : i === n - 2 ? 'Coestelar' : `Pelea ${i + 1}`
  const marcar = () => (campo.p = p)
  return (
    <li>
      <a className="fila" {...enlace(`/pelea/${i}`)} style={{ viewTransitionName: `pelea-${i}` }} onPointerEnter={marcar} onFocus={marcar}
        aria-label={`${na} contra ${nb}: ${pct(p)} contra ${pct(1 - p)}. Abrir cara a cara`}>
        <span className="fila-lugar mono">{lugar} · {division(f.division)}{f.es_titulo ? ' · título' : ''}</span>
        <span className="fila-lado fila-lado-a">
          <Firma id={f.id_a} nombre={na} lado="a" tam={44} />
          <span className="fila-nombre">
            <b style={{ viewTransitionName: `nom-${f.id_a}` }}>{apellido(na)}</b>
            <span className="mono">{na.split(' ')[0]} · {record(A?.record)}</span>
          </span>
        </span>
        <span className="fila-centro">
          {cargando ? (
            <>
              <Esq h={30} />
              <Esq h={10} />
              <Esq h={16} w="70%" />
            </>
          ) : (
            <span className="aparece fila-medida">
              <span className="fila-pcts num">
                <span className={p >= 0.5 ? 'fav' : ''}>{pct(p)}</span>
                <span className={p < 0.5 ? 'fav' : ''}>{pct(1 - p)}</span>
              </span>
              <BarraProb p={p} etiqueta={`${pct(p)} contra ${pct(1 - p)}`} />
              <span className="fila-pie mono">
                <span>{m.quien} por {m.texto} · {pct(m.p, 0)}</span>
                <span className="fila-inc">
                  <Dispersion f={f} />
                  <span title="Distancia entre modelo y mercado. El margen de incertidumbre no está en los datos.">
                    Δ {(dispersion(f) * 100).toLocaleString('es-CL', { maximumFractionDigits: 1 })} pts
                  </span>
                </span>
              </span>
            </span>
          )}
        </span>
        <span className="fila-lado fila-lado-b">
          <span className="fila-nombre">
            <b style={{ viewTransitionName: `nom-${f.id_b}` }}>{apellido(nb)}</b>
            <span className="mono">{nb.split(' ')[0]} · {record(B?.record)}</span>
          </span>
          <Firma id={f.id_b} nombre={nb} lado="b" tam={44} />
        </span>
      </a>
    </li>
  )
}

/** Fila en espejo: valor rojo a la izquierda, azul a la derecha, barras que crecen hacia afuera. */
export function Espejo({ nombre, a, b, max, fmt, prom }: { nombre: string; a: number | null; b: number | null; max: number; fmt: (x: number | null) => string; prom?: number | null }) {
  const [ref, visto] = useVisible<HTMLDivElement>()
  const ia = useRef<HTMLElement>(null), ib = useRef<HTMLElement>(null)
  useLayoutEffect(() => {
    const els = [ia.current, ib.current].filter(Boolean)
    if (!visto || movimientoReducido()) return
    const tw = gsap.from(els, { scaleX: 0, duration: 0.9, ease: 'expo.out', stagger: 0.06 })
    return () => void tw.kill()
  }, [visto])
  const w = (v: number | null) => `${v == null || max <= 0 ? 0 : Math.min(v / max, 1) * 100}%`
  const gana = a != null && b != null && a !== b ? (a > b ? 'a' : 'b') : null
  return (
    <div ref={ref} className="espejo">
      <span className={`num espejo-v ${gana === 'a' ? 'mas' : ''} ${a == null ? 'sin' : ''}`}>{fmt(a)}</span>
      <span className="espejo-t espejo-ta"><i ref={ia} style={{ width: w(a) }} />{prom != null && <u style={{ right: w(prom) }} />}</span>
      <span className="espejo-n mono">{nombre}</span>
      <span className="espejo-t espejo-tb"><i ref={ib} style={{ width: w(b) }} />{prom != null && <u style={{ left: w(prom) }} />}</span>
      <span className={`num espejo-v ${gana === 'b' ? 'mas' : ''} ${b == null ? 'sin' : ''}`}>{fmt(b)}</span>
    </div>
  )
}
