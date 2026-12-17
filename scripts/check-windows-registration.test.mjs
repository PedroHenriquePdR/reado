import assert from 'node:assert/strict'
import test from 'node:test'
import { verifyWindowsRegistration } from './check-windows-registration.mjs'

// Synthetic values only. These tests do not read or write the registry.
const folder = 'D:\\ensaio\\app'
const version = '0.46.0'
const clean = { machine: false, install: null, uninstall: null }
function installed() {
  return {
    machine: false,
    install: { directory: folder, shortcut: 'ReaDo', menu: null },
    uninstall: { command: '"' + folder + '\\Uninstall ReaDo.exe" /currentuser', version }
  }
}

test('a instalação limpa exige que as duas chaves estejam ausentes', () => {
  verifyWindowsRegistration(clean, folder, null)
  for (const changed of [{ machine: true }, { install: {} }, { uninstall: {} }, installed()]) {
    assert.throws(() => verifyWindowsRegistration({ ...clean, ...changed }, folder, null))
  }
})

test('o registro precisa mostrar a versão instalada na pasta do ensaio', () => {
  verifyWindowsRegistration(installed(), folder.toLowerCase(), version)
  assert.throws(() => verifyWindowsRegistration(installed(), folder, '0.47.0'))
  assert.throws(() => verifyWindowsRegistration(clean, folder, version))
  assert.throws(() => verifyWindowsRegistration({ ...installed(), machine: true }, folder, version))
})

test('a pasta do registro e o desinstalador devem apontar para a mesma instalação de teste', () => {
  const other = installed()
  other.install.directory = folder + '-outra'
  assert.throws(() => verifyWindowsRegistration(other, folder, version))
  for (const command of ['"D:\\outra\\Uninstall ReaDo.exe" /currentuser',
    '"' + folder + '\\Uninstall ReaDo.exe" /allusers', installed().uninstall.command + ' /S']) {
    const changed = installed()
    changed.uninstall.command = command
    assert.throws(() => verifyWindowsRegistration(changed, folder, version))
  }
})

test('a atualização recusa um atalho ou pasta de menu fora do ensaio', () => {
  for (const other of [{ shortcut: 'Outro' }, { menu: 'Pasta' }]) {
    const changed = installed()
    Object.assign(changed.install, other)
    assert.throws(() => verifyWindowsRegistration(changed, folder, version))
  }
})
