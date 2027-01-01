// fork alexdev: the lists of Home. Every task in one list only.
import 'moment/locale/it.js'

import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'

import moment from 'moment'

import { loadSource, outcome, waiting } from './support/load-source.mjs'

const agenda = loadSource('src/utils/ChoreAgenda.js')
const plan = loadSource('src/utils/HomePlan.js', {
  './ChoreAgenda.js': agenda,
  './Outcome.js': outcome(),
  './Waiting.js': waiting(),
})
const now = new Date(2027, 0, 1, 11, 0) // a Friday
const at = (days, hour = 23) =>
  new Date(2027, 0, 1 + days, hour, 59).toISOString()
const day = days => waiting().dayText(now, days)
let id = 0
const task = (name, fields) => ({
  createdAt: at(-10),
  frequencyType: 'once',
  id: ++id,
  labelsV2: [],
  name,
  nextDueDate: null,
  priority: 0,
  status: 0,
  ...fields,
})
const names = list => list.map(({ name }) => name).join('|')
const lists = (chores, isOn) => {
  const res = plan.homePlan(chores, isOn, now)
  return {
    coming: Array.from(
      res.coming,
      ({ chores, day }) => `${day}:${names(chores)}`,
    ),
    inProgress: names(res.inProgress),
    start: names(res.start),
    toDoNow: names(res.toDoNow),
    waiting: names(res.waiting),
    withOutcome: names(res.withOutcome),
  }
}
const waits = until => ({
  waiting: { since: at(-1), until },
})
const ready = { outcomes: [{ text: 'done' }] }

test('each task is in one list, the first that wants it', () => {
  const chores = [
    task('started', { priority: 1, status: 1 }),
    task('late', { nextDueDate: at(-2), ...ready }),
    task('p1', { priority: 1, nextDueDate: at(3) }),
    task('back', waits(day(0))),
    task('ready', { priority: 2, nextDueDate: at(2), ...ready }),
    task('put aside', { priority: 2, ...waits(day(4)) }),
    task('soon', { priority: 2, nextDueDate: at(1) }),
    task('useful', { priority: 2 }),
    task('to approve', { nextDueDate: at(0), status: 3 }),
  ]
  const res = lists(chores)
  assert.deepEqual(res, {
    coming: [`${day(1)}:soon`],
    inProgress: 'started',
    start: 'useful',
    toDoNow: 'late|p1|back',
    waiting: 'put aside',
    withOutcome: 'ready',
  })
  // A hidden section gives its tasks back, but what waits is never suggested.
  const hidden = lists(
    chores,
    section => !['outcome', 'waiting'].includes(section),
  )
  assert.deepEqual(hidden.coming, [`${day(1)}:soon`, `${day(2)}:ready`])
  assert.equal(hidden.start, 'useful')
})

test('the next days use the work day or the due date, whichever is first', () => {
  assert.deepEqual(
    lists([
      task('due first', { nextDueDate: at(2), plannedDate: day(5) }),
      task('work first', { nextDueDate: at(8), plannedDate: day(7) }),
      task('work day gone', { nextDueDate: at(3), plannedDate: day(-2) }),
      task('same day, more important', { nextDueDate: at(2, 9), priority: 2 }),
      task('too far', { nextDueDate: at(8) }),
    ]).coming,
    [
      `${day(2)}:same day, more important|due first`,
      `${day(3)}:work day gone`,
      `${day(7)}:work first`,
    ],
  )
})

test('what to start: priority, then the oldest with no date, five at most', () => {
  const chores = [
    task('newer', { createdAt: at(-3) }),
    task('older', { createdAt: at(-30) }),
    task('p2 no date', { priority: 2 }),
    task('p2 due in a month', { nextDueDate: at(30), priority: 2 }),
    task('due in a month', { nextDueDate: at(30) }),
    task('weekly', { frequencyType: 'weekly', priority: 2 }),
    task('later', { labelsV2: [{ id: 1, name: 'Più avanti' }], priority: 2 }),
    task('planned', { plannedDate: day(15), priority: 2 }),
  ]
  assert.equal(lists(chores).start, 'p2 due in a month|p2 no date|older|newer')
  const many = Array.from({ length: 9 }, (_, n) => task(`n${n}`, {}))
  assert.equal(plan.homePlan(many, undefined, now).start.length, 5)
  assert.equal(plan.openDays(chores[1], now), 30)
  assert.equal(plan.openDays({}, now), null)
})

