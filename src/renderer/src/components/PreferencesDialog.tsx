import { Fragment, useEffect, useState } from "react";
import {
  AlarmClock,
  Bell,
  Search,
  CloudUpload,
  Monitor,
  Palette,
  PanelLeft,
  RefreshCw,
  Settings,
  TrendingUp,
} from "lucide-react";
import { SIDEBAR_VIEWS } from "@shared/types";
import {
  describeTodoistSummary,
  type TodoistImportSummary,
} from "@shared/todoist-import";
import type { AppSettings, UpdateStatus } from "@shared/types";
import { acceleratorKeys } from "../lib/accelerator";
import { useT } from "../lib/useT";
import { useAppStore } from "../store/appStore";
import { ConfirmDialog } from "./ConfirmDialog";
import { Dialog } from "./Dialog";
import { PriorityReviewDialog } from "./PriorityReviewDialog";
import { TodoistReportDialog } from "./TodoistReportDialog";
import styles from "./PreferencesDialog.module.css";
import { RELATIVE_REMINDER_MINUTES } from "@shared/reminders";
import { formatRelativeReminder } from "../lib/reminders";

type PreferencesSection =
  | "general"
  | "desktop"
  | "theme"
  | "sidebar"
  | "productivity"
  | "reminders"
  | "notifications"
  | "backups"
  | "updates";

/** The original's sections, in its order; keywords make the search find a setting. */
const PREFERENCES_SECTIONS: Array<{
  id: PreferencesSection;
  icon: React.ReactNode;
  keywords: string[];
}> = [
  {
    id: "general",
    icon: <Settings size={16} aria-hidden />,
    keywords: [
      "preferences.general.startPage",
      "preferences.general.dateFormat",
      "preferences.general.nextWeek",
      "preferences.general.weekend",
      "preferences.smartDates",
      "preferences.general.sound",
      "preferences.resetRecurringSubtasks",
    ],
  },
  {
    id: "desktop",
    icon: <Monitor size={16} aria-hidden />,
    keywords: ["preferences.globalShortcut"],
  },
  { id: "theme", icon: <Palette size={16} aria-hidden />, keywords: [] },
  {
    id: "sidebar",
    icon: <PanelLeft size={16} aria-hidden />,
    keywords: ["preferences.sidebar.counts"],
  },
  {
    id: "productivity",
    icon: <TrendingUp size={16} aria-hidden />,
    keywords: [
      "preferences.productivity.karma",
      "preferences.productivity.dailyGoal",
      "preferences.productivity.vacation",
    ],
  },
  {
    id: "reminders",
    icon: <AlarmClock size={16} aria-hidden />,
    keywords: ["preferences.autoReminder", "preferences.testReminder"],
  },
  { id: "notifications", icon: <Bell size={16} aria-hidden />, keywords: [] },
  {
    id: "backups",
    icon: <CloudUpload size={16} aria-hidden />,
    keywords: ["todoistImport.rowLabel", "preferences.logs"],
  },
  { id: "updates", icon: <RefreshCw size={16} aria-hidden />, keywords: [] },
];

