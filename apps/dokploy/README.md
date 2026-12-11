# Dokploy on TanStack Start

This is the main Dokploy application built by the self-hosted and Cloud images. TanStack Start renders routes in `src/routes`; a custom Node HTTP server handles auth, tRPC, public REST, webhooks, and WebSockets. See the [runtime map](../../docs/design/runtime-architecture.md) for workspace and deployment boundaries.

## Commands

```bash
pnpm dev     # API, websockets and the UI with HMR on http://localhost:3000
pnpm build   # vite build (dist/) + esbuild server (dist-server/)
pnpm start   # run migrations, then launch the production server on port 3000 by default
```

## How it works

- `src/routes/dashboard/route.tsx` is the dashboard layout route. It checks the session in `beforeLoad` and renders `DashboardLayout` around the child routes. It has `ssr: false`: the server only sends the document shell for dashboard pages, and the guards and loaders run in the browser.
- Each route replaces `getServerSideProps` this way:
  - `beforeLoad` handles redirects (session, permissions, cloud-only pages).
  - `loader` prefetches tRPC queries through `context.trpc` (`createTRPCQueryUtils`), which shares the cache with the `api.*.useQuery()` hooks.
  - `@tanstack/react-router-ssr-query` dehydrates that cache to the client after SSR (public pages).
- Titles come from each route's `head()`. `pageTitle()` appends the whitelabel app name.
- Route files never import server code. Server-only logic is reached through tRPC. The public pages are server-rendered. The API and the SSR handler share a process, so SSR calls the tRPC router directly (`globalThis.__DOKPLOY_SSR_API`, set by `server/server.ts`).
- Search params a page reads must be declared in its route's `validateSearch`. TanStack parses them as JSON, so `?success=true` arrives as a boolean, not a string.
- [`server/server.ts`](server/server.ts) dispatches the handlers in `server/routes`, registers WebSockets, and renders the UI outside headless mode. Production non-Cloud mode also initializes schedules and volume backup jobs.

## Notes

- Dev and production are a single process on :3000. In dev, `server/server.ts` runs Vite in middleware mode for the UI and HMR.
- See the [deployment guide](../../docs/deployment/setup-and-release.md) for production startup and verification. A successful HTTP health check does not prove migrations succeeded.

## Headless

`DOKPLOY_HEADLESS=true` disables the web UI without disabling API or applicable WebSocket endpoints. Keep the service on a restricted network while creating the first owner. From that network, use the same API call as `/register`:

```bash
curl -X POST http://localhost:3000/api/auth/sign-up/email \
  -H 'content-type: application/json' \
  -d '{"email":"admin@example.com","password":"…","name":"Admin","lastName":"User"}'
```

Email links (invitations, password reset) and the GitHub/GitLab/Gitea OAuth callbacks still point at UI pages.
