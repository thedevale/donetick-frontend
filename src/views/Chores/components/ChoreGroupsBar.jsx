// fork alexdev: grouping on or off, and open or close every group at once.
import { UnfoldLess, UnfoldMore, Workspaces } from '@mui/icons-material'
import { Box, Button, Switch, Typography } from '@mui/joy'
import PropTypes from 'prop-types'
import { useTranslation } from 'react-i18next'

const ChoreGroupsBar = ({
  canExpand,
  enabled,
  onCollapseAll,
  onExpandAll,
  onToggleEnabled,
}) => {
  const { t } = useTranslation('chores')
  return (
    <Box
      sx={{
        display: 'flex',
        alignItems: 'center',
        flexWrap: 'wrap',
        gap: 1,
        mb: 1,
        px: 0.5,
      }}
    >
      <Typography
        component='label'
        level='body-sm'
        startDecorator={<Workspaces fontSize='small' />}
        endDecorator={
          <Switch size='sm' checked={enabled} onChange={onToggleEnabled} />
        }
        sx={{ minHeight: 40, cursor: 'pointer' }}
      >
        {t('groups.groupList')}
      </Typography>
      {canExpand && (
        <Box sx={{ display: 'flex', gap: 0.5, ml: 'auto' }}>
          <Button
            size='sm'
            variant='plain'
            color='neutral'
            startDecorator={<UnfoldMore />}
            onClick={onExpandAll}
            sx={{ minHeight: 40 }}
          >
            {t('groups.expandAll')}
          </Button>
          <Button
            size='sm'
            variant='plain'
            color='neutral'
            startDecorator={<UnfoldLess />}
            onClick={onCollapseAll}
            sx={{ minHeight: 40 }}
          >
            {t('groups.collapseAll')}
          </Button>
        </Box>
      )}
    </Box>
  )
}

ChoreGroupsBar.propTypes = {
  canExpand: PropTypes.bool,
  enabled: PropTypes.bool,
  onCollapseAll: PropTypes.func.isRequired,
  onExpandAll: PropTypes.func.isRequired,
  onToggleEnabled: PropTypes.func.isRequired,
}

export default ChoreGroupsBar
