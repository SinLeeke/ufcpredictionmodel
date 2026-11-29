import { useEffect, useMemo, useRef, useState } from 'react'
import { division, fecha, plano, record, type Datos } from './datos'
import { ir } from './nav'

type Res =
  | { tipo: 'peleador'; id: string; titulo: string; detalle: string; enCartelera: boolean }
  | { tipo: 'evento'; id: string; titulo: string; detalle: string; actual: boolean }

export default function Buscador({ datos, abierto, cerrar }: { datos: Datos; abierto: boolean; cerrar: () => void }) {
  const [q, setQ] = useState('')
  const [sel, setSel] = useState(0)
  const input = useRef<HTMLInputElement>(null)
  const dialogo = useRef<HTMLDialogElement>(null)
  const ev = datos.evento

  const indice = useMemo(
    () => datos.buscador.peleadores.map((p) => ({ p, k: plano(`${p.nombre} ${p.pais ?? ''}`) })),
    [datos],
  )

  const res: Res[] = useMemo(() => {
    const t = plano(q.trim())
    const pel = (t ? indice.filter((x) => x.k.includes(t)).map((x) => x.p) : datos.buscador.peleadores.filter((p) => datos.peleadores.has(p.id)))
      .slice(0, 8)
      .map((p): Res => ({
        tipo: 'peleador', id: p.id, titulo: p.nombre,
        detalle: `${division(p.division)} · ${record(p.record)}${p.pais ? ' · ' + p.pais : ''}`,
        enCartelera: datos.peleadores.has(p.id),
      }))
    const evs = datos.buscador.eventos
      .filter((e) => !t || plano(e.nombre).includes(t))
      .slice(0, t ? 4 : 3)
      .map((e): Res => ({ tipo: 'evento', id: e.id, titulo: e.nombre, detalle: fecha(e.fecha), actual: e.nombre === ev.nombre && e.fecha === ev.fecha }))
    return [...pel, ...evs]
  }, [q, indice, datos, ev])

  useEffect(() => setSel(0), [q])

  useEffect(() => {
    const d = dialogo.current
    if (!d) return
    if (abierto && !d.open) {
      d.showModal()
      setQ('')
      requestAnimationFrame(() => input.current?.focus())
    } else if (!abierto && d.open) d.close()
  }, [abierto])

  const elegir = (r: Res | undefined) => {
    if (!r || (r.tipo === 'evento' && !r.actual)) return
    cerrar()
    ir(r.tipo === 'peleador' ? `/peleador/${r.id}` : '/cartelera')
  }

  const teclas = (e: React.KeyboardEvent) => {
    if (e.key === 'ArrowDown') { e.preventDefault(); setSel((s) => Math.min(s + 1, res.length - 1)) }
    else if (e.key === 'ArrowUp') { e.preventDefault(); setSel((s) => Math.max(s - 1, 0)) }
    else if (e.key === 'Enter') { e.preventDefault(); elegir(res[sel]) }
  }

  const nPel = res.filter((r) => r.tipo === 'peleador').length
  return (
    <dialog ref={dialogo} className="busca" aria-label="Buscar peleadores y eventos" onClose={cerrar}
      onClick={(e) => e.target === dialogo.current && cerrar()}>
      <div className="busca-caja">
        <div className="busca-campo">
          <svg width="18" height="18" viewBox="0 0 18 18" aria-hidden="true"><circle cx="7.5" cy="7.5" r="5.5" fill="none" stroke="currentColor" strokeWidth="1.8" /><path d="M11.8 11.8L16 16" stroke="currentColor" strokeWidth="1.8" /></svg>
          <input ref={input} value={q} onChange={(e) => setQ(e.target.value)} onKeyDown={teclas}
            placeholder="Peleador, país o evento" aria-label="Buscar" role="combobox" aria-expanded="true"
            aria-controls="busca-lista" aria-activedescendant={res[sel] ? `r-${sel}` : undefined} autoComplete="off" spellCheck={false} />
          <kbd className="mono">Esc</kbd>
        </div>
        <p className="mono busca-cuenta" aria-live="polite">
          {q.trim() ? `${res.length} resultados` : `Esta cartelera · ${datos.buscador.peleadores.length} peleadores desde 2023`}
        </p>
        <ul id="busca-lista" role="listbox" key={q} className="busca-lista">
          {res.length === 0 && <li className="busca-vacio">Nada con «{q}». Prueba con un apellido.</li>}
          {res.map((r, i) => (
            <li key={r.tipo + r.id} id={`r-${i}`} role="option" aria-selected={i === sel}
              aria-disabled={r.tipo === 'evento' && !r.actual} className="res" style={{ '--i': i } as React.CSSProperties}
              onMouseMove={() => setSel(i)} onClick={() => elegir(r)}>
              {i === 0 && r.tipo === 'peleador' && <span className="res-grupo mono">Peleadores</span>}
              {i === nPel && r.tipo === 'evento' && <span className="res-grupo mono">Eventos</span>}
              <span className="res-tit">{r.titulo}</span>
              <span className="res-det mono">{r.detalle}</span>
              <span className="res-marca mono">
                {r.tipo === 'peleador' ? (r.enCartelera ? 'En cartelera' : 'Ficha breve') : r.actual ? 'Con estimaciones' : 'Sin datos aquí'}
              </span>
            </li>
          ))}
        </ul>
        <p className="mono busca-pie"><kbd>↑</kbd><kbd>↓</kbd> moverse · <kbd>Enter</kbd> abrir</p>
      </div>
    </dialog>
  )
}
