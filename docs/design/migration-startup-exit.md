# Migration startup exit

**Design PASS** for [P0-A](../project/plan.md#p0-a--local-redgreen-not-runtime-qualification); **HOLD** implementation acceptance until the fixture spike and recorded red/green runs. This is a source-entrypoint contract, not a runtime qualification.

## Contract and caller

[`migration.ts`](../../apps/dokploy/migration.ts#L9-L19) currently swallows a migration rejection and calls `sql.end()` without awaiting it (twice on success). Once the client is created, use one cleanup path:

- **Success:** migration and cleanup both resolve; log `Migration complete` and exit naturally with status 0.
- **Migration rejection:** log `Migration failed` with the original error, await cleanup, and exit naturally with a nonzero status. Set `process.exitCode`, not `process.exit()`: an immediate exit can cut off cleanup and buffered output.
- **Cleanup:** call and await `sql.end()` exactly once on either branch. If close rejects, report it separately and exit nonzero; do not retry, mask the migration error, or report success.

[`Dockerfile:68`](../../Dockerfile#L68) uses `readiness && migration && exec server`: callers that honor the migration status can proceed on 0 and must stop on nonzero. The launcher stays unchanged; the source test does not observe the bundled command, tini, or an actual server start.

## Subprocess witness and spike

Add the test first. Under the [app Vitest config](../../apps/dokploy/__test__/vitest.config.ts), use ordinary `__test__/process/migration-exit.test.ts`, not `*.real.test.ts`. Spawn `process.execPath` with `--import` pointing to `__test__/process/fixtures/migration-deps.mjs`, then run the actual `apps/dokploy/migration.ts`. In the preload use `node:module` `registerHooks` to intercept only the entrypoint's database imports. Inject migration resolve/reject and make `sql.end()` emit per-call and asynchronous completion markers. No database, sockets, secrets or Docker; the Vitest aliases do not configure the child. Design craft: Node's primary docs on [`--import`](https://nodejs.org/docs/latest-v24.x/api/cli.html#--importmodule), [`module.registerHooks()`](https://nodejs.org/docs/latest-v24.x/api/module.html#moduleregisterhooksoptions), and [natural exit via `process.exitCode`](https://nodejs.org/docs/latest-v24.x/api/process.html#processexitcode).

Capture stdout, stderr, numeric status and signal with a bounded timeout. Require branch-specific output and no signal; a spawn/import error or timeout is a harness failure, not a migration witness. **Designed red:** the injected rejection logs the expected synthetic error but exits 0, failing the nonzero assertion; baseline success also requests close twice. **Green:** rejection logs the same error and exits nonzero; success logs completion and exits 0; both have exactly one close call and completion before exit. Spike native TypeScript loading, hook resolution of the bare imports, and the intended baseline mismatch with the repo-pinned Node and unchanged Vitest setup. Ensure the cleanup witness can distinguish an awaited close from a fire-and-forget close that happens to finish before exit.

## Evidence and limits

Run `pnpm --filter ./apps/dokploy run test --run __test__/process/migration-exit.test.ts` unchanged for red and green. Record Node version, source revisions, command, expected vs. actual child output/status/signal and cleanup observations in the [project proof area](../project/prove/claims/) as a P0-A claim with raw run output. No runs are claimed here. No readiness, setup (A-05), schema, image, or production credit; keep [ISS-0002](../project/issue.md#iss-0002--setup-and-migration-errors-can-be-masked) open pending disposable evidence and separate A-05 triage.
