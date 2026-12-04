// cara.js — comparador cara a cara (P07, F7).
// Filas en espejo A | B dentro de la pelea abierta. `filasCara(p)` es puro (se prueba suelto);
// el resto inyecta el bloque antes de `.pelea-vecinas` (o al final) y anima las barras al abrir.
// Lado mayor: peso de letra en la cifra + palabra "mayor" solo para lector de pantalla
// (sin íconos sueltos, DESIGN.md). Faltante: "—", valor null, sin barra, nunca 0.
(() => {
  'use strict';

  const num = (x) => typeof x === 'number' && Number.isFinite(x);
  const NBSP_FINO = ' ';
  const _fmt = (x, d) => Number(x).toLocaleString('es-CL', { minimumFractionDigits: d, maximumFractionDigits: d });
  // pct() de app.js; respaldo para probar este archivo suelto.
  const _pct = (x) => (typeof pct === 'function' ? pct(x) : _fmt(x * 100, 1) + NBSP_FINO + '%');
  const MIN_RESULTADOS = 3;
  const CAUSA_PCT = 'menos de 3 peleas con resultado';
  const RAYA = '—';

  function filaNumerica(clave, rotulo, va, vb, texto, max) {
    const a = num(va) ? va : null, b = num(vb) ? vb : null;
    return {
      clave, rotulo,
      a: a === null ? RAYA : texto(a), b: b === null ? RAYA : texto(b),
      va: a, vb: b,
      mayor: a !== null && b !== null && a !== b ? (a > b ? 'a' : 'b') : null,
      max: max ?? Math.max(a ?? 0, b ?? 0),
    };
  }

  function filasCara(p) {
    const ia = p?.info_a || {}, ib = p?.info_b || {};
    const pa = num(p?.p_a) ? Math.min(1, Math.max(0, p.p_a)) : null;
    const filas = [];

    filas.push(filaNumerica('probabilidad', 'Probabilidad', pa, pa === null ? null : 1 - pa, _pct, 1));

    // Récord: texto sin barra (el % de victorias de abajo es la comparación).
    const rec = (i) => (num(i.wins) && num(i.losses) ? `${i.wins}-${i.losses}` : RAYA);
    filas.push({ clave: 'record', rotulo: 'Récord', a: rec(ia), b: rec(ib), va: null, vb: null, mayor: null, max: 0 });

    const tasa = (i) => {
      if (!num(i.wins) || !num(i.losses)) return { v: null, nota: null };
      const n = i.wins + i.losses;
      return n >= MIN_RESULTADOS ? { v: i.wins / n, nota: null } : { v: null, nota: CAUSA_PCT };
    };
    const ta = tasa(ia), tb = tasa(ib);
    const f = filaNumerica('victorias', '% de victorias', ta.v, tb.v, _pct, 1);
    if (ta.nota) f.nota_a = ta.nota;
    if (tb.nota) f.nota_b = tb.nota;
    filas.push(f);

    filas.push(filaNumerica('slpm', 'Golpes por minuto', ia.slpm, ib.slpm, (x) => _fmt(x, 2)));
    filas.push(filaNumerica('peleas', 'Peleas registradas', ia.n_peleas_hist, ib.n_peleas_hist, (x) => _fmt(x, 0)));
    return filas;
  }

  if (typeof module !== 'undefined' && module.exports) module.exports = { filasCara };
  if (typeof document === 'undefined') return;

  const esc_ = (s) => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const peleaDe = (id) => (S.datos?.peleas || []).find(p => String(p.id) === id) || null;

  function cifra(f, lado, nombre) {
    const t = f[lado], nota = f['nota_' + lado];
    const sr = (nota ? `, ${nota}` : '') + (f.mayor === lado ? ', mayor' : '');
    return `<span class="cara-cifra" data-lado="${lado}"${f.mayor === lado ? ' data-mayor' : ''}>` +
      `<span class="cara-sr">${esc_(nombre)}: </span><span aria-hidden="true">${esc_(t)}</span>` +
      `<span class="cara-sr">${t === RAYA ? ' sin dato' : ''}${esc_(sr)}</span></span>`;
  }
  function pista(f, lado) {
    const v = f['v' + lado];
    if (v === null || !(f.max > 0)) return `<span class="cara-pista" data-lado="${lado}"></span>`;
    const w = Math.max(0.02, Math.min(1, v / f.max));
    return `<span class="cara-pista" data-lado="${lado}"><i data-lado="${lado}"${f.mayor === lado ? ' data-mayor' : ''}` +
      ` style="width:${(w * 100).toFixed(1)}%"></i></span>`;
  }
  function html(p) {
    const filas = filasCara(p).map(f =>
      `<div class="cara-fila" data-clave="${f.clave}"><span class="cara-rotulo">${esc_(f.rotulo)}</span>` +
      `${cifra(f, 'a', p.a)}${pista(f, 'a')}${pista(f, 'b')}${cifra(f, 'b', p.b)}</div>`).join('');
    return `<h4 class="cara-titulo">Cara a cara</h4><div class="cara-nombres" aria-hidden="true"><b data-lado="a">${esc_(p.a)}</b><b data-lado="b">${esc_(p.b)}</b></div>${filas}`;
  }

  const reduce = () => typeof reducir === 'function' && reducir();
  const teclado = () => typeof porTeclado !== 'undefined' && porTeclado;

  function animar(bloque) {
    if (teclado()) return;
    if (reduce()) {
      bloque.animate([{ opacity: 0 }, { opacity: 1 }],
        { duration: typeof MOV !== 'undefined' ? MOV.entrada : 240, easing: typeof EASE_OUT !== 'undefined' ? EASE_OUT : 'ease-out' });
      return;
    }
    bloque.querySelectorAll('.cara-fila').forEach((fila, i) => {
      fila.querySelectorAll('.cara-pista > i').forEach(el => {
        el.animate([{ transform: 'scaleX(0)' }, { transform: 'scaleX(1)' }], {
          duration: 420, delay: 60 + i * 28, fill: 'backwards',
          easing: typeof EASE_OUT !== 'undefined' ? EASE_OUT : 'cubic-bezier(0.23, 1, 0.32, 1)',
        });
      });
    });
  }

  // Idempotente: crea el bloque donde falte; si la pelea ya venía abierta en un refresco EN VIVO
  // de la misma cartelera, queda marcado como animado para no repetir la entrada.
  function asegurar() {
    document.querySelectorAll('#peleas details[data-combate]').forEach(det => {
      const cont = det.querySelector(':scope > .combate-contenido');
      const p = peleaDe(det.dataset.combate);
      if (!cont || !p) return;
      let b = cont.querySelector(':scope > .cara-a-cara');
      if (b) return;
      b = document.createElement('section');
      b.className = 'cara-a-cara';
      b.setAttribute('aria-labelledby', 'cara-t-' + det.dataset.combate);
      b.innerHTML = html(p);
      b.firstElementChild.id = 'cara-t-' + det.dataset.combate;
      const vec = cont.querySelector(':scope > .pelea-vecinas');
      cont.insertBefore(b, vec);               // vec null → al final
      if (det.open && S.otraCartelera === false) b.dataset.animada = '1';
    });
  }

  // Síncrono (microtarea): el bloque ya existe cuando desplegarCombate mide la altura destino.
  const programar = () => asegurar();
  const raiz = document.getElementById('peleas');
  if (raiz) new MutationObserver(programar).observe(raiz, { childList: true, subtree: true });
  else addEventListener('DOMContentLoaded', () => {
    const r = document.getElementById('peleas');
    if (r) new MutationObserver(programar).observe(r, { childList: true, subtree: true });
    asegurar();
  });

  // `toggle` no burbujea: se escucha en captura.
  document.addEventListener('toggle', (e) => {
    const det = e.target;
    if (!det?.matches?.('details[data-combate]')) return;
    asegurar();
    const b = det.querySelector(':scope > .combate-contenido > .cara-a-cara');
    if (!b) return;
    if (!det.open) { delete b.dataset.animada; return; }
    if (b.dataset.animada) return;
    b.dataset.animada = '1';
    animar(b);
  }, true);

  asegurar();
})();
