import { useQuery } from '@tanstack/react-query'
import config from '../api-clients/endpoints'
import { getRequestConfig } from './request/requestConfig'
import { queryRequest } from './request/baseRequest'
import { IGenre } from '../types/Genre'

const endpoint = `${config.gamesSvc.domain}${config.gamesSvc.genres}`

export const useGenres = (enabled: boolean) => useQuery({
  queryKey: ['genres'],
  queryFn: ({ signal }) => queryRequest<IGenre[]>(endpoint, { ...getRequestConfig, signal }),
  staleTime: Infinity,
  enabled
})

export const useTopGenres = () => useQuery({
  queryKey: ['top', 'genres'],
  queryFn: ({ signal }) => queryRequest<IGenre[]>(`${endpoint}/top`, { ...getRequestConfig, signal }),
  staleTime: Infinity
})

