# Internal Cloud deployment service

This Hono service queues Cloud deployments through Inngest. It does not serve the main application's public REST API, and standard self-hosted installs do not require it. See the [runtime map](../../docs/design/runtime-architecture.md).

From the workspace root, install dependencies with `pnpm install --frozen-lockfile`. Use the [example settings](.env.example) as a starting point for a local `.env` in this directory. Set `API_KEY` to a local-only secret; authenticated requests are rejected if the service key is not configured.

```bash
pnpm --filter @dokploy/api run dev
```

The dev server listens on port `4000`. In production the entrypoint defaults to `3000` unless `PORT` is set.

## Inngest

This service uses Inngest to queue deployments. Run the local dev server in a separate terminal:

```bash
pnpm --filter @dokploy/api run dev:inngest
```

It syncs with the app at `http://localhost:4000/api/inngest` and serves its dashboard at `http://localhost:8288`.
