import { useTranslation } from 'react-i18next'

import { useImpersonateUser } from '../contexts/ImpersonateUserContext'
import { useCircleMembers, useUserProfile } from '../queries/UserQueries'
import { taskPlace } from '../utils/TaskPlace'
import { useProjects } from '../views/Projects/ProjectQueries'

/** fork alexdev: the project of a task and the name of who else has it. */
export const useTaskPlace = chore => {
  const { t } = useTranslation('chores')
  const { data: projects } = useProjects()
  const { data: members } = useCircleMembers()
  const { data: user } = useUserProfile()
  const { impersonatedUser } = useImpersonateUser()
  const { anyone, assignee, project } = taskPlace(chore, {
    members: members?.res,
    projects,
    userId: impersonatedUser?.userId || user?.id,
  })
  return {
    assigneeName: anyone ? t('assignee.anyone') : assignee?.displayName || null,
    project,
  }
}
