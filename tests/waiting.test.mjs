// fork alexdev: "Waiting". The date examples are the same as in
// internal/chore/model/waiting_test.go: server and app must agree.
import assert from 'node:assert/strict'
import { test } from 'node:test'

import { loadSource } from './support/load-source.mjs'

process.env.TZ = 'Europe/Rome'

const waiting = loadSource('src/utils/Waiting.js')
const agenda = loadSource('src/utils/ChoreAgenda.js')
const at = text => new Date(text.replace(' ', 'T'))
const put = (until, fields = {}, since = '2026-12-31 18:00:00') => {
  const { dueThen, planned, ...chore } = fields
  return {
    id: 1,
    nextDueDate: null,
    priority: 0,
    status: 0,
    ...chore,
    waiting: {
      since: at(since).toISOString(),
      until,
      ...(dueThen !== null &&
        (dueThen || chore.nextDueDate) && {
          due: dueThen || chore.nextDueDate,
        }),
      ...(planned && { planned }),
    },
  }
}

test('it comes back on the right day, with or without a due date', () => {
  const evening = '2026-12-31 18:00:00'
  for (const [name, since, until, dueThen, dueNow, now, active, returns] of [
    [
      'a second before midnight',
      evening,
      '2027-01-04',
      '',
      '',
      '2027-01-03 23:59:59',
      true,
      '2027-01-04',
    ],
    [
      'midnight in Rome',
      evening,
      '2027-01-04',
      '',
      '',
      '2027-01-04 00:00:00',
      false,
      '2027-01-04',
    ],
    [
      'clocks go forward',
      '2027-03-27 12:00:00',
      '2027-03-29',
      '',
      '',
      '2027-03-28 23:59:59',
      true,
      '2027-03-29',
    ],
    [
      'clocks have gone forward',
      '2027-03-27 12:00:00',
      '2027-03-29',
      '',
      '',
      '2027-03-29 00:00:00',
      false,
      '2027-03-29',
    ],
    [
      'due before the return, day before',
      evening,
      '2027-01-10',
      '2027-01-05 23:59:59',
      '2027-01-05 23:59:59',
      '2027-01-04 23:59:59',
      true,
      '2027-01-05',
    ],
    [
      'due before the return, that day',
      evening,
      '2027-01-10',
      '2027-01-05 23:59:59',
      '2027-01-05 23:59:59',
      '2027-01-05 00:00:00',
      false,
      '2027-01-05',
    ],
    [
      'due after the return',
      evening,
      '2027-01-04',
      '2027-01-05 23:59:59',
      '2027-01-05 23:59:59',
      '2027-01-03 12:00:00',
      true,
      '2027-01-04',
    ],
    [
      'due today, still today',
      evening,
      '2027-01-04',
      '2026-12-31 23:59:59',
      '2026-12-31 23:59:59',
      '2026-12-31 23:00:00',
      true,
      '2027-01-01',
    ],
    [
      'due today, once passed',
      evening,
      '2027-01-04',
      '2026-12-31 23:59:59',
      '2026-12-31 23:59:59',
      '2027-01-01 00:00:00',
      false,
      '2027-01-01',
    ],
    [
      'already overdue',
      evening,
      '2027-01-04',
      '2026-12-20 23:59:59',
      '2026-12-20 23:59:59',
      '2027-01-02 12:00:00',
      true,
      '2027-01-04',
    ],
    [
      'due date moved to the past meanwhile',
      evening,
      '2027-01-10',
      '2027-01-08 23:59:59',
      '2026-12-30 23:59:59',
      '2027-01-02 12:00:00',
      false,
      '2026-12-31',
    ],
    [
      'due date moved later meanwhile',
      evening,
      '2027-01-10',
      '2027-01-02 23:59:59',
      '2027-01-20 23:59:59',
      '2027-01-05 12:00:00',
      true,
      '2027-01-10',
    ],
    [
      'no day, a year later',
      evening,
      '',
      '',
      '',
      '2027-12-31 18:00:00',
      true,
      '',
    ],
    ...[
      ['2027-01-04 23:59:59', true],
      ['2027-01-05 00:00:00', false],
    ].map(([now, active]) => [
      `no day, due date, ${now}`,
      evening,
      '',
      '2027-01-05 23:59:59',
      '2027-01-05 23:59:59',
      now,
      active,
      '2027-01-05',
    ]),
    [
      'no day, already overdue',
      evening,
      '',
      '2026-12-20 23:59:59',
      '2026-12-20 23:59:59',
      '2027-02-02 12:00:00',
      true,
      '',
    ],
  ]) {
    const chore = put(
      until,
      dueThen
        ? {
            dueThen: at(dueThen).toISOString(),
            nextDueDate: at(dueNow).toISOString(),
          }
        : {},
      since,
    )
    assert.equal(waiting.isWaiting(chore, at(now)), active, name)
    assert.equal(waiting.returnDay(chore), returns, name)
  }
  assert.equal(waiting.isWaiting({ waiting: null }), false)
  assert.equal(waiting.isWaiting(undefined), false)
})

const views = (chore, now) =>
  [
    'isToDoNow',
    'isInProgress',
    'isUpcoming',
    'isForToday',
    'isForThisWeek',
    'isOverdue',
  ]
    .filter(name => agenda[name](chore, now))
    .join()

