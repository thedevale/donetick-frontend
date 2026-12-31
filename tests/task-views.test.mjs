// fork alexdev: "To do now", "In progress", "Coming up", and the hidden clock.
import assert from 'node:assert/strict'
import { test } from 'node:test'

import { loadSource } from './support/load-source.mjs'

const agenda = loadSource('src/utils/ChoreAgenda.js')
const now = new Date(2026, 11, 30, 12, 0)
const at = (days, hour = 23) =>
  new Date(2026, 11, 30 + days, hour, 59).toISOString()
const planned = days => {
  const day = new Date(2026, 11, 30 + days)
  return [day.getFullYear(), day.getMonth() + 1, day.getDate()]
    .map(part => String(part).padStart(2, '0'))
    .join('-')
}
const views = chore =>
  ['isToDoNow', 'isInProgress', 'isUpcoming'].filter(name =>
    agenda[name](chore, now),
  )

test('each task falls in the right view', () => {
  for (const [name, chore, expected] of [
    ['overdue', { nextDueDate: at(-3) }, ['isToDoNow']],
    ['due earlier today', { nextDueDate: at(0, 8) }, ['isToDoNow']],
    ['due tonight', { nextDueDate: at(0) }, ['isToDoNow']],
    ['planned today', { plannedDate: planned(0) }, ['isToDoNow']],
    ['priority 1, no date', { priority: 1 }, ['isToDoNow']],
    ['priority 2, no date', { priority: 2 }, []],
    ['no date', {}, []],
    ['tomorrow', { nextDueDate: at(1) }, ['isUpcoming']],
    ['in seven days', { nextDueDate: at(7) }, ['isUpcoming']],
    ['in eight days', { nextDueDate: at(8, 0) }, []],
    [
      'planned in two days, due later',
      { nextDueDate: at(20), plannedDate: planned(2) },
      ['isUpcoming'],
    ],
    [
      'planned today, due tomorrow',
      { nextDueDate: at(1), plannedDate: planned(0) },
      ['isToDoNow'],
    ],
    ['started, overdue', { nextDueDate: at(-1), status: 1 }, ['isInProgress']],
    ['paused, priority 1', { priority: 1, status: 2 }, ['isInProgress']],
    [
      'started, due in three days',
      { nextDueDate: at(3), plannedDate: planned(0), status: 1 },
      ['isInProgress'],
    ],
  ]) {
    assert.deepEqual(
      views({ nextDueDate: null, priority: 0, status: 0, ...chore }),
      expected,
      name,
    )
  }
})

test('what is in progress is for today until it is done', () => {
  for (const [name, chore, expected] of [
    ['started today', { plannedDate: planned(0), status: 1 }, true],
    ['started yesterday', { plannedDate: planned(-1), status: 1 }, true],
    ['paused, due later', { nextDueDate: at(9), status: 2 }, true],
    ['then planned for later', { plannedDate: planned(2), status: 1 }, false],
    ['not started, planned yesterday', { plannedDate: planned(-1) }, false],
  ]) {
    assert.equal(agenda.isForToday(chore, now), expected, name)
  }
})

test('the filter engine and the start page know the views', () => {
  const engine = loadSource('src/utils/FilterEngine.js', {
    './ChoreAgenda.js': agenda,
    './CustomDueDate.js': loadSource('src/utils/CustomDueDate.js'),
  })
  const { TASK_VIEWS, taskViewFilter } = loadSource('src/utils/TaskViews.js')
  const chores = [
    { id: 1, nextDueDate: null, priority: 1, status: 0 },
    { id: 2, nextDueDate: null, priority: 0, status: 1 },
    {
      id: 3,
      nextDueDate: new Date(Date.now() + 3 * 86400000).toISOString(),
      priority: 0,
      status: 0,
    },
    {
      id: 4,
      nextDueDate: null,
      priority: 1,
      status: 0,
      waiting: { since: new Date().toISOString(), until: '9999-12-31' },
    },
  ]
  const found = TASK_VIEWS.map(view =>
    engine
      .applyFilter(chores, taskViewFilter(view))
      .map(chore => chore.id)
      .join(),
  )
  assert.equal(found.join('|'), '1|2|3||4')

  const saved = {}
  const config = loadSource(
    'src/utils/DefaultViewConfig.js',
    {},
    {
      Event: class {},
      localStorage: {
        getItem: key => saved[key] ?? null,
        setItem: (key, value) => (saved[key] = value),
      },
      window: { dispatchEvent: () => {} },
    },
  )
  assert.equal(config.getDefaultViewPath(), '/home', 'unchanged until chosen')
  config.saveDefaultView('now')
  assert.equal(config.getDefaultViewPath(), '/chores?filterId=todo-now')
})

test('with the clock hidden a started task keeps the Complete button', () => {
  const { quickActionStatus } = loadSource('src/utils/TimerPreference.js')
  assert.equal(quickActionStatus({ status: 1 }, false), 0)
  assert.equal(quickActionStatus({ status: 2 }, false), 0)
  assert.equal(quickActionStatus({ status: 3 }, false), 3)
  assert.equal(quickActionStatus({ status: 1 }, true), 1)
})
