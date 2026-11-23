// Developer build copied to test/wherewent-extension/ so it can be committed and
// loaded in Chrome straight from a clone or a GitHub download, without Node.
import { cpSync, rmSync, existsSync } from 'node:fs'
import { join } from 'node:path'

const root = new URL('..', import.meta.url).pathname
const src = join(root, 'dist')
const dest = join(root, 'test', 'wherewent-extension')
if (!existsSync(join(src, 'manifest.json'))) {
  console.error('dist/manifest.json not found. Run `npm run build:dev` first.')
  process.exit(1)
}
rmSync(dest, { recursive: true, force: true })
cpSync(src, dest, { recursive: true })
console.log('Copied dist/ to test/wherewent-extension/')
