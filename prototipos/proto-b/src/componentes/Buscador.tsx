import { useEffect, useMemo, useRef, useState, type CSSProperties } from 'react'
import { cargarBuscador, division, fecha, normalizar, pais, record, type Buscador as Datos, type Evento } from '../datos'
import { pausarScroll } from '../movimiento'
import { Esq } from './piezas'

type Resultado = { tipo: 'peleador' | 'evento'; id: string; titulo: string; detalle: string; href: string | null }

// Resalta la coincidencia sin perder tildes del texto original (la búsqueda ignora tildes y mayúsculas).
function Marcado({ texto, q }: { texto: string; q: string }) {
  const i = q ? normalizar(texto).indexOf(normalizar(q)) : -1
  if (i < 0) return <>{texto}</>
  return <>{texto.slice(0, i)}<mark>{texto.slice(i, i + q.length)}</mark>{texto.slice(i + q.length)}</>
}

export default function Buscador({ abierto, alCerrar, evento }: { abierto: boolean; alCerrar: () => void; evento: Evento | null }) {
  const dlg = useRef<HTMLDialogElement>(null)
  const input = useRef<HTMLInputElement>(null)
  const [datos, setDatos] = useState<Datos | null>(null)
  const [q, setQ] = useState('')
  const [activo, setActivo] = useState(0)

  useEffect(() => {
    const d = dlg.current!
    if (abierto && !d.open) {
      d.showModal(); pausarScroll(true)
      input.current?.focus()
      cargarBuscador().then(setDatos).catch(() => setDatos({ peleadores: [], eventos: [] }))
    } else if (!abierto && d.open) {
      // Se deja salir la animación de cierre antes de cerrar de verdad.
      d.dataset.cerrando = ''
      const t = setTimeout(() => { delete d.dataset.cerrando; d.close() }, 160)
      return () => clearTimeout(t)
    }
  }, [abierto])
  useEffect(() => {
    const d = dlg.current!
    const cerrado = () => { pausarScroll(false); alCerrar() }
    d.addEventListener('close', cerrado)
    return () => d.removeEventListener('close', cerrado)
  }, [alCerrar])

  const resultados = useMemo<Resultado[]>(() => {
    if (!datos) return []
    const n = normalizar(q.trim())
    const enCartelera = new Set(evento?.peleas.flatMap((p) => [p.id_a, p.id_b]))
    const pel = datos.peleadores
      .filter((p) => (n ? normalizar(p.nombre).includes(n) : enCartelera.has(p.id)))
      .sort((x, y) => +enCartelera.has(y.id) - +enCartelera.has(x.id) || normalizar(x.nombre).indexOf(n) - normalizar(y.nombre).indexOf(n))
      .slice(0, n ? 8 : 6)
      .map<Resultado>((p) => ({
        tipo: 'peleador', id: p.id, titulo: p.nombre, href: `#/peleador/${p.id}`,
        detalle: `${division(p.division)} · ${record(p.record)}${p.pais ? ' · ' + pais(p.pais) : ''}${enCartelera.has(p.id) ? ' · en esta cartelera' : ''}`,
      }))
    const evs = datos.eventos
      .filter((e) => (n ? normalizar(e.nombre).includes(n) : false))
      .slice(0, 4)
      .map<Resultado>((e) => {
        const esEste = evento && e.nombre === evento.nombre && e.fecha === evento.fecha
        return { tipo: 'evento', id: e.id, titulo: e.nombre, href: esEste ? '#/' : null,
          detalle: `${fecha(e.fecha)}${esEste ? ' · cartelera cargada' : ' · sin estimaciones en el prototipo'}` }
      })
    return [...pel, ...evs]
  }, [datos, q, evento])
  useEffect(() => setActivo(0), [q])

  const ir = (r: Resultado) => { if (!r.href) return; alCerrar(); location.hash = r.href }
  const tecla = (e: React.KeyboardEvent) => {
    if (e.key === 'ArrowDown') { e.preventDefault(); setActivo((a) => Math.min(resultados.length - 1, a + 1)) }
    else if (e.key === 'ArrowUp') { e.preventDefault(); setActivo((a) => Math.max(0, a - 1)) }
    else if (e.key === 'Enter' && resultados[activo]) { e.preventDefault(); ir(resultados[activo]) }
  }

  return (
    <dialog ref={dlg} className="buscador" aria-label="Buscar peleadores y eventos" onClick={(e) => e.target === dlg.current && alCerrar()}>
      <div className="buscador__hoja">
        <div className="buscador__campo">
          <label htmlFor="q" className="sr">Buscar</label>
          <input id="q" ref={input} value={q} onChange={(e) => setQ(e.target.value)} onKeyDown={tecla}
            placeholder="Busca un peleador o un evento" autoComplete="off" spellCheck={false}
            role="combobox" aria-expanded="true" aria-controls="resultados" aria-autocomplete="list"
            aria-activedescendant={resultados[activo] ? `r-${resultados[activo].id}` : undefined} />
          <button type="button" className="buscador__cerrar" onClick={alCerrar} aria-label="Cerrar buscador">Esc</button>
        </div>
        <p className="rotulo buscador__rotulo" aria-live="polite">
          {!datos ? 'Cargando índice' : q ? `${resultados.length} resultados` : 'En esta cartelera'}
        </p>
        <ul id="resultados" role="listbox" className="buscador__lista" aria-busy={!datos}>
          {!datos && Array.from({ length: 5 }, (_, k) => (
            <li key={k} className="resultado-b resultado-b--esq" aria-hidden="true"><Esq w="40%" h="1.1em" /><Esq w="60%" h="0.8em" /></li>
          ))}
          {datos && resultados.map((r, k) => (
            <li key={r.tipo + r.id} id={`r-${r.id}`} role="option" aria-selected={k === activo} aria-disabled={!r.href}
              className={`resultado-b ${k === activo ? 'es-activo' : ''} ${r.href ? '' : 'es-inerte'}`}
              style={{ '--i': k } as CSSProperties} onMouseMove={() => setActivo(k)} onClick={() => ir(r)}>
              <span className="resultado-b__tipo">{r.tipo === 'peleador' ? 'Peleador' : 'Evento'}</span>
              <span className="resultado-b__titulo"><Marcado texto={r.titulo} q={q.trim()} /></span>
              <span className="resultado-b__detalle">{r.detalle}</span>
            </li>
          ))}
          {datos && q && resultados.length === 0 && <li className="buscador__vacio">Nada con “{q}”. Prueba con el apellido.</li>}
        </ul>
        <p className="buscador__ayuda" aria-hidden="true"><kbd>↑</kbd><kbd>↓</kbd> moverse · <kbd>Enter</kbd> abrir · <kbd>Esc</kbd> cerrar</p>
      </div>
    </dialog>
  )
}
