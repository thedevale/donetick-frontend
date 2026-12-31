// fork alexdev: "In progress", which brings the task to today, and the "Claude" and "ChatGPT" buttons every task has. Icons on the
// cards, full buttons in the details; right-click or long press copies the
// prompt. The kind of work decides which one stands out and where Claude opens.
import {
  AutoAwesome,
  ContentCopy,
  PlayCircleOutline,
} from '@mui/icons-material'
import {
  Box,
  Button,
  Dropdown,
  IconButton,
  ListItem,
  Menu,
  MenuButton,
  MenuItem,
  SvgIcon,
} from '@mui/joy'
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

const AiLaunchButtons = ({
  chore,
  iconSize = 15,
  // Writes "In progress" out on the cards too; without it, an icon.
  startLabel = false,
  sx,
  variant = 'icon',
}) => {
  const { t } = useTranslation('chores')
  const {
    canStart,
    copyPrompt,
    isStarting,
    launch,
    markInProgress,
    opensCode,
    repositoryChoices,
    workType,
  } = useAiLaunch(chore)

  if (!chore?.id || chore.isActive === false) return null

  const isButton = variant === 'button'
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

  const look = key => {
    // By hand: still there, but out of the way.
    if (workType === 'manual') return { color: 'neutral', variant: 'plain' }
    const main = key === 'claude' && Boolean(workType)
    if (isButton) {
      return {
        color: 'primary',
        variant: main ? 'solid' : workType ? 'plain' : 'soft',
      }
    }
    return main
      ? { color: 'primary', variant: 'soft' }
      : { color: 'neutral', variant: 'plain' }
  }

  const renderButton = ({ Icon, key, target }) => {
    const place = t(
      key === 'claude' && opensCode ? 'aiLaunch.claudeCode' : `aiLaunch.${key}`,
    )
    const label = t('aiLaunch.startOn', { place })
    const icon = <Icon sx={{ fontSize: iconSize }} />
    const choices = key === 'claude' ? repositoryChoices : []
    const style = look(key)
    const props = {
      size: 'sm',
      ...style,
      'aria-label': `${label}: ${chore.name}`,
      title: label,
      ...(isButton
        ? { startDecorator: icon }
        : {
            sx: {
              '--IconButton-size': '28px',
              ...(style.variant === 'plain' && { color: 'text.secondary' }),
              ...(workType === 'manual' && { opacity: 0.55 }),
              // Room for a finger on touch screens, the icon stays small.
              '@media (pointer: coarse)': { '--IconButton-size': '36px' },
            },
          }),
    }
    const content = isButton ? place : icon

    if (choices.length < 2) {
      const Root = isButton ? Button : IconButton
      return (
        <Root key={key} {...props} {...handlers(target)}>
          {content}
        </Root>
      )
    }
    // More than one repository: which one is part of the tap that opens Claude.
    return (
      <Dropdown key={key}>
        <MenuButton
          slots={{ root: isButton ? Button : IconButton }}
          // The root button does not read these from the menu button.
          slotProps={{ root: { ...style, size: 'sm' } }}
          {...props}
          onContextMenu={handlers(target).onContextMenu}
        >
          {content}
        </MenuButton>
        <Menu placement='bottom-start' size='sm' sx={{ zIndex: 1300 }}>
          <ListItem sticky sx={{ fontWeight: 600 }}>
            {t('aiLaunch.chooseRepository')}
          </ListItem>
          {[...choices, ''].map(repository => (
            <MenuItem
              key={repository || 'none'}
              onClick={() => launch(target, { repository })}
              sx={{ minHeight: 40 }}
            >
              {repository || t('aiLaunch.noRepository')}
            </MenuItem>
          ))}
        </Menu>
      </Dropdown>
    )
  }

  const startIcon = (
    <PlayCircleOutline sx={{ color: 'warning.400', fontSize: iconSize }} />
  )
  const startProps = {
    'aria-label': `${t('aiLaunch.start')}: ${chore.name}`,
    color: 'neutral',
    loading: isStarting,
    onClick: event => {
      stop(event)
      markInProgress()
    },
    size: 'sm',
    title: t('aiLaunch.startHint'),
  }

  return (
    <Box
      component='span'
      onClick={event => event.stopPropagation()}
      sx={{
        ...(isButton
          ? {
              display: 'flex',
              flexWrap: 'wrap',
              gap: 0.75,
              justifyContent: 'center',
            }
          : { display: 'inline-flex', flexShrink: 0, position: 'relative' }),
        ...sx,
      }}
    >
      {canStart &&
        (isButton || startLabel ? (
          <Button
            {...startProps}
            startDecorator={startIcon}
            variant='outlined'
            sx={
              isButton
                ? undefined
                : {
                    '--Button-gap': '4px',
                    '@media (pointer: coarse)': { minHeight: 32 },
                    alignSelf: 'center',
                    fontSize: 11,
                    fontWeight: 500,
                    minHeight: 22,
                    mr: 0.25,
                    px: 0.75,
                    py: 0,
                    whiteSpace: 'nowrap',
                  }
            }
          >
            {t('aiLaunch.start')}
          </Button>
        ) : (
          <IconButton
            {...startProps}
            variant='plain'
            sx={{
              '--IconButton-size': '28px',
              '@media (pointer: coarse)': { '--IconButton-size': '36px' },
            }}
          >
            {startIcon}
          </IconButton>
        ))}
      {BUTTONS.map(renderButton)}
      {isButton && (
        <IconButton
          size='sm'
          variant='plain'
          color='neutral'
          aria-label={t('choreActions.copyPrompt')}
          title={t('choreActions.copyPrompt')}
          onClick={event => {
            stop(event)
            copyPrompt()
          }}
        >
          <ContentCopy sx={{ fontSize: iconSize }} />
        </IconButton>
      )}
    </Box>
  )
}

export default AiLaunchButtons
