# Scoped documentation audit: self-hosted `tsx` removal

Scope: Phase 0 source contract and evidence for the two-file global `tsx` removal. This is the `code` loop's contradiction check, not the full pre-deploy audit. Presence, ownership, freshness, orphan, craft, and unrelated inventory checks were not run.

## Original finding — high within this gate

- [Nixpacks design lines 7 and 46](../design/nixpacks-immutable-input.md#compatibility-and-scope) say to retain the global install. The [Phase 0 plan](../project/plan.md#p0-c--qualify-only-on-an-authorized-disposable-target-held) authorizes removing precisely that install in a later slice; the current [Dockerfile](../../Dockerfile#L41-L48) no longer has it. Preserve the former Nixpacks slice requirements as dated history and make the follow-on scope explicit. The [baseline proof](../project/prove/claims/disposable-packaged-baseline.md#blocking-finding) also describes the removed acquisition as current. Owner: design/project documentation maintainers.
- The independent source replay found no packaged evidence: red failed on the expected assertion and green passed 136 offline tests. Evidence scope must remain **source only**. No packaged launch, build egress, or native verification follows from this check.

Status: [ISS-0003](../project/issue.md#iss-0003--nixpacks-design-and-global-tsx-follow-on-disagree) closed. The independent recheck verified the corrected historical/current scope, both unchanged source hashes, and all 60 local links in the audited five-file set. Delta: one finding closed, none opened or regressed within this scope. This records source acceptance only, not packaged or deployment qualification.
