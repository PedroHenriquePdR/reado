import type { DesktopApi } from '@shared/api'

declare global {
  interface Window {
    rea: DesktopApi
  }
}

export {}
