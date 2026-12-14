import { useId, type KeyboardEvent, type ReactNode } from 'react'
import { Check, Monitor } from 'lucide-react'
import { THEME_PALETTES } from '@shared/types'
import { useT } from '../lib/useT'
import { useAppStore } from '../store/appStore'
import styles from './ThemeSettings.module.css'

interface ChoicesProps<T extends string> {
  title: string
  options: readonly T[]
  selected: T
  select: (value: T) => void
  preview?: boolean
  children: (value: T, selected: boolean) => ReactNode
}

/** One Tab stop per group. Move focus immediately, but only mark a saved choice. */
function Choices<T extends string>({ title, options, selected, select, preview, children }: ChoicesProps<T>) {
  const label = useId()
  const move = (event: KeyboardEvent<HTMLButtonElement>, index: number) => {
    if (event.altKey || event.ctrlKey || event.metaKey) return
    let next: number
    switch (event.key) {
      case 'Home': next = 0; break
      case 'End': next = options.length - 1; break
      case 'ArrowRight':
      case 'ArrowDown': next = (index + 1) % options.length; break
      case 'ArrowLeft':
      case 'ArrowUp': next = (index + options.length - 1) % options.length; break
      default: return
    }
    event.preventDefault()
    event.stopPropagation()
    const target = event.currentTarget.parentElement?.querySelectorAll<HTMLButtonElement>('[role="radio"]')[next]
    target?.focus({ preventScroll: true })
    target?.scrollIntoView({ block: 'nearest', inline: 'nearest' })
    select(options[next])
  }

  return (
    <>
      <h3 id={label} className={styles.label}>{title}</h3>
      <div className={preview ? styles.samples : styles.modes} role="radiogroup" aria-labelledby={label}>
        {options.map((option, index) => (
          <button
            key={option}
            type="button"
            role="radio"
            aria-checked={selected === option}
            tabIndex={selected === option ? 0 : -1}
            className={preview ? styles.sample : styles.mode}
            data-swatch={preview ? option : undefined}
            onClick={() => select(option)}
            onKeyDown={event => move(event, index)}
          >
            {children(option, selected === option)}
          </button>
        ))}
      </div>
    </>
  )
}

export function ThemeSettings(): React.JSX.Element {
  const t = useT()
  const { theme, themePalette } = useAppStore(state => state.settings)
  const update = useAppStore(state => state.updateSettings)
  return (
    <div className={styles.theme}>
      <span>{t('preferencesDialog.themeHint')}</span>
      <span className={styles.local}>
        <Monitor size={16} aria-hidden />
        {t('preferencesDialog.themeLocal')}
      </span>
      <Choices
        title={t('preferencesDialog.appearance')}
        options={['light', 'dark', 'system'] as const}
        selected={theme}
        select={theme => void update({ theme })}
      >
        {mode => t(`preferencesDialog.${mode}`)}
      </Choices>
      <Choices
        title={t('preferencesDialog.themes')}
        options={THEME_PALETTES}
        selected={themePalette}
        select={themePalette => void update({ themePalette })}
        preview
      >
        {(id, checked) => (
          <>
            <span className={styles.nav} aria-hidden="true">
              <span /><span /><span /><span />
            </span>
            <span className={styles.page}>
              <span className={styles.top}>
                <span>{t(`preferencesDialog.palettes.${id}`)}</span>
                {checked && <Check size={24} strokeWidth={1.8} aria-hidden />}
              </span>
              <span className={styles.lines} aria-hidden="true"><span /><span /></span>
            </span>
          </>
        )}
      </Choices>
    </div>
  )
}
