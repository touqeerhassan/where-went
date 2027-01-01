/**
 * Serve a built site the way Cloudflare Pages does, to check a production
 * build locally: the headers in _headers, and the single-page-app fallback
 * (any path without a file gets index.html with status 200).
 *
 *   node scripts/serve-pages.mjs dist-web [port]
 */
import { createServer } from 'node:http'
import { existsSync, readFileSync, statSync } from 'node:fs'
import { extname, join, normalize } from 'node:path'

const root = process.argv[2] ?? 'dist-web'
const port = Number(process.argv[3] ?? 8788)
const types = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.png': 'image/png', '.json': 'application/json' }

// _headers: a path pattern on its own line, then indented "Name: value" lines.
const rules = []
const hfile = join(root, '_headers')
if (existsSync(hfile)) {
  let cur = null
  for (const line of readFileSync(hfile, 'utf8').split('\n')) {
    if (!line.trim() || line.trim().startsWith('#')) continue
    if (!/^\s/.test(line)) rules.push((cur = { re: new RegExp(`^${line.trim().replace(/[.+?^${}()|[\]\\]/g, '\\$&').replace(/\*/g, '.*')}$`), headers: {} }))
    else if (cur) {
      const i = line.indexOf(':')
      cur.headers[line.slice(0, i).trim()] = line.slice(i + 1).trim()
    }
  }
}

createServer((req, res) => {
  const path = decodeURIComponent(new URL(req.url, 'http://x').pathname)
  let file = normalize(join(root, path))
  if (!file.startsWith(normalize(root))) return res.writeHead(400).end()
  if (!existsSync(file) || statSync(file).isDirectory()) file = join(root, existsSync(join(file, 'index.html')) ? join(path, 'index.html') : 'index.html')
  for (const r of rules) if (r.re.test(path)) for (const [k, v] of Object.entries(r.headers)) res.setHeader(k, v)
  res.writeHead(200, { 'Content-Type': types[extname(file)] ?? 'application/octet-stream' })
  res.end(readFileSync(file))
}).listen(port, () => console.log(`Serving ${root} on http://localhost:${port}`))
