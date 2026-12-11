# Migration entrypoint fixture spike

**Prototype gate: PASS for P0-A.** Use the [designed process fixture](../migration-startup-exit.md) against the actual migration entrypoint. The temporary spike is not production code.

At baseline `5c7ae73db315`, Node `v24.22.1` loaded the unchanged `apps/dokploy/migration.ts` with `node --import <fixture> <entrypoint>`. A `registerHooks` preload intercepted only four named database imports. The synthetic close returns a thenable that schedules its completion marker only when consumed. A separate control explicitly awaited that same thenable. No real database or containers were required.

| Input | Exit | Close calls | Completed via await | Rejection logged |
| --- | --- | --- | --- | --- |
| Baseline, migration rejects | 0 | 1 | 0 | Yes |
| Baseline, migration resolves | 0 | 2 | 0 | No |
| Standalone await control | 0 | 1 | 1 | No |

Tool output named the temporary spike directory `/tmp/dokploy-migration-spike.fr5kDH`. The source test must now reproduce red before implementation, then prove nonzero rejection and exactly one completed close per branch using the app's normal Vitest entry point. This spike did not run Vitest or prove the packaged startup path.

REA process capture `ev_caae11aa9422ed57f2a312cda8fb34500f9551d01959150fa9989be791ee3358` also observed the synthetic rejection, a close-request marker, no close-completion marker, and exit `0` with no signal. The spike entrypoint matched `git show 5c7ae73db315:apps/dokploy/migration.ts` byte-for-byte. The overall capture was flagged truncated, but retained both terminal frames without omission or truncation. This corroborates the baseline failure only; it is not a verdict on the fix.
