import { useEffect, useId, useMemo, useState, type RefObject } from 'react'
import clsx from 'clsx'
import { Check, Hash, Inbox, Rows3 } from 'lucide-react'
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
  anchorRef
}: MoveTaskDialogProps): React.JSX.Element | null {
  const t = useT()
  const projects = useAppStore((state) => state.projects)
  const sections = useAppStore((state) => state.sections)
  const [query, setQuery] = useState('')
  const [active, setActive] = useState(0)
  const titleId = useId()
  const listId = useId()

  useEffect(() => {
    if (!open) return
    setQuery('')
    setActive(0)
  }, [open])

  const targets = useMemo(
    () =>
      moveTargets(projects, sections, query, t('moveDialog.inbox')).filter(
        (target) => !projectsOnly || (target.kind === 'project' && target.projectId !== null)
      ),
    [projects, sections, query, t, projectsOnly]
  )
  useEffect(() => setActive(0), [query])

  const choose = (target: MoveTarget | undefined): void => {
    if (!target) return
    onClose()
    onChoose(target)
  }
  const isCurrent = (target: MoveTarget): boolean =>
    target.projectId === current.projectId && target.sectionId === current.sectionId

  const content = (
    <>
      <input
        className={styles.search}
        value={query}
        onChange={(event) => setQuery(event.target.value)}
        onKeyDown={(event) => {
          if (event.key === 'ArrowDown') {
            event.preventDefault()
            setActive((index) => Math.min(index + 1, targets.length - 1))
          } else if (event.key === 'ArrowUp') {
            event.preventDefault()
            setActive((index) => Math.max(index - 1, 0))
          } else if (event.key === 'Enter') {
            event.preventDefault()
            choose(targets[active])
          }
        }}
        placeholder={projectsOnly ? t('moveDialog.searchProject') : t('moveDialog.search')}
        aria-label={projectsOnly ? t('moveDialog.searchProject') : t('moveDialog.search')}
        role="combobox"
        aria-expanded="true"
        aria-controls={listId}
        aria-activedescendant={targets[active] ? `${listId}-${active}` : undefined}
        spellCheck={false}
      />
      <ul id={listId} className={styles.list} role="listbox" aria-label={projectsOnly ? t('moveDialog.sectionTitle') : t('moveDialog.title')}>
        {targets.map((target, index) => (
          <li
            key={target.key}
            id={`${listId}-${index}`}
            role="option"
            aria-selected={index === active}
            className={clsx(styles.option, target.kind === 'section' && styles.section)}
            style={target.depth > 0 ? { paddingLeft: `calc(10px + ${target.depth * 16}px)` } : undefined}
            onMouseEnter={() => setActive(index)}
            onMouseDown={(event) => event.preventDefault()}
            onClick={() => choose(target)}
          >
            <span className={styles.icon} aria-hidden="true">
              {target.projectId === null ? (
                <Inbox size={14} />
              ) : target.kind === 'section' ? (
                <Rows3 size={14} />
              ) : (
                <Hash size={14} />
              )}
            </span>
            <span className={styles.label}>{target.label}</span>
            {target.context ? <span className={styles.context}>{target.context}</span> : null}
            {isCurrent(target) ? (
              <Check size={14} className={styles.check} aria-label={t('moveDialog.current')} />
            ) : null}
          </li>
        ))}
        {targets.length === 0 ? (
          <li role="presentation" className={styles.empty}>
            {projectsOnly ? t('moveDialog.emptyProject') : t('moveDialog.empty')}
          </li>
        ) : null}
      </ul>
    </>
  )

  if (anchorRef) {
    return (
      <Popover
        open={open}
        onClose={onClose}
        anchorRef={anchorRef}
        label={projectsOnly ? t('moveDialog.sectionTitle') : t('moveDialog.title')}
        placement="bottom-end"
        className={styles.popover}
      >
        {content}
      </Popover>
    )
  }
  return (
    <Dialog
      open={open}
      onClose={onClose}
      labelledBy={titleId}
      overlayClassName={styles.overlay}
      className={styles.dialog}
    >
      <h2 id={titleId} className={styles.title}>
        {projectsOnly ? t('moveDialog.sectionTitle') : t('moveDialog.title')}
      </h2>
      {content}
    </Dialog>
  )
}
