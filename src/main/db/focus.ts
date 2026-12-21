import { randomUUID } from 'node:crypto'
import type Database from 'better-sqlite3'
import { formatDateKey } from '@shared/date'
import { AppError } from '@shared/errors'
import type { FocusCommand, FocusStatus } from '@shared/focus'
import { effectiveDatetime } from '@shared/floating-time'
import { getSqlite } from './database'
import { sessionDays, validFocusRow, type FocusRow } from './focus-row'

type Connection = Database.Database
type Sample = { tick: number; wall: number }
type Anchor = Sample & Pick<FocusRow, 'id' | 'revision'> & { savePending?: boolean; stoppedAt?: Sample }
const anchors = new WeakMap<Connection, Anchor>()
const slots = new WeakMap<Connection, number>()
let serial = 0

export function invalidateFocusSlot(db: Connection): void {
  anchors.delete(db)
  slots.set(db, (slots.get(db) ?? 0) + 1)
}

function sample(): Sample {
  return { tick: Math.floor(performance.now()), wall: Date.now() }
}

function current(db: Connection): FocusRow | undefined {
  return db.prepare('SELECT * FROM focus_sessions WHERE ended_at IS NULL').get() as FocusRow | undefined
}

/** A local day can be shorter or longer than 24 hours. Only the monotonic
 * clock determines the total. Wall time only places the slices on the calendar. */
export function measureFocus(db: Connection, row: FocusRow, now = sample()): FocusRow {
  const base = anchors.get(db)
  if (row.state !== 'running' || base?.id !== row.id || base.revision !== row.revision) return row
  // A failed suspend write must still stop the clock immediately.
  if (base.stoppedAt) now = base.stoppedAt
  const delta = Math.max(0, now.tick - base.tick)
  const days = sessionDays(row)
  const end = base.wall + delta
  for (let cursor = base.wall; cursor < end;) {
    const local = new Date(cursor)
    const key = formatDateKey(local)
    const next = Math.min(end, local.setHours(24, 0, 0, 0))
    days.set(key, (days.get(key) ?? 0) + next - cursor)
    cursor = next
  }
  return {
    ...row, measured_at: new Date(now.wall).toISOString(),
    ...(base.stoppedAt ? { state: 'paused' as const, revision: row.revision + 1 } : {}),
    elapsed_ms: row.elapsed_ms + delta, elapsed_by_day: JSON.stringify([...days])
  }
}

export function readFocus(): FocusStatus {
  const db = getSqlite()
  const stored = current(db)
  return status(db, stored && measureFocus(db, stored))
}

function status(db: Connection, row?: FocusRow): FocusStatus {
  return {
    serial: ++serial, slot: slots.get(db) ?? 0,
    active: row && row.state !== 'finished' ? {
      id: row.id, taskId: row.task_id, state: row.state, revision: row.revision,
      savePending: Boolean(anchors.get(db)?.savePending),
      elapsedMs: row.elapsed_ms, estimateAmount: row.estimate_amount, estimateUnit: row.estimate_unit
    } : null
  }
}

function eligible(db: Connection, id: string) {
  return db.prepare(`SELECT updated_at AS updatedAt, due_date AS dueDate, due_datetime AS dueDatetime, due_local_time AS dueLocalTime,
      due_timezone AS dueTimezone, duration_amount AS amount, duration_unit AS unit
    FROM tasks WHERE id = ? AND deleted_at IS NULL AND archived_at IS NULL AND is_completed = 0`)
    .get(id) as {
      updatedAt: string; dueDate: string | null; dueDatetime: string | null; dueLocalTime: string | null; dueTimezone: string | null
      amount: number | null; unit: FocusRow['estimate_unit']
    } | undefined
}

/** Use insertion order even when two advances have identical timestamps or
 * the system clock was set back. An undo removes exactly its own row. */
function occurrence(db: Connection, taskId: string): string {
  const last = db.prepare('SELECT id FROM task_completions WHERE task_id = ? ORDER BY rowid DESC LIMIT 1')
    .get(taskId) as { id: string } | undefined
  return last?.id ?? ''
}

