import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import test from 'node:test'
import { resourcesFor, verifyBinary } from './check-sqlite.mjs'

// The dependency ships all targets. No foreign module is executed.
for (const platform of ['darwin', 'win32', 'linux']) {
  for (const arch of ['arm64', 'x64']) {
    test('SQLite reconhece ' + platform + ' ' + arch + ' e recusa arquitetura e formato trocados', () => {
      const module = readFileSync(join('node_modules', 'better-sqlite3', 'prebuilds', platform + '-' + arch + '.node'))
      verifyBinary(module, platform, arch)
      assert.throws(() => verifyBinary(module, platform, arch === 'arm64' ? 'x64' : 'arm64'), /Arquitetura/)
      assert.throws(() => verifyBinary(module, platform === 'win32' ? 'linux' : 'win32', arch), /MZ|ELF/)
      assert.throws(() => verifyBinary(module.subarray(0, 128), platform, arch), /truncado/)
    })
  }
}

test('pastas de saída da matriz de publicação', () => {
  assert.equal(resourcesFor('linux', 'x64'), join('release', 'linux-unpacked', 'resources'))
  assert.equal(resourcesFor('win32', 'x64'), join('release', 'win-unpacked', 'resources'))
  assert.equal(resourcesFor('darwin', 'arm64'), join('release', 'mac-arm64', 'ReaDo.app', 'Contents', 'Resources'))
  assert.throws(() => resourcesFor('linux', 'ia32'), /Arquitetura/)
  assert.throws(() => resourcesFor('outro', 'arm64'), /Sistema/)
})

test('SQLite recusa arquivo alterado mesmo com cabeçalho e tamanho preservados', () => {
  const bytes = readFileSync(join('node_modules', 'better-sqlite3', 'prebuilds', 'linux-x64.node'))
  const hash = createHash('sha256').update(bytes).digest('hex')
  const entry = { size: bytes.length, integrity: { algorithm: 'SHA256', hash } }
  verifyBinary(bytes, 'linux', 'x64', entry)
  const other = Buffer.from(bytes)
  other[other.length - 1] ^= 1
  assert.throws(() => verifyBinary(other, 'linux', 'x64', entry), /SHA-256/)
  assert.throws(() => verifyBinary(bytes, 'linux', 'x64', { ...entry, size: 1 }), /Tamanho/)
  assert.throws(() => verifyBinary(bytes, 'linux', 'x64', {}), /Tamanho/)
})
