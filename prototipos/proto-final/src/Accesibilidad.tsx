import { useEffect, useRef, useState } from 'react'

// Preferencias que aplica el script de index.html antes del primer pintado. null/ausente = lo que diga el sistema.
type Prefs = { tema?: 'oscuro' | 'claro' | 'sistema'; texto?: 100 | 115 | 130; contraste?: boolean | null; movimiento?: boolean | null; subrayar?: boolean }
declare global { interface Window { aplicarPreferencias?: (p: Prefs) => Prefs } }

const CLAVE = 'arena:a11y'
const REABRIR = 'arena:a11y-abrir'
export const ABRIR_A11Y = 'arena:abrir-a11y'

const leer = (): Prefs => { try { return JSON.parse(localStorage.getItem(CLAVE) || '{}') || {} } catch { return {} } }
const efectivo = (k: 'contraste' | 'movimiento') => document.documentElement.dataset[k] === (k === 'contraste' ? 'alto' : 'reducido')

export function IconoAcceso() {
  return (
    <svg className="icono" viewBox="0 0 20 20" aria-hidden="true">
      <path d="M10 1.8a1.9 1.9 0 1 1 0 3.8 1.9 1.9 0 0 1 0-3.8zM3 6.6l7 1.4 7-1.4.4 1.8-4.9 1.1v3.1l1.9 5.6-1.8.6L10.9 13H9.1l-1.7 5.6-1.8-.6 1.9-5.6V9.5L2.6 8.4z" />
    </svg>
  )
}

function Opciones<T extends string | number>({ nombre, leyenda, valor, opciones, cambiar }: { nombre: string; leyenda: string; valor: T; opciones: [T, string][]; cambiar: (v: T) => void }) {
  return (
    <fieldset className="a11y-grupo">
      <legend className="etiqueta">{leyenda}</legend>
      <div className="a11y-opciones">
        {opciones.map(([v, t]) => (
          <label key={v} className="a11y-opcion">
            <input type="radio" name={nombre} checked={valor === v} onChange={() => cambiar(v)} />
            <span>{t}</span>
          </label>
        ))}
      </div>
    </fieldset>
  )
}

function Interruptor({ rotulo, detalle, activo, cambiar }: { rotulo: string; detalle: string; activo: boolean; cambiar: (v: boolean) => void }) {
  return (
    <label className="a11y-interruptor">
      <input type="checkbox" role="switch" checked={activo} onChange={(e) => cambiar(e.target.checked)} />
      <span className="a11y-int-texto"><b>{rotulo}</b><small>{detalle}</small></span>
      {/* el estado se lee en palabra, no solo por el color */}
      <span className="a11y-int-estado" aria-hidden="true">{activo ? 'Sí' : 'No'}</span>
    </label>
  )
}

export function Accesibilidad() {
  const dialogo = useRef<HTMLDialogElement>(null)
  const [p, setP] = useState<Prefs>(leer)
  const [, refrescar] = useState(0)

  const abrir = () => { setP(leer()); dialogo.current?.showModal() }
  useEffect(() => {
    const oir = () => abrir()
    addEventListener(ABRIR_A11Y, oir)
    // cambiar el movimiento recarga la página: el panel vuelve abierto donde estaba
    if (sessionStorage.getItem(REABRIR)) { sessionStorage.removeItem(REABRIR); abrir() }
    return () => removeEventListener(ABRIR_A11Y, oir)
  }, [])

  const guardar = (n: Prefs, recargar = false) => {
    localStorage.setItem(CLAVE, JSON.stringify(n))
    setP(window.aplicarPreferencias?.(n) ?? n)
    refrescar((x) => x + 1)
    if (recargar) { sessionStorage.setItem(REABRIR, '1'); location.reload() }
  }

  return (
    <>
      <button type="button" className="boton boton-a11y" aria-haspopup="dialog" onClick={abrir}>
        <IconoAcceso /><span className="rotulo">Accesibilidad</span>
      </button>
      <dialog ref={dialogo} className="a11y" aria-labelledby="a11y-titulo" aria-describedby="a11y-desc" onClick={(e) => { if (e.target === dialogo.current) dialogo.current.close() }}>
        <div className="a11y-cabeza">
          <h2 id="a11y-titulo">Accesibilidad</h2>
          <button type="button" className="boton" onClick={() => dialogo.current?.close()}>Cerrar</button>
        </div>
        <p id="a11y-desc" className="a11y-desc">Se guarda en este navegador. Por defecto sigue la configuración de tu sistema.</p>
        <Opciones nombre="a11y-tema" leyenda="Tema" valor={p.tema ?? 'sistema'} opciones={[['oscuro', 'Oscuro'], ['claro', 'Claro'], ['sistema', 'Según el sistema']]} cambiar={(tema) => guardar({ ...p, tema })} />
        <Opciones nombre="a11y-texto" leyenda="Tamaño de texto" valor={p.texto ?? 100} opciones={[[100, '100 %'], [115, '115 %'], [130, '130 %']]} cambiar={(texto) => guardar({ ...p, texto })} />
        <div className="a11y-grupo">
          <Interruptor rotulo="Alto contraste" detalle="Texto secundario y bordes más marcados." activo={efectivo('contraste')} cambiar={(contraste) => guardar({ ...p, contraste })} />
          <Interruptor rotulo="Reducir movimiento" detalle="Detiene el video de portada, la jaula 3D y las animaciones. Recarga la página." activo={efectivo('movimiento')} cambiar={(movimiento) => guardar({ ...p, movimiento }, true)} />
          <Interruptor rotulo="Subrayar enlaces" detalle="Todos los enlaces llevan subrayado." activo={!!p.subrayar} cambiar={(subrayar) => guardar({ ...p, subrayar })} />
        </div>
        <button type="button" className="boton a11y-reset" onClick={() => guardar({}, p.movimiento != null)}>Volver a lo del sistema</button>
      </dialog>
    </>
  )
}
