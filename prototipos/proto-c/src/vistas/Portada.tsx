import { useLayoutEffect, useRef } from 'react'
import gsap from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import { apellido, division, fecha, pct, type Datos } from '../datos'
import { campo, movimientoReducido } from '../campo/estado'
import { ir } from '../nav'
import { Boton, Cuenta } from '../ui'
import { dispersion, lectura, nombreDe, textoMetodo, useCampo } from './comun'
import { Escala, Fuentes } from './piezas'

gsap.registerPlugin(ScrollTrigger)
const fmtPct = (x: number) => pct(x)

export default function Portada({ datos }: { datos: Datos }) {
  const ev = datos.evento
  const i = ev.peleas.length - 1 // el orden va de la apertura a la estelar
  const f = ev.peleas[i]
  const p = f.probabilidades.mezcla.a
  const na = nombreDe(datos, f.id_a), nb = nombreDe(datos, f.id_b)
  const raiz = useRef<HTMLDivElement>(null)
  const ancla = useRef<HTMLDivElement>(null)
  useCampo(p, { ancla, orden: 0, tenue: 0 })

  useLayoutEffect(() => {
    const ctx = gsap.context(() => {
      const reducido = movimientoReducido()
      if (!reducido) {
        // entrada: cada línea del titular sube detrás de su máscara, luego los rótulos
        gsap.timeline({ defaults: { ease: 'expo.out' } })
          .from('.heroe-linea > span', { yPercent: 105, duration: 1.1, stagger: 0.09 })
          .from('.heroe-meta, .heroe-lectura, .heroe-cifras', { opacity: 0, y: 12, duration: 0.7, stagger: 0.07 }, 0.35)
      }
      // el campo se ordena en la barra mientras la sección de medición sube a escena
      ScrollTrigger.create({
        trigger: '.medicion',
        start: 'top bottom',
        end: 'top 25%',
        scrub: reducido ? false : 0.6,
        onUpdate: (s) => (campo.orden = reducido ? 1 : s.progress),
      })
      // pasada la medición, el campo se aparta para no competir con el texto
      ScrollTrigger.create({
        trigger: '.portada-cola',
        start: 'top 80%',
        end: 'top 30%',
        scrub: true,
        onUpdate: (s) => (campo.tenue = s.progress * 0.75),
      })
    }, raiz)
    return () => ctx.revert()
  }, [])

  const m = textoMetodo(datos, f)
  return (
    <div ref={raiz} className="portada">
      <section className="heroe" aria-labelledby="heroe-tit">
        <p className="mono heroe-meta">
          Estelar · {ev.nombre} · {fecha(ev.fecha)}{ev.lugar ? ` · ${ev.lugar}` : ''}
        </p>
        <h1 id="heroe-tit" className="tit heroe-tit">
          <span className="heroe-linea"><span style={{ viewTransitionName: `nom-${f.id_a}` }}>{apellido(na)}</span></span>
          <span className="heroe-linea heroe-contra"><span className="mono">contra</span></span>
          <span className="heroe-linea"><span style={{ viewTransitionName: `nom-${f.id_b}` }}>{apellido(nb)}</span></span>
        </h1>
        <div className="heroe-cifras">
          <div className="cifra cifra-a">
            <span className="mono">{na}</span>
            <Cuenta valor={f.probabilidades.mezcla.a} formato={fmtPct} className={`cifra-n ${p >= 0.5 ? 'fav' : ''}`} />
          </div>
          <div className="cifra cifra-b">
            <span className="mono">{nb}</span>
            <Cuenta valor={f.probabilidades.mezcla.b} formato={fmtPct} className={`cifra-n ${p < 0.5 ? 'fav' : ''}`} />
          </div>
        </div>
        <p className="heroe-lectura">{lectura(datos, f)}</p>
        <p className="mono heroe-baja" aria-hidden="true">Baja: el campo se ordena en la estimación</p>
      </section>

      <section className="medicion" aria-labelledby="med-tit">
        <div className="medicion-caja">
          <div className="medicion-cab">
            <h2 id="med-tit" className="mono">Probabilidad de ganar · mezcla modelo + mercado</h2>
            <span className="mono">{division(f.division)}{f.es_titulo ? ' · por el título' : ''}</span>
          </div>
          <div className="ancla" ref={ancla} role="img" aria-label={`${na} ${pct(p)}, ${nb} ${pct(1 - p)}`}>
            <span className="ancla-a" style={{ width: `${p * 100}%` }} />
            <span className="ancla-b" style={{ width: `${(1 - p) * 100}%` }} />
            <span className="ancla-corte" style={{ left: `${p * 100}%` }} />
          </div>
          <Escala />
          <Fuentes f={f} na={na} nb={nb} />
          <dl className="medicion-datos">
            <div><dt className="mono">Método más probable</dt><dd><b>{m.quien}</b> por {m.texto} <span className="num">{pct(m.p)}</span></dd></div>
            <div><dt className="mono">Margen de incertidumbre</dt><dd className="sin">sin dato</dd></div>
            <div><dt className="mono">Distancia modelo–mercado</dt><dd className="num">{(dispersion(f) * 100).toLocaleString('es-CL', { maximumFractionDigits: 1 })} pts</dd></div>
          </dl>
          <div className="acciones">
            <Boton onClick={() => ir(`/pelea/${i}`)}>Ver cara a cara</Boton>
            <Boton variante="sec" onClick={() => ir('/cartelera')}>Cartelera completa · {ev.peleas.length}</Boton>
          </div>
        </div>
      </section>

      <section className="portada-cola">
        <h2 className="tit cola-tit">{ev.peleas.length} peleas,<br />{ev.peleas.length} mediciones.</h2>
        <p>
          Cada pelea trae tres lecturas: la del modelo, la del mercado sin su comisión y la mezcla de ambas, que es la que se
          muestra primero. Cuando el modelo y el mercado se separan mucho, la estimación es menos firme. Los datos llegan hasta
          el {fecha(ev.fecha)}; el resultado real se puede ver aparte, en cada cara a cara.
        </p>
      </section>
    </div>
  )
}
