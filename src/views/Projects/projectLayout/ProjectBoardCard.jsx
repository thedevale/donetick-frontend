import {
  CalendarTodayOutlined,
  Checklist,
  PersonOutline,
  Repeat,
} from '@mui/icons-material'
import { Box, IconButton, Typography } from '@mui/joy'
import { memo } from 'react'
import { useTranslation } from 'react-i18next'

import AiLaunchButtons from '../../../components/common/AiLaunchButtons'
import ChoreActionButton from '../../../components/common/ChoreActionButton'
import { LinkTypeIcon } from '../../../components/common/ExternalLinkChip'
import { useLocalization } from '../../../contexts/LocalizationContext'
import { useExternalLinkOpener } from '../../../hooks/useExternalLinkOpener'
import { usePendingCommands } from '../../../hooks/usePendingCommands'
import { actionsWithoutPrompt } from '../../../utils/AiLaunch'
import { getCompactItems } from '../../../utils/ChoreActions'
import {
  getDueDateChipColor,
  getDueDateChipText,
  getRecurrentChipText,
} from '../../../utils/ChoreCardHelpers'
import { getChoreLinks } from '../../../utils/ExternalLinks'
import { quickActionStatus } from '../../../utils/TimerPreference'
import { ChoreActionMenuTrigger } from '../../components/ChoreActionMenu'
import ChoreStatusChip from '../../components/ChoreStatusChip'
import PendingBadge from '../../components/PendingBadge'
import WorkTypeChip from '../../components/WorkTypeChip'
import ProjectTaskAction from './ProjectTaskAction'

const metadataSx = {
  display: 'inline-flex',
  alignItems: 'center',
  gap: 0.5,
  minWidth: 0,
  color: 'text.tertiary',
  fontSize: 11,
}

