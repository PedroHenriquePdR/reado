import { useEffect, useRef, useState, type RefObject } from 'react'
import type { AppSettings } from '@shared/types'

/** Re-renders on an interval so relative dates (Hoje/Amanhã) stay correct. */
export function useNow(intervalMs = 60_000): Date {
  const [now, setNow] = useState(() => new Date())
  useEffect(() => {
    const timer = window.setInterval(() => setNow(new Date()), intervalMs)
    return () => window.clearInterval(timer)
  }, [intervalMs])
  return now
}

/** Resolves the configured theme against the operating system preference. */
export function useResolvedTheme(theme: AppSettings['theme']): 'light' | 'dark' {
  const [systemDark, setSystemDark] = useState(() =>
    window.matchMedia('(prefers-color-scheme: dark)').matches
  )

  useEffect(() => {
    const media = window.matchMedia('(prefers-color-scheme: dark)')
    const onChange = (): void => setSystemDark(media.matches)
    media.addEventListener('change', onChange)
    return () => media.removeEventListener('change', onChange)
  }, [])

  if (theme === 'system') return systemDark ? 'dark' : 'light'
  return theme
}

/** Stable callback ref for autofocusing an input when a component opens. */
export function useAutoFocus<T extends HTMLElement>(active = true): RefObject<T | null> {
  const ref = useRef<T | null>(null)
  useEffect(() => {
    if (active) ref.current?.focus()
  }, [active])
  return ref
}
