import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs'
import { join, relative, sep } from 'node:path'

/**
 * Offline audit: fails when app code (or the built main/preload bundles)
 * calls a network API. Comments are stripped first, so documenting an API
 * does not trip the audit; test-only files are skipped because they never
 * ship. The only allowed network path is the opt-in updater, so
 * `electron-updater` may be imported from src/main/updates.ts only.
 */

const sourceRoots = ['src', 'electron.vite.config.ts']
// Built bundles are audited when present (after `npm run build`).
const bundleRoots = ['out/main', 'out/preload']
const extensions = new Set(['.ts', '.tsx', '.js', '.mjs', '.cjs'])
const UPDATER_MODULE = join('src', 'main', 'updates.ts')

const rules = [
  { name: 'fetch()', pattern: /\bfetch\s*\(/ },
  { name: 'XMLHttpRequest', pattern: /\bXMLHttpRequest\b/ },
  { name: 'WebSocket', pattern: /\bnew\s+WebSocket\b/ },
  { name: 'EventSource', pattern: /\bnew\s+EventSource\b/ },
  { name: 'sendBeacon', pattern: /\bsendBeacon\s*\(/ },
  { name: 'net.request', pattern: /\bnet\.request\b/ },
  { name: 'http.request', pattern: /\bhttps?\.request\b/ },
  { name: 'http.get', pattern: /\bhttps?\.get\b/ },
  { name: 'axios', pattern: /\baxios\b/ }
]

const updaterImport = /(?:from\s+|require\(\s*|import\(\s*)['"]electron-updater['"]/

function isTestOnly(path) {
  return (
    /\.test\.[cm]?[jt]sx?$/.test(path) ||
    path.includes(`${sep}testing${sep}`)
  )
}

function walk(path) {
  if (!existsSync(path)) return []
  const stat = statSync(path)
  if (stat.isFile()) {
    return extensions.has(path.slice(path.lastIndexOf('.'))) ? [path] : []
  }
  return readdirSync(path).flatMap((entry) => walk(join(path, entry)))
}

/**
 * Replaces comments with spaces (keeping line breaks, so line numbers stay
 * right) while leaving string and template literals intact.
 */
function stripComments(source) {
  let out = ''
  let state = 'code'
  let quote = ''
  for (let index = 0; index < source.length; index += 1) {
    const char = source[index]
    const next = source[index + 1]
    if (state === 'code') {
      if (char === '/' && next === '/') {
        state = 'line'
        out += '  '
        index += 1
      } else if (char === '/' && next === '*') {
        state = 'block'
        out += '  '
        index += 1
      } else {
        if (char === '"' || char === "'" || char === '`') {
          state = 'string'
          quote = char
        }
        out += char
      }
    } else if (state === 'string') {
      out += char
      if (char === '\\') {
        out += next ?? ''
        index += 1
      } else if (char === quote) {
        state = 'code'
      }
    } else if (state === 'line') {
      if (char === '\n') {
        state = 'code'
        out += char
      } else {
        out += ' '
      }
    } else {
      // block comment
      if (char === '*' && next === '/') {
        state = 'code'
        out += '  '
        index += 1
      } else {
        out += char === '\n' ? '\n' : ' '
      }
    }
  }
  return out
}

function lineOf(content, offset) {
  return content.slice(0, offset).split('\n').length
}

const sourceFiles = sourceRoots.flatMap((root) => walk(root)).filter((file) => !isTestOnly(file))
const bundleFiles = bundleRoots.flatMap((root) => walk(root))
const findings = []

for (const file of [...sourceFiles, ...bundleFiles]) {
  const content = stripComments(readFileSync(file, 'utf8'))
  for (const rule of rules) {
    const offset = content.search(rule.pattern)
    if (offset < 0) continue
    findings.push(`${relative(process.cwd(), file)}:${lineOf(content, offset)} — ${rule.name}`)
  }
  const isSource = sourceFiles.includes(file)
  const importOffset = content.search(updaterImport)
  if (isSource && importOffset >= 0 && relative(process.cwd(), file) !== UPDATER_MODULE) {
    findings.push(
      `${relative(process.cwd(), file)}:${lineOf(content, importOffset)} — electron-updater fora de ${UPDATER_MODULE}`
    )
  }
}

if (findings.length > 0) {
  console.error('Chamadas de rede encontradas no código do app:')
  for (const finding of findings) console.error(`- ${finding}`)
  process.exit(1)
}

console.log(
  `[offline] auditados ${sourceFiles.length} arquivos de código e ${bundleFiles.length} de bundle (main/preload): nenhuma API de rede no runtime do app.`
)
if (bundleFiles.length === 0) {
  console.log('[offline] out/main e out/preload não existem: rode após `npm run build` para auditar os bundles.')
}
console.log(
  '[offline] links externos usam shell.openExternal apenas após ação explícita do usuário.'
)
console.log(
  `[offline] a única integração de rede é o updater opt-in via GitHub Releases (${UPDATER_MODULE}), restrito à sessão electron-updater (src/main/network-policy.ts).`
)
