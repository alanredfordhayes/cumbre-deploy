# Design: Pin the Dokploy Dockerfile image inputs

**Status:** Proposed; no Docker or registry operations performed for this design. The source baseline is `5c7ae73db315:Dockerfile`.

## Decision and scope

Pin the three external image references in the root [`Dockerfile`](../../Dockerfile), keeping each existing tag as a human-readable label and adding `@sha256:…` as the immutable selector. Use the exact OCI **indexes** verified by [RES-0005](../project/RESEARCH.md#res-0005--multi-platform-dockerfile-input-pins), not platform children. The indexes retain executable `linux/amd64` and `linux/arm64` images (Node declares arm64 `v8`); attestation descriptors do not count as executable images. This preserves the published architecture matrix without introducing `FROM --platform`, changing the release workflow, or tying either build to the architecture of the lab host.

The complete replacement lines, in file order, are:

```dockerfile
# syntax=docker/dockerfile:1@sha256:572cebbc2b15e6f84c077742952674889cb63cd5e9b80abdffcbe587b6f19183
FROM node:24.22.1-bookworm-slim@sha256:be8204d4bd327363357f532187b752ff62759c31bedf98e9e18fc08c9cbd605c AS base
COPY --from=buildpacksio/pack:0.40.11@sha256:02dcad901ec15b55456723f8d04415911d32b7be475fc8252f3d0eec33a50e2a /usr/local/bin/pack /usr/local/bin/pack
```

Leave every other byte unchanged, including whitespace, line endings, stage names/order (`base`, `build`, `dokploy`), default final stage (`dokploy`), all `ARG` defaults, and the tini entrypoint and PostgreSQL wait → migration → `exec` server launcher. Leave the other Dockerfiles and `.github/workflows/dokploy.yml` untouched. To roll back, revert the three suffix additions as one change; this restores tag-based resolution, not any historical tag contents. Do not deploy or promote as part of this slice.

## Source verifier: red, green, and negative controls

Run this exact command from the repository root with the baseline object available. Before implementing, the baseline worktree must fail the final assertion (red); after the three edits it must pass (green). The same command checks the baseline and two in-memory negatives against the exact acceptance predicate on every run. Never write the negatives to the worktree or send them to BuildKit. Run without Python optimization (`-I` also ignores `PYTHONOPTIMIZE`).

```sh
python3 -I - <<'PY'
from pathlib import Path
from subprocess import check_output

baseline = check_output(['git', 'show', '5c7ae73db315:Dockerfile'])
pins = (
    (b'# syntax=docker/dockerfile:1', b'',
     b'572cebbc2b15e6f84c077742952674889cb63cd5e9b80abdffcbe587b6f19183'),
    (b'FROM node:24.22.1-bookworm-slim', b' AS base',
     b'be8204d4bd327363357f532187b752ff62759c31bedf98e9e18fc08c9cbd605c'),
    (b'COPY --from=buildpacksio/pack:0.40.11', b' /usr/local/bin/pack /usr/local/bin/pack',
     b'02dcad901ec15b55456723f8d04415911d32b7be475fc8252f3d0eec33a50e2a'),
)
expected = baseline
for prefix, tail, digest in pins:
    old = prefix + tail + b'\n'
    assert expected.splitlines(keepends=True).count(old) == 1, old
    expected = expected.replace(old, prefix + b'@sha256:' + digest + tail + b'\n', 1)

def accepts(candidate):
    return candidate == expected

assert not accepts(baseline), 'red control accepted unpinned baseline'
child = expected.replace(pins[1][2],
    b'932a44adcdb8f5dfbf00f00eb38da8d22b450b2ad258b6d1b2319beca823bfbd', 1)
assert not accepts(child), 'negative accepted Node arm64 child digest'
assert not accepts(expected + b'\nLABEL pin-verifier-negative=true\n'), 'negative accepted extra instruction'
assert accepts(Path('Dockerfile').read_bytes()), 'Dockerfile is not the exact baseline plus the three index pins'
print('PASS: exact three index pins; baseline, child digest and extra instruction rejected')
PY
```

## Isolated prototype: parse and list targets only

Use Buildx's documented [`--call=targets`](https://docs.docker.com/reference/cli/docker/buildx/build/#call), which lists targets without executing the build. This is not a dry run of all stages. Do not fall back to `--check`, `--call=build`, or an ordinary build to fill an evidence gap.

For the **later** prototype only: use the existing, already-running dedicated Colima lab Docker/BuildKit endpoint, with no production credentials or production context. Set `LAB_CONTEXT` and `LAB_BUILDER` to the operator-confirmed existing names, and `CANDIDATE` to the absolute path to the byte-verified revised Dockerfile in an isolated checkout. Run in a shell with `set -eu` and `set -o pipefail`. From that checkout, inspect without bootstrapping:

```sh
: "${LAB_CONTEXT:?set the dedicated Colima context}"
: "${LAB_BUILDER:?set the existing lab builder}"
: "${CANDIDATE:?set the absolute verified Dockerfile path}"
test "$LAB_CONTEXT" != default
docker context inspect "$LAB_CONTEXT" --format '{{.Endpoints.docker.Host}}'
docker --context "$LAB_CONTEXT" buildx inspect "$LAB_BUILDER"
```

Stop unless the context socket and **every** builder node endpoint match the approved lab, the builder is already running, and Buildx supports `--call=targets`. A non-default name alone is insufficient. Do not create, select globally, start, bootstrap or reconfigure a builder or daemon. On the lab only, run one request per source below (no retries; stop on errors or cancel a stalled request at the lab's agreed deadline). Use the same isolated checkout context for both, with no unrelated files or secrets. Preserve the two calls' stdout, stderr and exit statuses separately, via the operator's transcript; do not add repository artifacts.

```sh
git show 5c7ae73db315:Dockerfile |
  docker --context "$LAB_CONTEXT" buildx build --builder "$LAB_BUILDER" \
    --call=targets --progress=plain --file - .
docker --context "$LAB_CONTEXT" buildx build --builder "$LAB_BUILDER" \
  --call=targets --progress=plain --file - . < "$CANDIDATE"
```

No syntax/build-arg overrides, target overrides, exporters (including cache exporters), `--load`, `--push`, tags, `RUN`, Swarm activity, or daemon changes. The existing lab daemon serves the requests; the external syntax frontend may be resolved or pulled into its local cache (the baseline tag is mutable, and the candidate is pulled by index digest with a host-compatible child). This is a possible registry **read** and local cache effect, not a registry write. Use only approved lab pull access; if the frontend cannot be served or the read is not approved, stop and report the prototype blocked. There is no Docker step in this design assignment.

## Evidence and limits

- **Source/material identity:** Record the baseline commit, the candidate commit or exact Dockerfile SHA-256 (`shasum -a 256 "$CANDIDATE"`), and the byte verifier result. Pair its three exact tag-plus-index references with RES-0005's raw-manifest hash and media-type verification and executable-platform observations. That is sufficient to identify all three pinned OCI index inputs in source without fresh registry queries. The baseline tags need not resolve to those same bytes at prototype time.
- **Pinned parse:** Record the lab endpoint, Buildx/BuildKit versions, exact invocation, statuses and target tables. Both should exit zero and list `base`, `build`, `dokploy`, with `dokploy` the only default; compare the target names/order/default marker, not progress text. For the revised call, require same-request BuildKit progress or a trusted lab trace showing resolution/selection of `docker/dockerfile:1@sha256:572cebbc2b15e6f84c077742952674889cb63cd5e9b80abdffcbe587b6f19183` and successful target listing. If a child is reported, retain it as platform-specific evidence, not as a substitute for the index. A table alone (or merely echoing the Dockerfile) does not demonstrate which frontend served it; if the trace cannot establish this, report frontend selection unverified. A failure or divergent table blocks acceptance; do not repair it by altering instructions or bypassing the pin.
- **Not proved by parsing:** `targets` need not resolve Node or Pack at all. Their source identities are verified by the byte check plus research, not by a target table. Do not claim their platform children were fetched or selected, Pack was copied, or either platform can build. A single lab frontend serve is not a two-platform build test.
- **Still open:** mutable APT repositories and unpinned packages/plugins, remote Nixpacks and Railpack installer scripts/downloads despite version defaults, the global `pnpm install -g tsx`, and hosted runner/action/Buildx/BuildKit tooling. Actual amd64 and arm64 images, release index/artifact reproducibility, supply-chain trust or vulnerability assessment, and startup/runtime behavior (including migrations) require separate verification. This slice makes no claim about those outcomes.

## Implementation handoff

Two-file touch list: `docs/design/dockerfile-image-input-pins.md` (this design and verifier), `Dockerfile` (only the three suffix additions). From the repo root run the exact Python verifier above before and after editing, then `git diff --check -- Dockerfile` and `git diff 5c7ae73db315 -- Dockerfile`; the latter must show exactly the three replacements. Run the two exact `--call=targets` commands only after the lab preflight and pull approval, and assess the evidence against the gates above. No workflow, dependency, launcher, or deployment changes belong in this handoff.
