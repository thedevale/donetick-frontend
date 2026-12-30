import { Browser } from '@capacitor/browser'
import { Capacitor } from '@capacitor/core'

// fork alexdev: links found in a task are opened only when their protocol is
// in this explicit list. Everything else (javascript:, data:, file:, intent:,
// unknown app schemes) is ignored, wherever the link comes from.
export const ALLOWED_PROTOCOLS = Object.freeze([
  'http:',
  'https:',
  'mailto:',
  'tel:',
  'anytype:',
])

export const LINK_TYPES = {
  anytype: 'anytype',
  email: 'email',
  phone: 'phone',
  url: 'url',
}

// Schemes handed to another installed application instead of a browser tab.
const APP_PROTOCOLS = { 'anytype:': LINK_TYPES.anytype }

// Readable names for links whose anchor text is only the address.
const APP_LABELS = { [LINK_TYPES.anytype]: 'AnyType' }
const HOST_LABELS = [
  [/(^|\.)notion\.(so|com|site)$/i, 'Notion'],
  [/(^|\.)chatgpt\.com$/i, 'ChatGPT'],
]

const ANCHOR_PATTERN =
  /<a\b[^>]*?\bhref\s*=\s*(["'])([\s\S]*?)\1[^>]*>([\s\S]*?)<\/a\s*>/gi

const TEXT_URL_PATTERN = /(?:https?:\/\/|www\.|anytype:\/\/)[^\s<>"']+/gi

const TEXT_EMAIL_PATTERN =
  /(?:mailto:)?[A-Za-z0-9._%+-]+@[A-Za-z0-9](?:[A-Za-z0-9-]*[A-Za-z0-9])?(?:\.[A-Za-z0-9](?:[A-Za-z0-9-]*[A-Za-z0-9])?)+/gi

// Deliberately conservative so plain numbers (dates, counts, prices, ids) are
// not mistaken for phone numbers. A match needs an explicit country code, an
// area code in parentheses, separator-grouped digits, or a bare 10 digit run.
const TEXT_PHONE_PATTERN = new RegExp(
  '(?:^|[^\\w+])(' +
    [
      'tel:\\+?[\\d\\s().-]{6,20}\\d',
      '\\+\\d[\\d\\s().-]{5,18}\\d',
      '\\(\\d{2,4}\\)[\\s.-]*\\d{2,4}[\\s.-]*\\d{2,6}',
      '\\d{3}[\\s.-]\\d{3}[\\s.-]\\d{4}',
      '\\d{10}',
    ].join('|') +
    ')(?![\\w-])',
  'g',
)

const TRAILING_PUNCTUATION_PATTERN = /[\])},.!?;:]+$/
const PHONE_TRAILING_PATTERN = /[\s.()-]+$/

const NAMED_ENTITIES = {
  amp: '&',
  apos: "'",
  gt: '>',
  lt: '<',
  nbsp: ' ',
  quot: '"',
}

