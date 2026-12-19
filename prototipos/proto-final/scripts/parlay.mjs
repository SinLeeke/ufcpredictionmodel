// Prueba del parlay: elige 3 piernas en #/parlay/0 con monto 10000 y compara la cuota combinada y el retorno
// mostrados con el producto calculado desde el inicio.json que recibió la página (±0,01).
import { spawn } from 'node:child_process'
import { readFileSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { cargarPlaywright, detener, esperarServidor, lanzarNavegador } from './navegador.mjs'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const PORT = 5197
const BASE_URL = `http://127.0.0.1:${PORT}`
const MONTO = 10000

const decimal = (am) => (am > 0 ? 1 + am / 100 : 1 + 100 / -am)
const conCuota = (p) => p.estimacion?.cuotas_americanas && p.estimacion.probabilidades.mezcla && p.estimacion.probabilidades.mercado_sin_margen
const numero = (txt) => Number(txt.replace(/[^\d,−-]/g, '').replace(/\./g, '').replace(',', '.').replace('−', '-'))

// Si la cartelera 0 real tiene menos de 3 peleas con cuota, se sirve una copia con cuotas de prueba fijas
// para las peleas que ya tienen estimación. La comprobación usa siempre el JSON que recibe la página.
function inicioDePrueba() {
  const inicio = JSON.parse(readFileSync(path.join(ROOT, 'public', 'datos', 'inicio.json'), 'utf8'))
  const ev = inicio.proximos[0]
  const reales = ev.peleas.filter(conCuota).length
  let sinteticas = 0
  const fijas = [[-150, 130], [175, -210], [-120, 100], [240, -300]]
  for (const p of ev.peleas) {
    if (ev.peleas.filter(conCuota).length >= 3) break
    if (!p.estimacion || conCuota(p)) continue
    const [a, b] = fijas[sinteticas++ % fijas.length]
    const ia = 1 / decimal(a), ib = 1 / decimal(b)
    const m = { a: ia / (ia + ib), b: ib / (ia + ib) }
    const mod = p.estimacion.probabilidades.modelo
    p.estimacion.cuotas_americanas = { a, b }
    p.estimacion.probabilidades.mercado_sin_margen = m
    p.estimacion.probabilidades.mezcla = { a: (mod.a + m.a) / 2, b: (mod.b + m.b) / 2 }
  }
  return { inicio, reales, sinteticas }
}

async function esperarCifra(page, sel, esperado, tolerancia, ms = 4000) {
  const fin = Date.now() + ms
  let ultimo = ''
  while (Date.now() < fin) {
    ultimo = (await page.textContent(sel)) ?? ''
    if (Math.abs(numero(ultimo) - esperado) <= tolerancia) return numero(ultimo)
    await new Promise((r) => setTimeout(r, 60))
  }
  throw new Error(`${sel} muestra "${ultimo}", se esperaba ${esperado} (±${tolerancia})`)
}

async function main() {
  const { chromium } = await cargarPlaywright()
  const preview = spawn(`npx vite preview --port ${PORT} --strictPort --host 127.0.0.1 --bypass-lock`, { cwd: ROOT, shell: true, stdio: ['ignore', 'pipe', 'pipe'] })
  const errores = []
  let browser
  try {
    const { inicio, reales, sinteticas } = inicioDePrueba()
    await esperarServidor(BASE_URL)
    browser = await lanzarNavegador(chromium)
    const context = await browser.newContext({ viewport: { width: 1280, height: 800 } })
    await context.route('**/datos/inicio.json', (r) => r.fulfill({ contentType: 'application/json', body: JSON.stringify(inicio) }))
    const page = await context.newPage()
    page.on('pageerror', (e) => errores.push(`pageerror: ${e.message}`))
    page.on('console', (m) => { if (m.type() === 'error') errores.push(`console.error: ${m.text()}`) })

    await page.goto(`${BASE_URL}/#/parlay/0`, { waitUntil: 'domcontentloaded' })
    await page.waitForSelector('.parlay-peleas > li', { timeout: 8000 })
    const filas = page.locator('.parlay-peleas > li')
    if ((await filas.count()) < 3) throw new Error(`Solo hay ${await filas.count()} peleas con cuota en #/parlay/0`)

    const ev = inicio.proximos[0]
    const lados = ['a', 'b', 'a']
    let cuota = 1
    for (let i = 0; i < 3; i++) {
      const boton = filas.nth(i).locator('.parlay-opcion').nth(lados[i] === 'a' ? 0 : 1)
      await boton.click()
      const j = Number(await boton.getAttribute('data-pierna'))
      cuota *= decimal(ev.peleas[j].estimacion.cuotas_americanas[lados[i]])
    }
    await page.fill('.parlay-monto input', String(MONTO))
    const retorno = Math.round(MONTO * cuota) // CLP no tiene decimales

    const cuotaVista = await esperarCifra(page, '[data-parlay="cuota"]', cuota, 0.01)
    const retornoVisto = await esperarCifra(page, '[data-parlay="retorno"]', retorno, 0.01)
    console.log(`OK cuota combinada ${cuotaVista} (calculada ${cuota.toFixed(4)})`)
    console.log(`OK retorno ${retornoVisto} CLP (calculado ${retorno})`)
    const vivo = await page.textContent('.parlay-resumen [aria-live]')
    if (!vivo?.includes('Retorno')) throw new Error(`aria-live sin el retorno: "${vivo}"`)

    // Persistencia por cartelera y botones táctiles de al menos 44 px en móvil.
    await page.setViewportSize({ width: 375, height: 812 })
    await page.reload({ waitUntil: 'domcontentloaded' })
    await page.waitForSelector('.parlay-peleas > li')
    const marcadas = await page.locator('.parlay-opcion[aria-pressed="true"]').count()
    if (marcadas !== 3) throw new Error(`Tras recargar quedan ${marcadas} piernas elegidas, se esperaban 3`)
    const bajos = await page.$$eval('.parlay-opcion, .parlay-resumen .boton', (els) => els.filter((e) => e.getBoundingClientRect().height < 44).length)
    if (bajos) throw new Error(`${bajos} botones del parlay miden menos de 44 px en móvil`)
    console.log(`OK persistencia (3 piernas) y botones ≥ 44 px a 375 px`)

    if (errores.length) throw new Error(`Errores en página:\n${errores.join('\n')}`)
    console.log(`PASS parlay (${reales} pierna(s) con cuota real en la cartelera 0${sinteticas ? `, ${sinteticas} con cuota de prueba` : ''})`)
  } catch (err) {
    console.error('FAIL:', err instanceof Error ? err.message : err)
    process.exitCode = 1
  } finally {
    if (browser) await browser.close().catch(() => {})
    detener(preview)
    process.exit(process.exitCode ?? 0)
  }
}

main()
