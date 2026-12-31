// fork alexdev: the project of a task, name and colour, in place of the
// assignee, who is named only when it is somebody else.
import { PersonOutline } from '@mui/icons-material'
import { Box } from '@mui/joy'

import { useTaskPlace } from '../../hooks/useTaskPlace'

const ellipsis = {
  overflow: 'hidden',
  textOverflow: 'ellipsis',
  whiteSpace: 'nowrap',
}

const TaskPlace = ({ chore, sx }) => {
  const { assigneeName, project } = useTaskPlace(chore)
  if (!project && !assigneeName) return null

  return (
    <Box
      component='span'
      sx={{
        alignItems: 'center',
        color: 'text.secondary',
        display: 'inline-flex',
        fontSize: 11,
        gap: 0.75,
        lineHeight: 1.4,
        maxWidth: '100%',
        minWidth: 0,
        ...sx,
      }}
    >
      {project && (
        <Box
          component='span'
          title={project.name}
          sx={{
            alignItems: 'center',
            display: 'inline-flex',
            gap: 0.5,
            minWidth: 0,
          }}
        >
          <Box
            component='span'
            aria-hidden
            sx={{
              bgcolor: project.color || 'primary.400',
              borderRadius: '50%',
              flexShrink: 0,
              height: 8,
              width: 8,
            }}
          />
          <Box
            component='span'
            sx={{ ...ellipsis, color: 'text.primary', fontWeight: 500 }}
          >
            {project.name}
          </Box>
        </Box>
      )}
      {assigneeName && (
        <Box
          component='span'
          title={assigneeName}
          sx={{
            alignItems: 'center',
            display: 'inline-flex',
            gap: 0.25,
            minWidth: 0,
          }}
        >
          <PersonOutline sx={{ flexShrink: 0, fontSize: '1.2em' }} />
          <Box component='span' sx={ellipsis}>
            {assigneeName}
          </Box>
        </Box>
      )}
    </Box>
  )
}

export default TaskPlace
