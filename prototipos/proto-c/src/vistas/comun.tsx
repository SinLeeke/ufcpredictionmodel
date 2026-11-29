import { useEffect, type RefObject } from 'react'
import { campo } from '../campo/estado'
import { apellido, metodoProbable, pct, type Datos, type Pelea } from '../datos'

/** Le dice al campo qué probabilidad mostrar y, si hay, en qué rectángulo aterrizar. */
export function useCampo(p: number, opciones: { ancla?: RefObject<HTMLElement | null>; orden?: number; tenue: number }) {
  useEffect(() => {
    campo.p = p
    campo.tenue = opciones.tenue
    campo.ancla = opciones.ancla?.current ?? null
    campo.orden = opciones.orden ?? (campo.ancla ? 1 : 0)
    return () => {
      campo.ancla = null
      campo.orden = 0
    }
  }, [p, opciones.ancla, opciones.orden, opciones.tenue])
}

export const nombreDe = (datos: Datos, id: string) =>
  datos.peleadores.get(id)?.nombre ?? datos.buscador.peleadores.find((p) => p.id === id)?.nombre ?? id

/** Frase honesta derivada solo de los datos, sin adornos. */
export function lectura(datos: Datos, f: Pelea) {
  const { modelo, mercado_sin_margen: mer, mezcla } = f.probabilidades
  const na = apellido(nombreDe(datos, f.id_a)), nb = apellido(nombreDe(datos, f.id_b))
  const fav = mezcla.a >= 0.5 ? na : nb
  const pf = Math.max(mezcla.a, mezcla.b)
  const discrepan = modelo.a >= 0.5 !== mer.a >= 0.5
  const base = pf < 0.56 ? `Pelea pareja: ${fav} apenas por delante (${pct(pf)}).` : `${fav} aparece como favorito (${pct(pf)}).`
  return discrepan ? `${base} El modelo y el mercado no coinciden en el favorito.` : base
}

export const textoMetodo = (datos: Datos, f: Pelea) => {
  const m = metodoProbable(f)
  return { ...m, quien: apellido(nombreDe(datos, m.lado === 'a' ? f.id_a : f.id_b)) }
}

/** Distancia entre modelo y mercado en puntos: lo único que tenemos de incertidumbre real. */
export const dispersion = (f: Pelea) => Math.abs(f.probabilidades.modelo.a - f.probabilidades.mercado_sin_margen.a)
