import { randomBytes } from 'node:crypto'

/**
 * Buttons of a reminder notification, as in the original app (plan E21c):
 * complete the task, snooze 30 min, snooze 3 h, or tomorrow at 9:00.
 * macOS shows them as notification actions; Windows as toast buttons that
 * open `reado://reminder-action/<token>/<action>`; Linux has only the click.
 */
export const REMINDER_ACTIONS = ['complete', 'snooze30', 'snooze3h', 'tomorrow9'] as const
export type ReminderAction = (typeof REMINDER_ACTIONS)[number]

export const ACTION_PROTOCOL = 'reado'
const TOKEN_TTL_MS = 24 * 3_600_000

/** When a snoozed reminder goes off again (local time). */
export function snoozeUntil(action: Exclude<ReminderAction, 'complete'>, now: Date): Date {
  if (action === 'snooze30') return new Date(now.getTime() + 30 * 60_000)
  if (action === 'snooze3h') return new Date(now.getTime() + 3 * 3_600_000)
  return new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1, 9, 0, 0, 0)
}

export interface ActionTarget {
  reminderId: string
  taskId: string
}

/**
 * Single-use tokens that stand for a reminder in a deep link: the link
 * carries no ids, and a token works once, for 24 h, in this run of the app.
 */
export function createActionTokens(random: () => string = () => randomBytes(16).toString('hex')): {
  issue: (target: ActionTarget, now?: Date) => string
  consume: (token: string, now?: Date) => ActionTarget | null
} {
  const tokens = new Map<string, ActionTarget & { expires: number }>()
  const prune = (now: number): void => {
    for (const [token, entry] of tokens) if (entry.expires < now) tokens.delete(token)
  }
  return {
    issue: (target, now = new Date()) => {
      prune(now.getTime())
      const token = random()
      tokens.set(token, { ...target, expires: now.getTime() + TOKEN_TTL_MS })
      return token
    },
    consume: (token, now = new Date()) => {
      const entry = tokens.get(token)
      tokens.delete(token)
      if (!entry || entry.expires < now.getTime()) return null
      return { reminderId: entry.reminderId, taskId: entry.taskId }
    }
  }
}

/** `reado://reminder-action/<token>/<action>`, or null for anything else. */
export function parseReminderActionUrl(url: string): { token: string; action: ReminderAction } | null {
  const match = /^reado:\/\/reminder-action\/([A-Za-z0-9_-]{1,128})\/([A-Za-z0-9]+)\/?$/.exec(url)
  if (!match) return null
  const action = match[2] as ReminderAction
  return REMINDER_ACTIONS.includes(action) ? { token: match[1], action } : null
}

function escapeXml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;')
}

/** Windows toast with the action buttons (protocol activation). */
export function windowsToastXml(input: {
  title: string
  body: string
  token: string
  taskId: string
  labels: Record<ReminderAction, string>
}): string {
  const actions = REMINDER_ACTIONS.map(
    (action) =>
      `<action content="${escapeXml(input.labels[action])}" arguments="${ACTION_PROTOCOL}://reminder-action/${input.token}/${action}" activationType="protocol"/>`
  ).join('')
  return (
    `<toast launch="${ACTION_PROTOCOL}://task/${escapeXml(input.taskId)}" activationType="protocol">` +
    `<visual><binding template="ToastGeneric"><text>${escapeXml(input.title)}</text><text>${escapeXml(input.body)}</text></binding></visual>` +
    `<actions>${actions}</actions></toast>`
  )
}
