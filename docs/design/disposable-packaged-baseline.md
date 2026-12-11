# Disposable packaged baseline: first arm64 candidate

**Status: design only; all execution and acceptance held.** The [Phase 0 plan](../project/plan.md) separates source exit behavior (P0-A), release provenance (P0-B) and disposable runtime/recovery (P0-C). The [source regression](../project/prove/claims/migration-entrypoint-exit.md) and [Dockerfile pin proof](../project/prove/claims/dockerfile-image-input-pins.md) are inputs, not evidence that a real image was built or started. The [previous parser replay](prototypes/dockerfile-image-input-pins.md#independent-gate) did not run a build stage. This local candidate does not satisfy hosted P0-B, the platform matrix, or P0-C.

**One iteration; at most three repo paths involved:** this design and the two already accepted source overlays, `Dockerfile` and `apps/dokploy/migration.ts`. Neither overlay is edited here. All command output, staging, temporary scripts and private evidence are outside the repository. No harness checked in, release-workflow change, provisioning fix, registry push, or production action. Sequence: **A. qualify one local artifact → independent review → B. probe packaged migration**. App smoke/timings and backup/recovery are follow-on gates, not part of this iteration’s acceptance. Only A has an execution recipe below.

## A. Artifact qualification (future authorized operator only)

**Contract:** approved archived source + approved public inputs → one fresh native `linux/arm64` build of target `dokploy` → a private Docker image archive, with a checked config digest and exact retained bytes linked to the build request. Do not load or run the app image in A. Do not use `latest`, `--push`, a registry/cache exporter, a shared builder, host networking, SSH forwarding, build secrets, or alternate build args. A source archive hash is not an image digest; a tag is not either.

### Preflight and limits

- Obtain named lab operator and reviewer approval for the exact Colima profile `dokploy-migration` / recorded context `colima-dokploy-migration`, socket `$HOME/.colima/dokploy-migration/docker.sock`, execution window, egress and private evidence destination. Confirm actual VM is native ARM Linux, dedicated and idle, no host mounts (`--mount none`), port forwarder disabled (`--port-forwarder none`), no production routes/credentials/volumes, no active Swarm, and no concurrent use. Check the effective Lima/Colima configuration and VM mount/network state, not merely profile name. Do not start/reconfigure the VM or change the default Docker context. Match engine ID read from the profile's VM-local socket and the explicit host socket. Any disagreement: stop.
- Approve anonymous egress from the VM/build network before proceeding: Docker Hub frontend, Node and Pack indexes, blobs and auth/CDN endpoints; Corepack/pnpm and public npm registry tarballs (including platform-specific build deps and install hooks); Bookworm main/security/update repos, Docker Debian repo and signing key; rclone, Nixpacks and Railpack installers and their reviewed download/redirect destinations; global `tsx`. Review archived manifests, pnpm settings, install scripts and any explicit dependency URLs for Git/private registries, credential use and network side effects. The build runs upstream shell scripts; a lockfile, three OCI index pins, Nixpacks/Railpack arguments and a CLI package version do **not** pin every APT package, installer or payload, Corepack retrieval path, or global `tsx`. Require a reviewer-approved host/redirect policy enforced by the dedicated lab's egress controls, including no access to LAN, production, host services or metadata endpoints; do not work around denied access with credentials, mirrors, proxies, or edits. Record the mutable inputs and observed resolutions where available; do not claim bit reproducibility or complete dependency provenance.
- The previous egress list describes the original frozen context. For the follow-on self-hosted source candidate, use reviewed versioned Railpack/Nixpacks acquisition instead of the former upstream installers, and do not include the removed global `tsx` work. Regenerate the context and derive an exact worker policy from that new revision. This changes neither Cloud nor the unrehearsed APT, pnpm and rclone requirements.
- Require local `git`, `tar`, `shasum`, Python ≥3.11, Bash, GNU `gtimeout`, Colima, Docker and the checksum-approved private Buildx executable. Use an isolated Docker HOME and config; review the Docker client PATH for credential helpers and confirm there are no auth entries, client certs, forwarded SSH agents or private proxies. Require the exact pinned native ARM BuildKit image already in the dedicated engine. If the driver resolves or fetches that immutable reference again, only the approved anonymous registry path is permitted; no floating tag, alternate daemon or builder fallback.
- Proposed hard operational envelope, subject to explicit approval: lab at least 4 vCPU/8 GiB RAM, 25 GiB VM Docker filesystem and 15 GiB host evidence free at entry; reserve at least 10 GiB VM and 8 GiB host throughout. Allow 10 min for source freeze/review, 5 min for lab checks/bootstrap, 45 min for solve/export, 5 min for offline verification, 3 min for builder teardown. If the lab cannot safely fit these floors or the disk/memory/egress controls cannot be verified, hold; do not resize or retry with relaxed limits. Check host and VM free space every 10 s during bootstrap/solve/export, abort on bad/missing sample, threshold breach, OOM, egress surprise or loss of endpoint identity. A reserve is not a disk quota; if sample latency cannot protect the VM, require an independently approved hard boundary first.

### Phase 0 APT input closure (design; not run)

The Dockerfile has **three distinct APT transactions**, not one flattened package list. Use one private artifact store keyed by SHA-256 and three immutable action manifests. For each transaction record the requested roots, effective solver policy, install/upgrade/removal/retain actions, reasons, and resulting state. For each acquired `.deb`, bind name, epoch-bearing version, architecture, source and authenticated index, pool filename, byte length and SHA-256. Bind inherited retained packages to the accepted input inventory; do not imply they were fetched from the replay indexes.

| Transaction | Exact roots from `Dockerfile` | Start state and lineage |
| --- | --- | --- |
| Build tools | `python3 make g++ git pkg-config libsecret-1-dev` | Begin from the prepared `base` stage: exact Node `linux/arm64` child `sha256:932a44adcdb8f5dfbf00f00eb38da8d22b450b2ad258b6d1b2319beca823bfbd` plus the environment and Corepack preparation at `Dockerfile:3-5`. Record the actual starting state. |
| Runtime tools | `tini curl unzip zip apache2-utils iproute2 rsync git-lfs` | Start independently from the same prepared `base`, not from `build`. Record the successful post-install state after `git lfs install` and APT-list cleanup, including Git configuration effects. |
| Docker tools | `docker-ce-cli=5:28.5.2-1~debian.12~bookworm docker-buildx-plugin docker-compose-plugin` | Inherit the verified post-runtime state in `dokploy`. Record its state before and after adding Docker's Bookworm `stable` ARM64 source with its dedicated keyring, retaining the Debian sources. Keep the CLI's exact epoch pin and record exact solver-selected versions and origins of the unpinned plugins. Record the resulting state after APT-list cleanup. No Docker engine is a root. |

Original command boundaries (source reference, **not an execution recipe**):

- [`Dockerfile:9`](../../Dockerfile#L9): `apt-get update && apt-get install -y python3 make g++ git pkg-config libsecret-1-dev && rm -rf /var/lib/apt/lists/*`.
- [`Dockerfile:30`](../../Dockerfile#L30): `apt-get update && apt-get install -y tini curl unzip zip apache2-utils iproute2 rsync git-lfs && git lfs install && rm -rf /var/lib/apt/lists/*`.
- [`Dockerfile:33–39`](../../Dockerfile#L33-L39) creates `/etc/apt/keyrings` with mode `0755`, fetches Docker's key to `/etc/apt/keyrings/docker.asc`, and writes an architecture-scoped `signed-by` source for Docker Bookworm `stable` to `/etc/apt/sources.list.d/docker.list`. It then runs `apt-get update`, `apt-get install -y docker-ce-cli=5:28.5.2-1~debian.12~bookworm docker-buildx-plugin docker-compose-plugin`, and `rm -rf /var/lib/apt/lists/*`, chained with `&&`. The final rclone pipeline is part of the same original `RUN` but outside the APT closure; an APT-only replay stops before it and cannot qualify that layer.

Preserve the Dockerfile's default **Recommends** behavior. Hash and retain the start-state artifacts; record APT/dpkg versions, native and foreign architectures, effective configuration, sources/preferences, dpkg status/selections, holds, auto/manual marks, and relevant filesystem and configuration changes before and after each transaction. The active base sources are Debian Bookworm, updates and security; commented Snapshot URLs are not active. Retain exact keyring bytes and SHA-256s and independently review accepted Debian signer authority and Docker primary `9DC858229FC7DD38854AE2D88D81803C0EBFCD88` with signing subkey `D3306A018370199E527AE7997EA0A9C3F273FCD8`. Keep the trust roots separate. Verify Release identity, signatures, signer, freshness and complete relevant index coverage, then verify each signed index and package stanza. Any historical Snapshot expiry exception must be explicitly approved and source-local; it must not weaken signature verification or permit insecure sources.

**Current byte evidence only.** Host-only readback matched the compressed index length and SHA-256 *declared by* each of four retained `InRelease` files (three Debian, one Docker); `/tmp/dokploy-apt-metadata-readback.oKiZau/readback.log`, SHA-256 `de62bc3b9f2538ed994c42e656218db40e91f970aa58029dad6c85a04a497acc`. The [RES-0010](../project/RESEARCH.md#res-0010--signed-bookworm-arm64-metadata-for-the-pinned-docker-cli) Docker files have SHA-256 `40aba59dac4c3b81dc8b765eea19286b57848c1c1fcd98ec77ae446c6022cdb1` (`InRelease`) and `14b49e859fc212d63885b491e75b890f7dd5be3646209bd1a0fbc26b47c66b48` (`Packages.gz`). The CLI stanza describes `dists/bookworm/pool/stable/arm64/docker-ce-cli_28.5.2-1~debian.12~bookworm_arm64.deb`, `14329528` bytes, SHA-256 `f301ff2b4cfa3b5d2bf38dd98ef27029b45cb254a988bcf3f6132c9c30a1c7ce`. This does not independently verify the signatures, signers, freshness or completeness of those files, or verify the `.deb` payload.

Keep the handoffs separate:

1. Approve the exact isolated native ARM64 lab/profile, named operator and reviewer, bounded window and private evidence location. Separate acquisition from replay; any acquisition network use must be explicitly authorized, anonymous and destination-constrained. Independently admit the retained materials.
2. Resolve and cold-replay each transaction from its exact start state using the reviewed store and manifest with worker egress denied. Match the planned actions and resulting state, and require a clean dpkg audit. Missing or altered metadata or payloads and unavailable exact pins must fail before install, without fallback.
3. Obtain independent review before candidate-build authorization. APT qualification does not close Corepack/pnpm inputs ([RES-0011](../project/RESEARCH.md#res-0011--cold-corepack-and-pnpm-legacy-deploy-replay)) or the separate digest-bound packaged PostgreSQL startup, migration, recovery, native-architecture and release gates.

None of the three closures or cold replays has run. The earlier RES-0010 Podman metadata experiment was outside its brief and receives no gate credit. Separately, [RES-0013](../project/RESEARCH.md#res-0013--bookworm-tools-for-the-inert-rclone-fixture) records independently admitted synthetic-fixture materials (`34` packages, `11,950,408` bytes), a verified-byte isolated installation and `7/7` inert checks. That fixture used different roots and disabled Recommends, so it closes none of the Dockerfile transactions.

### A1. Freeze and audit the exact build context

**Historical freeze recipe — not current A1 authorization.** The previous run used an approved existing private `EVIDENCE_PARENT` outside the checkout, a new directory, no index patching, and no `COPY .` from the dirty checkout. The first hash identifies the `git archive` bytes; the second identifies the exact tar prepared for Buildx. The recipe below is retained to explain the earlier proof only. For the current candidate, replace its two-overlay and tar-format assumptions with the admission rules after the recipe.

```bash
set -euo pipefail
umask 077
command -v gtimeout >/dev/null
gtimeout --version | grep -F 'GNU coreutils'
python3 -c 'import sys; assert sys.version_info >= (3, 11), sys.version'
repo=$(cd "$(git rev-parse --show-toplevel)" && pwd -P)
parent=$(cd "${EVIDENCE_PARENT:?approved private directory required}" && pwd -P)
case "$parent/" in "$repo/"*) exit 1;; esac
export COPYFILE_DISABLE=1
E=$(mktemp -d "$parent/dokploy-packaged.XXXXXXXX")
S="$E/source"; cfg="$E/docker-config"
mkdir "$S" "$cfg"
df -Pk "$E" | awk 'NR==2 {ok=($4 >= 15*1048576)} END {exit !ok}'
printf '{}\n' > "$cfg/config.json"
base=$(git -C "$repo" rev-parse --verify '5c7ae73db315^{commit}')
test "$base" = 5c7ae73db3158d4d5b352751fecf0f820994d138
printf '%s\n' "$base" > "$E/source.commit"
gtimeout -k 5s 2m git -C "$repo" archive --format=tar 5c7ae73db315 > "$E/base.tar"
git -C "$repo" ls-tree -r "$base" > "$E/git-tree.txt"
gtimeout -k 5s 2m tar -xpf "$E/base.tar" -C "$S"  # preserve archived modes, no dereference
test "$(cd "$repo/apps/dokploy" && pwd -P)" = "$repo/apps/dokploy"
for p in Dockerfile apps/dokploy/migration.ts; do
  test -f "$repo/$p" && test ! -L "$repo/$p" && test -f "$S/$p" && test ! -L "$S/$p" || exit 1
  cat "$repo/$p" > "$S/$p"     # retain Git archive mode
done
(cd "$S"; shasum -a 256 Dockerfile apps/dokploy/migration.ts pnpm-lock.yaml) > "$E/overlay-lock.sha256"
(cd "$S"; shasum -a 256 -c /dev/stdin) <<'EOF'
95814cf6f1a6a6596141f63f6e2adf2ee8c9c8e16a2288f66d3a227145a2cb23  Dockerfile
076c77e05aad6ac05aadcc3f3ec981ffdf7edbe1b702454bccf1baf9afefd53c  apps/dokploy/migration.ts
64d2bc87978acd09324eae5c372e80c802ba7c0e7f848ee6682ae01af5bf8685  pnpm-lock.yaml
EOF
gtimeout -k 5s 2m tar -cf "$E/context.tar" -C "$S" .  # preserve symlinks; no -h
gtimeout -k 5s 2m python3 - "$E" <<'PY'
import hashlib, pathlib, re, sys, tarfile
p = pathlib.Path(sys.argv[1])
def check(ok, why):
    if not ok: raise SystemExit(why)
def members(name):
    out = {}
    with tarfile.open(p / name) as t:
        for m in t:
            n = m.name.removeprefix('./').rstrip('/')
            if n == '.': n = ''
            check(not n.startswith('/') and '..' not in n.split('/'), 'unsafe member: ' + n)
            if m.isdir(): continue
            check(n not in out, 'duplicate member: ' + n)
            if m.isfile(): out[n] = ('file', m.mode & 0o777, hashlib.file_digest(t.extractfile(m), 'sha256').hexdigest())
            elif m.issym(): out[n] = ('link', m.mode & 0o777, m.linkname)
            else: raise SystemExit('unexpected tar member type: ' + n)
    return out
base, ctx = members('base.tar'), members('context.tar')
check(base.keys() == ctx.keys(), 'archive member set changed')
check({n for n in ctx if ctx[n] != base[n]} == {'Dockerfile','apps/dokploy/migration.ts'}, 'unexpected overlay set')
check(all(base[n][:2] == ctx[n][:2] for n in ctx), 'archive member type/mode changed')
check({n:v[2] for n,v in ctx.items() if v[0]=='link'} == {
    'apps/dokploy-next/public':'../dokploy/public',
    'apps/dokploy/__test__/drop/zips/payload/link':'/etc/passwd'}, 'unexpected link set')
example = {'apps/api/.env.example','apps/dokploy/.env.example','apps/dokploy/.env.production.example'}
sensitive = re.compile(r'(^|/)(\.git($|/)|\.env[^/]*$|\.(npmrc|netrc|git-credentials|dockercfg)$|id_(rsa|ed25519)(\..*)?$|[^/]*\.(pem|p12|pfx|key)$)', re.I)
check(not [n for n in ctx if sensitive.search(n) and n not in example], 'unexpected credential-like archive member')
with (p/'context.members.tsv').open('w') as f:
    for n,v in sorted(ctx.items()): print(n, *v, sep='\t', file=f)
PY
(cd "$E"; shasum -a 256 base.tar context.tar git-tree.txt context.members.tsv) > "$E/source.sha256"
```

Requires Python ≥3.11. Before approving A2, independently review the entire archive inventory and archived content for secrets, generated outputs, Git LFS pointer/submodule dependencies and build-time scripts. Review examples as examples; never scan/read the live `.env`, registry credentials, Git credentials or SSH keys. The name filter is a backstop, not a content audit. Workspace manifests and lockfile, required sources and `.env.production.example` must be present. The tracked `/etc/passwd` symlink is a test fixture; review it only as literal link text, not resolved on the host or consumed by build scripts. Reject unexpected links, content, missing inputs, and case or symlink collisions. Hash and review the frozen bytes, not the mutable checkout.

**The build-context transport determines whether the ignore sidecar is applied.** The pinned Dockerfile frontend gives `Dockerfile.dockerignore` precedence for a local-directory context, but returns the unpacked stdin tar as a prebuilt state before applying local exclusions. Reading the sidecar does not remove any member from that state. For the proposed A2 stdin build, treat every admitted member as available to `COPY . .` and context bind mounts. Do not silently prune to match the sidecar: any pre-archive exclusion needs an explicit allowlisted delta and independent review. See the [BuildKit v0.30.0 archive context](https://github.com/moby/buildkit/blob/v0.30.0/frontend/dockerui/context.go#L106-L147) and [Dockerfile frontend 1.29.0 context selection](https://github.com/moby/buildkit/blob/dockerfile/1.29.0/frontend/dockerui/config.go#L420-L477). This is a source finding. Before A2, require a positive inert membership comparison of the pinned frontend's stdin-tar and directory routes, and confirm required bind sources are visible. Do not use a successful solve as a proxy for membership checks.

In that membership check, use the same three regular-file markers for both routes. Root `.dockerignore` excludes only `root-only`; `Dockerfile.dockerignore` excludes only `sidecar-only`. Compare an exported inert `COPY . .` result, after confirming the intended frontend digest. With both ignore files present, the directory result must contain `root-only` and `neither` but not `sidecar-only`. The uncompressed stdin tar result must contain all three. As a fallback control, the directory result without the sidecar must exclude only `root-only`. These are independently reviewed source predictions, not observations. Verify required bind sources by exact path and type separately.

The coordinator froze a context at `/tmp/dokploy-baseline-source.8g9bv7_t` with Python 3.12.12 and 120 s subprocess bounds. Its `context.tar` SHA-256 `9fbcbd07da3a457762138beb8e21532a75e657a5690278c16c2c45249823bbe8` passed [independent archive review](../project/prove/claims/disposable-packaged-baseline.md#prepared-and-observed) as a pre-Railpack snapshot only. Retain its exact bytes as evidence; **do not use it for A2 of the current candidate.** The recipe above verifies only two overlays and cannot admit the new installer bind source.

Before A2, revise A1 for the final reviewed source and materials. Enumerate each allowed modification and addition with its path, type, mode, and expected SHA-256. Verify exact archive membership and both directions of the delta from the base: reject an expected addition missing, an extra path, a changed digest or mode, and a symlink substituted for a regular file. Verify that all bind sources referenced by the reviewed Dockerfile, including `scripts/install-railpack.sh`, are regular files in the admitted archive. Record and independently review a new `source.sha256`; no previous archive or candidate hash authorizes the revised solve.

The bidirectional file comparison does not admit the tar encoding by itself. The independent synthetic check confirmed comparisons in Python's normalized non-directory view, but that view can hide noncanonical directory names, alternate regular-file type flags, and bytes after the first archive. Before using tar on stdin, also verify the raw framing and a complete inventory including directories, metadata and ancestors. Reject ambiguous path aliases, case-fold collisions at any ancestor, noncanonical entry types or special modes, unapproved extended headers, and appended archives or stray data. Establish that the admitted writer and BuildKit path handling agree for that format; a Python-only parse is not that evidence. The current candidate archive has not been frozen or admitted.

**Source overlay precheck (not an A1 freeze).** Against Git base `5c7ae73db3158d4d5b352751fecf0f820994d138`, the proposed delta for the current self-hosted Dockerfile is two replacements and four additions, all regular files. These readbacks identify the current source only; the offline recipe and admitted materials will need a new manifest.

| Action | Path | Proposed archive mode | Read-back SHA-256 |
| --- | --- | --- | --- |
| Replace | `Dockerfile` | `0644` | `32d8478ae4aed9ecb661037271c0907b4c20ba7a86ee8e7e94a8cb1495905622` |
| Replace | `apps/dokploy/migration.ts` | `0644` | `076c77e05aad6ac05aadcc3f3ec981ffdf7edbe1b702454bccf1baf9afefd53c` |
| Add | `scripts/install-railpack.sh` | `0755` | `45ac0c8ff45d8fb628ed7c2ee5ffe44b723a6ba1fde0a898c2a152f484725639` |
| Add | `scripts/install-nixpacks.mjs` | `0644` | `99161988b58d48a48afb7343c65c7bf74a5578cc25f83cafccd5ef5116646970` |
| Add | `scripts/nixpacks-v1.41.0.manifest` | `0644` | `69e4fbe6947a5d96a2aafc9788a0a5f27c3465a9bbe443817161660328808eb0` |
| Add | `scripts/nixpacks-v1.41.0.LICENSE` | `0644` | `e15b5627f95225fa6d89176e806daa0abcad491006db7da981905a769d2d8f46` |

Set modes on staged copies only; the retained worktree notice is `0600`. Exclude the release-workflow, documentation, and test-only worktree changes from this proposed delta rather than copying the checkout. That preserves their base versions where they are tracked; it does not establish that a hosted release uses this private context. Reconfirm the six digests and all four installer bind sources against the reviewed recipe at freeze time. This Dockerfile still uses a mutable rclone installer; do not run A2 from this readback.

### A2. Build once, export privately, verify offline

Continue in the A1 Bash session or set `E` to the new private A2 directory containing the verified reused evidence and set `cfg="$E/docker-config"`. Put the approved private tool directories on PATH: GNU `gtimeout` 9.12 is staged at `/tmp/dokploy-coreutils.kg4jo1ji/gtimeout`, and the source freeze used Python 3.12.12. Set `LAB_BUILDX` to the existing private Buildx v0.30.1 executable from the [parser replay](prototypes/dockerfile-image-input-pins.md#independent-gate); install only that executable as `$cfg/cli-plugins/docker-buildx`, not the previous Docker config or context. Set `LAB_BUILDKIT_MANIFEST` and `LAB_BUILDKIT_CONFIG` to the retained raw registry response bodies for the platform manifest and config (not reserialized JSON). Start only after the evidence and egress reviews above. On failure retain the phase/exit status; timeout or partial export is not a candidate.

```bash
set -euo pipefail
umask 077
mkdir -p "$cfg"
printf '{}\n' > "$cfg/config.json"
mkdir "$cfg/cli-plugins" "$cfg/home"
printf '%s  %s\n' 4e2e9df29ad628bd6bf94d0be194833683c3a12eb4fd578d3983b6afafdbeabb "$(command -v gtimeout)" | shasum -a 256 -c
python3 -c 'import sys; assert sys.version_info[:3] == (3, 12, 12), sys.version'
install -m 0700 "${LAB_BUILDX:?approved private plugin path required}" "$cfg/cli-plugins/docker-buildx"
printf '%s  %s\n' 48567264b45ee810e26fc805e5628a98ba27ddaf44506ea3c266544f68a30b2b "$cfg/cli-plugins/docker-buildx" | shasum -a 256 -c
profile=dokploy-migration
sock="unix://$HOME/.colima/$profile/docker.sock"
test -S "${sock#unix://}"
ref=docker.io/moby/buildkit@sha256:b5c028faaade120f07ba841a0a0ff7a167e987a49590bed4261b495b2e1236be
run=$(printf '%s' "${E##*.}" | tr '[:upper:]' '[:lower:]')
[[ $run =~ ^[a-z0-9]+$ ]]
name="dokploy-q-$run"; tag="dokploy-disposable:$run"
d() { env -i HOME="$cfg/home" PATH="$PATH" gtimeout -k 3s 15s docker --config "$cfg" --host "$sock" "$@"; }
vm() { gtimeout -k 2s 8s colima ssh --profile "$profile" -- "$@"; }
engine() { d info --format '{{.ID}}'; }
gtimeout -k 3s 15s colima status --profile "$profile"
test "$(vm uname -m)" = aarch64
id=$(engine); test -n "$id"
test "$id" = "$(vm docker --host unix:///var/run/docker.sock info --format '{{.ID}}')"
[[ $(d info --format '{{.OSType}} {{.Architecture}} {{.Swarm.LocalNodeState}}') == 'linux aarch64 inactive' ]]
root=$(d info --format '{{.DockerRootDir}}'); test -n "$root"
d info --format '{{.ID}} {{.OSType}} {{.Architecture}} {{.NCPU}} {{.MemTotal}} {{.DockerRootDir}} {{.Swarm.LocalNodeState}}' > "$E/engine.txt"
read -r _ _ _ cpus ram _ _ < "$E/engine.txt"
test "$cpus" -ge 4 && test "$ram" -ge 8053063680 || exit 1  # 8 GiB configured, guest kernel overhead allowed
d version > "$E/docker.version"; d buildx version > "$E/buildx.version"
grep -Eq '[[:space:]]v0\.30\.1([[:space:]]|$)' "$E/buildx.version"
cp "${LAB_BUILDKIT_MANIFEST:?raw platform manifest required}" "$E/buildkit.manifest.json"
cp "${LAB_BUILDKIT_CONFIG:?raw config required}" "$E/buildkit.config.json"
d image inspect "$ref" > "$E/buildkit.inspect.json"
python3 - "$E" "$ref" <<'PY' > "$E/buildkit.engine-id"
import hashlib, json, pathlib, sys
p, ref = pathlib.Path(sys.argv[1]), sys.argv[2]
def digest(raw): return 'sha256:' + hashlib.sha256(raw).hexdigest()
def check(ok, why):
    if not ok: raise SystemExit(why)
m = (p/'buildkit.manifest.json').read_bytes()
c = (p/'buildkit.config.json').read_bytes()
check(digest(m) == ref.split('@')[1], 'BuildKit manifest mismatch')
check(json.loads(m)['config']['digest'] == digest(c) ==
      'sha256:9ad0bfd0970d33c76ea367b2c51653c14c97a39a748d8a66da25d01010abf8fa',
      'BuildKit manifest/config mismatch')
raw = json.loads(c)
rows = json.loads((p/'buildkit.inspect.json').read_text())
check(len(rows) == 1, 'ambiguous BuildKit selection')
image = rows[0]
check((image['Os'], image['Architecture']) == (raw['os'], raw['architecture']) ==
      ('linux', 'arm64'), 'wrong BuildKit platform')
check(any(r in image['RepoDigests'] for r in (ref, ref.removeprefix('docker.io/'))),
      'wrong BuildKit repository digest')
check(image['Id'] in (digest(m), digest(c)), 'unbound BuildKit engine ID')
check(image['RootFS']['Layers'] == raw['rootfs']['diff_ids'], 'wrong BuildKit rootfs')
check(all(image['Config'].get(k) == raw['config'].get(k)
          for k in ('Entrypoint', 'Cmd', 'Env', 'WorkingDir', 'User')),
      'wrong BuildKit launcher configuration')
print(image['Id'])
PY
free_kib() { awk 'NR==2 { if ($4 ~ /^[0-9]+$/) print $4 }'; }
space() {
  local host guest
  host=$(df -Pk "$E" | free_kib) && guest=$(vm df -Pk "$root" | free_kib) || return 1
  [[ $host =~ ^[0-9]+$ && $guest =~ ^[0-9]+$ ]] || return 1
  printf '%s %s %s\n' "$(date -u +%FT%TZ)" "$host" "$guest" >> "$E/free-kib.log"
  (( host >= $1 * 1048576 && guest >= $2 * 1048576 ))
}
space 15 25
(cd "$E"; shasum -a 256 -c source.sha256)

# Wrapper: cancel the bounded client on a failed resource/identity sample;
# the EXIT trap also removes the per-run BuildKit daemon and its state.
td() { local limit=$1; shift; exec env -i HOME="$cfg/home" PATH="$PATH" \
  gtimeout -s TERM -k 15s "$limit" docker --config "$cfg" --host "$sock" "$@"; }
bounded() {
  (td "$@") <&0 & client=$!
  while kill -0 "$client" 2>/dev/null; do
    if ! space 8 10 || ! test "$id" = "$( (td 10s info --format '{{.ID}}') )"; then
      kill -TERM "$client" 2>/dev/null || :
      wait "$client" || :; client=''
      return 70
    fi
    sleep 10
  done
  local rc=0; wait "$client" || rc=$?; client=''
  return "$rc"
}
# Unique names only. Assert absence before arming cleanup.
ct="buildx_buildkit_$name"; vol="${ct}_state"
d ps -a --format '{{.Names}}' > "$E/containers.before"
d volume ls --format '{{.Name}}' > "$E/volumes.before"
! grep -Fx "$ct" "$E/containers.before" || exit 1
! grep -Fx "$vol" "$E/volumes.before" || exit 1
client=''
cleanup() {
  local rc=$? clean=0
  trap - EXIT INT TERM
  if [ -n "$client" ]; then kill -TERM "$client" 2>/dev/null || :; wait "$client" || :; fi
  if test "$id" = "$( (td 10s info --format '{{.ID}}') )"; then
    (td 120s buildx rm "$name") || clean=1
    (td 10s ps -a --format '{{.Names}}') > "$E/containers.after" || clean=1
    (td 10s volume ls --format '{{.Name}}') > "$E/volumes.after" || clean=1
    if grep -Fx "$ct" "$E/containers.after" || grep -Fx "$vol" "$E/volumes.after"; then clean=1; fi
  else clean=1
  fi
  printf 'phase_exit=%s cleanup_failed=%s\n' "$rc" "$clean" > "$E/exit.txt"
  if [ "$clean" -ne 0 ]; then exit 71; fi
  exit "$rc"
}
trap cleanup EXIT; trap 'exit 130' INT; trap 'exit 143' TERM
(td 30s buildx create --name "$name" --node "$name" --driver docker-container \
  --driver-opt "image=$ref" "--platform=linux/arm64" "$sock") > "$E/builder.create"
bounded 4m buildx inspect --bootstrap "$name" > "$E/builder.inspect" 2>&1
# Check running node, endpoint, driver and native platform before solve.
cat "$E/builder.inspect"
```

At this checkpoint stop unless the inspect record has exactly the intended running node/endpoint, `docker-container` driver, approved BuildKit and `linux/arm64` support. Require `test "$(d inspect --type container --format '{{.Image}}' "$ct")" = "$(cat "$E/buildkit.engine-id")"` and retain the container image reference/ID and isolation evidence (no host network, no mounted host files or Docker socket, only dedicated BuildKit state). BuildKit itself is privileged in the VM with this driver; the VM boundary is mandatory. Docker 29.5.2/containerd already reported the pre-positioned image ID as `b5c028…` (manifest), not `9ad0bf…` (config); if another engine form cannot be conclusively bound, hold. If any checkpoint fails, `exit 1` through the trap. Once verified, use this exact invocation (explicit stdin FD so the asynchronous client gets the archive, not `/dev/null`):

```bash
exec 3< "$E/context.tar"
bounded 45m buildx build --builder "$name" --platform linux/arm64 \
  --file Dockerfile --target dokploy --no-cache --pull --progress=plain \
  --provenance=false --sbom=false --tag "$tag" \
  --metadata-file "$E/build.metadata.json" --output "type=docker,dest=$E/image.tar" - \
  <&3 > "$E/build.stdout" 2> "$E/build.progress"
exec 3<&-
(cd "$E"; shasum -a 256 -c source.sha256)
```

Inspect full progress and metadata privately: evidence must show the intended frontend, digest-pinned Node/Pack references, target solve, frozen pnpm install/deploy and successful Docker export, with no unexpected registry, secret/auth requirement, error, skipped stage or payload discrepancy. Record UTC timestamps, command/exit, builder/version/platform, observed upstream resolutions and limitations. Record `buildx.build.ref` when available; require `containerimage.config.digest`. Verify **without loading/extracting** the archive:

```bash
gtimeout -k 5s 5m python3 - "$E" "$tag" <<'PY' > "$E/image.identity.json"
import gzip, hashlib, json, pathlib, sys, tarfile
p, tag = pathlib.Path(sys.argv[1]), sys.argv[2]
meta = json.loads((p/'build.metadata.json').read_text())
def check(ok, why):
    if not ok: raise SystemExit(why)
with tarfile.open(p/'image.tar', 'r:') as t:
    def blob(name):
        m = t.getmember(name); check(m.isfile(), 'not a regular blob: '+name)
        return t.extractfile(m)
    rows = json.load(blob('manifest.json')); check(len(rows)==1, 'not a single image')
    row = rows[0]
    check(row.get('RepoTags') in ([tag], ['docker.io/library/'+tag]), 'unexpected tag')
    raw = blob(row['Config']).read(); digest = 'sha256:'+hashlib.sha256(raw).hexdigest()
    check(digest == meta.get('containerimage.config.digest'), 'export/config digest mismatch')
    c = json.loads(raw)
    check((c.get('os'),c.get('architecture')) == ('linux','arm64'), 'wrong platform')
    check(c['config'].get('WorkingDir') == '/app', 'wrong workdir')
    check(c['config'].get('Entrypoint') == ['/usr/bin/tini','--'], 'wrong entrypoint')
    check(c['config'].get('Cmd') == ['sh','-c','node -r dotenv/config dist-server/wait-for-postgres.mjs && node -r dotenv/config dist-server/migration.mjs && exec node dist-server/server.mjs'], 'wrong launcher')
    layers = row['Layers']; check(layers and len(layers)==len(c['rootfs']['diff_ids']), 'missing layers')
    for name, diffid in zip(layers, c['rootfs']['diff_ids']):
        with blob(name) as layer:
            magic = layer.read(2); layer.seek(0)
            if magic == b'\x1f\x8b':
                with gzip.GzipFile(fileobj=layer) as plain:
                    actual = hashlib.file_digest(plain, 'sha256').hexdigest()
            else:
                actual = hashlib.file_digest(layer, 'sha256').hexdigest()
        check('sha256:'+actual == diffid, 'layer diff ID mismatch: '+name)
with (p/'image.tar').open('rb') as f: archive = hashlib.file_digest(f, 'sha256').hexdigest()
print(json.dumps({'tag':tag,'platform':'linux/arm64','config_digest':digest,
                  'archive_sha256':archive,'build_ref':meta.get('buildx.build.ref'),
                  'exporter_manifest_digest_reported_only':meta.get('containerimage.digest')},indent=2))
PY
(cd "$E"; shasum -a 256 build.metadata.json build.stdout build.progress image.identity.json) > "$E/build-evidence.sha256"
exit 0   # invokes teardown; a teardown failure voids acceptance
```

The archive/config/metadata binding is the local identity; an exporter-reported manifest digest is not a verified registry digest. Preserve the exact tar and source/build records in approved private storage, with credential review of logs before sharing. If A1 fails, no lab resources exist: quarantine or remove only its private staging and unqualified archives after retaining bounded, redacted diagnostics. For an A2 failure never load a partial export; the trap handles the per-run builder and the operator handles only that run’s private files. After acceptance discard expanded staging. Never prune the engine, delete shared/base images, stop another profile, or touch app/DB resources. If teardown is uncertain, quarantine the result and have the lab owner inspect/remove **only** the recorded owned resources on the verified endpoint. A passing artifact allows B design review, not automatic startup.

## B. Packaged migration gate (design only; separate approval)

Load only the independently reviewed A archive into the explicit lab endpoint. Recheck the archive SHA-256 immediately before loading, assert the archive's unique name is unused on that engine, capture load status, then inspect the loaded name once to resolve and record the explicit engine image ID. Do **not** assume that ID is the raw config digest. Bind the selected ID to A by either verifying its raw engine platform manifest (hash against the manifest ID; descriptor config digest against A) and raw config, or by exporting that exact inspected ID and independently checking the re-export's selected platform config bytes against A's config digest and ordered uncompressed layer diff IDs against A. The re-export tar itself need not be byte-identical; the selected image must be unambiguous. Check engine-inspected `Os`/`Architecture`, `/app` workdir, `Entrypoint` and `Cmd` against A. Start by verified engine ID with pull disabled, and inspect each created container's recorded image ID and executable/args before start. Hold on any ambiguous, missing or mismatched binding; load output, an exporter digest, and a tag alone are insufficient.

Pin an approved PostgreSQL image **and major version** compatible with the actual production contract; no production data. Use disposable synthetic passwords/password-backed authentication, a private lab-only network with DNS, no publish, no host mounts or Docker socket for the migration cases, and separate fresh databases/roles per case. Supply `DATABASE_URL` explicitly using the matching network alias and URL-encoded synthetic password (never in evidence); this overrides the `POSTGRES_PASSWORD_FILE` route and avoids the legacy fallback. The image's `.env` is only `PORT=3000` and `NODE_ENV=production`. `POSTGRES_WAIT_TIMEOUT`/`POSTGRES_WAIT_RETRY` are milliseconds (defaults 120000/2000); readiness checks TCP, not database credentials. Set bounded wait, SQL and container deadlines; do not count supervisor kill, timeout, OOM or restart as a migration error.

1. **Denied case — real DDL authorization, not auth/network failure.** Provision a fresh database owned by a separate lab admin. An ordinary fresh `LOGIN` role has `CONNECT` but is not owner, has no privileged memberships or superuser rights, and has no effective database `CREATE` (revoke via `PUBLIC` and the role as needed; no pre-created `drizzle` schema). Review the pinned Drizzle migrator’s initial `CREATE SCHEMA IF NOT EXISTS "drizzle"` path before choosing this restriction. From a peer on the same app network prove TCP, then authenticate over TCP with the same host/database/user/password as the app. Record server/database and `session_user`/`current_user`, effective `CONNECT=true`/`CREATE=false`, and the expected SQLSTATE `42501` for the exact schema DDL in a rollback-only positive control for denial. Abort if it succeeds or fails another way. No injected code, package fixture, altered launch script or network fault.
2. **Run denied case with image defaults** (`tini --` → `sh -c` → packaged wait `&&` migration `&& exec` server), no CMD/entrypoint override, no restart policy. Capture container inspection and combined logs with timestamps to normal exit. Require readiness's reachable marker, `Migration failed` with `42501` for the expected DDL, no `Migration complete` or cleanup-only error, and exit `1` without signal/OOM. Require a redacted PostgreSQL-side record attributing the exact schema DDL and SQLSTATE `42501` to the packaged migrator's backend, intended database and role, separately from the peer probe. Bind administrator pre/post catalog reads to that same database; require no migrated schema/history or app schema changes. To prove short-circuiting, arm a lab VM observer before start, verify full container-lifetime coverage without dropped events, and require packaged wait/migration attempts but no attempt to exec `node dist-server/server.mjs`. Validate sensitivity with the exact server argv filter in a separate short-lived lab control, recording attempt and outcome. If reporting no listener, separately require full-lifetime socket observation scoped to the container's network namespace; a missing HTTP response or start log does not prove it. Hold if required attribution, recorder coverage or controls are missing.
3. **Allowed case — migration outcome only.** Use a different clean DB and ordinary role with the required database and target schema DDL privileges; separately prove matching login/TCP and empty pre-state. Run the exact packaged wait/migration **prefix** from `/app` with tini and dotenv, intentionally stopping after migration so app startup prerequisites are not conflated with schema qualification. Require reachable, `Migration complete`, exit `0` and no failure/cleanup diagnostic. Independently query that database from a separate lab PostgreSQL client: compare the complete multiset of Drizzle `(created_at, hash)` pairs derived from the packaged journal entries and their exact SQL bytes, not from all files in the directory or a set of distinct hashes. Verify namespace-qualified tables, columns, indexes and constraints against the approved candidate and capture catalog pre/post diffs. A health endpoint, log line or exit status alone cannot establish schema advancement. Keep the default full-chain success run for smoke.

Proposed B bounds: 5 min PG startup, 2 min per login/DDL preflight, 5 min per migration attempt, 5 min catalog review and 3 min teardown. A failed/missing prerequisite is a hold, not grounds to grant broader privileges mid-case. Retain only redacted results and identity; remove the exact owned containers, isolated network, disposable volumes/roles and generated credential files after evidence capture, verify cleanup and quarantine on failure. Obtain a resource budget for B before provisioning.

## Later gates and open blockers

- **Smoke/timings (not B):** inspect the actual full-chain server prerequisites before approval. [Server entrypoint](../../apps/dokploy/server/server.ts) uses production mode, defaults to `0.0.0.0:3000`, builds the bundled UI handler unless headless, and may listen before network/Traefik/cron/worker initialization completes. Plan fresh synthetic `BETTER_AUTH_SECRET` or `BETTER_AUTH_SECRET_FILE`, writable disposable Dokploy config paths, and explicit lab-only Docker/Swarm/network/Traefik prerequisites for the self-hosted path; the self-hosted queue is in memory, not a Redis prerequisite. No socket mount until separately approved and limited to this disposable VM. Test default chain, private `/api/trpc/settings.health`, UI/auth/API authorization, jobs and representative deployments with synthetic tenants. Separate initial HTTP listen from usable readiness; collect repeated deployment/API/queue timings with agreed thresholds and parity exclusions. No host port forwarding by default.
- **Recovery (not an image/migration claim):** schema success is not backup verification. Approve recovery owners, data scope (DB and applicable state/config/artifacts), write freeze, integrity and restore checks to a separate disposable target, numeric RPO/RTO, abort/rollback triggers and measured rehearsal before any baseline promotion.
- **Material holds:** execution authorization, approved evidence location, measured free space and isolation, independent frozen-context review, exact plugin and builder identity rechecks, and enforced anonymous egress/redirect review. The builder image is pre-positioned; no builder container, packaged solve or runtime case has been accepted. For B: approved PG version/digest, exact role grants/DDL and expected journal/catalog fixtures, credential/evidence handling, private network, verified exec recorder and reviewed cleanup. Runtime prerequisites, timing/restore thresholds, hosted release index/source binding and `linux/amd64` evidence remain separate. No runtime, release, production or cutover credit from A. Never substitute an engine endpoint, checkout, overlay, architecture, tag-only image, timeout, bad password, fixture, or partial artifact for the stated evidence.
