# plan — Dokploy documentation bootstrap

## Overview & Goal

Give contributors one place to find the planning records and know when to update each one. This plan covers documentation setup, not a Dokploy product release.

## Scope

### In

- Initialize the execution plan, issue log, risk register, roadmap, intent queue, and research log.
- Index the artifacts by owning skill, status, and reading order.

### Out

- Product features, release commitments, application code, and external research.

## Architecture & Tech Stack

Markdown files under [docs/project](README.md) are the source of truth for planning. Entries link to related records by ID; [intent](intent.md) uses fenced YAML for structured handoff. Technical evidence stays in the relevant documentation or source directory.

## Work Breakdown

| Task | Output | Verify | Owner |
|---|---|---|---|
| Record documentation scope and acceptance | [plan.md](plan.md) | `test -s docs/project/plan.md` exits 0 | Bootstrap author |
| Record the missing-artifact finding | [issue.md](issue.md) | `grep -q ISS-0001 docs/project/issue.md` exits 0 | Bootstrap author |
| Document the risk of stale planning records | [risk.md](risk.md) | `grep -q RSK-001 docs/project/risk.md` exits 0 | Bootstrap author |
| Separate current work from proposed follow-ups | [roadmap.md](roadmap.md) | `grep -c '^## ' docs/project/roadmap.md` returns 3 | Bootstrap author |
| Record the bootstrap intent and its acceptance check | [intent.md](intent.md) | `grep -q INT-0001 docs/project/intent.md` exits 0 | Bootstrap author |
| Initialize the research log | [RESEARCH.md](RESEARCH.md) | `grep -q 'No answered entries yet' docs/project/RESEARCH.md` exits 0 | Bootstrap author |
| Index the artifacts and link their reading order | [README.md](README.md) | `grep -Fc -e 'Owning skill' -e '## Reading order' docs/project/README.md` returns 2 | Bootstrap author |

## Acceptance

All six artifacts exist and contain usable starting content. The index lists every artifact, its owning skill, and its status. The reading order and all local Markdown links resolve. No application files change.

## Dependencies & Open Questions

No external dependencies for this bootstrap. Product milestones, dates, and delivery owners are intentionally not assigned: they need an approved product scope first.

## Application audit and documentation update

Reviewed the checked-in app and release paths, updated the root README, then reconciled the affected documentation. The [audit report](../audits/2026-12-08-application-audit.md) separates source evidence and completed checks from runtime and release verification that still needs a disposable environment.

