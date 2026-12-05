import {
  createTranslator,
  resolveLanguage,
  type Language,
  type LanguageSetting,
  type Translator
} from '@shared/i18n'
import type { AppSnapshot } from '@shared/types'

const translators = new Map<Language, Translator>()

/** READO_LANGUAGE override, else the setting ('system' follows the OS). */
export function languageFor(setting: LanguageSetting, locale: AppSnapshot['locale']): Language {
  return locale.override ?? resolveLanguage(setting, locale.system)
}

export function translatorFor(
  setting: LanguageSetting,
  locale: AppSnapshot['locale']
): Translator {
  const language = languageFor(setting, locale)
  let translator = translators.get(language)
  if (!translator) {
    translator = createTranslator(language)
    translators.set(language, translator)
  }
  return translator
}