test('the next due date of a project skips the past and what waits', () => {
  assert.equal(
    plan.nextDue(
      [
        task('late', { nextDueDate: at(-1) }),
        task('aside', { nextDueDate: at(1), ...waits('') }),
        task('far', { nextDueDate: at(9) }),
        task('near', { nextDueDate: at(4) }),
      ],
      now,
    ),
    at(9) < at(4) ? at(9) : at(4),
  )
  assert.equal(plan.nextDue([task('none', {})], now), null)
})

test('a new section goes after the one it follows, in a saved order', () => {
  const saved = [
    { enabled: true, id: 'projects', order: 0 },
    { enabled: true, id: 'greeting', order: 1 },
    { enabled: false, id: 'filters', order: 2 },
    { enabled: true, id: 'now', order: 3 },
  ]
  const config = loadSource(
    'src/utils/HomeSectionsConfig.js',
    {},
    {
      localStorage: { getItem: () => JSON.stringify(saved) },
      window: {},
    },
  )
  const order = config
    .getHomeSectionsConfig()
    .sort((a, b) => a.order - b.order)
    .map(section => section.id)
  const from = order.indexOf('now')
  assert.deepEqual(
    order.slice(from, from + 4).join(),
    'now,outcome,coming,start',
  )
  assert.equal(order[0], 'projects')
})

// The texts of a card, in both languages.
const say = language => {
  const bundle = JSON.parse(
    readFileSync(
      new URL(`../public/locales/${language}/chores.json`, import.meta.url),
      'utf8',
    ),
  )
  return (key, options = {}) => {
    const path = key.replace('chores:', '').split('.')
    const find = suffix =>
      [...path.slice(0, -1), path.at(-1) + suffix].reduce(
        (at, part) => at?.[part],
        bundle,
      )
    const text = find('') ?? find(options.count === 1 ? '_one' : '_other')
    return text.replace(/{{(\w+)}}/g, (_, name) => options[name])
  }
}
const cards = language => {
  moment.locale(language)
  return loadSource('src/utils/ChoreCardHelpers.jsx', {
    './WeekdayUtils': loadSource('src/utils/WeekdayUtils.js'),
    i18next: { default: { t: say(language) }, __esModule: true },
    moment: { default: moment, __esModule: true },
  })
}

test('due dates speak the language of the app and count whole days', () => {
  const end = days =>
    moment().startOf('day').add(days, 'days').hour(23).minute(59).second(59)
  for (const [language, expected] of [
    [
      'it',
      [
        'Ieri',
        'Oggi',
        'Domani',
        'tra 2 giorni',
        'tra 3 giorni',
        '2 giorni fa',
        'Senza scadenza',
      ],
    ],
    [
      'en',
      [
        'Yesterday',
        'Today',
        'Tomorrow',
        'in 2 days',
        'in 3 days',
        '2 days ago',
        'No Due Date',
      ],
    ],
  ]) {
    const { getDueDateChipText } = cards(language)
    const text = days => getDueDateChipText(end(days).toISOString(), {})
    assert.deepEqual(
      [...[-1, 0, 1, 2, 3, -2].map(text), getDueDateChipText(null, {})],
      expected,
    )
  }
  moment.locale('en')
})

test('repetitions speak the language of the app', () => {
  const cases = [
    [{ frequencyType: 'daily' }, 'Ogni giorno', 'Daily'],
    [
      {
        frequencyMetadata: { days: ['friday', 'monday'] },
        frequencyType: 'days_of_the_week',
      },
      'lun, ven',
      'Mon, Fri',
    ],
    [
      {
        frequencyMetadata:
          '{"days":["monday","tuesday","wednesday","thursday","friday"]}',
        frequencyType: 'days_of_the_week',
      },
      'Ogni giorno tranne sab, dom',
      'Daily except Sat, Sun',
    ],
    [
      {
        frequency: 2,
        frequencyMetadata: null,
        frequencyType: 'day_of_the_month',
      },
      'Il 2 di ogni mese',
      'Monthly 2nd',
    ],
    [
      {
        frequency: 20,
        frequencyMetadata: { months: ['March', 'January'] },
        frequencyType: 'day_of_the_month',
      },
      'Il 20 di gen, mar',
      '20th of Jan, Mar',
    ],
    [
      {
        frequency: 1,
        frequencyMetadata: { unit: 'weeks' },
        frequencyType: 'interval',
      },
      'Ogni settimana',
      'Every week',
    ],
    [
      { frequency: 3, frequencyMetadata: {}, frequencyType: 'interval' },
      'Ogni 3 giorni',
      'Every 3 days',
    ],
  ]
  ;['it', 'en'].forEach((language, index) => {
    const { getRecurrentChipText } = cards(language)
    for (const [chore, ...texts] of cases)
      assert.equal(getRecurrentChipText(chore), texts[index])
  })
  moment.locale('en')
})
