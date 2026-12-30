// fork alexdev: the kind of work of a task, with the menu to change it. Dashed
// when it is only a suggestion of the rules.
import {
  BackHandOutlined,
  Check,
  Code,
  ForumOutlined,
  HelpOutline,
} from '@mui/icons-material'
import {
  Box,
  Dropdown,
  ListDivider,
  ListItemDecorator,
  Menu,
  MenuButton,
  MenuItem,
} from '@mui/joy'
import { useTranslation } from 'react-i18next'

import { useChorePermissions } from '../../hooks/useChorePermissions'
import {
  useAiLaunchSettings,
  useSetWorkType,
} from '../../queries/AiLaunchQueries'
import { useNotification } from '../../service/NotificationProvider'
import {
  chosenWorkType,
  NO_WORK_TYPE,
  suggestedWorkType,
  WORK_TYPES,
} from '../../utils/WorkTypes'

export const WORK_TYPE_ICONS = {
  chat: ForumOutlined,
  code: Code,
  manual: BackHandOutlined,
  [NO_WORK_TYPE]: HelpOutline,
}
export const WORK_TYPE_COLORS = {
  chat: 'primary',
  code: 'success',
  manual: 'neutral',
  [NO_WORK_TYPE]: 'neutral',
}

const stop = event => event.stopPropagation()

const WorkTypeChip = ({ chore, compact = false, size = 'sm', sx }) => {
  const { t } = useTranslation('chores')
  const { data: settings } = useAiLaunchSettings()
  const { edit } = useChorePermissions(chore)
  const { showNotification } = useNotification() || {}
  const setWorkType = useSetWorkType()

  // Temporary ids belong to tasks the server does not know yet.
  if (
    !settings?.workTypes ||
    !Number(chore?.id) ||
    (chore.isActive === false && !chosenWorkType(chore, settings))
  )
    return null

  const chosen = chosenWorkType(chore, settings)
  const suggested = suggestedWorkType(chore, settings)
  const type = chosen || suggested || NO_WORK_TYPE
  const Icon = WORK_TYPE_ICONS[type]
  const name = t(`workTypes.${type}`)
  const label = t(chosen || !suggested ? 'workTypes.is' : 'workTypes.seems', {
    type: name,
  })

  const choose = async next => {
    if (next === (chosen || '')) return
    try {
      await setWorkType.mutateAsync({ choreId: chore.id, type: next })
    } catch (error) {
      showNotification?.({
        type: 'error',
        title: t('workTypes.failed'),
        message: error?.message,
      })
    }
  }

  return (
    <Box
      component='span'
      onClick={stop}
      onKeyDown={stop}
      sx={{ display: 'inline-flex', position: 'relative', zIndex: 1, ...sx }}
    >
      <Dropdown>
        <MenuButton
          size='sm'
          variant={chosen ? 'soft' : 'outlined'}
          color={WORK_TYPE_COLORS[type]}
          disabled={!edit || chore.isActive === false}
          loading={setWorkType.isPending}
          aria-label={`${label}: ${chore.name}`}
          title={label}
          sx={{
            borderRadius: 'xl',
            ...(!chosen && { borderStyle: 'dashed' }),
            fontSize: size === 'md' ? 'sm' : 11,
            fontWeight: 500,
            gap: 0.5,
            lineHeight: 1.2,
            minHeight: size === 'md' ? 32 : 22,
            minWidth: 0,
            px: compact ? 0.5 : 0.9,
            py: 0,
            // Room for a finger on touch screens.
            '@media (pointer: coarse)': { minHeight: 32, minWidth: 32 },
          }}
        >
          <Icon sx={{ fontSize: size === 'md' ? 17 : 14 }} />
          {!compact && (
            <Box component='span' sx={{ color: 'text.primary' }}>
              {name}
            </Box>
          )}
        </MenuButton>
        <Menu placement='bottom-start' size='sm' sx={{ zIndex: 1300 }}>
          {WORK_TYPES.map(key => {
            const ItemIcon = WORK_TYPE_ICONS[key]
            return (
              <MenuItem
                key={key}
                selected={chosen === key}
                onClick={() => choose(key)}
                sx={{ minHeight: 40 }}
              >
                <ListItemDecorator>
                  <ItemIcon sx={{ fontSize: 18 }} />
                </ListItemDecorator>
                {t(`workTypes.${key}`)}
                {chosen === key && <Check sx={{ fontSize: 16, ml: 'auto' }} />}
              </MenuItem>
            )
          })}
          {chosen && <ListDivider />}
          {chosen && (
            <MenuItem onClick={() => choose('')} sx={{ minHeight: 40 }}>
              {suggested
                ? t('workTypes.automatic', {
                    type: t(`workTypes.${suggested}`),
                  })
                : t('workTypes.remove')}
            </MenuItem>
          )}
        </Menu>
      </Dropdown>
    </Box>
  )
}

export default WorkTypeChip
