// fork alexdev: link detection, protocol allowlist, AnyType deep links and
// opening behaviour of src/utils/ExternalLinks.js.
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import vm from 'node:vm'

import { transformSync } from '@swc/core'

const source = readFileSync(
  new URL('../src/utils/ExternalLinks.js', import.meta.url),
  'utf8',
)
const { code } = transformSync(source, {
  jsc: { parser: { syntax: 'ecmascript' }, target: 'es2022' },
  module: { type: 'commonjs' },
})

function load({ native = false } = {}) {
  const calls = { browser: [], location: [], opened: [], timers: [] }
  const listeners = new Map()
  const on = (key, fn) => listeners.set(key, fn)
  const off = key => listeners.delete(key)
  const window = {
    addEventListener: (name, fn) => on(`window:${name}`, fn),
    removeEventListener: name => off(`window:${name}`),
    open: (...args) => calls.opened.push(args),
    setTimeout: fn => calls.timers.push(fn),
    location: {
      set href(value) {
        calls.location.push(value)
      },
    },
  }
  const document = {
    visibilityState: 'visible',
    addEventListener: (name, fn) => on(`document:${name}`, fn),
    removeEventListener: name => off(`document:${name}`),
  }
  const exports = {}
  vm.runInNewContext(code, {
    URL,
    document,
    exports,
    window,
    require: name => {
      if (name === '@capacitor/browser') {
        return { Browser: { open: options => calls.browser.push(options) } }
      }
      if (name === '@capacitor/core') {
        return { Capacitor: { isNativePlatform: () => native } }
      }
      throw new Error(`Unexpected import: ${name}`)
    },
  })
  return { calls, document, listeners, lib: exports }
}

const { lib } = load()
const plain = value => JSON.parse(JSON.stringify(value))

const ANYTYPE =
  'anytype://object?objectId=bafyreiabc123&spaceId=bafyreispace.1qls'
const ANYTYPE_HTML = ANYTYPE.replace('&', '&amp;')

test('only the allowed protocols are accepted', () => {
  assert.deepEqual(plain(lib.ALLOWED_PROTOCOLS), [
    'http:',
    'https:',
    'mailto:',
    'tel:',
    'anytype:',
  ])
  for (const href of [
    'https://example.com/a',
    'http://example.com',
    'www.example.com',
    ANYTYPE,
    ANYTYPE_HTML,
    'mailto:ale@example.com',
    'tel:+390612345678',
  ]) {
    assert.ok(lib.linkFromHref(href), href)
  }
  for (const href of [
    'javascript:alert(1)',
    'JavaScript:alert(1)',
    ' javascript:alert(1)',
    'java\nscript:alert(1)',
    'data:text/html,<b>x</b>',
    'file:///etc/passwd',
    'intent://scan#Intent;scheme=zxing;end',
    'vbscript:msgbox',
    'notion://www.notion.so/page',
    'ftp://example.com',
    '/relative/path',
    '',
    null,
  ]) {
    assert.equal(lib.linkFromHref(href), null, String(href))
    assert.equal(lib.parseAllowedUrl(href), null, String(href))
  }
})

test('AnyType deep links are recognised in anchors and plain text', () => {
  const [anchor] = lib.getLinks(
    `<p>Apri: <a href="${ANYTYPE_HTML}">${ANYTYPE_HTML}</a></p>`,
  )
  assert.equal(anchor.type, 'anytype')
  assert.equal(anchor.href, ANYTYPE)
  assert.equal(anchor.label, 'AnyType')

  const [text] = lib.getLinks(`Apri ${ANYTYPE} nel client.`)
  assert.equal(text.type, 'anytype')
  assert.equal(text.href, ANYTYPE)
})

test('anchor text is kept when readable, otherwise a short name is shown', () => {
  const links = lib.getLinks(
    '<p><a href="https://my-invoices.digital/admin/tickets/1">Ticket #1 &amp; note</a> ' +
      '<a href="https://review.alemrx.it/#short">https://review.alemrx.it/#short</a> ' +
      '<a href="https://app.notion.com/p/E05-MONTAGGIO-42c6">https://app.notion.com/p/E05</a> ' +
      '<a href="mailto:ale@example.com"><b>Scrivimi</b></a></p>',
  )
  assert.deepEqual(plain(links.map(link => [link.type, link.label])), [
    ['url', 'Ticket #1 & note'],
    ['url', 'review.alemrx.it'],
    ['url', 'Notion'],
    ['email', 'Scrivimi'],
  ])
})

test('all links are returned in order, without duplicates', () => {
  const description =
    '<p>Prima <a href="https://a.example/x">A</a>, poi https://b.example/y.</p>' +
    '<p>Di nuovo <a href="https://a.example/x">ancora A</a> e ' +
    `<a href="${ANYTYPE_HTML}">Apri in AnyType</a></p>` +
    '<p>Mail: ale@example.com</p>'
  assert.deepEqual(
    plain(lib.getLinks(description).map(link => [link.href, link.label])),
    [
      ['https://a.example/x', 'A'],
      ['https://b.example/y', 'b.example'],
      [ANYTYPE, 'Apri in AnyType'],
      ['mailto:ale@example.com', 'ale@example.com'],
    ],
  )
})

test('dangerous anchors are skipped but the remaining links survive', () => {
  const links = lib.getLinks(
    '<a href="javascript:alert(1)">clic</a> <a href=\'https://ok.example\'>ok</a>',
  )
  assert.deepEqual(plain(links.map(link => link.href)), ['https://ok.example/'])
})

