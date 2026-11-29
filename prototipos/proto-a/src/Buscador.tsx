import { useEffect, useMemo, useRef, useState } from 'react'
import { cargarBuscador, division, fechaLarga, pais, record, type Buscador as Indice, type Evento, type Peleador } from './datos'
import { iniciales } from './ui'
import { marcarPeleador } from './App'

const normal = (s: string) => s.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase()

type Item =
  | { tipo: 'peleador'; id: string; nombre: string; detalle: string }
  | { tipo: 'evento'; id: string; nombre: string; detalle: string; actual: boolean }

export function Buscador({ evento, peleadores, cerrar }: { evento: Evento | null; peleadores: Map<string, Peleador> | null; cerrar: () => void }) {
  const [q, setQ] = useState('')
  const [indice, setIndice] = useState<Indice | null>(null)
  const [sel, setSel] = useState(0)
  const input = useRef<HTMLInputElement>(null)
  const lista = useRef<HTMLUListElement>(null)
  const boton = useRef<HTMLButtonElement>(null)

  useEffect(() => {
    const previo = document.activeElement as HTMLElement | null
    input.current?.focus()
    cargarBuscador().then(setIndice)
    document.documentElement.style.overflow = 'hidden'
    return () => { document.documentElement.style.overflow = ''; previo?.focus?.() }
  }, [])

  const items: Item[] = useMemo(() => {
    if (!indice) return []
    const t = normal(q.trim())
    if (!t) {
      // sin texto: la gente de esta cartelera primero
      return (peleadores ? [...peleadores.values()] : []).slice(0, 26).map((p) => ({ tipo: 'peleador', id: p.id, nombre: p.nombre, detalle: `${division(p.division)} · ${record(p.record)}` }))
    }
    const pel: Item[] = indice.peleadores
      .filter((p) => normal(p.nombre).includes(t))
      .slice(0, 24)
      .map((p) => ({ tipo: 'peleador', id: p.id, nombre: p.nombre, detalle: `${division(p.division)} · ${record(p.record)} · ${pais(p.pais)}` }))
    const ev: Item[] = indice.eventos
      .filter((e) => normal(e.nombre).includes(t))
      .slice(0, 6)
      .map((e) => ({ tipo: 'evento', id: e.id, nombre: e.nombre, detalle: fechaLarga(e.fecha), actual: e.nombre === evento?.nombre && e.fecha === evento?.fecha }))
    return [...pel, ...ev]
  }, [indice, q, peleadores, evento])

  useEffect(() => setSel(0), [q])
  useEffect(() => {
    lista.current?.querySelector(`[data-k="${sel}"]`)?.scrollIntoView({ block: 'nearest' })
  }, [sel])

  const elegir = (it: Item | undefined, el?: HTMLElement | null) => {
    if (!it) return
    if (it.tipo === 'evento') {
      if (!it.actual) return
      cerrar()
      location.hash = '#/'
      return
    }
    marcarPeleador(el?.querySelector('.res-nombre') ?? null)
    location.hash = `#/peleador/${it.id}`
  }

  const tecla = (e: React.KeyboardEvent) => {
    if (e.key === 'Escape') { e.preventDefault(); cerrar() }
    else if (e.key === 'ArrowDown') { e.preventDefault(); setSel((s) => Math.min(items.length - 1, s + 1)) }
    else if (e.key === 'ArrowUp') { e.preventDefault(); setSel((s) => Math.max(0, s - 1)) }
    else if (e.key === 'Enter' && e.target === input.current) { e.preventDefault(); elegir(items[sel], lista.current?.querySelector(`[data-k="${sel}"]`)) }
    else if (e.key === 'Tab') {
      // trampa de foco mínima: campo ↔ Cerrar; los resultados se recorren con flechas
      e.preventDefault()
      ;(document.activeElement === input.current ? boton.current : input.current)?.focus()
    }
  }

  return (
    <>
      <div className="buscador-fondo" onClick={cerrar} />
      <div className="buscador" role="dialog" aria-modal="true" aria-label="Buscar peleadores y eventos" onKeyDown={tecla}>
        <input
          ref={input}
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Busca un peleador o un evento"
          role="combobox"
          aria-expanded="true"
          aria-controls="resultados"
          aria-activedescendant={items.length ? `res-${sel}` : undefined}
          aria-autocomplete="list"
          autoComplete="off"
          spellCheck={false}
        />
        <ul id="resultados" role="listbox" ref={lista} aria-busy={!indice}>
          {!indice
            ? Array.from({ length: 6 }, (_, k) => (
                <li key={k} className="resultado" aria-hidden="true">
                  <span className="hueso-esq" style={{ width: 40, height: 40 }} />
                  <span style={{ display: 'grid', gap: 6 }}><span className="hueso-esq" style={{ height: 14, width: '60%' }} /><span className="hueso-esq" style={{ height: 10, width: '40%' }} /></span>
                  <span />
                </li>
              ))
            : items.map((it, k) => (
                <li
                  key={`${it.tipo}-${it.id}`}
                  id={`res-${k}`}
                  data-k={k}
                  role="option"
                  aria-selected={k === sel}
                  aria-disabled={it.tipo === 'evento' && !it.actual}
                  className="resultado res-entra"
                  style={{ animationDelay: `${Math.min(k, 12) * 22}ms` }}
                  onPointerMove={() => setSel(k)}
                  onClick={(e) => elegir(it, e.currentTarget)}
                >
                  <span className="iniciales">{it.tipo === 'evento' ? 'EV' : iniciales(it.nombre)}</span>
                  <span style={{ minWidth: 0 }}>
                    <span className="res-nombre">{it.nombre}</span>
                    <span className="esquina-meta" style={{ display: 'block' }}>{it.detalle}</span>
                  </span>
                  <span className="etiqueta">{it.tipo === 'evento' ? (it.actual ? 'Cartelera' : 'Sin estimaciones') : peleadores?.has(it.id) ? 'Esta noche' : ''}</span>
                </li>
              ))}
          {indice && !items.length && <li className="buscador-vacio" role="presentation">Nada con «{q}». Prueba con el apellido.</li>}
        </ul>
        <div className="buscador-pie">
          <span className="etiqueta">↑ ↓ para moverte · Enter para abrir · Esc para cerrar</span>
          <button type="button" className="boton" ref={boton} onClick={cerrar}>Cerrar</button>
        </div>
      </div>
    </>
  )
}
