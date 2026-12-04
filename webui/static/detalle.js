// detalle.js — detalle de la barra de probabilidad (P05, F6).
// Un solo nodo reutilizado para todas las barras. En la pelea abierta la barra es
// enfocable (tabindex=0 + aria-describedby) y abre con foco, mouse o toque. En la
// fila plegada abre solo con mouse y sin tabindex: dentro del <summary> no debe
// haber nada enfocable; con teclado el mismo dato está en la barra abierta.
(() => {
  'use strict';

  const num = (x) => typeof x === 'number' && Number.isFinite(x);
  // pct() y cuota() son las de app.js; el respaldo existe para probar este archivo suelto.
  const _pct = (x) => (typeof pct === 'function' ? pct(x)
    : (x * 100).toLocaleString('es-CL', { minimumFractionDigits: 1, maximumFractionDigits: 1 }) + ' %');
  const _cuota = (x) => (typeof cuota === 'function' ? cuota(x)
    : (x ? Number(x).toLocaleString('es-CL', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) : 'sin cuota'));

  // Líneas "Etiqueta: valor". Sin mercado: solo la probabilidad final y "Sin cuotas".
  function textoDetalle(p) {
    const par = (a) => `${p.a} ${_pct(a)} · ${p.b} ${_pct(1 - a)}`;
    const m = p.mercado;
    if (!m) return [`Probabilidad final: ${par(p.p_a)}`, 'Sin cuotas'];
    const lineas = [];
    if (num(m.p_modelo_a)) lineas.push(`El modelo solo: ${par(m.p_modelo_a)}`);
    if (num(m.p_mercado_a)) lineas.push(`La casa: ${par(m.p_mercado_a)}`);
    lineas.push(`Combinado: ${par(num(m.p_final_a) ? m.p_final_a : p.p_a)}`);
    lineas.push(m.cuota_a && m.cuota_b
      ? `Cuotas: ${p.a} ${_cuota(m.cuota_a)} · ${p.b} ${_cuota(m.cuota_b)}` : 'Sin cuotas');
    return lineas;
  }

  // Tabla compacta (cabecera con los dos apellidos, filas rótulo | A | B). Puro.
  // Sin mercado: solo la probabilidad final y el aviso "Sin cuotas".
  function tablaDetalle(p) {
    const ult = (n) => String(n ?? '').trim().split(/\s+/).pop() || '';
    const ap = ult(p.a).toLowerCase() === ult(p.b).toLowerCase() ? [p.a, p.b] : [ult(p.a), ult(p.b)];
    const m = p.mercado;
    const fila = (rotulo, a) => ({ rotulo, a: _pct(a), b: _pct(1 - a) });
    const filas = [];
    if (!m) return { nombres: ap, filas: [fila('Probabilidad final', p.p_a)], aviso: 'Sin cuotas' };
    if (num(m.p_modelo_a)) filas.push(fila('El modelo solo', m.p_modelo_a));
    if (num(m.p_mercado_a)) filas.push(fila('La casa', m.p_mercado_a));
    filas.push(fila('Combinado', num(m.p_final_a) ? m.p_final_a : p.p_a));
    const hayCuota = m.cuota_a && m.cuota_b;
    if (hayCuota) filas.push({ rotulo: 'Cuota', a: _cuota(m.cuota_a), b: _cuota(m.cuota_b) });
    return { nombres: ap, filas, aviso: hayCuota ? null : 'Sin cuotas' };
  }

  if (typeof module !== 'undefined' && module.exports) module.exports = { textoDetalle, tablaDetalle };
  if (typeof document === 'undefined') return;

  const ID = 'detalle-barra';
  const ESPERA = 120;   // mismo respiro que el consenso: cruzar la página no abre nada
  const HUECO = 6;
  const mouseFino = () => matchMedia('(hover: hover) and (pointer: fine)').matches;
  const esc_ = (s) => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const enSumario = (b) => !!b.closest('summary');

  const nodo = document.createElement('div');
  nodo.id = ID;
  nodo.className = 'detalle-barra';
  nodo.setAttribute('role', 'tooltip');
  nodo.setAttribute('popover', 'manual');
  nodo.hidden = true;
  document.body.appendChild(nodo);

  let barra = null, visible = false, anim = null;
  const razones = new Set();       // 'mouse' | 'foco' | 'toque'
  let espera, salida, tocoAhora = false;

  function pelea(b) {
    const id = b.closest('[data-combate]')?.dataset.combate;
    return id == null ? null : (S.datos?.peleas || []).find(p => String(p.id) === id) || null;
  }
  function pintar(p) {
    const t = tablaDetalle(p);
    nodo.innerHTML = `<table><thead><tr><th scope="col"><span class="detalle-sr">Dato</span></th>` +
      `<th scope="col" data-lado="a">${esc_(t.nombres[0])}</th><th scope="col" data-lado="b">${esc_(t.nombres[1])}</th></tr></thead><tbody>` +
      t.filas.map(f => `<tr><th scope="row" class="detalle-et">${esc_(f.rotulo)}</th><td data-lado="a">${esc_(f.a)}</td><td data-lado="b">${esc_(f.b)}</td></tr>`).join('') +
      `</tbody></table>` + (t.aviso ? `<p class="detalle-aviso">${esc_(t.aviso)}</p>` : '');
  }
  function situar(b) {
    const r = b.getBoundingClientRect(), vw = innerWidth, vh = innerHeight;
    const ancho = Math.min(340, vw - 24);
    nodo.style.width = ancho + 'px';
    const alto = nodo.offsetHeight;
    const abajo = r.bottom + HUECO + alto <= vh - 8 || r.top - HUECO - alto < 8;
    const x = Math.max(12, Math.min(vw - 12 - ancho, r.left + r.width / 2 - ancho / 2));
    nodo.style.left = x + 'px';
    nodo.style.top = (abajo ? r.bottom + HUECO : r.top - HUECO - alto) + 'px';
    nodo.dataset.direccion = abajo ? 'abajo' : 'arriba';
    nodo.style.transformOrigin = `${Math.round(r.left + r.width / 2 - x)}px ${abajo ? '0' : '100%'}`;
  }
  function abrir(b) {
    const p = pelea(b);
    if (!p) return;
    clearTimeout(salida);
    barra = b;
    pintar(p);
    const estaba = visible;
    if (anim) { anim.cancel(); anim = null; }     // una salida a medias se retoma sin reanimar
    visible = true;
    nodo.hidden = false;
    if (typeof nodo.showPopover === 'function' && !nodo.matches(':popover-open')) nodo.showPopover();
    situar(b);
    if (estaba || (typeof porTeclado !== 'undefined' && porTeclado)) return;
    const red = typeof reducir === 'function' && reducir();
    const desde = nodo.dataset.direccion === 'arriba' ? 'translateY(4px) scale(.97)' : 'translateY(-4px) scale(.97)';
    anim = nodo.animate(red ? [{ opacity: 0 }, { opacity: 1 }]
      : [{ opacity: 0, transform: desde }, { opacity: 1, transform: 'none' }],
      { duration: (typeof MOV !== 'undefined' ? MOV.entrada : 240), easing: typeof EASE_OUT !== 'undefined' ? EASE_OUT : 'ease-out' });
    anim.onfinish = () => { anim = null; };
  }
  function cerrar(sinAnimar) {
    clearTimeout(espera); clearTimeout(salida);
    if (!visible) return;
    visible = false;
    const fin = () => { if (visible) return; anim = null; if (nodo.matches(':popover-open')) nodo.hidePopover?.(); nodo.hidden = true; };
    if (anim) anim.cancel();
    if (sinAnimar || (typeof porTeclado !== 'undefined' && porTeclado)) { fin(); return; }
    anim = nodo.animate([{ opacity: 1 }, { opacity: 0 }],
      { duration: (typeof MOV !== 'undefined' ? MOV.salida : 160), easing: 'ease-out', fill: 'forwards' });
    anim.onfinish = fin;
  }
  function soltar(razon) {
    razones.delete(razon);
    if (!razones.size) cerrar();
  }

  // Mouse: vale en la fila plegada y en la abierta.
  document.addEventListener('pointerover', (e) => {
    if (e.pointerType !== 'mouse' || !mouseFino()) return;
    const b = e.target.closest?.('.duelo-barra');
    if (!b || b === barra && razones.has('mouse')) return;
    clearTimeout(salida);
    razones.add('mouse');
    clearTimeout(espera);
    if (visible) { abrir(b); return; }          // de barra en barra: se mueve, no se reanima
    espera = setTimeout(() => abrir(b), ESPERA);
  });
  document.addEventListener('pointerout', (e) => {
    if (e.pointerType !== 'mouse' || !razones.has('mouse')) return;
    const b = e.target.closest?.('.duelo-barra');
    if (!b || b.contains(e.relatedTarget)) return;
    clearTimeout(espera);
    if (e.relatedTarget?.closest?.('.duelo-barra')) return;   // pasa a otra barra: lo resuelve pointerover
    // El respiro es el puente: cruzar de una barra a otra no cierra ni reabre.
    salida = setTimeout(() => soltar('mouse'), ESPERA);
  });

  // Foco: solo las barras de la pelea abierta tienen tabindex.
  document.addEventListener('focusin', (e) => {
    const b = e.target.closest?.('.duelo-barra[tabindex]');
    if (!b) return;
    razones.add('foco');
    abrir(b);
  });
  document.addEventListener('focusout', (e) => {
    if (e.target.closest?.('.duelo-barra[tabindex]')) soltar('foco');
  });

  // Toque: abre con un toque en la barra de la pelea abierta; otro toque (o fuera) cierra.
  document.addEventListener('pointerdown', (e) => {
    tocoAhora = e.pointerType === 'touch' || e.pointerType === 'pen' && !mouseFino();
    if (!tocoAhora) return;
    const b = e.target.closest?.('.duelo-barra[tabindex]');
    if (!b) { if (razones.delete('toque')) cerrar(); return; }
    if (razones.has('toque') && barra === b) { razones.delete('toque'); soltar('foco'); cerrar(); }
    else { razones.add('toque'); abrir(b); }
  });

  document.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape' || !visible) return;
    razones.clear();
    cerrar();                                   // el foco se queda en la barra
  });

  addEventListener('resize', () => { if (visible && barra?.isConnected) situar(barra); });
  addEventListener('scroll', () => {
    if (!visible) return;
    requestAnimationFrame(() => {
      if (visible && barra?.isConnected) situar(barra); else { razones.clear(); cerrar(true); }
    });
  }, { passive: true, capture: true });

  // La cartelera se repinta con innerHTML: las barras de peleas abiertas se marcan al aparecer.
  let pendiente = false;
  function marcar() {
    pendiente = false;
    document.querySelectorAll('.duelo-barra').forEach(b => {
      if (enSumario(b)) {
        b.removeAttribute('tabindex'); b.removeAttribute('aria-describedby');
      } else if (!b.hasAttribute('tabindex')) {
        b.setAttribute('tabindex', '0');
        b.setAttribute('aria-describedby', ID);
      }
    });
    if (visible && !barra?.isConnected) { razones.clear(); cerrar(true); }
  }
  new MutationObserver(() => { if (!pendiente) { pendiente = true; requestAnimationFrame(marcar); } })
    .observe(document.body, { childList: true, subtree: true });
  marcar();
})();
