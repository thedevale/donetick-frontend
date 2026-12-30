// fork alexdev: which projects work in Claude Code, from the server settings.
// Without an answer (old server, offline) every task simply opens a chat.
import { useQuery } from '@tanstack/react-query'

import { GetAiLaunchSettings } from '../utils/Fetcher'

export const useAiLaunchSettings = () =>
  useQuery({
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
