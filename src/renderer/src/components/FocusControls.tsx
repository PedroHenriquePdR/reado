import {
  useCallback, useEffect, useId, useLayoutEffect, useRef, useState, type KeyboardEvent, type RefObject
} from 'react'
import { Pause, Play, Square, Timer } from 'lucide-react'
import { startFocusCommand, type ActiveFocus } from '@shared/focus'
import { taskDisplayContent } from '@shared/postpone'
import type { Task } from '@shared/types'
import { useT } from '../lib/useT'
import { restoreFocus } from '../lib/restoreFocus'
import { formatDuration } from '../lib/duration'
import { useAppStore } from '../store/appStore'
import { refreshFocus, submitFocus, useFocusStore } from '../store/focusStore'
import styles from './FocusControls.module.css'

export function focusTime(ms: number): string {
  const seconds = Math.floor(ms / 1000)
  return [Math.floor(seconds / 3600), Math.floor(seconds / 60) % 60, seconds % 60]
    .map(n => String(n).padStart(2, '0')).join(':')
}

function SessionTime({ active, valueId }: { active: ActiveFocus; valueId?: string }) {
  const t = useT()
  const sampled = useFocusStore(state => state.sampledAt)
  const [, paint] = useState(0)
  useEffect(() => {
    if (active.state !== 'running') return
    let timer: number
    const schedule = () => {
      const elapsed = active.elapsedMs + performance.now() - sampled
      timer = window.setTimeout(() => {
        paint(performance.now())
        schedule()
      }, 1000 - Math.floor(elapsed) % 1000)
    }
    schedule()
    return () => clearTimeout(timer)
  }, [active, sampled])
  const extra = active.state === 'running' ? Math.max(0, performance.now() - sampled) : 0
  return <span role="timer" aria-live="off" aria-label={t('focusTime.clock')} className={styles.timer}>
    <span id={valueId}>{focusTime(active.elapsedMs + extra)}</span>
  </span>
}

/** A click may follow a remote state change while Space or the pointer
 * is held down. A fresh action needs a fresh press. Programmatic clicks
 * from assistive technology can also arrive without any preceding event. */
function usePress(identity: string, activate: () => void) {
  const pressed = useRef<string | null>(null)
  const reset = () => { pressed.current = null }
  return {
    onPointerDown: () => { pressed.current = identity },
    onPointerCancel: reset,
    onKeyDown: (event: KeyboardEvent<HTMLButtonElement>) => {
      if (event.key !== 'Enter' && event.key !== ' ') return
      if (event.repeat) event.preventDefault()
      else pressed.current = identity
    },
    onClick: () => {
      const same = pressed.current === null || pressed.current === identity
      reset()
      if (same) activate()
    }
  }
}

/** One path back to a running or paused task after its details close. */
export function FocusShortcut({ fallback }: { fallback: RefObject<HTMLButtonElement | null> }) {
  const t = useT()
  const active = useFocusStore(state => state.status?.active)
  const task = useAppStore(state => active ? state.tasks.find(candidate => candidate.id === active.taskId) : null)
  const open = useAppStore(state => state.openTask)
  const selected = useAppStore(state => state.selectedTaskId)
  const opened = useRef<HTMLButtonElement | null>(null)
  const shortcut = useRef<HTMLButtonElement | null>(null)
  const clockId = useId()
  const target = useCallback((node: HTMLButtonElement | null) => {
    shortcut.current = node
    if (!node) return
    return () => {
      if (document.activeElement === node) fallback.current?.focus()
      shortcut.current = null
    }
  }, [fallback])
  useEffect(() => {
    if (selected || !opened.current) return
    const previous = opened.current
    opened.current = null
    const timer = window.setTimeout(() => {
      // The session may have ended or the sidebar may have collapsed
      // while the details were open.
      restoreFocus(previous.isConnected ? previous : fallback.current)
    }, 0)
    return () => clearTimeout(timer)
  }, [selected, fallback])
  const show = usePress(active?.id ?? '', () => {
    if (!task) return
    opened.current = shortcut.current
    open(task.id)
  })
  if (!active || !task) return null
  const label = t('focusTime.showTask', {
    state: t(`focusTime.${active.state}`), task: taskDisplayContent(task.content)
  })
  // Keep the action's name stable. The timer describes it without renaming
  // the button every second or making each tick a live announcement.
  return <div className={styles.shortcut}>
    <button ref={target} type="button" className={styles.shortcutAction} aria-describedby={clockId} {...show}>
      {active.state === 'running' ? <Timer size={15} aria-hidden /> : <Pause size={15} aria-hidden />}
      <span className={styles.name}>{label}</span>
    </button>
    <SessionTime active={active} valueId={clockId} />
  </div>
}

