import { projectCaption, sectionCaption } from '../lib/moveTargets'
import clsx from 'clsx'
import { AlertCircle, Bell, Calendar, Clock, Flag, Hash, Inbox, Repeat2, Tag, Target, X } from 'lucide-react'
import type { ParsedQuickAdd } from '@shared/parser'
import type { Project } from '@shared/types'
import { PRIORITY_COLORS } from '../lib/colors'
import { formatDue } from '../lib/format'
import { deadlineText } from '../lib/deadline'
import { formatDuration } from '../lib/duration'
import { formatRelativeReminder, formatReminder } from '../lib/reminders'
import { useAppStore } from '../store/appStore'
import { useT } from '../lib/useT'
import styles from './QuickAddPreview.module.css'

interface QuickAddPreviewProps {
  parsed: ParsedQuickAdd
  /** Where the task goes: the project typed, or the default of the view. */
  project: Pick<Project, 'name' | 'id'> | undefined
  /** The dialog's project shortcut already displays the destination. */
  showProject?: boolean
  showDate?: boolean
  pickedDate?: boolean
  now: Date
  timeFormat: '12' | '24'
  /** Spacing of the place it is shown in. */
  className?: string
  /** Gives the date back to the title (plan E20h); the date chip becomes a button. */
  onKeepDateInTitle?: () => void
}

/**
 * What quick add understood (date, recurrence, priority, labels, project),
 * shared by the quick add dialog, the quick add window and the inline
 * composer (plan E20 — it was three copies).
 */
export function QuickAddPreview({
  parsed,
  project,
  showProject = true,
  showDate = true,
  pickedDate = false,
  now,
  timeFormat,
  className,
  onKeepDateInTitle
}: QuickAddPreviewProps): React.JSX.Element {
  const t = useT()
  const labels = useAppStore(state => state.labels)
  const projects = useAppStore(state => state.projects)
  const sections = useAppStore(state => state.sections)
  const section = parsed.sectionId ? sections.find(item => item.id === parsed.sectionId) : undefined
  const picked = labels.filter(item => parsed.labelIds?.includes(item.id)).map(item => item.name)
  const due = formatDue({ ...parsed, isCompleted: false }, now, timeFormat)
  return (
    <div className={clsx(styles.preview, className)} aria-live="polite">
      {/* As the original: where the task goes comes first, the Inbox by default. */}
      {!showProject ? null : project ? (
        <span className={styles.chip}>
          <Hash size={12} aria-hidden="true" />
          {projectCaption(projects, project)}
        </span>
      ) : parsed.projectName ? (
        <span className={clsx(styles.chip, styles.chipNew)}>
          <Hash size={12} aria-hidden="true" />
          {t('quickAdd.preview.newProject', { name: parsed.projectName })}
        </span>
      ) : (
        <span className={styles.chip} data-destination="inbox">
          <Inbox size={12} aria-hidden="true" />
          {t('sidebar.inbox')}
        </span>
      )}
      {showDate && due ? (
        onKeepDateInTitle ? (
          <button
            type="button"
            className={clsx(styles.chip, styles.chipButton)}
            onClick={onKeepDateInTitle}
            aria-label={pickedDate ? t('quickAdd.preview.removeDate') : t('quickAdd.preview.keepDate', { value: due })}
            title={pickedDate ? t('quickAdd.preview.removeDate') : t('quickAdd.preview.keepDate', { value: due })}
          >
            <Calendar size={12} aria-hidden="true" />
            {due}
            {/* As the original (plan E82): the × undoes the recognized date. */}
            <X size={12} aria-hidden="true" />
          </button>
        ) : (
          <span className={styles.chip}>
            <Calendar size={12} aria-hidden="true" />
            {due}
          </span>
        )
      ) : null}
      {parsed.durationAmount ? (
        <span className={styles.chip} aria-label={t('dueDatePicker.durationBadge', { value: formatDuration(parsed.durationAmount, 'minute') })}>
          <Clock size={12} aria-hidden="true" />
          {formatDuration(parsed.durationAmount, 'minute')}
        </span>
      ) : null}
      {parsed.deadline ? (
        <span className={styles.chip} aria-label={t('deadline.badge', { value: deadlineText(parsed.deadline, now, timeFormat) })}>
          <Target size={12} aria-hidden="true" />
          {deadlineText(parsed.deadline, now, timeFormat)}
        </span>
      ) : null}
      {parsed.recurrence ? (
        <span className={styles.chip}>
          <Repeat2 size={12} aria-hidden="true" />
          {t('quickAdd.preview.recurring')}
        </span>
      ) : null}
      {parsed.priority ? (
        <span
          className={styles.chip}
          style={{ color: PRIORITY_COLORS[parsed.priority] }}
          aria-label={t('quickAdd.preview.priorityLabel', { priority: parsed.priority })}
        >
          <Flag size={12} fill="currentColor" aria-hidden="true" />
          {t('quickAdd.preview.priority', { priority: parsed.priority })}
        </span>
      ) : null}
      {parsed.reminders.map((reminder, index) => (
        <span key={index} className={styles.chip}>
          <Bell size={12} aria-hidden="true" />
          {'relativeMinutes' in reminder
            ? formatRelativeReminder(reminder.relativeMinutes, t)
            : formatReminder(reminder.remindAt, timeFormat)}
        </span>
      ))}
      {parsed.issues.includes('reminderNeedsTime') ? (
        <span className={clsx(styles.chip, styles.chipWarning)}>
          <AlertCircle size={12} aria-hidden="true" />
          {t('quickAdd.preview.reminderNeedsTime')}
        </span>
      ) : null}
      {parsed.issues.includes('recurrenceUnsupported') ? (
        // As the original refuses it (plan E48c): the rule is not what was written.
        <span className={clsx(styles.chip, styles.chipWarning)} data-issue="recurrenceUnsupported">
          <AlertCircle size={12} aria-hidden="true" />
          {t('quickAdd.preview.recurrenceUnsupported')}
        </span>
      ) : null}
      {[...new Set([...picked, ...parsed.labelNames])].map((label) => (
        <span key={label} className={styles.chip}>
          <Tag size={12} aria-hidden="true" />@{label}
        </span>
      ))}
      {parsed.sectionName && (!parsed.destinationSelected || showProject) ? (
        <span className={clsx(styles.chip, !parsed.sectionId && styles.chipNew)}>
          {parsed.sectionId
            ? t('quickAdd.preview.section', { name: section ? sectionCaption(sections, section) : parsed.sectionName })
            : t('quickAdd.preview.newSection', { name: parsed.sectionName })}
        </span>
      ) : null}
    </div>
  )
}
