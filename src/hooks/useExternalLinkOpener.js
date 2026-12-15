// fork alexdev: opens task links with feedback. App links (AnyType) that do
// not seem to open leave a toast with "Copy link"; copying confirms itself.
import { useCallback } from 'react'
import { useTranslation } from 'react-i18next'

import { useNotification } from '../service/NotificationProvider'
import { copyText } from '../utils/Clipboard'
import { linkFromHref, openExternalLink } from '../utils/ExternalLinks'

export const useExternalLinkOpener = () => {
  const { t } = useTranslation('chores')
  const { showNotification } = useNotification() || {}

  const copyLink = useCallback(
    async link => {
      const href = typeof link === 'string' ? link : link?.href
      if (!href) return false
      const copied = await copyText(href)
      showNotification?.({
        type: copied ? 'success' : 'error',
        message: copied
          ? t('externalLinks.copied')
          : t('externalLinks.copyFailed'),
      })
      return copied
    },
    [showNotification, t],
  )

  const openLink = useCallback(
    link =>
      openExternalLink(link, {
        onAppNotOpened: target =>
          showNotification?.({
            type: 'info',
            title: t('externalLinks.appNotOpenedTitle', {
              app: target?.label || 'app',
            }),
            message: t('externalLinks.appNotOpenedMessage'),
            actionLabel: t('externalLinks.copy'),
            action: () => copyLink(target),
          }),
      }),
    [copyLink, showNotification, t],
  )

  // fork alexdev: copy any text (ChatGPT prompts) with the same feedback.
  const copyValue = useCallback(
    async (value, successMessage) => {
      const copied = await copyText(value)
      showNotification?.({
        type: copied ? 'success' : 'error',
        message: copied ? successMessage : t('externalLinks.copyFailed'),
      })
      return copied
    },
    [showNotification, t],
  )

  return { copyLink, copyValue, openLink }
}

/**
 * Click handler for rendered description/notes HTML: links go through the
 * same allowlist and opener as the chips. Links whose protocol is not
 * allowed do nothing; relative links (inside the app) keep their default.
 */
export const useRichTextLinkClick = () => {
  const { openLink } = useExternalLinkOpener()

  return useCallback(
    event => {
      const anchor = event.target?.closest?.('a[href]')
      if (!anchor) return
      const href = anchor.getAttribute('href') || ''
      if (/^[/#?]/.test(href.trim())) return
      event.preventDefault()
      event.stopPropagation()
      const link = linkFromHref(href, anchor.textContent)
      if (link) openLink(link)
    },
    [openLink],
  )
}
