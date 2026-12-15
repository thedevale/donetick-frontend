// fork alexdev: structured task actions (chore.actions). They only open
// things — a link, an AnyType object, ChatGPT with a prepared prompt — and
// never touch the source system or run on completion.
import { linkFromHref, uniqueLinks } from './ExternalLinks'

export const ACTION_TYPES = { chatgpt: 'chatgpt', link: 'link' }

export const MAX_ACTIONS = 10
export const MAX_ACTION_LABEL = 60
export const MAX_ACTION_PROMPT = 4000

// The q parameter is not a public, guaranteed API: every ChatGPT action also
// offers "Copy prompt", and prompts too long for a URL are only copied.
export const CHATGPT_URL = 'https://chatgpt.com/'
export const MAX_CHATGPT_URL_LENGTH = 8000

export const buildChatGptUrl = prompt => {
  const text = typeof prompt === 'string' ? prompt.trim() : ''
  if (!text) return null
  const url = `${CHATGPT_URL}?q=${encodeURIComponent(text)}`
  return url.length <= MAX_CHATGPT_URL_LENGTH ? url : null
}

/** Valid actions, primary first, then by order (ties keep the list order). */
export const sortActions = actions =>
  (Array.isArray(actions) ? actions : [])
    .map((action, index) => ({ action, index }))
    .filter(({ action }) => isDisplayableAction(action))
    .sort(
      (a, b) =>
        Number(Boolean(b.action.primary)) - Number(Boolean(a.action.primary)) ||
        (a.action.order ?? 0) - (b.action.order ?? 0) ||
        a.index - b.index,
    )
    .map(({ action }) => action)

const isDisplayableAction = action => {
  if (!action || typeof action.label !== 'string' || !action.label.trim()) {
    return false
  }
  if (action.type === ACTION_TYPES.link)
    return Boolean(linkFromHref(action.url))
  if (action.type === ACTION_TYPES.chatgpt) {
    return typeof action.prompt === 'string' && action.prompt.trim() !== ''
  }
  return false
}

/** The link an action opens (allowlist applied), or null. */
export const actionLink = action => {
  if (action?.type === ACTION_TYPES.link) {
    const link = linkFromHref(action.url)
    return link ? { ...link, label: action.label } : null
  }
  if (action?.type === ACTION_TYPES.chatgpt) {
    const href = buildChatGptUrl(action.prompt)
    return href ? { href, label: action.label, type: 'url' } : null
  }
  return null
}

/**
 * What a compact view shows: the actions first, then the links found in the
 * text that no action already opens, at most `max` in all.
 */
export const getCompactItems = (actions, links = [], max = 2) => {
  const sorted = sortActions(actions)
  const actionHrefs = new Set(
    sorted.map(action => actionLink(action)?.href).filter(Boolean),
  )
  const items = [
    ...sorted.map(action => ({ action, key: `action:${action.label}` })),
    ...uniqueLinks(links)
      .filter(link => !actionHrefs.has(link.href))
      .map(link => ({ key: link.href, link })),
  ]
  return {
    hidden: Math.max(0, items.length - max),
    visible: items.slice(0, Math.max(0, max)),
  }
}

/** Actions in their saved order, for the editor (nothing filtered out). */
export const orderActions = actions =>
  (Array.isArray(actions) ? actions : [])
    .map((action, index) => ({ action, index }))
    .sort(
      (a, b) =>
        (a.action.order ?? 0) - (b.action.order ?? 0) || a.index - b.index,
    )
    .map(({ action }) => ({
      label: action.label || '',
      primary: Boolean(action.primary),
      prompt: action.prompt || '',
      type: action.type || ACTION_TYPES.link,
      url: action.url || '',
    }))

/** Client-side check mirroring the server rules, for the task editor. */
export const validateActions = actions => {
  const errors = []
  const list = Array.isArray(actions) ? actions : []
  if (list.length > MAX_ACTIONS) errors.push({ index: -1, key: 'tooMany' })
  if (list.filter(action => action.primary).length > 1) {
    errors.push({ index: -1, key: 'twoPrimary' })
  }
  list.forEach((action, index) => {
    const label = (action.label || '').trim()
    if (!label) errors.push({ index, key: 'labelRequired' })
    else if ([...label].length > MAX_ACTION_LABEL) {
      errors.push({ index, key: 'labelTooLong' })
    }
    if (action.type === ACTION_TYPES.link) {
      if (!linkFromHref((action.url || '').trim())) {
        errors.push({ index, key: 'urlInvalid' })
      }
    } else if (action.type === ACTION_TYPES.chatgpt) {
      const prompt = (action.prompt || '').trim()
      if (!prompt) errors.push({ index, key: 'promptRequired' })
      else if ([...prompt].length > MAX_ACTION_PROMPT) {
        errors.push({ index, key: 'promptTooLong' })
      }
    } else {
      errors.push({ index, key: 'typeInvalid' })
    }
  })
  return errors
}

/** Actions as the API expects them: trimmed, order = position in the list. */
export const toActionPayload = actions =>
  (Array.isArray(actions) ? actions : []).map((action, index) => {
    const payload = {
      label: (action.label || '').trim(),
      order: index,
      type: action.type,
    }
    if (action.primary) payload.primary = true
    if (action.type === ACTION_TYPES.link)
      payload.url = (action.url || '').trim()
    if (action.type === ACTION_TYPES.chatgpt) {
      payload.prompt = (action.prompt || '').trim()
    }
    return payload
  })
