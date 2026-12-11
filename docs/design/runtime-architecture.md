# Dokploy runtime architecture

Both the [self-hosted](../../Dockerfile) and [Cloud](../../Dockerfile.cloud) images build `apps/dokploy`. The React dashboard uses TanStack Start and Vite; a custom Node HTTP server serves the dashboard, auth, API, webhooks, and WebSocket endpoints. `apps/dokploy-next` is a separate workspace app and neither image builds it.

For resolved versions, dependency ownership, and lifecycle findings, see the [technology stack audit](../audits/2026-12-08-tech-stack-audit.md).

| Component | Role | Where it runs |
| --- | --- | --- |
| [`apps/dokploy`](../../apps/dokploy/server/server.ts) | Dashboard, auth, tRPC, OpenAPI REST, webhooks, and WebSockets | Main application, self-hosted and Cloud. Defaults to `0.0.0.0:3000`. |
| [`packages/server`](../../packages/server/package.json) | Shared provisioning, database, and domain logic | Imported by workspace apps; not a separate process. PostgreSQL stores platform state. |
| [In-memory deployment queue](../../apps/dokploy/server/queues/queueSetup.ts) | Queues local deployment work | In the main server in non-Cloud mode. This queue does not require Redis or persist pending jobs across restarts. |
| [`apps/api`](../../apps/api/src/index.ts) | Cloud deployment, cancellation, and job status via Inngest | Internal service reached by the Cloud main app via `SERVER_URL` and a service API key. This is not the public REST API. |
| [`apps/schedules`](../../apps/schedules/src/index.ts) | Cloud schedule and backup jobs | Internal service at `JOBS_URL` using BullMQ backed by `REDIS_URL`. Production self-hosted mode runs schedules and volume backup jobs in the main process. |
| [`apps/monitoring`](../../apps/monitoring/main.go) | Historical host/container metrics | Optional Go collector, default port `3001`, with a separate SQLite database. Non-Cloud live Docker stats have their own WebSocket path. |

## Request and deployment paths

- The dashboard uses `/api/trpc`. The [tRPC handler](../../apps/dokploy/server/routes/trpc.ts) and [public REST handler](../../apps/dokploy/server/routes/openapi.ts) share the same application router. Auth and deployment webhooks have separate routes and authentication checks. See [API contracts](../integration/README.md#api-contracts).
- `DOKPLOY_HEADLESS=true` disables the web UI, not the API or applicable WebSockets. It does not change which app is running or remove the need to secure the management network.
- Workload deployment uses Docker to build or pull images and start workloads. Traefik provides ingress; in standard self-hosting, the installer provisions Docker Swarm and its network. The setup and runtime boundaries are described in the [deployment guide](../deployment/setup-and-release.md).
- The main development entrypoint loads the Node server through Vite middleware with HMR. Production builds `dist/` (UI) and `dist-server/` (Node bundle). The default image runs a PostgreSQL reachability check, then migrations, then the server. The Cloud image runs `pnpm start`, which invokes migrations and the server without a separate wait step. See the [audit](../audits/2026-12-08-application-audit.md) for failure propagation gaps.
