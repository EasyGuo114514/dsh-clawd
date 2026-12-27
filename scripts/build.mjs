import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

import { build } from 'esbuild'

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const lib = resolve(root, 'lib')
const pkg = JSON.parse(await readFile(resolve(root, 'package.json'), 'utf8'))

await mkdir(lib, { recursive: true })

// The browser half: one CJS bundle, wrapped in the lazy factory the DSH module loader expects. React comes from the
// page's own module table, so nothing of it is bundled.
const result = await build({
  entryPoints: [resolve(root, 'src/client/index.tsx')],
  bundle: true,
  format: 'cjs',
  platform: 'browser',
  target: 'es2022',
  jsx: 'automatic',
  external: ['react', 'react/jsx-runtime', 'react-dom'],
  tsconfigRaw: '{}',
  write: false,
  logLevel: 'warning',
})

const client = result.outputFiles[0].text
const wrapped = `window.__ModuleLoader__.load({
  id: ${JSON.stringify(pkg.name)},
  factory: (require) => {
    var module = { exports: {} };
    var exports = module.exports;
${client}
    return module.exports;
  },
});
`
await writeFile(resolve(lib, 'client.js'), wrapped)

// The host half does nothing; it only has to exist for the bundle patch row to resolve.
const host = await readFile(resolve(root, 'src/index.js'), 'utf8')
await writeFile(resolve(lib, 'index.js'), host)

console.log(`built ${pkg.name}: lib/client.js (${client.length} bytes), lib/index.js`)
