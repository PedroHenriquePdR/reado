import { en } from './en'
import { ptBR } from './pt-BR'

/**
 * Translation for the renderer and the main process. Catalogs live in this
 * folder; pt-BR is the source of truth and the fallback for missing keys.
 */

export type Language = 'pt-BR' | 'en'
export type LanguageSetting = 'system' | Language

export interface PluralText {
  one: string
  other: string
}

type Messages = typeof ptBR

type Widen<T> = T extends string
  ? string
  : T extends PluralText
    ? PluralText
    : { [K in keyof T]?: Widen<T[K]> }

/** Shape every other catalog follows (all keys optional). */
export type Catalog = Widen<Messages>

type Leaves<T, P extends string = ''> = {
  [K in keyof T & string]: T[K] extends string | PluralText ? `${P}${K}` : Leaves<T[K], `${P}${K}.`>
}[keyof T & string]

/** Every key of the pt-BR catalog, e.g. 'history.undone'. */
export type MessageKey = Leaves<Messages>

export type Params = Record<string, string | number>

export interface Translator {
  language: Language
  /** Text for a known key. `count` in params picks the plural form. */
  (key: MessageKey, params?: Params): string
  /** For keys built at runtime (e.g. from an error code); `fallback` when absent. */
  dynamic: (key: string, params?: Params, fallback?: string) => string
}

const CATALOGS: Record<Language, Catalog> = { 'pt-BR': ptBR, en }

function lookup(catalog: Catalog, key: string): string | PluralText | undefined {
  let node: unknown = catalog
  for (const part of key.split('.')) {
    if (node === null || typeof node !== 'object') return undefined
    node = (node as Record<string, unknown>)[part]
  }
  if (typeof node === 'string') return node
  if (
    node !== null &&
    typeof node === 'object' &&
    typeof (node as PluralText).one === 'string' &&
    typeof (node as PluralText).other === 'string'
  ) {
    return node as PluralText
  }
  return undefined
}

function render(entry: string | PluralText, params: Params | undefined): string {
  // pt-BR and en: singular only for exactly 1 ("0 tarefas", "0 tasks").
  // (CLDR puts 0 in pt's "one" category, which reads wrong in the UI.)
  const template =
    typeof entry === 'string' ? entry : Number(params?.count ?? 1) === 1 ? entry.one : entry.other
  if (!params) return template
  return template.replace(/\{(\w+)\}/g, (match, name: string) =>
    params[name] === undefined ? match : String(params[name])
  )
}

/** 'system' follows the OS locale: Portuguese → pt-BR, anything else → en. */
export function resolveLanguage(setting: LanguageSetting, systemLocale: string): Language {
  if (setting === 'pt-BR' || setting === 'en') return setting
  return systemLocale.toLowerCase().startsWith('pt') ? 'pt-BR' : 'en'
}

export function isLanguage(value: unknown): value is Language {
  return value === 'pt-BR' || value === 'en'
}

export function createTranslator(language: Language): Translator {
  return createTranslatorFrom(language, CATALOGS)
}

/** The same with other catalogs: tests check the pt-BR fallback with a partial one. */
export function createTranslatorFrom(language: Language, catalogs: Record<Language, Catalog>): Translator {
  const find = (key: string): string | PluralText | undefined =>
    lookup(catalogs[language], key) ?? lookup(catalogs['pt-BR'], key)

  const translate = ((key: MessageKey, params?: Params) => {
    const entry = find(key)
    return entry === undefined ? key : render(entry, params)
  }) as Translator
  translate.language = language
  translate.dynamic = (key, params, fallback) => {
    const entry = find(key)
    if (entry !== undefined) return render(entry, params)
    return fallback ?? key
  }
  return translate
}
