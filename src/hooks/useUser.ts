import { useQuery } from '@tanstack/react-query'
import config from '../api-clients/endpoints'
import { authorizedRequestConfig } from './request/requestConfig'
import { queryRequest } from './request/baseRequest'
import { useAuth } from './useAuth'
import { IGetUserRatingsResponse } from '../types/Rating'

const endpoint = `${config.gamesSvc.domain}${config.gamesSvc.user}`

export const useUserRatings = (userId: string | undefined, gameIds: number[]) => {
  const { requireAccessToken } = useAuth()

  return useQuery({
    queryKey: ['ratings', userId, gameIds],
    enabled: !!userId && gameIds.length > 0,
    gcTime: 0,
    queryFn: async ({ signal }) => {
      const token = await requireAccessToken()
      return queryRequest<IGetUserRatingsResponse>(`${endpoint}/ratings`, {
        ...authorizedRequestConfig('POST', token, { gameIds }),
        signal
      })
    }
  })
}
