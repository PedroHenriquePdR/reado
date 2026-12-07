import { useRef, useState } from 'react'
import { Download, LayoutTemplate } from 'lucide-react'
import type { Project } from '@shared/types'
import { useT } from '../lib/useT'
import { useAppStore } from '../store/appStore'
import { Menu } from './Menu'
import styles from './ProjectInspire.module.css'

/**
 * At the bottom of an empty project, as the original's "Inspire-se" (plan
 * E55): start from a saved template, or import tasks from a CSV. The
 * original's "send tasks by e-mail" stays out (it needs the cloud).
 */
export function ProjectInspire({
  project,
  onImportCsv
}: {
  project: Project
  onImportCsv: () => void
}): React.JSX.Element {
  const t = useT()
  const templates = useAppStore((state) => state.templates)
  const createProjectFromTemplate = useAppStore((state) => state.createProjectFromTemplate)
  const [open, setOpen] = useState(false)
  const templateRef = useRef<HTMLButtonElement>(null)

  return (
    <section className={styles.inspire} aria-label={t('projectView.inspire')}>
      <h2 className={styles.heading}>{t('projectView.inspire')}</h2>
      <div className={styles.actions}>
        <button
          ref={templateRef}
          type="button"
          className={styles.action}
          aria-haspopup="menu"
          aria-expanded={open}
          onClick={() => setOpen((value) => !value)}
        >
          <LayoutTemplate size={15} aria-hidden />
          {t('projectView.startWithTemplate')}
        </button>
        <button type="button" className={styles.action} onClick={onImportCsv}>
          <Download size={15} aria-hidden />
          {t('projectView.importCsv')}
        </button>
      </div>
      <Menu
        open={open}
        onClose={() => setOpen(false)}
        anchorRef={templateRef}
        label={t('projectView.startWithTemplate')}
        items={
          templates.length > 0
            ? templates.map((template) => ({
                id: template.id,
                label: template.name,
                icon: <LayoutTemplate size={14} />,
                onSelect: () =>
                  void createProjectFromTemplate({ templateId: template.id, name: project.name, projectId: project.id })
              }))
            : [{ id: 'none', label: t('projectView.noTemplates'), disabled: true, onSelect: () => undefined }]
        }
      />
    </section>
  )
}
