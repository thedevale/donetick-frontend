// fork alexdev: personal Google Tasks integration — account, the push switch
// and its last round, filters and the dry-run of what would be sent.
import { Capacitor } from '@capacitor/core'
import { Google, LinkOff, Sync, Visibility } from '@mui/icons-material'
import {
  Alert,
  Box,
  Button,
  Checkbox,
  Chip,
  CircularProgress,
  FormControl,
  FormHelperText,
  FormLabel,
  Input,
  List,
  ListItem,
  Option,
  Select,
  Stack,
  Switch,
  Typography,
} from '@mui/joy'
import moment from 'moment'
import PropTypes from 'prop-types'
import { useCallback, useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useLocation } from 'react-router-dom'

import { useNotification } from '../../service/NotificationProvider'
import { openExternalLink } from '../../utils/ExternalLinks'
import {
  ConnectGoogleTasks,
  DisconnectGoogleTasks,
  GetGoogleTasksStatus,
  GetProjects,
  PreviewGoogleTasks,
  SyncGoogleTasks,
  UpdateGoogleTasksSettings,
} from '../../utils/Fetcher'
import {
  formatPushSeconds,
  groupExcluded,
  groupTasksByDay,
  isValidHorizon,
  parseCallbackResult,
  toSettingsPayload,
} from '../../utils/GoogleTasks'
import ConfirmationModal from '../Modals/Inputs/ConfirmationModal'
import SettingsLayout from './SettingsLayout'
import SettingsSection from './SettingsSection'

const formFromSettings = settings => ({
  enabled: settings?.enabled === true,
  horizonDays: settings?.horizonDays ? String(settings.horizonDays) : '',
  includeRecurring: settings?.includeRecurring ?? true,
  includeUndated: settings?.includeUndated ?? true,
  notesExcerpt: settings?.notesExcerpt ?? false,
  projectIds: settings?.projectIds || [],
})

// The push switch and what the last round did.
const PushSection = ({ busy, onReconnect, onSync, onToggle, status }) => {
  const { t } = useTranslation('settings')
  const account = status.account
  return (
    <SettingsSection
      title={t('googleTasks.pushTitle')}
      description={t('googleTasks.pushHint', { list: status.listName })}
    >
      <Stack spacing={1.5}>
        {account?.status === 'needs_reconnect' && (
          <Alert
            color='warning'
            endDecorator={
              <Button
                size='sm'
                variant='soft'
                color='warning'
                loading={busy === 'connect'}
                onClick={onReconnect}
              >
                {t('googleTasks.reconnect')}
              </Button>
            }
          >
            {t('googleTasks.needsReconnect')}
          </Alert>
        )}
        <Typography
          component='label'
          level='title-sm'
          startDecorator={
            <Switch
              checked={status.settings.enabled}
              disabled={
                busy === 'push' ||
                !status.pushAvailable ||
                (!status.settings.enabled && account?.status !== 'connected')
              }
              onChange={event => onToggle(event.target.checked)}
              sx={{ mr: 1 }}
            />
          }
        >
          {t('googleTasks.pushSwitch')}
        </Typography>
        {!account && (
          <Typography level='body-xs' textColor='text.tertiary'>
            {t('googleTasks.connectFirst')}
          </Typography>
        )}
        {account && status.settings.enabled && (
          <Stack
            direction={{ xs: 'column', sm: 'row' }}
            spacing={1.5}
            sx={{ alignItems: { sm: 'center' } }}
          >
            <Box sx={{ flex: 1, minWidth: 0 }}>
              <Typography level='body-sm'>
                {account.lastSyncAt
                  ? t('googleTasks.lastSync', {
                      date: moment(account.lastSyncAt).format('L LT'),
                    })
                  : t('googleTasks.neverSynced')}
              </Typography>
              <Typography level='body-xs' textColor='text.tertiary'>
                {t('googleTasks.syncedCount', {
                  count: account.syncedCount ?? 0,
                })}
                {formatPushSeconds(account.lastPushMs) &&
                  ' · ' +
                    t('googleTasks.lastPush', {
                      seconds: formatPushSeconds(account.lastPushMs),
                    })}
              </Typography>
            </Box>
            <Button
              size='sm'
              variant='soft'
              startDecorator={<Sync />}
              loading={busy === 'sync'}
              disabled={account.status !== 'connected'}
              onClick={onSync}
            >
              {t('googleTasks.syncNow')}
            </Button>
          </Stack>
        )}
      </Stack>
    </SettingsSection>
  )
}

