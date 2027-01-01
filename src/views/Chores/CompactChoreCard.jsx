import {
  AllInclusive,
  Check,
  DragIndicator,
  HourglassEmpty,
  Pause,
  PlayArrow,
  Repeat,
  ThumbUp,
  TimesOneMobiledata,
  Webhook,
} from '@mui/icons-material'
import { Box, Checkbox, Chip, IconButton, Typography } from '@mui/joy'
import { useTranslation } from 'react-i18next'

import AiLaunchButtons from '../../components/common/AiLaunchButtons'
import ChoreActionButton from '../../components/common/ChoreActionButton'
import ExternalLinkChip, {
  MoreLinksChip,
} from '../../components/common/ExternalLinkChip'
import { useLocalization } from '../../contexts/LocalizationContext'
import { useThemeSkin } from '../../contexts/ThemeSkinContext'
import { useChorePermissions } from '../../hooks/useChorePermissions'
import { usePendingCommands } from '../../hooks/usePendingCommands'
import { actionsWithoutPrompt } from '../../utils/AiLaunch'
import { getCompactItems } from '../../utils/ChoreActions'
import {
  getDueDateChipColor,
  getDueDateChipText,
  getRecurrentChipText,
} from '../../utils/ChoreCardHelpers.jsx'
import { notInCompletionWindow } from '../../utils/Chores.jsx'
import {
  getPriorityColor,
  getTextColorFromBackgroundColor,
} from '../../utils/Colors.jsx'
import { getChoreLinks } from '../../utils/ExternalLinks.js'
import { visibleLabels as getVisibleLabels } from '../../utils/Labels'
import { quickActionStatus } from '../../utils/TimerPreference'
import ChoreActionMenu, {
  ChoreActionMenuTrigger,
} from '../components/ChoreActionMenu'
import ChoreStatusChip from '../components/ChoreStatusChip'
import PendingBadge from '../components/PendingBadge'
import TaskPlace from '../components/TaskPlace'
import WorkTypeChip from '../components/WorkTypeChip'

// Hoisted so emotion isn't re-serializing an identical object for every row
const ACTION_MENU_SX = {
  width: 32,
  height: 32,
  color: 'text.tertiary',
  flexShrink: 0,
  '&:hover': {
    color: 'text.secondary',
    bgcolor: 'background.level1',
  },
}

