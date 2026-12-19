# Architecture

Game Library UI is a single-page React app for browsing a game catalog, rating games, and (for
publishers) adding them. It talks to two backend services: a games service and an auth service. This
document is a map: where things live and how data moves between them. For commands and conventions,
see AGENTS.md.

Names below are symbols you can search for. File paths are given only where a name alone would be
ambiguous.

## Bird's-eye view

```
URL (?page, orderBy, search, genre, publisher, developer, game)
  │  useGamesNavigation reads it and writes it back
  ▼
Landing ──useQuery──▶ useGames / useTopGenres / useTopCompanies / useUserRatings
  │                        │
  │                        └─▶ queryRequest ─▶ fetch ─▶ games service
  ▼
GameCard grid, facet sidebar, GameDetails dialog
```

Everything on the catalog page derives from the URL plus the TanStack Query cache. There is no global
store.

## Codemap

### Entry and shell
- `src/index.tsx` mounts `App`.
- `App` builds the MUI theme (palette, typography, component overrides, the global focus ring,
  reduced-motion rules, 44px phone touch targets) and the router. It also keeps `meta[name=theme-color]`
  in sync with the theme. Routes are `/` (lazy `Landing`), `/oauth/github/callback`
  (`GitHubCallbackPage`), and a 404.
- `Layout` holds the skip link (to `#games`), then `Header`, `main`, and `Footer`.
- `Header` contains the wordmark, the search field (`SearchField`), the theme toggle, and the account
  controls. The sign-in, sign-up, and email-verification dialogs are lazy, and so is `UserMenu`, which
  loads on first open.

### Catalog page (`Landing`)
- `useGamesNavigation` is the only owner of navigation state. It parses the URL with
  `readNavigation` and exposes handlers (`handleSorting`, `handleCategoryChange`, `clearFilter`,
  `openGame`, `closeGame`, ...) that write the URL back. The search input is debounced into the URL.
  The open game is `?game=id`. `location.state.game` (`IGameHistory`) records how many related games
  were stepped through and whether the catalog entry is behind the dialog in history, so Close can go
  back instead of piling up entries.
- `Landing` turns the navigation into query keys and renders:
  - the sort toggles;
  - the facet sidebar (`FacetGroup`), which becomes labelled pill rows (`MobilePillRow`) on phones;
  - active-filter chips;
  - the card grid with its skeleton, empty, and inline-error states;
  - pagination;
  - the lazy `GameDetails` and `AddGameModal` dialogs.
- `GameCard` is one grid tile. `GameMeta` (rating and year) is shared with related-game cards.
- `GameDetails` is the details dialog. It has a sticky Back/Close bar, media (`Carousel`, trailer),
  facts, store and website links (`describeLink`), the user's rating, and related games. Opening a
  related game pushes a history entry.

### Server state
- `createQueryClient` sets the defaults: 60s `staleTime`, no automatic retry. Mutations run in
  `networkMode: 'always'` with `gcTime: 0`, so an account switch never replays another user's writes.
- Query keys: `['games', filter, pageSize, page]`, `['game', id]`,
  `['ratings', userId, gameIds]`, `['top', 'genres']`, `['top', 'companies', type]`, `['genres']`,
  `['platforms']`.
- After a write, `refreshGames` in `useGames` cancels and then invalidates `games`, `game`, and either
  `ratings` or `top`.
- Service hooks (`useGames`, `useGenres`, `useTopCompanies`, `usePlatforms`, `useUserRatings`) build
  URLs from `endpoints` (`src/api-clients/endpoints.ts`). Request configs come from `requestConfig`.

### Requests (`src/hooks/request`)
- `baseRequest` returns `[data, error]` tuples. The auth hooks and a few older writes still use it.
- `queryRequest` wraps it and throws, for use in queries and mutations. `throwRequestError` turns
  validation responses into readable messages.

### Auth (`useAuth`)
- The JWT access token is stored in localStorage under `gl_user_token`. The refresh token is an
  httpOnly cookie sent to the auth service.
- `refreshToken` is deduplicated: concurrent callers share one in-flight refresh. The session is
  restored from the cookie once per page load.
- `getAccessToken` returns null when signed out. `requireAccessToken` throws.
- Roles (`roles.user`, `roles.publisher`) gate rating and adding games through `hasRole`.
- Sign-in is by password, Google (`GoogleSignInButton`, whose OAuth provider loads with it), or GitHub
  (`githubAuth` plus the callback route).

### Configuration
- Runtime configuration is `window._env_`, generated into `env-config.js` by `env.sh` from `.env`
  locally and from the pod's environment in production. Builds are therefore environment-agnostic:
  the same image serves any backend.

## Invariants

- The URL is the source of truth for catalog navigation. Don't mirror page, sort, filter, search, or the
  open game in component state. Read them from `useGamesNavigation`.
- Components never call `fetch` directly. Requests go through the service hooks and the helpers in
  `src/hooks/request`.
- Server data lives in the query cache. Local state holds only UI state (dialog open, form drafts) and
  documented snapshots.
- Theme-wide rules (focus ring, touch targets, motion) belong in `App`'s theme overrides, not in
  per-component `sx`.

## Known workarounds

- The details endpoint returned `rating: 0` for games no user had rated yet: the games list falls back
  to the scaled IGDB rating, details did not. `Landing` covers it by falling back to the refreshed
  catalog rating, then to the rating captured when a related game was opened (`listRatings`), marked
  with a `ponytail:` comment. The backend fix is on the game-library branch
  `fix/details-rating-fallback`. Once it is deployed, remove `listRatings`, the catalog lookup and the
  test that rates a game while details report 0.

## Testing and delivery

- Tests sit next to their code. `Landing.test.tsx` drives the page through a `MemoryRouter` and a
  stubbed `fetch`, and asserts URL state via an `<output>` element that shows the current location.
- CI (`.github/workflows/main.yml`) type-checks, builds, and tests on several Bun versions. On `main` it
  pushes a Docker image (Bun build, Nginx serving `build/`) to GHCR and applies `.k8s/*.yaml`.
- Deferred work is in `docs/backlog/`, one file per item.
