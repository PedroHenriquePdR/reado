import { z } from 'zod'

/** The legacy task key can include both a task id and a timestamp. If the
 * original values cannot cross the IPC boundary, page by a local reference. */
export const completionKey = z.object({
  id: z.string().min(1).max(512),
  completedAt: z.string().max(128).refine(value => Number.isFinite(Date.parse(value)))
}).strict()
