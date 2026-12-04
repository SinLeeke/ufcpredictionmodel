// entrada.js — las barras y cifras de la fila plegada entran una vez por cartelera (P08, F8).
// Cuando una fila llega a la pantalla por primera vez, su barra se llena desde su esquina
// (A desde la izquierda, B desde la derecha) y la cifra corre hasta su valor, con un
// escalón corto entre filas. Solo transform: nada mueve el layout. Las filas que ya se
// vieron (EN VIVO repinta la misma cartelera) no se repiten. Si este archivo no corre,
// nada queda oculto: la clase .entrada-pendiente solo la pone este archivo.
(() => {
  'use strict';

  // Retraso de la fila i de un lote: 28 ms por fila, con tope en la 12.ª.
  function retrasoEntrada(i) {
    const paso = (typeof MOV !== 'undefined' && MOV.escalon) || 28;
    const tope = (typeof MOV !== 'undefined' && MOV.escalonMax) || 12;
    return Math.min(Math.max(0, i | 0), tope) * paso;
  }

  if (typeof module !== 'undefined' && module.exports) module.exports = { retrasoEntrada };
  if (typeof document === 'undefined' || typeof IntersectionObserver === 'undefined') return;

  const PENDIENTE = 'entrada-pendiente';
  const DURACION = 420;
  const UMBRAL = 0.3;
  const vistas = new Set();            // ids de filas ya entradas, de la cartelera actual
  const procesadas = new WeakSet();    // elementos fila ya considerados
  const observadas = new Set();        // filas pendientes bajo el observer
  let clave = null;

  const ease = () => (typeof EASE_OUT !== 'undefined' ? EASE_OUT : 'cubic-bezier(0.23, 1, 0.32, 1)');
  const quieto = () => (typeof reducir === 'function' ? reducir() : matchMedia('(prefers-reduced-motion: reduce)').matches);
  const barras = (fila) => [...fila.querySelectorAll(':scope > summary .combate-reparto .duelo-barra i')];
  const claveActual = () => (typeof S !== 'undefined' && S ? S.claveCartelera : null) || null;

  function enVista(el) {
    const r = el.getBoundingClientRect();
    if (!r.width || !r.height) return false;   // panel oculto: sin caja
    const visible = Math.min(r.bottom, innerHeight) - Math.max(r.top, 0);
    return visible / r.height >= UMBRAL;
  }

  function detener(fila) {
    fila.classList.remove(PENDIENTE);
    barras(fila).forEach(i => i.getAnimations().forEach(a => a.cancel()));
    if (observadas.delete(fila)) io.unobserve(fila);
    if (fila.dataset.combate) vistas.add(fila.dataset.combate);
  }

  // Anima una fila: la clase pendiente se quita en el mismo turno en que arranca la
  // animación (fill backwards sostiene el estado inicial durante el retraso).
  function entrar(fila, i) {
    const id = fila.dataset.combate;
    if (id) vistas.add(id);
    if (observadas.delete(fila)) io.unobserve(fila);
    const delay = retrasoEntrada(i);
    const bs = barras(fila);
    fila.classList.remove(PENDIENTE);
    if (fila.open) return;
    const opciones = { delay, fill: 'backwards', easing: ease() };
    if (quieto()) {
      bs.forEach(b => b.animate([{ opacity: 0 }, { opacity: 1 }],
        { ...opciones, duration: (typeof MOV !== 'undefined' && MOV.salida) || 160, easing: 'linear' }));
      return;
    }
    bs.forEach((b, k) => {
      b.animate([{ transform: 'scaleX(0)' }, { transform: 'scaleX(1)' }], { ...opciones, duration: DURACION });
    });
    if (typeof contar === 'function') {
      fila.querySelectorAll(':scope > summary [data-num]').forEach(c => contar(c, delay, (typeof MOV !== 'undefined' && MOV.conteo) || 560));
    }
  }

  const io = new IntersectionObserver((entradas) => {
    const listas = entradas.filter(e => e.isIntersecting && e.target.isConnected && !e.target.open)
      .sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top);
    listas.forEach((e, i) => entrar(e.target, i));
    entradas.filter(e => e.isIntersecting && e.target.open).forEach(e => detener(e.target));
  }, { threshold: UMBRAL });

  function revisar() {
    const c = claveActual();
    if (c !== clave) {                  // otra cartelera: el registro empieza de cero
      clave = c; vistas.clear();
      observadas.forEach(f => io.unobserve(f)); observadas.clear();
    }
    observadas.forEach(f => { if (!f.isConnected) { observadas.delete(f); io.unobserve(f); } });
    const nuevas = [...document.querySelectorAll('#peleas [data-combate]')].filter(f => !procesadas.has(f));
    if (!nuevas.length) return;
    let lote = 0;
    nuevas.forEach(fila => {
      procesadas.add(fila);
      const id = fila.dataset.combate;
      if (!barras(fila).length) return;
      if (fila.open) { if (id) vistas.add(id); return; }   // la apertura trae su propia animación
      if (id && vistas.has(id)) return;                    // ya se vio: no se repite
      if (enVista(fila)) entrar(fila, lote++);
      else { fila.classList.add(PENDIENTE); observadas.add(fila); io.observe(fila); }
    });
  }

  // El repintado reemplaza las filas: se revisa en el mismo microtask, antes del primer cuadro.
  new MutationObserver(revisar).observe(document.body, { childList: true, subtree: true });
  // Si el usuario abre una fila a medio entrar, se corta y queda el estado final.
  document.addEventListener('toggle', (e) => {
    const f = e.target;
    if (f instanceof HTMLDetailsElement && f.hasAttribute('data-combate') && f.open) detener(f);
  }, true);
  document.addEventListener('click', (e) => {
    const s = e.target.closest?.('#peleas [data-combate] > summary');
    if (s) detener(s.parentElement);
  }, true);
  revisar();
})();
