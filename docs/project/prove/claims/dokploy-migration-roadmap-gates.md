# Proof: Dokploy migration roadmap gates

## Statement

**Documentation: PASS. Runtime verification and production release: HOLD.** The [deployment roadmap](../../../deployment/bun-astro-sqlite-roadmap.md) and [project roadmap](../../roadmap.md) define seven ordered go/no-go gates. They do not establish that Dokploy can run on the proposed stack or that any gate has been exercised.

## Reasoning

The first independent review held the draft on five items. The revised draft passed an independent recheck:

1. Phase 4 requires a timed recovery drill after both an accepted SQLite write and an external deployment effect, before production writes.
2. Phase 2 requires rolling back to Node on the same PostgreSQL state after Bun migrations and writes, or proving a timed recovery path that reconciles those effects.
3. Phase 3 checks allow/deny parity using the same imported identities across two organizations, retained versus revoked API keys, and the chosen existing-session policy.
4. Phases 0 and 5 define when to abort before writes and require post-write checks before opening ordinary traffic and beginning observation.
5. The [research log](../../RESEARCH.md#dokploy-migration-research) cites exact pilot package manifests. Those manifests establish package metadata, not compatibility.

## Evidence

- Reviewed on 2026-12-08 at baseline `5c7ae73db315`. Independent checks included the phase order and hold statuses, exact artifact hashes, and the seven pilot npm manifests. The documentation check also covered 85 local links, all 32 cited source URLs (including ten versioned registry manifests and three upstream anchors), and four research YAML entries.
- Reviewed SHA-256: `e0be19bb014a64bb272ab9695ceee229ff2331cad5ad67d3fb2e3eba602eb2c5` for `docs/deployment/bun-astro-sqlite-roadmap.md`; `2411b1ef17bfd42100ac653e00f6413d254d49175ac6268a7861afe8b11f371b` for `docs/project/RESEARCH.md`; `b807568c3809a4bade6c5ee694dc078b8a14775d3e5c3f54cc2f6793f61cb71b` for `docs/project/roadmap.md`.
- The reviewed research snapshot ended after `RES-0004`; `head -n 126 docs/project/RESEARCH.md | shasum -a 256` still reproduces its reviewed hash after the later Phase 0 research entry was appended.
- **Pilot expiry design review only:** An independent review of [the expiry witness](../../../deployment/bun-astro-sqlite-roadmap.md#L36) checked roadmap SHA-256 `3f17809f47ab7897d24fc4121fefbf6eac7f775ac71b5d6cefd03d248251d417` and both linked source ranges. The browser dropping an expired cookie can produce the same denial as server-side expiry. The gate therefore requires separate signed-out and browser controls, and evidence that server validation rejected the originally admitted, still-present session after its unchanged deadline. No auth change or runtime check was made.
- No REA verdict was recorded. The verification agent's `rea --help` returned `env: node: No such file or directory`. No pilot, migration, recovery drill, UI capture, or release ran. Phases 0–3 and 5–6 remain not run; phase 4 remains blocked.
- Next entry: baseline qualification and the disposable, read-only pilot. Production remains gated on exact-digest runtime, authorization, import and recovery evidence, a qualified host and storage model, agreed recovery limits, and explicit human release approval.
