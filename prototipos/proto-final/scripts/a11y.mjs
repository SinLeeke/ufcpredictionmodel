// Accesibilidad: axe-core sobre las rutas principales en tema oscuro y claro, a 1440 y 375 px.
// Falla si hay violaciones serias o críticas (WCAG 2.1 A/AA). Requiere `npx vite build` antes.
// Además comprueba el panel: abre con su botón, atrapa el foco (dialog modal) y cierra con Esc.
import { spawn } from 'node:child_process'
import { createRequire } from 'node:module'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { cargarPlaywright, detener, esperarServidor, lanzarNavegador } from './navegador.mjs'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const PORT = 5196
const BASE_URL = `http://127.0.0.1:${PORT}`
const AXE = createRequire(import.meta.url).resolve('axe-core/axe.min.js')
const RUTAS = ['#/', '#/carteleras', '#/peleadores', '#/proxima/0/0', '#/parlay/0']
const TEMAS = ['oscuro', 'claro']
const ANCHOS = [{ width: 1440, height: 900 }, { width: 375, height: 812 }]

async function main() {
  const { chromium } = await cargarPlaywright()
  const preview = spawn(`npx vite preview --port ${PORT} --strictPort --host 127.0.0.1 --bypass-lock`, { cwd: ROOT, shell: true, stdio: ['ignore', 'pipe', 'pipe'] })
  let browser
  let graves = 0
  try {
    await esperarServidor(BASE_URL)
    browser = await lanzarNavegador(chromium)
    for (const tema of TEMAS) {
      for (const viewport of ANCHOS) {
        // movimiento reducido: sin revelados a medio camino que confundan la medición de contraste
        const context = await browser.newContext({ viewport, reducedMotion: 'reduce' })
        await context.addInitScript((t) => localStorage.setItem('arena:a11y', JSON.stringify({ tema: t })), tema)
        const page = await context.newPage()
        for (const ruta of RUTAS) {
          await page.goto(`${BASE_URL}/${ruta}`, { waitUntil: 'networkidle' })
          await page.waitForSelector('main#contenido > *', { timeout: 8000 })
          await page.waitForTimeout(400)
          const aplicado = await page.evaluate(() => document.documentElement.dataset.tema)
          if (aplicado !== tema) throw new Error(`${ruta}: se pidió tema ${tema} y <html> dice ${aplicado}`)
          await page.addScriptTag({ path: AXE })
          const r = await page.evaluate(() => window.axe.run(document, { runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'] } }))
          const malas = r.violations.filter((v) => v.impact === 'serious' || v.impact === 'critical')
          graves += malas.length
          const etiqueta = `${tema} ${viewport.width}px ${ruta}`
          if (!malas.length) { console.log(`OK   ${etiqueta} (${r.passes.length} reglas pasan, ${r.violations.length} avisos menores)`); continue }
          console.log(`FAIL ${etiqueta}`)
          for (const v of malas) {
            console.log(`  [${v.impact}] ${v.id}: ${v.help} (${v.nodes.length})`)
            for (const n of v.nodes.slice(0, 4)) console.log(`     ${n.target.join(' ')} — ${n.failureSummary?.split('\n')[1]?.trim() ?? ''}`)
          }
        }
        await context.close()
      }
    }

    // Panel: botón en la cabecera, diálogo modal con nombre, foco adentro y Esc para cerrar.
    const page = await (await browser.newContext({ viewport: { width: 1440, height: 900 } })).newPage()
    await page.goto(`${BASE_URL}/#/carteleras`, { waitUntil: 'networkidle' })
    await page.getByRole('button', { name: 'Accesibilidad' }).first().click()
    const dialogo = page.getByRole('dialog', { name: 'Accesibilidad' })
    await dialogo.waitFor({ state: 'visible' })
    for (let i = 0; i < 14; i++) await page.keyboard.press('Tab')
    if (!(await page.evaluate(() => !!document.activeElement?.closest('dialog')))) throw new Error('El foco salió del panel de accesibilidad con Tab')
    await dialogo.getByRole('radio', { name: 'Claro' }).check()
    if ((await page.evaluate(() => document.documentElement.dataset.tema)) !== 'claro') throw new Error('Elegir "Claro" no cambió el tema')
    await page.keyboard.press('Escape')
    if (await dialogo.isVisible()) throw new Error('Esc no cerró el panel')
    await page.reload({ waitUntil: 'domcontentloaded' })
    if ((await page.evaluate(() => document.documentElement.dataset.tema)) !== 'claro') throw new Error('El tema claro no persistió al recargar')
    console.log('OK   panel: abre, atrapa el foco, cambia el tema, cierra con Esc y persiste')

    if (graves) throw new Error(`${graves} violación(es) serias o críticas`)
    console.log(`PASS a11y (${RUTAS.length} rutas × ${TEMAS.length} temas × ${ANCHOS.length} anchos)`)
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
