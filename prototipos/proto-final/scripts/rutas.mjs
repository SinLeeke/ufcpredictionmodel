import { execFileSync, execSync, spawn } from 'node:child_process'
import { existsSync, readdirSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const ROOT = path.resolve(__dirname, '..')
const PORT = 5199
const BASE_URL = `http://127.0.0.1:${PORT}`

async function cargarPlaywright() {
  try {
    return await import('playwright')
  } catch {
    // Fallback al paquete global instalado (p. ej. vía @playwright/cli o npm -g)
  }
  const raices = []
  try {
    const g = execSync('npm root -g', {
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'ignore'],
    }).trim()
    if (g) raices.push(g)
  } catch {}
  if (process.env.APPDATA) raices.push(path.join(process.env.APPDATA, 'npm', 'node_modules'))
  for (const raiz of raices) {
    for (const rel of [
      path.join('playwright', 'index.mjs'),
      path.join('@playwright', 'cli', 'node_modules', 'playwright', 'index.mjs'),
    ]) {
      const candidato = path.join(raiz, rel)
      if (existsSync(candidato)) return await import(pathToFileURL(candidato).href)
    }
  }
  throw new Error('No se encontró el módulo playwright ni local ni globalmente')
}

async function lanzarNavegador(chromium) {
  try {
    return await chromium.launch({ headless: true })
  } catch {
    // Si la revisión esperada por el paquete global no está descargada, probamos otros navegadores Chromium locales.
  }
  const cacheDirs = [
    process.env.PLAYWRIGHT_BROWSERS_PATH,
    process.env.LOCALAPPDATA && path.join(process.env.LOCALAPPDATA, 'ms-playwright'),
  ].filter(Boolean)
  for (const dir of cacheDirs) {
    if (!existsSync(dir)) continue
    const entradas = readdirSync(dir).filter((d) => d.startsWith('chromium')).sort().reverse()
    for (const e of entradas) {
      for (const rel of [
        path.join(e, 'chrome-win', 'chrome.exe'),
        path.join(e, 'chrome-win64', 'chrome.exe'),
        path.join(e, 'chrome-headless-shell-win64', 'chrome-headless-shell.exe'),
      ]) {
        const exe = path.join(dir, rel)
        if (existsSync(exe)) {
          try { return await chromium.launch({ headless: true, executablePath: exe }) } catch {}
        }
      }
    }
  }
  for (const channel of ['chrome', 'msedge']) {
    try { return await chromium.launch({ headless: true, channel }) } catch {}
  }
  throw new Error('No se pudo lanzar Chromium/Chrome/Edge con Playwright')
}

async function esperarServidor(url, timeoutMs = 15000) {
  const fin = Date.now() + timeoutMs
  while (Date.now() < fin) {
    try {
      const r = await fetch(url)
      if (r.ok) return
    } catch {}
    await new Promise((r) => setTimeout(r, 150))
  }
  throw new Error(`El servidor preview no respondió en ${url} tras ${timeoutMs} ms`)
}

function leerTextoH1(page) {
  return page.evaluate(() => {
    const h1 = document.querySelector('main h1')
    return {
      hash: location.hash,
      texto: (h1?.textContent ?? '').replace(/\s+/g, ' ').trim(),
      enPortada: !!document.querySelector('main .portada h1'),
    }
  })
}

async function esperarH1(page, paso, timeoutMs = 1500) {
  const fin = Date.now() + timeoutMs
  let ultimo = { hash: '', texto: '', enPortada: false }
  while (Date.now() < fin) {
    ultimo = await leerTextoH1(page)
    if (paso.esperado instanceof RegExp) {
      if (paso.esperado.test(ultimo.texto) && (!paso.portada || ultimo.enPortada)) return ultimo
    } else if (ultimo.texto.toLowerCase() === paso.esperado.toLowerCase()) {
      return ultimo
    }
    await new Promise((r) => setTimeout(r, 50))
  }
  throw new Error(
    `Ruta ${paso.hash}: h1 no coincidió tras ${timeoutMs} ms (hash="${ultimo.hash}", h1="${ultimo.texto}", portada=${ultimo.enPortada})`,
  )
}

