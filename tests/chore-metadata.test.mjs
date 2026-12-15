// fork alexdev: structured chore metadata in the client — what the task view
// shows, and what the editor sends.
import assert from 'node:assert/strict'
import { test } from 'node:test'

import { loadExternalLinks, loadSource } from './support/load-source.mjs'

const externalLinks = loadExternalLinks()
const lib = loadSource('src/utils/ChoreMetadata.js', {
  './ExternalLinks': externalLinks,
})
const plain = value => JSON.parse(JSON.stringify(value))

test('a chore without metadata shows nothing', () => {
  assert.equal(lib.describeChoreMetadata(null), null)
  assert.equal(lib.describeChoreMetadata({ id: 1, name: 'x' }), null)
  assert.equal(
    lib.describeChoreMetadata({
      dueOrigin: null,
      eventAllDay: false,
      eventAt: null,
      plannedDate: null,
      source: null,
    }),
    null,
  )
})

test('source with link, completion mode and sync state', () => {
  const described = lib.describeChoreMetadata({
    source: {
      completionMode: 'source_verified',
      externalId: 'todo:6546cf28',
      sync: { at: '2026-12-15T09:00:00Z', status: 'ok' },
      system: 'review-server',
      url: 'https://review.example/',
    },
  })
  assert.deepEqual(plain(described.source), {
    completionMode: 'source_verified',
    externalId: 'todo:6546cf28',
    label: 'Review Server',
    link: {
      href: 'https://review.example/',
      label: 'Review Server',
      type: 'url',
    },
    sync: { at: '2026-12-15T09:00:00Z', error: null, status: 'ok' },
    system: 'review-server',
  })
})

test('AnyType source opens the app; unsafe or unknown values are dropped', () => {
  const anytype = lib.describeChoreMetadata({
    source: {
      system: 'anytype',
      url: 'anytype://object?objectId=bafy&spaceId=s.1',
    },
  })
  assert.equal(anytype.source.link.type, 'anytype')
  assert.equal(anytype.source.label, 'AnyType')

  const unsafe = lib.describeChoreMetadata({
    dueOrigin: 'guess',
    plannedDate: '2026-02-30',
    source: {
      completionMode: 'auto',
      sync: { status: 'done' },
      system: 'custom-crm',
      url: 'javascript:alert(1)',
    },
  })
  assert.equal(unsafe.source.link, null)
  assert.equal(unsafe.source.completionMode, null)
  assert.equal(unsafe.source.sync, null)
  assert.equal(unsafe.source.label, 'Custom Crm')
  assert.equal(unsafe.dueOrigin, null)
  assert.equal(unsafe.plannedDate, null)
})

test('due origin, reason, event and planned day without a source', () => {
  const described = lib.describeChoreMetadata({
    dueOrigin: 'derived',
    dueReason: " il giorno prima dell'uscita ",
    eventAllDay: false,
    eventAt: '2026-12-16T19:30:00Z',
    plannedDate: '2026-12-15',
  })
  assert.deepEqual(plain(described), {
    dueOrigin: 'derived',
    dueReason: "il giorno prima dell'uscita",
    event: { allDay: false, at: '2026-12-16T19:30:00Z' },
    plannedDate: '2026-12-15',
    source: null,
  })
})

test('planned dates are local calendar days', () => {
  const day = lib.parsePlannedDate('2026-12-15')
  assert.equal(day.getFullYear(), 2026)
  assert.equal(day.getMonth(), 11)
  assert.equal(day.getDate(), 15)
  assert.equal(lib.parsePlannedDate('15/12/2026'), null)
  assert.equal(lib.parsePlannedDate(''), null)
})

test('editor payload: empty fields clear, the source is never sent', () => {
  assert.deepEqual(
    plain(
      lib.toMetadataPayload({
        eventAllDay: true,
        eventAt: '',
        plannedDate: '',
      }),
    ),
    { eventAllDay: false, eventAt: '', plannedDate: '' },
  )
  const timed = lib.toMetadataPayload({
    eventAllDay: false,
    eventAt: '2026-12-16T20:30',
    plannedDate: '2026-12-15',
  })
  assert.equal(timed.plannedDate, '2026-12-15')
  assert.equal(
    new Date(timed.eventAt).getTime(),
    new Date(2026, 11, 16, 20, 30).getTime(),
  )
  assert.equal(timed.eventAllDay, false)
  assert.ok(!('source' in timed))

  const allDay = lib.toMetadataPayload({
    eventAllDay: true,
    eventAt: '2026-12-16',
    plannedDate: 'x',
  })
  assert.equal(
    new Date(allDay.eventAt).getTime(),
    new Date(2026, 11, 16).getTime(),
  )
  assert.equal(allDay.eventAllDay, true)
  assert.equal(allDay.plannedDate, '', 'an invalid day is not sent')
})

test('datetime inputs round-trip through RFC 3339', () => {
  const iso = lib.fromDateTimeInput('2026-12-16T20:30')
  assert.equal(lib.toDateTimeInput(iso), '2026-12-16T20:30')
  assert.equal(lib.toDateTimeInput(null), '')
  assert.equal(lib.toDateTimeInput('not a date'), '')
  assert.equal(lib.fromDateTimeInput('nonsense'), '')
})
