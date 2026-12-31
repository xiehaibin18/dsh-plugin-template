import { spawnSync } from 'node:child_process'
import { existsSync, mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import './check-toolchain.js'

const ALLOWED_FORMATS = new Set([
  'text',
  'json',
  'guards',
  'guards-json',
  'trim',
  'allocations',
  'forms',
  'statistics',
])

const format = process.argv[2] ?? 'text'
if (!ALLOWED_FORMATS.has(format)) {
  console.error(`Invalid --explain format ${JSON.stringify(format)}. Expected one of: ${[...ALLOWED_FORMATS].join(', ')}`)
  process.exit(1)
}

const root = fileURLToPath(new URL('../', import.meta.url))
const entry = join(root, 'dist/index.js')
if (!existsSync(entry)) {
  console.error('dist/index.js is missing. Run `bun run build` first.')
  process.exit(1)
}

const workDir = mkdtempSync(join(tmpdir(), 'dsh-plugin-aot-explain-'))
const outfile = join(workDir, 'plugin-aot-check')
try {
  const result = spawnSync(
    process.execPath,
    [
      'build',
      '--compile',
      '--aot',
      '--compile-in-place',
      '--aot-allow-code-from-disk',
      '--no-compile-autoload-dotenv',
      '--no-compile-autoload-bunfig',
      '--target=bun',
      `--explain=${format}`,
      '--external=@deepseek-ai/*',
      entry,
      '--outfile',
      outfile,
    ],
    { cwd: root, stdio: 'inherit' },
  )
  process.exitCode = result.status ?? 1
} finally {
  rmSync(workDir, { recursive: true, force: true })
}
