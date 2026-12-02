// Render the Chrome Web Store assets into assets/store/.
//
//   npm run store-assets
//
// Starts the prototype dev server, opens src/store-assets/, and screenshots every
// [data-asset] element at its exact pixel size, in light and dark. Needs Playwright
// with Chromium (`npm i -D playwright && npx playwright install chromium`).
import { createServer } from 'vite'
import { copyFileSync, mkdirSync, rmSync } from 'node:fs'
import { join } from 'node:path'
import { createRequire } from 'node:module'

const root = new URL('..', import.meta.url).pathname
const require = createRequire(import.meta.url)
let chromium
try {
  ;({ chromium } = require('playwright'))
} catch {
  console.error('Playwright is not installed: `npm i -D playwright && npx playwright install chromium`.')
  process.exit(2)
}

const out = join(root, 'assets', 'store')
const server = await createServer({ configFile: join(root, 'vite.prototype.config.ts'), root, server: { port: 5199, strictPort: false }, logLevel: 'error' })
await server.listen()
const base = server.resolvedUrls.local[0].replace(/\/$/, '')
const browser = await chromium.launch()
const written = []

for (const theme of ['light', 'dark']) {
  const page = await browser.newPage({ viewport: { width: 1600, height: 1000 }, deviceScaleFactor: 1, locale: 'en-US', timezoneId: 'America/New_York', colorScheme: theme })
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  await page.goto(`${base}/src/store-assets/?theme=${theme}${theme === 'dark' ? '&set=screenshots' : ''}`)
  await page.waitForSelector('[data-asset]')
  await page.evaluate(() => document.fonts.ready)
  await page.waitForTimeout(800)
  if (errors.length) throw new Error(errors.join('\n'))
  for (const el of await page.$$('[data-asset]')) {
    const name = await el.getAttribute('data-asset')
    const isShot = name.startsWith('screenshot')
    if (theme === 'dark' && !isShot) continue
    const dir = isShot ? join(out, 'screenshots', theme) : join(out, name === 'store-icon-128' ? 'icon' : 'promo')
    if (!written.some((w) => w.startsWith(dir))) {
      rmSync(dir, { recursive: true, force: true })
      mkdirSync(dir, { recursive: true })
    }
    const w = await el.getAttribute('data-w')
    const h = await el.getAttribute('data-h')
    const stem = name.replace(/-\d+(x\d+)?$/, '')
    const file = join(dir, `${stem}-${w}x${h}.png`)
    const isIcon = name === 'store-icon-128'
    if (isIcon) await page.addStyleTag({ content: 'html, body, #root > div { background: transparent !important; }' })
    await el.screenshot({ path: file, omitBackground: isIcon })
    // The extension's own 128 px icon uses the same padded artwork.
    if (isIcon) copyFileSync(file, join(root, 'public', 'icons', '128.png'))
    written.push(file)
  }
  await page.close()
}

await browser.close()
await server.close()
for (const f of written) console.log(f.replace(root, ''))
