// fork alexdev: what the Claude and ChatGPT buttons do. They open the place with
// the prompt written and mark the task "in progress"; nothing is completed.
import { Capacitor } from '@capacitor/core'
import { useTranslation } from 'react-i18next'

import { useLocalization } from '../contexts/LocalizationContext'
import { useAiLaunchSettings } from '../queries/AiLaunchQueries'
import { useCancelStart, useStartChore } from '../queries/TimeQueries'
import { useNotification } from '../service/NotificationProvider'
import {
  AI_TARGETS,
  aiDestination,
  buildTaskPrompt,
  opensClaudeCode,
  outcomeRequests,
  repositoryChoices,
  withOutcomeRequest,
} from '../utils/AiLaunch'
import { plannedDay } from '../utils/ChoreAgenda'
import { isAllDayDue } from '../utils/ChoreCardHelpers'
import { copyText } from '../utils/Clipboard'
import { openClaudeApp, openWebPage } from '../utils/ExternalLinks'
import { isWaiting } from '../utils/Waiting'
import { workTypeOf } from '../utils/WorkTypes'
import { useProjects } from '../views/Projects/ProjectQueries'
import { useChorePermissions } from './useChorePermissions'

// Written out: 03/04 means different days to different readers.
const writeDate = (value, language, withTime = false) =>
  new Intl.DateTimeFormat(language, {
    dateStyle: 'long',
    ...(withTime && { timeStyle: 'short' }),
  }).format(new Date(value))

const isDesktop = () =>
  !Capacitor.isNativePlatform() &&
  !/android|iphone|ipad|ipod/i.test(navigator.userAgent) &&
  !(/macintosh/i.test(navigator.userAgent) && navigator.maxTouchPoints > 1)

/** Takes a task out of "in progress", with a message either way. */
export const useCancelInProgress = () => {
  const { t } = useTranslation('chores')
  const { showError, showSuccess } = useNotification() || {}
  const cancelStart = useCancelStart()

  const cancel = async choreId => {
    try {
      await cancelStart.mutateAsync(choreId)
      showSuccess?.({
        title: t('aiLaunch.cancelledTitle'),
        message: t('aiLaunch.cancelledMessage'),
      })
    } catch (error) {
      showError?.({
        title: t('aiLaunch.cancelFailed'),
        message: error?.message,
      })
    }
  }

  return { cancel, isCancelling: cancelStart.isPending }
}

export const useAiLaunch = chore => {
  const { t } = useTranslation('chores')
  const { language } = useLocalization()
  const { showNotification } = useNotification() || {}
  const { data: settings } = useAiLaunchSettings()
  const { data: projects } = useProjects()
  const permissions = useChorePermissions(chore)
  const startChore = useStartChore()
  const { cancel } = useCancelInProgress()

  const prompt = () => {
    const due = chore.nextDueDate
    const planned = plannedDay(chore)
    return buildTaskPrompt(chore, {
      dueText: due ? writeDate(due, language, !isAllDayDue(due, chore)) : '',
      plannedText: planned ? writeDate(planned, language) : '',
      projectName: (projects || []).find(
        project => String(project.id) === String(chore.projectId),
      )?.name,
      t,
      url: `${window.location.origin}/chores/${chore.id}`,
    })
  }

  const copyPrompt = async () => {
    const copied = await copyText(
      withOutcomeRequest(prompt(), outcomeRequests(chore, t)),
    )
    showNotification?.({
      type: copied ? 'success' : 'error',
      message: copied
        ? t('choreActions.promptCopied')
        : t('externalLinks.copyFailed'),
    })
  }

  // Asking Claude about a task put aside does not take it back; one that came
  // back starts again, even if it was in progress before.
  const isOpen =
    permissions.complete && chore?.isActive !== false && !isWaiting(chore)
  const canStart = isOpen && (chore?.status === 0 || Boolean(chore?.waiting))

  const markInProgress = async () => {
    if (!canStart || startChore.isPending) return
    try {
      await startChore.mutateAsync(chore.id)
      showNotification?.({
        type: 'success',
        title: t('aiLaunch.startedTitle'),
        message: chore.name,
        undoAction: () => cancel(chore.id),
      })
    } catch (error) {
      showNotification?.({
        type: 'error',
        title: t('aiLaunch.startFailed'),
        message: error?.message,
      })
    }
  }

  const launch = (target, { repository } = {}) => {
    const destinationOf = text =>
      aiDestination(target, text, chore, settings, {
        desktop: isDesktop(),
        repository,
      })
    const text = withOutcomeRequest(
      prompt(),
      outcomeRequests(chore, t),
      destinationOf,
    )
    const destination = destinationOf(text)
    const place = t(
      target === AI_TARGETS.chatgpt ? 'aiLaunch.chatgpt' : 'aiLaunch.claude',
    )

    // Stays until closed: the text is not in the address, it must be pasted.
    const askToPaste = async (title, message) => {
      const copied = await copyText(text)
      showNotification?.({
        type: copied ? 'custom' : 'error',
        title,
        message: copied ? message : t('externalLinks.copyFailed'),
        actionLabel: t('aiLaunch.open', { place }),
        action: () => openWebPage(destination.blankHref),
      })
    }

    // Copying needs the page in front, so it starts before anything opens.
    if (!destination.href) {
      askToPaste(
        t('aiLaunch.tooLongTitle'),
        t('aiLaunch.tooLongMessage', { place }),
      )
    } else if (destination.href.startsWith('claude:')) {
      openClaudeApp(destination.href, () =>
        destination.webHref
          ? showNotification?.({
              type: 'custom',
              title: t('externalLinks.appNotOpenedTitle', { app: place }),
              message: t('aiLaunch.appNotOpenedMessage'),
              actionLabel: t('aiLaunch.openInBrowser'),
              action: () => {
                copyText(text)
                openWebPage(destination.webHref)
              },
            })
          : askToPaste(
              t('externalLinks.appNotOpenedTitle', { app: place }),
              t('aiLaunch.tooLongMessage', { place }),
            ),
      )
    } else {
      if (destination.copy) {
        copyText(text).then(
          copied =>
            copied &&
            showNotification?.({
              type: 'info',
              message: t('aiLaunch.copiedToo', { place }),
            }),
        )
      }
      openWebPage(destination.href)
    }
    return markInProgress()
  }

  return {
    canStart,
    canWait: isOpen && chore?.status !== 3,
    copyPrompt,
    isStarting: startChore.isPending,
    launch,
    markInProgress,
    opensCode: opensClaudeCode(chore, settings),
    repositoryChoices: repositoryChoices(chore, settings, {
      desktop: isDesktop(),
    }),
    workType: workTypeOf(chore, settings),
  }
}