export function FocusControls({ task, fallback }: { task: Task; fallback: RefObject<HTMLButtonElement | null> }) {
  const t = useT()
  const { status, pending, unavailable } = useFocusStore()
  const active = status?.active
  const primary = useRef<HTMLButtonElement>(null)
  const finish = useRef<HTMLButtonElement>(null)
  const retry = useRef<HTMLButtonElement>(null)
  const group = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => {
    const node = group.current
    return () => {
      if (node?.contains(document.activeElement) && !node.closest('[inert]')) fallback.current?.focus()
    }
  }, [fallback, status !== null || unavailable])
  // Transfer focus before the browser blurs a button hidden by a reply
  // or a remote event. Leave every editor and overlaid dialog alone.
  useLayoutEffect(() => useFocusStore.subscribe(({ status, unavailable }) => {
    const node = group.current
    if (!node || node.closest('[inert]') || !node.contains(document.activeElement)) return
    if (status?.active && status.active.taskId !== task.id) node.focus()
    else if ((finish.current === document.activeElement && !status?.active) ||
      (retry.current === document.activeElement && !unavailable)) (primary.current ?? node).focus()
  }), [task.id])

  const current = active?.taskId === task.id ? active : null
  const running = current?.state === 'running'
  const title = current ? t(`focusTime.${current.state}`) : t('focusTime.title')
  const action = running ? 'pause' : 'resume'
  const estimate = current && formatDuration(current.estimateAmount, current.estimateUnit)

  const command = current ? { action, id: current.id, revision: current.revision } as const
    : status && startFocusCommand(task, status.slot)
  const toggle = usePress(JSON.stringify([command, !!pending]), () => {
    if (command && !pending) void submitFocus(command)
  })
  const end = usePress(JSON.stringify([current?.id, current?.revision, !!pending]), () => {
    if (current && !pending) void submitFocus({ action: 'finish', id: current.id, revision: current.revision })
  })

  if (task.isCompleted || task.archivedAt || (!status && !unavailable)) return null
  return <div ref={group} tabIndex={-1} className={styles.controls} role="group" aria-label={t('focusTime.title')}>
    {unavailable && <p className={styles.warning} role="status">{t('focusTime.unavailable')}
      {' '}<button type="button" ref={retry} className={styles.retry} onClick={() => void refreshFocus()}>{t('focusTime.retry')}</button>
    </p>}
    {active && !current ? <p className={styles.hint}>{t('focusTime.other')}</p> : status && <>
      <div className={styles.heading}>
        <span role="status">{title}</span>
        {current && <SessionTime active={current} />}
      </div>
      {current && <p className={styles.hint}>
        {estimate ? t('focusTime.sessionEstimate') + ' · ' + estimate : t('focusTime.noEstimate')}
      </p>}
      <div className={styles.buttons}>
        <button type="button" ref={primary} aria-disabled={!!pending || undefined} {...toggle}>
          {running ? <Pause size={15} aria-hidden /> : <Play size={15} aria-hidden />}
          {current ? t(`focusTime.${action}`) : t('focusTime.start')}
        </button>
        <button type="button" ref={finish} hidden={!current} aria-disabled={!!pending || undefined} {...end}>
          <Square size={14} aria-hidden />{t('focusTime.finish')}
        </button>
      </div>
      {current?.savePending && <p role="status" className={styles.warning}>{t('focusTime.pending')}</p>}
    </>}
  </div>
}
