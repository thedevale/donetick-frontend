import i18n from 'i18next'
import moment from 'moment'

import { DAYS, sortWeekdays } from './WeekdayUtils'
const allMonths = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
]
/**
 * Get the text to display for a chore's due date
 * @param {string|null} nextDueDate - The next due date of the chore
 * @param {Object} chore - The chore object (needed for nextDueDate null check)
 * @returns {string} The formatted due date text
 */
// fork alexdev: an all-day chore is due on a day, not at a time. The server
// says so in allDay; the 23:59:59 local stamp covers older data and servers.
export const isAllDayDue = (nextDueDate, chore) => {
  if (!nextDueDate) return false
  if (chore?.allDay === true) return true
  const dueDate = moment(nextDueDate)
  return (
    dueDate.hours() === 23 &&
    dueDate.minutes() === 59 &&
    dueDate.seconds() === 59
  )
}

export const getDueDateChipText = (
  nextDueDate,
  chore,
  timeFormat = 'h:mm A',
) => {
  // fork alexdev: in the language of the app.
  const say = key => i18n.t(`chores:due.${key}`)
  if (chore?.nextDueDate === null || nextDueDate === null) return say('none')

  const dueDate = moment(nextDueDate)

  // A day, not a time: whole days from today, so Monday is three days from
  // Friday whatever the hour.
  if (isAllDayDue(nextDueDate, chore)) {
    const today = moment().startOf('day')
    const dueDay = dueDate.clone().startOf('day')
    const days = Math.round(dueDay.diff(today, 'days', true))
    if (days === 0) return say('today')
    if (days === 1) return say('tomorrow')
    if (days === -1) return say('yesterday')
    return dueDay.from(today)
  }

  // if due in next 48 hours, we should show it in this format: Tomorrow 11:00
  const diff = dueDate.diff(moment(), 'hours')
  if (diff < 48 && diff > 0) {
    return dueDate.calendar(null, {
      sameDay: `[${say('today')}] ${timeFormat}`,
      nextDay: `[${say('tomorrow')}] ${timeFormat}`,
      nextWeek: `dddd ${timeFormat}`,
      sameElse: `MMM D ${timeFormat}`,
    })
  }
  return dueDate.fromNow()
}

/**
 * Get the color to use for a chore's due date chip
 * @param {string|null} nextDueDate - The next due date of the chore
 * @param {Object} chore - The chore object (needed for nextDueDate null check)
 * @returns {string} The color name for the chip
 */
export const getDueDateChipColor = (nextDueDate, chore) => {
  if (chore?.nextDueDate === null || nextDueDate === null) return 'neutral'

  const diff = moment(nextDueDate).diff(moment(), 'hours')

  if (diff < 48 && diff > 0) {
    return 'warning'
  }
  if (diff < 0) {
    return 'danger'
  }

  return 'neutral'
}

// fork alexdev: in the language of the app. Days and months are looked up by
// number: moment only understands the names of its current language.
export const getRecurrentChipText = chore => {
  const say = (key, options) => i18n.t(`chores:recurrence.${key}`, options)
  // if chore.frequencyMetadata is type string then parse it otherwise assigned to the metadata:
  const metadata =
    typeof chore.frequencyMetadata === 'string'
      ? JSON.parse(chore.frequencyMetadata)
      : chore.frequencyMetadata
  const dayName = day =>
    moment()
      .isoWeekday(DAYS.indexOf(String(day).toLowerCase()) + 1)
      .format('ddd')
  const monthIndex = month =>
    allMonths.findIndex(
      name => name.toLowerCase() === String(month).toLowerCase(),
    )
  const monthName = index => moment({ day: 1, month: index }).format('MMM')

  switch (chore.frequencyType) {
    case 'once':
    case 'always':
    case 'trigger':
    case 'daily':
    case 'adaptive':
    case 'weekly':
    case 'monthly':
    case 'yearly':
      return say(chore.frequencyType)
    case 'days_of_the_week': {
      const days = sortWeekdays(metadata?.days ?? [])
      if (days.length === DAYS.length) return say('daily')
      if (days.length > 4) {
        return say('dailyExcept', {
          days: DAYS.filter(day => !days.includes(day))
            .map(dayName)
            .join(', '),
        })
      }
      return days.map(dayName).join(', ')
    }
    case 'day_of_the_month': {
      const months = (metadata?.months ?? allMonths)
        .map(monthIndex)
        .filter(index => index !== -1)
        .sort((a, b) => a - b)
      const options = {
        day: chore.frequency,
        ordinal: `${chore.frequency}${ordinalSuffix(chore.frequency)}`,
      }
      if (months.length === allMonths.length) return say('dayOfMonth', options)
      if (months.length > 6) {
        return say('dayOfMonthExcept', {
          ...options,
          months: allMonths
            .map((_, index) => index)
            .filter(index => !months.includes(index))
            .map(monthName)
            .join(', '),
        })
      }
      return say('dayOfMonths', {
        ...options,
        months: months.map(monthName).join(', '),
      })
    }
    case 'interval':
      return say(`every.${metadata?.unit ?? 'days'}`, {
        count: chore.frequency,
      })
    default:
      return chore.frequencyType
  }
}

// English only: the other languages use the plain number.
const ordinalSuffix = n => {
  if (n >= 11 && n <= 13) return 'th'
  return ['th', 'st', 'nd', 'rd'][n % 10] || 'th'
}
