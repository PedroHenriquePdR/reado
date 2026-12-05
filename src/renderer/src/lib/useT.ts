import type { Translator } from '@shared/i18n'
import { useAppStore } from '../store/appStore'
import { translatorFor } from './i18n'

/** Translator for the current interface language; re-renders when it changes. */
export function useT(): Translator {
  const setting = useAppStore((state) => state.settings.language)
  const locale = useAppStore((state) => state.locale)
  return translatorFor(setting, locale)
}
