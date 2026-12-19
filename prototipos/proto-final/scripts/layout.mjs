import { execFileSync, execSync, spawn } from 'node:child_process'
import { existsSync, readdirSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const ROOT = path.resolve(__dirname, '..')
const PORT = 5198
const BASE_URL = `http://127.0.0.1:${PORT}`

const ANCHOS = [
  { width: 1440, height: 900, movil: false },
  { width: 1024, height: 768, movil: false },
  { width: 900, height: 760, movil: false },
  { width: 768, height: 740, movil: false },
  { width: 760, height: 740, movil: true },
  { width: 375, height: 812, movil: true },
]

async function cargarPlaywright() {
  try {
    return await import('playwright')
  } catch {}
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
  } catch {}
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

async function comprobarAncho(browser, cfg) {
  const fallos = []
  const context = await browser.newContext({
    viewport: { width: cfg.width, height: cfg.height },
    reducedMotion: 'no-preference',
  })
  const page = await context.newPage()
  try {
    await page.goto(`${BASE_URL}/#/`, { waitUntil: 'domcontentloaded' })
    await page.waitForSelector('.portada .plano-1 h1', { timeout: 6000 })
    await page.waitForSelector('.portada .plano-1 .portada-pie p', { timeout: 6000 })
    await page.evaluate(() => document.fonts.ready)
    await new Promise((r) => setTimeout(r, 950))

    // (b) Portada #/: .etiqueta visibles no intersectan h1 ni el párrafo del héroe.
    const portada = await page.evaluate(() => {
      const rect = (el) => {
        const r = el.getBoundingClientRect()
        return { left: r.left, right: r.right, top: r.top, bottom: r.bottom, width: r.width, height: r.height }
      }
      const visible = (el) => {
        let cur = el
        while (cur && cur !== document.body) {
          const cs = getComputedStyle(cur)
          if (cs.display === 'none' || cs.visibility === 'hidden' || parseFloat(cs.opacity) <= 0.01) return false
          cur = cur.parentElement
        }
        const r = el.getBoundingClientRect()
        return r.width > 0.5 && r.height > 0.5
      }
      const intersecta = (a, b) => a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top

      const h1 = document.querySelector('.portada .plano-1 h1')
      const p = document.querySelector('.portada .plano-1 .portada-pie p')
      const rH1 = h1 ? rect(h1) : null
      const rP = p ? rect(p) : null
      const etiquetas = [...document.querySelectorAll('.portada .etiqueta')].filter(visible).map((el) => ({
        texto: (el.textContent ?? '').trim(),
        r: rect(el),
      }))
      const choques = []
      for (const et of etiquetas) {
        if (rH1 && intersecta(et.r, rH1)) choques.push(`etiqueta "${et.texto}" intersecta h1`)
        if (rP && intersecta(et.r, rP)) choques.push(`etiqueta "${et.texto}" intersecta párrafo`)
      }
      return { ok: !!rH1 && !!rP, choques, totalEtiquetas: etiquetas.length }
    })

    if (!portada.ok) fallos.push(`${cfg.width}px portada: faltó h1 o párrafo`)
    for (const c of portada.choques) fallos.push(`${cfg.width}px portada: ${c}`)

    // En móvil, comprobamos la barra inferior y luego abrimos el panel lateral para verificar .pestanas.
    if (cfg.movil) {
      const inf = await page.evaluate(() => {
        const items = [...document.querySelectorAll('.inferior a, .inferior button')]
        const probs = []
        const spans = []
        for (const el of items) {
          const sp = el.querySelector('span')
          if (!sp) continue
          const br = el.getBoundingClientRect()
          const sr = sp.getBoundingClientRect()
          if (sr.width <= 0) continue
          if (sr.left < br.left - 0.5 || sr.right > br.right + 0.5) {
            probs.push(`inferior "${sp.textContent}" desborda botón (${sr.width.toFixed(1)} > ${br.width.toFixed(1)})`)
          }
          spans.push({ texto: sp.textContent?.trim() ?? '', r: { left: sr.left, right: sr.right, top: sr.top, bottom: sr.bottom } })
        }
        for (let i = 0; i < spans.length; i++) {
          for (let j = i + 1; j < spans.length; j++) {
            const a = spans[i].r, b = spans[j].r
            if (a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top) {
              probs.push(`inferior "${spans[i].texto}" solapa "${spans[j].texto}"`)
            }
          }
        }
        return { n: items.length, probs }
      })
      if (inf.n !== 5) fallos.push(`${cfg.width}px inferior: esperados 5 ítems, hay ${inf.n}`)
      for (const p of inf.probs) fallos.push(`${cfg.width}px ${p}`)

      await page.click('.inferior button')
      await page.waitForSelector('.lateral[data-abierta="true"] .pestanas button[role="tab"]', { timeout: 3000 })
      await new Promise((r) => setTimeout(r, 260))
    }

    // (a) Pestañas de la barra lateral: sin solape entre spans ni desborde de su botón o del contenedor.
    const tabs = await page.evaluate(() => {
      const cont = document.querySelector('.pestanas')
      const btns = [...document.querySelectorAll('.pestanas > button[role="tab"]')]
      const probs = []
      const visibles = []
      if (!cont) return { n: 0, visibles: 0, probs: ['falta .pestanas'] }
      const cr = cont.getBoundingClientRect()
      if (cont.scrollWidth > cont.clientWidth + 1) {
        probs.push(`.pestanas desborda horizontalmente (scroll=${cont.scrollWidth} > client=${cont.clientWidth})`)
      }
      for (const btn of btns) {
        const ico = btn.querySelector('svg.icono')
        const sp = btn.querySelector('span')
        const label = (sp?.textContent ?? btn.getAttribute('aria-label') ?? '').trim()
        if (!ico || ico.getBoundingClientRect().width <= 0) probs.push(`pestaña "${label}" sin ícono visible`)
        if (!sp) { probs.push(`pestaña "${label}" sin <span>`); continue }
        const cs = getComputedStyle(sp)
        const br = btn.getBoundingClientRect()
        const sr = sp.getBoundingClientRect()
        if (br.width <= 0 || br.height <= 0) { probs.push(`botón "${label}" oculto`); continue }
        if (br.left < cr.left - 0.5 || br.right > cr.right + 0.5) {
          probs.push(`botón "${label}" sale de .pestanas (${br.right.toFixed(1)} > ${cr.right.toFixed(1)})`)
        }
        const esVisible = cs.display !== 'none' && cs.visibility !== 'hidden' && sr.width > 1 && sr.height > 1
        if (!esVisible) continue
        if (sr.left < br.left - 0.5 || sr.right > br.right + 0.5 || sr.top < br.top - 0.5 || sr.bottom > br.bottom + 0.5) {
          probs.push(`pestaña "${label}" desborda botón (span=${sr.width.toFixed(1)}px, btn=${br.width.toFixed(1)}px)`)
        }
        if (sp.scrollWidth > sp.clientWidth + 1) {
          probs.push(`pestaña "${label}" texto recortado (scroll=${sp.scrollWidth} > client=${sp.clientWidth})`)
        }
        visibles.push({
          texto: label,
          left: sr.left,
          right: sr.right,
          top: sr.top,
          bottom: sr.bottom,
        })
      }
      for (let i = 0; i < visibles.length; i++) {
        for (let j = i + 1; j < visibles.length; j++) {
          const a = visibles[i], b = visibles[j]
          const mismoRenglon = a.top < b.bottom && a.bottom > b.top
          const solapa = a.left < b.right + 1.5 && a.right + 1.5 > b.left && mismoRenglon
          if (solapa) {
            probs.push(`pestañas "${a.texto}" y "${b.texto}" pegadas/solapadas (gap=${(b.left - a.right).toFixed(1)}px)`)
          }
        }
      }
      return { n: btns.length, visibles: visibles.length, probs }
    })

    if (tabs.n !== 5) fallos.push(`${cfg.width}px pestañas: esperadas 5, hay ${tabs.n}`)
    if (tabs.visibles < 1) fallos.push(`${cfg.width}px pestañas: ninguna etiqueta visible`)
    for (const p of tabs.probs) fallos.push(`${cfg.width}px ${p}`)

    console.log(
      fallos.length
        ? `FAIL ${cfg.width}x${cfg.height}: ${fallos.join(' | ')}`
        : `OK ${cfg.width}x${cfg.height}: ${tabs.visibles}/5 pestañas limpias, ${portada.totalEtiquetas} etiquetas portada sin choques`,
    )
    return fallos
  } finally {
    await context.close().catch(() => {})
  }
}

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
  try {
    await esperarServidor(BASE_URL)
    browser = await lanzarNavegador(chromium)
    const todos = []
    for (const cfg of ANCHOS) {
      const f = await comprobarAncho(browser, cfg)
      todos.push(...f)
    }
    if (todos.length) {
      throw new Error(`${todos.length} fallos de layout:\n` + todos.join('\n'))
    }
    console.log('PASS: layout verificado en 1440, 1024, 900, 768, 760 y 375 px.')
  } catch (err) {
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
