import { Capacitor } from '@capacitor/core'
import { useQuery } from '@tanstack/react-query'

import { getVisibleSettings } from '../../constants/settingsSections'
import { useUserProfile } from '../../queries/UserQueries'
import { isCloudInstance } from '../../service/FeedbackService'
import { GetGoogleTasksStatus } from '../../utils/Fetcher'
import { isParentUser } from '../../utils/UserHelpers'

export const useVisibleSettings = () => {
  const { data: userProfile } = useUserProfile()
  const { data: isCloud } = useQuery({
    queryKey: ['settings', 'cloud-instance'],
    queryFn: isCloudInstance,
    staleTime: 5 * 60 * 1000,
  })
  // fork alexdev: the server answers 404 to whoever is not offered Google Tasks.
  const { data: hasGoogleTasks } = useQuery({
    queryKey: ['settings', 'google-tasks-available'],
    queryFn: async () => {
      try {
        return Boolean((await GetGoogleTasksStatus())?.ok)
      } catch {
        return false
      }
    },
    staleTime: 5 * 60 * 1000,
  })
  return getVisibleSettings({
    hasGoogleTasks,
    isParent: isParentUser(userProfile),
    isNative: Capacitor.isNativePlatform(),
    isCloud,
  })
}
