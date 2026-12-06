import type { Catalog } from './index'

/**
 * English catalog, complete since plan E27c2 (a test checks every pt-BR key
 * and its parameters); pt-BR stays the fallback.
 */
export const en: Catalog = {
  common: {
    cancel: 'Cancel',
    confirm: 'Confirm',
    save: 'Save',
    close: 'Close',
    delete: 'Delete',
    undo: 'Undo',
    redo: 'Redo'
  },
  toast: {
    close: 'Dismiss'
  },
  commands: {
    quickAdd: 'Add task',
    search: 'Search tasks, projects and labels',
    palette: 'Command palette',
    preferences: 'Preferences',
    help: 'Keyboard shortcuts',
    goInbox: 'Go to Inbox',
    goToday: 'Go to Today',
    goUpcoming: 'Go to Upcoming',
    goProductivity: 'Go to Productivity',
    goArchive: 'Go to Archive',
    undo: 'Undo',
    redo: 'Redo',
    nextTask: 'Next task',
    previousTask: 'Previous task',
    firstTask: 'First task of the list',
    lastTask: 'Last task of the list',
    openTask: 'Open task',
    editTask: 'Edit the title',
    completeTask: 'Complete the task',
    priority1: 'Priority 1',
    priority2: 'Priority 2',
    priority3: 'Priority 3',
    priority4: 'Priority 4',
    scheduleTask: 'Pick the date',
    moveTask: 'Move to…',
    deleteTask: 'Delete the task',
    selectTask: 'Select',
    indentTask: 'Indent',
    outdentTask: 'Outdent',
    copyTaskLink: 'Copy task link',
    taskMenu: 'Task menu',
    dismiss: 'Close or cancel',
    toggleSidebar: 'Show or hide the sidebar',
    focusSidebar: 'Move the focus between the sidebar and the view',
    toggleAll: 'Collapse or expand everything in the view',
    quickAddProject: 'Pick the project',
    quickAddSection: 'Pick the section',
    quickAddLabel: 'Add a label',
    quickAddPriority: 'Set the priority',
    quickAddReminder: 'Add a reminder',
    quickAddDescription: 'Go to the description',
    goBack: 'Go back to the previous view',
    goForward: 'Go forward to the next view',
    goHome: 'Go to the home view',
    goProjectPicker: 'Open a project…',
    goSectionPicker: 'Open a section…',
    goLabelPicker: 'Open a label…',
    openInProject: 'Open the task in its project',
    commentTask: 'Comment on the task',
    removeDate: 'Remove the date',
    changePriority: 'Pick the priority…',
    changeLabels: 'Change the labels',
    reminders: 'Reminders',
    editBelow: 'Edit the task below',
    editAbove: 'Edit the task above',
    addTaskBottom: 'New task at the end of the list',
    addTaskTop: 'New task at the top of the list',
    toggleSubtasks: 'Expand or collapse the sub-tasks',
    addProject: 'Add project',
    keyDelete: 'Delete',
    globalQuickAdd: 'Add a task from anywhere',
    goEmpty: 'Nothing with that name.',
    keyEsc: 'Esc',
    saveNext: 'Save and create another',
    saveBelow: 'Save and create another below',
    saveAbove: 'Save and create another above',
    extendDown: 'Also select the task below',
    extendUp: 'Also select the task above',
    selectAll: 'Select all tasks',
    focusBulkBar: 'Go to the selection bar',
    addSection: 'Add section',
    toggleLayout: 'Change the layout',
    sortDate: 'Sort by date',
    sortPriority: 'Sort by priority',
    sortName: 'Sort by name',
    projectActions: 'Project actions',
    calendarToday: 'Back to today',
    calendarNext: 'Next week or month',
    calendarPrev: 'Previous week or month',
    pickUp: 'Pick the task up to move it',
    dragMove: 'Move it to another place',
    dragDrop: 'Drop it',
    dragCancel: 'Put it back where it was',
    dragToSidebar: 'Take it to the sidebar and back',
    setDeadline: 'Pick the deadline…',
    removeDeadline: 'Remove the deadline',
    quickAddDeadline: 'Set the deadline',
    goCompleted: 'Go to Completed',
    goActivity: 'Go to Activity',
    importTemplateCsv: 'Import CSV as template',
    then: 'then',
    groups: {
      desktop: 'Desktop',
      general: 'General',
      quickAdd: 'Quick add',
      navigate: 'Navigate',
      editTask: 'Edit task',
      addTask: 'Add a task in the list',
      subtask: 'Sub-tasks',
      projects: 'Projects',
      moveByKeyboard: 'Move by keyboard',
      calendar: 'Calendar and Upcoming'
    },
    helpFooter: 'Shortcuts are ignored while you type in a field.',
    helpClose: 'Close help',
    taskSection: 'Task: {content}',
    goProject: 'Go to project {name}',
    goLabel: 'Go to label @{name}',
    goFilter: 'Go to filter {name}',
    space: 'Space',
    or: 'or'
  },
  palette: {
    placeholder: 'Type a command…',
    input: 'Command',
    empty: 'No command found.',
    actions: 'Actions',
    navigation: 'Navigation',
    navigate: 'move',
    run: 'run',
    themeLight: 'Use light theme',
    themeDark: 'Use dark theme'
  },
  dnd: {
    item: 'item',
    instructions:
      'To pick up an item, press Space or Enter. Use the arrow keys to move it and Space or Enter again to drop it. Esc cancels.',
    start: 'Picked up {item}.',
    over: '{item} is over {target}.',
    outside: '{item} is not over a place to drop.',
    end: '{item} dropped on {target}.',
    dropped: '{item} dropped.',
    sidebarOver: 'In the sidebar: {target}. Space drops it here; F6 goes back to the list.',
    sidebarBack: 'Back in the list.',
    sidebarDropped: 'Dropped on {target}.',
    cancel: 'Dragging cancelled. {item} went back.'
  },
  taskMenu: {
    postpone: 'Postpone',
    completeForever: 'Complete forever',
    label: 'Task actions',
    more: 'More task actions',
    schedule: 'Schedule',
    schedulePick: 'Pick a date…',
    priority: 'Priority',
    priorityItem: 'Priority {priority}',
    move: 'Move to…',
    indent: 'Indent',
    outdent: 'Outdent',
    duplicate: 'Duplicate',
    copyLink: 'Copy link',
    copyText: 'Copy as text',
    textCopied: 'Task text copied',
    linkCopied: 'Task link copied',
    addAbove: 'Add task above',
    addBelow: 'Add task below',
    archive: 'Archive task',
    delete: 'Delete task',
    deleteTitle: 'Delete task?',
    deleteDescription: '“{content}” will be deleted with its subtasks.',
    deleteConfirm: 'Delete',
    duplicated: 'Task duplicated'
  },
  recurrence: {
    describe: {
      hourly: { one: 'Every hour', other: 'Every {count} hours' },
      daily: { one: 'Every day', other: 'Every {count} days' },
      weekly: { one: 'Every week', other: 'Every {count} weeks' },
      workdays: 'Every weekday',
      monthly: { one: 'Every month', other: 'Every {count} months' },
      monthDay: 'on day {day}',
      lastDay: 'on the last day',
      nthWeekday: { f: 'on the {ordinal} {weekday}', m: 'on the {ordinal} {weekday}' },
      yearly: { one: 'Every year', other: 'Every {count} years' },
      times: { one: '{count} time', other: '{count} times' },
      until: 'until {date}'
    },
    ordinal: {
      f1: 'first',
      f2: 'second',
      f3: 'third',
      f4: 'fourth',
      fLast: 'last',
      m1: 'first',
      m2: 'second',
      m3: 'third',
      m4: 'fourth',
      mLast: 'last'
    }
  },
  recurrenceEditor: {
    title: 'Repeat',
    field: 'Repeat',
    trigger: 'Repeat: {value}',
    none: 'Does not repeat',
    invalid: 'Invalid recurrence',
    custom: 'Custom recurrence',
    fromCompletionShort: 'after completion',
    replacesCustom: 'The current rule ({rule}) does not fit the editor; applying replaces it.',
    frequency: 'Frequency',
    frequencies: { hourly: 'Hourly', daily: 'Daily', weekly: 'Weekly', monthly: 'Monthly', yearly: 'Yearly' },
    every: 'Every',
    units: {
      hourly: { one: 'hour', other: 'hours' },
      daily: { one: 'day', other: 'days' },
      weekly: { one: 'week', other: 'weeks' },
      monthly: { one: 'month', other: 'months' },
      yearly: { one: 'year', other: 'years' }
    },
    weekdays: 'Days of the week',
    monthDay: 'Day of the month',
    sameDay: 'Same day as the due date (day {day})',
    onDay: 'On day',
    dayOfMonth: 'Day of the month',
    lastDay: 'On the last day',
    nthWeekday: 'On the',
    which: 'Which',
    weekday: 'Weekday',
    end: 'Ends',
    never: 'Never',
    after: 'After',
    times: 'times',
    until: 'On',
    fromCompletion: 'Repeat after completion',
    next: 'Next: {dates}',
    remove: 'Do not repeat',
    apply: 'Apply'
  },
  reschedule: {
    postpone: 'Postpone',
    button: 'Reschedule',
    bulk: 'Date'
  },
  archiveMenu: {
    label: 'Archived task actions',
    restore: 'Restore',
    delete: 'Delete'
  },
  moveDialog: {
    sectionTitle: 'Move section',
    searchProject: 'Type a project name',
    emptyProject: 'No project with that name',
    title: 'Move task',
    search: 'Search project or section',
    inbox: 'Inbox',
    current: 'Current place',
    empty: 'No project or section with that name'
  },
  panel: {
    editDescription: 'Edit description'
  },
  comments: {
    edit: 'Edit comment',
    editLabel: 'Comment text',
    edited: '(edited)',
    deleted: 'Comment deleted',
    confirmTitle: 'Delete comment with attachment?',
    confirmDescription: { one: 'The attachment goes too (you can undo it for 30 days).', other: 'The {count} attachments go too (you can undo it for 30 days).' },
    confirmDelete: 'Delete'
  },
  calendar: {
    resizeDuration: 'Change the duration of {content}',
    mode: 'Calendar mode',
    month: 'Month',
    week: 'Week',
    previousMonth: 'Previous month',
    nextMonth: 'Next month',
    previousWeek: 'Previous week',
    nextWeek: 'Next week',
    today: 'Today',
    add: 'Add a task on this day',
    addOn: 'Add a task on {date}',
    allDay: 'All day',
    more: { one: '+{count} more', other: '+{count} more' },
    future: 'Future occurrences',
    futureOf: 'Next occurrence of “{content}”',
    noDate: 'No date',
    noDateHint: 'Drop a task here to remove its date.',
    dateRemoved: '“{content}” has no date now',
    taskCount: { one: '{count} task', other: '{count} tasks' },
    less: 'Show less'
  },
  board: {
    moveColumn: 'Move the {name} column',
    collapseColumn: 'Collapse the {name} column',
    expandColumn: 'Expand the {name} column',
    showMore: 'Show {count} more',
    tasks: 'Tasks',
    unsectioned: 'No section',
    complete: 'Complete task',
    priority: 'Priority {priority}',
    subtasks: { one: '{count} open subtask', other: '{count} open subtasks' },
    add: 'Add task',
    addPlaceholder: 'Add task…'
  },
  subtasks: {
    collapse: 'Collapse subtasks',
    expand: 'Expand subtasks',
    cannotIndent: 'There is no task above, at the same level, to become the parent'
  },
  toasts: {
    templateDeleted: 'Template deleted',
    created: { one: '{count} task created', other: '{count} tasks created' },
    postponed: { one: '{count} task postponed', other: '{count} tasks postponed' },
    completed: 'Task completed',
    deleted: 'Task deleted',
    archived: { one: '{count} task archived', other: '{count} tasks archived' },
    updated: { one: '{count} task updated', other: '{count} tasks updated' }
  },
  quickAdd: {
    attachments: 'Attachments of the new task',
    description: 'Description',
    descriptionPlaceholder: 'Description',
    paste: {
      overflow: 'The text went past the name limit; the rest went to the description.',
      title: { one: 'Add {count} task?', other: 'Add {count} tasks?' },
      description: 'The pasted text has several lines. Date, priority, labels and project already typed apply to all of them.',
      oneTask: 'One task',
      perLine: 'One per line'
    },
    picker: { label: 'Suggestions', create: 'Create “{name}”' },
    preview: {
      section: '/{name}',
      newSection: '/{name} (new)',
      keepDate: 'Keep “{value}” in the title',
      recurring: 'recurring',
      priority: 'P{priority}',
      priorityLabel: 'Priority {priority}',
      newProject: '{name} (new)',
      reminderNeedsTime: 'reminder before needs a time',
      recurrenceUnsupported: 'recurrence not supported: no “except”, one time and one pattern only'
    }
  },
  completedView: {
    title: 'Completed',
    allProjects: 'All projects',
    inbox: 'Inbox',
    anyDate: 'Any date',
    today: 'Today',
    last7: 'Last 7 days',
    last30: 'Last 30 days',
    youCompleted: 'You completed',
    empty: 'No completed tasks here.',
    projectFilter: 'Project',
    dateFilter: 'Date'
  },
  quickFind: {
    title: 'Search',
    input: 'Search tasks, projects and labels',
    placeholder: 'Search or type a command…',
    recent: 'Recent',
    projects: 'Projects',
    sections: 'Sections',
    labels: 'Labels',
    filters: 'Filters',
    tasks: 'Tasks',
    completed: 'Completed',
    commands: 'Commands',
    actions: 'Actions',
    searchCompleted: 'Search completed tasks',
    saveAsFilter: 'Save as filter',
    empty: 'No results for “{query}”.'
  },
  deadline: {
    field: 'Deadline',
    none: 'No deadline',
    trigger: 'Deadline: {value}',
    clear: 'Remove deadline',
    badge: 'Deadline: {value}'
  },
  archive: {
    sections: 'Sections',
    sectionTasks: { one: '{count} task', other: '{count} tasks' }
  },
  activity: {
    titleWith: 'Activity: {report}',
    reports: 'Reports',
    presets: {
      all: 'All activity',
      myCompleted: 'My completed tasks',
      recentlyAdded: 'Recently added tasks',
      recentlyCompleted: 'Recently completed tasks'
    },
    title: 'Activity',
    export: 'Export',
    exported: 'Activity exported',
    empty: 'No activity here.',
    loadMore: 'Load more',
    allActions: 'All actions',
    someActions: { one: '{count} action', other: '{count} actions' },
    actionFilter: 'Filter by action',
    clearActions: 'Clear the action filter',
    clearAll: 'Clear all',
    taskHistory: 'Activity',
    groups: { task: 'Tasks', comment: 'Comments', project: 'Projects', section: 'Sections' },
    kinds: {
      task: {
        added: 'Added tasks',
        updated: 'Updated tasks',
        completed: 'Completed tasks',
        uncompleted: 'Uncompleted tasks',
        deleted: 'Deleted tasks',
        moved: 'Moved tasks',
        archived: 'Archived tasks',
        unarchived: 'Unarchived tasks'
      },
      comment: { added: 'Added comments', deleted: 'Deleted comments' },
      project: {
        added: 'Added projects',
        updated: 'Updated projects',
        archived: 'Archived projects',
        unarchived: 'Unarchived projects',
        deleted: 'Deleted projects',
        moved: 'Moved projects'
      },
      section: {
        added: 'Added sections',
        updated: 'Updated sections',
        archived: 'Archived sections',
        unarchived: 'Unarchived sections',
        deleted: 'Deleted sections',
        moved: 'Moved sections'
      }
    },
    phrases: {
      task: {
        added: 'You added {item}',
        updated: 'You updated {item}',
        completed: 'You completed {item}',
        uncompleted: 'You marked {item} as not completed',
        deleted: 'You deleted {item}',
        moved: 'You moved {item}',
        archived: 'You archived {item}',
        unarchived: 'You unarchived {item}'
      },
      comment: { added: 'You commented on {item}', deleted: 'You deleted a comment on {item}' },
      project: {
        added: 'You added the project {item}',
        updated: 'You updated the project {item}',
        archived: 'You archived the project {item}',
        unarchived: 'You unarchived the project {item}',
        deleted: 'You deleted the project {item}',
        moved: 'You moved the project {item}'
      },
      section: {
        added: 'You added the section {item}',
        updated: 'You updated the section {item}',
        archived: 'You archived the section {item}',
        unarchived: 'You unarchived the section {item}',
        deleted: 'You deleted the section {item}',
        moved: 'You moved the section {item}'
      }
    }
  },
  projectCsv: {
    exportTitle: 'Export as CSV',
    exportBody: 'By default, the CSV uses relative dates: "tomorrow" becomes "+1 day".',
    relativeDates: 'Use relative dates',
    exportConfirm: 'Export',
    exported: 'Project exported',
    importTitle: 'Import from CSV',
    importConfirmTitle: 'Import into the project?',
    importBody: { one: '{count} task and the file’s sections go into “{project}”.', other: '{count} tasks and the file’s sections go into “{project}”.' },
    importConfirm: 'Import',
    imported: 'CSV imported',
    templateTitle: 'Import CSV as template',
    templateCreated: 'Template “{name}” created',
  },
  projects: {
    duplicated: 'Project duplicated'
  },
  sections: {
    deleted: 'Section deleted',
    archived: 'Section archived',
    moved: 'Section moved',
    duplicated: 'Section duplicated',
    linkCopied: 'Section link copied',
    moveTitle: 'Move section?',
    moveBody: {
      one: 'The section “{name}” and its {count} task go to “{project}”.',
      other: 'The section “{name}” and its {count} tasks go to “{project}”.'
    },
    moveConfirm: 'Move',
    restored: 'Section unarchived',
    archiveTitle: 'Archive section?',
    archiveBody: {
      one: 'The section “{name}” will be archived with its {count} task.',
      other: 'The section “{name}” will be archived with its {count} tasks.'
    },
    archiveConfirm: 'Archive',
    unarchive: 'Unarchive',
    archivedCount: { one: '+{count} archived section', other: '+{count} archived sections' },
    deleteBody: {
      one: 'The “{name}” section and its {count} task will be deleted. You can undo it right after.',
      other: 'The “{name}” section and its {count} tasks will be deleted. You can undo it right after.'
    }
  },
  dueDatePicker: {
    durationBadge: 'Duration: {value}',
    duration: 'Duration',
    noDuration: 'No duration',
    deadlineLabel: 'Pick the deadline',
    noDeadline: 'No deadline',
    trigger: 'Due date: {value}',
    noDate: 'No date',
    label: 'Pick a date',
    inputLabel: 'Type a date',
    placeholder: 'tomorrow 3pm, every monday, the 10th…',
    notUnderstood: 'That date was not understood',
    clears: 'Removes the date',
    repeats: 'repeats',
    quick: {
      today: 'Today',
      tomorrow: 'Tomorrow',
      weekend: 'This weekend',
      nextWeek: 'Next week',
      none: 'No date'
    },
    previousMonth: 'Previous month',
    nextMonth: 'Next month',
    time: 'Time',
    removeTime: 'No time',
    clear: 'Remove due date'
  },
  menus: {
    project: {
      label: 'Project actions',
      edit: 'Edit project',
      favorite: 'Add to favorites',
      unfavorite: 'Remove from favorites',
      addSection: 'Add section',
      saveTemplate: 'Save as template',
      addSubproject: 'Add subproject',
      actions: 'Project actions',
      duplicate: 'Duplicate',
      activity: 'View activity',
      importExport: 'Import and export',
      importCsv: 'Import from CSV',
      exportCsv: 'Export as CSV',
      archive: 'Archive project',
      delete: 'Delete project'
    },
    label: {
      label: 'Label actions',
      edit: 'Edit label',
      favorite: 'Add to favorites',
      unfavorite: 'Remove from favorites',
      delete: 'Delete label'
    },
    filter: {
      label: 'Filter actions',
      edit: 'Edit filter',
      favorite: 'Add to favorites',
      unfavorite: 'Remove from favorites',
      delete: 'Delete filter'
    },
    section: { label: 'Section actions', rename: 'Rename section', move: 'Move to…', duplicate: 'Duplicate', copyLink: 'Copy link to section', archive: 'Archive', delete: 'Delete section' }
  },
  completed: {
    recurringBadge: 'recurring',
    recurringTitle: 'Completed today; the next occurrence is still in the list',
    showMore: 'Show more',
    shownOf: '{shown} of {total}'
  },
  productivity: {
    title: 'Productivity',
    emptyTitle: 'No completed tasks yet.',
    since: { one: '{count} task completed since {date}', other: '{count} tasks completed since {date}' },
    seeCompleted: 'See all completed tasks',
    tabs: { daily: 'Daily', weekly: 'Weekly', karma: 'Karma' },
    dailyGoal: 'Daily goal: {done}/{goal} tasks',
    weeklyGoal: 'Weekly goal: {done}/{goal} tasks',
    dailyGoalOff: 'Daily goal off',
    weeklyGoalOff: 'Weekly goal off',
    editGoal: 'Edit goal',
    streakDaily: { one: 'You met your goal {count} day in a row.', other: 'You met your goal {count} days in a row.' },
    streakWeekly: { one: 'You met your goal {count} week in a row.', other: 'You met your goal {count} weeks in a row.' },
    noStreakDaily: 'You are not on a streak.',
    noStreakWeekly: 'You are not on a weekly streak.',
    longestDaily: { one: 'Longest streak: {count} day', other: 'Longest streak: {count} days' },
    longestWeekly: { one: 'Longest streak: {count} week', other: 'Longest streak: {count} weeks' },
    last7Title: 'Completed in the last 7 days',
    last4WeeksTitle: 'Completed in the last 4 weeks',
    karmaLevel: 'You are {level}! ({points})',
    toNextLevel: { one: '{count} point to the next level', other: '{count} points to the next level' },
    topLevel: 'You are at the top level.',
    aboutLevels: 'About karma levels',
    karmaTrend: 'Karma trend',
    levels: {
      beginner: 'Beginner',
      novice: 'Novice',
      intermediate: 'Intermediate',
      professional: 'Professional',
      expert: 'Expert',
      master: 'Master',
      grandmaster: 'Grand Master',
      enlightened: 'Enlightened'
    },
    goalsAndKarma: 'Goals and karma settings',
    goalsSettings: 'Goal settings',
    celebrateDaily: 'Daily goal reached!',
    celebrateWeekly: 'Weekly goal reached!'
  },
  filters: {
    deleted: 'Filter deleted',
    issues: {
      empty: 'The query is empty',
      unclosedQuote: 'Unclosed quotes in the query',
      unclosedParen: 'Unclosed parenthesis',
      unexpectedToken: 'Unexpected “{token}” at position {position}',
      incomplete: 'Incomplete query',
      unknownLabel: 'There is no label @{name}',
      unknownProject: 'There is no project #{name}',
      unknownSection: 'No section is called /{name}',
      unknownPrefix: '“{prefix}” is not a known filter; the query searches for that text',
      invalidDue: '“{value}” is not a valid date (e.g. today, monday, may 3, YYYY-MM-DD, none)',
      invalidCreated: '“{value}” is not a valid creation date (e.g. today, -30 days, YYYY-MM-DD)',
      invalidDate: '“{value}” is not a valid date (e.g. today, monday, may 3, today at 2pm)',
      invalidPriority: '“{value}” is not a priority (use 1 to 4)'
    },
    dialog: {
      newTitle: 'New filter',
      editTitle: 'Edit filter',
      description:
        'Combine conditions with & (and), | (or), ! (not) and parentheses; a comma splits into lists. Names with spaces go in quotes (#"My project") and \\ escapes a character. ##Project includes subprojects, /Section finds the section and * is a wildcard (#Wor*).',
      name: 'Name',
      namePlaceholder: 'E.g. Urgent work',
      query: 'Query',
      queryPlaceholder: 'today & @work & !completed',
      examples: 'Examples:',
      matches: {
        one: '{count} open task matches',
        other: '{count} open tasks match'
      },
      color: 'Color',
      colorOption: 'Color {color}',
      save: 'Save filter',
      create: 'Create filter',
      saving: 'Saving…'
    },
    warningsLabel: 'Query warnings',
    createdOutside: 'Task created, but outside this filter',
    syntaxNotice: {
      one: 'The filter syntax changed (comma, /, *, ## and \\). Check the filter {names}.',
      other: 'The filter syntax changed (comma, /, *, ## and \\). Check the filters {names}.'
    },
    openTask: 'Open'
  },
  sidebar: {
    projectActions: 'More actions for {name}',
    open: 'Open the sidebar',
    close: 'Close the sidebar',
    toggleTitle: 'Open or close the sidebar (M)',
    search: 'Search',
    searchTitle: 'Search (Ctrl+K)',
    palette: 'Command palette',
    paletteTitle: 'Command palette (Ctrl+Shift+P)',
    darkTheme: 'Use dark theme',
    lightTheme: 'Use light theme',
    preferences: 'Preferences',
    preferencesTitle: 'Preferences (Ctrl+,)',
    addTask: 'Add task',
    addTaskTitle: 'Add task (Q)',
    mainNav: 'Main navigation',
    inbox: 'Inbox',
    today: 'Today',
    upcoming: 'Upcoming',
    productivity: 'Productivity',
    archive: 'Archived',
    favorites: 'Favorites',
    filtersAndLabels: 'Filters and labels',
    addFilter: 'Add filter',
    labelName: 'Label name',
    addLabel: 'Add label',
    reorderLabel: 'Reorder label',
    reorderFilter: 'Reorder filter',
    projects: 'Projects',
    projectName: 'Project name',
    addProject: 'Add project',
    reorderProject: 'Reorder project',
    dragToReorder: 'Drag to reorder',
    dragProjectHint: 'Drag to reorder; to the right makes it a subproject, to the left moves it up a level',
    showSubprojects: 'Show subprojects of {name}',
    hideSubprojects: 'Hide subprojects of {name}',
    templates: 'Templates',
    shortcutsHelp: 'Open shortcuts help',
    shortcutsHelpTitle: 'Shortcuts help (?)',
    shortcuts: 'Shortcuts',
    localBadge: 'Local',
    localBadgeTitle:
      'Your data stays on this computer only. The internet is used only to look for updates, when you ask.'
  },
  viewOptions: {
    layout: 'Layout',
    layouts: { list: 'List', board: 'Board', calendar: 'Calendar' },
    show: 'Display',
    showCount: 'Display: {count}',
    completed: 'Completed tasks',
    sortSection: 'Sort',
    filterSection: 'Filter',
    all: 'All',
    resetAll: 'Reset all',
    resetDone: 'View options reset',
    labelSearch: 'Type a label',
    filters: {
      due: 'Date',
      deadline: 'Deadline',
      created: 'Added',
      priority: 'Priority',
      label: 'Label'
    },
    presets: {
      today: 'Today',
      thisWeek: 'This week',
      next7: 'Next 7 days',
      thisMonth: 'This month',
      next30: 'Next 30 days',
      noDue: 'No due date',
      noDeadline: 'No deadline',
      created: { today: 'Today', last7: 'Last 7 days', last30: 'Last 30 days' }
    },
    button: 'View options',
    title: 'View options',
    groupBy: 'Group by',
    sortBy: 'Sort by',
    direction: 'Direction',
    asc: 'Ascending',
    desc: 'Descending',
    reset: 'Reset to default',
    dragHint: 'Drag to reorder works only with manual order and the default grouping.',
    defaultGroup: {
      inbox: 'None',
      today: 'Overdue and Today',
      upcoming: 'Days',
      project: 'Sections',
      label: 'None',
      filter: 'None'
    },
    groups: {
      none: 'None',
      dueDate: 'Date',
      deadline: 'Deadline',
      priority: 'Priority',
      project: 'Project',
      createdAt: 'Date added',
      label: 'Label'
    },
    sorts: {
      project: 'Project',
      manual: 'Manual',
      dueDate: 'Date',
      deadline: 'Deadline',
      priority: 'Priority',
      name: 'Name',
      createdAt: 'Date added'
    }
  },
  projectDialog: {
    editTitle: 'Edit project',
    newTitle: 'New project',
    newSubprojectTitle: 'New subproject',
    name: 'Name',
    color: 'Color',
    parent: 'Parent project',
    noParent: 'None (top-level project)',
    save: 'Save',
    create: 'Create project',
    saving: 'Saving…'
  },
  projectView: {
    breadcrumb: 'Project path',
    deleteTitle: 'Delete project?',
    deleteConfirm: 'Delete project',
    deleteDescription: 'The project “{name}” and all its tasks and sections will be removed.',
    deleteDescriptionWithSubprojects: {
      one: 'The project “{name}”, its subproject and all their tasks and sections will be removed.',
      other:
        'The project “{name}”, its {count} subprojects and all their tasks and sections will be removed.'
    }
  },
  onboarding: {
    text: 'Your tasks stay on your computer: no account and no cloud.'
  },
  search: {
    hint: 'Finds tasks by text or description, and also projects, sections and labels'
  },
  colors: {
    label: 'Color {color}',
    names: {
      berry_red: 'berry red',
      red: 'red',
      orange: 'orange',
      yellow: 'yellow',
      olive_green: 'olive green',
      lime_green: 'lime green',
      green: 'green',
      mint_green: 'mint green',
      teal: 'teal',
      sky_blue: 'sky blue',
      light_blue: 'light blue',
      blue: 'blue',
      grape: 'grape',
      violet: 'violet',
      lavender: 'lavender',
      magenta: 'magenta',
      salmon: 'salmon',
      charcoal: 'charcoal',
      grey: 'grey',
      taupe: 'taupe'
    }
  },
  /** Each language in its own name, in every catalog (plan E27c2). */
  languages: {
    ptBR: 'Português (Brasil)',
    en: 'English'
  },
  dates: {
    today: 'Today',
    tomorrow: 'Tomorrow',
    yesterday: 'Yesterday'
  },
  print: {
    boardNote: 'The board does not print. Switch the layout to List to print.'
  },
  menu: {
    app: { preferences: 'Preferences…' },
    file: { title: 'File', print: 'Print…', close: 'Close window', quit: 'Quit' },
    edit: {
      title: 'Edit',
      cut: 'Cut',
      copy: 'Copy',
      paste: 'Paste',
      pasteAndMatchStyle: 'Paste without formatting',
      selectAll: 'Select all'
    },
    view: {
      title: 'View',
      back: 'Back',
      forward: 'Forward',
      reload: 'Reload',
      resetZoom: 'Actual size',
      zoomIn: 'Zoom in',
      zoomOut: 'Zoom out',
      fullScreen: 'Full screen'
    },
    window: { title: 'Window', minimize: 'Minimize', onTop: 'Keep on top' },
    help: { title: 'Help', shortcuts: 'Keyboard shortcuts', logs: 'App logs', about: 'About {name}' }
  },
  tray: {
    open: 'Open ReaDo',
    quickAdd: 'Add task',
    overdue: 'Overdue',
    today: 'Today',
    seeAll: { one: 'See all ({count})', other: 'See all ({count})' },
    completed: 'Completed',
    favorites: 'Favorites',
    noFavorites: 'No favorites',
    preferences: 'Preferences',
    stayInTray: 'Keep in tray',
    quit: 'Quit'
  },
  badge: {
    tooltip: { one: 'ReaDo — 1 task for today', other: 'ReaDo — {count} tasks for today' },
    overlay: { one: '1 task for today', other: '{count} tasks for today' }
  },
  deepLink: {
    notFound: 'This item no longer exists in ReaDo.',
    invalid: 'ReaDo link not recognized.'
  },
  preferences: {
    startMinimized: 'Start minimized',
    startMinimizedHint: 'When it starts with the system, ReaDo stays in the tray.',
    shortcuts: {
      showApp: 'Show / hide ReaDo',
      quickAdd: 'Add a task from anywhere',
      quickAddHint: 'Opens Add task even with ReaDo in the background.',
      record: 'Record shortcut',
      recording: 'Press the shortcut…',
      clear: 'Clear the {name} shortcut',
      fallback: 'Ctrl+Space is used by another app; using {keys}.',
      errors: {
        taken: 'Another app already uses this shortcut.',
        invalid: 'This shortcut cannot be used.',
        conflict: 'This shortcut is already the Add task one.'
      }
    },
    backups: {
      intro: 'ReaDo keeps automatic copies of your projects, tasks and comments in the chosen folder, only when something changed. To go back to one, use Import.',
      now: 'Back up now',
      done: 'Backup done.',
      needFolder: 'Choose the backup folder first.',
      interval: 'Frequency',
      every6: 'Every 6 hours',
      every12: 'Every 12 hours',
      daily: 'Once a day',
      keep: 'Copies kept',
      keepHint: 'The oldest are deleted. Manual backups in the same folder stay.',
      list: 'Automatic backups',
      empty: 'No automatic backup yet.',
      show: 'Show in folder',
      manual: 'Manual backup'
    },
    sections: 'Preference sections',
    search: 'Search',
    sectionNames: {
      general: 'General',
      desktop: 'Desktop',
      theme: 'Theme',
      sidebar: 'Sidebar',
      productivity: 'Productivity',
      reminders: 'Reminders',
      notifications: 'Notifications',
      backups: 'Backups',
      updates: 'Updates'
    },
    general: {
      language: 'Language',
      languageSystem: 'Follow the system',
      startPage: 'Home view',
      dateTime: 'Date and time',
      dateFormat: 'Date format',
      nextWeek: 'Next week',
      nextWeekHint: 'The day tasks move to with "Next week".',
      weekend: 'Weekend',
      weekendHint: 'The day tasks move to with "Weekend".',
      sound: 'Sound effects',
      soundHint: 'Play a sound when a task is completed.',
      advanced: 'Advanced',
      weekdays: { '1': 'Monday', '2': 'Tuesday', '3': 'Wednesday', '4': 'Thursday', '5': 'Friday', '6': 'Saturday', '7': 'Sunday' }
    },
    sidebar: {
      viewHint: 'Show in the sidebar.',
      counts: 'Show task counts',
      countsHint: 'The number of tasks next to each view.'
    },
    productivity: {
      title: 'Productivity',
      karma: 'Karma',
      karmaHint: 'Earn points by completing tasks. Off, the points and the level leave the screen.',
      dailyGoal: 'Daily tasks',
      weeklyGoal: 'Weekly tasks',
      celebrations: 'Celebrate goals',
      celebrationsHint: 'A notice when you meet the day’s or the week’s goal.',
      daysOff: 'Days off',
      daysOffHint: 'On days off, the streak neither counts nor breaks.',
      weekdays: { '1': 'Mon', '2': 'Tue', '3': 'Wed', '4': 'Thu', '5': 'Fri', '6': 'Sat', '7': 'Sun' },
      vacation: 'Vacation mode',
      vacationHint: 'While it is on, your streak and karma stay as they are, even without meeting the goals.'
    },
    testReminder: 'Send a test reminder',
    testReminderUnsupported: 'This system does not show notifications',
    smartDates: 'Recognize dates while typing',
    smartDatesHint: 'Reads “tomorrow”, “friday 3pm” and “every monday” in Add task. Off, the date stays in the title.',
    resetRecurringSubtasks: 'Reopen subtasks when completing a recurring task',
    resetRecurringSubtasksHint: 'The next occurrence starts with its subtasks open again.',
    autoReminder: 'Automatic reminder',
    autoReminderOff: 'Off',
    globalShortcut: 'Global shortcut',
    globalShortcutHint: 'opens Add task',
    globalShortcutUnavailable:
      'No global shortcut available: Ctrl+Space and Ctrl+Shift+Space are taken by another program',
    logs: 'App logs',
    openLogs: 'Open folder',
    logsHint: 'Logs help to understand a problem: send the folder along when you report one. They may contain task names.',
    updatesNote:
      'Updates are optional. The app only reaches GitHub when you check or turn on the check at startup. On macOS, automatic install needs a signed app: for now, download the new version from the releases page.'
  },
  reminders: {
    deleted: 'Reminder deleted',
    label: 'Reminders',
    dateLabel: 'Reminder date',
    add: 'Add reminder',
    remove: 'Remove reminder',
    loading: 'Loading…',
    empty: 'No reminders',
    fired: 'past',
    actions: {
      complete: 'Complete',
      snooze30: 'Snooze 30 min',
      snooze3h: 'Snooze 3 h',
      tomorrow9: 'Tomorrow at 9:00',
      tomorrow9Am: 'Tomorrow at 9 AM'
    },
    testTitle: 'ReaDo test reminder',
    testBody: 'If you can see this, reminders will show up here.',
    modeGroup: 'Reminder type',
    modeAt: 'Date and time',
    modeBefore: 'Before the task',
    before: 'How long before',
    needsTime: 'Give the task a time to be reminded before it',
    suspended: 'suspended: the task has no time',
    relative: {
      atTime: 'At the time of the task',
      minutes: { one: '{count} min before', other: '{count} min before' },
      hours: { one: '{count} hour before', other: '{count} hours before' },
      days: { one: '{count} day before', other: '{count} days before' },
      weeks: { one: '{count} week before', other: '{count} weeks before' }
    },
    body: 'Reminder · {project}',
    bodyNoProject: 'Task reminder',
    lateBody: 'Late reminder · {project}',
    lateBodyNoProject: 'Late reminder',
    summaryTitle: { one: '{count} reminder', other: '{count} reminders' },
    summaryMore: { one: 'and 1 more', other: 'and {count} more' }
  },
  todoistImport: {
    rowLabel: 'Import from Todoist',
    button: 'CSV or JSON',
    importing: 'Importing…',
    dialogTitle: 'Import from Todoist',
    fileType: 'Todoist export',
    summary: {
      projects: { one: '{count} project', other: '{count} projects' },
      sections: { one: '{count} section', other: '{count} sections' },
      tasks: { one: '{count} task', other: '{count} tasks' },
      labels: { one: '{count} label', other: '{count} labels' },
      completions: { one: '{count} completed task in the history', other: '{count} completed tasks in the history' },
      alreadyImported: { one: '{count} item already imported before', other: '{count} items already imported before' }
    },
    skipped: {
      completed: { one: '{count} completed task not imported', other: '{count} completed tasks not imported' },
      deleted: { one: '{count} deleted item skipped', other: '{count} deleted items skipped' },
      archived: { one: '{count} archived item skipped', other: '{count} archived items skipped' }
    },
    done: 'Todoist: {summary}',
    reportTitle: 'Todoist import',
    reportWarnings: { one: '{count} warning', other: '{count} warnings' },
    close: 'Close',
    warnings: {
      noteWithoutTask: 'Line {line}: note without a task before it, skipped',
      unknownType: 'Line {line}: unknown type “{type}”, skipped',
      dateNotRecognized: '“{task}”: date “{text}” not recognized; the task came in without a date',
      recurrenceNotRecognized: '“{task}”: repeat “{text}” not recognized; the task came in without repeating',
      emptyContent: 'Task without text skipped ({id})',
      tooDeep: '“{task}”: subtask deeper than 5 levels, placed at level 5',
      noTasks: 'No tasks found in the file',
      inboxSections: {
        one: '{count} Inbox section not imported: ReaDo’s Inbox has no sections, and its tasks stayed there',
        other: '{count} Inbox sections not imported: ReaDo’s Inbox has no sections, and their tasks stayed there'
      },
      projectTooDeep: '“{project}”: subproject deeper than 3 levels, placed at the 3rd level',
      viewStyleChanged: '“{project}”: the “{style}” layout does not exist in ReaDo; the project came in as a list',
      projectNotes: {
        one: '{count} project comment not imported: ReaDo has no project comments',
        other: '{count} project comments not imported: ReaDo has no project comments'
      },
      locationReminders: {
        one: '{count} location reminder not imported',
        other: '{count} location reminders not imported'
      },
      reminderNeedsTime: {
        one: '{count} reminder before the task not imported: the task has no time',
        other: '{count} reminders before the task not imported: the tasks have no time'
      },
      filterUnsupported: 'Filter “{filter}”: “{token}” is about teams, outside ReaDo; the filter came in, but that part finds nothing',
      projectIcon: '“{project}”: the project icon was not imported'
    }
  },
  priorityReview: {
    rowLabel: 'Old P1 priorities',
    open: 'Review…',
    title: 'Review P1 priorities',
    intro:
      'Up to version 0.3.0, a task created without a priority was saved as P1. These P1 tasks are from before the fix, and their priority was never changed to P1 afterwards. Uncheck the ones you made P1 on purpose; the checked ones become P4.',
    noHistory:
      'The undo history is empty (for example, after importing a backup), so every old P1 task shows up here.',
    backupHint: 'Recommended: export a backup before changing them.',
    exportBackup: 'Export backup',
    loading: 'Loading…',
    empty: 'No old P1 tasks to review.',
    selectAll: 'Select all',
    selectNone: 'Clear selection',
    selected: { one: '{count} of {total} selected', other: '{count} of {total} selected' },
    inbox: 'Inbox',
    convert: { one: 'Change {count} task to P4', other: 'Change {count} tasks to P4' },
    converted: { one: '{count} task changed to P4', other: '{count} tasks changed to P4' }
  },
  history: {
    undone: 'Undone: {action}',
    redone: 'Redone: {action}',
    nothingToUndo: 'Nothing to undo',
    nothingToRedo: 'Nothing to redo',
    droppedUndo: 'This change could not be undone and was removed from the history.',
    droppedRedo: 'This change could not be redone and was removed from the history.',
    stale: 'Another change came after it; use Undo at the top to go back step by step.',
    actions: {
      section: {
        create: { one: 'Create section', other: 'Create sections' },
        update: { one: 'Rename section', other: 'Rename sections' },
        reorder: { one: 'Reorder sections', other: 'Reorder sections' },
        delete: { one: 'Delete section', other: 'Delete sections' },
        archive: { one: 'Archive section', other: 'Archive sections' },
        restore: { one: 'Unarchive section', other: 'Unarchive sections' },
        move: { one: 'Move section', other: 'Move sections' },
        duplicate: { one: 'Duplicate section', other: 'Duplicate sections' }
      },
      filter: {
        create: { one: 'Create filter', other: 'Create filters' },
        update: { one: 'Edit filter', other: 'Edit filters' },
        reorder: { one: 'Reorder filters', other: 'Reorder filters' },
        delete: { one: 'Delete filter', other: 'Delete filters' }
      },
      reminder: {
        create: { one: 'Add reminder', other: 'Add reminders' },
        delete: { one: 'Delete reminder', other: 'Delete reminders' }
      },
      template: {
        create: { one: 'Save template', other: 'Save templates' },
        delete: { one: 'Delete template', other: 'Delete templates' },
        apply: { one: 'Create project from template', other: 'Create projects from template' }
      },
      comment: {
        update: { one: 'Edit comment', other: 'Edit comments' },
        delete: { one: 'Delete comment', other: 'Delete comments' }
      },
      task: {
        create: { one: 'Create task', other: 'Create tasks' },
        update: { one: 'Edit task', other: 'Edit tasks' },
        complete: { one: 'Complete task', other: 'Complete tasks' },
        reopen: { one: 'Reopen task', other: 'Reopen tasks' },
        advanceRecurrence: { one: 'Advance recurrence', other: 'Advance recurrences' },
        delete: { one: 'Delete task', other: 'Delete tasks' },
        duplicate: { one: 'Duplicate task', other: 'Duplicate tasks' },
        move: { one: 'Move task', other: 'Move tasks' },
        reorder: { one: 'Reorder task', other: 'Reorder tasks' },
        archive: { one: 'Archive task', other: 'Archive tasks' },
        restore: { one: 'Restore task', other: 'Restore tasks' },
        schedule: { one: 'Reschedule task', other: 'Reschedule tasks' },
        postpone: { one: 'Postpone task', other: 'Postpone tasks' },
        completeForever: { one: 'Complete forever', other: 'Complete forever' },
        priority: { one: 'Change priority', other: 'Change priorities' },
        priorityReview: { one: 'Review P1 priority', other: 'Review P1 priorities' },
        labels: { one: 'Change labels', other: 'Change labels' }
      },
      project: {
        create: { one: 'Create project', other: 'Create projects' },
        update: { one: 'Edit project', other: 'Edit projects' },
        reorder: { one: 'Reorder projects', other: 'Reorder projects' },
        move: { one: 'Move project', other: 'Move projects' },
        delete: { one: 'Delete project', other: 'Delete projects' },
        archive: { one: 'Archive project', other: 'Archive projects' },
        restore: { one: 'Restore project', other: 'Restore projects' },
        duplicate: { one: 'Duplicate project', other: 'Duplicate projects' }
      },
      label: {
        create: { one: 'Create label', other: 'Create labels' },
        update: { one: 'Edit label', other: 'Edit labels' },
        reorder: { one: 'Reorder labels', other: 'Reorder labels' },
        delete: { one: 'Delete label', other: 'Delete labels' }
      },
      todoist: { import: { one: 'Import from Todoist', other: 'Import from Todoist' } },
      legacy: { one: 'Change', other: 'Changes' }
    }
  },
  errors: {
    generic: 'The operation could not be completed',
    validation: { invalid: 'Invalid data.' },
    reminder: { needsTime: 'A reminder before the task needs a task with a time' },
    task: {
      uncompletable: 'This task cannot be completed (it starts with “* ”)',
      notFound: 'Task not found',
      durationRange: 'A duration goes from 1 minute to 23 h 59',
      deadlineDay: 'A deadline is a day, with no time',
      cycle: 'A task cannot be a subtask of one of its subtasks',
      tooDeep: 'Subtasks go down to 5 levels',
      parentNotFound: 'The parent task was not found',
      parentInactive: 'The parent task is archived'
    },
    project: {
      notFound: 'Project not found',
      parentNotFound: 'The parent project was not found',
      cycle: 'A project cannot go inside one of its subprojects',
      tooDeep: 'Subprojects go down to 3 levels below the project'
    },
    projectCsv: { nothingPicked: 'No file chosen' },
    section: { notFound: 'Section not found', sameProject: 'The section is already in this project' },
    todoist: {
      empty: 'The file is empty',
      noContentColumn: 'The CSV has no CONTENT column',
      invalidJson: 'The file is not valid JSON',
      noTasks: 'The JSON has no tasks (items or tasks)'
    },
    label: { notFound: 'Label not found' },
    filter: { notFound: 'Filter not found' },
    template: { notFound: 'Template not found' },
    attachment: {
      notFound: 'Attachment not found',
      expired: 'The attachment expired; choose the file again',
      missing: 'The attachment file was not found'
    },
    history: {
      invalid: 'This change could not be applied and was removed from the history.',
      applyFailed: 'This change could not be applied and was removed from the history.'
    }
  }
}
