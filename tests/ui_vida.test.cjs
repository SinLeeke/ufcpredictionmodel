const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const path = require('node:path');

// P10: pruebas de los helpers puros de la UI viva (veredicto, vecinas, detalle,
// cara a cara, retraso de entrada). IDs de docs/TESTING-GUIDE.md en cada nombre.
const estatico = path.join(__dirname, '../webui/static');
const app = fs.readFileSync(path.join(estatico, 'app.js'), 'utf8');
const trozo = (ini, fin) => {
  const i = app.indexOf(ini), f = app.indexOf(fin);
  assert.ok(i >= 0 && f > i, `marcador ausente en app.js: ${ini} … ${fin}`);
  return app.slice(i, f);
};

const ctx = vm.createContext({ ico: n => `<svg data-icon="${n}"></svg>` });
vm.runInContext(trozo('const NBSP_FINO =', 'const cls ='), ctx);
vm.runInContext(trozo('const claseConf =', 'function mejorMetodo('), ctx);
const veredicto = p => ctx.veredictoFila(p);

// Cada módulo nuevo se carga entero en el mismo contexto de formateadores.
const cargar = archivo => {
  const m = { exports: {} };
  const c = vm.createContext(Object.assign(Object.create(null), { module: m }));
  vm.runInContext(fs.readFileSync(path.join(estatico, archivo), 'utf8'), c);
  return m.exports;
};
const cargarConFormato = archivo => {
  // detalle.js usa pct/cuota globales: mismo contexto que los formateadores reales.
  const m = { exports: {} };
  const c = vm.createContext({ module: m });
  vm.runInContext(trozo('const NBSP_FINO =', 'const cls ='), c);
  vm.runInContext(fs.readFileSync(path.join(estatico, archivo), 'utf8'), c);
  return m.exports;
};
const { vecinas } = cargar('indice.js');
const { filasCara } = cargar('cara.js');
const { retrasoEntrada } = cargar('entrada.js');
const { textoDetalle } = cargarConFormato('detalle.js');
const { textoDetalle: textoDetalleSuelto } = cargar('detalle.js');
const fino = vm.runInContext('NBSP_FINO', ctx);

const demos = ['betano_gamrot_salkilld', 'betano_medic_rodriguez', 'manual_con_avisos'].map(n =>
  [n, JSON.parse(fs.readFileSync(path.join(__dirname, `../webui/demo/${n}.json`), 'utf8')).datos.peleas]);

// ---- T-F1-01 / 02 / 03: veredicto de la fila plegada ----
test('T-F1-01 confianza fuerte, buena y justa dicen "Gana X" con su cifra', () => {
  for (const confianza of ['Fuerte', 'Buena', 'Justa']) {
    const v = veredicto({ a: 'Alpha', b: 'Beta', p_a: 0.7, p_b: 0.3, confianza });
    assert.equal(v.texto, 'Gana Alpha', confianza);
    assert.equal(v.lado, 'a');
    assert.equal(v.cifra, `70${fino}%`);
  }
  const b = veredicto({ a: 'Alpha', b: 'Beta', p_a: 0.38, p_b: 0.62, confianza: 'Fuerte' });
  assert.equal(b.lado, 'b');
  assert.equal(b.texto, 'Gana Beta');
  assert.equal(b.cifra, `62${fino}%`);
});

test('T-F1-02 moneda dice "Parejo" y NO FIABLE dice "Sin datos fiables"', () => {
  const m = veredicto({ a: 'Alpha', b: 'Beta', p_a: 0.51, p_b: 0.49, confianza: 'Moneda' });
  assert.match(m.texto, /^Parejo/);
  assert.ok(!/^Gana/.test(m.texto));
  const nf = veredicto({ a: 'Alpha', b: 'Beta', p_a: 0.55, p_b: 0.45, confianza: 'NO FIABLE' });
  assert.match(nf.texto, /^Sin datos fiables/);
  assert.ok(!/^Gana/.test(nf.texto));
});

test('T-F1-02 una pelea real de la demo con moneda dice "Parejo"', () => {
  const todas = demos.flatMap(([, ps]) => ps);
  const moneda = todas.find(p => String(p.confianza).toLowerCase() === 'moneda');
  assert.ok(moneda, 'la demo debe traer al menos una pelea con moneda');
  assert.match(veredicto(moneda).texto, /^Parejo/);
});

test('T-F1-03 sin mercado la fila dice "Sin cuotas" y no inventa valor', () => {
  const v = veredicto({ a: 'Alpha', b: 'Beta', p_a: 0.6, p_b: 0.4, confianza: 'Buena', mercado: null });
  const valor = v.factores.find(f => f.tipo === 'valor');
  assert.equal(valor.texto, 'Sin cuotas');
  assert.ok(!v.factores.some(f => /valor \+|Con valor/.test(f.texto)));
});

test('T-F1-01 con probabilidad no numérica no hay veredicto', () => {
  assert.equal(veredicto({ a: 'A', b: 'B', p_a: null, p_b: null }), null);
});

