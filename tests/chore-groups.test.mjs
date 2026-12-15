// fork alexdev: chore groups in the list, and the Today / This week views
// that count the planned day as well as the due date.
import assert from 'node:assert/strict'
import { test } from 'node:test'

import { loadSource } from './support/load-source.mjs'

const agenda = loadSource('src/utils/ChoreAgenda.js')
const groups = loadSource('src/utils/ChoreGroups.js', {
  './ChoreAgenda.js': agenda,
})
const engine = loadSource('src/utils/FilterEngine.js', {
  './ChoreAgenda.js': agenda,
  './CustomDueDate.js': { customDueDateBounds: () => null },
})
const plain = value => JSON.parse(JSON.stringify(value))

// 15 December 2026, 10:00 local time.
const now = new Date(2026, 11, 15, 10, 0)
const at = (day, hour = 23, month = 11) =>
  new Date(2026, month, day, hour, 0).toISOString()
const feb = day => new Date(2027, 1, day, 23, 0).toISOString()
const chore = (id, fields = {}) => ({
  id,
  name: `chore ${id}`,
  nextDueDate: null,
  plannedDate: null,
  groupId: null,
  ...fields,
})

test('Today: planned today, overdue or due today, nothing else', () => {
  assert.equal(
    agenda.isForToday(chore(1, { plannedDate: '2026-12-15' }), now),
    true,
  )
  assert.equal(agenda.isForToday(chore(2, { nextDueDate: at(14) }), now), true)
  assert.equal(agenda.isForToday(chore(3, { nextDueDate: at(15) }), now), true)
  assert.equal(
    agenda.isForToday(
      chore(4, { plannedDate: '2026-12-18', nextDueDate: at(29) }),
      now,
    ),
    false,
    'planned on the 18th, due on the 29th: not today',
  )
  assert.equal(
    agenda.isForToday(chore(5, { plannedDate: '2026-12-16' }), now),
    false,
  )
  assert.equal(agenda.isForToday(chore(6), now), false)
})

test('This week: planned or due in the next seven days', () => {
  assert.equal(
    agenda.isForThisWeek(
      chore(1, { plannedDate: '2026-12-18', nextDueDate: at(29) }),
      now,
    ),
    true,
  )
  assert.equal(
    agenda.isForThisWeek(chore(2, { nextDueDate: at(20) }), now),
    true,
  )
  assert.equal(
    agenda.isForThisWeek(chore(3, { plannedDate: '2026-12-22' }), now),
    false,
  )
  assert.equal(
    agenda.isForThisWeek(chore(4, { nextDueDate: feb(2) }), now),
    false,
  )
  assert.equal(
    agenda.isForThisWeek(chore(5, { plannedDate: 'not a day' }), now),
    false,
  )
})

test('saved filters: plannedDate and the agenda operators', () => {
  const real = Date
  // The engine reads the clock itself: pin it to the same morning.
  const fixed = class extends real {
    constructor(...args) {
      super(...(args.length ? args : [now.getTime()]))
    }
    static now() {
      return now.getTime()
    }
  }
  globalThis.Date = fixed
  try {
    const planned = chore(1, { plannedDate: '2026-12-15', nextDueDate: at(29) })
    const earlier = chore(2, { plannedDate: '2026-12-10' })
    const none = chore(3, { nextDueDate: at(15) })
    const check = (c, type, operator, value = null) =>
      engine.evaluateCondition(c, { type, operator, value })
    assert.equal(check(planned, 'plannedDate', 'isDueToday'), true)
    assert.equal(check(earlier, 'plannedDate', 'isOverdue'), true)
    assert.equal(check(planned, 'plannedDate', 'isOverdue'), false)
    assert.equal(check(none, 'plannedDate', 'hasNoDueDate'), true)
    assert.equal(check(planned, 'plannedDate', 'hasDueDate'), true)
    assert.equal(
      check(planned, 'plannedDate', 'between', ['2026-12-14', '2026-12-16']),
      true,
    )
    assert.equal(
      check(planned, 'plannedDate', 'anyOf', ['isOverdue', 'isDueToday']),
      true,
    )
    assert.equal(
      check(planned, 'dueDate', 'isDueToday'),
      false,
      'due on the 29th',
    )
    assert.equal(check(planned, 'dueDate', 'isForToday'), true, 'planned today')
    assert.equal(check(none, 'dueDate', 'isForToday'), true, 'due today')
    assert.equal(check(earlier, 'dueDate', 'isForThisWeek'), false)
  } finally {
    globalThis.Date = real
  }
})

