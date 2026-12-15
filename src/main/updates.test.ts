import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const env = vi.hoisted(() => ({
  packaged: true,
  settings: { checkUpdatesOnStartup: false, autoDownloadUpdates: false }
}))

vi.mock('electron', () => ({
  app: {
    get isPackaged() { return env.packaged },
    getVersion: () => '0.1.0',
    getLocale: () => 'pt-BR'
  },
  shell: { openExternal: vi.fn() }
}))
vi.mock('./db/settings', () => ({ getSettings: () => env.settings }))
vi.mock('electron-updater', async () => {
  const { EventEmitter } = await import('node:events')
  return {
    autoUpdater: Object.assign(new EventEmitter(), {
      autoDownload: true,
      autoInstallOnAppQuit: true,
      checkForUpdates: vi.fn(),
      downloadUpdate: vi.fn(),
      quitAndInstall: vi.fn()
    })
  }
})

const info = { version: '0.2.0', files: [], path: 'exemplo', sha512: '', releaseDate: '2026-01-01' }
const found = { isUpdateAvailable: true, updateInfo: info, versionInfo: info }
let api: typeof import('./updates')
let updater: typeof import('electron-updater').autoUpdater

function available() {
  updater.emit('checking-for-update')
  updater.emit('update-available', info)
  return Promise.resolve(found)
}

function downloaded(version = info.version) {
  updater.emit('update-downloaded', { ...info, version, downloadedFile: 'exemplo' })
}

function progress(percent: number) {
  updater.emit('download-progress', {
    percent, total: 100, transferred: percent, delta: 1, bytesPerSecond: 10
  })
}

beforeEach(async () => {
  vi.useFakeTimers()
  vi.stubEnv('READO_LANGUAGE', 'pt-BR')
  vi.resetModules()
  env.packaged = true
  env.settings = { checkUpdatesOnStartup: false, autoDownloadUpdates: false }
  updater = (await import('electron-updater')).autoUpdater
  updater.removeAllListeners()
  vi.mocked(updater.checkForUpdates).mockReset().mockImplementation(available)
  vi.mocked(updater.downloadUpdate).mockReset().mockImplementation(async () => {
    downloaded()
    return ['exemplo']
  })
  vi.mocked(updater.quitAndInstall).mockReset()
  api = await import('./updates')
  api.initUpdates(vi.fn())
})

afterEach(() => {
  vi.unstubAllEnvs()
  vi.useRealTimers()
})

