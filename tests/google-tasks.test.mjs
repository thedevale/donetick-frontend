// fork alexdev: Google Tasks settings — what the page sends and how the
// dry-run is shown.
import assert from 'node:assert/strict'
import { test } from 'node:test'

import { loadSource } from './support/load-source.mjs'

const lib = loadSource('src/utils/GoogleTasks.js')
const plain = value => JSON.parse(JSON.stringify(value))

test('the settings payload never turns the push on', () => {
  assert.deepEqual(
    plain(
      lib.toSettingsPayload({
        enabled: true,
        horizonDays: ' 30 ',
        includeRecurring: 1,
        includeUndated: 0,
        notesExcerpt: false,
        projectIds: ['3', 3, 0, -1, 'x', 7],
      }),
    ),
    {
      enabled: true,
      horizonDays: 30,
      includeRecurring: true,
      includeUndated: false,
      notesExcerpt: false,
      projectIds: [3, 7],
    },
  )
  assert.equal(lib.toSettingsPayload({ enabled: 'yes' }).enabled, false)
  assert.equal(lib.toSettingsPayload(null).enabled, false)
  assert.equal(lib.toSettingsPayload({ horizonDays: '' }).horizonDays, null)
  assert.equal(lib.toSettingsPayload({ horizonDays: '2.5' }).horizonDays, null)
  assert.deepEqual(plain(lib.toSettingsPayload(null).projectIds), [])
})

test('horizon validation', () => {
  for (const ok of ['', null, '1', '30', '3650']) {
    assert.equal(lib.isValidHorizon(ok), true, String(ok))
  }
  for (const bad of ['0', '-3', '3651', '1.5', 'abc']) {
    assert.equal(lib.isValidHorizon(bad), false, bad)
  }
})

test('excluded chores are grouped by reason in a fixed order', () => {
  const groups = lib.groupExcluded([
    { choreId: 1, name: 'a', reason: 'horizon' },
    { choreId: 2, name: 'b', reason: 'not_assigned' },
    { choreId: 3, name: 'c', reason: 'something_new' },
    { choreId: 4, name: 'd', reason: 'not_assigned' },
  ])
  assert.deepEqual(
    plain(
      groups.map(group => [
        group.reason,
        group.items.map(item => item.choreId),
      ]),
    ),
    [
      ['not_assigned', [2, 4]],
      ['horizon', [1]],
      ['something_new', [3]],
    ],
  )
  assert.deepEqual(plain(lib.groupExcluded(undefined)), [])
})

test('tasks are grouped by day, undated last', () => {
  const groups = lib.groupTasksByDay([
    { choreId: 1, due: null },
    { choreId: 2, due: '2026-12-17' },
    { choreId: 3, due: '2026-12-15' },
    { choreId: 4, due: '2026-12-17' },
  ])
  assert.deepEqual(
    plain(
      groups.map(group => [group.day, group.items.map(item => item.choreId)]),
    ),
    [
      ['2026-12-15', [3]],
      ['2026-12-17', [2, 4]],
      [null, [1]],
    ],
  )
})

test('the result of the Google sign-in is read from the URL', () => {
  assert.deepEqual(plain(lib.parseCallbackResult('?googleTasks=connected')), {
    reason: null,
    result: 'connected',
  })
  assert.deepEqual(
    plain(
      lib.parseCallbackResult(
        '?googleTasks=error&reason=consent_access_denied',
      ),
    ),
    { reason: 'consent_access_denied', result: 'error' },
  )
  assert.deepEqual(
    plain(lib.parseCallbackResult('?googleTasks=error&reason=<script>')),
    { reason: 'script', result: 'error' },
  )
  assert.equal(lib.parseCallbackResult('?googleTasks=maybe'), null)
  assert.equal(lib.parseCallbackResult(''), null)
})

test('push latency is shown in seconds', () => {
  assert.equal(lib.formatPushSeconds(1234), '1.2')
  assert.equal(lib.formatPushSeconds(0), '0.0')
  for (const missing of [null, undefined, -1, NaN]) {
    assert.equal(lib.formatPushSeconds(missing), null)
  }
})
