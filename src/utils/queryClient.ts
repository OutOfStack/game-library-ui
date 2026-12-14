import { QueryClient } from '@tanstack/react-query'

export const createQueryClient = () => new QueryClient({
  defaultOptions: {
    queries: { staleTime: 60_000, retry: false },
    // Don't queue a signed-in user's changes for replay after an account switch.
    mutations: { networkMode: 'always', gcTime: 0 }
  }
})
