# roadmap — Dokploy

**Vision:** Move the self-hosted control plane toward Bun/Astro and SQLite in independently verified slices, while keeping customer workloads and Cloud contracts stable. The [production migration roadmap](../deployment/bun-astro-sqlite-roadmap.md) defines go/no-go checks and recovery limits; [research](RESEARCH.md#dokploy-migration-research) supports the sequence. This is not a release commitment.

## Now

- **Window:** Baseline qualification and opt-in Bun/Astro pilot.
- **Milestone:** Run a read-only Astro page in front of the existing API without replacing auth, the dashboard, Node, or PostgreSQL.
- **Metric:** One verified disposable Dokploy install with Bun production startup, both island interactions, and no project permission regressions.
- **Deferred:** Database, worker, and production infrastructure changes.

## Next

- **Window:** After independent pilot verification.
- **Milestone:** Demonstrate Bun runtime parity with PostgreSQL retained, then rehearse the SQLite import and restore in isolation.
- **Metric:** Required runtime scenarios pass for every supported target architecture; no unresolved data or authorization differences; measured recovery meets agreed targets.
- **Deferred:** Production writes until an approved durable host, single-writer topology, exact artifact and recovery evidence are available.
- **Audit follow-ups proposed for triage:** Make setup and migrations fail closed, verify release digests and Docker build-context exclusions, and add candidate upgrade and restore checks. See the [audit](../audits/2026-12-08-application-audit.md) for evidence and completion criteria. These are not scheduled commitments.

## Later

- **Window:** After production readiness review and human release approval.
- **Milestone:** Cut over one opted-in self-hosted installation, observe the result, then decide whether to expand.
- **Metric:** Reconcile the frozen source and destination, record explicit approval to reopen writes, and meet agreed monitoring bands through the observation window including a scheduled job cycle and backup.
- **Deferred:** Dates until owners confirm estimates; Cloud storage, customer database migrations and retirement of retained PostgreSQL recovery copies are separate decisions.
