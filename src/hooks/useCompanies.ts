import { useQuery } from '@tanstack/react-query'
import config from '../api-clients/endpoints'
import { getRequestConfig } from './request/requestConfig'
import { queryRequest } from './request/baseRequest'
import { ICompany } from '../types/Company'

const endpoint = `${config.gamesSvc.domain}${config.gamesSvc.companies}`

export const useTopCompanies = (type: 'dev' | 'pub') => useQuery({
  queryKey: ['top', 'companies', type],
  queryFn: ({ signal }) => queryRequest<ICompany[]>(`${endpoint}/top?type=${type}`, { ...getRequestConfig, signal }),
  staleTime: Infinity
})