// ---- T-F5-01: vecinas ----
test('T-F5-01 vecinas: null en los extremos y ambas en medio', () => {
  const ids = ['1', '2', '3'];
  assert.deepEqual({ ...vecinas(ids, '1') }, { anterior: null, siguiente: '2' });
  assert.deepEqual({ ...vecinas(ids, '2') }, { anterior: '1', siguiente: '3' });
  assert.deepEqual({ ...vecinas(ids, '3') }, { anterior: '2', siguiente: null });
  assert.deepEqual({ ...vecinas(ids, 'zz') }, { anterior: null, siguiente: null });
  assert.deepEqual({ ...vecinas(['solo'], 'solo') }, { anterior: null, siguiente: null });
});

// ---- T-F6-01 / 02: detalle de la barra ----
test('T-F6-01 textoDetalle con mercado lista modelo, casa, combinado y cuotas con formato es-CL', () => {
  const l = textoDetalle({ a: 'Alpha', b: 'Beta', p_a: 0.6, p_b: 0.4,
    mercado: { p_modelo_a: 0.55, p_mercado_a: 0.65, p_final_a: 0.6, cuota_a: 1.5, cuota_b: 2.6 } });
  assert.equal(l.length, 4);
  assert.equal(l[0], `El modelo solo: Alpha 55,0${fino}% · Beta 45,0${fino}%`);
  assert.equal(l[1], `La casa: Alpha 65,0${fino}% · Beta 35,0${fino}%`);
  assert.equal(l[2], `Combinado: Alpha 60,0${fino}% · Beta 40,0${fino}%`);
  assert.equal(l[3], 'Cuotas: Alpha 1,50 · Beta 2,60');
});

test('T-F6-02 textoDetalle sin mercado muestra la probabilidad final y "Sin cuotas"', () => {
  const l = textoDetalle({ a: 'Alpha', b: 'Beta', p_a: 0.6, p_b: 0.4, mercado: null });
  assert.deepEqual([...l], [`Probabilidad final: Alpha 60,0${fino}% · Beta 40,0${fino}%`, 'Sin cuotas']);
  assert.equal(textoDetalleSuelto({ a: 'A', b: 'B', p_a: 0.5, p_b: 0.5 }).at(-1), 'Sin cuotas');
});

// ---- T-F7-01 / 02 / 03: cara a cara ----
const fila = (filas, clave) => filas.find(f => f.clave === clave);

test('T-F7-01 filasCara marca el lado mayor y deja null cuando son iguales', () => {
  const f = filasCara({ p_a: 0.7, info_a: { slpm: 4.5, n_peleas_hist: 10 }, info_b: { slpm: 3.1, n_peleas_hist: 10 } });
  assert.equal(fila(f, 'slpm').mayor, 'a');
  assert.equal(fila(f, 'probabilidad').mayor, 'a');
  assert.equal(fila(f, 'peleas').mayor, null);
  const g = filasCara({ p_a: 0.3, info_a: { slpm: 1 }, info_b: { slpm: 2 } });
  assert.equal(fila(g, 'slpm').mayor, 'b');
});

test('T-F7-02 dato faltante se muestra "—" con valor null, nunca 0', () => {
  const f = filasCara({ p_a: 0.5, info_a: { slpm: 3 }, info_b: {} });
  const s = fila(f, 'slpm');
  assert.equal(s.b, '—');
  assert.equal(s.vb, null);
  assert.equal(s.mayor, null);
  assert.equal(fila(f, 'record').b, '—');
  assert.equal(fila(f, 'peleas').a, '—');
});

test('T-F7-03 % de victorias: con menos de 3 peleas "—" y con 3 o más el porcentaje', () => {
  const f = filasCara({ p_a: 0.5, info_a: { wins: 1, losses: 1 }, info_b: { wins: 3, losses: 1 } });
  const v = fila(f, 'victorias');
  assert.equal(v.a, '—');
  assert.equal(v.va, null);
  assert.ok(v.nota_a);
  assert.equal(v.b, `75,0${fino}%`);
  assert.equal(v.vb, 0.75);
  assert.equal(v.mayor, null);
});

// ---- entrada ----
test('retrasoEntrada: 0 al inicio, escalón por fila y tope en la fila 12', () => {
  assert.equal(retrasoEntrada(0), 0);
  assert.equal(retrasoEntrada(1), 28);
  assert.equal(retrasoEntrada(12), 12 * 28);
  assert.equal(retrasoEntrada(20), 12 * 28);
  assert.equal(retrasoEntrada(-3), 0);
});

// ---- las 3 demos ----
for (const [nombre, peleas] of demos) {
  test(`T-F1-01 demo ${nombre}: cada pelea tiene veredicto con cifra y sin NaN/undefined`, () => {
    assert.ok(peleas.length > 0);
    for (const p of peleas) {
      const v = veredicto(p);
      assert.ok(v, `sin veredicto en ${p.a} vs ${p.b}`);
      assert.match(v.cifra, /^\d+\s%$/);
      assert.ok(!/NaN|undefined/.test(JSON.stringify(v)), `${p.a} vs ${p.b}`);
    }
  });
  test(`T-F6-01 T-F7-02 demo ${nombre}: textoDetalle y filasCara sin NaN/undefined`, () => {
    for (const p of peleas) {
      const t = JSON.stringify(textoDetalle(p)), f = JSON.stringify(filasCara(p));
      assert.ok(!/NaN|undefined/.test(t), `detalle ${p.a} vs ${p.b}: ${t}`);
      assert.ok(!/NaN|undefined/.test(f), `cara ${p.a} vs ${p.b}: ${f}`);
    }
  });
}
