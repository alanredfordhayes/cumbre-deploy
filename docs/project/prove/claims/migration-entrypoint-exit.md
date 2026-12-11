# Proof: migration entrypoint fails closed

## Statement

**P0-A: PASS at source scope. Phase 0 runtime: HOLD.** Once the migration process creates its PostgreSQL client, a migration or cleanup failure must return nonzero. The process must await one close attempt, report applicable failures, and print `Migration complete` only when migration and cleanup succeed. This is a source-level claim, not packaged startup or release qualification.

## Reasoning

The [design](../../../design/migration-startup-exit.md) and [spike](../../../design/prototypes/migration-entrypoint-fixture.md) require a Node subprocess with an await-sensitive synthetic database client. The initial fix passed four scoped tests. Independent review nevertheless rejected source SHA-256 `ca980789576e30220e2a6e659fd6983ecac8bc704182f307702ec27f0964604c`:

- A rejection value of `undefined` could be mistaken for success. The coordinator reproduced migration rejection followed by awaited cleanup and exit `0`; the same sentinel also governed cleanup rejection.
- A throw from `drizzle(sql)` after client creation bypassed cleanup. The coordinator observed exit `1` with no close marker.
- A rejected close after successful migration printed `Migration complete` despite exit `1`.

The revised source tracks that a catch ran, guards Drizzle initialization, and emits completion only after the close succeeds. A fresh independent reviewer reran the expanded suite against the rejected and revised candidates and confirmed all three findings closed.

## Evidence

- Source baseline: `5c7ae73db3158d4d5b352751fecf0f820994d138`. Independently reproduced red (exit `1`, four failed tests) and initial candidate green (exit `0`, four passed) in `/tmp/dokploy-phase0-source.X05XDl` with Node `24.22.1` and pnpm `10.34.9`.
- Command from the frozen checkout: `pnpm --filter ./apps/dokploy run test --run __test__/process/migration-exit.test.ts`.
- Independent run artifacts: `/tmp/dokploy-independent-review.RnnRMT/red.log` and `/tmp/dokploy-independent-review.RnnRMT/green.log`. They cover the initial four tests only. REA baseline witness `ev_caae11aa9422ed57f2a312cda8fb34500f9551d01959150fa9989be791ee3358` corroborates the original rejected-migration exit, not the revised code.
- REA corroboration for revised source SHA-256 `076c77e05aad6ac05aadcc3f3ec981ffdf7edbe1b702454bccf1baf9afefd53c` and preload SHA-256 `3397f196951b286b57dfb3aea3f8d95438067d0bc0b42f307f28371d46647073`: success exited `0` and printed completion (`ev_602990e9fb65e1e6044402e455ee8710fce8287c392ae13f719e333ac8d2b5c1`); migration rejection with `undefined` (`ev_703b3efdc3b096269a86426bd230507fce5f3fa65a409c200a9cb09056bd1366`), cleanup rejection with `undefined` (`ev_29b0bf6d93f75f4ebac8c3bbeced1f37f66b2f84181a6577ee45ed9f7caf7193`), and Drizzle setup throw (`ev_ee4303a44f6a1de6b56ff29b463b71523158e0dad8f533e81e788ccf44d97526`) each exited `1` and did not print completion. All runs had no signal, exactly one close call and one await marker, and no omitted normalized terminal frames. These are coordinator-run witnesses, not the independent recheck verdict.
- Independent recheck of the expanded suite: the rejected candidate failed three of six tests (exit `1`), and the revised candidate passed all six (exit `0`). Separate direct subprocess probes confirmed that migration-only and cleanup-only `undefined` rejections each exited `0` before and `1` after, with one awaited close and no completion message after the fix. Artifacts: `/tmp/dokploy-phase0-source.X05XDl/independent-rerun.pl1csT/{red.log,green.log,undefined-probes.log}`. The independently checked test SHA-256 was `1cd23928756f833ab51b07e41cd5e873492371f248d015744d679f698bf80ee2`.
- No tests connected to PostgreSQL or exercised the packaged launcher, and no production changes ran. [ISS-0002](../../issue.md#iss-0002--setup-and-migration-errors-can-be-masked) remains open.