function detener(proc) {
  if (!proc) return
  if (process.platform === 'win32' && proc.pid) {
    try {
      execFileSync('taskkill', ['/pid', String(proc.pid), '/t', '/f'], { stdio: 'ignore', timeout: 3000 })
    } catch {}
  }
  try { proc.kill('SIGKILL') } catch {}
  try { proc.stdout?.destroy() } catch {}
  try { proc.stderr?.destroy() } catch {}
  proc.unref?.()
}

const SECUENCIA = [
  { hash: '#/rankings', esperado: 'Rankings' },
  { hash: '#/peleadores', esperado: 'Peleadores' },
  { hash: '#/carteleras', esperado: 'Carteleras' },
  { hash: '#/', esperado: /^(?!Historial$|Rankings$|Peleadores$|Carteleras$).+/i, portada: true },
  { hash: '#/historial', esperado: 'Historial' },
]

async function main() {
  const { chromium } = await cargarPlaywright()
  const cmd = `npx vite preview --port ${PORT} --strictPort --host 127.0.0.1 --bypass-lock`
  const preview = spawn(cmd, {
    cwd: ROOT,
    shell: true,
    stdio: ['ignore', 'pipe', 'pipe'],
  })

  let stderrPreview = ''
  preview.stderr?.on('data', (d) => { stderrPreview += d.toString() })

  let browser
  const errores = []
  try {
    await esperarServidor(BASE_URL)
    browser = await lanzarNavegador(chromium)
    const context = await browser.newContext({ viewport: { width: 1280, height: 800 }, reducedMotion: 'no-preference' })
    const page = await context.newPage()
    page.on('pageerror', (e) => errores.push(`pageerror: ${e.message}`))
    page.on('console', (m) => { if (m.type() === 'error') errores.push(`console.error: ${m.text()}`) })

    await page.goto(`${BASE_URL}/#/historial`, { waitUntil: 'domcontentloaded' })
    const ini = await esperarH1(page, { hash: '#/historial', esperado: 'Historial' }, 5000)
    console.log(`OK inicio ${ini.hash} -> h1="${ini.texto}"`)
    await new Promise((r) => setTimeout(r, 300))

    for (const paso of SECUENCIA) {
      await page.evaluate((h) => { location.hash = h }, paso.hash)
      const res = await esperarH1(page, paso, 1500)
      console.log(`OK ${paso.hash} -> h1="${res.texto}"`)
      await new Promise((r) => setTimeout(r, 300))
    }

    // Caso solapado: cambiar rutas más rápido que la duración de View Transition (260 ms).
    await page.evaluate(() => { location.hash = '#/rankings' })
    await new Promise((r) => setTimeout(r, 40))
    await page.evaluate(() => { location.hash = '#/carteleras' })
    await new Promise((r) => setTimeout(r, 40))
    await page.evaluate(() => { location.hash = '#/historial' })
    const solap = await esperarH1(page, { hash: '#/historial', esperado: 'Historial' }, 1500)
    console.log(`OK solapado ${solap.hash} -> h1="${solap.texto}"`)

    // Caso transición abortada sin invocar callback: la ruta debe aplicarse igual.
    await page.evaluate(() => {
      const orig = document.startViewTransition?.bind(document)
      window.__origVT = orig
      document.startViewTransition = () => {
        const err = new DOMException('Transition aborted', 'AbortError')
        const rechazada = Promise.reject(err)
        rechazada.catch(() => {})
        return {
          ready: rechazada,
          finished: rechazada,
          updateCallbackDone: rechazada,
          skipTransition() {},
        }
      }
      location.hash = '#/rankings'
    })
    const abortada = await esperarH1(page, { hash: '#/rankings', esperado: 'Rankings' }, 1500)
    console.log(`OK vt abortada ${abortada.hash} -> h1="${abortada.texto}"`)
    await page.evaluate(() => {
      if (window.__origVT) document.startViewTransition = window.__origVT
    })

    if (errores.length) {
      throw new Error(`Errores en página:\n${errores.join('\n')}`)
    }
    console.log('PASS: todas las rutas actualizaron su h1 correctamente.')
  } catch (err) {
    if (errores.length) console.error('Errores en página:\n' + errores.join('\n'))
    if (stderrPreview.trim()) console.error('stderr preview:\n' + stderrPreview.trim())
    console.error('FAIL:', err instanceof Error ? err.message : err)
    process.exitCode = 1
  } finally {
    if (browser) await browser.close().catch(() => {})
    detener(preview)
    process.exit(process.exitCode ?? 0)
  }
}

main()
