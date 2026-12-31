// fork alexdev: Claude and ChatGPT buttons — the prompt, the addresses, and
// what a click does (open, mark in progress, nothing else).
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'

import { loadExternalLinks, loadSource } from './support/load-source.mjs'

const externalLinks = loadExternalLinks()
const choreActions = loadSource('src/utils/ChoreActions.js', {
  './ExternalLinks': externalLinks,
})
const lib = loadSource('src/utils/AiLaunch.js', {
  './ChoreActions': choreActions,
  './ExternalLinks': externalLinks,
})
const agenda = loadSource('src/utils/ChoreAgenda.js')
const plain = value => JSON.parse(JSON.stringify(value))

const texts = JSON.parse(
  readFileSync(
    new URL('../public/locales/it/chores.json', import.meta.url),
    'utf8',
  ),
)
const t = (key, values = {}) =>
  String(key.split('.').reduce((node, part) => node?.[part], texts)).replace(
    /{{(\w+)}}/g,
    (_, name) => values[name],
  )

const chore = {
  id: 42,
  name: 'Sistemare la pagina contatti',
  description:
    '<p>Il modulo &amp; la <a href="https://example.com/a?b=1&amp;c=2">pagina</a></p><ul><li>uno</li><li>due</li></ul><img src="https://dt.example/file?sig=segreto" data-dt-data-path="x">',
  isActive: true,
  nextDueDate: new Date(2027, 0, 4, 23, 59, 59).toISOString(),
  projectId: 2,
  status: 0,
}
const settings = {
  projects: [
    { projectId: 2, code: true, repository: 'acme/site' },
    { projectId: 3, claudeProjectId: 'abc-123' },
  ],
}

test('the prompt holds the task and asks before any external operation', () => {
  const prompt = lib.buildTaskPrompt(chore, {
    dueText: '04/01/2027',
    projectName: 'Sito',
    t,
    url: 'https://dt.example/chores/42',
  })
  for (const part of [
    'Titolo: Sistemare la pagina contatti',
    'Progetto: Sito',
    'Scadenza: 04/01/2027',
    'ID DoneTick: 42',
    'Link: https://dt.example/chores/42',
    'Il modulo & la pagina (https://example.com/a?b=1&c=2)',
    '- uno\n- due',
  ]) {
    assert.ok(prompt.includes(part), part)
  }
  assert.doesNotMatch(prompt, /<|segreto|Giorno pianificato|undefined/)
  assert.match(
    prompt,
    /Chiedimi conferma esplicita prima di ogni operazione esterna.*completamenti\.$/,
  )
})

test('a hand-written prompt wins, and its old button is not repeated', () => {
  const actions = [
    { label: 'Apri', order: 0, type: 'link', url: 'https://example.com' },
    { label: 'Prepara', order: 1, prompt: ' Testo mio ', type: 'chatgpt' },
    { label: 'Altro', order: 2, prompt: 'Secondo', type: 'chatgpt' },
  ]
  const own = { ...chore, actions }
  assert.equal(lib.buildTaskPrompt(own, { t }), 'Testo mio')
  assert.deepEqual(
    plain(lib.actionsWithoutPrompt(own)).map(action => action.label),
    ['Apri', 'Altro'],
  )
  assert.deepEqual(plain(lib.actionsWithoutPrompt({})), [])
})

test('programming projects open Claude Code, the others a chat', () => {
  const prompt = 'Ciao & #1 è?'
  const go = (task, options, from = settings) =>
    plain(lib.aiDestination('claude', prompt, task, from, options))

  const code = new URL(go(chore).href)
  assert.equal(code.origin + code.pathname, 'https://claude.ai/code')
  assert.equal(code.searchParams.get('prompt'), prompt)
  assert.equal(code.searchParams.get('repositories'), 'acme/site')

  const chat = go({ projectId: 3 })
  assert.ok(chat.href.startsWith('claude://claude.ai/new?q='))
  assert.equal(new URL(chat.href).searchParams.get('q'), prompt)
  assert.ok(chat.webHref.startsWith('https://claude.ai/new?q='))
  assert.ok(!chat.webHref.includes('project='), 'undocumented links are off')

  const phone = go({ projectId: 3 }, { desktop: false })
  assert.ok(phone.href.startsWith('https://claude.ai/new?q='))
  assert.equal(phone.copy, true, 'the text may not arrive: it is copied too')

  const on = { ...settings, claudeProjectLinks: true }
  const inside = new URL(go({ projectId: 3 }, {}, on).href)
  assert.equal(inside.searchParams.get('project'), 'abc-123')
  assert.equal(inside.searchParams.get('q'), prompt)

  assert.equal(go({}, {}, null).kind, 'chat', 'no settings: a chat')
  assert.ok(
    go({}, {}, { preferBrowser: true, projects: [] }).href.startsWith('https:'),
  )
})

