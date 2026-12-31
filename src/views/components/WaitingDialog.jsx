// fork alexdev: the day a task put aside comes back, and what it waits for.
import {
  Box,
  Button,
  FormControl,
  FormHelperText,
  FormLabel,
  Input,
  Typography,
} from '@mui/joy'
import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'

import ModalActions from '../../components/common/ModalActions'
import { useResponsiveModal } from '../../hooks/useResponsiveModal'
import { useDayLabel, useWaiting } from '../../hooks/useWaiting'
import {
  dayText,
  dueBeforeReturn,
  isWaiting,
  registerWaitingDialog,
} from '../../utils/Waiting'

const PRESETS = [
  { days: 1, labelKey: 'waiting.tomorrow' },
  { days: 3, labelKey: 'waiting.threeDays' },
  { days: 7, labelKey: 'waiting.week' },
]
const MAX_LENGTH = 200

const WaitingDialog = () => {
  const { t } = useTranslation('chores')
  const { ResponsiveModal } = useResponsiveModal()
  const dayLabel = useDayLabel()
  const [chore, setChore] = useState(null)
  const [until, setUntil] = useState('')
  const [awaited, setAwaited] = useState('')
  const { isPending, putAside } = useWaiting(chore)

  useEffect(
    () =>
      registerWaitingDialog(next => {
        const current = isWaiting(next) ? next.waiting : null
        setChore(next)
        setUntil(current?.until || dayText(new Date(), 1))
        setAwaited(current?.for || '')
      }),
    [],
  )

  const now = new Date()
  const tomorrow = dayText(now, 1)
  const isValid = until >= tomorrow
  const dueDay = chore?.nextDueDate && dayText(new Date(chore.nextDueDate))
  const close = () => setChore(null)
  const save = async () => {
    if (!isValid || isPending) return
    if (await putAside({ awaited: awaited.trim(), until })) close()
  }

  return (
    <ResponsiveModal
      open={Boolean(chore)}
      onClose={close}
      size='sm'
      title={t('waiting.title')}
      footer={
        <ModalActions
          secondary={{ label: t('waiting.close'), onClick: close }}
          primary={{
            disabled: !isValid,
            label: t('waiting.start'),
            loading: isPending,
            onClick: save,
          }}
        />
      }
    >
      <Typography level='body-sm' sx={{ mb: 1.5 }}>
        {t('waiting.hint')}
      </Typography>
      <Box
        role='group'
        aria-label={t('waiting.day')}
        sx={{ display: 'flex', flexWrap: 'wrap', gap: 1, mb: 1.5 }}
      >
        {PRESETS.map(({ days, labelKey }) => {
          const day = dayText(now, days)
          return (
            <Button
              key={days}
              size='sm'
              variant={until === day ? 'solid' : 'soft'}
              color={until === day ? 'primary' : 'neutral'}
              aria-pressed={until === day}
              onClick={() => setUntil(day)}
              sx={{ minHeight: 40 }}
            >
              {t(labelKey)}
            </Button>
          )
        })}
      </Box>
      <FormControl sx={{ mb: 1.5 }}>
        <FormLabel>{t('waiting.day')}</FormLabel>
        <Input
          type='date'
          value={until}
          onChange={event => setUntil(event.target.value)}
          slotProps={{ input: { min: tomorrow } }}
        />
        {isValid && chore && dueBeforeReturn(chore, until, now) && (
          <FormHelperText sx={{ color: 'warning.plainColor' }}>
            {dueDay === dayText(now)
              ? t('waiting.dueToday')
              : t('waiting.dueFirst', { date: dayLabel(dueDay) })}
          </FormHelperText>
        )}
      </FormControl>
      <FormControl>
        <FormLabel>{t('waiting.who')}</FormLabel>
        <Input
          value={awaited}
          placeholder={t('waiting.whoPlaceholder')}
          slotProps={{ input: { maxLength: MAX_LENGTH } }}
          onChange={event => setAwaited(event.target.value)}
          onKeyDown={event => {
            if (event.key === 'Enter') save()
          }}
        />
      </FormControl>
    </ResponsiveModal>
  )
}

export default WaitingDialog
