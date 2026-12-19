import { useState } from 'react'
import {
  DIVISIONES, division, divisionURL, idPorNombre, mismaDivision, normal, pais, ponerDivision, record, tieneEstadisticas,
  type Buscador, type Evento, type Extra, type Peleador,
} from './datos'
import { Bandera, Boton, Destacado, EstadoVacio, iniciales } from './ui'
import { Letras } from './Letras'
import { marcarPeleador } from './App'

type Props = { base: { evento: Evento; peleadores: Map<string, Peleador> } | null; extra: Extra | null; indice: Buscador | null }
type Fila = { id: string | null; nombre: string; record: string; pais: string; cod: string | null; puesto: 'C' | number | null; interino: boolean; debutante?: boolean }

function ItemCatalogo({ f, tieneFicha }: { f: Fila; tieneFicha: boolean }) {
  const oro = f.puesto === 'C' ? 'campeon' : f.interino ? 'interino' : undefined
  const contenido = (
    <>
      <span className="tp-puesto">{f.puesto === 'C' ? 'C' : f.puesto != null ? `#${f.puesto}` : ''}</span>
      <span className="tp-ini" aria-hidden="true">{iniciales(f.nombre)}</span>
      <span className="tp-nombre" data-vt-peleador={f.id ?? undefined}>
        {f.nombre}<Bandera c={f.cod} />
        {oro && <b className="tp-marca tp-oro">{oro === 'campeon' ? 'Campeón' : 'Interino'}</b>}
        {f.debutante ? <b className="tp-marca">Debuta</b> : tieneFicha && <b className="tp-marca">Ficha completa</b>}
      </span>
      <span className="tp-record">{f.record}</span>
      <span className="tp-pais">{f.pais}</span>
    </>
  )
  return (
    <li data-oro={oro}>
      {f.id ? <a href={`#/peleador/${f.id}`} onClick={(e) => marcarPeleador(e.currentTarget.querySelector('.tp-nombre'))}>{contenido}</a> : <span className="tp-sin" title="Sin match exacto en los datos">{contenido}</span>}
    </li>
  )
}

// Orden de peso, rama masculina y luego femenina; "Peso acordado" al final porque no es una división.
const ORDEN = [...DIVISIONES, 'Catch Weight']
const femenina = (d: string) => d.startsWith("Women's")

