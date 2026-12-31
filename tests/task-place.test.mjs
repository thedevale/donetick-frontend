// fork alexdev: the project in place of your own name, the view the list opens
// with, and the search window that must work outside the pages.
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'

import { loadSource } from './support/load-source.mjs'

const source = path =>
  readFileSync(new URL(`../src/${path}`, import.meta.url), 'utf8')

test('a task shows its project, and only somebody else by name', () => {
  const { taskPlace } = loadSource('src/utils/TaskPlace.js')
  const members = [
    { displayName: 'Me', userId: 1 },
    { displayName: 'Other', userId: 2 },
  ]
  const projects = [{ color: '#123456', id: 7, name: 'Garden' }]
  const place = (chore, userId = 1) =>
    taskPlace(chore, { members, projects, userId })

  const mine = place({ assignedTo: 1, projectId: 7 })
  assert.equal(mine.project, projects[0])
  assert.equal(mine.assignee, null)
  assert.equal(mine.anyone, false)
  assert.equal(place({ assignedTo: 2, projectId: '7' }).assignee, members[1])
  assert.equal(place({ assignedTo: 1 }, 2).assignee, members[0])
  assert.equal(place({ assignedTo: null }).anyone, true)
  assert.equal(place({ assignedTo: 1, projectId: 99 }).project, null)
  // Until the user is known, no name flashes by.
  assert.equal(place({ assignedTo: 1 }, null).assignee, null)
})

test('the default view opens on arrival and never takes over', () => {
  const { hasOwnView, opensDefaultView } = loadSource(
    'src/utils/DefaultListView.js',
  )
  for (const [address, expected] of [
    ['', false],
    ['add_task=1', false],
    ['filterId=7', true],
    ['filterId=todo-now', true],
    ['filter=today', true],
    ['project=3', true],
    ['search=milk', true],
  ]) {
    assert.equal(hasOwnView(new URLSearchParams(address)), expected, address)
  }
  for (const [name, arrival, expected] of [
    ['a tap on Tasks', { justOpened: true, navigationType: 'PUSH' }, true],
    ['a tap while there', { justOpened: false, navigationType: 'PUSH' }, true],
    [
      'the typed address',
      { firstPage: true, justOpened: true, navigationType: 'POP' },
      true,
    ],
    ['a redirect', { justOpened: true, navigationType: 'REPLACE' }, true],
    ['a filter off', { justOpened: false, navigationType: 'REPLACE' }, false],
    ['going back', { justOpened: true, navigationType: 'POP' }, false],
  ]) {
    assert.equal(
      opensDefaultView({ firstPage: false, ...arrival }),
      expected,
      name,
    )
  }
})

test('the search window is inside every context its tasks need', () => {
  const app = source('App.jsx')
  assert.ok(
    app.indexOf('<ImpersonateUserProvider>') <
      app.indexOf('<GlobalSearchProvider>'),
  )
  assert.match(
    source('contexts/ImpersonateUserContext.jsx'),
    /createContext\(\{[^]*?impersonatedUser: null/,
  )
})
