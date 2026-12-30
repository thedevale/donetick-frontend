// fork alexdev: the app moves to a new version by itself, but never while
// somebody is using it.
import assert from 'node:assert/strict'
import { test } from 'node:test'

import { loadSource } from './support/load-source.mjs'

const { QUIET_MS, canSwitchAgain, isReadingRoute, isUserBusy } = loadSource(
  'src/utils/AppUpdate.js',
)
const now = 1_000_000
const idle = { now, path: '/home' }

test('switches when the page is only being looked at', () => {
  assert.equal(isUserBusy(idle), false)
  for (const path of ['/', '/chores', '/chores/12', '/my/chores', '/projects/'])
    assert.equal(isReadingRoute(path), true, path)
})

test('waits while something could be interrupted or lost', () => {
  for (const reason of [
    { hasOpenDialog: true },
    { hasTyped: true },
    { isEditing: true },
    { isSaving: true },
    { lastInteraction: now - QUIET_MS + 1 },
  ])
    assert.equal(
      isUserBusy({ ...idle, ...reason }),
      true,
      JSON.stringify(reason),
    )
})

test('never switches on a form or on an unknown page', () => {
  for (const path of [
    '/chores/create',
    '/chores/12/edit',
    '/chores/temp_1',
    '/settings/profile',
    '/login',
    '/search',
    '/something-new',
  ])
    assert.equal(isUserBusy({ ...idle, path }), true, path)
})

test('a switch that did not work is not repeated in a loop', () => {
  assert.equal(canSwitchAgain(null, now), true)
  assert.equal(canSwitchAgain(String(now - 1000), now), false)
  assert.equal(canSwitchAgain(String(now - 61_000), now), true)
})
