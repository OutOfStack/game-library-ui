import { useEffect, useState } from 'react'
import { NavigateOptions, useLocation, useNavigate, useSearchParams } from 'react-router'

const searchDebounceMs = 300
const defaultOrderBy = "default"
const pageParam = "page"
const orderByParam = "orderBy"
export const searchTextParam = "search"
export const genreParam = "genre"
export const developerParam = "developer"
export const publisherParam = "publisher"
const gameParam = "game"
const filterParams = [searchTextParam, genreParam, developerParam, publisherParam]

const defaultNavigation = {
  pageSize: 24,
  page: 1,
  orderBy: defaultOrderBy,
  searchText: "",
  genre: 0,
  developer: 0,
  publisher: 0
}

interface INavigation {
  pageSize: number
  page: number
  orderBy: string
  searchText: string
  genre: number
  developer: number
  publisher: number
}

// Where the open game sits in this tab's history: related games to step back through,
// and whether the catalog is behind them (it isn't when the page was opened from a shared link)
interface IGameHistory {
  back: number
  catalog: boolean
}

const readNavigation = (searchParams: URLSearchParams): INavigation => {
  const page = parseInt(searchParams.get(pageParam) || "")
  return {
    pageSize: defaultNavigation.pageSize,
    page: page >= defaultNavigation.page ? page : defaultNavigation.page,
    orderBy: searchParams.get(orderByParam) || defaultNavigation.orderBy,
    searchText: searchParams.get(searchTextParam) || defaultNavigation.searchText,
    genre: parseInt(searchParams.get(genreParam) || "") || defaultNavigation.genre,
    developer: parseInt(searchParams.get(developerParam) || "") || defaultNavigation.developer,
    publisher: parseInt(searchParams.get(publisherParam) || "") || defaultNavigation.publisher,
  }
}

export const useGamesNavigation = () => {
  const [searchParams, setSearchParams] = useSearchParams()
  const navigate = useNavigate()
  const gameHistory: IGameHistory = useLocation().state?.game ?? { back: 0, catalog: false }

  // The URL is the only source of truth, so Back and Forward restore the grid and the open game
  const navigation = readNavigation(searchParams)
  const gameId = parseInt(searchParams.get(gameParam) || "") || undefined

  const updateParams = (update: (p: URLSearchParams) => void, options?: NavigateOptions) =>
    setSearchParams(p => {
      update(p)
      return p
    }, options)

  // the field shows every keystroke; the URL (and so the fetch) gets the settled text
  const [searchInput, setSearchInput] = useState(navigation.searchText)
  const [urlSearch, setUrlSearch] = useState(navigation.searchText)
  const [submittedSearch, setSubmittedSearch] = useState<string | null>(null)
  if (urlSearch !== navigation.searchText) {
    setUrlSearch(navigation.searchText)
    setSubmittedSearch(null)
    // the URL changed under the field (Back, Forward, a clear button); our own commit landing late
    // must not undo keystrokes typed while it was in flight
    if (navigation.searchText !== submittedSearch && searchInput.trim() !== navigation.searchText) setSearchInput(navigation.searchText)
  }

  useEffect(() => {
    const text = searchInput.trim()
    // an open game's history entry carries the dialog state, so the search waits for the dialog to close
    if (text === navigation.searchText || gameId) return
    // commit text and page reset together, so no fetch pairs the new page with the old text
    const timer = setTimeout(() => {
      setSubmittedSearch(text)
      updateParams(p => {
        p.delete(pageParam)
        if (text) {
          p.set(searchTextParam, text)
        } else {
          p.delete(searchTextParam)
        }
      })
    }, searchDebounceMs)
    return () => clearTimeout(timer)
  }, [searchInput, navigation.searchText, gameId, setSearchParams])

  const pagesCount = (count: number) => Math.ceil(count / navigation.pageSize)

  const handleSorting = (event: React.MouseEvent<HTMLElement>, orderBy: string | null) => {
    if (orderBy) {
      updateParams(p => {
        p.delete(pageParam)
        if (orderBy === defaultOrderBy) {
          p.delete(orderByParam)
        } else {
          p.set(orderByParam, orderBy)
        }
      })
    }
  }

  const handleSearchTextChange = (e: React.ChangeEvent<HTMLTextAreaElement | HTMLInputElement>) =>
    setSearchInput(e.target.value)

  const handleCategoryChange = (type: "genre" | "publisher" | "developer", id: number) =>
    updateParams(p => {
      p.delete(pageParam)
      if (id && id !== navigation[type]) {
        p.set(type, id.toString())
      } else {
        p.delete(type)
      }
    })

  const clearFilter = (param: string) => {
    if (param === searchTextParam) setSearchInput('')
    updateParams(p => {
      p.delete(pageParam)
      p.delete(param)
    })
  }

  const clearFilters = () => {
    setSearchInput('')
    updateParams(p => [pageParam, ...filterParams].forEach(param => p.delete(param)))
  }

  const handleNavigation = (page: number = defaultNavigation.page) =>
    updateParams(p => p.set(pageParam, page.toString()))

  const resetToFirstPage = () => updateParams(p => p.delete(pageParam), { replace: true })

  const openGame = (id: number, related: boolean) => updateParams(p => p.set(gameParam, id.toString()), {
    state: { game: related ? { ...gameHistory, back: gameHistory.back + 1 } : { back: 0, catalog: true } }
  })

  const dropGame = () => updateParams(p => p.delete(gameParam), { replace: true })

  // return to the catalog entry the dialog was opened from, so Forward can reopen it
  const closeGame = () => gameHistory.catalog ? navigate(-(gameHistory.back + 1)) : dropGame()

  const gameBack = () => navigate(-1)

  // a game that failed to load leaves the dialog where it was
  const undoGame = () => gameHistory.catalog || gameHistory.back ? navigate(-1) : dropGame()

  return {
    navigation,
    searchInput,
    pagesCount,
    handleSorting,
    handleSearchTextChange,
    handleCategoryChange,
    clearFilter,
    clearFilters,
    handleNavigation,
    resetToFirstPage,
    gameId,
    canGoBackInGame: gameHistory.back > 0,
    openGame,
    closeGame,
    gameBack,
    undoGame
  }
}