// Catálogo como tabla de transmisión: por división, el campeón y los rankeados arriba, después el resto.
export function Peleadores({ indice, base, extra }: Props) {
  const elegida = divisionURL()
  const [q, setQ] = useState('')
  const todos = indice?.peleadores ?? []
  const porId = new Map(todos.map((p) => [p.id, p]))
  const busca = (n: string) => !q || normal(n).includes(normal(q))

  // Un rankeado va en la división de su ranking aunque el buscador lo tenga en otra (p. ej. quien subió de peso).
  const rankeados = new Set<string>()
  const armarFila = (id: string | null, nombre: string, puesto: 'C' | number | null, interino: boolean): Fila => {
    const p = id ? porId.get(id) : undefined
    const full = id ? base?.peleadores.get(id) : undefined
    const rec = full?.record ?? p?.record ?? null
    const codPais = full?.pais ?? p?.pais ?? null
    return {
      id,
      nombre,
      record: rec ? record(rec) : '—',
      pais: codPais ? pais(codPais) : '—',
      cod: codPais,
      puesto,
      interino,
      debutante: !!(full?.debutante || p?.debutante),
    }
  }
  const grupos = ORDEN.map((d) => {
    const r = extra?.barra?.rankings.find((x) => mismaDivision(x.division, d))
    const arriba: Fila[] = (r?.peleadores ?? []).map((x) => {
      const id = idPorNombre(indice, x.nombre) // match exacto y único: un homónimo queda sin enlace
      if (id) rankeados.add(id)
      return armarFila(id, x.nombre, x.puesto === 0 || x.puesto === 'C' ? 'C' : Number(x.puesto), !!x.interino)
    })
    return { d, arriba }
  }).map(({ d, arriba }) => {
    const idsCatalogo = new Set(todos.map((p) => p.id))
    const extrasBase = base
      ? [...base.peleadores.values()].filter((p) => !idsCatalogo.has(p.id) && mismaDivision(p.division, d) && !rankeados.has(p.id))
      : []
    const resto: Fila[] = [
      ...todos.filter((p) => mismaDivision(p.division, d) && !rankeados.has(p.id)).map((p) => armarFila(p.id, p.nombre, null, false)),
      ...extrasBase.map((p) => armarFila(p.id, p.nombre, null, false)),
    ]
    return { d, arriba: arriba.filter((f) => busca(f.nombre)), resto: resto.filter((f) => busca(f.nombre)), total: arriba.length + resto.length }
  }).filter((g) => g.total > 0)

  const visibles = grupos.filter((g) => !elegida || mismaDivision(g.d, elegida))
  const n = visibles.reduce((s, g) => s + g.arriba.length + g.resto.length, 0)
  // Sin división ni búsqueda: solo campeón y rankeados de cada una, para que la página no sea una pared de 900 nombres.
  const resumen = !elegida && !q

  const chip = (d: string | null, txt: string, k?: number) => {
    const on = d ? !!elegida && mismaDivision(d, elegida) : !elegida
    return (
      <button type="button" key={txt} className="chip" aria-pressed={on} onClick={() => ponerDivision(d)}>
        {txt}{k != null && <small>{k}</small>}
      </button>
    )
  }

  return (
    <article className="detalle seccion">
      <header className="cabecera-pagina">
        <h1 className="seccion-titulo"><Letras texto="Peleadores" /></h1>
        <p className="nota">{!indice ? 'Cargando catálogo…' : resumen ? `${todos.length} peleadores registrados · campeón y ranking oficial al frente de cada división.` : `Mostrando ${n} de ${todos.length} peleadores.`}</p>
      </header>
      <div className="catalogo-filtro">
        <input className="campo" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Filtra por nombre o apellido" aria-label="Filtrar por nombre" />
        {(q || elegida) && <Boton onClick={() => { setQ(''); ponerDivision(null) }}>Limpiar filtro</Boton>}
        <span className="etiqueta">{!indice ? 'Cargando' : resumen ? 'Vista por ranking oficial' : `${n} resultados`}</span>
      </div>
      <nav className="chips" aria-label="Divisiones">
        <div className="chips-fila">{chip(null, 'Todas')}</div>
        {(['Masculino', 'Femenino'] as const).map((rama) => (
          <div className="chips-fila" key={rama}>
            <span className="etiqueta">{rama}</span>
            {grupos.filter((g) => femenina(g.d) === (rama === 'Femenino')).map((g) => chip(g.d, division(g.d).replace(/^Peso /, '').replace(/ femenino$/, ''), g.total))}
          </div>
        ))}
      </nav>
      {!indice ? <span className="hueso-esq" style={{ height: 400 }} /> : !n ? (
        <EstadoVacio
          titulo="Ningún peleador coincide con ese filtro"
          detalle={q ? `No encontramos coincidencias para «${q}»${elegida ? ` en ${division(elegida).toLowerCase()}` : ''}.` : 'Prueba quitando el filtro de división.'}
          accion={{ rotulo: 'Mostrar todo el catálogo', onClick: () => { setQ(''); ponerDivision(null) } }}
        />
      ) : visibles.map((g) => {
        if (!g.arriba.length && (resumen || !g.resto.length)) return null
        const fila = (f: Fila, k: number) => (
          <ItemCatalogo
            key={f.id ?? `${f.nombre}-${k}`}
            f={f}
            tieneFicha={!!(f.id && tieneEstadisticas(base?.peleadores.get(f.id)))}
          />
        )
        return (
          <section className="div-grupo" key={g.d} aria-labelledby={`div-${g.d}`}>
            <header className="div-cabeza">
              <h2 id={`div-${g.d}`}>{division(g.d)}</h2>
              <span className="etiqueta">{g.total} peleadores{g.arriba.length ? ' · campeón y ranking oficial arriba' : ' · sin ranking oficial'}</span>
            </header>
            {g.arriba[0] && (() => {
              const c = g.arriba[0]
              return <Destacado nombre={c.nombre} href={c.id ? `#/peleador/${c.id}` : null} codPais={c.cod} rec={c.record !== '—' ? c.record : null}
                rotulo={c.puesto === 'C' ? `Campeón · ${division(g.d)}` : c.interino ? `Interino · ${division(g.d)}` : `${c.puesto != null ? `#${c.puesto}` : 'Al frente'} · ${division(g.d)}`}
                oro={c.puesto === 'C' ? 'campeon' : c.interino ? 'interino' : undefined} />
            })()}
            {g.arriba.length > 1 && <ol className="tabla-pel" start={2}>{g.arriba.slice(1).map(fila)}</ol>}
            {!resumen && g.resto.length > 0 && (
              <>
                {g.arriba.length > 0 && <h3 className="tp-subtitulo etiqueta">Sin ranking · por nombre</h3>}
                <ul className="tabla-pel">{g.resto.map(fila)}</ul>
              </>
            )}
            {resumen && <button type="button" className="boton div-mas" onClick={() => ponerDivision(g.d)}><span className="rotulo">Ver los {g.total} de {division(g.d).toLowerCase()}</span></button>}
          </section>
        )
      })}
      <p className="nota">Peleadores con combate registrado en UFC y rankings oficiales. «Ficha completa» indica que tiene estadísticas y octágono.</p>
    </article>
  )
}
