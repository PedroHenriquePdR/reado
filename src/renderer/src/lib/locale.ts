import { createTranslator, type Language, type Translator } from '@shared/i18n'

/**
 * The interface language for code outside React (formatters, selectors)
 * (plan E27c2). The App sets it before rendering, from the setting.
 */
let language: Language = 'pt-BR'
const translators = new Map<Language, Translator>()

export function setUiLanguage(next: Language): void {
  language = next
}

export function uiLanguage(): Language {
  return language
}

/** The Intl locale of the interface language. */
export function intlLocale(): string {
  return language === 'en' ? 'en-US' : 'pt-BR'
}

/** The translator of the interface language, for code outside React. */
export function uiT(): Translator {
  let translator = translators.get(language)
  if (!translator) {
    translator = createTranslator(language)
    translators.set(language, translator)
  }
  return translator
}
