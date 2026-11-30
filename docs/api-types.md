# Client: Generated API types + OPTIONS from the server

## Goal
`werma-app-client` no longer mirrors the server types by hand.
- **Types**: generated from `GET /openapi.json` of the running `werma-app-server`
  (Nest Swagger + zod-openapi). Generator: `openapi-typescript`.
- **API calls**: typed with `openapi-fetch`. Paths, bodies and responses are checked by the compiler.
- **Colors/modes**: loaded at runtime via `OPTIONS /signal-tower`, no constant lists in the client.
- **UI labels** (German texts) stay in the client. A new color or mode on the server becomes a compile error until it has a label.

## Server endpoints (reference)
| Method  | Path                   | Request                | Response                                        |
|---------|------------------------|------------------------|-------------------------------------------------|
| GET     | `/signal-tower`        | –                      | 200 `SignalTowerState`                          |
| POST    | `/signal-tower`        | `Changes` (JSON)       | 201 `SignalTowerState`, 400/502 `ErrorResponse` |
| OPTIONS | `/signal-tower`        | –                      | 200 `SignalTowerOptions` (`{ colors, modes }`)  |
| GET     | `/signal-tower/events` | –                      | 200 `text/event-stream`, each `data` = `SignalTowerState` |
| GET     | `/openapi.json`        | –                      | OpenAPI document (Swagger UI at `/api`)         |

`ErrorResponse` = `{ statusCode: number, message: string | string[], error?: string }` (Nest error body).

## Steps

### 1. Dependencies and generator
```sh
pnpm add openapi-fetch
pnpm add -D openapi-typescript
```
Add this script to `package.json`:
```json
"gen:api": "openapi-typescript ${WERMA_API_URL:-http://localhost:3000}/openapi.json -o app/lib/api.d.ts"
```
- It uses the same variable as the app (`WERMA_API_URL`).
- The server must be running, without hardware if needed: `SERIAL_PORT=simulator pnpm start` in `werma-app-server`.
- **Commit `app/lib/api.d.ts`.** That way `typecheck`, `build` and the Docker build work without a server.

### 2. `app/lib/signal-tower.ts`: types and labels
- Derive the types from `components["schemas"]`:
  ```ts
  import type { components } from "./api";
  type Schemas = components["schemas"];
  export type Color = Schemas["Color"];
  export type Mode = Schemas["Mode"];
  export type SignalTowerState = Schemas["SignalTowerState"];
  export type Changes = Schemas["Changes"];
  export type SignalTowerOptions = Schemas["SignalTowerOptions"];
  ```
- Remove the mirrored `COLORS`, `MODES` and the hand-written types.
- Keep `COLOR_LABELS: Record<Color, string>` and `MODE_LABELS: Record<Mode, string>`.

### 3. `app/lib/signal-tower.server.ts`: API client
- `const api = createClient<paths>({ baseUrl: API_URL })`, where `API_URL` comes from `WERMA_API_URL` as before.
- A helper `unwrap({ data, error, response })` returns `data`. Otherwise it throws with `error.message`
  (string or joined array) or with `status statusText`.
- Functions:
  - `getState()` → `api.GET("/signal-tower")`
  - `getOptions()` → `api.OPTIONS("/signal-tower")` (**new**)
  - `update(changes)` → `api.POST("/signal-tower", { body: changes })`
  - `openEvents(signal)` → `api.GET("/signal-tower/events", { parseAs: "stream", signal, headers: { Accept: "text/event-stream" } })`
- `changesFromForm(form, { colors, modes })` takes the loaded options and only accepts known colors and modes.

### 4. `app/routes/home.tsx`: use the options
- `loader`: `Promise.all([getState(), getOptions()])` → `{ state, options, error }`.
  If the server is offline: `{ state: null, options: null, error }`.
- `action`: load `request.formData()` and `getOptions()` in parallel, then `update(changesFromForm(form, options))`.
- Component:
  - `const { colors, modes } = loaderData.options ?? { colors: [], modes: [] }`
  - `Tower`, the optimistic display, the mode buttons and "Alle ausschalten" iterate over
    `colors` and `modes` instead of over constants. `Tower` gets `colors` as a prop.
- Edge case: the server was offline when the page loaded and is reachable again via SSE. Then load the options:
  ```ts
  const revalidator = useRevalidator();
  const missingOptions = !loaderData.options;
  useEffect(() => {
    if (live.connection === "connected" && missingOptions) void revalidator.revalidate();
  }, [live.connection, missingOptions]);
  ```

### 5. Unchanged
`app/lib/use-signal-tower-events.ts` and `app/routes/events.ts` (SSE proxy): only the type import comes from `signal-tower.ts` again.

## Workflow when the API changes
1. Change the schema or controller in the server.
2. Start the server, then run `pnpm gen:api` in the client.
3. Run `pnpm typecheck` and fix any errors (e.g. missing labels).
4. Commit `api.d.ts` together with the client changes.

## Verification
- Run `pnpm gen:api && pnpm typecheck` against a running server with the simulator.
- **Counter-check**: rename a mode in the OpenAPI document and regenerate the types.
  `typecheck` must then fail at `MODE_LABELS`.
- Run `WERMA_API_URL=http://localhost:3000 pnpm dev` and check:
  - The page shows colors and modes from OPTIONS.
  - A button sets the lamp (POST via action).
  - Changes show up live (SSE via `/events`).
  - Server stopped and restarted: the status goes from "Getrennt" back to "Verbunden", and the buttons appear.
