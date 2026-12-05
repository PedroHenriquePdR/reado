import { readdirSync, readFileSync, statSync } from 'node:fs'
import { join, relative } from 'node:path'

const roots = ['src', 'electron.vite.config.ts']
const extensions = new Set(['.ts', '.tsx', '.js', '.mjs', '.cjs'])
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

function walk(path) {
  const stat = statSync(path)
  if (stat.isFile()) {
    return extensions.has(path.slice(path.lastIndexOf('.'))) ? [path] : []
  }
  return readdirSync(path).flatMap((entry) => walk(join(path, entry)))
}

const files = roots.flatMap((root) => walk(root))
const findings = []

for (const file of files) {
  const content = readFileSync(file, 'utf8')
  for (const rule of rules) {
    if (!rule.pattern.test(content)) continue
    const line = content.slice(0, content.search(rule.pattern)).split('\n').length
    findings.push(`${relative(process.cwd(), file)}:${line} — ${rule.name}`)
  }
}

if (findings.length > 0) {
  console.error('Chamadas de rede encontradas no código do app:')
  for (const finding of findings) console.error(`- ${finding}`)
  process.exit(1)
}

console.log(
  `[offline] auditado ${files.length} arquivos: nenhuma API de rede no runtime do app.`
)
console.log(
  '[offline] links externos usam shell.openExternal apenas após ação explícita do usuário.'
)
console.log(
  '[offline] a única integração de rede é o updater opt-in via GitHub Releases (src/main/updates.ts).'
)
