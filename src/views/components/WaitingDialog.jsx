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
  { days: null, labelKey: 'waiting.noDate' },
]
const MAX_LENGTH = 200

const WaitingDialog = () => {
  const { t } = useTranslation('chores')
  const { ResponsiveModal } = useResponsiveModal()
  const dayLabel = useDayLabel()
  const [chore, setChore] = useState(null)
  const [until, setUntil] = useState('') // null: no date
  const [awaited, setAwaited] = useState('')
  const { isPending, putAside } = useWaiting(chore)

  useEffect(
    () =>
      registerWaitingDialog(next => {
        const current = isWaiting(next) ? next.waiting : null
        setChore(next)
        setUntil(current ? current.until || null : dayText(new Date(), 1))
        setAwaited(current?.for || '')
      }),
    [],
  )

  const now = new Date()
  const tomorrow = dayText(now, 1)
  const isOpenEnded = until === null
  const day = until ?? ''
  const isValid = isOpenEnded || day >= tomorrow
  const dueDay = chore?.nextDueDate && dayText(new Date(chore.nextDueDate))
  const close = () => setChore(null)
  const save = async () => {
    if (!isValid || isPending) return
    if (await putAside({ awaited: awaited.trim(), until: day })) close()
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
        {t(isOpenEnded ? 'waiting.openHint' : 'waiting.hint')}
      </Typography>
      <Box
        role='group'
        aria-label={t('waiting.day')}
        sx={{ display: 'flex', flexWrap: 'wrap', gap: 1, mb: 1.5 }}
      >
        {PRESETS.map(({ days, labelKey }) => {
          const preset = days && dayText(now, days)
          const isChosen = days ? day === preset : isOpenEnded
          return (
            <Button
              key={labelKey}
              size='sm'
              variant={isChosen ? 'solid' : 'soft'}
              color={isChosen ? 'primary' : 'neutral'}
              aria-pressed={isChosen}
              onClick={() => setUntil(preset)}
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
          value={day}
          onChange={event => setUntil(event.target.value)}
          slotProps={{ input: { min: tomorrow } }}
        />
        {isValid && chore && dueBeforeReturn(chore, day, now) && (
          <FormHelperText sx={{ color: 'warning.plainColor' }}>
            {dueDay === dayText(now)
              ? t('waiting.dueToday')
              : t(isOpenEnded ? 'waiting.dueOpen' : 'waiting.dueFirst', {
                  date: dayLabel(dueDay),
                })}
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