PushSection.propTypes = {
  busy: PropTypes.string,
  onReconnect: PropTypes.func.isRequired,
  onSync: PropTypes.func.isRequired,
  onToggle: PropTypes.func.isRequired,
  status: PropTypes.object.isRequired,
}

const GoogleTasksSettings = () => {
  const { t } = useTranslation('settings')
  const { showNotification } = useNotification()
  const location = useLocation()
  const [status, setStatus] = useState(null)
  const [state, setState] = useState('loading') // loading | ready | hidden | error
  const [projects, setProjects] = useState([])
  const [form, setForm] = useState(formFromSettings(null))
  const [busy, setBusy] = useState(null)
  const [preview, setPreview] = useState(null)
  const [previewError, setPreviewError] = useState(null)
  const [confirm, setConfirm] = useState({})
  const callback = parseCallbackResult(location.search)

  const load = useCallback(async () => {
    try {
      const response = await GetGoogleTasksStatus()
      if (response?.status === 404) {
        setState('hidden')
        return
      }
      if (!response?.ok) {
        setState('error')
        return
      }
      const { res } = await response.json()
      setStatus(res)
      setForm(formFromSettings(res.settings))
      setState('ready')
    } catch {
      setState('error')
    }
  }, [])

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    load()
    GetProjects()
      .then(response => (response?.ok ? response.json() : null))
      .then(data => setProjects(data?.res || []))
      .catch(() => setProjects([]))
  }, [load])

  const run = async (name, action) => {
    setBusy(name)
    try {
      await action()
    } catch (error) {
      showNotification({ type: 'error', message: error.message })
    } finally {
      setBusy(null)
    }
  }

  const connect = () =>
    run('connect', async () => {
      const response = await ConnectGoogleTasks()
      const { res } = await response.json()
      if (Capacitor.isNativePlatform()) {
        // The consent runs in the system browser; Google sends it back to
        // the web app, which shows the result.
        openExternalLink(res.url)
      } else {
        window.location.assign(res.url)
      }
    })

  const disconnect = () =>
    setConfirm({
      isOpen: true,
      title: t('googleTasks.disconnectTitle'),
      message: t('googleTasks.disconnectMessage'),
      confirmText: t('googleTasks.disconnect'),
      cancelText: t('common.cancel'),
      color: 'danger',
      onClose: confirmed => {
        setConfirm({})
        if (!confirmed) return
        run('disconnect', async () => {
          const response = await DisconnectGoogleTasks()
          const { res } = await response.json()
          showNotification({
            type: res.revokeError ? 'warning' : 'success',
            message: res.revokeError
              ? t('googleTasks.revokeFailed')
              : t('googleTasks.disconnected'),
          })
          setPreview(null)
          await load()
        })
      },
    })

  const save = () =>
    run('save', async () => {
      await UpdateGoogleTasksSettings(toSettingsPayload(form))
      showNotification({ type: 'success', message: t('googleTasks.saved') })
      setPreview(null)
      await load()
    })

  // The switch saves at once, with the filters as they were last saved.
  const savePush = enabled =>
    run('push', async () => {
      await UpdateGoogleTasksSettings(
        toSettingsPayload({ ...formFromSettings(status.settings), enabled }),
      )
      showNotification({
        type: 'success',
        message: t(
          enabled ? 'googleTasks.pushEnabled' : 'googleTasks.pushDisabled',
        ),
      })
      await load()
    })

  const togglePush = enabled => {
    if (!enabled) {
      savePush(false)
      return
    }
    setConfirm({
      isOpen: true,
      title: t('googleTasks.pushOnTitle'),
      message: t('googleTasks.pushOnMessage', { list: status.listName }),
      confirmText: t('googleTasks.pushOn'),
      cancelText: t('common.cancel'),
      onClose: confirmed => {
        setConfirm({})
        if (confirmed) savePush(true)
      },
    })
  }

  const syncNow = () =>
    run('sync', async () => {
      await SyncGoogleTasks()
      showNotification({
        type: 'success',
        message: t('googleTasks.syncQueued'),
      })
      // The round runs in the background: read its result a moment later.
      await new Promise(resolve => setTimeout(resolve, 4000))
      await load()
    })

  const loadPreview = () =>
    run('preview', async () => {
      setPreviewError(null)
      try {
        const response = await PreviewGoogleTasks()
        setPreview(await response.json())
      } catch (error) {
        setPreviewError(error.message)
      }
    })

  if (state === 'loading') {
    return (
      <SettingsLayout title={t('overview.sections.google-tasks.title')}>
        <CircularProgress size='sm' />
      </SettingsLayout>
    )
  }
  if (state !== 'ready') {
    return (
      <SettingsLayout title={t('overview.sections.google-tasks.title')}>
        <Alert color={state === 'hidden' ? 'neutral' : 'danger'}>
          {t(
            state === 'hidden'
              ? 'googleTasks.notAvailable'
              : 'googleTasks.loadError',
          )}
        </Alert>
      </SettingsLayout>
    )
  }

  const account = status.account
  const horizonOk = isValidHorizon(form.horizonDays)
  const projectName = id =>
    projects.find(project => project.id === id)?.name || `#${id}`

  return (
    <SettingsLayout title={t('overview.sections.google-tasks.title')}>
      <Stack spacing={2}>
        {callback && (
          <Alert color={callback.result === 'connected' ? 'success' : 'danger'}>
            {callback.result === 'connected'
              ? t('googleTasks.callbackConnected')
              : t('googleTasks.callbackError', { reason: callback.reason })}
          </Alert>
        )}

        <SettingsSection
          title={t('googleTasks.accountTitle')}
          description={t('googleTasks.accountHint', {
            list: status.listName,
          })}
        >
          {!status.configured && (
            <Alert color='warning' sx={{ mb: 2 }}>
              {t('googleTasks.notConfigured', { detail: status.setupError })}
            </Alert>
          )}
          {account ? (
            <Stack
              direction={{ xs: 'column', sm: 'row' }}
              spacing={1.5}
              sx={{ alignItems: { sm: 'center' } }}
            >
              <Box sx={{ flex: 1, minWidth: 0 }}>
                <Typography level='title-sm'>
                  {account.email || t('googleTasks.unknownEmail')}
                </Typography>
                <Typography level='body-xs' textColor='text.tertiary'>
                  {t('googleTasks.connectedSince', {
                    date: moment(account.connectedAt).format('L LT'),
                  })}
                </Typography>
                {account.lastError && (
                  <Typography level='body-xs' color='danger'>
                    {account.lastError}
                  </Typography>
                )}
              </Box>
              <Button
                color='danger'
                variant='outlined'
                startDecorator={<LinkOff />}
                loading={busy === 'disconnect'}
                onClick={disconnect}
              >
                {t('googleTasks.disconnect')}
              </Button>
            </Stack>
          ) : (
            <Button
              startDecorator={<Google />}
              disabled={!status.configured}
              loading={busy === 'connect'}
              onClick={connect}
            >
              {t('googleTasks.connect')}
            </Button>
          )}
        </SettingsSection>

        <PushSection
          status={status}
          busy={busy}
          onToggle={togglePush}
          onSync={syncNow}
          onReconnect={connect}
        />

        <SettingsSection
          title={t('googleTasks.filtersTitle')}
          description={t('googleTasks.filtersHint')}
        >
          <Stack spacing={2}>
            <FormControl>
              <FormLabel>{t('googleTasks.projects')}</FormLabel>
              <Select
                multiple
                value={form.projectIds}
                placeholder={t('googleTasks.allProjects')}
                onChange={(_, value) =>
                  setForm(current => ({ ...current, projectIds: value || [] }))
                }
                renderValue={selected =>
                  selected.map(option => option.label).join(', ')
                }
              >
                {projects.map(project => (
                  <Option key={project.id} value={project.id}>
                    {project.name}
                  </Option>
                ))}
              </Select>
              <FormHelperText>{t('googleTasks.projectsHint')}</FormHelperText>
            </FormControl>
            <Checkbox
              label={t('googleTasks.includeUndated')}
              checked={form.includeUndated}
              onChange={event =>
                setForm(current => ({
                  ...current,
                  includeUndated: event.target.checked,
                }))
              }
            />
            <Checkbox
              label={t('googleTasks.includeRecurring')}
              checked={form.includeRecurring}
              onChange={event =>
                setForm(current => ({
                  ...current,
                  includeRecurring: event.target.checked,
                }))
              }
            />
            <Checkbox
              label={t('googleTasks.notesExcerpt')}
              checked={form.notesExcerpt}
              onChange={event =>
                setForm(current => ({
                  ...current,
                  notesExcerpt: event.target.checked,
                }))
              }
            />
            <FormControl error={!horizonOk} sx={{ maxWidth: 260 }}>
              <FormLabel>{t('googleTasks.horizon')}</FormLabel>
              <Input
                type='number'
                value={form.horizonDays}
                placeholder={t('googleTasks.noHorizon')}
                endDecorator={t('googleTasks.days')}
                onChange={event =>
                  setForm(current => ({
                    ...current,
                    horizonDays: event.target.value,
                  }))
                }
              />
              {!horizonOk && (
                <FormHelperText>
                  {t('googleTasks.horizonInvalid')}
                </FormHelperText>
              )}
            </FormControl>
            <Box>
              <Button
                disabled={!horizonOk}
                loading={busy === 'save'}
                onClick={save}
              >
                {t('googleTasks.save')}
              </Button>
            </Box>
          </Stack>
        </SettingsSection>

        <SettingsSection
          title={t('googleTasks.previewTitle')}
          description={t('googleTasks.previewHint')}
          action={
            <Button
              size='sm'
              variant='soft'
              startDecorator={<Visibility />}
              loading={busy === 'preview'}
              onClick={loadPreview}
            >
              {t('googleTasks.previewButton')}
            </Button>
          }
        >
          {previewError && <Alert color='danger'>{previewError}</Alert>}
          {preview && (
            <Stack spacing={2}>
              <Typography level='body-sm'>
                {t('googleTasks.previewSummary', {
                  excluded: preview.excluded.length,
                  list: preview.list.title,
                  scanned: preview.scanned,
                  tasks: preview.tasks.length,
                })}
              </Typography>
              {preview.list.action === 'unknown' && (
                <Alert color='neutral' size='sm'>
                  {t('googleTasks.listUnknown')}
                </Alert>
              )}
              {preview.list.sameNameExists && (
                <Alert color='warning' size='sm'>
                  {t('googleTasks.listSameName', { list: preview.list.title })}
                </Alert>
              )}
              {preview.listError && (
                <Alert color='danger' size='sm'>
                  {preview.listError}
                </Alert>
              )}

              {groupTasksByDay(preview.tasks).map(group => (
                <Box key={group.day || 'none'}>
                  <Typography level='title-sm' sx={{ mb: 0.5 }}>
                    {group.day
                      ? moment(group.day, 'YYYY-MM-DD').format('dddd D MMMM')
                      : t('googleTasks.noDate')}
                  </Typography>
                  <List size='sm' sx={{ '--ListItem-paddingX': 0 }}>
                    {group.items.map(task => (
                      <ListItem key={task.choreId} sx={{ display: 'block' }}>
                        <Stack
                          direction='row'
                          spacing={1}
                          sx={{ alignItems: 'center', flexWrap: 'wrap' }}
                        >
                          <Typography level='body-sm' fontWeight='md'>
                            {task.title}
                          </Typography>
                          {task.project && (
                            <Chip size='sm' variant='soft'>
                              {task.project}
                            </Chip>
                          )}
                          {task.recurring && (
                            <Chip size='sm' variant='outlined'>
                              {t('googleTasks.recurring')}
                            </Chip>
                          )}
                        </Stack>
                        <Typography
                          level='body-xs'
                          textColor='text.tertiary'
                          sx={{
                            whiteSpace: 'pre-line',
                            wordBreak: 'break-word',
                          }}
                        >
                          {task.notes}
                        </Typography>
                      </ListItem>
                    ))}
                  </List>
                </Box>
              ))}

              {preview.excluded.length > 0 && (
                <Box>
                  <Typography level='title-sm' sx={{ mb: 0.5 }}>
                    {t('googleTasks.excludedTitle')}
                  </Typography>
                  {groupExcluded(preview.excluded).map(group => (
                    <Box key={group.reason} sx={{ mb: 1 }}>
                      <Typography level='body-sm' fontWeight='md'>
                        {t(`googleTasks.reasons.${group.reason}`, {
                          defaultValue: group.reason,
                        })}{' '}
                        ({group.items.length})
                      </Typography>
                      <Typography level='body-xs' textColor='text.tertiary'>
                        {group.items.map(item => item.name).join(' · ')}
                      </Typography>
                    </Box>
                  ))}
                </Box>
              )}
              {status.settings.projectIds.length > 0 && (
                <Typography level='body-xs' textColor='text.tertiary'>
                  {t('googleTasks.onlyProjects', {
                    projects: status.settings.projectIds
                      .map(projectName)
                      .join(', '),
                  })}
                </Typography>
              )}
            </Stack>
          )}
        </SettingsSection>
      </Stack>
      <ConfirmationModal config={confirm} />
    </SettingsLayout>
  )
}

export default GoogleTasksSettings
