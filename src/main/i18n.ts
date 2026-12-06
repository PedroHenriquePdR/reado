import { app } from 'electron'
import {
  createTranslator,
  isLanguage,
  resolveLanguage,
  type Language,
  type Translator
} from '@shared/i18n'
import type { AppSnapshot } from '@shared/types'
import { getSettings } from './db/settings'

/**
 * READO_LANGUAGE (pt-BR | en) forces the interface language regardless of
 * the setting and the OS; the E2E suite uses it so texts are stable on any
 * machine.
 */
export function languageOverride(): Language | null {
  const value = process.env.READO_LANGUAGE
  return isLanguage(value) ? value : null
}

export function currentLocale(): AppSnapshot['locale'] {
  return { system: app.getLocale(), override: languageOverride() }
}

/** Language of texts produced by the main process (tray, dialogs, notifications). */
export function mainLanguage(): Language {
  return languageOverride() ?? resolveLanguage(getSettings().language, app.getLocale())
}

export function mainT(): Translator {
  return createTranslator(mainLanguage())
}

/**
 * Before the database opens (a newer database, plan E27c2) the setting
 * cannot be read: the override, else the system's language.
 */
export function bootT(): Translator {
  return createTranslator(languageOverride() ?? resolveLanguage('system', app.getLocale()))
}
