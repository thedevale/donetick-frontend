// fork alexdev: starts a task on Claude or ChatGPT. Pure rules: the prompt, the
// address for each place, and when the text has to be pasted by hand.
import { ACTION_TYPES, buildChatGptUrl, sortActions } from './ChoreActions'
import { decodeEntities } from './ExternalLinks'
import { workTypeOf } from './WorkTypes'

export const AI_TARGETS = { chatgpt: 'chatgpt', claude: 'claude' }

// Documented: claude://claude.ai/new and claude://code/new (desktop app, at
// most 14,336 characters of q and a link under about 26 KB on Windows and
// Linux), https://claude.ai/code?prompt=...&repositories=owner/name.
// Not documented: https://claude.ai/new?q=... (and &project=...), so the
// prompt is always copied too when that address is used.
export const MAX_CLAUDE_APP_PROMPT = 14000
export const MAX_CLAUDE_APP_URL = 25000
export const MAX_WEB_URL = 8000

const REPOSITORY = /^[\w.-]+\/[\w.-]+$/
const CLAUDE_PROJECT = /^[\w-]+$/

/** Readable text of a description: no tags, images or signed file addresses. */
export const toPlainText = value => {
  if (typeof value !== 'string') return ''
  const text = value
    .replace(/<(script|style)\b[\s\S]*?<\/\1>/gi, '')
    .replace(
      /<a\b[^>]*\bhref=(["'])(.*?)\1[^>]*>([\s\S]*?)<\/a>/gi,
      (_, quote, href, label) => {
        const name = label.replace(/<[^>]+>/g, '').trim()
        return !name || name === href ? href : `${name} (${href})`
      },
    )
    .replace(/<li\b[^>]*>/gi, '\n- ')
    .replace(/<br\s*\/?>|<\/(p|div|h[1-6]|ul|ol|tr|blockquote|pre)>/gi, '\n')
    .replace(/<\/?[a-z][^>]*>/gi, '')
  return decodeEntities(text)
    .replaceAll('\u00a0', ' ')
    .replace(/[ \t]+\n/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim()
}

/** The first hand-written prompt of the task, or null. */
export const handwrittenAction = chore =>
  sortActions(chore?.actions).find(
    action => action.type === ACTION_TYPES.chatgpt,
  ) || null

/**
 * Saved actions still worth a button: the new buttons cover the first prompt.
 * With `t`, the other prompts ask for the outcome too; what is saved stays.
 */
export const actionsWithoutPrompt = (chore, t) => {
  const used = handwrittenAction(chore)
  return (Array.isArray(chore?.actions) ? chore.actions : [])
    .filter(action => action !== used)
    .map(action =>
      t && action?.type === ACTION_TYPES.chatgpt && action.prompt?.trim()
        ? {
            ...action,
            prompt: withOutcomeRequest(
              action.prompt.trim(),
              outcomeRequests(chore, t),
              prompt => ({ href: buildChatGptUrl(prompt) }),
            ),
          }
        : action,
    )
}

/** Asks to write the outcome on the task (Outcome.js): in full, and shorter. */
export const outcomeRequests = (chore, t) =>
  chore?.id
    ? ['outcome', 'outcomeShort'].map(key =>
        t(`aiLaunch.prompt.${key}`, { id: chore.id }),
      )
    : []

/**
 * The prompt with that request at the end: the first version that still opens
 * the same place with the text written in, or the prompt alone when none does.
 * A prompt too long for any address is pasted by hand and takes the full one.
 */
export const withOutcomeRequest = (prompt, requests, destinationOf) => {
  const scheme = href => href?.split(':', 1)[0]
  const alone = destinationOf?.(prompt)
  const request = requests.find(text => {
    if (!alone) return true
    const destination = destinationOf(`${prompt}\n\n${text}`)
    return ['href', 'webHref'].every(
      key => !alone[key] || scheme(alone[key]) === scheme(destination[key]),
    )
  })
  return request ? `${prompt}\n\n${request}` : prompt
}

/** Hand-written prompt as it is, or one made from the task. */
export const buildTaskPrompt = (
  chore,
  { dueText = '', plannedText = '', projectName = '', t, url = '' },
) => {
  const own = handwrittenAction(chore)
  if (own) return own.prompt.trim()

  const field = (key, value) =>
    value ? `${t(`aiLaunch.prompt.${key}`)}: ${value}` : null
  const description = toPlainText(chore.description)
  return [
    t('aiLaunch.prompt.intro'),
    [
      field('title', toPlainText(chore.name)),
      field('project', projectName),
      field('due', dueText),
      field('planned', plannedText),
      field('id', chore.id),
      field('link', url),
    ]
      .filter(Boolean)
      .join('\n'),
    description && `${t('aiLaunch.prompt.description')}:\n${description}`,
    t('aiLaunch.prompt.closing'),
  ]
    .filter(Boolean)
    .join('\n\n')
}

const projectSettings = (chore, settings) =>
  (settings?.projects || []).find(
    project => String(project.projectId) === String(chore?.projectId),
  )

/** The kind of work first, then what the project is set to. */
const inClaudeCode = (chore, settings) => {
  const type = workTypeOf(chore, settings)
  if (type === 'code') return true
  if (type === 'chat') return false
  return Boolean(projectSettings(chore, settings)?.code)
}

export const opensClaudeCode = inClaudeCode

const repositoriesOf = project => [
  ...new Set(
    [...(project?.repositories || []), project?.repository].filter(name =>
      REPOSITORY.test(name || ''),
    ),
  ),
]

const opensFolder = (project, settings, desktop) =>
  Boolean(desktop && !settings?.preferBrowser && project?.folder)

/** The repositories to choose from before opening Claude Code, if any. */
export const repositoryChoices = (chore, settings, { desktop = true } = {}) => {
  const project = projectSettings(chore, settings)
  if (!inClaudeCode(chore, settings) || opensFolder(project, settings, desktop))
    return []
  const names = repositoriesOf(project)
  return names.length > 1 ? names : []
}

const limit = (url, max) => (url.length <= max ? url : null)

/**
 * Where a button leads: `href` with the text already written, or null when it
 * is too long; `blankHref`, the same place without text; `webHref` when the
 * first choice is the desktop app; `copy` when the text may not arrive.
 */
export const aiDestination = (
  target,
  prompt,
  chore,
  settings,
  { desktop = true, repository: picked } = {},
) => {
  const q = encodeURIComponent(prompt)
  if (target === AI_TARGETS.chatgpt) {
    return {
      blankHref: 'https://chatgpt.com/',
      href: buildChatGptUrl(prompt),
      kind: 'chatgpt',
    }
  }

  const project = projectSettings(chore, settings)
  const useApp = desktop && !settings?.preferBrowser
  const appLink = url =>
    prompt.length <= MAX_CLAUDE_APP_PROMPT
      ? limit(url, MAX_CLAUDE_APP_URL)
      : null

  if (inClaudeCode(chore, settings)) {
    const known = repositoriesOf(project)
    // Never a guess: with several and none picked, Claude opens without one.
    const name = known.includes(picked)
      ? picked
      : known.length === 1 && picked === undefined
        ? known[0]
        : ''
    const repository = name && `repositories=${name}`
    const blankHref = `https://claude.ai/code${repository && `?${repository}`}`
    const webHref = limit(
      `https://claude.ai/code?prompt=${q}${repository && `&${repository}`}`,
      MAX_WEB_URL,
    )
    // The app is worth it only when it can open the folder of the project.
    if (opensFolder(project, settings, desktop)) {
      const folder = `folder=${encodeURIComponent(project.folder)}`
      const app = appLink(`claude://code/new?q=${q}&${folder}`)
      if (app) return { blankHref, href: app, kind: 'code', webHref }
    }
    return { blankHref, href: webHref, kind: 'code' }
  }

  const inProject =
    settings?.claudeProjectLinks &&
    CLAUDE_PROJECT.test(project?.claudeProjectId || '')
      ? `project=${project.claudeProjectId}`
      : ''
  const blankHref = `https://claude.ai/new${inProject && `?${inProject}`}`
  const webHref = limit(
    `https://claude.ai/new?${inProject && `${inProject}&`}q=${q}`,
    MAX_WEB_URL,
  )
  if (useApp && !inProject) {
    const app = appLink(`claude://claude.ai/new?q=${q}`)
    if (app) return { blankHref, href: app, kind: 'chat', webHref }
  }
  return { blankHref, copy: true, href: webHref, kind: 'chat' }
}
