// fork alexdev: "Outcome ready" — what is to be read, the filter, the link.
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'

import { loadExternalLinks, loadSource } from './support/load-source.mjs'

const lib = loadSource('src/utils/Outcome.js', {
  './ExternalLinks.js': loadExternalLinks(),
})
const plain = value => JSON.parse(JSON.stringify(value))
const texts = outcomes => plain(outcomes).map(({ text }) => text)

const chore = {
  id: 1,
  outcomes: [
    { by: 'claude', closed: 7, text: 'last week' },
    { by: 'claude', text: 'draft' },
    { by: 'chatgpt', text: 'final' },
  ],
}

test('the newest first; those of a time already closed are history', () => {
  assert.deepEqual(texts(lib.readyOutcomes(chore)), ['final', 'draft'])
  assert.deepEqual(texts(lib.pastOutcomes(chore)), ['last week'])
  assert.equal(lib.hasOutcome({ outcomes: chore.outcomes.slice(0, 1) }), false)
  for (const none of [undefined, null, {}, { outcomes: null }]) {
    assert.equal(lib.hasOutcome(none), false)
  }
})

test('only https links open, and they show the real site', () => {
  const link = plain(
    lib.outcomeLink({ link: 'https://example.org/pull/1?a=1' }),
  )
  assert.equal(link.href, 'https://example.org/pull/1?a=1')
  assert.equal(link.label, 'example.org')
  for (const bad of [
    undefined,
    '',
    'http://example.org',
    'javascript:alert(1)',
    'data:text/html,x',
    'claude://new',
    'https://',
  ]) {
    assert.equal(lib.outcomeLink({ link: bad }), null, String(bad))
  }
})

test('the view and the filter find the tasks with an outcome', () => {
  const engine = loadSource('src/utils/FilterEngine.js', {
    './ChoreAgenda.js': loadSource('src/utils/ChoreAgenda.js'),
    './CustomDueDate.js': loadSource('src/utils/CustomDueDate.js'),
    './Outcome.js': lib,
  })
  const { TASK_VIEWS, taskViewFilter } = loadSource('src/utils/TaskViews.js')
  const chores = [chore, { id: 2 }, { id: 3, outcomes: [chore.outcomes[0]] }]
  const found = conditions =>
    plain(engine.applyFilter(chores, { conditions })).map(({ id }) => id)
  const view = TASK_VIEWS.find(({ id }) => id === 'with-outcome')
  assert.equal(view.hideEmpty, true)
  assert.deepEqual(found(taskViewFilter(view).conditions), [1])
  const condition = operator => [
    { operator, type: 'outcome', value: ['ready'] },
  ]
  assert.deepEqual(found(condition('is')), [1])
  assert.deepEqual(found(condition('isNot')), [2, 3])
})

test('the text is never rendered as HTML', () => {
  for (const file of ['OutcomeChip', 'OutcomePanel']) {
    const source = readFileSync(
      new URL(`../src/views/components/${file}.jsx`, import.meta.url),
      'utf8',
    )
    assert.doesNotMatch(source, /dangerouslySetInnerHTML|innerHTML/)
  }
})
