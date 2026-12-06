import { badgeLabel } from '@shared/badge'

/**
 * The Windows overlay badge (plan E28a), drawn here because the main process
 * has no canvas: a red disc with the count, as a PNG data URL; null for 0.
 */
export function drawBadge(count: number): string | null {
  const label = badgeLabel(count)
  if (!label) return null
  const size = 32
  const canvas = document.createElement('canvas')
  canvas.width = size
  canvas.height = size
  const context = canvas.getContext('2d')
  if (!context) return null
  context.fillStyle = '#dc4c3e'
  context.beginPath()
  context.arc(size / 2, size / 2, size / 2, 0, Math.PI * 2)
  context.fill()
  context.fillStyle = '#ffffff'
  context.font = `bold ${label.length > 1 ? 16 : 20}px sans-serif`
  context.textAlign = 'center'
  context.textBaseline = 'middle'
  context.fillText(label, size / 2, size / 2 + 1)
  return canvas.toDataURL('image/png')
}
