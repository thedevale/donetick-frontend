// fork alexdev: the day the work is planned for and the event the task is
// about, both apart from the due date.
import {
  Box,
  Checkbox,
  FormControl,
  FormHelperText,
  FormLabel,
  Input,
  Typography,
} from '@mui/joy'
import { useTranslation } from 'react-i18next'

export default function PlanningFields({
  eventAllDay,
  eventAt,
  onEventAllDayChange,
  onEventAtChange,
  onPlannedDateChange,
  plannedDate,
}) {
  const { t } = useTranslation('chores')
  return (
    <Box sx={{ mt: 2 }} data-testid='planning-fields'>
      <Typography level='title-sm' sx={{ mb: 1 }}>
        {t('choreMetadata.editorTitle')}
      </Typography>
      <Box sx={{ display: 'flex', gap: 2, flexWrap: 'wrap' }}>
        <FormControl sx={{ minWidth: 170 }}>
          <FormLabel>{t('choreMetadata.plannedDate')}</FormLabel>
          <Input
            type='date'
            value={plannedDate || ''}
            onChange={event => onPlannedDateChange(event.target.value)}
          />
          <FormHelperText>{t('choreMetadata.plannedDateHelp')}</FormHelperText>
        </FormControl>
        <FormControl sx={{ minWidth: 220 }}>
          <FormLabel>{t('choreMetadata.event')}</FormLabel>
          <Input
            type={eventAllDay ? 'date' : 'datetime-local'}
            value={eventAllDay ? (eventAt || '').slice(0, 10) : eventAt || ''}
            onChange={event => onEventAtChange(event.target.value)}
          />
          <Checkbox
            size='sm'
            sx={{ mt: 1 }}
            label={t('choreMetadata.eventAllDay')}
            checked={Boolean(eventAllDay)}
            onChange={event => {
              const allDay = event.target.checked
              onEventAllDayChange(allDay)
              if (eventAt) {
                onEventAtChange(
                  allDay
                    ? eventAt.slice(0, 10)
                    : `${eventAt.slice(0, 10)}T09:00`,
                )
              }
            }}
          />
          <FormHelperText>{t('choreMetadata.eventHelp')}</FormHelperText>
        </FormControl>
      </Box>
    </Box>
  )
}
