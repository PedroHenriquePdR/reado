import { readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs'
import { join, relative } from 'node:path'
import { parse } from '@babel/parser'

/**
 * i18n ratchet (plan E27c1). Counts user-facing text still hardcoded in the
 * renderer and main process — JSX text and string literals in
 * aria-label/title/placeholder/alt/label props — and fails when a file has
 * more than in scripts/i18n-baseline.json. New text must go to the catalog
 * (src/shared/i18n); when a file is migrated, run with --update to lower the
 * baseline.
 */

const ROOTS = ['src/renderer/src', 'src/main']
const BASELINE = 'scripts/i18n-baseline.json'
const TEXT_PROPS = new Set(['aria-label', 'title', 'placeholder', 'alt', 'label'])
const LETTER = /\p{L}/u

function walk(path) {
  const stat = statSync(path)
  if (stat.isFile()) return /\.(tsx?|mts)$/.test(path) && !/\.test\.tsx?$/.test(path) ? [path] : []
  return readdirSync(path).flatMap((entry) => walk(join(path, entry)))
}

function countFile(file) {
  const ast = parse(readFileSync(file, 'utf8'), {
    sourceType: 'module',
    plugins: ['typescript', 'jsx']
  })
  let count = 0
  const visit = (node) => {
    if (!node || typeof node.type !== 'string') return
    if (node.type === 'JSXText' && LETTER.test(node.value)) count += 1
    if (
      node.type === 'JSXAttribute' &&
      TEXT_PROPS.has(node.name?.name) &&
      node.value?.type === 'StringLiteral' &&
      LETTER.test(node.value.value)
    ) {
      count += 1
    }
    for (const key of Object.keys(node)) {
      if (key === 'loc' || key === 'start' || key === 'end') continue
      const value = node[key]
      if (Array.isArray(value)) value.forEach(visit)
      else if (value && typeof value.type === 'string') visit(value)
    }
  }
  visit(ast.program)
  return count
}

const counts = {}
for (const root of ROOTS) {
  for (const file of walk(root)) {
    const count = countFile(file)
    if (count > 0) counts[relative(process.cwd(), file)] = count
  }
}
const total = Object.values(counts).reduce((sum, value) => sum + value, 0)

if (process.argv.includes('--update')) {
  writeFileSync(BASELINE, `${JSON.stringify({ total, files: counts }, null, 2)}\n`)
  console.log(`[i18n] baseline atualizada: ${total} textos fixos.`)
  process.exit(0)
}

const baseline = JSON.parse(readFileSync(BASELINE, 'utf8'))
const regressions = Object.entries(counts).filter(
  ([file, count]) => count > (baseline.files[file] ?? 0)
)
if (regressions.length > 0) {
  console.error('[i18n] textos fixos novos na interface (use o catálogo src/shared/i18n):')
  for (const [file, count] of regressions) {
    console.error(`- ${file}: ${count} (antes ${baseline.files[file] ?? 0})`)
  }
  process.exit(1)
}
console.log(
  `[i18n] ${total} textos fixos (limite ${baseline.total}); nenhum arquivo piorou.` +
    (total < baseline.total ? ' Rode com --update para baixar o limite.' : '')
)
