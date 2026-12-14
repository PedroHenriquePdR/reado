// Importing the real Node entry point can start an installer in every Vitest
// worker. Database tests should fail loudly on unexpected desktop access.
// Tests exercising a desktop boundary provide their own vi.mock('electron').
function unavailable(name: string): object {
  return new Proxy({}, {
    get(_target, key) {
      throw new Error(`Electron desativado no Vitest: ${name}.${String(key)}`)
    }
  })
}

export const app = unavailable('app')
export const dialog = unavailable('dialog')
export const shell = unavailable('shell')