Acceptance for this documentation work: root and domain guides agree on the runtime, setup, release channels, and operator boundaries; local links resolve; no runtime code or workflows change. [ISS-0002](issue.md#iss-0002--setup-and-migration-errors-can-be-masked) and the [risk register](risk.md) track unimplemented fixes.

## Phase 0 — Baseline and release safety (proposed)

### Overview & Goal

Establish a reproducible Node/PostgreSQL release baseline before evaluating alternatives. The [Phase 0 roadmap](../deployment/bun-astro-sqlite-roadmap.md#phase-0--baseline-and-release-safety) sets the exit criteria; the [application audit](../audits/2026-12-08-application-audit.md#findings) and [ISS-0002](issue.md#iss-0002--setup-and-migration-errors-can-be-masked) are findings, not evidence of fixes. Owners below are accountable roles; confirm named assignees before the corresponding gate is reviewed.

### Scope

**In:** Local migration exit-status regression, preproduction candidate provenance, and qualification on a separately authorized disposable target. **Out:** Bun/Astro/SQLite implementation, local provisioning repair (A-05), production credentials/data/hosts, public tag promotion, and cutover. This plan authorizes none of those operations and records no qualification results.

### Architecture & Tech Stack

Use [Node 24.22.1](../../.nvmrc), [pnpm 10.34.9](../../package.json), and [frozen lockfile](../../pnpm-lock.yaml) installs. The app uses Drizzle ORM 0.45.2 and postgres.js 3.4.4; the lock resolves tsx 4.22.4 and Vitest 4.1.11 (app ranges `^4.22.4` and `^4.1.0`). The [Dockerfile](../../Dockerfile#L66-L68) uses tini and chains PostgreSQL wait → bundled migration → `exec` server with `&&`. The [package start script](../../apps/dokploy/package.json#L12) also gates server launch on migration. Neither chain can protect startup if [the migration entrypoint](../../apps/dokploy/migration.ts) swallows the error.

### Work Breakdown

Commands are from repo root. New tests and verification harnesses named here are planned deliverables, not existing commands.

| Task | Output | Verify | Owner |
|---|---|---|---|
| P0-A — Make migration failure visible to the launcher (A-01 / ISS-0002) | Targeted subprocess regression and minimal migration cleanup/exit fix | `pnpm --filter ./apps/dokploy run test --run __test__/process/migration-exit.test.ts` fails on the original exit-0 behavior, then exits 0 with both child-status cases passing | App setup maintainer |
| P0-B — Prove immutable candidate provenance (A-02; inventory A-08 and other mutable build inputs) | Per-run build and manifest digest evidence, plus offline verifier | `node scripts/verify-phase0-provenance.mjs "$PHASE0_PROVENANCE_DIR"` exits 0 for the captured candidate; exits nonzero for mismatched SHA/digest, missing platform or mutable-only input evidence | Release engineering maintainer |
| P0-C — Qualify the disposable Node/PostgreSQL baseline | Candidate-bound run record, raw results, and abort/restore worksheet | `bash scripts/verify-phase0-baseline.sh "$PHASE0_TARGET_CONFIG" "$PHASE0_PROVENANCE_DIR" "$PHASE0_EVIDENCE_DIR"` exits 0 only with live checks and required evidence passing; missing target or acceptance inputs block the run | Deployment/SRE owner, with DB and API/queue maintainers reviewing |

#### P0-A — Local red/green, not runtime qualification

- Implementation/test boundary (three files): `apps/dokploy/migration.ts`, new `apps/dokploy/__test__/process/migration-exit.test.ts`, new `apps/dokploy/__test__/process/fixtures/migration-deps.mjs`. Leave launcher, package scripts, build config and setup unchanged.
- Add the test first. Following the [app Vitest config](../../apps/dokploy/__test__/vitest.config.ts), use an ordinary `*.test.ts`, not `*.real.test.ts`. Use `process.execPath` with Node `--import` to preload the fixture and run the actual source entrypoint as a child. Use `node:module` `registerHooks` in the preload to stub only the entrypoint's database imports; make migration resolve or reject with a synthetic error and make the stubbed `sql.end()` report each call. No socket, workspace database, secrets or Docker. Capture exit status, signal and output with a bounded timeout; a spawn/import error or timeout is not a passing failure-path result.
- Record red before changing the entrypoint: injected rejection logs the synthetic error but the child exits 0, failing the nonzero assertion. Then make rejection produce nonzero and await connection close exactly once on both branches. Rerun the same command: rejection logs the expected error, exits nonzero without a signal and closes once; success logs completion, exits 0 and closes once. Keep red/green output. This verifies the source process contract only—not the bundle, readiness check, tini, or suppression of a real HTTP start. Keep ISS-0002 open pending disposable evidence and separate A-05 triage.
- Follow the [P0-A proof record](prove/claims/migration-entrypoint-exit.md) for the source verdict and independent evidence.

#### P0-B — Candidate identity, independently of runtime

- Compare the [Dokploy](../../.github/workflows/dokploy.yml) and [monitoring](../../.github/workflows/monitoring.yml) publication paths against A-02. For the agreed candidate image set, build on isolated CI under a run-specific namespace and assemble the OCI index from that run's platform digests, not shared architecture tags. Record source SHA, run/attempt, lockfile hash, base-image digest, action/script revisions and other resolved inputs (including the unpinned Dockerfile `tsx` install and installer source if in channel scope). Replace mutable candidate inputs with pinned ones where needed; don't treat recording a tag alone as pinning it. Plan serialized promotion of the verified index by digest, but do not promote here.
- Capture raw index bytes by digest (e.g. `docker buildx imagetools inspect "$IMAGE@$INDEX_DIGEST" --raw` on authorized CI), platform manifests/configs and trusted build records binding each platform digest to the same source SHA and run. Record supported platforms and explicit exclusions. The offline verifier hashes the raw OCI objects, checks index platform descriptors against the agreed matrix and each same-run build record, and checks the resolved input list. Test a mixed-run or altered digest record as a negative control. Save commit/check results and the evidence location. This can pass without a live deployment; it cannot substitute for P0-C.
- The [Dokploy workflow design](../design/release-index-source-identity.md) and [independently checked local prototype](../design/prototypes/release-index-source-identity.md#independent-gate) qualify the digest-reference approach for an offline regression test. The Dokploy workflow is the first slice; monitoring, hosted job-output evidence, and exact candidate provenance are not qualified by this prototype.
- The [independent recheck](prove/claims/dokploy-release-index-identity.md) accepted the exact revised Dokploy workflow and both disposable fixtures after the corrected shell test rejected all nine reviewer variants. Hosted output propagation, real candidate input provenance and publication remain open.
- The [Dockerfile input proof](prove/claims/dockerfile-image-input-pins.md) independently accepted three exact multi-platform index pins and the scoped parser replay. It does not qualify package or installer downloads, actual image buildability, or packaged runtime. The disposable packaged baseline is still held pending its own tests.

#### P0-C — Qualify only on an authorized disposable target (held)

- Require P0-A green, P0-B evidence for the exact tested digest/platform, and an allowlisted disposable host/Swarm, isolated registry access and PostgreSQL storage, test-only credentials, cleanup authority, and agreed parity exclusions. The harness must refuse a missing or non-disposable target before doing work. No production volumes, credentials, Swarm peers, registry writes or real tenant data.
- From clean disposable state, use the real candidate command and bundle. First induce a migration rejection with PostgreSQL reachable and readiness successful (e.g. revoke a required migration DDL permission on a disposable database); capture readiness success and explicit migration error, container exit code nonzero, and evidence that no server process/listener started during the attempt. A readiness failure or a stopped container alone does not pass. Reset disposable state and rerun with correct grants: require migration success, the recorded schema head (source journal currently `0212_project_assignments`; use candidate commit as authority), and a serving health/API check.
- Seed synthetic owners and members in two organizations, scoped projects and representative deployment and queue jobs. Assert authorized endpoint response contracts and denied cross-org access, measure deployment duration, API errors/latency and queue delay, and repeat on fresh state for each supported target architecture (or record and approve parity exclusions first). Record digest, architecture, exact Node/pnpm and PostgreSQL versions, schema head, sample sizes/raw timings, expected vs actual statuses, rollback/restore elapsed time and cleanup results in the evidence directory. Compare against agreed numeric bands rather than inventing pass thresholds.
- Rehearse restore and PostgreSQL resumption; capture measured data loss and restore/resumption timing against agreed RPO/RTO. Record maximum write freeze and compute latest safe abort = freeze deadline − measured PostgreSQL resumption budget − agreed safety margin. Fail qualification if any band is missed, evidence is absent, or no positive safe window remains. Name rollback and watch owners and document their decision points.
- **Source-only preparation:** Use the image’s [actual `tini`/readiness/migration/server chain](../../Dockerfile#L66-L69), not the development launcher. A [TCP readiness message](../../apps/dokploy/wait-for-postgres.ts#L57-L69) is evidence of network reachability only: on the negative run, separately verify the test role can connect but lacks the required DDL privilege. For the positive run, check the migration journal independently of the image health endpoint. Verify isolation for Docker, Swarm, ingress, and storage individually; do not run the upstream floating installer or grant a macOS arm64 source test credit for either Linux image.
- The [disposable packaged baseline design](../design/disposable-packaged-baseline.md) and [preflight findings](prove/claims/disposable-packaged-baseline.md) record a frozen candidate context, verified lab identity, and the digest-qualified ARM64 builder. The native solve is held because the live installers, package hooks, and APT/material egress are not qualified. Stage and independently verify the smallest immutable installer change first; do not interpret a pulled builder as an application build or runtime result.
- **Current bounded source slice:** Railpack and Nixpacks passed [independent offline source and fixture review](prove/claims/disposable-packaged-baseline.md#prepared-and-observed); carry their required helper and data files into the next frozen context. The [rclone prototype](../design/prototypes/rclone-install-pin.md#bounded-arm64-replay) passed seven synthetic checks with independently approved Bookworm tools. This proves the file cap, redirect rejection, and digest-before-reader and replacement controls with inert inputs only. Next, close exact-release archive and notice admission under [RES-0012](RESEARCH.md#res-0012--notice-requirements-for-stock-linux-rclone-v1760) before changing the distributable Dockerfile. Keep Cloud, full-build package acquisition, and native release validation separate.
- **Next Phase 0 checks, in order:** Close the [standalone synthetic replay hold](intent.md#L41) with independent review of the exact installer, oracle, dispatcher and runner, then run them together in the isolated fixture. Prepare the distinct APT transaction and pnpm material sets in parallel within their approved acquisition boundaries. The immutable Node ARM64 base can serve as a comparator for those checks, not as the Dokploy artifact under test. The packaged baseline requires a fresh, independently reviewed build of the exact candidate followed by separate PostgreSQL startup and recovery verification; synthetic replay alone does not clear it.
- **Material acquisition route selected; execution not authorized:** Prepare a bounded anonymous acquisition plan for the existing disposable native ARM64 `dokploy-migration` lab, then use a separate deny-egress replay. Bring the first exact request set, destinations and redirect rules, operator/reviewer, and private evidence location to chat for approval before acquisition. Do not execute the connected A2 recipe as a substitute or reuse excluded artifacts. This selection does not open the synthetic, packaged-runtime, pilot, or production gates.
- **Completed independent source slice:** Removed the unlocked final-stage global `tsx` acquisition from the root Dockerfile only. The new exact Nixpacks `RUN` assertion failed on the old Dockerfile; independent replay passed all 136 offline checks after the change. The Cloud Dockerfile and workspace pins are unchanged. Packaged smoke on both supported architectures still needs the real entrypoint, disposable PostgreSQL, the health check and a nonmutating maintenance usage path; hosted installer overrides are unverified.

### Acceptance

P0-A may be accepted locally on recorded red/green evidence. P0-B may be accepted independently on verified preproduction provenance. P0-C and the Phase 0 runtime gate stay **held** until a real disposable target is authorized and the digest-bound runtime and recovery evidence is reviewed. Passing all three establishes baseline readiness only; any promotion, pilot rollout or cutover requires a separate approval.

### Dependencies & Open Questions

- Who accepts each owner role, including rollback and post-change watch? Who authorizes the disposable target and approves the evidence?
- Which preproduction channel, CI run, images and host/platform matrix are in scope (including monitoring and installer); what parity exclusions and evidence retention location are acceptable?
- Which isolated host/Swarm, PostgreSQL version and disposable credentials can be allocated, and how will non-production identity and cleanup be verified?
- What numeric RPO/RTO, write-freeze cap, API error/latency, job-delay and deployment timing bands, repeat counts and safety margin will reviewers accept? Missing values block runtime qualification, not local prototyping.
