// Verify the artifact itself. The module that runs npm test is a different copy.
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { readFileSync, readdirSync } from 'node:fs'
import { join, resolve, sep } from 'node:path'
import { fileURLToPath } from 'node:url'
import { extractFile, listPackage, statFile, uncache } from '@electron/asar'

const platformNames = { win32: 'win', linux: 'linux', darwin: 'mac' }

export function resourcesFor(platform, arch) {
  assert.ok(Object.hasOwn(platformNames, platform), 'Sistema desconhecido')
  assert.ok(['x64', 'arm64'].includes(arch), 'Arquitetura desconhecida')
  const folder = platformNames[platform] + (arch === 'x64' ? '' : '-' + arch)
  return platform === 'darwin' ? join('release', folder, 'ReaDo.app', 'Contents', 'Resources')
    : join('release', folder + '-unpacked', 'resources')
}

export function verifyBinary(bytes, platform, arch, entry) {
  assert.ok(bytes.length > 4096, 'Módulo SQLite truncado')
  assert.ok(['x64', 'arm64'].includes(arch), 'Arquitetura desconhecida')
  if (platform === 'linux') {
    assert.equal(bytes.toString('hex', 0, 6), '7f454c460201', 'ELF de 64 bits ausente')
    assert.equal(bytes.readUInt16LE(18), arch === 'x64' ? 62 : 183, 'Arquitetura ELF incorreta')
  } else if (platform === 'darwin') {
    assert.equal(bytes.readUInt32LE(0), 0xfeedfacf, 'Mach-O de 64 bits ausente')
    assert.equal(bytes.readUInt32LE(4), arch === 'x64' ? 0x01000007 : 0x0100000c, 'Arquitetura Mach-O incorreta')
  } else {
    assert.equal(platform, 'win32', 'Sistema desconhecido')
    assert.equal(bytes.toString('hex', 0, 2), '4d5a', 'Cabeçalho MZ ausente')
    const offset = bytes.readUInt32LE(60)
    assert.ok(offset >= 64 && offset + 6 <= bytes.length, 'Cabeçalho PE fora do arquivo')
    assert.equal(bytes.readUInt32LE(offset), 0x4550, 'Cabeçalho PE inválido')
    assert.equal(bytes.readUInt16LE(offset + 4), arch === 'x64' ? 0x8664 : 0xaa64, 'Arquitetura PE incorreta')
  }
  if (entry !== undefined) {
    assert.equal(entry.size, bytes.length, 'Tamanho do SQLite diferente do ASAR')
    assert.equal(entry.integrity?.algorithm, 'SHA256', 'SHA-256 ausente no ASAR')
    const sha256 = createHash('sha256').update(bytes).digest('hex')
    assert.equal(entry.integrity.hash, sha256, 'SHA-256 do SQLite diferente do ASAR')
  }
}

function nativeFiles(dir) {
  return readdirSync(dir, { withFileTypes: true }).flatMap(entry => {
    if (entry.isDirectory()) return nativeFiles(join(dir, entry.name)).map(name => join(entry.name, name))
    return entry.name.endsWith('.node') ? [entry.name] : []
  })
}

export function packagedVersion(resources) {
  const archive = join(resources, 'app.asar')
  // An update replaces the ASAR at the same path in the Windows test.
  uncache(archive)
  const pkg = JSON.parse(extractFile(archive, 'package.json').toString('utf8'))
  assert.equal(pkg.name, 'rea-todoist')
  return pkg.version
}

export function verifyPackage(resources, platform, arch, version) {
  assert.equal(packagedVersion(resources), version, 'Versão do pacote incorreta')
  const archive = join(resources, 'app.asar')
  const native = join('node_modules', 'better-sqlite3', 'prebuilds', platform + '-' + arch + '.node')
  // A negative-only matcher can silently include source, fixtures and test reports.
  const files = listPackage(archive).map(name => name.split(sep).filter(Boolean).join('/'))
  const roots = new Set(files.map(name => name.split('/')[0]))
  assert.deepEqual([...roots].sort(), ['node_modules', 'out', 'package.json'], 'Raízes inesperadas no ASAR')
  for (const required of ['out/main/index.js', 'out/preload/index.js', 'out/renderer/index.html']) {
    assert.ok(files.includes(required), 'Entrada ausente no pacote, ' + required)
  }
  const listed = files.filter(name => name.endsWith('.node')).map(name => name.split('/').join(sep))
  assert.deepEqual(listed, [native], 'O ASAR deve apontar para apenas um módulo SQLite da plataforma')
  const entry = statFile(archive, native)
  assert.equal(entry.unpacked, true, 'O módulo SQLite precisa ficar fora do ASAR')
  const unpacked = archive + '.unpacked'
  assert.deepEqual(nativeFiles(unpacked), [native], 'Arquivos nativos inesperados no pacote')
  const bytes = readFileSync(join(unpacked, native))
  verifyBinary(bytes, platform, arch, entry)
  console.log('[SQLite] %s, %s, %d bytes, versão %s', platform, arch, bytes.length, version)
}

// Use the actual target rather than the host, also when cross-packaging.
export default async function afterPack({ packager, appOutDir, electronPlatformName, arch }) {
  const { Arch } = await import('electron-builder')
  verifyPackage(packager.getResourcesDir(appOutDir), electronPlatformName, Arch[arch], packager.appInfo.version)
}

if (process.argv[1] && fileURLToPath(import.meta.url) === resolve(process.argv[1])) {
  const platform = process.argv[2] ?? process.platform
  const arch = process.argv[3] ?? process.arch
  const { version } = JSON.parse(readFileSync('package.json', 'utf8'))
  verifyPackage(resourcesFor(platform, arch), platform, arch, version)
}
