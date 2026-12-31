// fork alexdev: putting a task aside, taking it back, and undoing either.
import { useQueryClient } from '@tanstack/react-query'
import { useEffect } from 'react'
import { useTranslation } from 'react-i18next'

import { useLocalization } from '../contexts/LocalizationContext'
import { useCancelWaiting, useSetWaiting } from '../queries/TimeQueries'
import { useNotification } from '../service/NotificationProvider'
import {
  dayDate,
  dayText,
  isWaiting,
  plannedReturn,
  waitingKey,
} from '../utils/Waiting'

const FAR = 180 * 24 * 60 * 60 * 1000

/** Writes a day (YYYY-MM-DD) in a few words: "tomorrow", "Fri, Jan 8". */
export const useDayLabel = () => {
  const { t } = useTranslation('chores')
  const { language } = useLocalization()

  return day => {
    const now = new Date()
    if (day === dayText(now, 1)) return t('waiting.tomorrow')
    const date = dayDate(day)
    return new Intl.DateTimeFormat(language, {
      day: 'numeric',
      month: 'short',
      weekday: 'short',
      // Around New Year the year says nothing; far away it does.
      ...(date - now > FAR && { year: 'numeric' }),
    }).format(date)
  }
}

export const useWaiting = chore => {
  const { t } = useTranslation('chores')
  const { showNotification } = useNotification() || {}
  const dayLabel = useDayLabel()
  const setWaiting = useSetWaiting()
  const cancelWaiting = useCancelWaiting()

  // Every change can be taken back: `undo` puts the previous state again.
  const run = async (change, { message, title, undo }) => {
    try {
      await change()
      showNotification?.({
        type: 'success',
        title,
        message,
        ...(undo && {
          undoAction: () => run(undo, { title: t('waiting.undone') }),
        }),
      })
      return true
    } catch (error) {
      showNotification?.({
        type: 'error',
        title: t('waiting.failed'),
        message: error?.message,
      })
      return false
    }
  }

  const write = body => setWaiting.mutateAsync({ body, id: chore.id })
  const remove = () => cancelWaiting.mutateAsync(chore.id)
  const before = chore?.waiting
  const restore =
    before && isWaiting(chore)
      ? () =>
          write({
            for: before.for || '',
            since: before.since,
            until: before.until,
          })
      : null

  return {
    isPending: setWaiting.isPending || cancelWaiting.isPending,
    putAside: ({ awaited, until }) => {
      const day = plannedReturn(chore, until)
      return run(() => write({ for: awaited, until }), {
        message: chore.name,
        title: day
          ? t('waiting.setTitle', { date: dayLabel(day) })
          : t('waiting.setOpenTitle'),
        undo: before ? restore : remove,
      })
    },
    resumeNow: () =>
      run(() => write({ now: true }), {
        message: chore.name,
        title: t('waiting.resumedTitle'),
        undo: restore,
      }),
    cancel: () =>
      run(remove, {
        message: chore.name,
        title: t('waiting.cancelledTitle'),
        undo: restore,
      }),
    dismiss: () =>
      run(remove, { message: chore.name, title: t('waiting.dismissedTitle') }),
  }
}

/**
 * Lists worked out while the page stays open would keep a task aside after its
 * day has come: when that changes, hand them the same tasks again.
 */
export const useWaitingRefresh = () => {
  const queryClient = useQueryClient()

  useEffect(() => {
    let last = null
    const check = () => {
      const lists = queryClient.getQueriesData({ queryKey: ['chores'] })
      const key = waitingKey(lists.flatMap(([, data]) => data?.res || []))
      if (last !== null && last !== key) {
        // The mark is what makes them different: equal data would be dropped.
        const mark = chore =>
          chore.waiting ? { ...chore, _waitingKey: key } : chore
        for (const query of ['chores', 'chore']) {
          queryClient.setQueriesData({ queryKey: [query] }, data => {
            if (!data?.res) return data
            const { res } = data
            return {
              ...data,
              res: Array.isArray(res) ? res.map(mark) : mark(res),
            }
          })
        }
      }
      last = key
    }
    check()
    const interval = window.setInterval(check, 30_000)
    document.addEventListener('visibilitychange', check)
    return () => {
      window.clearInterval(interval)
      document.removeEventListener('visibilitychange', check)
    }
  }, [queryClient])
}
