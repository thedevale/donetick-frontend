// fork alexdev: chore groups.
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'

import {
  AssignChoreGroup,
  CreateChoreGroup,
  DeleteChoreGroup,
  GetChoreGroups,
  UpdateChoreGroup,
} from '../utils/Fetcher'

export const CHORE_GROUPS_KEY = ['choreGroups']

/**
 * The groups of the circle, or [] while offline or on an older server.
 * choresVersion (a short fingerprint of the loaded chores) refreshes the
 * counts when a chore is completed, moved or synced.
 */
export const useChoreGroups = (enabled = true, choresVersion = null) =>
  useQuery({
    queryKey: [...CHORE_GROUPS_KEY, choresVersion],
    placeholderData: previous => previous,
    enabled,
    staleTime: 30 * 1000,
    retry: false,
    queryFn: async () => {
      const response = await GetChoreGroups()
      if (!response?.ok) return []
      const data = await response.json()
      return Array.isArray(data?.res) ? data.res : []
    },
  })

const useRefresh = () => {
  const queryClient = useQueryClient()
  return () => {
    queryClient.invalidateQueries({ queryKey: CHORE_GROUPS_KEY })
    queryClient.invalidateQueries({ queryKey: ['chores'] })
    queryClient.invalidateQueries({ queryKey: ['chore'] })
  }
}

export const useCreateChoreGroup = () => {
  const refresh = useRefresh()
  return useMutation({
    mutationFn: async group => (await CreateChoreGroup(group)).json(),
    onSuccess: refresh,
  })
}

export const useUpdateChoreGroup = () => {
  const refresh = useRefresh()
  return useMutation({
    mutationFn: ({ id, ...changes }) => UpdateChoreGroup(id, changes),
    onSuccess: refresh,
  })
}

export const useDeleteChoreGroup = () => {
  const refresh = useRefresh()
  return useMutation({
    mutationFn: id => DeleteChoreGroup(id),
    onSuccess: refresh,
  })
}

export const useAssignChoreGroup = () => {
  const refresh = useRefresh()
  return useMutation({
    mutationFn: ({ choreIds, groupId }) => AssignChoreGroup(choreIds, groupId),
    onSuccess: refresh,
  })
}
