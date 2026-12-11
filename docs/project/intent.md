# intent — Dokploy project documentation

Capture approved requests here and link them to executable work or verification.

```yaml
id: INT-0001
status: closed
source: Documentation scaffold completion request
refs:
  - issue.md#iss-0001--initial-bootstrap-omitted-planning-artifacts
  - plan.md#acceptance
severity: low
confidence: 1.0
tier: 1
owner: Bootstrap author
acceptance: 'All six planning files are nonempty, and `grep -Fc -e "Owning skill" -e "## Reading order" docs/project/README.md` returns 2.'
created: 2026-12-08
```

```yaml
id: INT-0002
status: in-progress
source: Approved Dokploy pilot-to-production migration goal
refs:
  - ../deployment/bun-astro-sqlite-roadmap.md
  - prove/claims/dokploy-migration-roadmap-gates.md
severity: high
confidence: 1.0
tier: 3
owner: Migration coordinator; production owner must be named before release
acceptance: >-
  The first explicitly approved self-hosted installation runs the independently
  verified SQLite artifact after all runtime, authorization, import, storage,
  and recovery gates pass. The approved observation window includes a
  scheduled job cycle and a successful backup. Cloud and customer workload
  storage are unchanged.
created: 2026-12-08
```

```yaml
id: INT-0003
status: blocked
source: Phase 0 standalone rclone replay; three-attempt stop rule
refs:
  - prove/claims/disposable-packaged-baseline.md#prepared-and-observed
  - ../design/rclone-install-pin.md#follow-on-qualify-the-exact-installer-shell-with-synthetic-inputs
severity: high
confidence: 1.0
tier: 3
owner: Migration coordinator
blocker: >-
  The standalone synthetic replay runner still does not preserve evidence
  on preflight and cleanup failures independently of cleanup success.
  The original stager failed independent review, the first correction only
  changed TAP emission, and the second runner revision added stricter TAP
  validation and a staging manifest but left that same evidence gap open.
  The retry loop stopped here. The user subsequently authorized resuming
  autonomous work with subagents. That reopens the correction loop, not
  the Phase 0 gate. The verifier's cleanup-before-receipt fix passed
  independent inert review, and fake-engine controls confirmed exact-owner
  cleanup. Independent review reproduced all 24 ordered-footer inert tests
  and closed the emitter/parser compatibility defect. The next review
  reproduced 27 inert tests and accepted exact-CID cleanup authority and
  OS exit reconciliation within that scope. Independent review of the last
  bounded correction accepted the failure-receipt and first-attach fixes
  but reproduced two SIGINT finalization races. A cancellation can return
  exit 130 while the persisted receipt says success, or be lost just
  before restoring the prior handler. Stop this correction loop at the
  attempt limit. The user then asked to continue the incomplete todos,
  reopening offline correction only. A scoped independent review now
  confirms one returned and recorded status for cancellation accepted
  before the terminal cutoff. It did not exercise kernel signal delivery
  or grant lab access. Independent whole-bundle review accepted the
  exact sealed stage, and the user approved one bounded isolated attempt.
  The attempt stopped at engine preflight: the Docker daemon was unreachable
  on the pinned Colima socket. The receipt confirms no create was attempted;
  the fixture did not run. That authorization is spent. Re-establish the
  dedicated lab and obtain fresh approval before any new attempt. Do not
  bypass the adapter; after ambiguous create or cleanup, stop for reconciliation.
acceptance: >-
  After an explicit restart decision, set an explicit cancellation cutoff
  and handler handoff. Independently verify identical returned and recorded
  status at the finalization boundaries, including pending cancellation;
  do not count simulated signal delivery as real process signaling.
  Before a resumed replay, independently verify exact pinned installer,
  oracle, dispatcher and runner bytes. The runner must bind the bytes used
  at launch, validate one ordered 21-result TAP stream and exact receipt,
  and retain phase, status, diagnostics and present or missing artifacts on
  preflight, execution and cleanup failure without weakening isolation or
  exact-ID cleanup. Then obtain a passing isolated synthetic replay and
  independent acceptance. This does not qualify real release materials,
  redistribution, the packaged Node/PostgreSQL baseline, or the pilot.
created: 2026-12-09
```

```yaml
id: INT-0004
status: blocked
source: Phase 0 Docker APT verification capture; three-attempt stop rule
refs:
  - RESEARCH.md#res-0010--signed-bookworm-arm64-metadata-for-the-pinned-docker-cli
  - ../design/disposable-packaged-baseline.md#phase-0-apt-input-closure-design-not-run
severity: high
confidence: 1.0
tier: 3
owner: Migration coordinator
blocker: >-
  Three independently reviewed in-memory capture revisions reproduced
  their inert suites (9, 11, and 17 tests) but did not meet the capture
  contract. The last accepted malformed or contradictory signer status,
  cross-role path aliases, and incorrectly typed receipt metadata. Stop
  this correction loop; do not use the adapter for signature admission
  or acquire packages on the strength of these results. The user then
  asked to continue the incomplete todos, reopening in-memory correction
  only. No verifier execution, policy approval, or acquisition is authorized by that restart.
acceptance: >-
  After an explicit restart decision, independently demonstrate exact
  byte framing and role-specific signer records, pair-wide path and
  mutation checks, and strict receipt typing. Separately approve the
  freshness policy and verification environment, and establish live
  tool and input custody, bounded captures, descriptor separation,
  negative plaintext non-retention and invocation uniqueness before
  using any capture as signature evidence. No APT closure is implied.
created: 2026-12-10
```
