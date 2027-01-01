// fork alexdev: a list of Home, with the rest one tap away in the same place,
// and split by day when `days` is given instead of `chores`.
import { ExpandMore } from '@mui/icons-material'
import { Box, Button, Typography } from '@mui/joy'
import moment from 'moment'
import PropTypes from 'prop-types'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'

import { useLocalization } from '../../../contexts/LocalizationContext'
import { isAllDayDue } from '../../../utils/ChoreCardHelpers'
import { dayDate, dayText } from '../../../utils/Waiting'
import HomeChoreList from './HomeChoreList'

const capitalize = text => text.charAt(0).toUpperCase() + text.slice(1)

const HomeTaskList = ({ chores, days, limit, ...listProps }) => {
  const { t } = useTranslation('common')
  const { timeFormat } = useLocalization()
  const [isOpen, setIsOpen] = useState(false)

  const groups = days || [{ chores }]
  const total = groups.reduce((sum, group) => sum + group.chores.length, 0)
  let room = isOpen ? total : limit
  const visible = groups
    .map(group => {
      const shown = group.chores.slice(0, room)
      room -= shown.length
      return { ...group, chores: shown }
    })
    .filter(group => group.chores.length > 0)

  const dayName = day => {
    if (day === dayText(new Date(), 1)) return t('home.coming.tomorrow')
    const date = moment(dayDate(day))
    return capitalize(
      date.format(date.isSame(moment(), 'month') ? 'dddd D' : 'dddd D MMMM'),
    )
  }

  // The heading already says the day: only a time, or a due date of another
  // day, is worth repeating on the task.
  const dueTextOn = day => chore => {
    if (!chore.nextDueDate) return null
    const due = moment(chore.nextDueDate)
    const isAllDay = isAllDayDue(chore.nextDueDate, chore)
    if (dayText(due.toDate()) === day)
      return isAllDay ? null : due.format(timeFormat)
    return t('home.coming.due', { date: due.format('ddd D MMM') })
  }

  return (
    <Box sx={{ display: 'grid', gap: days ? 1.25 : 1 }}>
      {visible.map(group => (
        <Box key={group.day || 'all'} sx={{ minWidth: 0 }}>
          {group.day && (
            <Typography
              level='body-xs'
              component='h3'
              textColor='text.secondary'
              sx={{ fontWeight: 600, mb: 0.5 }}
            >
              {dayName(group.day)}
            </Typography>
          )}
          <HomeChoreList
            {...listProps}
            chores={group.chores}
            dueTextOf={group.day ? dueTextOn(group.day) : undefined}
          />
        </Box>
      ))}
      {total > limit && (
        <Button
          variant='plain'
          size='sm'
          aria-expanded={isOpen}
          onClick={() => setIsOpen(open => !open)}
          endDecorator={
            <ExpandMore
              sx={{ transform: isOpen ? 'rotate(180deg)' : undefined }}
            />
          }
          sx={{ justifySelf: 'start', minHeight: 40 }}
        >
          {isOpen ? t('home.less') : t('home.more', { count: total - limit })}
        </Button>
      )}
    </Box>
  )
}

HomeTaskList.propTypes = {
  chores: PropTypes.array,
  days: PropTypes.array,
  limit: PropTypes.number.isRequired,
}

export default HomeTaskList