test('a project folder opens the desktop app, never on a phone', () => {
  const withFolder = {
    projects: [{ projectId: 2, code: true, folder: 'E:\\Lavori\\Sito & co' }],
  }
  const app = new URL(lib.aiDestination('claude', 'x', chore, withFolder).href)
  assert.equal(app.protocol, 'claude:')
  assert.equal(app.searchParams.get('folder'), 'E:\\Lavori\\Sito & co')
  assert.ok(
    lib
      .aiDestination('claude', 'x', chore, withFolder, { desktop: false })
      .href.startsWith('https://claude.ai/code?prompt='),
  )
})

test('settings cannot add parameters, and task links cannot use claude://', () => {
  const bad = {
    claudeProjectLinks: true,
    projects: [
      { projectId: 2, code: true, repository: 'a/b&mode=code' },
      { projectId: 3, claudeProjectId: 'x&q=altro' },
    ],
  }
  assert.ok(
    !lib.aiDestination('claude', 'x', chore, bad).href.includes('mode='),
  )
  assert.ok(
    !lib
      .aiDestination('claude', 'x', { projectId: 3 }, bad)
      .href.includes('altro'),
  )
  assert.equal(externalLinks.linkFromHref('claude://code/new?q=x'), null)
})

test('a text too long gives no address, only the empty page', () => {
  const long = 'à'.repeat(9000)
  for (const target of ['claude', 'chatgpt']) {
    const place = lib.aiDestination(target, long, { projectId: 3 }, settings)
    assert.equal(place.href, null)
    assert.match(place.blankHref, /^https:\/\/(claude\.ai|chatgpt\.com)\//)
  }
})

function launcher(task, { complete = true, copied = true } = {}) {
  const calls = []
  const notes = []
  const module = loadSource(
    'src/hooks/useAiLaunch.js',
    {
      '../contexts/LocalizationContext': {
        useLocalization: () => ({ language: 'it' }),
      },
      '../queries/AiLaunchQueries': {
        useAiLaunchSettings: () => ({ data: settings }),
      },
      '../queries/TimeQueries': {
        useCancelStart: () => ({
          mutateAsync: async id => calls.push(['cancel', id]),
        }),
        useStartChore: () => ({
          mutateAsync: async id => calls.push(['start', id]),
        }),
      },
      '../service/NotificationProvider': {
        useNotification: () => ({
          showError: note => notes.push(note),
          showNotification: note => notes.push(note),
          showSuccess: note => notes.push(note),
        }),
      },
      '../utils/AiLaunch': lib,
      '../utils/ChoreAgenda': agenda,
      '../utils/ChoreCardHelpers': { isAllDayDue: () => true },
      '../utils/Clipboard': {
        copyText: async () => {
          calls.push(['copy'])
          return copied
        },
      },
      '../utils/ExternalLinks': {
        openClaudeApp: (href, failed) => calls.push(['app', href, failed]),
        openWebPage: href => calls.push(['web', href]),
      },
      '../views/Projects/ProjectQueries': {
        useProjects: () => ({ data: [{ id: 2, name: 'Sito' }] }),
      },
      './useChorePermissions': { useChorePermissions: () => ({ complete }) },
      '@capacitor/core': { Capacitor: { isNativePlatform: () => false } },
      'react-i18next': { useTranslation: () => ({ t }) },
    },
    {
      navigator: { maxTouchPoints: 0, userAgent: 'Windows' },
      window: { location: { origin: 'https://dt.example' } },
    },
  )
  return { calls, notes, ...module.useAiLaunch(task) }
}
const names = calls => calls.map(call => call[0])

test('a click opens the place, marks in progress and can be undone', async () => {
  const { calls, launch, notes } = launcher(chore)
  await launch('claude')
  assert.deepEqual(names(calls), ['web', 'start'])
  assert.match(
    new URL(calls[0][1]).searchParams.get('prompt'),
    /Scadenza: 4 gennaio 2027\n/,
  )
  await notes[0].undoAction()
  assert.deepEqual(calls.at(-1), ['cancel', 42])
})

test('in progress needs no Claude nor ChatGPT, and can be undone', async () => {
  const { calls, canStart, markInProgress, notes } = launcher(chore)
  assert.equal(canStart, true)
  await markInProgress()
  assert.deepEqual(names(calls), ['start'], 'nothing opens')
  await notes[0].undoAction()
  assert.deepEqual(calls.at(-1), ['cancel', 42])

  for (const [task, options] of [
    [{ ...chore, status: 1 }],
    [{ ...chore, isActive: false }],
    [chore, { complete: false }],
  ]) {
    const other = launcher(task, options)
    assert.equal(other.canStart, false)
    await other.markInProgress()
    assert.deepEqual(other.calls, [])
  }
})

test('a task already started, or not yours, is opened and left as it is', async () => {
  for (const status of [1, 2, 3]) {
    const { calls, launch } = launcher({ ...chore, status })
    await launch('chatgpt')
    assert.deepEqual(names(calls), ['web'])
  }
  const { calls, launch } = launcher(chore, { complete: false })
  await launch('chatgpt')
  assert.deepEqual(names(calls), ['web'])
})

test('without the app a message offers the browser', async () => {
  const { calls, launch, notes } = launcher({ ...chore, projectId: 9 })
  await launch('claude')
  calls.find(call => call[0] === 'app')[2]()
  const note = notes.find(item => item.actionLabel)
  assert.equal(note.actionLabel, 'Apri nel browser')
  note.action()
  assert.match(calls.at(-1)[1], /^https:\/\/claude\.ai\/new\?q=/)
})

test('a long text is copied and the message says so', async () => {
  const { calls, launch, notes } = launcher({
    ...chore,
    description: 'à'.repeat(9000),
  })
  await launch('chatgpt')
  assert.ok(!names(calls).includes('web'), 'nothing opens over the message')
  const note = notes.find(item => item.actionLabel === 'Apri ChatGPT')
  assert.equal(note.type, 'custom', 'the message stays until closed')
  note.action()
  assert.deepEqual(plain(calls.at(-1)), ['web', 'https://chatgpt.com/'])
})

test('every prompt asks for the outcome, within the limits of the address', () => {
  const requests = plain(lib.outcomeRequests(chore, t))
  assert.equal(requests.length, 2)
  for (const request of requests) {
    assert.match(request, /esito.*attività 42.*connettore ToDo/)
    assert.match(request, /complet/i)
    assert.match(request, /dimmelo\.$/)
  }
  assert.ok(requests[0].includes('write_chore_outcome'))
  assert.match(requests[0], /Mai password/)
  assert.deepEqual(plain(lib.outcomeRequests({}, t)), [])

  // At the end, after the text the user wrote, which stays as it is.
  const own = {
    ...chore,
    actions: [
      { label: 'Prepara', order: 0, prompt: ' Testo mio ', type: 'chatgpt' },
      { label: 'Altro', order: 1, prompt: 'Secondo', type: 'chatgpt' },
      { label: 'Apri', order: 2, type: 'link', url: 'https://example.com' },
    ],
  }
  const saved = plain(own)
  assert.equal(
    lib.withOutcomeRequest(lib.buildTaskPrompt(own, { t }), requests),
    `Testo mio\n\n${requests[0]}`,
  )
  const [other, link] = plain(lib.actionsWithoutPrompt(own, t))
  assert.equal(other.prompt, `Secondo\n\n${requests[0]}`)
  assert.deepEqual(link, saved.actions[2])
  assert.deepEqual(plain(own), saved, 'nothing saved changes')

  const folder = { projects: [{ projectId: 2, code: true, folder: 'E:\\X' }] }
  for (const [target, task, from] of [
    ['chatgpt', chore, settings],
    ['claude', chore, settings],
    ['claude', chore, folder],
    ['claude', { ...chore, projectId: 3 }, settings],
  ]) {
    const go = text => plain(lib.aiDestination(target, text, task, from))
    const seen = new Set()
    for (let length = 6000; length < 26000; length += 20) {
      const text = 'a'.repeat(length)
      const asked = lib.withOutcomeRequest(text, requests, go)
      assert.ok(asked.startsWith(text))
      const alone = go(text)
      const opened = go(asked)
      for (const key of ['href', 'webHref']) {
        assert.equal(
          opened[key]?.split(':')[0],
          alone[key]?.split(':')[0],
          `${target} ${key} at ${length}`,
        )
      }
      seen.add(requests.findIndex(request => asked.endsWith(request)))
      if (!alone.href) assert.ok(asked.endsWith(requests[0]), 'pasted in full')
    }
    assert.deepEqual([...seen].sort(), [-1, 0, 1], 'full, shorter, none')
  }
})
