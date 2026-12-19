import { CORTO } from './datos'

const OCTO = Array.from({ length: 8 }, (_, k) => -Math.PI / 2 + (k * Math.PI) / 4)
const C = 160, R = 118
const xy = (k: number, r: number) => [C + R * r * Math.cos(OCTO[k]), C + R * r * Math.sin(OCTO[k])] as const
const poli = (v: (number | null)[]) => v.map((r, k) => xy(k, r ?? 0.5).map((n) => n.toFixed(1)).join(',')).join(' ')

type Lado = { nombre: string; v: (number | null)[] | null; motivo?: string }

// La firma de la web: el octágono como radar de 8 estadísticas, normalizadas contra la división (anillo marcado = promedio).
// Sin datos se dibuja punteado sobre el promedio, nunca como un polígono en cero.
export function Octagono({ roja, azul, titulo }: { roja: Lado; azul: Lado; titulo?: boolean }) {
  const fila = (l: Lado, c: string) =>
    l.v ? `${l.nombre}: ${l.v.map((x, k) => `${CORTO[k]} ${x == null ? 'sin dato' : Math.round(x * 200) + ' % del promedio'}`).join(', ')}` : `${l.nombre}: sin datos (${c})`
  return (
    <figure className="octagono" data-titulo={!!titulo}>
      <svg viewBox="-74 -14 468 348" role="img" aria-label={`Octágono de estadísticas. ${fila(roja, 'roja')}. ${fila(azul, 'azul')}.`}>
        {[0.25, 0.5, 0.75, 1].map((f) => <polygon key={f} className={f === 0.5 ? 'oct-prom' : 'oct-anillo'} points={poli(Array(8).fill(f))} />)}
        {OCTO.map((_, k) => { const [x, y] = xy(k, 1); return <line key={k} className="oct-eje" x1={C} y1={C} x2={x} y2={y} /> })}
        {([['roja', roja], ['azul', azul]] as const).map(([c, l]) => (
          <polygon key={c} className={`oct-${c}`} data-vacio={!l.v} points={poli(l.v ?? Array(8).fill(0.5))} />
        ))}
        {CORTO.map((t, k) => {
          const [x, y] = xy(k, 1.14)
          return <text key={t} x={x} y={y} className="oct-txt" textAnchor={Math.abs(x - C) < 4 ? 'middle' : x > C ? 'start' : 'end'} dominantBaseline="middle">{t}</text>
        })}
      </svg>
      <figcaption className="octagono-pie">
        <span><i className="m-roja" data-vacio={!roja.v} />{roja.nombre}{!roja.v && <span className="sin-dato"> · {roja.motivo ?? 'sin datos'}</span>}</span>
        <span><i className="m-prom" />Promedio de la división</span>
        <span><i className="m-azul" data-vacio={!azul.v} />{azul.nombre}{!azul.v && <span className="sin-dato"> · {azul.motivo ?? 'sin datos'}</span>}</span>
      </figcaption>
    </figure>
  )
}
