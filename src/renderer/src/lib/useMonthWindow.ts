import { useLayoutEffect, useMemo, useRef, useState } from 'react'
import { parseDateKey } from '@shared/date'
import { monthGrid, weekDays } from './calendarGrid'

const RADIUS = 104
// Enough space for the day number and at least one task in a short window.
const MIN_HEIGHT = 47

/** Keep the scrollable surface bounded even at high zoom. The week containing
 * the first day of the selected month is offset zero. Rows have integral
 * heights so the header and all seven drop targets agree after scrolling. */
export function useMonthWindow(anchor: string, start: 0 | 1, active: boolean) {
  const viewport = useRef<HTMLDivElement>(null)
  const current = useRef(0)
  const [available, setAvailable] = useState(600)
  const height = Math.max(MIN_HEIGHT, Math.round(available / 6))
  const visible = Math.max(1, Math.floor((available + 3) / height))
  const [version, refresh] = useState(0)
  // A scroll position is relative to one navigation target. Reset it
  // during render, before the caller computes the range for recurring
  // tasks. Even one stale render can put every visible day outside 1000–9999.
  const origin = [anchor, start, active, version].join(':')
  const [position, setPosition] = useState({ origin, offset: 0, center: 0, partial: false })
  const { offset: top, center, partial } = position.origin === origin
    ? position : { offset: 0, center: 0, partial: false }
  const month = anchor.slice(0, 7) + '-01'
  const [min, december, last] = useMemo(() => {
    const first = (day: string) => parseDateKey(weekDays(day, start)[0]).getTime()
    const distance = (day: string) => Math.round((first(day) - first(month)) / 604800000)
    return [distance('1000-01-01'), distance('9999-12-01'), distance('9999-12-31')]
  }, [month, start])
  // Do not snap back to Dec 1 if the viewport cannot show the last week.
  const max = Math.max(december, last - visible + 1)
  const offset = Math.min(top, max)
  useLayoutEffect(() => { current.current = offset }, [offset])
  const low = Math.max(center - RADIUS, min)
  const high = Math.min(center + RADIUS, max)
  const weeks = useMemo(() => {
    const date = parseDateKey(month)
    return monthGrid(date.getFullYear(), date.getMonth(), start, offset, partial ? 7 : 6)
  }, [month, start, offset, partial])

  useLayoutEffect(() => {
    const box = viewport.current
    if (!box || !active) return
    const measure = () => setAvailable(box.clientHeight)
    const observer = new ResizeObserver(measure)
    observer.observe(box)
    measure()
    return () => observer.disconnect()
  }, [active])

  // Reveal the complete row by whole weeks. Otherwise scrollend could
  // hide the focused day or task again as soon as it comes into view.
  const revealRow = (target: Element) => {
    const box = viewport.current
    const cell = target.closest('[data-day]')
    if (!box || !cell || !box.contains(cell)) return
    const row = cell.getBoundingClientRect()
    const frame = box.getBoundingClientRect()
    const gap = Math.max(0, row.bottom - frame.bottom) - Math.max(0, frame.top - row.top)
    if (Math.abs(gap) > 3) box.scrollTop += Math.sign(gap) * Math.ceil(Math.abs(gap) / height) * height
  }

  // Preserve the first visible week on resize. Offset itself changes during
  // scrolling and should never restart a gesture.
  useLayoutEffect(() => {
    const box = viewport.current
    if (!box || !active) return
    const place = (value: number, nextCenter = center) => {
      box.scrollTop = (value - low) * height
      setPosition({ origin, offset: value, center: nextCenter, partial: false })
    }
    place(current.current)
    const scroll = () => {
      const top = box.scrollTop
      const value = Math.min(high, low + Math.floor(top / height))
      const partial = value < high && top % height !== 0
      setPosition(prev => prev.origin === origin && prev.offset === value && prev.partial === partial
        ? prev : { origin, offset: value, center, partial })
    }
    const snap = () => {
      const value = Math.min(high, low + Math.round(box.scrollTop / height))
      place(value, Math.abs(value - center) > RADIUS / 2 ? value : center)
    }
    box.addEventListener('scroll', scroll)
    box.addEventListener('scrollend', snap)
    return () => {
      box.removeEventListener('scroll', scroll)
      box.removeEventListener('scrollend', snap)
    }
  }, [active, height, center, low, high, origin])

  useLayoutEffect(() => {
    if (document.activeElement) revealRow(document.activeElement)
  }, [active, available, height])

  return {
    viewport, weeks, height, offset, revealRow,
    before: (offset - low) * height,
    after: Math.max(0, high - offset - Number(partial)) * height + 4,
    reset: () => refresh(value => value + 1)
  }
}
