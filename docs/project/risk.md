# risk — Dokploy project documentation

**Scoring:** Likelihood 1–5 × Impact 1–5 = Score 1–25.

## RSK-001 — Planning records drift from approved decisions [synthesized]

- **Category:** operational
- **Likelihood:** 2/5 — changes can merge without a corresponding planning update.
- **Impact:** 2/5 — contributors may act on outdated scope or duplicate work.
- **Score:** 4/25
- **Owner:** Dokploy documentation maintainers (review role).
- **Status:** Monitoring
- **Review:** At the next milestone planning review; no calendar date has been set because no product milestone is approved here.
- **Trigger / early warning:** An approved change to scope, commitments, or risk appears in a pull request but not in the planning records.
- **Mitigation:** Update affected records in the same pull request and reconcile status in the project index.
- **Contingency:** Reconcile the records against accepted decisions before using them to prioritize new work.
- **Links:** [Project index](README.md#reconciliation), [Execution plan](plan.md).

## RSK-002 — Release manifest can mix builds [synthesized]

- **Category:** release integrity
- **Likelihood:** 2/5 — requires publication runs to overlap.
- **Impact:** 4/5 — hosts on different architectures can pull different code for the same version.
- **Score:** 8/25
- **Owner:** Unassigned; release maintainers to triage.
- **Status:** Open
- **Review:** Before the next stable image promotion.
- **Trigger / early warning:** Overlapping runs publish the same architecture-specific tags or a manifest child digest differs from the candidate build.
- **Mitigation:** Assemble manifests from per-run output digests and verify the final digest against the candidate source SHA.
- **Contingency:** Hold or replace the promotion with a verified manifest; record and communicate the affected digests.
- **Links:** [Audit A-02](../audits/2026-12-08-application-audit.md#findings).

## RSK-003 — Local secrets can enter Docker build contexts [synthesized]

- **Category:** security
- **Likelihood:** 3/5 — a build from a working checkout can include secret-bearing env variants absent from its ignore file.
- **Impact:** 4/5 — credentials may reach a builder, intermediate layer, or cache.
- **Score:** 12/25
- **Owner:** Unassigned; build and security maintainers to triage.
- **Status:** Open
- **Review:** Before using a remote or shared builder.
- **Trigger / early warning:** A local secret file is in the context or a build guide advises creating one there.
- **Mitigation:** Use a clean checkout and inject secrets at runtime; tighten build-context exclusions and test them.
- **Contingency:** If exposure is confirmed, revoke and rotate affected credentials and review access to the builder and cache.
- **Links:** [Audit A-03](../audits/2026-12-08-application-audit.md#findings).