test('addresses inside tag attributes are not taken for links', () => {
  const links = lib.getLinks(
    '<p><img src="https://files.example/signed.png?x=1"> testo</p>',
  )
  assert.deepEqual(plain(links), [])
})

test('existing descriptions keep working (plain text with technical ids)', () => {
  const myInvoices =
    'Lavoro in corso da portare a termine. --- My-Invoices --- La spunta completa ' +
    'tutte le attività aperte (8) del progetto #198. ' +
    'https://my-invoices.digital/admin/projects/view/198 ' +
    'my-invoices:project:198 · ref:5efb33b3229cca328bcc5a92'
  assert.deepEqual(plain(lib.getLinks(myInvoices).map(link => link.href)), [
    'https://my-invoices.digital/admin/projects/view/198',
  ])

  const form =
    'https://n8n.example.it/form/e9fa0c76-065d-4215-bb1c-cbae9a2403a6'
  assert.equal(lib.getFirstLink(form).href, form)

  const review =
    '<p>TODO del video</p><p>Scadenza esplicita: 11/01 (scritta nel TODO).</p>' +
    '<p>Apri: <a href="https://review.alemrx.it/">https://review.alemrx.it/</a></p>' +
    '<p><small>ID Review Server: review-server:todo:6546cf280484435fb8e9ae018fd3273c</small></p>'
  assert.deepEqual(plain(lib.getLinks(review)), [
    {
      href: 'https://review.alemrx.it/',
      label: 'review.alemrx.it',
      type: 'url',
    },
  ])
})

test('getFirstLink and splitTextAtFirstLink keep their contract', () => {
  assert.equal(lib.getFirstLink(null, '', 'nessun link'), null)
  assert.equal(
    lib.getFirstLink('niente', 'vedi https://example.com/a.').href,
    'https://example.com/a',
  )
  assert.deepEqual(
    plain(lib.splitTextAtFirstLink('Paga https://pay.example/x ora')),
    {
      after: ' ora',
      before: 'Paga ',
      link: {
        href: 'https://pay.example/x',
        label: 'pay.example',
        type: 'url',
      },
    },
  )
  assert.deepEqual(plain(lib.splitTextAtFirstLink('Solo testo')), {
    after: '',
    before: 'Solo testo',
    link: null,
  })
  const phone = lib.splitTextAtFirstLink('Chiama +39 06 1234 5678 domani')
  assert.equal(phone.link.href, 'tel:+390612345678')
  assert.equal(lib.getFirstLink('Ordine 2026 da 1500 euro il 12/03'), null)
})

test('chore links put the title link first and limit what is shown', () => {
  const chore = {
    name: 'Apri https://title.example/x',
    description:
      '<a href="https://title.example/x">dup</a> https://one.example ' +
      `<a href="${ANYTYPE_HTML}">Apri in AnyType</a>`,
  }
  const { links, title } = lib.getChoreLinks(chore)
  assert.equal(title.link.href, 'https://title.example/x')
  assert.deepEqual(plain(links.map(link => link.href)), [
    'https://title.example/x',
    'https://one.example/',
    ANYTYPE,
  ])
  assert.deepEqual(plain(lib.limitLinks(links, 2)), {
    hidden: 1,
    visible: plain(links.slice(0, 2)),
  })
  assert.equal(lib.limitLinks([], 2).hidden, 0)
})

test('web links open in a new tab, or in the in-app browser on native', () => {
  const web = load()
  web.lib.openExternalLink({ href: 'https://example.com/a' })
  assert.deepEqual(web.calls.opened, [
    ['https://example.com/a', '_blank', 'noopener,noreferrer'],
  ])

  const native = load({ native: true })
  native.lib.openExternalLink('https://example.com/a')
  assert.deepEqual(plain(native.calls.browser), [
    { url: 'https://example.com/a' },
  ])
})

test('mail and phone links go to the OS, forbidden links do nothing', () => {
  const env = load({ native: true })
  env.lib.openExternalLink({ href: 'tel:+390612345678', type: 'phone' })
  env.lib.openExternalLink('mailto:ale@example.com')
  env.lib.openExternalLink({ href: 'javascript:alert(1)', type: 'url' })
  env.lib.openExternalLink({ href: 'intent://x#Intent;end', type: 'url' })
  assert.deepEqual(env.calls.location, [
    'tel:+390612345678',
    'mailto:ale@example.com',
  ])
  assert.deepEqual(env.calls.opened, [])
  assert.deepEqual(env.calls.browser, [])
})

test('AnyType links go to the app and offer a fallback when it does not open', () => {
  const env = load({ native: true })
  const link = { href: ANYTYPE, label: 'Apri in AnyType', type: 'anytype' }
  const missed = []
  env.lib.openExternalLink(link, { onAppNotOpened: item => missed.push(item) })
  assert.deepEqual(env.calls.location, [ANYTYPE])
  assert.deepEqual(env.calls.browser, [])
  env.calls.timers.shift()()
  assert.deepEqual(missed, [link])

  // The app took the focus: no fallback.
  const opened = load()
  const none = []
  opened.lib.openExternalLink(link, { onAppNotOpened: item => none.push(item) })
  opened.listeners.get('window:blur')()
  opened.calls.timers.shift()()
  assert.deepEqual(none, [])

  // The page went to the background (Android switches app).
  const background = load({ native: true })
  background.lib.openExternalLink(link, {
    onAppNotOpened: item => none.push(item),
  })
  background.document.visibilityState = 'hidden'
  background.listeners.get('document:visibilitychange')()
  background.calls.timers.shift()()
  assert.deepEqual(none, [])
})
