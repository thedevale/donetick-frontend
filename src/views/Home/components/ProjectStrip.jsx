import { Box, Sheet, Typography } from '@mui/joy'
import moment from 'moment'
import PropTypes from 'prop-types'
import { useTranslation } from 'react-i18next'
import { useNavigate } from 'react-router-dom'

import { useResponsiveQuery } from '../../../hooks/useResponsiveQuery'
import { getIconComponent } from '../../../utils/ProjectIcons'
import { ProjectAccessIcon } from '../../Projects/ProjectVisibilityField'
import { DEFAULT_PROJECT_ID } from '../useHomeSummary'

// fork alexdev: every project with open tasks. Past these, the header links to
// the full set.
const GRID_LIMIT = 12

/**
 * One card per project: how many tasks are open and in progress, and what is
 * due first. Two per row on a phone, one under the other beside the tasks on
 * a wide screen.
 */
const ProjectStrip = ({ projects }) => {
  // The default project is unnamed everywhere it is synthesized, so its label
  // comes from the same string the task list and the project picker use.
  const { t } = useTranslation(['common', 'chores'])
  const navigate = useNavigate()
  const isDesktop = useResponsiveQuery('aboveMobile')

  const openText = project =>
    [
      t('home.projects.open', { count: project.open }),
      project.inProgress > 0 &&
        t('home.projects.inProgress', { count: project.inProgress }),
    ]
      .filter(Boolean)
      .join(' · ')
  const dueText = project => {
    if (project.late > 0)
      return t('home.projects.late', { count: project.late })
    if (!project.nextDue) return t('home.projects.noDue')
    const due = moment(project.nextDue)
    const today = moment().startOf('day')
    if (due.isSame(today, 'day')) return t('home.projects.dueToday')
    if (due.isSame(today.add(1, 'day'), 'day'))
      return t('home.projects.dueTomorrow')
    return t('home.projects.nextDue', {
      date: due.format(
        due.isSame(moment(), 'year') ? 'ddd D MMM' : 'D MMM YYYY',
      ),
    })
  }

  return (
    <Box
      sx={{
        display: 'grid',
        gap: 1,
        gridTemplateColumns: isDesktop
          ? 'minmax(0, 1fr)' // fork alexdev: beside the tasks on wide screens.
          : '1fr 1fr',
      }}
    >
      {projects.slice(0, GRID_LIMIT).map(project => {
        const Icon = getIconComponent(project.icon)
        return (
          <Sheet
            key={project.id}
            component='button'
            type='button'
            variant='soft'
            color='neutral'
            onClick={() => navigate(`/chores?project=${project.id}`)}
            sx={{
              alignItems: 'center',
              // Sheet renders a real <button> here, so the user-agent border
              // has to be cleared or it draws over the soft surface.
              border: 'none',
              borderRadius: 'lg',
              columnGap: 1.25,
              cursor: 'pointer',
              display: 'grid',
              font: 'inherit',
              gridTemplateColumns: '28px minmax(0, 1fr)',
              px: 1.25,
              py: 1,
              textAlign: 'start',
              transition:
                'background-color 160ms cubic-bezier(0.22, 1, 0.36, 1)',
              '&:focus-visible': {
                outline: '2px solid',
                outlineColor: 'primary.solidBg',
                outlineOffset: 2,
              },
            }}
          >
            <Box
              sx={{
                alignItems: 'center',
                bgcolor: 'background.surface',
                borderRadius: 'sm',
                display: 'flex',
                gridRow: 'span 2',
                height: 28,
                justifyContent: 'center',
                width: 28,
              }}
            >
              <Icon sx={{ color: 'primary.plainColor', fontSize: 16 }} />
            </Box>
            {/* Explicit, because a soft Sheet passes neutral.softColor down and
                would leave the name dimmer than the count under it. */}
            <Typography
              level='body-xs'
              fontWeight={600}
              noWrap
              textColor='text.primary'
              sx={{ fontSize: 13, width: '100%' }}
            >
              {project.id === DEFAULT_PROJECT_ID && !project.name
                ? t('chores:toolbar.defaultProject')
                : project.name}
              <ProjectAccessIcon
                project={project}
                sx={{ fontSize: 12, ml: 0.5, verticalAlign: 'text-bottom' }}
              />
            </Typography>
            {/* noWrap, because a second line here would make this cell taller
                than the one beside it and the whole grid row with it. */}
            <Box
              sx={{
                columnGap: 1,
                display: 'flex',
                flexDirection: isDesktop ? 'row' : 'column',
                justifyContent: 'space-between',
                minWidth: 0,
                width: '100%',
              }}
            >
              <Typography
                level='body-xs'
                noWrap
                textColor='text.secondary'
                sx={{ fontVariantNumeric: 'tabular-nums' }}
              >
                {openText(project)}
              </Typography>
              <Typography
                level='body-xs'
                noWrap
                textColor={
                  project.late > 0 ? 'danger.plainColor' : 'text.secondary'
                }
              >
                {dueText(project)}
              </Typography>
            </Box>
          </Sheet>
        )
      })}
    </Box>
  )
}

ProjectStrip.propTypes = {
  projects: PropTypes.array.isRequired,
}

export default ProjectStrip
