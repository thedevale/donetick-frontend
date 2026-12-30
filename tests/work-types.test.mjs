// fork alexdev: what kind of work a task is, and where that makes Claude open.
import assert from 'node:assert/strict'
import { test } from 'node:test'

import {
  loadExternalLinks,
  loadSource,
  workTypes,
} from './support/load-source.mjs'

const types = workTypes()
const externalLinks = loadExternalLinks()
const ai = loadSource('src/utils/AiLaunch.js', {
  './ChoreActions': loadSource('src/utils/ChoreActions.js', {
    './ExternalLinks': externalLinks,
  }),
  './ExternalLinks': externalLinks,
})

const settings = {
  projects: [
    { code: true, projectId: 1, repository: 'acme/site' },
    { projectId: 2, repositories: ['acme/app', 'acme/api', 'not valid'] },
  ],
  workTypeRules: [
    { type: 'manual', sources: ['calendar'] },
    { projectIds: [2], type: 'code', words: ['bug', 'perché'] },
    { type: 'chat', words: ['idea'] },
    { type: 'code' },
  ],
  workTypes: [
    { key: 'chat', labelId: 11 },
    { key: 'code', labelId: 12 },
    { key: 'manual' },
  ],
}
const label = id => ({ labelsV2: [{ id: 99 }, { id }] })

test('the choice always wins over the suggestion', () => {
  const idea = { name: 'Idea for the shop' }
  assert.equal(types.workTypeOf(idea, settings), 'chat')
  assert.equal(types.chosenWorkType(idea, settings), null)
  assert.equal(types.workTypeOf({ ...idea, ...label(12) }, settings), 'code')
})

test('rules need every list they give, on whole word starts', () => {
  for (const [chore, expected] of [
    [{ name: 'BUGS in the list', projectId: 2 }, 'code'],
    [{ name: 'debug it', projectId: 2 }, null],
    [{ name: 'Perche non parte', projectId: 2 }, 'code'],
    [{ name: 'bug', projectId: 1 }, null],
    [{ name: 'Call', source: { system: 'Calendar' } }, 'manual'],
    [{ name: 'Something else' }, null], // an empty rule matches nothing
  ])
    assert.equal(types.workTypeOf(chore, settings), expected, chore.name)
  assert.equal(types.workTypeOf({ name: 'idea' }, null), null)
})

test('the kind decides where Claude opens', () => {
  const open = (chore, options) =>
    ai.aiDestination('claude', 'Hi', chore, settings, {
      desktop: false,
      ...options,
    }).href
  assert.match(
    open({ projectId: 1 }),
    /claude\.ai\/code\?prompt=Hi&repositories=acme\/site$/,
  )
  assert.match(open({ projectId: 1, ...label(11) }), /claude\.ai\/new\?q=Hi$/)
  assert.match(open(label(12)), /claude\.ai\/code\?prompt=Hi$/)
})

test('several repositories are asked for, never guessed', () => {
  const chore = { projectId: 2, ...label(12) }
  const open = repository =>
    ai.aiDestination('claude', 'Hi', chore, settings, {
      desktop: true,
      repository,
    }).href
  assert.deepEqual(
    [...ai.repositoryChoices(chore, settings)],
    ['acme/app', 'acme/api'],
  )
  assert.deepEqual([...ai.repositoryChoices({ projectId: 2 }, settings)], [])
  assert.deepEqual(
    [...ai.repositoryChoices({ projectId: 1, ...label(12) }, settings)],
    [],
  )
  assert.match(open('acme/api'), /repositories=acme\/api$/)
  assert.doesNotMatch(open(''), /repositories/)
  assert.doesNotMatch(open(undefined), /repositories/)
  assert.doesNotMatch(open('somebody/else'), /repositories/)
})

test('filters combine the kind of work with the rest', () => {
  types.setWorkTypeSettings(settings)
  const engine = loadSource('src/utils/FilterEngine.js', {
    './ChoreAgenda.js': loadSource('src/utils/ChoreAgenda.js'),
    './CustomDueDate.js': loadSource('src/utils/CustomDueDate.js'),
  })
  const { TASK_VIEW_FILTER_DEFS } = loadSource('src/utils/TaskViews.js')
  const chores = [
    { id: 1, name: 'bug', priority: 1, projectId: 2 },
    { id: 2, name: 'bug', priority: 0, projectId: 2 },
    { id: 3, name: 'other', priority: 1, ...label(12) },
    { id: 4, name: 'other', priority: 1 },
  ]
  const ids = conditions =>
    engine
      .applyFilter(chores, { conditions, operator: 'AND' })
      .map(chore => chore.id)
      .join()
  const code = { operator: 'is', type: 'workType', value: ['code'] }
  assert.equal(ids([code]), '1,2,3')
  assert.equal(ids([{ ...code, operator: 'isNot' }]), '4')
  assert.equal(ids([{ ...code, value: ['none'] }]), '4')
  assert.equal(
    ids([code, { operator: 'is', type: 'priority', value: [1] }]),
    '1,3',
  )
  assert.equal(
    ids(TASK_VIEW_FILTER_DEFS['type-code'].filter.conditions),
    '1,2,3',
  )
  types.setWorkTypeSettings(null)
})

test('an arrangement saved before keeps its choices, minus the replaced lists', () => {
  const load = saved =>
    loadSource(
      'src/utils/HomeSectionsConfig.js',
      {},
      {
        localStorage: {
          getItem: () => (saved ? JSON.stringify(saved) : null),
          setItem: () => {},
        },
        window: { dispatchEvent: () => {} },
      },
    )
  const on = saved => {
    const lib = load(saved)
    const read = Object.values(lib).find(
      value => typeof value === 'function' && /^get/.test(value.name),
    )
    return read()
      .filter(section => section.enabled)
      .map(section => section.id)
  }
  const old = [
    { enabled: true, id: 'overdue', order: 1 },
    { enabled: false, id: 'projects', order: 2 },
  ]
  assert.ok(on(null).includes('now'))
  assert.ok(!on(null).includes('overdue'))
  assert.ok(on(old).includes('now'))
  assert.ok(!on(old).includes('overdue'))
  assert.ok(!on(old).includes('projects'))
  assert.ok(
    on([...old, { enabled: true, id: 'now', order: 0 }]).includes('overdue'),
  )
})
