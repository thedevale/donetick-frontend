// fork alexdev: structured task actions — ChatGPT prompt encoding, ordering,
// compact view, editor validation and the action button's behaviour.
import assert from 'node:assert/strict'
import { test } from 'node:test'

import { loadExternalLinks, loadSource } from './support/load-source.mjs'

const externalLinks = loadExternalLinks()
const lib = loadSource('src/utils/ChoreActions.js', {
  './ExternalLinks': externalLinks,
})
const plain = value => JSON.parse(JSON.stringify(value))

const ANYTYPE = 'anytype://object?objectId=bafy&spaceId=space.1'

test('ChatGPT prompts are fully URL-encoded', () => {
  const prompt =
    'Programma la live: ELDEN RING (16/12 20:30)\n& poi #short? 100% sì 🎮'
  const url = lib.buildChatGptUrl(`  ${prompt}  `)
  assert.ok(url.startsWith('https://chatgpt.com/?q='))
  const query = url.slice('https://chatgpt.com/?q='.length)
  assert.equal(decodeURIComponent(query), prompt, 'trimmed, then round-trips')
  assert.doesNotMatch(query, /[\s&#?]/, 'no raw separators in the value')
  assert.equal(new URL(url).searchParams.get('q'), prompt)
  assert.equal(new URL(url).searchParams.size, 1, 'a "&" cannot add parameters')
})

test('empty or too long prompts give no URL (copy only)', () => {
  assert.equal(lib.buildChatGptUrl(''), null)
  assert.equal(lib.buildChatGptUrl('   '), null)
  assert.equal(lib.buildChatGptUrl(null), null)
  assert.ok(lib.buildChatGptUrl('a'.repeat(3000)))
  // Accented letters triple in length once encoded.
  assert.equal(lib.buildChatGptUrl('è'.repeat(1400)), null)
})

const actions = [
  {
    type: 'link',
    label: 'Apri Review Server',
    url: 'https://review.example/',
    order: 1,
  },
  { type: 'link', label: 'Apri in AnyType', url: ANYTYPE, order: 0 },
  {
    type: 'chatgpt',
    label: 'Programma con ChatGPT',
    prompt: 'Programma',
    primary: true,
    order: 2,
  },
  { type: 'link', label: 'Rotto', url: 'javascript:alert(1)', order: 3 },
  { type: 'chatgpt', label: 'Vuoto', prompt: ' ', order: 4 },
  { type: 'shell', label: 'Sconosciuto', url: 'https://x.example', order: 5 },
]

test('actions show primary first, then by order; invalid ones are skipped', () => {
  assert.deepEqual(
    plain(lib.sortActions(actions).map(action => action.label)),
    ['Programma con ChatGPT', 'Apri in AnyType', 'Apri Review Server'],
  )
  assert.deepEqual(plain(lib.sortActions(null)), [])
  assert.deepEqual(plain(lib.sortActions(undefined)), [])
})

test('an action opens only allowed links', () => {
  assert.deepEqual(plain(lib.actionLink(actions[1])), {
    href: ANYTYPE,
    label: 'Apri in AnyType',
    type: 'anytype',
  })
  assert.equal(lib.actionLink(actions[3]), null)
  assert.match(lib.actionLink(actions[2]).href, /^https:\/\/chatgpt\.com\/\?q=/)
  assert.equal(
    lib.actionLink({ type: 'link', label: 'x', url: 'file:///x' }),
    null,
  )
})

test('compact view: at most two items, actions before text links, no repeats', () => {
  const links = [
    { href: 'https://review.example/', label: 'review.example', type: 'url' },
    { href: 'https://notion.example/p', label: 'Notion', type: 'url' },
  ]
  const { hidden, visible } = lib.getCompactItems(actions, links, 2)
  assert.deepEqual(
    plain(visible.map(item => item.action?.label || item.link.href)),
    ['Programma con ChatGPT', 'Apri in AnyType'],
  )
  // Review Server link is an action already: 3 actions + Notion = 4 items.
  assert.equal(hidden, 2)

  const onlyLinks = lib.getCompactItems(null, links, 2)
  assert.deepEqual(plain(onlyLinks.visible.map(item => item.link.href)), [
    'https://review.example/',
    'https://notion.example/p',
  ])
  assert.equal(onlyLinks.hidden, 0)
  assert.equal(lib.getCompactItems([], [], 2).visible.length, 0)
})

test('editor validation mirrors the server rules', () => {
  const keys = list => plain(lib.validateActions(list).map(error => error.key))
  assert.deepEqual(keys([]), [])
  assert.deepEqual(
    keys([{ type: 'link', label: 'Apri', url: 'https://ok.example' }]),
    [],
  )
  assert.deepEqual(
    keys([
      { type: 'link', label: '', url: 'javascript:alert(1)' },
      { type: 'chatgpt', label: 'x'.repeat(61), prompt: '' },
      { type: 'chatgpt', label: 'Lungo', prompt: 'p'.repeat(4001) },
      { type: 'other', label: 'x' },
    ]),
    [
      'labelRequired',
      'urlInvalid',
      'labelTooLong',
      'promptRequired',
      'promptTooLong',
      'typeInvalid',
    ],
  )
  assert.deepEqual(
    keys([
      { type: 'link', label: 'a', url: 'https://a.example', primary: true },
      { type: 'link', label: 'b', url: 'https://b.example', primary: true },
    ]),
    ['twoPrimary'],
  )
  assert.deepEqual(
    keys(
      Array.from({ length: 11 }, () => ({
        type: 'chatgpt',
        label: 'a',
        prompt: 'p',
      })),
    ),
    ['tooMany'],
  )
})

test('payload: trimmed fields, order is the list position', () => {
  assert.deepEqual(
    plain(
      lib.toActionPayload([
        {
          type: 'chatgpt',
          label: ' Programma ',
          prompt: ' Prompt ',
          url: 'stale',
          primary: true,
        },
        { type: 'link', label: 'Apri', url: ` ${ANYTYPE} `, prompt: 'stale' },
      ]),
    ),
    [
      {
        label: 'Programma',
        order: 0,
        type: 'chatgpt',
        primary: true,
        prompt: 'Prompt',
      },
      { label: 'Apri', order: 1, type: 'link', url: ANYTYPE },
    ],
  )
  assert.deepEqual(
    plain(
      lib
        .orderActions([
          { type: 'link', label: 'b', url: 'u', order: 2 },
          { type: 'chatgpt', label: 'a', prompt: 'p', order: 0 },
        ])
        .map(a => a.label),
    ),
    ['a', 'b'],
  )
})

// The action button with its hooks stubbed: what a tap and a long press do.
function renderButton(action, variant) {
  const calls = []
  const element = (type, props) => ({ type, props })
  const components = new Proxy({}, { get: (_, name) => name })
  const module = loadSource('src/components/common/ChoreActionButton.jsx', {
    'react/jsx-runtime': { jsx: element, jsxs: element },
    '@mui/icons-material': components,
    '@mui/joy': components,
    'react-i18next': { useTranslation: () => ({ t: key => key }) },
    '../../hooks/useExternalLinkOpener': {
      useExternalLinkOpener: () => ({
        copyLink: link => calls.push(['copyLink', link.href]),
        copyValue: (value, message) => calls.push(['copy', value, message]),
        openLink: link => calls.push(['open', link.href]),
      }),
    },
    '../../utils/ChoreActions': lib,
    './ExternalLinkChip': { LinkTypeIcon: 'LinkTypeIcon' },
  })
  const tree = module.default({ action, variant })
  return { calls, tree }
}

const find = (node, predicate) => {
  if (!node || typeof node !== 'object') return undefined
  if (predicate(node)) return node
  for (const child of [node.props?.children].flat(Infinity)) {
    const match = find(child, predicate)
    if (match) return match
  }
  return undefined
}
const event = { preventDefault: () => {}, stopPropagation: () => {} }

test('ChatGPT button opens ChatGPT and offers Copy prompt', () => {
  const action = {
    type: 'chatgpt',
    label: 'Programma con ChatGPT',
    prompt: 'Ciao & #1',
    primary: true,
  }
  const { calls, tree } = renderButton(action, 'button')
  const button = find(tree, node => node.type === 'Button')
  assert.equal(button.props.variant, 'solid', 'primary action is emphasised')
  assert.equal(button.props.children, 'Programma con ChatGPT')
  button.props.onClick(event)
  const copyButton = find(tree, node => node.type === 'IconButton')
  assert.equal(copyButton.props['aria-label'], 'choreActions.copyPrompt')
  copyButton.props.onClick(event)
  button.props.onContextMenu(event)
  assert.deepEqual(calls, [
    ['open', 'https://chatgpt.com/?q=Ciao%20%26%20%231'],
    ['copy', 'Ciao & #1', 'choreActions.promptCopied'],
    ['copy', 'Ciao & #1', 'choreActions.promptCopied'],
  ])
})

test('a prompt too long for a URL is copied instead of opened', () => {
  const action = { type: 'chatgpt', label: 'Lungo', prompt: 'è'.repeat(3000) }
  const { calls, tree } = renderButton(action, 'chip')
  assert.equal(tree.type, 'Chip')
  assert.equal(tree.props.title, 'Lungo · choreActions.promptTooLong')
  tree.props.onClick(event)
  assert.equal(calls[0][0], 'copy')
})

test('link actions open the app link and copy it on long press', () => {
  const action = { type: 'link', label: 'Apri in AnyType', url: ANYTYPE }
  const { calls, tree } = renderButton(action, 'icon')
  assert.equal(tree.type, 'IconButton')
  assert.equal(tree.props['aria-label'], 'Apri in AnyType')
  tree.props.onClick(event)
  tree.props.onContextMenu(event)
  assert.deepEqual(calls, [
    ['open', ANYTYPE],
    ['copyLink', ANYTYPE],
  ])
  const chip = renderButton(action, 'chip').tree
  assert.equal(
    find(chip, node => node.type === 'IconButton'),
    undefined,
    'no copy button on chips',
  )
})