function start(db: Connection, input: Extract<FocusCommand, { action: 'start' }>, now: Sample): FocusRow {
  const { taskId, revision, expected } = input
  const task = eligible(db, taskId)
  const wall = new Date(now.wall)
  const time = wall.toISOString()
  if (!task) throw new AppError('focus.unavailable', 'Só é possível iniciar o foco em uma tarefa aberta.')
  if (revision !== (slots.get(db) ?? 0) || task.updatedAt !== expected.updatedAt ||
      task.dueDate !== expected.dueDate || effectiveDatetime(task) !== expected.dueDatetime ||
      task.amount !== expected.durationAmount || task.unit !== expected.durationUnit) stale()
  const row: FocusRow = {
    id: randomUUID(), task_id: taskId, occurrence: occurrence(db, taskId), completion_id: null,
    due_date: task.dueDate, due_datetime: effectiveDatetime(task),
    estimate_amount: task.amount, estimate_unit: task.unit,
    started_at: time, started_day: formatDateKey(wall), measured_at: time,
    elapsed_ms: 0, elapsed_by_day: '[]', state: 'running', ended_at: null, revision: 1
  }
  if (!validFocusRow(row)) throw new AppError('focus.unavailable', 'Confira a data e a duração da tarefa.')
  db.prepare(`INSERT INTO focus_sessions
    (id, task_id, occurrence, completion_id, due_date, due_datetime, estimate_amount, estimate_unit,
      started_at, started_day, measured_at, elapsed_ms, elapsed_by_day, state, ended_at, revision)
    VALUES (@id, @task_id, @occurrence, @completion_id, @due_date, @due_datetime, @estimate_amount, @estimate_unit,
      @started_at, @started_day, @measured_at, @elapsed_ms, @elapsed_by_day, @state, @ended_at, @revision)`).run(row)
  return row
}

function stale(): never {
  throw new AppError('focus.stale', 'A sessão de foco mudou. Confira o estado atual.')
}

function save(db: Connection, row: FocusRow, state: FocusRow['state'], now: Sample): FocusRow {
  const measured = measureFocus(db, row, now)
  const value = {
    ...measured, state, revision: row.revision + Number(row.state !== state),
    ended_at: state === 'finished' ? new Date(now.wall).toISOString() : null
  }
  const result = db.prepare(`UPDATE focus_sessions SET measured_at = @measured_at, elapsed_ms = @elapsed_ms,
    elapsed_by_day = @elapsed_by_day, state = @state, revision = @revision, ended_at = @ended_at
    WHERE id = @id AND revision = @expected AND ended_at IS NULL`).run({ ...value, expected: row.revision })
  if (!result.changes) stale()
  return value
}

/** One synchronous command, one commit. Never advance the in-memory clock
 * until SQLite commits. The revision protects a pause/resume/pause ABA. */
export function changeFocus(input: FocusCommand): FocusStatus {
  const db = getSqlite()
  // Materialize a pending pause before accepting the displayed revision.
  if (anchors.get(db)?.stoppedAt) checkpointFocus(true)
  const now = sample()
  const result = db.transaction(() => {
    const open = current(db)
    if (input.action === 'start') {
      if (open) throw new AppError('focus.busy', 'Encerre a sessão de foco atual antes de iniciar outra.')
      return start(db, input, now)
    }
    if (!open || open.id !== input.id || open.revision !== input.revision) return stale()
    if (input.action === 'pause' && open.state !== 'running') return stale()
    if (input.action === 'resume' && open.state !== 'paused') return stale()
    return save(db, open, input.action === 'pause' ? 'paused' : input.action === 'resume' ? 'running' : 'finished', now)
  }).immediate()
  if (input.action === 'start') invalidateFocusSlot(db)
  if (result.state === 'running') anchors.set(db, { ...now, id: result.id, revision: result.revision })
  else anchors.delete(db)
  return status(db, result)
}

/** Recover only the last committed sample. Never infer work from time offline. */
export function recoverFocus(db: Connection): void {
  anchors.delete(db)
  db.prepare("UPDATE focus_sessions SET state = 'paused', revision = revision + 1 WHERE ended_at IS NULL AND state = 'running'").run()
}

export function checkpointFocus(pause = false): FocusStatus | null {
  const db = getSqlite()
  const now = sample()
  const base = anchors.get(db)
  const stop = pause || !!base?.stoppedAt
  try {
    const row = current(db)
    if (!row || row.state !== 'running') return null
    const next = save(db, row, stop ? 'paused' : 'running', now)
    if (stop) anchors.delete(db)
    else anchors.set(db, { ...now, id: next.id, revision: next.revision })
    return status(db, next)
  } catch (error) {
    if (base) {
      base.savePending = true
      if (pause) base.stoppedAt ??= now
    }
    throw error
  }
}

/** Called inside the task or history transaction. A rollback leaves the
 * anchor intact. A committed finish can never match it on the next read. */
export function reconcileFocus(db: Connection): void {
  const open = current(db)
  if (open && (!eligible(db, open.task_id) || occurrence(db, open.task_id) !== open.occurrence)) {
    save(db, open, 'finished', sample())
  }
}

export function finishForCompletion(taskId: string): string[] {
  const db = getSqlite()
  const open = current(db)
  if (open?.task_id === taskId) save(db, open, 'finished', sample())
  return (db.prepare(`SELECT id FROM focus_sessions
    WHERE task_id = ? AND occurrence = ? AND completion_id IS NULL`)
    .all(taskId, occurrence(db, taskId)) as { id: string }[]).map(row => row.id)
}
