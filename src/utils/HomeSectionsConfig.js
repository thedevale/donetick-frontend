export const DEFAULT_HOME_SECTIONS_CONFIG = [
  {
    id: 'greeting',
    name: 'Greeting',
    description: 'The headline at the top that sums up your day',
    iconName: 'WavingHand',
    enabled: true,
    order: 0,
  },
  {
    // fork alexdev
    id: 'views',
    name: 'Working views',
    description: 'To do now, in progress, coming up, with how many',
    iconName: 'Bolt',
    enabled: true,
    order: 0.1,
  },
  {
    // fork alexdev
    id: 'types',
    name: 'Kinds of work',
    description: 'How many tasks to talk through, to program, to do by hand',
    iconName: 'Category',
    enabled: true,
    order: 0.2,
  },
  {
    // fork alexdev: what is in progress and what to do now.
    id: 'now',
    name: 'To do now',
    description: 'What is in progress, overdue, for today or priority 1',
    iconName: 'Checklist',
    enabled: true,
    order: 0.5,
  },
  {
    // fork alexdev
    id: 'outcome',
    name: 'With outcome',
    description: 'What Claude or ChatGPT finished, to read and close',
    iconName: 'MarkChatRead',
    enabled: true,
    order: 0.6,
  },
  {
    // fork alexdev
    id: 'coming',
    name: 'Next days',
    description: 'The tasks of the next seven days, a day at a time',
    iconName: 'Upcoming',
    enabled: true,
    order: 0.7,
  },
  {
    // fork alexdev
    id: 'start',
    name: 'You could start',
    description: 'Up to five useful tasks that are not urgent',
    iconName: 'PlayCircleOutline',
    enabled: true,
    order: 0.8,
  },
  {
    // fork alexdev
    id: 'waiting',
    name: 'Waiting',
    description: 'The tasks put aside, and when they come back',
    iconName: 'HourglassEmpty',
    enabled: true,
    order: 0.9,
  },
  {
    id: 'glance',
    name: 'At a Glance',
    description: 'Overdue / due today / needs review / unplanned counts',
    iconName: 'Checklist',
    enabled: true,
    order: 1,
  },
  {
    id: 'circle',
    name: 'Your Circle',
    description: 'Shows what everyone in your circle is carrying this week',
    iconName: 'Groups',
    enabled: true,
    order: 2,
  },
  {
    id: 'review',
    name: 'Needs Review',
    description: 'Finished tasks waiting to be signed off',
    iconName: 'FactCheck',
    enabled: true,
    order: 3,
  },
  {
    id: 'overdue',
    name: 'Overdue',
    description: 'Tasks that have slipped past their due date',
    iconName: 'ErrorOutline',
    enabled: true,
    order: 4,
  },
  {
    id: 'nextUp',
    name: 'Coming Up',
    description: "What's due today and tomorrow",
    iconName: 'Upcoming',
    enabled: true,
    order: 5,
  },
  {
    id: 'filters',
    name: 'Filters',
    description: 'Quick access to your pinned and most useful filters',
    iconName: 'FilterAlt',
    enabled: true,
    order: 6,
  },
  {
    id: 'projects',
    name: 'Projects',
    description:
      'Open tasks, next due date and what is in progress, by project',
    iconName: 'FolderOpen',
    enabled: true,
    order: 0.85, // fork alexdev: with the next days, before the rest
  },
]

// fork alexdev: covered by the working views and the "now" list. They can be
// turned on again from the settings.
const REPLACED_SECTIONS = ['glance', 'overdue', 'nextUp']
DEFAULT_HOME_SECTIONS_CONFIG.forEach(section => {
  if (REPLACED_SECTIONS.includes(section.id)) section.enabled = false
})

const STORAGE_KEY = 'homeSectionsConfig'
const TASK_SCOPE_KEY = 'homeTaskScope'

export const getHomeTaskScope = () =>
  localStorage.getItem(TASK_SCOPE_KEY) === 'mine' ? 'mine' : 'everyone'

export const saveHomeTaskScope = scope => {
  localStorage.setItem(TASK_SCOPE_KEY, scope === 'mine' ? 'mine' : 'everyone')
  window.dispatchEvent(new Event('homeSectionsConfigChanged'))
}

export const getHomeSectionsConfig = () => {
  const saved = localStorage.getItem(STORAGE_KEY)
  let savedConfig = []

  if (saved) {
    try {
      savedConfig = JSON.parse(saved)
    } catch (error) {
      console.error('Error parsing home sections config:', error)
      return DEFAULT_HOME_SECTIONS_CONFIG
    }
  }

  // fork alexdev: an arrangement saved before the "now" list existed. Nothing
  // is written: saving the settings page once makes the choice final.
  if (savedConfig.length && !savedConfig.some(item => item.id === 'now')) {
    savedConfig = savedConfig.map(item =>
      REPLACED_SECTIONS.includes(item.id) ? { ...item, enabled: false } : item,
    )
  }

  // Merge saved config with default config
  // This ensures new sections added to DEFAULT_HOME_SECTIONS_CONFIG show up for
  // existing users instead of silently disappearing.
  // fork alexdev: a section the saved arrangement does not know goes right
  // after the one it follows by default, wherever that was moved.
  let previous = -1
  const mergedConfig = [...DEFAULT_HOME_SECTIONS_CONFIG]
    .sort((a, b) => a.order - b.order)
    .map(defaultItem => {
      const savedItem = savedConfig.find(item => item.id === defaultItem.id)
      const item =
        savedItem ||
        (savedConfig.length
          ? { ...defaultItem, order: previous + 0.01 }
          : defaultItem)
      previous = item.order
      return item
    })

  // Keep any saved sections that are no longer in default, for backwards compat.
  const newSavedItems = savedConfig.filter(
    savedItem =>
      !DEFAULT_HOME_SECTIONS_CONFIG.find(item => item.id === savedItem.id),
  )

  return [...mergedConfig, ...newSavedItems]
}

export const saveHomeSectionsConfig = config => {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(config))
  window.dispatchEvent(new Event('homeSectionsConfigChanged'))
}

export const resetHomeSectionsConfig = () => {
  saveHomeSectionsConfig(DEFAULT_HOME_SECTIONS_CONFIG)
  return DEFAULT_HOME_SECTIONS_CONFIG
}
