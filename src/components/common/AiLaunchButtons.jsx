// fork alexdev: the "Claude" and "ChatGPT" buttons every task has. Icons on the
// cards, full buttons in the details; right-click or long press copies the prompt.
import { AutoAwesome, ContentCopy } from '@mui/icons-material'
import { Box, Button, IconButton, SvgIcon } from '@mui/joy'
import { useTranslation } from 'react-i18next'

import { useAiLaunch } from '../../hooks/useAiLaunch'
import { AI_TARGETS } from '../../utils/AiLaunch'

const ClaudeIcon = props => (
  <SvgIcon {...props} viewBox='0 0 24 24'>
    <path
      d='M12 3v18M3 12h18M5.6 5.6l12.8 12.8M18.4 5.6 5.6 18.4'
      fill='none'
      stroke='currentColor'
      strokeLinecap='round'
      strokeWidth='2.4'
    />
  </SvgIcon>
)

const BUTTONS = [
  { Icon: ClaudeIcon, key: 'claude', target: AI_TARGETS.claude },
  { Icon: AutoAwesome, key: 'chatgpt', target: AI_TARGETS.chatgpt },
]

const AiLaunchButtons = ({ chore, iconSize = 15, sx, variant = 'icon' }) => {
  const { t } = useTranslation('chores')
  const { copyPrompt, launch } = useAiLaunch(chore)

  if (!chore?.id || chore.isActive === false) return null

  const stop = event => {
    event.preventDefault()
    event.stopPropagation()
  }
  const handlers = target => ({
    onClick: event => {
      stop(event)
      launch(target)
    },
    onContextMenu: event => {
      stop(event)
      copyPrompt()
    },
  })

  if (variant === 'button') {
    return (
      <Box
        sx={{
          display: 'flex',
          flexWrap: 'wrap',
          gap: 0.75,
          justifyContent: 'center',
          ...sx,
        }}
      >
        {BUTTONS.map(({ Icon, key, target }) => (
          <Button
            key={key}
            size='sm'
            variant='soft'
            color='primary'
            startDecorator={<Icon sx={{ fontSize: iconSize }} />}
            title={t('aiLaunch.startOn', { place: t(`aiLaunch.${key}`) })}
            {...handlers(target)}
          >
            {t(`aiLaunch.${key}`)}
          </Button>
        ))}
        <IconButton
          size='sm'
          variant='soft'
          color='primary'
          aria-label={t('choreActions.copyPrompt')}
          title={t('choreActions.copyPrompt')}
          onClick={event => {
            stop(event)
            copyPrompt()
          }}
        >
          <ContentCopy sx={{ fontSize: iconSize }} />
        </IconButton>
      </Box>
    )
  }

  return (
    <Box
      component='span'
      sx={{
        display: 'inline-flex',
        flexShrink: 0,
        position: 'relative',
        ...sx,
      }}
    >
      {BUTTONS.map(({ Icon, key, target }) => {
        const label = t('aiLaunch.startOn', { place: t(`aiLaunch.${key}`) })
        return (
          <IconButton
            key={key}
            size='sm'
            variant='plain'
            aria-label={`${label}: ${chore.name}`}
            title={label}
            sx={{
              '--IconButton-size': '28px',
              color: 'text.secondary',
              // Room for a finger on touch screens, the icon stays small.
              '@media (pointer: coarse)': { '--IconButton-size': '36px' },
            }}
            {...handlers(target)}
          >
            <Icon sx={{ fontSize: iconSize }} />
          </IconButton>
        )
      })}
    </Box>
  )
}

export default AiLaunchButtons
