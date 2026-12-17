import type { Rectangle } from 'electron'

export interface WindowState extends Rectangle {
  maximized: boolean
  minWidth: number
  minHeight: number
}

const clamp = (value: number, min: number, max: number) => Math.max(min, Math.min(value, max))
const integer = (value: unknown, fallback: number) =>
  typeof value === 'number' && Number.isFinite(value) ? Math.round(value) : fallback

function overlap(a: Rectangle, b: Rectangle): number {
  const width = Math.min(a.x + a.width, b.x + b.width) - Math.max(a.x, b.x)
  const height = Math.min(a.y + a.height, b.y + b.height) - Math.max(a.y, b.y)
  return Math.max(0, width) * Math.max(0, height)
}

/** Bounds and work areas are in device independent pixels. Keep negative
 * coordinates on a connected display. A removed display falls back to
 * the primary one, leaving the title bar and all four corners reachable. */
export function restoreBounds(raw: string | null, primary: Rectangle, areas: readonly Rectangle[]): WindowState {
  let saved: Partial<WindowState> = {}
  try {
    const parsed: unknown = raw && JSON.parse(raw)
    if (parsed && typeof parsed === 'object') saved = parsed
  } catch {
    // An interrupted write must not prevent opening the app.
  }
  const rect = {
    x: integer(saved.x, NaN),
    y: integer(saved.y, NaN),
    width: Math.max(600, integer(saved.width, 1240)),
    height: Math.max(480, integer(saved.height, 820))
  }
  let area = primary
  let largest = 0
  for (const work of [primary, ...areas]) {
    const covered = overlap(rect, work)
    if (covered > largest) {
      largest = covered
      area = work
    }
  }
  const width = Math.min(area.width, rect.width)
  const height = Math.min(area.height, rect.height)
  const dx = area.width - width
  const dy = area.height - height
  return {
    width, height,
    minWidth: Math.min(area.width, 600),
    minHeight: Math.min(area.height, 480),
    x: area.x + (largest ? clamp(rect.x - area.x, 0, dx) : Math.round(dx / 2)),
    y: area.y + (largest ? clamp(rect.y - area.y, 0, dy) : Math.round(dy / 2)),
    maximized: saved.maximized === true
  }
}

export function composerBounds(area: Rectangle): Rectangle {
  const width = Math.min(680, area.width)
  const height = Math.min(210, area.height)
  return {
    width, height,
    x: area.x + Math.round((area.width - width) / 2),
    y: area.y + Math.min(area.height - height, Math.round(area.height * 0.18))
  }
}