describe('E134: atualização local com provedor simulado', () => {
  it('não consulta por padrão nem no modo de desenvolvimento e não instala ao sair', async () => {
    api.scheduleStartupUpdateCheck()
    await vi.advanceTimersByTimeAsync(11_000)
    env.packaged = false
    expect((await api.checkForUpdates()).state).toBe('disabled')
    expect(updater.checkForUpdates).not.toHaveBeenCalled()
    expect(updater.autoInstallOnAppQuit).toBe(false)
    expect(api.installUpdate().started).toBe(false)
  })

  it('respeita a revogação durante a espera inicial e o encerramento', async () => {
    env.settings.checkUpdatesOnStartup = true
    api.scheduleStartupUpdateCheck()
    await vi.advanceTimersByTimeAsync(9_999)
    env.settings.checkUpdatesOnStartup = false
    await vi.advanceTimersByTimeAsync(1)
    env.settings.checkUpdatesOnStartup = true
    api.scheduleStartupUpdateCheck()
    api.stopUpdateChecks()
    await vi.advanceTimersByTimeAsync(15_000)
    expect(updater.checkForUpdates).not.toHaveBeenCalled()
  })

  it('não disputa uma consulta manual com outra janela ou o temporizador', async () => {
    env.settings.checkUpdatesOnStartup = true
    api.scheduleStartupUpdateCheck()
    await Promise.all([api.checkForUpdates(), api.checkForUpdates()])
    await vi.advanceTimersByTimeAsync(10_000)
    expect(updater.checkForUpdates).toHaveBeenCalledTimes(1)
    expect(api.getUpdateStatus()).toMatchObject({ state: 'available', availableVersion: info.version })
    expect(updater.downloadUpdate).not.toHaveBeenCalled()
  })

  it('sai da verificação se o provedor estiver inativo e aceita nova consulta', async () => {
    vi.mocked(updater.checkForUpdates).mockResolvedValueOnce(null)
    expect(await api.checkForUpdates()).toMatchObject({ state: 'disabled', availableVersion: null })
    vi.mocked(updater.checkForUpdates).mockResolvedValueOnce({ ...found, isUpdateAvailable: false })
    expect(await api.checkForUpdates()).toMatchObject({ state: 'not-available', percent: null })
    expect(updater.downloadUpdate).not.toHaveBeenCalled()
  })

  it('não baixa se a opção mudar enquanto a consulta está em andamento', async () => {
    env.settings.autoDownloadUpdates = true
    const check = api.checkForUpdates()
    env.settings.autoDownloadUpdates = false
    expect((await check).state).toBe('available')
    expect(updater.autoDownload).toBe(false)
    expect(updater.downloadUpdate).not.toHaveBeenCalled()
  })

  it('trata falha no download automático sem expor a mensagem do provedor e permite repetir', async () => {
    env.settings.autoDownloadUpdates = true
    const sent = vi.fn()
    api.initUpdates(sent)
    vi.mocked(updater.downloadUpdate).mockImplementationOnce(async () => {
      progress(27)
      const error = new Error('Exemplo interno')
      updater.emit('error', error)
      throw error
    })
    expect(await api.checkForUpdates()).toMatchObject({
      state: 'error', availableVersion: null, percent: null, message: 'Não foi possível baixar a atualização.'
    })
    expect(JSON.stringify(sent.mock.calls)).not.toContain('Exemplo interno')
    expect((await api.checkForUpdates()).state).toBe('downloaded')
    expect(updater.downloadUpdate).toHaveBeenCalledTimes(2)
    expect(updater.quitAndInstall).not.toHaveBeenCalled()
  })

  it('mantém a versão e o progresso durante o download e não aceita eventos tardios', async () => {
    await api.checkForUpdates()
    let finish!: () => void
    const pending = new Promise<void>((resolve) => { finish = resolve })
    vi.mocked(updater.downloadUpdate).mockImplementation(async () => {
      await pending
      downloaded()
      return ['exemplo']
    })
    const download = api.downloadUpdate()
    const other = api.downloadUpdate()
    progress(40.2)
    progress(15)
    progress(NaN)
    expect(api.getUpdateStatus()).toMatchObject({ state: 'downloading', percent: 40 })
    expect((await api.checkForUpdates()).state).toBe('downloading')
    expect(api.installUpdate().started).toBe(false)
    finish()
    await Promise.all([download, other])
    expect(updater.downloadUpdate).toHaveBeenCalledTimes(1)
    expect(updater.checkForUpdates).toHaveBeenCalledTimes(1)
    progress(37)
    updater.emit('error', new Error('Atrasado'))
    updater.emit('update-not-available', info)
    expect(await api.checkForUpdates()).toMatchObject({
      state: 'downloaded', availableVersion: info.version, percent: 100
    })
    expect(updater.checkForUpdates).toHaveBeenCalledTimes(1)
  })

  it('uma versão divergente ou um evento sem download não permitem instalar', async () => {
    downloaded()
    expect(api.installUpdate().started).toBe(false)
    await api.checkForUpdates()
    vi.mocked(updater.downloadUpdate).mockImplementationOnce(async () => {
      downloaded('0.3.0')
      return ['exemplo']
    })
    expect((await api.downloadUpdate()).state).toBe('error')
    expect(api.installUpdate().started).toBe(false)
  })

  it('o evento de pacote pronto não basta se a gravação no cache falhar', async () => {
    await api.checkForUpdates()
    let premature: boolean | undefined
    vi.mocked(updater.downloadUpdate).mockImplementationOnce(async () => {
      downloaded()
      premature = api.installUpdate().started
      throw new Error('Falha simulada no cache')
    })
    expect((await api.downloadUpdate()).state).toBe('error')
    expect(premature).toBe(false)
    expect(api.installUpdate().started).toBe(false)
    expect(updater.quitAndInstall).not.toHaveBeenCalled()
  })

  it('a instalação exige que o download também devolva o caminho do pacote', async () => {
    await api.checkForUpdates()
    vi.mocked(updater.downloadUpdate).mockImplementationOnce(async () => {
      downloaded()
      return []
    })
    expect((await api.downloadUpdate()).state).toBe('error')
    expect(api.installUpdate().started).toBe(false)
  })

  it('confirma uma única instalação por clique e trata uma falha nativa', async () => {
    await api.checkForUpdates()
    await api.downloadUpdate()
    expect(updater.quitAndInstall).not.toHaveBeenCalled()
    expect(api.installUpdate().started).toBe(true)
    expect(api.installUpdate().started).toBe(false)
    await vi.runAllTimersAsync()
    expect(updater.quitAndInstall).toHaveBeenCalledExactlyOnceWith(false, true)
    updater.emit('error', new Error('Detalhe interno'))
    expect(api.getUpdateStatus()).toMatchObject({
      state: 'error', percent: null, message: expect.stringContaining('Não foi possível instalar')
    })
    expect((await api.checkForUpdates()).state).toBe('available')
  })

  it('trata rejeição da consulta sem publicar dados do provedor', async () => {
    vi.mocked(updater.checkForUpdates).mockRejectedValueOnce(new Error('Falha interna'))
    expect(await api.checkForUpdates()).toMatchObject({
      state: 'error', message: 'Não foi possível verificar atualizações.'
    })
    expect((await api.checkForUpdates()).state).toBe('available')
  })
})
