// fork alexdev: one structured task action (chore.actions) as a button, a
// chip or an icon. Opening never touches the source system; ChatGPT actions
// always offer "Copy prompt", and right-click / long-press copies too.
import { AutoAwesome, ContentCopy } from '@mui/icons-material'
import { Box, Button, Chip, IconButton } from '@mui/joy'
import { useTranslation } from 'react-i18next'

import { useExternalLinkOpener } from '../../hooks/useExternalLinkOpener'
import { ACTION_TYPES, actionLink } from '../../utils/ChoreActions'
import { LinkTypeIcon } from './ExternalLinkChip'

export const ActionIcon = ({ action, ...props }) =>
  action?.type === ACTION_TYPES.chatgpt ? (
    <AutoAwesome {...props} />
  ) : (
    <LinkTypeIcon type={actionLink(action)?.type} {...props} />
  )

export const useChoreActionHandlers = action => {
  const { t } = useTranslation('chores')
  const { copyLink, copyValue, openLink } = useExternalLinkOpener()
  const link = actionLink(action)
  const isChatGpt = action?.type === ACTION_TYPES.chatgpt

  const copyPrompt = () =>
    copyValue(action.prompt.trim(), t('choreActions.promptCopied'))

  const open = event => {
    event?.stopPropagation?.()
    if (link) return openLink(link)
    // Prompt too long for a ChatGPT address: copying is the way in.
    if (isChatGpt) return copyPrompt()
    return undefined
  }

  const copy = event => {
    event?.preventDefault?.()
    event?.stopPropagation?.()
    return isChatGpt ? copyPrompt() : copyLink(link)
  }

  const title = isChatGpt
    ? link
      ? t('choreActions.openChatGptTitle')
      : t('choreActions.promptTooLong')
    : link?.href

  return { copy, copyPrompt, isChatGpt, link, open, title }
}

const ChoreActionButton = ({
  action,
  iconSize = 14,
  size = 'sm',
  sx,
  variant = 'chip',
}) => {
  const { t } = useTranslation('chores')
  const { copy, copyPrompt, isChatGpt, open, title } =
    useChoreActionHandlers(action)

  if (!action) return null
  const icon = <ActionIcon action={action} sx={{ fontSize: iconSize }} />

  if (variant === 'icon') {
    return (
      <IconButton
        className='project-task-secondary-action'
        size={size}
        variant='plain'
        aria-label={action.label}
        title={`${action.label}${title ? ` · ${title}` : ''}`}
        onClick={open}
        onContextMenu={copy}
        sx={{ color: 'text.tertiary', ...sx }}
      >
        {icon}
      </IconButton>
    )
  }

  if (variant === 'button') {
    return (
      <Box sx={{ display: 'inline-flex', gap: 0.25, maxWidth: '100%', ...sx }}>
        <Button
          size={size}
          variant={action.primary ? 'solid' : 'soft'}
          color='primary'
          startDecorator={icon}
          title={title}
          onClick={open}
          onContextMenu={copy}
          sx={{ minWidth: 0, whiteSpace: 'nowrap' }}
        >
          {action.label}
        </Button>
        {isChatGpt && (
          <IconButton
            size={size}
            variant='soft'
            color='primary'
            aria-label={t('choreActions.copyPrompt')}
            title={t('choreActions.copyPrompt')}
            onClick={event => {
              event.stopPropagation()
              copyPrompt()
            }}
          >
            <ContentCopy sx={{ fontSize: iconSize }} />
          </IconButton>
        )}
      </Box>
    )
  }

  return (
    <Chip
      variant={action.primary ? 'solid' : 'soft'}
      color='primary'
      size={size}
      startDecorator={icon}
      onClick={open}
      onContextMenu={copy}
      title={`${action.label}${title ? ` · ${title}` : ''}`}
      sx={{
        cursor: 'pointer',
        maxWidth: 180,
        '& .MuiChip-label': { overflow: 'hidden', textOverflow: 'ellipsis' },
        ...sx,
      }}
    >
      {action.label}
    </Chip>
  )
}

export default ChoreActionButton
