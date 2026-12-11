# Dokploy application audit — 2026-12-08

**Scope:** Static audit of checkout `5c7ae73db315` on `canary`: app entrypoints, deployment and scheduling, API contracts, setup, release workflows, tests, and operator security. The app manifest declares `v0.31.9`; the highest version tag observed locally was `v0.31.8`. Publication and deployed configuration were not checked. This is not a security certification or deployment sign-off.

The root README was updated first. The [runtime map](../design/runtime-architecture.md) distinguishes self-hosted and Cloud responsibilities, and the [deployment guide](../deployment/setup-and-release.md) describes operator checks. No runtime code, infrastructure, or workflows were changed.

## Findings

Priority is a recommendation, not an assigned release commitment. These are source findings, not observed production incidents.

| ID | Priority | Finding and evidence | Recommended verification or remediation |
| --- | --- | --- | --- |
| A-01 | P1 | A rejected database migration is caught and logged without explicitly failing the process. The [migration code](../../apps/dokploy/migration.ts#L9-L19) can return success to [launchers using `&&`](../../Dockerfile#L68), allowing startup on an incompatible schema. [App start](../../apps/dokploy/package.json#L12) uses the same pattern. | Propagate migration failure, close the database connection once, and verify with a disposable migration failure that the launcher never starts the server. |
| A-02 | P1 | The [Dokploy](../../.github/workflows/dokploy.yml#L109-L133) and [monitoring](../../.github/workflows/monitoring.yml#L107-L126) manifest jobs read architecture tags shared across runs. Concurrent runs can make the published manifest refer to artifacts from different commits. No mismatched published image was observed. | Assemble from per-run digests; serialize shared-tag promotion and record the manifest digest and source SHA. |
| A-03 | P1 | Build context exclusions are incomplete. The [default image ignore file](../../Dockerfile.dockerignore) excludes `.env`, not `.env.production` or `.env.*.local`; the [fallback ignore file](../../.dockerignore) for other builds is more limited. The [Cloud Dockerfile](../../Dockerfile.cloud#L8-L10) copies the build context. A secret can reach build infrastructure or intermediate layers even if absent from the final image. | The docs no longer recommend copying production env files before building. Harden all build-context exclusions and verify the set of files sent to the builder. |
| A-04 | P1 | The [production example](../../apps/dokploy/.env.production.example) only sets port and mode. When explicit settings are absent, [database](../../packages/server/src/db/constants.ts#L3-L46) and [auth](../../packages/server/src/lib/auth-secret.ts#L5-L28) code retain legacy fallback values. The [PostgreSQL waiter](../../apps/dokploy/wait-for-postgres.ts#L20-L33) may also log a malformed connection URL. This does not show that managed installations use those fallbacks. | Inject unique runtime secrets, check the existing-install migration path before rotating the auth secret, and redact connection URLs from errors. |
| A-05 | P2 | [Local setup](../../apps/dokploy/setup.ts#L15-L30) catches exceptions without explicitly failing. The [package script](../../apps/dokploy/package.json#L13-L15) follows setup with a fixed five-second wait and then migrations. The default image check for PostgreSQL is reachability, not schema readiness. | Stop on setup error; use a bounded readiness check against the intended database. Verify a fresh setup and an interrupted setup in isolation. |
| A-06 | P2 | [PR CI](../../.github/workflows/pull-request.yml#L10-L29) builds, tests, and typechecks. The [Vitest config](../../apps/dokploy/__test__/vitest.config.ts#L5-L26) excludes the tracked [TSX test](../../apps/dokploy/__test__/components/server-actions-tooltip.test.tsx), requires opt-in for real tests, and [default setup](../../apps/dokploy/__test__/setup.ts#L20-L26) mocks PostgreSQL. The [manual upgrade workflow](../../.github/workflows/upgrade-integration-test.yml) does not assert the running target digest or data preservation. | Fix test discovery and add a disposable PostgreSQL migration check. Validate the candidate digest and preserved data before release promotion. |
| A-07 | P2 | [OpenAPI sync](../../.github/workflows/sync-openapi-docs.yml#L3-L13) responds to changes in routers, services, and schema but not a change limited to the [generator](../../apps/dokploy/scripts/generate-openapi.ts). | Add generator inputs to the trigger or check regenerated output for drift in CI. |
| A-08 | P3 | The [release workflow](../../.github/workflows/dokploy.yml#L159-L178) fetches the installer from a mutable upstream branch before pinning its default image tag. The [server build](../../packages/server/package.json#L20-L26) also rewrites tracked `package.json` exports before compiling. | Pin and verify the installer source; eliminate the tracked manifest rewrite. Until then, reset server exports before local setup. |

## Checks run

| Check | Result |
| --- | --- |
| Workspace metadata | Six package manifests parsed; lockfile importers match. |
| GitHub Actions YAML | All 10 workflow files parsed. No GitHub Actions execution or semantic validation. |
| Public OpenAPI JSON | `openapi.json` declares 3.1.0 with 554 paths and 554 operations. Zero duplicate operation IDs; all 5 distinct local JSON Pointer references resolved. |
| Separate `api-1.json` | Declares 3.0.0 with 83 paths and 111 operations. Zero duplicate operation IDs; all 151 distinct local JSON Pointer references resolved. This does not show route parity or API conformance. |
| Tests inventoried | 241 `.test.ts` files, including 7 `.real.test.ts` files, plus the excluded TSX file noted above. Inventory is not an executed test count. |
| Syntax checks | `node --check apps/dokploy/server/dev.mjs` passed with Node 24.22.0, not the pinned 24.22.1. Five shell entry helpers passed `bash -n`. |

No dependency install, build, typecheck, Vitest or Go suite, Docker startup, upgrade, or restore was run. The pinned pnpm 10.34.9 was not cached and network access was disabled. The Docker CLI did not have a reachable daemon in the selected context.

## Follow-up

- Track code changes for setup and migration status in [ISS-0002](../project/issue.md#iss-0002--setup-and-migration-errors-can-be-masked).
- Track release identity and build-context exposure in the [risk register](../project/risk.md#rsk-002--release-manifest-can-mix-builds-synthesized).
- Follow the [test guide](../test/README.md#verification-boundaries) and [deployment checklist](../deployment/setup-and-release.md#before-and-after-rollout) when a disposable environment is available.
