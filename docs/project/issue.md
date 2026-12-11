# issue — Dokploy project documentation

## ISS-0001 — Initial bootstrap omitted planning artifacts

- **Severity:** low — contributors had no shared place to record planning decisions, but application behavior was unaffected.
- **Priority:** complete as part of the documentation bootstrap.
- **Status:** resolved
- **Owner:** Bootstrap author.
- **Context / Environment:** Repository documentation immediately after the initial folder bootstrap.
- **Reproduction:** In the initial scaffold, inspect the files under `docs/project/` and check the index for an owning-skill column and reading order.
- **Expected:** Six planning files, an artifact ownership table, and a reading order.
- **Observed:** The scaffold contained only a folder README with proposed artifact filenames.
- **Root Cause & Investigation Notes:** The first pass treated artifact filenames as future destinations rather than required deliverables.
- **Resolution:** Added all six files and linked the ownership table and reading order from the index.
- **Links:** [Project index](README.md), [INT-0001](intent.md), [Acceptance](plan.md#acceptance).

## ISS-0002 — Setup and migration errors can be masked

- **Severity:** high — startup can proceed against an incompatible schema after a rejected migration.
- **Priority:** P1 for migration failure propagation; P2 for local provisioning.
- **Status:** open
- **Owner:** Unassigned; application setup maintainers to triage.
- **Context / Environment:** Static review of local setup and both production launch paths; no live failure was induced.
- **Reproduction:** For verification in a disposable environment, arrange for the migration step to fail and assert that the launcher returns nonzero without starting the HTTP server.
- **Expected:** A failed setup or required migration prevents the next startup step.
- **Observed:** Both setup and migration catch errors without explicitly failing the process; callers depend on exit status.
- **Root Cause & Investigation Notes:** See [A-01 and A-05](../audits/2026-12-08-application-audit.md#findings).
- **Resolution:** Pending; verify error propagation and database readiness before marking resolved.
- **Links:** [Deployment checks](../deployment/setup-and-release.md).

## ISS-0003 — Nixpacks design and global tsx follow-on disagree

- **Severity:** high — the source acceptance documents present opposite requirements for the same build instruction.
- **Priority:** P1 within the Phase 0 source gate.
- **Status:** closed
- **Owner:** Phase 0 documentation coordinator.
- **Reproduction:** Compare the Nixpacks implementation boundary and the later self-hosted `tsx` removal plan.
- **Expected:** The original five-file scope remains traceable as history; the separate two-file change and its source-only evidence are explicit.
- **Resolution:** The Nixpacks design now marks the retained install as historical and links the separate, independently verified source-only removal. Packaged, startup, egress, and native checks remain held.
- **Links:** [Scoped documentation audit](../audits/docs-audit-2026-12-09.md).
