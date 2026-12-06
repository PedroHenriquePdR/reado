import { Fragment, useEffect, useState } from 'react'
import { describeTodoistSummary, type TodoistImportSummary } from '@shared/todoist-import'
import type { AppSettings, UpdateStatus } from '@shared/types'
import { changedSettings, defaultSettingsKeepingBackup } from '../lib/settings'
import { acceleratorKeys } from '../lib/accelerator'
import { useT } from '../lib/useT'
import { useAppStore } from '../store/appStore'
import { ConfirmDialog } from './ConfirmDialog'
import { Dialog } from './Dialog'
import { PriorityReviewDialog } from './PriorityReviewDialog'
import { TodoistReportDialog } from './TodoistReportDialog'
import styles from './PreferencesDialog.module.css'
import { RELATIVE_REMINDER_MINUTES } from '@shared/reminders'
import { formatRelativeReminder } from '../lib/reminders'

export function PreferencesDialog(): React.JSX.Element | null {
  const open = useAppStore((state) => state.preferencesOpen)
  const settings = useAppStore((state) => state.settings)
  const closePreferences = useAppStore((state) => state.closePreferences)
  const updateSettings = useAppStore((state) => state.updateSettings)
  const refresh = useAppStore((state) => state.refresh)
  const refreshArchive = useAppStore((state) => state.refreshArchive)
  const notify = useAppStore((state) => state.notify)
  const [draft, setDraft] = useState<AppSettings>(settings)
  const [busy, setBusy] = useState(false)
  const [backupBusy, setBackupBusy] = useState(false)
  const [importingTodoist, setImportingTodoist] = useState(false)
  const [todoistReport, setTodoistReport] = useState<TodoistImportSummary | null>(null)
  const [confirmImport, setConfirmImport] = useState(false)
  const [confirmMerge, setConfirmMerge] = useState(false)
  const [reviewOpen, setReviewOpen] = useState(false)
  /** undefined while loading; null when no global shortcut could be registered. */
  const [quickAddShortcut, setQuickAddShortcut] = useState<string | null | undefined>(undefined)
  const t = useT()

  useEffect(() => {
    if (!open) return
    let active = true
    void window.rea.desktop.quickAddShortcut().then((result) => {
      if (active) setQuickAddShortcut(result.ok ? result.data.accelerator : null)
    })
    return () => {
      active = false
    }
  }, [open])
  const [updateStatus, setUpdateStatus] = useState<UpdateStatus | null>(null)
  const [updateBusy, setUpdateBusy] = useState(false)

  useEffect(() => {
    if (open) setDraft(settings)
  }, [open, settings])

  useEffect(() => {
    if (!open) return
    let active = true
    void window.rea.updates.status().then((result) => {
      if (active && result.ok) setUpdateStatus(result.data)
    })
    const off = window.rea.updates.onStatus((status) => setUpdateStatus(status))
    return () => {
      active = false
      off()
    }
  }, [open])


  if (!open) return null

  const patch = (value: Partial<AppSettings>): void => {
    setDraft((current) => ({ ...current, ...value }))
  }

  const save = async (): Promise<void> => {
    const changes = changedSettings(settings, draft)
    if (Object.keys(changes).length > 0) {
      setBusy(true)
      await updateSettings(changes)
      setBusy(false)
    }
    closePreferences()
  }

  const reset = (): void => {
    setDraft(defaultSettingsKeepingBackup(draft))
  }

  const exportData = async (): Promise<void> => {
    setBackupBusy(true)
    const result = await window.rea.desktop.exportBackup()
    setBackupBusy(false)
    if (!result.ok) {
      notify(result.error)
      return
    }
    if (result.data.path) notify('Backup exportado com sucesso', 'success')
  }

  const importData = async (): Promise<void> => {
    setConfirmImport(false)
    setBackupBusy(true)
    const result = await window.rea.desktop.importBackup()
    setBackupBusy(false)
    if (!result.ok) {
      notify(result.error)
      return
    }
    if (result.data.imported) {
      notify('Backup importado. O app foi atualizado.', 'success')
      closePreferences()
    }
  }

  const checkUpdates = async (): Promise<void> => {
    setUpdateBusy(true)
    const result = await window.rea.updates.check()
    setUpdateBusy(false)
    if (!result.ok) {
      notify(result.error)
      return
    }
    setUpdateStatus(result.data)
  }

  const downloadUpdate = async (): Promise<void> => {
    setUpdateBusy(true)
    const result = await window.rea.updates.download()
    setUpdateBusy(false)
    if (!result.ok) {
      notify(result.error)
      return
    }
    setUpdateStatus(result.data)
  }

  const installUpdate = async (): Promise<void> => {
    const result = await window.rea.updates.install()
    if (!result.ok) notify(result.error)
  }

  const openRelease = async (): Promise<void> => {
    const result = await window.rea.updates.openRelease()
    if (!result.ok) notify(result.error)
  }

  const mergeData = async (): Promise<void> => {
    setConfirmMerge(false)
    setBackupBusy(true)
    const result = await window.rea.desktop.mergeBackup()
    setBackupBusy(false)
    if (!result.ok) {
      notify(result.error)
      return
    }
    if (result.data.imported) {
      await refresh()
      await refreshArchive()
      const summary = result.data.summary
      notify(
        summary
          ? `Backup mesclado: ${summary.tasks} tarefa(s), ${summary.projects} projeto(s), ${summary.labels} etiqueta(s); ${summary.skipped} item(ns) ignorado(s)`
          : 'Backup mesclado',
        'success'
      )
      closePreferences()
    }
  }

  const importTodoist = async (): Promise<void> => {
    setImportingTodoist(true)
    const result = await window.rea.todoistImport()
    setImportingTodoist(false)
    if (!result.ok) {
      notify(result.code ? t.dynamic(`errors.${result.code}`, undefined, result.error) : result.error)
      return
    }
    if (!result.data) return
    await refresh()
    await refreshArchive()
    const summary = result.data
    notify(t('todoistImport.done', { summary: describeTodoistSummary(summary, t) }), 'success')
    // What was left out, and why, deserves more than a toast (E35a).
    const { completed, deleted, archived } = summary.skipped
    if (summary.warnings.length > 0 || completed + deleted + archived > 0) setTodoistReport(summary)
  }

  const chooseBackupFolder = async (): Promise<void> => {
    const result = await window.rea.desktop.chooseBackupFolder()
    if (!result.ok) {
      notify(result.error)
      return
    }
    if (result.data.path) {
      patch({ backupFolder: result.data.path, autoBackup: true })
    }
  }

  return (
    <>
    <Dialog
      open={open}
      onClose={closePreferences}
      label="Preferências"
      overlayClassName={styles.overlay}
      className={styles.dialog}
    >
      <div className={styles.header}>
        <h2 className={styles.title}>Preferências</h2>
        <button className={styles.close} onClick={closePreferences} aria-label="Fechar">
          ×
        </button>
      </div>

      <div className={styles.section}>
        <h3 className={styles.sectionTitle}>Aparência</h3>
        <label className={styles.row}>
          <span className={styles.rowLabel}>Tema</span>
          <select
            className={styles.select}
            value={draft.theme}
            onChange={(event) =>
              patch({ theme: event.target.value as AppSettings['theme'] })
            }
          >
            <option value="system">Seguir o sistema</option>
            <option value="light">Claro</option>
            <option value="dark">Escuro</option>
          </select>
        </label>
        <label className={styles.row}>
          <span className={styles.rowLabel}>Formato de hora</span>
          <select
            className={styles.select}
            value={draft.timeFormat}
            onChange={(event) =>
              patch({ timeFormat: event.target.value as AppSettings['timeFormat'] })
            }
          >
            <option value="24">24 horas</option>
            <option value="12">12 horas</option>
          </select>
        </label>
        <label className={styles.row}>
          <span className={styles.rowLabel}>Início da semana</span>
          <select
            className={styles.select}
            value={draft.startOfWeek}
            onChange={(event) =>
              patch({ startOfWeek: event.target.value as AppSettings['startOfWeek'] })
            }
          >
            <option value="monday">Segunda-feira</option>
            <option value="sunday">Domingo</option>
          </select>
        </label>
      </div>

      {/* As the original's Settings → Produtividade (plan E26). */}
      <div className={styles.section} data-preferences-section="productivity">
        <h3 className={styles.sectionTitle}>{t('preferences.productivity.title')}</h3>
        <ToggleRow
          label={t('preferences.productivity.karma')}
          hint={t('preferences.productivity.karmaHint')}
          checked={draft.karmaEnabled}
          onChange={(checked) => patch({ karmaEnabled: checked })}
        />
        <label className={styles.row}>
          <span className={styles.rowLabel}>{t('preferences.productivity.dailyGoal')}</span>
          <input
            className={styles.select}
            type="number"
            min={0}
            max={10000}
            value={draft.dailyGoal}
            onChange={(event) => patch({ dailyGoal: Math.max(0, Math.min(10_000, Math.trunc(Number(event.target.value) || 0))) })}
          />
        </label>
        <label className={styles.row}>
          <span className={styles.rowLabel}>{t('preferences.productivity.weeklyGoal')}</span>
          <input
            className={styles.select}
            type="number"
            min={0}
            max={10000}
            value={draft.weeklyGoal}
            onChange={(event) => patch({ weeklyGoal: Math.max(0, Math.min(10_000, Math.trunc(Number(event.target.value) || 0))) })}
          />
        </label>
        <ToggleRow
          label={t('preferences.productivity.celebrations')}
          hint={t('preferences.productivity.celebrationsHint')}
          checked={draft.celebrations}
          onChange={(checked) => patch({ celebrations: checked })}
        />
        <fieldset className={styles.daysOff}>
          <legend className={styles.rowLabel}>{t('preferences.productivity.daysOff')}</legend>
          {([1, 2, 3, 4, 5, 6, 7] as const).map((day) => (
            <label key={day} className={styles.dayOff}>
              <input
                type="checkbox"
                checked={draft.daysOff.includes(day)}
                onChange={(event) =>
                  patch({
                    daysOff: event.target.checked
                      ? [...draft.daysOff, day].sort()
                      : draft.daysOff.filter((item) => item !== day)
                  })
                }
              />
              {t(`preferences.productivity.weekdays.${day}` as never)}
            </label>
          ))}
          <span className={styles.rowHint}>{t('preferences.productivity.daysOffHint')}</span>
        </fieldset>
        <ToggleRow
          label={t('preferences.productivity.vacation')}
          hint={t('preferences.productivity.vacationHint')}
          checked={draft.vacationMode}
          onChange={(checked) => patch({ vacationMode: checked })}
        />
      </div>

      <div className={styles.section}>
        <h3 className={styles.sectionTitle}>Desktop</h3>
        <ToggleRow
          label="Ficar na bandeja ao fechar"
          hint="O app continua rodando e pode ser aberto pelo ícone da bandeja."
          checked={draft.stayInTray}
          onChange={(checked) => patch({ stayInTray: checked })}
        />
        <ToggleRow
          label="Iniciar com o sistema"
          hint="Abre o ReaDo junto com o sistema operacional."
          checked={draft.openAtLogin}
          onChange={(checked) => patch({ openAtLogin: checked })}
        />
        <ToggleRow
          label="Notificações de lembretes"
          hint="Mostra notificações nativas quando um lembrete vence."
          checked={draft.notifications}
          onChange={(checked) => patch({ notifications: checked })}
        />
        <ToggleRow
          label={t('preferences.smartDates')}
          hint={t('preferences.smartDatesHint')}
          checked={draft.smartDateRecognition}
          onChange={(checked) => patch({ smartDateRecognition: checked })}
        />
        <ToggleRow
          label={t('preferences.resetRecurringSubtasks')}
          hint={t('preferences.resetRecurringSubtasksHint')}
          checked={draft.resetRecurringSubtasks}
          onChange={(checked) => patch({ resetRecurringSubtasks: checked })}
        />
        {/* "N min before" for every task with a time (plan E21b, decision 13). */}
        <label className={styles.row}>
          <span className={styles.rowLabel}>{t('preferences.autoReminder')}</span>
          <select
            className={styles.select}
            value={draft.autoReminderMinutes ?? 'off'}
            onChange={(event) =>
              patch({ autoReminderMinutes: event.target.value === 'off' ? null : Number(event.target.value) })
            }
          >
            <option value="off">{t('preferences.autoReminderOff')}</option>
            {RELATIVE_REMINDER_MINUTES.map((minutes) => (
              <option key={minutes} value={minutes}>
                {formatRelativeReminder(minutes, t)}
              </option>
            ))}
          </select>
        </label>
        {/* As in the original: check that the system shows the notifications (E21d). */}
        <div className={styles.row}>
          <button
            type="button"
            className={styles.dataButton}
            onClick={() =>
              void window.rea.reminders.test().then((result) => {
                if (!result.ok) notify(result.error)
                else if (!result.data.shown) notify(t('preferences.testReminderUnsupported'))
              })
            }
          >
            {t('preferences.testReminder')}
          </button>
        </div>
        <div className={styles.row}>
          <span className={styles.rowLabel}>{t('preferences.globalShortcut')}</span>
          {/* The shortcut in effect: Ctrl+Space may be taken by another app (E10). */}
          {(quickAddShortcut ? acceleratorKeys(quickAddShortcut, t('commands.space')) : []).map(
            (key, index) => (
              <Fragment key={key}>
                {index > 0 ? <span className={styles.plus}>+</span> : null}
                <kbd className={styles.kbd}>{key}</kbd>
              </Fragment>
            )
          )}
          <span className={styles.hint}>
            {quickAddShortcut === null
              ? t('preferences.globalShortcutUnavailable')
              : t('preferences.globalShortcutHint')}
          </span>
        </div>
      </div>

      <div className={styles.section}>
        <h3 className={styles.sectionTitle}>Atualizações</h3>
        <div className={styles.row}>
          <span className={styles.rowLabel}>Versão atual</span>
          <span className={styles.folderPath}>
            v{updateStatus?.currentVersion ?? '—'}
          </span>
          <div className={styles.dataActions}>
            <button
              className={styles.dataButton}
              onClick={() => void checkUpdates()}
              disabled={updateBusy || updateStatus?.state === 'checking'}
            >
              {updateStatus?.state === 'checking' ? 'Verificando…' : 'Verificar agora'}
            </button>
            <button className={styles.dataButton} onClick={() => void openRelease()}>
              Abrir releases
            </button>
            {updateStatus?.state === 'available' ? (
              <button
                className={styles.dataButton}
                onClick={() => void downloadUpdate()}
                disabled={updateBusy}
              >
                Baixar atualização
              </button>
            ) : null}
            {updateStatus?.state === 'downloaded' ? (
              <button
                className={styles.dataButton}
                onClick={() => void installUpdate()}
              >
                Instalar e reiniciar
              </button>
            ) : null}
          </div>
        </div>
        {updateStatus?.message ? (
          <p className={styles.dataHint}>{updateStatus.message}</p>
        ) : null}
        <ToggleRow
          label="Verificar ao iniciar"
          hint="Consulta o GitHub alguns segundos após abrir o app. Desligado por padrão."
          checked={draft.checkUpdatesOnStartup}
          onChange={(checked) => patch({ checkUpdatesOnStartup: checked })}
        />
        <ToggleRow
          label="Baixar automaticamente"
          hint="Quando uma atualização for encontrada, baixa em segundo plano."
          checked={draft.autoDownloadUpdates}
          onChange={(checked) => patch({ autoDownloadUpdates: checked })}
        />
        <p className={styles.dataHint}>{t('preferences.updatesNote')}</p>
      </div>

      <div className={styles.section}>
        <h3 className={styles.sectionTitle}>Dados</h3>
        <div className={styles.row}>
          <span className={styles.rowLabel}>Backup manual</span>
          <div className={styles.dataActions}>
            <button
              className={styles.dataButton}
              onClick={() => void exportData()}
              disabled={backupBusy}
            >
              Exportar
            </button>
            <button
              className={styles.dataButton}
              onClick={() => setConfirmImport(true)}
              disabled={backupBusy}
            >
              Importar
            </button>
            <button
              className={styles.dataButton}
              onClick={() => setConfirmMerge(true)}
              disabled={backupBusy}
            >
              Mesclar
            </button>
          </div>
        </div>
        <div className={styles.row}>
          <span className={styles.rowLabel}>{t('todoistImport.rowLabel')}</span>
          <button
            className={styles.dataButton}
            onClick={() => void importTodoist()}
            disabled={importingTodoist || backupBusy}
          >
            {importingTodoist ? t('todoistImport.importing') : t('todoistImport.button')}
          </button>
        </div>
        <div className={styles.row}>
          <span className={styles.rowLabel}>{t('priorityReview.rowLabel')}</span>
          <button
            className={styles.dataButton}
            onClick={() => setReviewOpen(true)}
            disabled={backupBusy}
          >
            {t('priorityReview.open')}
          </button>
        </div>
        <div className={styles.row}>
          <span className={styles.rowLabel}>{t('preferences.logs')}</span>
          <button
            className={styles.dataButton}
            onClick={() =>
              void window.rea.desktop.openLogs().then((result) => {
                if (!result.ok) notify(result.error)
              })
            }
          >
            {t('preferences.openLogs')}
          </button>
        </div>
        <p className={styles.dataHint}>{t('preferences.logsHint')}</p>
        <ToggleRow
          label="Backup automático"
          hint="Cria um backup ao iniciar e a cada 6 horas, mantendo os 30 mais recentes."
          checked={draft.autoBackup}
          onChange={(checked) => patch({ autoBackup: checked })}
        />
        <div className={styles.row}>
          <span className={styles.rowLabel}>Pasta do backup</span>
          <span className={styles.folderPath} title={draft.backupFolder}>
            {draft.backupFolder || 'Nenhuma pasta escolhida'}
          </span>
          <button
            className={styles.dataButton}
            onClick={() => void chooseBackupFolder()}
            disabled={backupBusy}
          >
            Escolher
          </button>
        </div>
        <p className={styles.dataHint}>
          Exporta tarefas, projetos, seções, etiquetas, filtros, templates, lembretes,
          comentários, anexos e preferências em JSON. O backup automático é totalmente
          local. “Mesclar” adiciona itens que ainda não existem e mantém os dados atuais;
          etiquetas com o mesmo nome são reaproveitadas.
        </p>
      </div>

      <div className={styles.actions}>
        <button className={styles.reset} onClick={reset}>
          Restaurar padrões
        </button>
        <span className={styles.spacer} />
        <button className={styles.cancel} onClick={closePreferences}>
          Cancelar
        </button>
        <button className={styles.confirm} onClick={() => void save()} disabled={busy}>
          {busy ? 'Salvando…' : 'Salvar'}
        </button>
      </div>
    </Dialog>
    <TodoistReportDialog summary={todoistReport} onClose={() => setTodoistReport(null)} />
    <PriorityReviewDialog
      open={reviewOpen}
      onClose={() => setReviewOpen(false)}
      onExportBackup={() => void exportData()}
      backupBusy={backupBusy}
    />
    <ConfirmDialog
      open={confirmImport}
      title="Importar backup?"
      description="Todos os dados atuais serão substituídos pelo conteúdo do arquivo escolhido. Exporte um backup antes se precisar manter os dados atuais."
      confirmLabel="Escolher arquivo e importar"
      danger
      onCancel={() => setConfirmImport(false)}
      onConfirm={() => void importData()}
    />
    <ConfirmDialog
      open={confirmMerge}
      title="Mesclar backup?"
      description="O app adiciona os itens que ainda não existem e mantém todos os dados atuais. Itens com o mesmo ID são ignorados; etiquetas com o mesmo nome são reaproveitadas. As preferências atuais não são alteradas."
      confirmLabel="Escolher arquivo e mesclar"
      onCancel={() => setConfirmMerge(false)}
      onConfirm={() => void mergeData()}
    />
    </>
  )
}

function ToggleRow({
  label,
  hint,
  checked,
  onChange
}: {
  label: string
  hint: string
  checked: boolean
  onChange: (checked: boolean) => void
}): React.JSX.Element {
  return (
    <label className={styles.toggleRow}>
      <span className={styles.toggleText}>
        <span className={styles.rowLabel}>{label}</span>
        <span className={styles.rowHint}>{hint}</span>
      </span>
      <button
        type="button"
        className={styles.toggle}
        data-checked={checked}
        onClick={() => onChange(!checked)}
        aria-pressed={checked}
        aria-label={label}
      >
        <span className={styles.toggleThumb} />
      </button>
    </label>
  )
}
