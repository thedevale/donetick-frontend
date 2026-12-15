// fork alexdev: the "Source" box of the task view — where the task comes
// from, why it is due when it is, the event it is about and the planned day.
import {
  CalendarMonthOutlined,
  EventOutlined,
  HubOutlined,
  ScheduleOutlined,
} from '@mui/icons-material'
import { Box, Card, Chip, Typography } from '@mui/joy'
import moment from 'moment'
import { useTranslation } from 'react-i18next'

import ExternalLinkChip from '../../components/common/ExternalLinkChip'
import { useLocalization } from '../../contexts/LocalizationContext'
import {
  describeChoreMetadata,
  parsePlannedDate,
} from '../../utils/ChoreMetadata'

const SYNC_COLORS = {
  error: 'danger',
  ok: 'success',
  pending: 'neutral',
  stale: 'warning',
}

const Row = ({ children, icon: Icon, label }) => (
  <Box sx={{ display: 'flex', gap: 1, alignItems: 'flex-start' }}>
    <Icon sx={{ fontSize: 18, mt: '2px', color: 'text.tertiary' }} />
    <Box sx={{ minWidth: 0, flex: 1 }}>
      <Typography level='body-xs' sx={{ color: 'text.tertiary' }}>
        {label}
      </Typography>
      {children}
    </Box>
  </Box>
)

const ChoreSourceCard = ({ chore }) => {
  const { t } = useTranslation('chores')
  const { fmt } = useLocalization()
  const metadata = describeChoreMetadata(chore)
  if (!metadata) return null
  const { dueOrigin, dueReason, event, plannedDate, source } = metadata

  return (
    <Card
      variant='soft'
      data-testid='chore-source-card'
      sx={{
        borderRadius: 'md',
        boxShadow: 1,
        px: 2,
        py: 1.5,
        mb: 1,
        gap: 1.25,
      }}
    >
      {source && (
        <Row icon={HubOutlined} label={t('choreMetadata.source')}>
          <Box
            sx={{
              display: 'flex',
              alignItems: 'center',
              gap: 1,
              flexWrap: 'wrap',
            }}
          >
            <Typography level='title-sm'>{source.label}</Typography>
            {source.link && (
              <ExternalLinkChip
                link={{
                  ...source.link,
                  label: t('choreMetadata.openOriginal'),
                }}
                showCopy
              />
            )}
            {source.sync && (
              <Chip
                size='sm'
                variant='soft'
                color={SYNC_COLORS[source.sync.status]}
                title={
                  source.sync.at ? fmt.dateTime(source.sync.at) : undefined
                }
              >
                {t(`choreMetadata.sync.${source.sync.status}`)}
                {source.sync.at ? ` · ${moment(source.sync.at).fromNow()}` : ''}
              </Chip>
            )}
          </Box>
          {source.completionMode && (
            <Typography level='body-sm' sx={{ color: 'text.secondary' }}>
              {t(`choreMetadata.completionMode.${source.completionMode}`)}
            </Typography>
          )}
          {source.sync?.error && (
            <Typography level='body-sm' color='danger'>
              {source.sync.error}
            </Typography>
          )}
          {source.externalId && (
            <Typography
              level='body-xs'
              sx={{ color: 'text.tertiary', wordBreak: 'break-all' }}
            >
              {source.system}:{source.externalId}
            </Typography>
          )}
        </Row>
      )}
      {(dueOrigin || dueReason) && (
        <Row icon={ScheduleOutlined} label={t('choreMetadata.dueDate')}>
          {dueOrigin && (
            <Typography level='body-sm'>
              {t(`choreMetadata.dueOrigin.${dueOrigin}`)}
            </Typography>
          )}
          {dueReason && (
            <Typography level='body-sm' sx={{ color: 'text.secondary' }}>
              {dueReason}
            </Typography>
          )}
        </Row>
      )}
      {event && (
        <Row icon={EventOutlined} label={t('choreMetadata.event')}>
          <Typography level='body-sm'>
            {event.allDay ? fmt.date(event.at) : fmt.dateTime(event.at)}
          </Typography>
        </Row>
      )}
      {plannedDate && (
        <Row
          icon={CalendarMonthOutlined}
          label={t('choreMetadata.plannedDate')}
        >
          <Typography level='body-sm'>
            {fmt.date(parsePlannedDate(plannedDate))}
          </Typography>
        </Row>
      )}
    </Card>
  )
}

export default ChoreSourceCard
