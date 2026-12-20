// This version-pair test is limited to the GitHub-hosted Windows runner.
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { existsSync, lstatSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { spawnSync } from 'node:child_process'
import { isDeepStrictEqual } from 'node:util'
import Database from 'better-sqlite3'
import { resourcesFor, verifyPackage } from './check-sqlite.mjs'
import { profileTables, verifyWindowsProfile } from './check-windows-profile.mjs'
import { readWindowsRegistration, verifyWindowsRegistration } from './check-windows-registration.mjs'

const previous = '0.47.0'
const current = '0.47.1'
const env = process.env
assert.equal(process.platform, 'win32', 'Ensaio exclusivo para Windows')
assert.equal(process.arch, 'x64')
assert.equal(env.GITHUB_ACTIONS, 'true')
assert.equal(env.RUNNER_ENVIRONMENT, 'github-hosted')
assert.equal(env.RUNNER_OS, 'Windows')
assert.equal(env.GITHUB_API_URL, 'https://api.github.com')
assert.equal(env.GITHUB_SERVER_URL, 'https://github.com')
assert.match(env.GITHUB_REPOSITORY, /^[A-Za-z0-9-]+\/reado$/)
const branch = 'release/v' + current
if (env.GITHUB_EVENT_NAME === 'pull_request') {
  const event = JSON.parse(readFileSync(env.GITHUB_EVENT_PATH, 'utf8'))
  assert.equal(event.pull_request.head.repo.full_name, env.GITHUB_REPOSITORY)
  assert.equal(env.GITHUB_HEAD_REF, branch)
} else {
  assert.equal(env.GITHUB_EVENT_NAME, 'push')
  assert.ok(['refs/heads/' + branch, 'refs/tags/v' + current].includes(env.GITHUB_REF))
}
assert.equal(JSON.parse(readFileSync('package.json', 'utf8')).version, current)
assert.ok(env.RUNNER_TEMP && !/[\s"]/.test(env.RUNNER_TEMP))
const root = resolve(env.RUNNER_TEMP, 'reado-e144')
assert.ok(!existsSync(root), 'O diretório de ensaio deve ser novo')
const install = join(root, 'app')
const profile = join(root, 'perfil')
const exe = join(install, 'ReaDo.exe')
const resources = join(install, 'resources')
const installer = version => 'ReaDo-' + version + '-x64.exe'
const existing = join(root, installer(previous))
const update = resolve('release', installer(current))
const digest = (data, algorithm = 'sha256', encoding = 'hex') => createHash(algorithm).update(data).digest(encoding)
const binaryHash = file => digest(readFileSync(file))
const manifest = readFileSync('release/latest.yml', 'utf8')
assert.equal(manifest.match(/^version: (.+)$/m)?.[1].trim(), current)
assert.equal(manifest.match(/^path: (.+)$/m)?.[1].trim(), installer(current))
assert.equal(manifest.match(/^sha512: (.+)$/m)?.[1].trim(), digest(readFileSync(update), 'sha512', 'base64'))

const sums = readFileSync('docs/SHA256SUMS-v' + previous + '.txt', 'utf8')
const expected = sums.trim().split(/\r?\n/).map(line => line.split(/\s+/)).filter(([, name]) => name === installer(previous))
assert.equal(expected.length, 1)
assert.match(expected[0][0], /^[a-f0-9]{64}$/)
mkdirSync(root)
const url = [env.GITHUB_SERVER_URL, env.GITHUB_REPOSITORY, 'releases/download/v' + previous, installer(previous)].join('/')
for (let attempt = 1; ; attempt++) {
  try {
    const response = await fetch(url, { signal: AbortSignal.timeout(180000) })
    assert.equal(response.status, 200, 'Falha ao buscar a versão anterior')
    const bytes = Buffer.from(await response.arrayBuffer())
    assert.equal(digest(bytes), expected[0][0], 'SHA-256 do instalador anterior inválido')
    writeFileSync(existing, bytes, { flag: 'wx' })
    break
  } catch (error) {
    if (attempt === 3 || error.code === 'EEXIST') throw error
  }
}
console.log('[Windows] SHA-256 anterior e SHA-512 atual conferidos')

function run(file, args) {
  const result = spawnSync(file, args, { timeout: 180000, windowsHide: true, stdio: 'ignore' })
  if (result.error) throw result.error
  assert.equal(result.status, 0, 'Falha no instalador ou na CLI do ReaDo')
}
function checkRegistration(version) {
  verifyWindowsRegistration(readWindowsRegistration(), install, version)
  if (version !== null) {
    assert.ok(lstatSync(install).isDirectory(), 'Pasta de instalação inválida')
    assert.ok(lstatSync(join(install, 'Uninstall ReaDo.exe')).isFile(), 'Desinstalador ausente')
  }
  console.log('[Windows] Registro conferido, %s', version ?? 'sem instalação prévia')
}
function setup(file, version) {
  checkRegistration(version === previous ? null : previous)
  // NSIS takes the rest of the command line after /D= as the destination.
  run(file, ['/S', '--no-desktop-shortcut', '/D=' + install])
  assert.ok(existsSync(exe), 'Executável ausente na pasta de teste')
  verifyPackage(resources, 'win32', 'x64', version)
}
function cli(arg) {
  run(exe, ['--user-data-dir=' + profile, arg])
}
function backup(name, version) {
  const destination = join(root, name + '.json')
  cli('--export-backup=' + destination)
  const file = join(profile, 'reado.db')
  assert.ok(existsSync(file), 'Banco fora do perfil de teste')
  const db = new Database(file, { readonly: true, fileMustExist: true })
  try {
    const result = JSON.parse(readFileSync(destination, 'utf8'))
    const tables = verifyWindowsProfile(db, result, version)
    console.log('[Windows] Perfil %s, esquema 25, integridade, vínculos e seis tabelas conferidos', version)
    return tables
  } finally {
    db.close()
  }
}

setup(existing, previous)
const oldHash = binaryHash(join(resources, 'app.asar'))
assert.ok(!existsSync(profile))
cli('--import-todoist=' + resolve('fixtures', 'todoist-sync-sample.json'))
const before = backup('antes', previous)
const parent = before.tasks.find(t => t.content === 'Limpar a cozinha')
assert.ok(parent)
assert.ok(before.projects.some(p => p.id === parent.project_id))
assert.ok(before.sections.some(s => s.id === parent.section_id && s.project_id === parent.project_id))
assert.ok(before.tasks.some(t => t.content === 'Secar a louça' && t.parent_id === parent.id))
assert.ok(before.task_labels.some(link => link.task_id === parent.id &&
  before.labels.some(l => l.id === link.label_id && l.name === 'casa')))
assert.ok(before.comments.some(c => c.task_id === parent.id && c.content.length > 0))
console.log('[Windows] Instalação limpa %s e perfil de ensaio verificados', previous)

setup(update, current)
checkRegistration(current)
const fresh = resourcesFor('win32', 'x64')
const newHash = binaryHash(join(resources, 'app.asar'))
assert.notEqual(newHash, oldHash, 'O pacote anterior não foi substituído')
assert.equal(newHash, binaryHash(join(fresh, 'app.asar')))
const after = backup('depois', current)
for (const table of profileTables) {
  assert.ok(isDeepStrictEqual(after[table], before[table]), 'Dados alterados na atualização de ' + table)
}
console.log('[Windows] Atualização para %s, pacote, SQLite e dados preservados em seis tabelas', current)
