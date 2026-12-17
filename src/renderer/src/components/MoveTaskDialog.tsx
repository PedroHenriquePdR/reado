import { Fragment, useId, useLayoutEffect, useMemo, useRef, useState, type RefObject } from 'react'
import { Check, Hash, Inbox, Plus, Rows3, UserRound } from 'lucide-react'
import { normalizeText } from '@shared/text'
import { LIMITS } from '@shared/limits'
import { colorVar } from '../lib/colors'
import { moveTargets, type MoveTarget } from '../lib/moveTargets'
import { useT } from '../lib/useT'
import { useAppStore } from '../store/appStore'
import { Dialog } from './Dialog'
import { Popover } from './Popover'
import styles from './MoveTaskDialog.module.css'

interface MoveTaskDialogProps {
  open: boolean
  onClose: () => void
  /** Where the task is now (marked in the list). */
  current: { projectId: string | null; sectionId: string | null }
  onChoose: (target: MoveTarget) => void
  /** A section moves to a project only (plan E25b): no Inbox, no sections. */
  projectsOnly?: boolean
  onCreate?: (name: string) => void
  /**
   * Opens next to this element, as the original's project field in the task
   * panel (plan E61): a popover with the search and the list, no title.
   */
  anchorRef?: RefObject<HTMLElement | null>
}

/** "Mover para…" with a search box (plan E11b); arrows and Enter choose. */
export function MoveTaskDialog({
  open,
  onClose,
  current,
  onChoose,
  projectsOnly = false,
  onCreate,
  anchorRef
}: MoveTaskDialogProps): React.JSX.Element | null {
  const t = useT()
  const projects = useAppStore((state) => state.projects)
  const sections = useAppStore((state) => state.sections)
  const [query, setQuery] = useState('')
  const [active, setActive] = useState<string>()
  const listId = useId()
  const list = useRef<HTMLUListElement>(null)

  useLayoutEffect(() => {
    if (!open) {
      setQuery('')
      setActive(undefined)
    }
  }, [open])
  const targets = useMemo(() => open
    ? moveTargets(projects, sections, query, t('moveDialog.inbox'), projectsOnly) : [],
    [open, projects, sections, query, t, projectsOnly])
  const colors = useMemo(() => new Map(projects.map(item => [item.id, colorVar(item.color)])), [projects])
  const name = projectsOnly ? t('moveDialog.sectionTitle') : t('moveDialog.title')
  const prompt = projectsOnly ? t('moveDialog.searchProject') : t('moveDialog.search')
  const isCurrent = (item: MoveTarget) =>
    item.projectId === current.projectId && item.sectionId === current.sectionId
  const needle = normalizeText(query.trim())
  const firstProject = targets.findIndex(item => item.kind === 'project')
  const preferred = targets.findIndex(item => needle ? normalizeText(item.label).includes(needle) : isCurrent(item))
  // Keep the identity of the browsed destination across refreshes. A
  // disappeared choice must not silently transfer Enter to its neighbour.
  const index = active === undefined ? Math.max(0, preferred) : targets.findIndex(item => item.key === active)
  const selected = targets[index]
  const create = onCreate && active === undefined && needle && !targets.length
  useLayoutEffect(() => {
    if (open && active === undefined && selected) setActive(selected.key)
  }, [active, open, selected])
  const choose = (item: MoveTarget) => {
    anchorRef?.current?.focus()
    onClose()
    onChoose(item)
  }
  useLayoutEffect(() => {
    if (!open || !selected) return
    list.current?.querySelector('[aria-selected="true"]')?.scrollIntoView({ block: 'nearest' })
  }, [open, selected])

  const content = (
    <>
      <div className={styles.search}>
        <input role="combobox" aria-expanded="true" aria-controls={listId}
          aria-activedescendant={selected ? listId + '-' + index : undefined}
          autoComplete="off" aria-autocomplete="list" spellCheck={false}
          value={query} maxLength={LIMITS.name} placeholder={prompt} aria-label={prompt}
          onChange={event => {
            setQuery(event.target.value)
            setActive(undefined)
          }}
          onKeyDown={event => {
            if (event.nativeEvent.isComposing) return
            const last = targets.length - 1
            const key = event.key
            if (key === 'Tab' && anchorRef?.current?.closest('[data-menu-root]')) {
              // This submenu has just one field and a suspended menu behind it.
              event.preventDefault()
            } else if (key === 'Enter') {
              event.preventDefault()
              if (event.repeat) return
              if (selected) choose(selected)
              else if (create) {
                onClose()
                onCreate(query.trim())
              }
            } else if (key === 'ArrowDown' || key === 'ArrowUp' || (!query && (key === 'Home' || key === 'End'))) {
              event.preventDefault()
              const next = key === 'Home' ? 0 : key === 'End' ? last
                : key === 'ArrowDown' ? Math.min(index + 1, last) : Math.max(index - 1, 0)
              if (targets[next]) setActive(targets[next].key)
            }
          }} />
      </div>
      <ul id={listId} ref={list} className={styles.list} role="listbox" aria-label={name}>
        {targets.map((target, i) => {
          const Icon = target.kind === 'inbox' ? Inbox : target.kind === 'section' ? Rows3 : Hash
          const current = isCurrent(target)
          const path = target.context ? target.context + ' / ' + target.label : target.label
          return (
            <Fragment key={target.key}>
              {i === firstProject && (
                <li role="presentation" className={styles.section}>
                  <UserRound size={18} aria-hidden />{t('sidebar.projects')}
                </li>
              )}
              <li id={listId + '-' + i} role="option" aria-selected={i === index}
                title={path} data-current={current || undefined} className={styles.option}
                style={{ paddingLeft: target.kind === 'inbox' ? 8 : 20 + target.depth * 12 }}
                onMouseMove={() => setActive(target.key)}
                onMouseDown={event => event.preventDefault()}
                onClick={() => choose(target)}>
                <Icon size={24} aria-hidden style={{ color: target.kind === 'project'
                  ? colors.get(target.projectId!) : 'var(--sidebar-heading)' }} />
                <span className={styles.label}>{target.label}</span>
                {target.context && <span className={styles.context}>{target.context}</span>}
                {current && <Check size={24} className={styles.check} aria-label={t('moveDialog.current')} />}
              </li>
            </Fragment>
          )
        })}
        {!targets.length && (
          <li role="presentation" className={styles.empty}>
            {projectsOnly ? t('moveDialog.emptyProject') : t('moveDialog.empty')}
          </li>
        )}
      </ul>
      {create && <button type="button" className={styles.create} onClick={() => {
        onClose()
        onCreate(query.trim())
      }}>
        <Plus size={24} aria-hidden />{t('quickAdd.picker.create', { name: query.trim() })}
      </button>}
    </>
  )

  return anchorRef ? (
    <Popover open={open} onClose={onClose} anchorRef={anchorRef}
      label={name} placement="picker" className={styles.dialog}>
      {content}
    </Popover>
  ) : (
    <Dialog open={open} onClose={onClose} label={name}
      overlayClassName={styles.overlay} className={styles.dialog}>
      {content}
    </Dialog>
  )
}
