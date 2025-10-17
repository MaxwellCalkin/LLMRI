import { useQuery } from '@tanstack/react-query'
import { fetchSupportedModels } from '../api/client'

export function useModelList() {
  return useQuery({
    queryKey: ['models'],
    queryFn: fetchSupportedModels,
    staleTime: 1000 * 60 * 5,
  })
}