test('put aside it is in no view, then it is to do now', () => {
  const during = at('2027-01-02 12:00:00')
  const after = at('2027-01-04 08:00:00')
  const back = 'isToDoNow,isForToday,isForThisWeek'
  for (const [name, fields, then = back] of [
    ['no date', {}],
    ['priority 1', { priority: 1 }],
    ['in progress before', { status: 2 }],
    ['planned for then', { planned: '2027-01-02', plannedDate: '2027-01-02' }],
    [
      'due the week after',
      { nextDueDate: at('2027-01-08 23:59:59').toISOString() },
    ],
    [
      'already overdue',
      { nextDueDate: at('2026-12-20 23:59:59').toISOString() },
      `${back},isOverdue`,
    ],
  ]) {
    const chore = put('2027-01-04', fields)
    assert.equal(views(chore, during), '', name)
    assert.equal(waiting.hasReturned(chore, during), false, name)
    assert.equal(views(chore, after), then, name)
    assert.equal(waiting.hasReturned(chore, after), true, name)
  }
})

test('once back, planning it for later is dealing with it', () => {
  const now = at('2027-01-04 08:00:00')
  const chore = put('2027-01-04', { plannedDate: '2027-01-07' })
  assert.equal(waiting.hasReturned(chore, now), false)
  assert.equal(views(chore, now), 'isUpcoming,isForThisWeek')
  const kept = put('2027-01-04', {
    planned: '2027-01-07',
    plannedDate: '2027-01-07',
  })
  assert.equal(waiting.hasReturned(kept, now), true, 'planned before the wait')
})

test('the dialog says when the due date comes first', () => {
  const now = at('2026-12-31 18:00:00')
  const due = text => ({ nextDueDate: at(text).toISOString() })
  const first = (chore, until) => waiting.dueBeforeReturn(chore, until, now)
  assert.equal(first(due('2027-01-02 23:59:59'), '2027-01-04'), true)
  assert.equal(first(due('2027-01-04 09:00:00'), '2027-01-04'), false)
  assert.equal(first(due('2026-12-20 23:59:59'), '2027-01-04'), false)
  assert.equal(first({ nextDueDate: null }, '2027-01-04'), false)
  assert.equal(waiting.dayText(now, 1), '2027-01-01')
  assert.equal(
    waiting.plannedReturn(due('2027-01-02 23:59:59'), '2027-01-04', now),
    '2027-01-02',
  )
})

test('with no day: how long it has waited, and the oldest on top', () => {
  const now = at('2027-03-29 00:00:00')
  const days = since => waiting.waitingDays(put('', {}, since), now)
  assert.equal(days('2027-03-29 00:00:00'), 0)
  assert.equal(days('2027-03-28 23:59:59'), 1)
  assert.equal(days('2027-03-26 12:00:00'), 3, 'clocks changed in between')
  const due = { nextDueDate: at('2027-01-02 09:00:00').toISOString() }
  const list = [
    ['sooner', put('2027-01-04')],
    ['new', put('')],
    ['due first', put('2027-01-09', due)],
    ['old', put('', due, '2026-12-01 09:00:00')],
  ].map(([name, chore]) => ({ ...chore, name }))
  assert.equal(
    list
      .sort(waiting.waitingOrder)
      .map(({ name }) => name)
      .join(),
    'old,new,due first,sooner',
  )
  const evening = at('2026-12-31 18:00:00')
  assert.equal(waiting.dueBeforeReturn(due, '', evening), true)
  assert.equal(waiting.plannedReturn({ nextDueDate: null }, '', evening), '')
})

test('an open page notices a new day and a due date that passes', () => {
  const chores = [put('2027-01-04'), { id: 2, nextDueDate: null }]
  const key = text => waiting.waitingKey(chores, at(text))
  assert.equal(key('2027-01-03 10:00:00'), key('2027-01-03 23:59:59'))
  assert.notEqual(key('2027-01-03 23:59:59'), key('2027-01-04 00:00:00'))
})

test('filters and the task list know it', () => {
  const engine = loadSource('src/utils/FilterEngine.js', {
    './ChoreAgenda.js': agenda,
    './CustomDueDate.js': loadSource('src/utils/CustomDueDate.js'),
  })
  const today = new Date()
  const wait = (id, days, status) => ({
    id,
    nextDueDate: null,
    status,
    waiting: {
      since: new Date(today.getTime() - 3 * 86400000).toISOString(),
      until: waiting.dayText(today, days),
    },
  })
  const chores = [
    wait(1, 2, 2),
    wait(2, 0, 2),
    { id: 3, nextDueDate: null, status: 2 },
  ]
  const found = value =>
    engine
      .applyFilter(chores, {
        conditions: [{ operator: 'is', type: 'status', value }],
        operator: 'AND',
      })
      .map(({ id }) => id)
      .join()
  assert.deepEqual([4, 0, 2].map(found), ['1', '2', '3'])

  const { ChoresGrouper } = loadSource('src/utils/Chores.jsx', {
    './ChoreAgenda': agenda,
    './Colors.jsx': { TASK_COLOR: {} },
    moment: () => null,
  })
  const groups = ChoresGrouper('default', chores).map(
    ({ content, name }) => `${name}:${content.map(({ id }) => id)}`,
  )
  assert.equal(groups.join(), 'Started:3,Today:2,Waiting:1')
})

test('the one-tap button completes it, whatever it was before', () => {
  const { quickActionStatus } = loadSource('src/utils/TimerPreference.js')
  assert.equal(quickActionStatus({ status: 2, waiting: {} }, true), 0)
})