export const decodeEntities = value =>
  String(value ?? '').replace(
    /&(#x[0-9a-f]+|#\d+|[a-z]+);/gi,
    (entity, code) => {
      if (code[0] === '#') {
        const point =
          code[1].toLowerCase() === 'x'
            ? parseInt(code.slice(2), 16)
            : parseInt(code.slice(1), 10)
        return Number.isFinite(point) && point > 0 && point <= 0x10ffff
          ? String.fromCodePoint(point)
          : entity
      }
      return NAMED_ENTITIES[code.toLowerCase()] ?? entity
    },
  )

// Trailing punctuation belongs to the sentence, not to the link.
const trimTrailing = (value, type) =>
  value.replace(
    type === LINK_TYPES.phone
      ? PHONE_TRAILING_PATTERN
      : TRAILING_PUNCTUATION_PATTERN,
    '',
  )

/**
 * Returns the normalized href of a web or app link when its protocol is
 * allowed, otherwise null. Accepts `www.` addresses and HTML-escaped `&amp;`.
 */
export const parseAllowedUrl = value => {
  if (typeof value !== 'string' || !value.trim()) return null

  const decoded = decodeEntities(value.trim())
  const trimmed = trimTrailing(decoded, LINK_TYPES.url)
  const candidate = /^www\./i.test(trimmed) ? `https://${trimmed}` : trimmed

  try {
    const parsed = new URL(candidate)
    return ALLOWED_PROTOCOLS.includes(parsed.protocol.toLowerCase())
      ? parsed.href
      : null
  } catch {
    return null
  }
}

const normalizeEmail = value => {
  if (!value) return null

  const address = trimTrailing(
    decodeEntities(value)
      .replace(/^mailto:/i, '')
      .split('?')[0]
      .trim(),
    LINK_TYPES.email,
  )

  return /^[^\s@]+@[^\s@.]+(?:\.[^\s@.]+)+$/.test(address) ? address : null
}

const normalizePhone = value => {
  if (!value) return null

  const raw = trimTrailing(
    decodeEntities(value).replace(/^tel:/i, '').trim(),
    LINK_TYPES.phone,
  )
  const digits = raw.replace(/\D/g, '')

  if (digits.length < 7 || digits.length > 15) return null

  return { dial: `${raw.startsWith('+') ? '+' : ''}${digits}`, raw }
}

export const getUrlHostname = url => {
  try {
    return new URL(url).hostname.replace(/^www\./i, '')
  } catch {
    return url
  }
}

const fallbackUrlLabel = (href, type) => {
  if (APP_LABELS[type]) return APP_LABELS[type]
  const hostname = getUrlHostname(href)
  return (
    HOST_LABELS.find(([pattern]) => pattern.test(hostname))?.[1] || hostname
  )
}

const looksLikeAddress = text =>
  /^(?:[a-z][a-z0-9+.-]*:|www\.)/i.test(text) ||
  /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(text)

// Anchor text is kept when it says something; a bare address is replaced by
// a short readable name (domain, app name, e-mail address or number).
const readableLabel = (text, fallback) => {
  const label = decodeEntities(String(text ?? '').replace(/<[^>]*>/g, ' '))
    .replace(/\s+/g, ' ')
    .trim()
  if (!label || looksLikeAddress(label)) return fallback
  return label.length > 80 ? `${label.slice(0, 79)}…` : label
}

/**
 * Builds a link object `{ href, label, type }` from an address, or null when
 * the address is not valid or its protocol is not allowed.
 */
export const buildLink = (type, value, text) => {
  if (type === LINK_TYPES.email) {
    const address = normalizeEmail(value)
    return address
      ? {
          href: `mailto:${address}`,
          label: readableLabel(text, address),
          type,
        }
      : null
  }

  if (type === LINK_TYPES.phone) {
    const phone = normalizePhone(value)
    return phone
      ? {
          href: `tel:${phone.dial}`,
          label: readableLabel(text, phone.raw),
          type,
        }
      : null
  }

  const href = parseAllowedUrl(value)
  if (!href) return null
  const protocol = href.slice(0, href.indexOf(':') + 1).toLowerCase()
  if (protocol === 'mailto:') return buildLink(LINK_TYPES.email, href, text)
  if (protocol === 'tel:') return buildLink(LINK_TYPES.phone, href, text)

  const linkType = APP_PROTOCOLS[protocol] || LINK_TYPES.url
  return {
    href,
    label: readableLabel(text, fallbackUrlLabel(href, linkType)),
    type: linkType,
  }
}

/** Link for an `href` attribute (any allowed protocol), or null. */
export const linkFromHref = (href, text) => {
  if (typeof href !== 'string') return null
  const value = decodeEntities(href.trim())
  if (/^mailto:/i.test(value)) return buildLink(LINK_TYPES.email, value, text)
  if (/^tel:/i.test(value)) return buildLink(LINK_TYPES.phone, value, text)
  return buildLink(LINK_TYPES.url, value, text)
}

const matchAll = (text, type, pattern) => {
  const matches = []
  for (const match of text.matchAll(pattern)) {
    // Phone matches capture the number in group 1 to keep the leading boundary out.
    const matched = match[1] ?? match[0]
    const start = match.index + match[0].indexOf(matched)
    const consumed = trimTrailing(matched, type)
    const link = buildLink(type, consumed)
    if (link) matches.push({ end: start + consumed.length, link, start })
  }
  return matches
}

const overlaps = (match, others) =>
  others.some(other => match.start < other.end && other.start < match.end)

// Every link in plain text, in reading order. Emails and phone numbers that
// are only part of a web address (paths, queries) are not separate links.
const findTextLinks = text => {
  const urls = matchAll(text, LINK_TYPES.url, TEXT_URL_PATTERN)
  const emails = matchAll(text, LINK_TYPES.email, TEXT_EMAIL_PATTERN).filter(
    match => !overlaps(match, urls),
  )
  const phones = matchAll(text, LINK_TYPES.phone, TEXT_PHONE_PATTERN).filter(
    match => !overlaps(match, [...urls, ...emails]),
  )
  return [...urls, ...emails, ...phones].sort((a, b) => a.start - b.start)
}

const blank = value => ' '.repeat(value.length)

// Every link of one value: anchors with their readable text, then addresses
// written in the text outside anchors and tags, all in document order.
const findLinks = value => {
  if (typeof value !== 'string' || !value) return []

  const found = []
  const text = value.replace(
    ANCHOR_PATTERN,
    (anchor, _quote, href, inner, offset) => {
      const link = linkFromHref(href, inner)
      if (link) found.push({ link, start: offset })
      return blank(anchor)
    },
  )
  const plain = text.replace(/<[^>]*>/g, blank)

  for (const match of findTextLinks(plain)) {
    found.push({ link: match.link, start: match.start })
  }

  return found.sort((a, b) => a.start - b.start).map(item => item.link)
}

/** Adds links to a list, keeping the first occurrence of each href. */
export const uniqueLinks = links => {
  const seen = new Set()
  return links.filter(link => {
    if (!link?.href || seen.has(link.href)) return false
    seen.add(link.href)
    return true
  })
}

/**
 * All allowed links in the given values (plain text or HTML), in order and
 * without duplicates. Anchor text is used as label when it is readable.
 */
export const getLinks = (...values) => uniqueLinks(values.flatMap(findLinks))

export const getFirstLink = (...values) => {
  for (const value of values) {
    const [link] = findLinks(value)
    if (link) return link
  }

  return null
}

export const splitTextAtFirstLink = value => {
  const text = typeof value === 'string' ? value : ''
  const [match] = findTextLinks(text)

  if (!match) return { after: '', before: text, link: null }

  return {
    after: text.slice(match.end),
    before: text.slice(0, match.start),
    link: match.link,
  }
}

/**
 * Links of a chore for display: the one written in the title (shown inline)
 * and the full deduplicated list, title link first.
 */
export const getChoreLinks = (chore, name = chore?.name) => {
  const title = splitTextAtFirstLink(name)
  return {
    links: uniqueLinks([title.link, ...findLinks(chore?.description)]),
    title,
  }
}

/** First `max` links and how many are left out. */
export const limitLinks = (links, max) => ({
  hidden: Math.max(0, links.length - max),
  visible: links.slice(0, Math.max(0, max)),
})

const APP_OPEN_TIMEOUT_MS = 1500

// A custom scheme gives no result: when the page keeps focus and visibility
// for a moment, the application most likely is not installed.
const openAppLink = (href, onAppNotOpened) => {
  let left = false
  const markLeft = () => {
    left = true
  }
  const onVisibility = () => {
    if (document.visibilityState === 'hidden') left = true
  }
  window.addEventListener('blur', markLeft)
  window.addEventListener('pagehide', markLeft)
  document.addEventListener('visibilitychange', onVisibility)

  window.setTimeout(() => {
    window.removeEventListener('blur', markLeft)
    window.removeEventListener('pagehide', markLeft)
    document.removeEventListener('visibilitychange', onVisibility)
    if (!left) onAppNotOpened?.()
  }, APP_OPEN_TIMEOUT_MS)

  // Desktop browsers show their own "open the app" prompt; on Android the
  // Capacitor web view hands unknown schemes to the system as an intent.
  window.location.href = href
}

/** fork alexdev: an address built by the app itself, opened as it is. */
export const openWebPage = href =>
  Capacitor.isNativePlatform()
    ? Browser.open({ url: href })
    : window.open(href, '_blank', 'noopener,noreferrer')

/**
 * fork alexdev: a claude:// address built by the app itself. The scheme stays
 * out of ALLOWED_PROTOCOLS, so links written inside a task cannot use it.
 */
export const openClaudeApp = (href, onAppNotOpened) => {
  if (!/^claude:\/\//.test(href)) return
  openAppLink(href, onAppNotOpened)
}

/**
 * Opens a link in the right place: tel:/mailto: and app links in the OS,
 * web pages in a new tab (or the in-app browser on native). Links whose
 * protocol is not allowed are ignored. `onAppNotOpened(link)` runs when an
 * app link seems not to have opened, so the caller can offer to copy it.
 */
export const openExternalLink = (link, { onAppNotOpened } = {}) => {
  const target =
    typeof link === 'string' ? linkFromHref(link) : linkFromHref(link?.href)
  if (!target) return undefined

  // tel:/mailto: must be handed to the OS, the in-app browser cannot open them.
  if (target.type === LINK_TYPES.email || target.type === LINK_TYPES.phone) {
    window.location.href = target.href
    return undefined
  }

  if (target.type !== LINK_TYPES.url) {
    openAppLink(target.href, () =>
      onAppNotOpened?.(typeof link === 'string' ? target : link),
    )
    return undefined
  }

  if (Capacitor.isNativePlatform()) {
    return Browser.open({ url: target.href })
  }

  return window.open(target.href, '_blank', 'noopener,noreferrer')
}
