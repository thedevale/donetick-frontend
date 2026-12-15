import {
  ContentCopy,
  Email,
  OpenInNew,
  Phone,
  Widgets,
} from '@mui/icons-material'
import { Chip, IconButton } from '@mui/joy'
import { useTranslation } from 'react-i18next'

import { useExternalLinkOpener } from '../../hooks/useExternalLinkOpener'
import { LINK_TYPES } from '../../utils/ExternalLinks'

const ICONS = {
  // fork alexdev: AnyType objects open in the AnyType app.
  [LINK_TYPES.anytype]: Widgets,
  [LINK_TYPES.email]: Email,
  [LINK_TYPES.phone]: Phone,
  [LINK_TYPES.url]: OpenInNew,
}

/** Icon matching a link type, for callers that render their own control. */
export const LinkTypeIcon = ({ type, ...props }) => {
  const Icon = ICONS[type] || OpenInNew
  return <Icon {...props} />
}

/**
 * Renders a detected link (web page, app object, email address or phone
 * number) as a tappable chip. Opening is delegated to the OS so tel:/mailto:
 * and app links hand off to the right application on native.
 * fork alexdev: right-click / long-press copies the link; `showCopy` adds a
 * visible copy button (task details).
 */
const ExternalLinkChip = ({
  iconSize = 14,
  link,
  showCopy = false,
  size = 'sm',
  sx,
  variant = 'soft',
  ...chipProps
}) => {
  const { t } = useTranslation('chores')
  const { copyLink, openLink } = useExternalLinkOpener()

  if (!link?.href) return null

  const Icon = ICONS[link.type] || OpenInNew

  return (
    <Chip
      variant={variant}
      color='primary'
      size={size}
      startDecorator={<Icon sx={{ fontSize: iconSize }} />}
      endDecorator={
        showCopy ? (
          <IconButton
            size='sm'
            variant='plain'
            color='primary'
            aria-label={t('externalLinks.copy')}
            title={t('externalLinks.copy')}
            onClick={event => {
              event.stopPropagation()
              copyLink(link)
            }}
            sx={{ '--IconButton-size': '22px', mr: -0.5 }}
          >
            <ContentCopy sx={{ fontSize: iconSize }} />
          </IconButton>
        ) : undefined
      }
      onClick={event => {
        event.stopPropagation()
        openLink(link)
      }}
      onContextMenu={event => {
        event.preventDefault()
        event.stopPropagation()
        copyLink(link)
      }}
      title={
        link.label === link.href ? link.href : `${link.label} · ${link.href}`
      }
      sx={{
        cursor: 'pointer',
        maxWidth: 180,
        '& .MuiChip-label': {
          overflow: 'hidden',
          textOverflow: 'ellipsis',
        },
        ...sx,
      }}
      {...chipProps}
    >
      {link.label}
    </Chip>
  )
}

/** "+N" marker for links that do not fit a compact view. */
export const MoreLinksChip = ({ count, sx, ...chipProps }) => {
  const { t } = useTranslation('chores')
  if (!count) return null
  return (
    <Chip
      size='sm'
      variant='outlined'
      color='neutral'
      title={t('externalLinks.moreTitle', { count })}
      sx={{ flexShrink: 0, ...sx }}
      {...chipProps}
    >
      {t('externalLinks.more', { count })}
    </Chip>
  )
}

export default ExternalLinkChip
