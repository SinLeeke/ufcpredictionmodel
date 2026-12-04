// indice.js — P04: índice sticky con scroll-spy y botones Anterior/Siguiente (F4, F5).
(() => {
  'use strict';

  // Puro: las vecinas de un id en la lista ordenada (null en los extremos).
  const vecinas = (ids, id) => {
    const i = ids.indexOf(id);
    if (i < 0) return { anterior: null, siguiente: null };
    return { anterior: i > 0 ? ids[i - 1] : null, siguiente: i < ids.length - 1 ? ids[i + 1] : null };
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = { vecinas };
  if (typeof document === 'undefined') return;
  window.indiceVecinas = vecinas;

  const raiz = () => document.getElementById('peleas');
  const nav = () => raiz()?.querySelector('.pelea-indice');
  const idDe = a => a.hash.slice(1).replace(/^pelea-/, '');
  const lista = () => [...(nav()?.querySelectorAll('a') || [])].map(idDe);
  const seccion = id => document.getElementById('pelea-' + id);
  const apellidos = id => {
    const chip = [...(nav()?.querySelectorAll('a') || [])].find(a => idDe(a) === id);
    return chip ? chip.textContent.replace(/^\d+/, '').replace(/\s+/g, ' ').trim() : '';
  };
  const cm = () => !reducir() && !porTeclado;   // movimiento permitido (ratón y sin reducir)

  let activo = null, observador = null;

  function pintarActivo() {
    const chips = nav()?.querySelectorAll('a') || [];
    chips.forEach(a => {
      if (activo && idDe(a) === activo) a.setAttribute('aria-current', 'true');
      else a.removeAttribute('aria-current');
    });
  }
  // Lleva el chip activo a la vista dentro del índice, sin mover la página.
  function chipALaVista() {
    const n = nav(), a = n?.querySelector('a[aria-current="true"]');
    if (!a || n.scrollWidth <= n.clientWidth) return;
    const izq = a.offsetLeft - (n.clientWidth - a.offsetWidth) / 2;
    n.scrollTo({ left: Math.max(0, izq), behavior: cm() ? 'smooth' : 'auto' });
  }
  function fijarActivo(id) {
    if (id === activo) return;
    activo = id; pintarActivo(); chipALaVista();
  }

  // La actual es la última sección cuyo borde superior ya pasó la línea (en dos
  // columnas, a igual altura, la primera del DOM).
  function elegir(linea) {
    let mejor = null, top = -Infinity;
    lista().forEach(id => {
      const t = seccion(id)?.getBoundingClientRect().top;
      if (t != null && t <= linea && t > top) { mejor = id; top = t; }
    });
    fijarActivo(mejor);
  }

  // Una banda de 1 px justo bajo cabecera + índice: la sección que la cruza es la actual.
  function observar() {
    observador?.disconnect(); observador = null;
    const n = nav();
    if (!n || !('IntersectionObserver' in window)) return;
    if (!n.offsetHeight) return;           // pestaña oculta: lo rehace el ResizeObserver
    const cab = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--alto-cab')) || 84;
    document.documentElement.style.setProperty('--alto-ind', n.offsetHeight + 'px');
    const linea = Math.round(cab + n.offsetHeight + 40);
    const abajo = Math.max(0, innerHeight - linea - 1);
    observador = new IntersectionObserver(() => elegir(linea), { rootMargin: `-${linea}px 0px -${abajo}px 0px` });
    lista().forEach(id => { const s = seccion(id); if (s) observador.observe(s); });
  }

  function ir(desde, hasta) {
    const a = seccion(desde)?.querySelector('[data-combate]');
    const b = seccion(hasta)?.querySelector('[data-combate]');
    if (!b) return;
    if (a) alternarCombate(a, false);
    alternarCombate(b, true);
    const resumen = b.querySelector(':scope > summary');
    seccion(hasta).scrollIntoView({ behavior: cm() ? 'smooth' : 'auto', block: 'start' });
    resumen?.focus({ preventScroll: true });
  }

  function boton(clase, rotulo, id, desde) {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'pelea-vecina ' + clase;
    b.innerHTML = `<span class="pv-rot"></span><span class="pv-nom"></span>`;
    b.firstChild.textContent = rotulo;
    b.lastChild.textContent = apellidos(id);
    b.addEventListener('click', () => ir(desde, id));
    return b;
  }

  // Idempotente: crea los botones donde falten y los rehace si las vecinas cambiaron.
  function asegurarBotones() {
    const ids = lista();
    raiz()?.querySelectorAll('.combate').forEach(sec => {
      const id = sec.id.replace(/^pelea-/, '');
      const cont = sec.querySelector('.combate-contenido');
      if (!cont) return;
      const { anterior, siguiente } = vecinas(ids, id);
      const clave = `${anterior || ''}|${siguiente || ''}`;
      let barra = cont.querySelector(':scope > .pelea-vecinas');
      if (barra?.dataset.clave === clave) return;
      barra?.remove();
      if (!anterior && !siguiente) return;
      barra = document.createElement('nav');
      barra.className = 'pelea-vecinas';
      barra.setAttribute('aria-label', 'Pelea anterior y siguiente');
      barra.dataset.clave = clave;
      if (anterior) barra.append(boton('pv-ant', 'Anterior', anterior, id));
      if (siguiente) barra.append(boton('pv-sig', 'Siguiente', siguiente, id));
      cont.append(barra);
    });
  }

  // Al mostrarse la pestaña (o cambiar el alto de cabecera/índice) se recalcula la banda.
  const tamano = new ResizeObserver(() => observar());
  let pendiente = 0;
  function repintado() {
    if (pendiente) return;
    pendiente = requestAnimationFrame(() => {
      pendiente = 0;
      const n = nav();
      if (n && n.dataset.spy !== '1') { n.dataset.spy = '1'; tamano.observe(n); observar(); }
      asegurarBotones(); pintarActivo();
    });
  }

  function iniciar() {
    const r = raiz();
    if (!r) return;
    new MutationObserver(() => { asegurarBotones(); repintado(); }).observe(r, { childList: true, subtree: true });
    let t = 0;
    addEventListener('resize', () => { clearTimeout(t); t = setTimeout(observar, 150); });
    repintado();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', iniciar);
  else iniciar();
})();
