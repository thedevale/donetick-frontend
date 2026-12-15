// fork alexdev: editor for structured task actions (chore.actions): links
// (web pages, AnyType objects) and ChatGPT prompts shown on the task.
import {
  Add,
  ArrowDownward,
  ArrowUpward,
  Delete,
  StarOutline,
  StarRounded,
} from '@mui/icons-material'
import {
  Box,
  Button,
  Card,
  FormControl,
  FormHelperText,
  FormLabel,
  IconButton,
  Input,
  Option,
  Select,
  Textarea,
  Typography,
} from '@mui/joy'
import { useEffect } from 'react'
import { useTranslation } from 'react-i18next'

import {
  ACTION_TYPES,
  MAX_ACTION_LABEL,
  MAX_ACTION_PROMPT,
  MAX_ACTIONS,
  validateActions,
} from '../../utils/ChoreActions'

export default function TaskActionsSection({ actions, onChange, onValidate }) {
  const { t } = useTranslation('chores')
  const errors = validateActions(actions)

  useEffect(() => {
    onValidate?.(errors.length === 0)
  }, [JSON.stringify(errors)]) // eslint-disable-line react-hooks/exhaustive-deps

  const errorFor = (index, ...keys) =>
    errors.find(error => error.index === index && keys.includes(error.key))
  const update = (index, changes) =>
    onChange(
      actions.map((action, i) =>
        i === index ? { ...action, ...changes } : action,
      ),
    )
  const move = (index, delta) => {
    const target = index + delta
    if (target < 0 || target >= actions.length) return
    const next = [...actions]
    ;[next[index], next[target]] = [next[target], next[index]]
    onChange(next)
  }
  const setPrimary = index =>
    onChange(
      actions.map((action, i) => ({
        ...action,
        primary: i === index ? !action.primary : false,
      })),
    )

  return (
    <Box>
      <Typography level='body-sm' mb={1}>
        {t('choreActions.editorHelp')}
      </Typography>
      {actions.map((action, index) => {
        const labelError = errorFor(index, 'labelRequired', 'labelTooLong')
        const urlError = errorFor(index, 'urlInvalid')
        const promptError = errorFor(index, 'promptRequired', 'promptTooLong')
        return (
          <Card
            key={index}
            variant='outlined'
            sx={{ mb: 1, gap: 1 }}
            data-testid='task-action'
          >
            <Box sx={{ display: 'flex', gap: 1, alignItems: 'flex-end' }}>
              <FormControl sx={{ width: 140, flexShrink: 0 }}>
                <FormLabel>{t('choreActions.type')}</FormLabel>
                <Select
                  value={action.type}
                  onChange={(_, value) =>
                    value &&
                    update(index, {
                      type: value,
                      url: value === ACTION_TYPES.link ? action.url || '' : '',
                      prompt:
                        value === ACTION_TYPES.chatgpt
                          ? action.prompt || ''
                          : '',
                    })
                  }
                >
                  <Option value={ACTION_TYPES.link}>
                    {t('choreActions.typeLink')}
                  </Option>
                  <Option value={ACTION_TYPES.chatgpt}>
                    {t('choreActions.typeChatGpt')}
                  </Option>
                </Select>
              </FormControl>
              <FormControl error={Boolean(labelError)} sx={{ flex: 1 }}>
                <FormLabel>{t('choreActions.label')}</FormLabel>
                <Input
                  value={action.label || ''}
                  placeholder={
                    action.type === ACTION_TYPES.chatgpt
                      ? t('choreActions.labelPlaceholderChatGpt')
                      : t('choreActions.labelPlaceholderLink')
                  }
                  slotProps={{ input: { maxLength: MAX_ACTION_LABEL + 10 } }}
                  onChange={event =>
                    update(index, { label: event.target.value })
                  }
                />
              </FormControl>
            </Box>
            {action.type === ACTION_TYPES.chatgpt ? (
              <FormControl error={Boolean(promptError)}>
                <FormLabel>{t('choreActions.prompt')}</FormLabel>
                <Textarea
                  minRows={2}
                  maxRows={8}
                  value={action.prompt || ''}
                  onChange={event =>
                    update(index, { prompt: event.target.value })
                  }
                />
                <FormHelperText>
                  {promptError
                    ? t(`choreActions.errors.${promptError.key}`, {
                        max: MAX_ACTION_PROMPT,
                      })
                    : t('choreActions.promptHelp')}
                </FormHelperText>
              </FormControl>
            ) : (
              <FormControl error={Boolean(urlError)}>
                <FormLabel>{t('choreActions.url')}</FormLabel>
                <Input
                  value={action.url || ''}
                  placeholder='https://… · anytype://object?objectId=…'
                  onChange={event => update(index, { url: event.target.value })}
                />
                <FormHelperText>
                  {urlError
                    ? t('choreActions.errors.urlInvalid')
                    : t('choreActions.urlHelp')}
                </FormHelperText>
              </FormControl>
            )}
            {labelError && (
              <Typography level='body-xs' color='danger'>
                {t(`choreActions.errors.${labelError.key}`, {
                  max: MAX_ACTION_LABEL,
                })}
              </Typography>
            )}
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
              <Button
                size='sm'
                variant={action.primary ? 'soft' : 'plain'}
                color={action.primary ? 'primary' : 'neutral'}
                startDecorator={
                  action.primary ? <StarRounded /> : <StarOutline />
                }
                onClick={() => setPrimary(index)}
                aria-pressed={Boolean(action.primary)}
              >
                {t('choreActions.primary')}
              </Button>
              <Box sx={{ flex: 1 }} />
              <IconButton
                size='sm'
                aria-label={t('choreActions.moveUp')}
                disabled={index === 0}
                onClick={() => move(index, -1)}
              >
                <ArrowUpward />
              </IconButton>
              <IconButton
                size='sm'
                aria-label={t('choreActions.moveDown')}
                disabled={index === actions.length - 1}
                onClick={() => move(index, 1)}
              >
                <ArrowDownward />
              </IconButton>
              <IconButton
                size='sm'
                color='danger'
                aria-label={t('choreActions.remove')}
                onClick={() => onChange(actions.filter((_, i) => i !== index))}
              >
                <Delete />
              </IconButton>
            </Box>
          </Card>
        )
      })}
      {errors.some(error => error.index === -1) && (
        <Typography level='body-sm' color='danger' mb={1}>
          {errors
            .filter(error => error.index === -1)
            .map(error =>
              t(`choreActions.errors.${error.key}`, { max: MAX_ACTIONS }),
            )
            .join(' ')}
        </Typography>
      )}
      <Button
        size='sm'
        variant='outlined'
        startDecorator={<Add />}
        disabled={actions.length >= MAX_ACTIONS}
        onClick={() =>
          onChange([
            ...actions,
            { type: ACTION_TYPES.link, label: '', url: '', prompt: '' },
          ])
        }
      >
        {t('choreActions.add')}
      </Button>
    </Box>
  )
}