// A board is scanned vertically: title first, then time and person. Controls
// live in the card rather than taking a permanent rail beside its content.
const ProjectBoardCard = memo(function ProjectBoardCard({
  chore,
  isMultiSelectMode,
  isSelected,
  onOpenActionMenu,
  onSelectionToggle,
  performers = [],
}) {
  const { t } = useTranslation('chores')
  const { timeFormat } = useLocalization()
  const { data: pendingCommands } = usePendingCommands(chore.id)
  const assignee = performers.find(item => item.userId === chore.assignedTo)
  const assigneeName =
    assignee?.displayName ||
    (chore.assignedTo === null ? t('assignee.anyone') : null)
  // fork alexdev: all task links, two as buttons and the rest as +N.
  const { copyLink, openLink } = useExternalLinkOpener()
  const {
    links: allLinks,
    title: { after, before, link: link },
  } = getChoreLinks(chore)
  // fork alexdev: structured actions first, then the text links.
  const { hidden: hiddenLinks, visible: compactItems } = getCompactItems(
    actionsWithoutPrompt(chore),
    allLinks,
    2,
  )
  const links = compactItems.filter(item => item.link).map(item => item.link)
  const actions = compactItems.filter(item => item.action)
  const subtasks = chore.subTasks || []
  const recurrent =
    chore.frequencyType && !['once', 'no_repeat'].includes(chore.frequencyType)
  const dueColor = getDueDateChipColor(chore.nextDueDate, chore)

  return (
    <Box sx={{ p: 0.75, minWidth: 0 }}>
      <Box sx={{ display: 'flex', alignItems: 'flex-start', gap: 0.25 }}>
        {isMultiSelectMode && (
          <Box
            onClick={event => event.stopPropagation()}
            sx={{ flexShrink: 0 }}
          >
            <ProjectTaskAction
              chore={chore}
              isMultiSelectMode
              isSelected={isSelected}
              onSelectionToggle={onSelectionToggle}
            />
          </Box>
        )}
        <Typography
          component='span'
          title={chore.name}
          level='title-sm'
          sx={{
            flex: 1,
            minWidth: 0,
            border: 0,
            bgcolor: 'transparent',
            textAlign: 'start',
            color: 'text.primary',
            fontFamily: 'inherit',
            fontWeight: 500,
            fontSize: 14,
            minHeight: 44,
            lineHeight: 1.5,
            py: 1.25,
            px: 1,
            overflowWrap: 'anywhere',
            cursor: 'inherit',
            borderRadius: 'sm',
            '&:focus-visible': {
              outline: '2px solid',
              outlineColor: 'primary.500',
            },
          }}
        >
          {before}
          {link?.label || ''}
          {after}
        </Typography>
        {!isMultiSelectMode && (
          <Box className='project-task-secondary-action' sx={{ flexShrink: 0 }}>
            <ChoreActionMenuTrigger
              variant='plain'
              color='neutral'
              onClick={event => {
                event.stopPropagation()
                onOpenActionMenu?.(event.currentTarget, chore)
              }}
              sx={{
                left: 0,
                width: 44,
                height: 44,
                minWidth: 44,
                color: 'text.tertiary',
                borderRadius: 'sm',
                '& svg': { fontSize: 18 },
              }}
            />
          </Box>
        )}
      </Box>

      <Box
        sx={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 0.5,
          px: 1,
          minHeight: 44,
        }}
      >
        <Box
          sx={{
            display: 'flex',
            flexWrap: 'wrap',
            alignItems: 'center',
            gap: 1,
            minWidth: 0,
            py: 0.5,
          }}
        >
          <ChoreStatusChip chore={chore} />
          {[1, 2].includes(quickActionStatus(chore)) && (
            <Typography level='body-xs' sx={{ color: 'warning.plainColor' }}>
              {t(
                chore.status === 1
                  ? 'choreView.timer.active'
                  : 'choreView.timer.paused',
              )}
            </Typography>
          )}
          {chore.nextDueDate && (
            <Typography
              component='time'
              dateTime={chore.nextDueDate}
              sx={{
                ...metadataSx,
                color:
                  dueColor === 'danger' ? 'danger.plainColor' : 'text.tertiary',
              }}
            >
              <CalendarTodayOutlined sx={{ fontSize: 13, flexShrink: 0 }} />
              {getDueDateChipText(chore.nextDueDate, chore, timeFormat)}
            </Typography>
          )}
          {assigneeName && (
            <Typography
              title={assigneeName}
              sx={{ ...metadataSx, maxWidth: 120 }}
            >
              <PersonOutline sx={{ fontSize: 14, flexShrink: 0 }} />
              <Box
                component='span'
                sx={{
                  overflow: 'hidden',
                  textOverflow: 'ellipsis',
                  whiteSpace: 'nowrap',
                }}
              >
                {assigneeName}
              </Box>
            </Typography>
          )}
          {recurrent && (
            <Repeat
              titleAccess={getRecurrentChipText(chore)}
              sx={{ fontSize: 14, color: 'text.tertiary' }}
            />
          )}
          {subtasks.length > 0 && (
            <Typography title={t('choreView.subtasks')} sx={metadataSx}>
              <Checklist sx={{ fontSize: 14 }} />
              {subtasks.filter(item => item.completedAt).length}/
              {subtasks.length}
            </Typography>
          )}
          {(chore._pending || pendingCommands?.length > 0) && (
            <PendingBadge commands={pendingCommands} size='xs' />
          )}
        </Box>
        <Box sx={{ display: 'flex', alignItems: 'center', flexShrink: 0 }}>
          {!isMultiSelectMode && <WorkTypeChip chore={chore} compact />}
          {!isMultiSelectMode && <AiLaunchButtons chore={chore} />}
          {!isMultiSelectMode &&
            actions.map(item => (
              <ChoreActionButton
                key={item.key}
                action={item.action}
                variant='icon'
                iconSize={15}
                sx={{ minWidth: 44, minHeight: 44 }}
              />
            ))}
          {!isMultiSelectMode &&
            links.map(item => (
              <IconButton
                key={item.href}
                className='project-task-secondary-action'
                aria-label={item.label}
                title={item.label}
                variant='plain'
                size='sm'
                onClick={event => {
                  event.stopPropagation()
                  openLink(item)
                }}
                onContextMenu={event => {
                  event.preventDefault()
                  event.stopPropagation()
                  copyLink(item)
                }}
                sx={{ color: 'text.tertiary', minWidth: 44, minHeight: 44 }}
              >
                <LinkTypeIcon type={item.type} sx={{ fontSize: 15 }} />
              </IconButton>
            ))}
          {!isMultiSelectMode && hiddenLinks > 0 && (
            <Typography
              title={t('externalLinks.moreTitle', { count: hiddenLinks })}
              sx={metadataSx}
            >
              {t('externalLinks.more', { count: hiddenLinks })}
            </Typography>
          )}
        </Box>
      </Box>
    </Box>
  )
})

export default ProjectBoardCard
