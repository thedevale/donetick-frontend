// fork alexdev: one chore group in the task list. Closed, it is a single row
// with the counts and the next dates; open, it shows the cards of its chores
// with all their buttons. Nothing here completes or moves a chore.
import {
  Delete,
  Edit,
  ExpandMore,
  MoreVert,
  Workspaces,
} from '@mui/icons-material'
import {
  Box,
  Chip,
  Dropdown,
  IconButton,
  Input,
  ListItemDecorator,
  Menu,
  MenuButton,
  MenuItem,
  Typography,
} from '@mui/joy'
import PropTypes from 'prop-types'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'

import ModalActions from '../../../components/common/ModalActions'
import { useResponsiveModal } from '../../../hooks/useResponsiveModal'
import {
  useDeleteChoreGroup,
  useUpdateChoreGroup,
} from '../../../queries/ChoreGroupQueries'
import { useNotification } from '../../../service/NotificationProvider'
import { parsePlannedDate } from '../../../utils/ChoreMetadata'

const shortDate = (date, language) =>
  date
    ? date.toLocaleDateString(language, { day: 'numeric', month: 'short' })
    : null

const ChoreGroupRow = ({ children, expanded, item, onToggle }) => {
  const { i18n, t } = useTranslation('chores')
  const { ResponsiveModal } = useResponsiveModal()
  const { showError } = useNotification()
  const [dialog, setDialog] = useState(null)
  const [name, setName] = useState('')
  const update = useUpdateChoreGroup()
  const remove = useDeleteChoreGroup()
  const { group, summary } = item

  const nextDue = summary.nextDueDate ? new Date(summary.nextDueDate) : null
  const nextPlanned = parsePlannedDate(summary.nextPlannedDate)
  const toggle = () => onToggle(group.id)

  const run = async action => {
    try {
      await action()
      setDialog(null)
    } catch (error) {
      showError({
        title: t('groups.saveFailed'),
        message: error?.message || t('groups.saveFailed'),
      })
    }
  }

  return (
    <Box
      sx={{
        mb: 1,
        borderRadius: 'md',
        border: '1px solid',
        borderColor: expanded
          ? 'primary.outlinedBorder'
          : 'neutral.outlinedBorder',
        bgcolor: 'background.surface',
        overflow: 'hidden',
      }}
    >
      <Box
        role='button'
        tabIndex={0}
        aria-expanded={expanded}
        aria-label={group.name}
        onClick={toggle}
        onKeyDown={event => {
          if (event.key === 'Enter' || event.key === ' ') {
            event.preventDefault()
            toggle()
          }
        }}
        sx={{
          display: 'flex',
          alignItems: 'center',
          gap: 1,
          px: 1.5,
          py: 1,
          minHeight: 56,
          cursor: 'pointer',
          userSelect: 'none',
          WebkitTapHighlightColor: 'transparent',
          '&:hover': { bgcolor: 'background.level1' },
          '&:focus-visible': {
            outline: '2px solid',
            outlineColor: 'primary.500',
          },
        }}
      >
        <Workspaces color='primary' sx={{ flexShrink: 0 }} />
        <Box sx={{ minWidth: 0, flex: 1 }}>
          <Typography level='title-sm' noWrap>
            {group.name}
          </Typography>
          <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 0.5, mt: 0.5 }}>
            <Chip size='sm' variant='soft' color='primary'>
              {t('groups.open', { count: summary.open })}
            </Chip>
            {summary.overdue > 0 && (
              <Chip size='sm' variant='soft' color='danger'>
                {t('groups.overdue', { count: summary.overdue })}
              </Chip>
            )}
            {summary.completed > 0 && (
              <Chip size='sm' variant='soft' color='success'>
                {t('groups.completed', { count: summary.completed })}
              </Chip>
            )}
            {nextPlanned && (
              <Chip size='sm' variant='outlined' color='neutral'>
                {t('groups.nextPlanned', {
                  date: shortDate(nextPlanned, i18n.language),
                })}
              </Chip>
            )}
            {nextDue && (
              <Chip size='sm' variant='outlined' color='neutral'>
                {t('groups.nextDue', {
                  date: shortDate(nextDue, i18n.language),
                })}
              </Chip>
            )}
          </Box>
        </Box>
        <Dropdown>
          <MenuButton
            slots={{ root: IconButton }}
            slotProps={{
              root: {
                variant: 'plain',
                color: 'neutral',
                size: 'md',
                'aria-label': t('groups.menu'),
                onClick: event => event.stopPropagation(),
                onKeyDown: event => event.stopPropagation(),
              },
            }}
          >
            <MoreVert />
          </MenuButton>
          <Menu
            placement='bottom-end'
            onClick={event => event.stopPropagation()}
          >
            <MenuItem
              onClick={() => {
                setName(group.name)
                setDialog('rename')
              }}
            >
              <ListItemDecorator>
                <Edit />
              </ListItemDecorator>
              {t('groups.rename')}
            </MenuItem>
            <MenuItem color='danger' onClick={() => setDialog('delete')}>
              <ListItemDecorator>
                <Delete />
              </ListItemDecorator>
              {t('groups.delete')}
            </MenuItem>
          </Menu>
        </Dropdown>
        <ExpandMore
          sx={{
            flexShrink: 0,
            transition: 'transform 0.2s ease',
            transform: expanded ? 'rotate(180deg)' : 'none',
          }}
        />
      </Box>
      {expanded && (
        <Box
          sx={{
            borderTop: '1px solid',
            borderColor: 'divider',
            pl: { xs: 0.5, sm: 1.5 },
            pr: { xs: 0.5, sm: 1 },
            pt: 1,
          }}
        >
          {children}
        </Box>
      )}

      <ResponsiveModal
        open={dialog === 'rename'}
        onClose={() => setDialog(null)}
        size='sm'
        title={t('groups.rename')}
        footer={
          <ModalActions
            stackOnMobile
            secondary={{
              label: t('groups.cancel'),
              onClick: () => setDialog(null),
            }}
            primary={{
              label: t('groups.save'),
              disabled: !name.trim() || update.isPending,
              loading: update.isPending,
              onClick: () =>
                run(() =>
                  update.mutateAsync({ id: group.id, name: name.trim() }),
                ),
            }}
          />
        }
      >
        <Input
          autoFocus
          value={name}
          slotProps={{ input: { maxLength: 120 } }}
          onChange={event => setName(event.target.value)}
        />
      </ResponsiveModal>

      <ResponsiveModal
        open={dialog === 'delete'}
        onClose={() => setDialog(null)}
        size='sm'
        title={t('groups.deleteTitle', { name: group.name })}
        footer={
          <ModalActions
            stackOnMobile
            secondary={{
              label: t('groups.cancel'),
              onClick: () => setDialog(null),
            }}
            primary={{
              label: t('groups.delete'),
              color: 'danger',
              loading: remove.isPending,
              onClick: () => run(() => remove.mutateAsync(group.id)),
            }}
          />
        }
      >
        <Typography level='body-sm'>{t('groups.deleteMessage')}</Typography>
      </ResponsiveModal>
    </Box>
  )
}

ChoreGroupRow.propTypes = {
  children: PropTypes.node,
  expanded: PropTypes.bool,
  item: PropTypes.shape({
    group: PropTypes.object.isRequired,
    summary: PropTypes.object.isRequired,
  }).isRequired,
  onToggle: PropTypes.func.isRequired,
}

export default ChoreGroupRow