const altrove = { id: 7, name: 'Pubblicazioni Altrove', completed: 2 }
const list = () => [
  {
    name: 'Overdue',
    content: [
      chore(1, { nextDueDate: at(10) }),
      chore(2, { groupId: 7, nextDueDate: at(12) }),
    ],
  },
  {
    name: 'Later',
    content: [
      chore(3, { groupId: 7, nextDueDate: at(29), plannedDate: '2026-12-18' }),
      chore(4, { nextDueDate: at(30) }),
      chore(5, {
        groupId: 7,
        nextDueDate: feb(5),
        plannedDate: '2027-02-02',
      }),
    ],
  },
]

test('a group is one entry, where its most urgent chore was', () => {
  const sections = groups.groupSections(list(), [altrove], { now })
  assert.deepEqual(plain(sections.map(s => s.items.map(i => i.key))), [
    ['chore-1', 'group-7'],
    ['chore-4'],
  ])
  const entry = sections[0].items[1]
  assert.deepEqual(plain(entry.chores.map(c => c.id)), [2, 3, 5])
  assert.deepEqual(plain(entry.summary), {
    open: 3,
    completed: 2,
    overdue: 1,
    nextDueDate: new Date(at(12)).toISOString(),
    nextPlannedDate: '2026-12-18',
  })
  // The section keeps every chore, so counts and selection still see them.
  assert.equal(sections[1].content.length, 3)
})

test('the filters run first: a group shows only the chores left', () => {
  const filtered = list().map(s => ({
    ...s,
    content: s.content.filter(c => agenda.isForThisWeek(c, now) || c.id === 1),
  }))
  const sections = groups.groupSections(filtered, [altrove], { now })
  assert.deepEqual(plain(sections.map(s => s.items.map(i => i.key))), [
    ['chore-1'],
    ['group-7'],
  ])
  // Only the chore planned this week: the overdue one and the February one
  // are filtered out before grouping.
  assert.deepEqual(plain(sections[1].items[0].chores.map(c => c.id)), [3])
  assert.equal(sections[1].items[0].summary.open, 1)
})

test('grouping off, or no groups: every chore is its own entry', () => {
  for (const options of [{ enabled: false, now }, { now }]) {
    const known = options.enabled === false ? [altrove] : []
    const sections = groups.groupSections(list(), known, options)
    assert.deepEqual(plain(sections.map(s => s.items.map(i => i.key))), [
      ['chore-1', 'chore-2'],
      ['chore-3', 'chore-4', 'chore-5'],
    ])
  }
})

test('a chore of an unknown or deleted group is shown on its own', () => {
  const sections = groups.groupSections(list(), [{ id: 99, name: 'other' }], {
    now,
  })
  assert.equal(sections[0].items.length, 2)
  assert.ok(sections.every(s => s.items.every(i => i.type === 'chore')))
})

test('a chore listed in two sections (labels) is counted once', () => {
  const sections = [
    { name: 'A', content: [chore(2, { groupId: 7 })] },
    {
      name: 'B',
      content: [chore(2, { groupId: 7 }), chore(3, { groupId: 7 })],
    },
  ]
  const result = groups.groupSections(sections, [altrove], { now })
  assert.deepEqual(plain(result[0].items[0].chores.map(c => c.id)), [2, 3])
  assert.equal(result[1].items.length, 0)
  assert.deepEqual(
    plain(groups.itemChores(result[0].items).map(c => c.id)),
    [2, 3],
  )
})

test('preferences are kept per user and survive bad data', () => {
  const store = new Map()
  const storage = {
    getItem: key => store.get(key) ?? null,
    setItem: (key, value) => store.set(key, value),
  }
  assert.deepEqual(plain(groups.readGroupPrefs(storage, 1)), {
    enabled: true,
    expanded: {},
  })
  groups.writeGroupPrefs(storage, 1, { enabled: false, expanded: { 7: true } })
  assert.deepEqual(plain(groups.readGroupPrefs(storage, 1)), {
    enabled: false,
    expanded: { 7: true },
  })
  assert.deepEqual(plain(groups.readGroupPrefs(storage, 2)), {
    enabled: true,
    expanded: {},
  })
  store.set(groups.groupPrefsKey(3), '{broken')
  assert.deepEqual(plain(groups.readGroupPrefs(storage, 3)), {
    enabled: true,
    expanded: {},
  })
})
