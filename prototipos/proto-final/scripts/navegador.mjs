// Utilidades comunes de los scripts Playwright (copiadas de rutas.mjs para no duplicar en parlay.mjs).
import { execFileSync, execSync } from 'node:child_process'
import { existsSync, readdirSync } from 'node:fs'
import path from 'node:path'
import { pathToFileURL } from 'node:url'

export async function cargarPlaywright() {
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

export async function lanzarNavegador(chromium) {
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

export async function esperarServidor(url, timeoutMs = 15000) {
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

export function detener(proc) {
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