const CompactChoreCard = ({
  chore,
  // fork alexdev: other words for the due chip; null hides it.
  dueText,
  isDragging = false,
  isMultiSelectMode = false,
  isSelected = false,
  // fork alexdev: a line under the title.
  note,
  onAction,
  onChipClick,
  // When given, the row renders only a trigger and the list owns one shared
  // action menu; without it the card falls back to carrying its own.
  onOpenActionMenu,
  onSelectionToggle,
  onlyClickable = false,
  // Multi-select props
  sections,
  showActions = true,
  // Undefined leaves the old `&:last-child` CSS rule in charge (the card is a
  // direct sibling of its neighbours). Pass explicitly once a wrapper — like a
  // swipeable list item — puts each card in its own single-child container,
  // where `:last-child` always matches and would hide every divider.
  showDivider,
  sx,
  viewOnly,
}) => {
  const { t } = useTranslation('chores')
  const permissions = useChorePermissions(chore)
  const { skin } = useThemeSkin()
  const completionColor = skin === 'default' ? 'success' : 'primary'

  const { timeFormat } = useLocalization()
  const { data: pendingCmds } = usePendingCommands(chore.id)

  const canApproveReject = () => permissions.approve

  // Utility functions

  const getFrequencyIcon = chore => {
    if (['once', 'no_repeat'].includes(chore.frequencyType)) {
      return <TimesOneMobiledata sx={{ fontSize: 14 }} />
    } else if (chore.frequencyType === 'trigger') {
      return <Webhook sx={{ fontSize: 14 }} />
    } else if (chore.frequencyType === 'always') {
      return <AllInclusive sx={{ fontSize: 14 }} />
    } else {
      return <Repeat sx={{ fontSize: 14 }} />
    }
  }

  const formatMetadata = () => {
    const parts = []

    // Frequency
    if (!['once', 'no_repeat'].includes(chore.frequencyType)) {
      parts.push(getRecurrentChipText(chore))
    }

    // Points
    if (chore.points > 0) {
      parts.push(`${chore.points}pts`)
    }

    return parts.join(' • ')
  }
  // fork alexdev: every link of the task, at most two shown here (the title
  // one inline), the rest summarized as +N and listed in the details.
  const { links: choreLinks, title: titleParts } = getChoreLinks(
    chore,
    chore.name,
  )
  const {
    after: titleAfterLink,
    before: titleBeforeLink,
    link: titleLink,
  } = titleParts
  // fork alexdev: the Claude and ChatGPT buttons use the saved prompt.
  const launchActions = actionsWithoutPrompt(chore, t)
  const quickStatus = quickActionStatus(chore)
  // fork alexdev: structured actions come first; with none, the links of
  // the description fill the row (the title link is already inline).
  const { hidden: hiddenLinkCount, visible: compactItems } = getCompactItems(
    launchActions,
    choreLinks.filter(item => item.href !== titleLink?.href),
    launchActions.length ? 2 : titleLink ? 1 : 2,
  )
  const showLeadingSlot = showActions || isMultiSelectMode || isDragging
  const showTrailingSlot = showActions && !isMultiSelectMode
  const publicLabels = getVisibleLabels(chore.labelsV2)
  const visibleLabels = publicLabels.slice(0, 2)
  const extraLabelCount = Math.max(
    0,
    publicLabels.length - visibleLabels.length,
  )

  return (
    <Box
      style={viewOnly ? { pointerEvents: 'none' } : {}}
      sx={{
        ...sx,
        display: 'flex',
        alignItems: 'center',
        minHeight: 56,
        minWidth: '100%',
        cursor: 'pointer',
        position: 'relative',
        pl: showLeadingSlot ? '8px' : '14px',
        // pr: '14px',
        py: '4px',
        bgcolor: 'background.body',
        borderBottom: showDivider === false ? 'none' : '1px solid',
        borderColor: 'divider',
        ...(showDivider === undefined && {
          '&:last-child': { borderBottom: 'none' },
        }),
        '&:hover': {
          bgcolor: 'background.level1',
          boxShadow: 'sm',
        },
        '&::before': {
          content: '""',
          position: 'absolute',
          left: 0,
          top: 0,
          bottom: 0,
          width: '3px',
          backgroundColor: getPriorityColor(chore.priority),
          borderRadius: '16px',
        },
      }}
    >
      {/* Priority bar clickable area */}
      {chore.priority > 0 && onChipClick && (
        <Box
          sx={{
            position: 'absolute',
            left: 0,
            top: 0,
            bottom: 0,
            width: '12px',
            cursor: 'pointer',
            zIndex: 1,
          }}
          onClick={e => {
            e.stopPropagation()
            onChipClick({ priority: chore.priority })
          }}
        />
      )}

      {/* Animated transition container for Complete Button / Multi-select checkbox */}
      <Box
        sx={{
          position: 'relative',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          width: showLeadingSlot ? 40 : 0,
          height: 40,
          mr: showLeadingSlot ? 1.5 : 0,
          flexShrink: 0,
          overflow: 'hidden',
          transition: 'width 0.3s ease-in-out, margin 0.3s ease-in-out',
        }}
      >
        {isDragging && (
          <DragIndicator
            aria-label={t('board.dragTask')}
            sx={{ color: 'text.secondary', fontSize: 24 }}
          />
        )}
        {/* Complete Button */}
        {showActions && !isDragging && (
          <Box
            sx={{
              position: 'absolute',
              top: 0,
              left: 0,
              width: '100%',
              height: '100%',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              transition:
                'opacity 0.3s ease-in-out, transform 0.3s ease-in-out',
              opacity: isMultiSelectMode ? 0 : 1,
              transform: isMultiSelectMode
                ? 'scale(0.8) rotate(45deg)'
                : 'scale(1) rotate(0deg)',
              pointerEvents: isMultiSelectMode ? 'none' : 'auto',
            }}
          >
            {chore.status === 3 ? (
              // Reviewers get an action; everyone else sees a status, not a disabled button.
              canApproveReject() ? (
                <Box sx={{ display: 'flex', gap: 0.25 }}>
                  <IconButton
                    aria-label={`${t('choreView.approve')}: ${chore.name}`}
                    title={t('choreView.approve')}
                    variant='soft'
                    color={completionColor}
                    size='sm'
                    onClick={e => {
                      e.stopPropagation()
                      onAction('approve', chore)
                    }}
                    sx={{
                      width: 24,
                      height: 24,
                      borderRadius: '50%',
                      transition: 'all 0.2s ease',
                      '&:hover': {
                        transform: 'scale(1.05)',
                      },
                      '&:active': {
                        transform: 'scale(0.95)',
                      },
                    }}
                  >
                    <ThumbUp sx={{ fontSize: 12 }} />
                  </IconButton>
                  {/* <IconButton
                      variant='soft'
                      color='danger'
                      size='sm'
                      onClick={e => {
                        e.stopPropagation()
                        onAction('reject', chore)
                      }}
                      sx={{
                        width: 24,
                        height: 24,
                        borderRadius: '50%',
                        transition: 'all 0.2s ease',
                        '&:hover': {
                          transform: 'scale(1.05)',
                        },
                        '&:active': {
                          transform: 'scale(0.95)',
                        },
                      }}
                    >
                      <ThumbDown sx={{ fontSize: 12 }} />
                    </IconButton> */}
                </Box>
              ) : (
                <HourglassEmpty
                  aria-hidden='true'
                  sx={{ fontSize: 18, color: 'text.tertiary' }}
                />
              )
            ) : (
              <IconButton
                aria-label={`${t(quickStatus === 0 ? 'completeChore' : quickStatus === 1 ? 'choreView.pauseTimer' : 'choreView.start')}: ${chore.name}`}
                variant='soft'
                color={quickStatus === 0 ? completionColor : 'warning'}
                size='sm'
                onClick={e => {
                  e.stopPropagation()
                  if (quickStatus === 0) {
                    onAction('complete', chore)
                  } else if (quickStatus === 1) {
                    onAction('pause', chore)
                  } else {
                    onAction('start', chore)
                  }
                }}
                disabled={
                  !permissions.complete ||
                  chore.isActive === false ||
                  notInCompletionWindow(chore)
                }
                sx={{
                  width: 32,
                  height: 32,
                  borderRadius: '50%',
                  transition: 'all 0.2s ease',
                  '&:hover': {
                    transform: 'scale(1.05)',
                  },

                  '&:active': {
                    transform: 'scale(0.95)',
                  },
                  '&:disabled': {
                    opacity: 0.5,
                    transform: 'none',
                  },
                }}
              >
                {quickStatus === 0 ? (
                  <Check sx={{ fontSize: 16 }} />
                ) : quickStatus === 1 ? (
                  <Pause sx={{ fontSize: 16 }} />
                ) : (
                  <PlayArrow sx={{ fontSize: 16 }} />
                )}
              </IconButton>
            )}
          </Box>
        )}
        {/* Multi-select Checkbox */}
        <Box
          sx={{
            position: 'absolute',
            top: 0,
            left: 0,
            width: '100%',
            height: '100%',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            transition: 'opacity 0.3s ease-in-out, transform 0.3s ease-in-out',
            opacity: isMultiSelectMode ? 1 : 0,
            transform: isMultiSelectMode
              ? 'scale(1) rotate(0deg)'
              : 'scale(0.8) rotate(-45deg)',
            pointerEvents: isMultiSelectMode ? 'auto' : 'none',
          }}
        >
          <Checkbox
            checked={isSelected}
            onChange={onSelectionToggle}
            sx={{
              bgcolor: 'background.surface',
              borderRadius: 'md',
              boxShadow: 'sm',
              border: '2px solid',
              borderColor: 'divider',
              '&:hover': {
                bgcolor: 'background.level1',
                borderColor: 'primary.300',
              },
              '&.Mui-checked': {
                bgcolor: 'primary.500',
                borderColor: 'primary.500',
                color: 'primary.solidColor',
                '&:hover': {
                  bgcolor: 'primary.600',
                  borderColor: 'primary.600',
                },
              },
            }}
            onClick={e => e.stopPropagation()}
          />
        </Box>
      </Box>

      {/* Content - Center */}
      <Box
        sx={{
          flex: 1,
          minWidth: 0,
          mr: 1.5,
          display: 'flex',
          flexDirection: 'column',
        }}
      >
        {/* Line 1: Name + Due Date */}
        <Box
          sx={{
            display: 'flex',
            alignItems: 'flex-start',
            justifyContent: 'space-between',
            mb: 0.25,
            gap: 1,
          }}
        >
          {/* Chore Name */}
          <Typography
            level='title-sm'
            sx={{
              fontWeight: 600,
              fontSize: 14,
              lineHeight: 1.4,
              mr: 1,
              flex: 1,
              minWidth: 0,
              whiteSpace: 'normal',
              overflowWrap: 'anywhere',
              wordBreak: 'break-word',
            }}
          >
            {titleBeforeLink}
            <ExternalLinkChip
              link={titleLink}
              component='span'
              iconSize={12}
              sx={{
                mx: 0.35,
                height: 20,
                maxWidth: 140,
                verticalAlign: 'middle',
              }}
            />
            {titleAfterLink}
          </Typography>
          {(chore._pending || (pendingCmds && pendingCmds.length > 0)) && (
            <PendingBadge commands={pendingCmds} size='xs' sx={{ mr: -0.5 }} />
          )}
          {/* Due Date - Inline with name */}
          {chore.nextDueDate && dueText !== null && (
            <Chip
              variant='soft'
              size='sm'
              color={getDueDateChipColor(chore.nextDueDate, chore)}
              sx={{
                fontSize: 10,
                height: 18,
                px: 0.75,
                flexShrink: 0,
                ml: 1,
              }}
            >
              {dueText ??
                getDueDateChipText(chore.nextDueDate, chore, timeFormat)}
            </Chip>
          )}
        </Box>

        {note && (
          <Typography level='body-xs' textColor='text.secondary'>
            {note}
          </Typography>
        )}
        <ChoreStatusChip chore={chore} outcome />
        {/* Line 2: Metadata */}
        <Box
          sx={{
            display: 'flex',
            alignItems: 'center',
            flexWrap: 'wrap',
            gap: 0.25,
            rowGap: 0.5,
          }}
        >
          {!['once', 'no_repeat'].includes(chore.frequencyType) &&
            getFrequencyIcon(chore)}
          <TaskPlace chore={chore} sx={{ mr: 0.5 }} />
          <Typography
            level='body-xs'
            color='text.secondary'
            sx={{
              fontSize: 11,
              lineHeight: 1.4,
              whiteSpace: 'normal',
              overflowWrap: 'anywhere',
              wordBreak: 'break-word',
            }}
          >
            {formatMetadata()}
          </Typography>

          {!isMultiSelectMode && (
            <WorkTypeChip chore={chore} sx={{ ml: 0.5 }} />
          )}
          {!isMultiSelectMode && (
            <AiLaunchButtons
              chore={chore}
              iconSize={14}
              startLabel
              sx={{ ml: 0.5 }}
            />
          )}
          {compactItems.map(item =>
            item.action ? (
              <ChoreActionButton
                key={item.key}
                action={item.action}
                iconSize={13}
                sx={{ ml: 0.5, maxWidth: 140, flexShrink: 0 }}
              />
            ) : (
              <ExternalLinkChip
                key={item.key}
                link={item.link}
                iconSize={13}
                sx={{ ml: 0.5, maxWidth: 140, flexShrink: 0 }}
              />
            ),
          )}
          <MoreLinksChip
            count={hiddenLinkCount}
            sx={{ ml: 0.5, height: 20, fontSize: 11 }}
          />

          {/* Labels - show only a couple and summarize the rest with +N */}
          {visibleLabels.map(l => (
            <div
              role='none'
              tabIndex={0}
              onClick={e => {
                if (!onChipClick) return
                e.stopPropagation()
                onChipClick({ label: l })
              }}
              onKeyDown={e => {
                if (onChipClick && (e.key === 'Enter' || e.key === ' ')) {
                  e.stopPropagation()
                  onChipClick({ label: l })
                }
              }}
              style={{
                cursor: onChipClick ? 'pointer' : 'inherit',
                padding: 0,
                margin: 0,
                display: 'inline-flex',
                alignItems: 'center',
              }}
              key={`compact-chorecard-${chore.id}-label-${l.id}`}
            >
              <Chip
                variant='solid'
                color='primary'
                size='sm'
                sx={{
                  ml: 0.5,
                  backgroundColor: `${l?.color} !important`,
                  color: getTextColorFromBackgroundColor(l?.color),
                  whiteSpace: 'nowrap',
                  maxWidth: 'none',
                }}
              >
                {l?.name}
              </Chip>
            </div>
          ))}
          {extraLabelCount > 0 && (
            <Chip
              variant='soft'
              color='neutral'
              size='sm'
              sx={{
                ml: 0.5,
                whiteSpace: 'nowrap',
                flexShrink: 0,
              }}
            >
              +{extraLabelCount}
            </Chip>
          )}
        </Box>
      </Box>

      {/* Right side - Action Menu with animation */}
      <Box
        sx={{
          transition:
            'opacity 0.3s ease-in-out, transform 0.3s ease-in-out, width 0.3s ease-in-out, margin 0.3s ease-in-out',
          opacity: showTrailingSlot ? 1 : 0,
          transform: showTrailingSlot
            ? 'translateX(0) scale(1)'
            : 'translateX(20px) scale(0.8)',
          width: showTrailingSlot ? 32 : 0,
          marginRight: showTrailingSlot ? undefined : 0,
          overflow: 'hidden',
          pointerEvents: showTrailingSlot ? 'auto' : 'none',
        }}
      >
        {showActions &&
          (onOpenActionMenu ? (
            <ChoreActionMenuTrigger
              variant='plain'
              onClick={event => {
                event.stopPropagation()
                onOpenActionMenu(event.currentTarget, chore)
              }}
              sx={ACTION_MENU_SX}
            />
          ) : (
            <ChoreActionMenu
              variant='plain'
              chore={chore}
              sections={sections}
              onAction={onAction}
              onCompleteWithNote={() => onAction('completeWithNote', chore)}
              onCompleteWithPastDate={() =>
                onAction('completeWithPastDate', chore)
              }
              onChangeAssignee={() => onAction('changeAssignee', chore)}
              onChangeDueDate={() => onAction('changeDueDate', chore)}
              onWriteNFC={() => onAction('writeNFC', chore)}
              onNudge={() => onAction('nudge', chore)}
              onDelete={() => onAction('delete', chore)}
              sx={ACTION_MENU_SX}
            />
          ))}
      </Box>
    </Box>
  )
}

export default CompactChoreCard
