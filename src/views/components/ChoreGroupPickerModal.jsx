// fork alexdev: "Move to a group". Moving a chore only changes its group:
// dates, history, source and completion stay as they are.
import { Add, Check, Workspaces } from '@mui/icons-material'
import {
  Box,
  Input,
  List,
  ListItem,
  ListItemButton,
  ListItemContent,
  ListItemDecorator,
  Typography,
} from '@mui/joy'
import { useEffect, useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'

import ModalActions from '../../components/common/ModalActions'
import { useResponsiveModal } from '../../hooks/useResponsiveModal'
import {
  useAssignChoreGroup,
  useChoreGroups,
  useCreateChoreGroup,
} from '../../queries/ChoreGroupQueries'
import { useNotification } from '../../service/NotificationProvider'
import { registerChoreGroupPicker } from '../../utils/ChoreGroupPicker'

const NEW_GROUP = 'new'
const NO_GROUP = 0

const ChoreGroupPickerModal = () => {
  const { t } = useTranslation('chores')
  const { ResponsiveModal } = useResponsiveModal()
  const { showError, showSuccess } = useNotification()
  const [request, setRequest] = useState(null)
  const [choice, setChoice] = useState(null)
  const [newName, setNewName] = useState('')
  const { data: groups = [] } = useChoreGroups(Boolean(request))
  const assign = useAssignChoreGroup()
  const create = useCreateChoreGroup()

  useEffect(
    () =>
      registerChoreGroupPicker(next => {
        setRequest(next)
        setChoice(next.currentGroupId ?? null)
        setNewName('')
      }),
    [],
  )

  const sorted = useMemo(
    () =>
      [...groups].sort(
        (a, b) => a.position - b.position || a.name.localeCompare(b.name),
      ),
    [groups],
  )

  const close = () => setRequest(null)
  const busy = assign.isPending || create.isPending
  const canSave =
    choice !== null &&
    (choice !== NEW_GROUP || newName.trim().length > 0) &&
    !busy

  const save = async () => {
    if (!request || !canSave) return
    try {
      let groupId = choice
      if (choice === NEW_GROUP) {
        const created = await create.mutateAsync({ name: newName.trim() })
        groupId = created?.res?.id
        if (!groupId) throw new Error(t('groups.createFailed'))
      }
      await assign.mutateAsync({ choreIds: request.choreIds, groupId })
      showSuccess({
        title:
          groupId === NO_GROUP
            ? t('groups.removedTitle')
            : t('groups.movedTitle'),
        message: t('groups.movedMessage', { count: request.choreIds.length }),
      })
      close()
    } catch (error) {
      showError({
        title: t('groups.moveFailed'),
        message: error?.message || t('groups.moveFailed'),
      })
    }
  }

  const option = (value, label, icon, hint) => (
    <ListItem key={String(value)}>
      <ListItemButton
        selected={choice === value}
        onClick={() => setChoice(value)}
        sx={{ minHeight: 48, borderRadius: 'sm' }}
      >
        <ListItemDecorator>{icon}</ListItemDecorator>
        <ListItemContent>
          <Typography level='title-sm'>{label}</Typography>
          {hint && (
            <Typography level='body-xs' textColor='text.tertiary'>
              {hint}
            </Typography>
          )}
        </ListItemContent>
        {choice === value && <Check color='primary' />}
      </ListItemButton>
    </ListItem>
  )

  return (
    <ResponsiveModal
      open={Boolean(request)}
      onClose={close}
      size='sm'
      title={t('groups.moveTitle', { count: request?.choreIds.length ?? 1 })}
      footer={
        <ModalActions
          stackOnMobile
          secondary={{ label: t('groups.cancel'), onClick: close }}
          primary={{
            label: t('groups.move'),
            onClick: save,
            disabled: !canSave,
            loading: busy,
          }}
        />
      }
    >
      <Typography level='body-sm' sx={{ mb: 1 }}>
        {t('groups.moveHint')}
      </Typography>
      <List sx={{ '--List-gap': '4px', maxHeight: '50vh', overflowY: 'auto' }}>
        {sorted.map(group =>
          option(
            group.id,
            group.name,
            <Workspaces />,
            t('groups.counts', {
              open: group.open ?? 0,
              completed: group.completed ?? 0,
            }),
          ),
        )}
        {option(NEW_GROUP, t('groups.newGroup'), <Add />)}
        {option(NO_GROUP, t('groups.noGroup'), <Box sx={{ width: 24 }} />)}
      </List>
      {choice === NEW_GROUP && (
        <Input
          autoFocus
          sx={{ mt: 1 }}
          placeholder={t('groups.newGroupPlaceholder')}
          value={newName}
          slotProps={{ input: { maxLength: 120 } }}
          onChange={event => setNewName(event.target.value)}
          onKeyDown={event => {
            if (event.key === 'Enter') save()
          }}
        />
      )}
    </ResponsiveModal>
  )
}

export default ChoreGroupPickerModal
