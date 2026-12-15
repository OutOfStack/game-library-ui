import { useQuery } from '@tanstack/react-query'
import config from '../api-clients/endpoints'
import { getRequestConfig } from './request/requestConfig'
import { queryRequest } from './request/baseRequest'
import { IPlatform } from '../types/Platform'

const endpoint = `${config.gamesSvc.domain}${config.gamesSvc.platforms}`

export const usePlatforms = (enabled: boolean) => useQuery({
  queryKey: ['platforms'],
  queryFn: ({ signal }) => queryRequest<IPlatform[]>(endpoint, { ...getRequestConfig, signal }),
  staleTime: Infinity,
  enabled
})

