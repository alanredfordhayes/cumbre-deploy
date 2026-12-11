# Setup, release, and recovery checks

## Local development

Use the Node and pnpm versions pinned in [`.nvmrc`](../../.nvmrc) and the [root manifest](../../package.json). Use an isolated development host or VM with a Docker daemon and permission to manage Swarm. The setup command creates directories, initializes Swarm and a network, configures Traefik, starts PostgreSQL, and runs migrations. Confirm that Docker targets the intended host, `DATABASE_URL` targets a disposable database, and ports `80`, `443`, `5432`, and `3000` are available where required.

Follow the [root README](../../README.md#getting-started) for commands. Run `pnpm run server:script` before setup to switch shared server exports back to source if a prior build rewrote them. For local-only management access, use `HOST=127.0.0.1` in the app environment. Restrict the VM's network access as well: the app bind address does not change the port exposure of services provisioned by setup.

Neither setup nor migration currently propagates every caught failure. Inspect setup and migration output for errors and confirm the database is on the intended schema; do not treat successful shell exit or an HTTP response as proof of migration success. See [ISS-0002](../project/issue.md#iss-0002--setup-and-migration-errors-can-be-masked).

## Stable, canary, and image identity

- Start production installs from a [published stable release](https://github.com/Dokploy/dokploy/releases). The [release workflow](../../.github/workflows/dokploy.yml) publishes `latest` and versioned tags from `main` and a separate `canary` tag from `canary`. A version in `package.json` is not evidence that the release or its images have been published.
- Record the version, source commit, and verified image digest. Confirm both architecture variants match the intended candidate before rollout. The current release workflow uses mutable architecture tags to assemble manifests; the [audit](../audits/2026-12-08-application-audit.md#findings) records the cross-run risk.
- The release workflow attaches an installer with a version-pinned default image tag. Pinning that default does not pin the upstream installer source revision. Review the published release asset and record the script checksum before using it.
- For self-hosted image builds, run `docker build -f Dockerfile .` from a clean checkout. Do not create or include local secret-bearing `.env` variants in the build context. Configure secrets at runtime; see [management plane security](../security/README.md#management-plane-and-secrets).

## Before and after rollout

1. Keep initial owner setup on a restricted network. For ongoing access, use HTTPS and block direct network access to the panel port when proxying it.
2. Take backups and retain the required encryption key separately. Rehearse the restore on a separate target. Confirm the previous image digest and record any data/schema recovery steps before changing versions.
3. Exercise the exact candidate image in a disposable environment, including migrations on representative data. For an upgrade, verify the running digest and preserved project and workload data, not just the HTTP status or replica count. The [upgrade workflow](../../.github/workflows/upgrade-integration-test.yml) is manual, not a release gate.
4. The default image checks `/api/trpc/settings.health` on port `3000`. Also verify sign-in, expected ingress, and a representative deployment. Treat migration errors as a failed rollout even if that health endpoint responds.
5. An application rollback can redeploy a retained image and saved configuration where configured; it does not revert databases, volume data, or the platform itself. Encrypted backups need the original key. A volume restore can replace an existing volume and refuses one in use; stop dependent services before restoring to that volume.
