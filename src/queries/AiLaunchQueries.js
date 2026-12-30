// fork alexdev: which projects work in Claude Code and the kinds of work, from
// the server settings. Without an answer (old server, offline) every task
// simply opens a chat and has no kind.
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'

import { GetAiLaunchSettings, SetWorkType } from '../utils/Fetcher'
import { setWorkTypeSettings } from '../utils/WorkTypes'

export const useAiLaunchSettings = () => {
  const query = useQuery({
    queryKey: ['aiLaunchSettings'],
    queryFn: async () => {
      const response = await GetAiLaunchSettings()
      if (!response?.ok) return null
      return (await response.json()).res
    },
    refetchOnWindowFocus: false,
    retry: false,
    staleTime: 60 * 60 * 1000,
  })
  // Before the caller filters anything with them in this same render.
  if (query.data) setWorkTypeSettings(query.data)
  return query
}

export const useSetWorkType = () => {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async ({ choreId, type }) => {
      const response = await SetWorkType(choreId, type)
      const data = await response.json()
      if (!response.ok) throw new Error(data?.error)
      return data.res
    },
    onSuccess: async (patch, { choreId }) => {
      const id = String(choreId)
      // The first use of a kind creates its label: without its id the task
      // would look as if it had no kind.
      await queryClient.refetchQueries({ queryKey: ['aiLaunchSettings'] })
      queryClient.setQueriesData({ queryKey: ['chores'] }, data =>
        data?.res
          ? {
              ...data,
              res: data.res.map(chore =>
                String(chore.id) === id ? { ...chore, ...patch } : chore,
              ),
            }
          : data,
      )
      queryClient.setQueryData(['chore', id], data =>
        data?.res ? { ...data, res: { ...data.res, ...patch } } : data,
      )
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['chore', id] }),
        queryClient.invalidateQueries({ queryKey: ['chores'] }),
        queryClient.invalidateQueries({ queryKey: ['labels'] }),
      ])
    },
  })
}