export function PreferencesDialog(): React.JSX.Element | null {
  const open = useAppStore((state) => state.preferencesOpen);
  const settings = useAppStore((state) => state.settings);
  const closePreferences = useAppStore((state) => state.closePreferences);
  const updateSettings = useAppStore((state) => state.updateSettings);
  const refresh = useAppStore((state) => state.refresh);
  const refreshArchive = useAppStore((state) => state.refreshArchive);
  const notify = useAppStore((state) => state.notify);
  const [draft, setDraft] = useState<AppSettings>(settings);
  const [backupBusy, setBackupBusy] = useState(false);
  const [importingTodoist, setImportingTodoist] = useState(false);
  const [todoistReport, setTodoistReport] =
    useState<TodoistImportSummary | null>(null);
  const [confirmImport, setConfirmImport] = useState(false);
  const [confirmMerge, setConfirmMerge] = useState(false);
  const [reviewOpen, setReviewOpen] = useState(false);
  /** undefined while loading; null when no global shortcut could be registered. */
  const [quickAddShortcut, setQuickAddShortcut] = useState<
    string | null | undefined
  >(undefined);
  const t = useT();
  const projects = useAppStore((state) => state.projects);
  const labels = useAppStore((state) => state.labels);
  const filters = useAppStore((state) => state.filters);
  // The original's two panes: sections on the left, with a search (plan E50).
  const initialSection = useAppStore((state) => state.preferencesSection);
  const [section, setSection] = useState<PreferencesSection>(
    PREFERENCES_SECTIONS.some((item) => item.id === initialSection)
      ? (initialSection as PreferencesSection)
      : "general",
  );
  const [query, setQuery] = useState("");
  const visibleSections = PREFERENCES_SECTIONS.filter((item) => {
    const needle = query.trim().toLowerCase();
    if (!needle) return true;
    return [
      t(`preferences.sectionNames.${item.id}` as never),
      ...item.keywords.map((key) => t(key as never)),
    ].some((text) => String(text).toLowerCase().includes(needle));
  });

  useEffect(() => {
    if (!open) return;
    let active = true;
    void window.rea.desktop.quickAddShortcut().then((result) => {
      if (active)
        setQuickAddShortcut(result.ok ? result.data.accelerator : null);
    });
    return () => {
      active = false;
    };
  }, [open]);
  const [updateStatus, setUpdateStatus] = useState<UpdateStatus | null>(null);
  const [updateBusy, setUpdateBusy] = useState(false);

  useEffect(() => {
    if (open) setDraft(settings);
  }, [open, settings]);

  useEffect(() => {
    if (!open) return;
    let active = true;
    void window.rea.updates.status().then((result) => {
      if (active && result.ok) setUpdateStatus(result.data);
    });
    const off = window.rea.updates.onStatus((status) =>
      setUpdateStatus(status),
    );
    return () => {
      active = false;
      off();
    };
  }, [open]);

  if (!open) return null;

  // As the original: each change applies at once, with no Save button (plan E50).
  const patch = (value: Partial<AppSettings>): void => {
    setDraft((current) => ({ ...current, ...value }));
    void updateSettings(value);
  };

  const exportData = async (): Promise<void> => {
    setBackupBusy(true);
    const result = await window.rea.desktop.exportBackup();
    setBackupBusy(false);
    if (!result.ok) {
      notify(result.error);
      return;
    }
    if (result.data.path) notify("Backup exportado com sucesso", "success");
  };

  const importData = async (): Promise<void> => {
    setConfirmImport(false);
    setBackupBusy(true);
    const result = await window.rea.desktop.importBackup();
    setBackupBusy(false);
    if (!result.ok) {
      notify(result.error);
      return;
    }
    if (result.data.imported) {
      notify("Backup importado. O app foi atualizado.", "success");
      closePreferences();
    }
  };

  const checkUpdates = async (): Promise<void> => {
    setUpdateBusy(true);
    const result = await window.rea.updates.check();
    setUpdateBusy(false);
    if (!result.ok) {
      notify(result.error);
      return;
    }
    setUpdateStatus(result.data);
  };

  const downloadUpdate = async (): Promise<void> => {
    setUpdateBusy(true);
    const result = await window.rea.updates.download();
    setUpdateBusy(false);
    if (!result.ok) {
      notify(result.error);
      return;
    }
    setUpdateStatus(result.data);
  };

  const installUpdate = async (): Promise<void> => {
    const result = await window.rea.updates.install();
    if (!result.ok) notify(result.error);
  };

  const openRelease = async (): Promise<void> => {
    const result = await window.rea.updates.openRelease();
    if (!result.ok) notify(result.error);
  };

  const mergeData = async (): Promise<void> => {
    setConfirmMerge(false);
    setBackupBusy(true);
    const result = await window.rea.desktop.mergeBackup();
    setBackupBusy(false);
    if (!result.ok) {
      notify(result.error);
      return;
    }
    if (result.data.imported) {
      await refresh();
      await refreshArchive();
      const summary = result.data.summary;
      notify(
        summary
          ? `Backup mesclado: ${summary.tasks} tarefa(s), ${summary.projects} projeto(s), ${summary.labels} etiqueta(s); ${summary.skipped} item(ns) ignorado(s)`
          : "Backup mesclado",
        "success",
      );
      closePreferences();
    }
  };

  const importTodoist = async (): Promise<void> => {
    setImportingTodoist(true);
    const result = await window.rea.todoistImport();
    setImportingTodoist(false);
    if (!result.ok) {
      notify(
        result.code
          ? t.dynamic(`errors.${result.code}`, undefined, result.error)
          : result.error,
      );
      return;
    }
    if (!result.data) return;
    await refresh();
    await refreshArchive();
    const summary = result.data;
    notify(
      t("todoistImport.done", { summary: describeTodoistSummary(summary, t) }),
      "success",
    );
    // What was left out, and why, deserves more than a toast (E35a).
    const { completed, deleted, archived } = summary.skipped;
    if (summary.warnings.length > 0 || completed + deleted + archived > 0)
      setTodoistReport(summary);
  };

  const chooseBackupFolder = async (): Promise<void> => {
    const result = await window.rea.desktop.chooseBackupFolder();
    if (!result.ok) {
      notify(result.error);
      return;
    }
    if (result.data.path) {
      patch({ backupFolder: result.data.path, autoBackup: true });
    }
  };

  return (
    <>
      <Dialog
        open={open}
        onClose={closePreferences}
        label="Preferências"
        overlayClassName={styles.overlay}
        className={styles.dialog}
      >
        <div className={styles.layout}>
          <nav className={styles.nav} aria-label={t("preferences.sections")}>
            <h2 className={styles.title}>Preferências</h2>
            <div className={styles.searchBox}>
              <Search size={15} aria-hidden />
              <input
                className={styles.search}
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder={t("preferences.search")}
                aria-label={t("preferences.search")}
              />
            </div>
            {visibleSections.map((item) => (
              <button
                key={item.id}
                type="button"
                className={styles.navItem}
                aria-current={item.id === section ? "page" : undefined}
                onClick={() => setSection(item.id)}
              >
                {item.icon}
                {t(`preferences.sectionNames.${item.id}` as never)}
              </button>
            ))}
          </nav>
          <div className={styles.pane}>
            <div className={styles.header}>
              <h3 className={styles.paneTitle}>
                {t(`preferences.sectionNames.${section}` as never)}
              </h3>
              <button
                className={styles.close}
                onClick={closePreferences}
                aria-label="Fechar"
              >
                ×
              </button>
            </div>
            <div className={styles.paneBody} data-preferences-section={section}>
              {section === "general" ? (
                <>
                  <label className={styles.row}>
                    <span className={styles.rowLabel}>
                      {t("preferences.general.startPage")}
                    </span>
                    <select
                      className={styles.select}
                      value={draft.startPage}
                      onChange={(event) =>
                        patch({ startPage: event.target.value })
                      }
                    >
                      <option value="inbox">{t("sidebar.inbox")}</option>
                      <option value="today">{t("sidebar.today")}</option>
                      <option value="upcoming">{t("sidebar.upcoming")}</option>
                      {projects.map((project) => (
                        <option
                          key={project.id}
                          value={`project:${project.id}`}
                        >
                          # {project.name}
                        </option>
                      ))}
                      {labels.map((label) => (
                        <option key={label.id} value={`label:${label.id}`}>
                          @{label.name}
                        </option>
                      ))}
                      {filters.map((filter) => (
                        <option key={filter.id} value={`filter:${filter.id}`}>
                          {filter.name}
                        </option>
                      ))}
                    </select>
                  </label>
                  <h4 className={styles.groupTitle}>
                    {t("preferences.general.dateTime")}
                  </h4>
                  <label className={styles.row}>
                    <span className={styles.rowLabel}>Formato de hora</span>
                    <select
                      className={styles.select}
                      value={draft.timeFormat}
                      onChange={(event) =>
                        patch({
                          timeFormat: event.target
                            .value as AppSettings["timeFormat"],
                        })
                      }
                    >
                      <option value="24">24 horas</option>
                      <option value="12">12 horas</option>
                    </select>
                  </label>
                  <label className={styles.row}>
                    <span className={styles.rowLabel}>
                      {t("preferences.general.dateFormat")}
                    </span>
                    <select
                      className={styles.select}
                      value={draft.dateFormat}
                      onChange={(event) =>
                        patch({
                          dateFormat: event.target
                            .value as AppSettings["dateFormat"],
                        })
                      }
                    >
                      <option value="dmy">DD/MM/AAAA</option>
                      <option value="mdy">MM/DD/AAAA</option>
                    </select>
                  </label>
                  <label className={styles.row}>
                    <span className={styles.rowLabel}>Início da semana</span>
                    <select
                      className={styles.select}
                      value={draft.startOfWeek}
                      onChange={(event) =>
                        patch({
                          startOfWeek: event.target
                            .value as AppSettings["startOfWeek"],
                        })
                      }
                    >
                      <option value="monday">Segunda-feira</option>
                      <option value="sunday">Domingo</option>
                    </select>
                  </label>
                  <label className={styles.row}>
                    <span className={styles.rowLabel}>
                      {t("preferences.general.nextWeek")}
                    </span>
                    <select
                      className={styles.select}
                      value={draft.nextWeekDay}
                      onChange={(event) =>
                        patch({
                          nextWeekDay: Number(
                            event.target.value,
                          ) as AppSettings["nextWeekDay"],
                        })
                      }
                    >
                      {([1, 2, 3, 4, 5, 6, 7] as const).map((day) => (
                        <option key={day} value={day}>
                          {t(`preferences.general.weekdays.${day}` as never)}
                        </option>
                      ))}
                    </select>
                  </label>
                  <p className={styles.dataHint}>
                    {t("preferences.general.nextWeekHint")}
                  </p>
                  <label className={styles.row}>
                    <span className={styles.rowLabel}>
                      {t("preferences.general.weekend")}
                    </span>
                    <select
                      className={styles.select}
                      value={draft.weekendStartDay}
                      onChange={(event) =>
                        patch({
                          weekendStartDay: Number(
                            event.target.value,
                          ) as AppSettings["weekendStartDay"],
                        })
                      }
                    >
                      {([1, 2, 3, 4, 5, 6, 7] as const).map((day) => (
                        <option key={day} value={day}>
                          {t(`preferences.general.weekdays.${day}` as never)}
                        </option>
                      ))}
                    </select>
                  </label>
                  <p className={styles.dataHint}>
                    {t("preferences.general.weekendHint")}
                  </p>
                  <ToggleRow
                    label={t("preferences.smartDates")}
                    hint={t("preferences.smartDatesHint")}
                    checked={draft.smartDateRecognition}
                    onChange={(checked) =>
                      patch({ smartDateRecognition: checked })
                    }
                  />
                  <ToggleRow
                    label={t("preferences.general.sound")}
                    hint={t("preferences.general.soundHint")}
                    checked={draft.completedSound}
                    onChange={(checked) => patch({ completedSound: checked })}
                  />
                  <h4 className={styles.groupTitle}>
                    {t("preferences.general.advanced")}
                  </h4>
                  <ToggleRow
                    label={t("preferences.resetRecurringSubtasks")}
                    hint={t("preferences.resetRecurringSubtasksHint")}
                    checked={draft.resetRecurringSubtasks}
                    onChange={(checked) =>
                      patch({ resetRecurringSubtasks: checked })
                    }
                  />
                </>
              ) : null}
              {section === "desktop" ? (
                <>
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
                  <div className={styles.row}>
                    <span className={styles.rowLabel}>
                      {t("preferences.globalShortcut")}
                    </span>
                    {/* The shortcut in effect: Ctrl+Space may be taken by another app (E10). */}
                    {(quickAddShortcut
                      ? acceleratorKeys(quickAddShortcut, t("commands.space"))
                      : []
                    ).map((key, index) => (
                      <Fragment key={key}>
                        {index > 0 ? (
                          <span className={styles.plus}>+</span>
                        ) : null}
                        <kbd className={styles.kbd}>{key}</kbd>
                      </Fragment>
                    ))}
                    <span className={styles.hint}>
                      {quickAddShortcut === null
                        ? t("preferences.globalShortcutUnavailable")
                        : t("preferences.globalShortcutHint")}
                    </span>
                  </div>
                </>
              ) : null}
              {section === "theme" ? (
                <>
                  <label className={styles.row}>
                    <span className={styles.rowLabel}>Tema</span>
                    <select
                      className={styles.select}
                      value={draft.theme}
                      onChange={(event) =>
                        patch({
                          theme: event.target.value as AppSettings["theme"],
                        })
                      }
                    >
                      <option value="system">Seguir o sistema</option>
                      <option value="light">Claro</option>
                      <option value="dark">Escuro</option>
                    </select>
                  </label>
                </>
              ) : null}
              {section === "sidebar" ? (
                <>
                  {SIDEBAR_VIEWS.map((view) => (
                    <ToggleRow
                      key={view}
                      label={t(`sidebar.${view}` as never)}
                      hint={t("preferences.sidebar.viewHint")}
                      checked={!draft.sidebarHidden.includes(view)}
                      onChange={(checked) =>
                        patch({
                          sidebarHidden: checked
                            ? draft.sidebarHidden.filter(
                                (item) => item !== view,
                              )
                            : [...draft.sidebarHidden, view],
                        })
                      }
                    />
                  ))}
                  <ToggleRow
                    label={t("preferences.sidebar.counts")}
                    hint={t("preferences.sidebar.countsHint")}
                    checked={draft.sidebarCounts}
                    onChange={(checked) => patch({ sidebarCounts: checked })}
                  />
                </>
              ) : null}
              {section === "productivity" ? (
                <>
                  <ToggleRow
                    label={t("preferences.productivity.karma")}
                    hint={t("preferences.productivity.karmaHint")}
                    checked={draft.karmaEnabled}
                    onChange={(checked) => patch({ karmaEnabled: checked })}
                  />
                  <label className={styles.row}>
                    <span className={styles.rowLabel}>
                      {t("preferences.productivity.dailyGoal")}
                    </span>
                    <input
                      className={styles.select}
                      type="number"
                      min={0}
                      max={10000}
                      value={draft.dailyGoal}
                      onChange={(event) =>
                        patch({
                          dailyGoal: Math.max(
                            0,
                            Math.min(
                              10_000,
                              Math.trunc(Number(event.target.value) || 0),
                            ),
                          ),
                        })
                      }
                    />
                  </label>
                  <label className={styles.row}>
                    <span className={styles.rowLabel}>
                      {t("preferences.productivity.weeklyGoal")}
                    </span>
                    <input
                      className={styles.select}
                      type="number"
                      min={0}
                      max={10000}
                      value={draft.weeklyGoal}
                      onChange={(event) =>
                        patch({
                          weeklyGoal: Math.max(
                            0,
                            Math.min(
                              10_000,
                              Math.trunc(Number(event.target.value) || 0),
                            ),
                          ),
                        })
                      }
                    />
                  </label>
                  <ToggleRow
                    label={t("preferences.productivity.celebrations")}
                    hint={t("preferences.productivity.celebrationsHint")}
                    checked={draft.celebrations}
                    onChange={(checked) => patch({ celebrations: checked })}
                  />
                  <fieldset className={styles.daysOff}>
                    <legend className={styles.rowLabel}>
                      {t("preferences.productivity.daysOff")}
                    </legend>
                    {([1, 2, 3, 4, 5, 6, 7] as const).map((day) => (
                      <label key={day} className={styles.dayOff}>
                        <input
                          type="checkbox"
                          checked={draft.daysOff.includes(day)}
                          onChange={(event) =>
                            patch({
                              daysOff: event.target.checked
                                ? [...draft.daysOff, day].sort()
                                : draft.daysOff.filter((item) => item !== day),
                            })
                          }
                        />
                        {t(`preferences.productivity.weekdays.${day}` as never)}
                      </label>
                    ))}
                    <span className={styles.rowHint}>
                      {t("preferences.productivity.daysOffHint")}
                    </span>
                  </fieldset>
                  <ToggleRow
                    label={t("preferences.productivity.vacation")}
                    hint={t("preferences.productivity.vacationHint")}
                    checked={draft.vacationMode}
                    onChange={(checked) => patch({ vacationMode: checked })}
                  />
                </>
              ) : null}
              {section === "reminders" ? (
                <>
                  {/* "N min before" for every task with a time (plan E21b, decision 13). */}
                  <label className={styles.row}>
                    <span className={styles.rowLabel}>
                      {t("preferences.autoReminder")}
                    </span>
                    <select
                      className={styles.select}
                      value={draft.autoReminderMinutes ?? "off"}
                      onChange={(event) =>
                        patch({
                          autoReminderMinutes:
                            event.target.value === "off"
                              ? null
                              : Number(event.target.value),
                        })
                      }
                    >
                      <option value="off">
                        {t("preferences.autoReminderOff")}
                      </option>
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
                          if (!result.ok) notify(result.error);
                          else if (!result.data.shown)
                            notify(t("preferences.testReminderUnsupported"));
                        })
                      }
                    >
                      {t("preferences.testReminder")}
                    </button>
                  </div>
                </>
              ) : null}
              {section === "notifications" ? (
                <>
                  <ToggleRow
                    label="Notificações de lembretes"
                    hint="Mostra notificações nativas quando um lembrete vence."
                    checked={draft.notifications}
                    onChange={(checked) => patch({ notifications: checked })}
                  />
                </>
              ) : null}
              {section === "backups" ? (
                <>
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
                    <span className={styles.rowLabel}>
                      {t("todoistImport.rowLabel")}
                    </span>
                    <button
                      className={styles.dataButton}
                      onClick={() => void importTodoist()}
                      disabled={importingTodoist || backupBusy}
                    >
                      {importingTodoist
                        ? t("todoistImport.importing")
                        : t("todoistImport.button")}
                    </button>
                  </div>
                  <div className={styles.row}>
                    <span className={styles.rowLabel}>
                      {t("priorityReview.rowLabel")}
                    </span>
                    <button
                      className={styles.dataButton}
                      onClick={() => setReviewOpen(true)}
                      disabled={backupBusy}
                    >
                      {t("priorityReview.open")}
                    </button>
                  </div>
                  <div className={styles.row}>
                    <span className={styles.rowLabel}>
                      {t("preferences.logs")}
                    </span>
                    <button
                      className={styles.dataButton}
                      onClick={() =>
                        void window.rea.desktop.openLogs().then((result) => {
                          if (!result.ok) notify(result.error);
                        })
                      }
                    >
                      {t("preferences.openLogs")}
                    </button>
                  </div>
                  <p className={styles.dataHint}>{t("preferences.logsHint")}</p>
                  <ToggleRow
                    label="Backup automático"
                    hint="Cria um backup ao iniciar e a cada 6 horas, mantendo os 30 mais recentes."
                    checked={draft.autoBackup}
                    onChange={(checked) => patch({ autoBackup: checked })}
                  />
                  <div className={styles.row}>
                    <span className={styles.rowLabel}>Pasta do backup</span>
                    <span
                      className={styles.folderPath}
                      title={draft.backupFolder}
                    >
                      {draft.backupFolder || "Nenhuma pasta escolhida"}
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
                    Exporta tarefas, projetos, seções, etiquetas, filtros,
                    templates, lembretes, comentários, anexos e preferências em
                    JSON. O backup automático é totalmente local. “Mesclar”
                    adiciona itens que ainda não existem e mantém os dados
                    atuais; etiquetas com o mesmo nome são reaproveitadas.
                  </p>
                </>
              ) : null}
              {section === "updates" ? (
                <>
                  <div className={styles.row}>
                    <span className={styles.rowLabel}>Versão atual</span>
                    <span className={styles.folderPath}>
                      v{updateStatus?.currentVersion ?? "—"}
                    </span>
                    <div className={styles.dataActions}>
                      <button
                        className={styles.dataButton}
                        onClick={() => void checkUpdates()}
                        disabled={
                          updateBusy || updateStatus?.state === "checking"
                        }
                      >
                        {updateStatus?.state === "checking"
                          ? "Verificando…"
                          : "Verificar agora"}
                      </button>
                      <button
                        className={styles.dataButton}
                        onClick={() => void openRelease()}
                      >
                        Abrir releases
                      </button>
                      {updateStatus?.state === "available" ? (
                        <button
                          className={styles.dataButton}
                          onClick={() => void downloadUpdate()}
                          disabled={updateBusy}
                        >
                          Baixar atualização
                        </button>
                      ) : null}
                      {updateStatus?.state === "downloaded" ? (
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
                    onChange={(checked) =>
                      patch({ checkUpdatesOnStartup: checked })
                    }
                  />
                  <ToggleRow
                    label="Baixar automaticamente"
                    hint="Quando uma atualização for encontrada, baixa em segundo plano."
                    checked={draft.autoDownloadUpdates}
                    onChange={(checked) =>
                      patch({ autoDownloadUpdates: checked })
                    }
                  />
                  <p className={styles.dataHint}>
                    {t("preferences.updatesNote")}
                  </p>
                </>
              ) : null}
            </div>
          </div>
        </div>
      </Dialog>
      <TodoistReportDialog
        summary={todoistReport}
        onClose={() => setTodoistReport(null)}
      />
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
  );
}

function ToggleRow({
  label,
  hint,
  checked,
  onChange,
}: {
  label: string;
  hint: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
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
  );
}
