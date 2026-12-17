import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { win32 } from 'node:path'

// electron-builder's NSIS UUID v5 for com.rea.todoist, shared by the
// two x64 installers. OpenSubKey without a second argument is read-only.
// A missing key gives null. A read error must abort the entire check.
const query = String.raw`
$ErrorActionPreference = 'Stop'
if (-not [Environment]::Is64BitProcess) { throw 'PowerShell x64' }
$id = '364cfe13-74d5-57ac-a931-e93f4219a94d'
$appKey = 'Software\' + $id
$removeKey = 'Software\Microsoft\Windows\CurrentVersion\Uninstall\' + $id
$user = [Microsoft.Win32.Registry]::CurrentUser
$machine = [Microsoft.Win32.Registry]::LocalMachine
$info = @{
  machine = ($null -ne $machine.OpenSubKey($appKey) -or $null -ne $machine.OpenSubKey($removeKey))
  install = $null
  uninstall = $null
}
$app = $user.OpenSubKey($appKey)
if ($null -ne $app) {
  $info.install = @{
    directory = $app.GetValue('InstallLocation')
    shortcut = $app.GetValue('ShortcutName')
    menu = $app.GetValue('MenuDirectory')
  }
}
$remove = $user.OpenSubKey($removeKey)
if ($null -ne $remove) {
  $info.uninstall = @{
    command = $remove.GetValue('UninstallString')
    version = $remove.GetValue('DisplayVersion')
  }
}
$info | ConvertTo-Json -Compress
`

export function readWindowsRegistration() {
  assert.equal(process.platform, 'win32')
  const data = execFileSync('pwsh.exe', ['-NoLogo', '-NoProfile', '-NonInteractive', '-Command', query], {
    windowsHide: true, encoding: 'utf8', timeout: 30_000
  })
  return JSON.parse(data)
}

// /D controls the new destination. NSIS can still use the old registry
// values for the uninstaller, the folder it removes and the Start menu.
export function verifyWindowsRegistration(info, folder, version) {
  assert.ok(info.machine === false, 'Registro de instalação para todos os usuários')
  if (version === null) {
    assert.ok(info.install === null && info.uninstall === null, 'Já existe registro do ReaDo')
    return
  }
  const command = '"' + win32.join(folder, 'Uninstall ReaDo.exe') + '" /currentuser'
  assert.ok(info.install?.directory?.toLowerCase() === folder.toLowerCase(), 'Pasta de instalação inesperada')
  assert.ok(info.uninstall?.command?.toLowerCase() === command.toLowerCase(), 'Desinstalador fora do ensaio')
  assert.ok(info.uninstall.version === version, 'Versão incorreta no registro')
  assert.ok(info.install.shortcut === 'ReaDo' && !info.install.menu, 'Atalho inesperado no menu Iniciar')
}
