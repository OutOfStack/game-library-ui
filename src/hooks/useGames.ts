import { useQueryClient } from '@tanstack/react-query'
import config from '../api-clients/endpoints'
import { authorizedRequestConfig, getRequestConfig } from './request/requestConfig'
import { baseRequest, noContentRequest, queryRequest, throwRequestError } from './request/baseRequest'
import { IGamesFilter, ICreateGame, IGameDetails, IGameResponse, IGames, IUpdateGame, IUploadImagesResponse } from '../types/Game'
import { ICreateRating } from '../types/Rating'
import { useAuth } from './useAuth'

export const useGames = () => {
  const endpoint = `${config.gamesSvc.domain}${config.gamesSvc.games}`

  const { getAccessToken, requireAccessToken, notAuthenticatedMsg } = useAuth()
  const queryClient = useQueryClient()

  const refreshGames = (alsoRefresh: 'ratings' | 'top') =>
    Promise.all(['games', 'game', alsoRefresh].map(async key => {
      const filter = { queryKey: [key] }
      // Invalidation alone reuses an in-flight first read that may predate the write.
      await queryClient.cancelQueries(filter)
      await queryClient.invalidateQueries(filter)
    }))

  const fetchPage = (filter: IGamesFilter, pageSize: number, page: number, signal: AbortSignal) => {
    let url = `${endpoint}?pageSize=${pageSize}&page=${page}&orderBy=${filter.orderBy}&name=${encodeURIComponent(filter.name)}`
    if (filter.genre !== 0) {
      url += `&genre=${filter.genre}`
    }
    if (filter.developer !== 0) {
      url += `&developer=${filter.developer}`
    }
    if (filter.publisher !== 0) {
      url += `&publisher=${filter.publisher}`
    }
    return queryRequest<IGames>(url, { ...getRequestConfig, signal })
  }

  const fetchById = (id: number, signal: AbortSignal) => {
    return queryRequest<IGameDetails>(`${endpoint}/${id}`, { ...getRequestConfig, signal })
  }

  const create = async (data: ICreateGame) => {
    const token = await requireAccessToken()
    return queryRequest<IGameResponse>(endpoint, authorizedRequestConfig('POST', token, data))
  }

  const updateById = async (data: IUpdateGame, id: number) => {
    const url = `${endpoint}/${id}`
    const token = await getAccessToken()
    if (!token) {
      return [null, notAuthenticatedMsg] as [null, string]
    }
    const response = await baseRequest<IGameResponse>(url, authorizedRequestConfig("PUT", token, data))
    return response
  }

  const rate = async (data: ICreateRating, id: number) => {
    const url = `${endpoint}/${id}/rate`
    const token = await requireAccessToken()
    throwRequestError(await noContentRequest(url, authorizedRequestConfig('POST', token, data)))
  }

  const uploadGameImages = async (cover: File, screenshots: File[]) => {
    const url = `${endpoint}/images`
    const token = await requireAccessToken()

    const formData = new FormData()
    if (cover) {
      formData.append('cover', cover)
    }
    screenshots.forEach((screenshot) => {
      formData.append('screenshots', screenshot)
    })

    return queryRequest<IUploadImagesResponse>(url, authorizedRequestConfig('POST', token, formData, null))
  }

  return {
    refreshGames,
    fetchPage,
    fetchById,
    create,
    updateById,
    rate,
    uploadGameImages
  }
}
