import { execFileSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { _electron as electron } from '@playwright/test'

const root = path.resolve(import.meta.dirname, '..')
const executable =
  process.env.REA_SCREENSHOT_BIN ??
  path.join(root, 'release/linux-unpacked/rea-todoist')
const output = path.join(root, 'docs/screenshots')
mkdirSync(output, { recursive: true })

const now = new Date()
/** The layout lives in the "Mostrar" popover since plan E45. */
async function chooseLayout(page, name) {
  await page.getByRole('button', { name: /^Mostrar(: \d+)?$/ }).click()
  await page.getByRole('dialog', { name: 'Opções de visão' }).getByRole('radio', { name, exact: true }).click()
  await page.keyboard.press('Escape')
  // Escape gives the focus back to the button; no focus ring in the picture.
  await page.evaluate(() => document.activeElement?.blur())
}

function dateKey(offset) {
  const date = new Date(now)
  date.setDate(date.getDate() + offset)
  return localDay(date)
}
function localDay(date) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(
    date.getDate()
  ).padStart(2, '0')}`
}
function iso(offset, hour = 9) {
  const date = new Date(now)
  date.setDate(date.getDate() + offset)
  date.setHours(hour, 0, 0, 0)
  return date.toISOString()
}

const createdAt = iso(-20, 8)
const project = (id, name, color, order, favorite = 0, style = 'list') => ({
  id,
  name,
  color,
  parent_id: null,
  child_order: order,
  is_favorite: favorite,
  view_style: style,
  description: '',
  created_at: createdAt,
  updated_at: createdAt,
  deleted_at: null,
  archived_at: null
})
const section = (id, projectId, name, order) => ({
  id,
  project_id: projectId,
  name,
  section_order: order,
  created_at: createdAt,
  updated_at: createdAt,
  deleted_at: null
})
const label = (id, name, color, order) => ({
  id,
  name,
  color,
  is_favorite: 0,
  label_order: order,
  created_at: createdAt,
  updated_at: createdAt,
  deleted_at: null
})
const filter = (id, name, query, color, order) => ({
  id,
  name,
  query,
  color,
  filter_order: order,
  is_favorite: 0,
  created_at: createdAt,
  updated_at: createdAt,
  deleted_at: null
})
const task = (
  id,
  content,
  options = {}
) => ({
  id,
  content,
  description: options.description ?? '',
  project_id: options.projectId ?? null,
  section_id: options.sectionId ?? null,
  parent_id: options.parentId ?? null,
  priority: options.priority ?? 4,
  due_date: options.dueDate ?? null,
  due_datetime: options.dueDatetime ?? null,
  due_timezone: options.dueDatetime ? 'America/Sao_Paulo' : null,
  duration_amount: options.minutes ?? null,
  duration_unit: options.minutes ? 'minute' : null,
  due_string: null,
  is_recurring: 0,
  recurrence: null,
  child_order: options.order ?? 1,
  is_completed: options.completed ? 1 : 0,
  completed_at: options.completed ? iso(options.completedOffset ?? -1, 16) : null,
  created_at: createdAt,
  updated_at: options.completed ? iso(options.completedOffset ?? -1, 16) : createdAt,
  deleted_at: null,
  archived_at: null
})
const link = (taskId, labelId) => ({ task_id: taskId, label_id: labelId })

// Include timed work in the visible week even when the capture runs
// late in the day. Both examples stay on today's calendar.
const demoHour = Math.min(21, now.getHours() + 1)
const tasks = [
  task('demo-inbox-1', 'Revisar proposta do cliente', {
    description: 'Revisar escopo, prazos e valores antes de enviar a proposta final.',
    minutes: 15,
    priority: 1,
    dueDate: dateKey(0),
    order: 1
  }),
  task('demo-inbox-2', 'Responder e-mail sobre contrato', {
    priority: 2,
    dueDate: dateKey(0),
    dueDatetime: iso(0, demoHour),
    minutes: 90,
    order: 2
  }),
  task('demo-inbox-3', 'Planejar viagem de fim de ano', {
    description: 'Comparar passagens, hospedagem e datas.',
    priority: 3,
    dueDate: dateKey(3),
    order: 3
  }),
  task('demo-inbox-4', 'Ler capítulo 4 do livro', {
    priority: 4,
    order: 4
  }),
  task('demo-inbox-5', 'Preparar apresentação', {
    description: 'Apresentação de resultados do trimestre.',
    priority: 2,
    dueDate: dateKey(1),
    order: 5
  }),
  task('demo-sub-1', 'Montar slides', {
    projectId: null,
    parentId: 'demo-inbox-5',
    priority: 3,
    dueDate: dateKey(1),
    order: 6
  }),
  task('demo-sub-2', 'Ensaiar a fala', {
    projectId: null,
    parentId: 'demo-inbox-5',
    priority: 3,
    dueDate: dateKey(1),
    order: 7
  }),
  task('demo-work-1', 'Fechar relatório mensal', {
    projectId: 'demo-work',
    priority: 1,
    dueDate: dateKey(0),
    dueDatetime: iso(0, demoHour + 1),
    minutes: 45,
    order: 1
  }),
  task('demo-personal-1', 'Comprar presentes de fim de ano', {
    projectId: 'demo-personal',
    priority: 3,
    dueDate: dateKey(5),
    order: 1
  }),
  task('demo-product-1', 'Definir escopo do MVP', {
    projectId: 'demo-product',
    sectionId: 'demo-section-plan',
    priority: 1,
    dueDate: dateKey(2),
    order: 1
  }),
  task('demo-product-2', 'Pesquisar concorrentes', {
    projectId: 'demo-product',
    sectionId: 'demo-section-plan',
    priority: 3,
    dueDate: dateKey(4),
    order: 2
  }),
  task('demo-product-3', 'Criar protótipo navegável', {
    projectId: 'demo-product',
    sectionId: 'demo-section-doing',
    priority: 2,
    dueDate: dateKey(1),
    order: 3
  }),
  task('demo-product-4', 'Validar com usuários', {
    projectId: 'demo-product',
    sectionId: 'demo-section-doing',
    priority: 2,
    dueDate: dateKey(6),
    order: 4
  }),
  task('demo-product-5', 'Kickoff do projeto', {
    projectId: 'demo-product',
    sectionId: 'demo-section-done',
    priority: 4,
    order: 5,
    completed: true,
    completedOffset: -1
  }),
  task('demo-done-1', 'Enviar prévia do relatório', {
    projectId: 'demo-work',
    priority: 2,
    order: 8,
    completed: true,
    completedOffset: -1
  }),
  task('demo-done-2', 'Organizar arquivos do mês', {
    projectId: 'demo-work',
    priority: 3,
    order: 9,
    completed: true,
    completedOffset: -2
  }),
  task('demo-done-3', 'Revisar metas semanais', {
    projectId: 'demo-personal',
    priority: 2,
    order: 10,
    completed: true,
    completedOffset: -3
  }),
  task('demo-done-4', 'Atualizar planilha de horas', {
    projectId: 'demo-work',
    priority: 3,
    order: 11,
    completed: true,
    completedOffset: -4
  }),
  task('demo-done-5', 'Preparar pauta da reunião', {
    projectId: 'demo-work',
    priority: 1,
    order: 12,
    completed: true,
    completedOffset: -5
  }),
  task('demo-done-6', 'Fazer backup dos documentos', {
    projectId: 'demo-personal',
    priority: 3,
    order: 13,
    completed: true,
    completedOffset: -6
  })
]

const taskLinks = [
  link('demo-inbox-1', 'demo-label-work'),
  link('demo-inbox-1', 'demo-label-urgent'),
  link('demo-inbox-2', 'demo-label-work'),
  link('demo-inbox-3', 'demo-label-personal'),
  link('demo-inbox-4', 'demo-label-study'),
  link('demo-inbox-5', 'demo-label-work'),
  link('demo-sub-1', 'demo-label-work'),
  link('demo-sub-2', 'demo-label-work'),
  link('demo-work-1', 'demo-label-work'),
  link('demo-personal-1', 'demo-label-personal'),
  link('demo-product-1', 'demo-label-work'),
  link('demo-product-2', 'demo-label-study'),
  link('demo-product-3', 'demo-label-urgent'),
  link('demo-product-4', 'demo-label-work'),
  link('demo-done-1', 'demo-label-work'),
  link('demo-done-2', 'demo-label-work'),
  link('demo-done-3', 'demo-label-personal'),
  link('demo-done-4', 'demo-label-work'),
  link('demo-done-5', 'demo-label-work'),
  link('demo-done-6', 'demo-label-personal')
]

const comments = [
  {
    id: 'demo-comment-1',
    task_id: 'demo-inbox-1',
    content: 'O cliente pediu para destacar o prazo de entrega.',
    posted_at: iso(-1, 14),
    updated_at: iso(-1, 14),
    deleted_at: null
  },
  {
    id: 'demo-comment-2',
    task_id: 'demo-inbox-1',
    content: 'Valores conferidos com a planilha de custos.',
    posted_at: iso(-1, 16),
    updated_at: iso(-1, 16),
    deleted_at: null
  }
].map(row => ({ ...row, search_text: row.content.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim() }))

const settings = [
  ['theme', 'light'],
  ['timeFormat', '24'],
  ['startOfWeek', 'monday'],
  ['stayInTray', false],
  ['openAtLogin', false],
  ['notifications', true],
  ['autoBackup', false],
  ['backupFolder', ''],
  ['checkUpdatesOnStartup', false],
  ['autoDownloadUpdates', false]
].map(([key, value]) => ({ key, value: JSON.stringify(value) }))

const completions = tasks.filter(task => task.is_completed).map(task => ({
  id: 'completion-' + task.id, task_id: task.id, project_id: task.project_id,
  content: task.content, priority: task.priority, due_date: task.due_date, is_recurring: task.is_recurring,
  completed_at: task.completed_at, completed_day: localDay(new Date(task.completed_at))
}))

const backup = {
  formatVersion: 2,
  schemaVersion: 26,
  appVersion: JSON.parse(readFileSync(path.join(root, 'package.json'), 'utf8')).version,
  exportedAt: new Date().toISOString(),
  tables: {
    projects: [
      project('demo-work', 'Trabalho', 'blue', 1, 1),
      project('demo-personal', 'Pessoal', 'green', 2),
      project('demo-product', 'Lançamento do produto', 'orange', 3, 0, 'board')
    ],
    sections: [
      section('demo-section-plan', 'demo-product', 'Planejamento', 1),
      section('demo-section-doing', 'demo-product', 'Em andamento', 2),
      section('demo-section-done', 'demo-product', 'Concluído', 3)
    ],
    labels: [
      label('demo-label-work', 'trabalho', 'red', 1),
      label('demo-label-urgent', 'urgente', 'orange', 2),
      label('demo-label-personal', 'pessoal', 'green', 3),
      label('demo-label-study', 'estudos', 'blue', 4)
    ],
    filters: [
      filter('demo-filter-focus', 'Foco de hoje', 'today & p1', 'red', 1),
      filter('demo-filter-work', 'Trabalho aberto', '#Trabalho & !completed', 'blue', 2)
    ],
    templates: [],
    tasks,
    task_labels: taskLinks,
    comments,
    attachments: [],
    reminders: [],
    task_completions: completions,
    focus_sessions: [{
      id: 'demo-focus', task_id: 'demo-done-1', occurrence: '', completion_id: 'completion-demo-done-1',
      due_date: null, due_datetime: null, estimate_amount: 60, estimate_unit: 'minute',
      started_at: iso(-1, 15), started_day: dateKey(-1), measured_at: iso(-1, 16), ended_at: iso(-1, 16),
      elapsed_ms: 45 * 60_000, elapsed_by_day: JSON.stringify([[dateKey(-1), 45 * 60_000]]),
      state: 'finished', revision: 4
    }],
    external_refs: [],
    settings
  },
  files: {}
}

// `npm run screenshots -- --demo-backup=<file>` only writes the demo data,
// with dates relative to today, for the manual validation script
// (docs/manual-test-matrix.md, plan E2a); nothing is launched.
const demoTarget = process.argv.find((argument) => argument.startsWith('--demo-backup='))
if (demoTarget) {
  const file = path.resolve(demoTarget.slice('--demo-backup='.length))
  writeFileSync(file, JSON.stringify(backup, null, 2), 'utf8')
  console.log(`[demo] backup de demonstração gravado em ${file}`)
  process.exit(0)
}

const profile = mkdtempSync(path.join(tmpdir(), 'reado-screens-'))
const backupPath = path.join(profile, 'demo.json')
writeFileSync(backupPath, JSON.stringify(backup), 'utf8')

const env = { ...process.env, ELECTRON_DISABLE_SECURITY_WARNINGS: 'true' }
const appArgs = [
  '--no-sandbox',
  '--disable-dev-shm-usage',
  `--user-data-dir=${profile}`
]

try {
  execFileSync(executable, [...appArgs, `--import-backup=${backupPath}`], {
    env,
    stdio: 'pipe'
  })

  const app = await electron.launch({ executablePath: executable, args: appArgs, env })
  const page = await app.firstWindow()
  await page.waitForLoadState('domcontentloaded')
  // The app opens on its start page (Today since plan E50c): to the Inbox.
  await page
    .getByRole('navigation', { name: 'Navegação principal' })
    .getByRole('button', { name: /^Entrada/ })
    .click()
  await page.getByRole('heading', { name: 'Entrada', exact: true }).waitFor()
  await app.evaluate(({ BrowserWindow }) => {
    const window = BrowserWindow.getAllWindows()[0]
    window?.setSize(1440, 900)
    window?.center()
  })
  await page.waitForTimeout(500)

  const shot = async (name) => {
    await page.screenshot({ path: path.join(output, name) })
    console.log(`[screenshots] ${name}`)
  }

  const nav = page.getByRole('navigation', { name: 'Navegação principal' })
  const sidebar = page.getByRole('complementary')
  await shot('01-inbox.png')

  await nav.getByRole('button', { name: /^Hoje/ }).click()
  await page.waitForTimeout(250)
  await shot('02-today.png')

  await sidebar.getByRole('button', { name: /^Lançamento do produto/ }).click()
  await chooseLayout(page, 'Painel')
  await page.waitForTimeout(350)
  await shot('03-board.png')

  await nav.getByRole('button', { name: /^Entrada/ }).click()
  await page.getByText('Revisar proposta do cliente', { exact: true }).click()
  await page.waitForTimeout(300)
  await shot('04-task-detail.png')
  await page.getByRole('button', { name: 'Fechar detalhes' }).click()

  // Out of the fixed views since plan E52: Relatórios, its title menu.
  await nav.getByRole('button', { name: /^Relatórios/ }).click()
  await page.getByRole('heading', { level: 1 }).getByRole('button').first().click()
  await page.getByRole('menuitem', { name: 'Produtividade' }).click()
  await page.waitForTimeout(300)
  await shot('05-productivity.png')
  // Productivity opens as a dialog (plan E69): close it before moving on.
  await page.keyboard.press('Escape')
  await page.getByRole('dialog').waitFor({ state: 'hidden' })

  await nav.getByRole('button', { name: /^Em breve/ }).click()
  await chooseLayout(page, 'Calendário')
  await page.waitForTimeout(300)
  await shot('06-calendar.png')

  // Settings live in the top button's menu since plan E66.
  await page.getByRole('complementary').getByRole('button', { name: /ReaDo/ }).first().click()
  await page.getByRole('menuitem', { name: 'Configurações' }).click()
  // Two panes since plan E50: the Updates section from the navigation.
  await page
    .getByRole('dialog', { name: 'Configurações' })
    .getByRole('navigation', { name: 'Seções das preferências' })
    .getByRole('button', { name: 'Atualizações', exact: true })
    .click()
  await page.waitForTimeout(250)
  await shot('07-updates.png')
  await page.keyboard.press('Escape')

  await nav.getByRole('button', { name: /^Entrada/ }).click()
  await page.keyboard.press('q')
  const quickAdd = page.getByRole('dialog', { name: 'Adicionar tarefa' })
  await quickAdd.getByRole('textbox', { name: 'Adicionar tarefa' }).fill(
    'Planejar viagem amanhã às 15h @pessoal'
  )
  await page.waitForTimeout(250)
  await shot('08-quick-add.png')

  await app.evaluate(({ app }) => app.exit(0))
  await app.close().catch(() => {})
} finally {
  rmSync(profile, { recursive: true, force: true })
}
