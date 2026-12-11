# RESEARCH — Dokploy project documentation

The initial documentation bootstrap did not require external research. Record subsequent questions with source URLs, access dates, and versions.

## Dokploy migration research

These entries support the [production migration roadmap](../deployment/bun-astro-sqlite-roadmap.md). Opened primary sources and queried npm manifests on **2026-12-08**. The [repository stack audit](../audits/2026-12-08-tech-stack-audit.md) is the project baseline. Registry results are candidate coordinates and peer ranges, not approved pins or runtime evidence. No dependency graph advisory or transitive license scan was performed; run and review both against the locked candidate before release. Licenses listed below are selected package declarations, not a legal review.

### RES-0001 — Bun-hosted Astro pilot

```yaml
id: RES-0001
question: "Can we use Bun and mixed Astro islands without changing the existing API and auth contracts?"
status: answered
researched_at: 2026-12-08
project_version: "Node 24.22.1, TypeScript 7.0.2, tRPC 11.10.0, Better Auth 1.6.23"
sources:
  - {url: 'https://docs.astro.build/en/recipes/bun/', accessed: 2026-12-08, version: "current unversioned recipe"}
  - {url: 'https://docs.astro.build/en/guides/integrations-guide/node/#mode', accessed: 2026-12-08, version: "Node adapter v11 docs"}
  - {url: 'https://docs.astro.build/en/guides/integrations-guide/react/#combining-multiple-jsx-frameworks', accessed: 2026-12-08, version: "React integration v7 docs"}
  - {url: 'https://ui.shadcn.com/docs/installation/astro', accessed: 2026-12-08, version: "current unversioned recipe"}
  - {url: 'https://trpc.io/docs/server/data-transformers', accessed: 2026-12-08, version: "tRPC v11"}
  - {url: 'https://better-auth.com/docs/concepts/cookies', accessed: 2026-12-08, version: "current unversioned docs"}
  - {url: 'https://registry.npmjs.org/bun/1.4.5', accessed: 2026-12-08, version: "1.4.5"}
  - {url: 'https://registry.npmjs.org/astro/7.4.14', accessed: 2026-12-08, version: "7.4.14"}
  - {url: 'https://registry.npmjs.org/@astrojs%2fnode/11.1.15', accessed: 2026-12-08, version: "11.1.15"}
  - {url: 'https://registry.npmjs.org/@astrojs%2fpreact/6.1.6', accessed: 2026-12-08, version: "6.1.6"}
  - {url: 'https://registry.npmjs.org/@astrojs%2freact/7.1.9', accessed: 2026-12-08, version: "7.1.9"}
  - {url: 'https://registry.npmjs.org/@astrojs%2fcheck/0.9.12', accessed: 2026-12-08, version: "0.9.12"}
  - {url: 'https://registry.npmjs.org/@trpc%2fclient/11.10.0', accessed: 2026-12-08, version: "11.10.0"}
confidence: high
```

**Answer & evidence:** Astro documents Bun usage with compatibility caveats and a standalone Node-targeted adapter. React and Preact can be isolated using `include`; shadcn documents Astro setup. tRPC requires matching serialization on client and server, and [Dokploy uses SuperJSON](../../apps/dokploy/server/api/trpc.ts#L134). Same-origin routing lets the existing server remain responsible for its cookies and [authorization](../../apps/dokploy/server/api/routers/project.ts#L244); verify actual configured flags, route scoping and browser behavior in disposable Dokploy.

| Item | Value |
| --- | --- |
| Researched/project versions | npm manifests: Bun 1.4.5, Astro 7.4.14, Node adapter 11.1.15 (Astro `^7.2.1`), Preact integration 6.1.6 (Preact `^10.6.5 \|\| ^11.0.0`), React integration 7.1.9 (React/DOM majors 17–19). Project currently runs Node/pnpm, not Astro. |
| Compatibility and support | Astro/integration manifests may declare Node engine ranges; those are not a Bun compatibility promise. `@astrojs/check` 0.9.12 declares TS `^5.0.0 \|\| ^6.0.0`: mismatch with Dokploy TS 7.0.2. tRPC client 11.10.0 declares exact server peer 11.10.0 and TS `>=5.7.2`. |
| Dependency/security/license | Astro, Bun, the checked integrations and tRPC client declare MIT; TypeScript declares Apache-2.0. Better Auth stays on its existing pinned server in this phase. Candidate asset and advisory checks are pending. |

**Gap / next check:** Build and run the exact frozen pilot, then check both renderer interactions and role/organization filtering with real sessions. Matching versions alone do not establish any of those results.

### RES-0002 — Bun runtime parity and typed failure handling

```yaml
id: RES-0002
question: "What can upstream compatibility and Effect docs establish before testing the real Bun image?"
status: answered
researched_at: 2026-12-08
project_version: "Node 24.22.1; node-pty 1.1.0; dockerode 4.0.2; ssh2 ~1.16.0"
sources:
  - {url: 'https://bun.com/docs/runtime/nodejs-compat', accessed: 2026-12-08, version: "rolling Bun docs, compatibility reference against Node v26"}
  - {url: 'https://effect.website/docs/v4/error-management/two-error-types/', accessed: 2026-12-08, version: "Effect v4"}
  - {url: 'https://registry.npmjs.org/effect/4.2.1', accessed: 2026-12-08, version: "4.2.1"}
confidence: high
```

**Answer & evidence:** Bun's generic Node API coverage does not prove native add-ons, process behavior or upgrades on a supported Dokploy host. The [terminal handler](../../apps/dokploy/server/wss/docker-container-terminal.ts#L17) binds `ws` to an HTTP upgrade and uses `node-pty` and SSH. Effect 4 separates the typed error channel from defects, so the plan requires testing both at the HTTP boundary.

| Item | Value |
| --- | --- |
| Researched/project versions | Bun candidate 1.4.5 and Effect candidate 4.2.1 (MIT manifests); shipping Dokploy is Node 24.22.1 with the dependencies above. |
| Compatibility and support | Partial API compatibility evidence only. Native dependencies, execution paths, versions and Linux architecture support require exact-image verification; no support or advisory clearance is derived from version availability. |

**Gap / next check:** Compare synthetic Node and Bun runs on the actual Linux candidate; capture terminal/SSH, upgrades, graceful shutdown, scheduling and redacted generic error behavior.

### RES-0003 — PostgreSQL-to-SQLite portability and recovery

```yaml
id: RES-0003
question: "What are the portability, integrity, and backup constraints of moving platform state to SQLite?"
status: answered
researched_at: 2026-12-08
project_version: "PostgreSQL 16 default; Drizzle ORM 0.45.2 and Kit 0.31.9"
sources:
  - {url: 'https://www.postgresql.org/docs/16/app-pgdump.html', accessed: 2026-12-08, version: "PostgreSQL 16"}
  - {url: 'https://orm.drizzle.team/docs/sqlite/connect-bun-sqlite', accessed: 2026-12-08, version: "rolling docs, installation example references an RC"}
  - {url: 'https://bun.com/docs/runtime/sqlite', accessed: 2026-12-08, version: "rolling Bun docs"}
  - {url: 'https://www.sqlite.org/pragma.html', accessed: 2026-12-08, version: "rolling SQLite reference"}
  - {url: 'https://www.sqlite.org/foreignkeys.html#fk_enable', accessed: 2026-12-08, version: "rolling SQLite reference"}
  - {url: 'https://www.sqlite.org/backup.html', accessed: 2026-12-08, version: "rolling SQLite reference"}
  - {url: 'https://www.sqlite.org/wal.html', accessed: 2026-12-08, version: "WAL reference, including WAL-reset fix guidance"}
  - {url: 'https://sqlite.org/releaselog/3_51_3.html', accessed: 2026-12-08, version: "SQLite 3.51.3"}
confidence: high
```

**Answer & evidence:** PostgreSQL `pg_dump` is consistent for one database, not a coordinated snapshot of Dokploy's filesystem or a SQLite import. Drizzle and Bun provide the target driver but do not translate PostgreSQL-specific schema/queries. SQLite's integrity check does not cover foreign-key violations; run both checks. Use a supported SQLite snapshot operation for a live DB and coordinate it with filesystem capture. WAL requires same-host database access; if WAL is selected, require the upstream WAL-reset fix (3.51.3 or later, or a verified fixed backport).

| Item | Value |
| --- | --- |
| Researched/project versions | Existing Drizzle ORM 0.45.2 (Apache-2.0), Kit 0.31.9 (MIT), Better Auth 1.6.23 (MIT, Drizzle peer `^0.45.2`). SQLite is public domain; actual SQLite version embedded in the final Bun image is unknown. |
| Compatibility and support | Deliberate PostgreSQL dialect mismatch. The rolling Drizzle quickstart references RC installs; it does not justify upgrading to an RC. Inspect stable exports and prove generated migrations, transaction semantics, and recovery under the locked versions. |
| Dependency/security | Probe `sqlite_version()` inside the shipped candidate; don't infer it from Bun or host package versions. Verify fixes and advisories against that engine and exact images. |

**Gap / next check:** Reconcile a representative import and restore to a fresh volume using the exact binaries. Counts alone cannot establish role, secret, relationship, or timestamp fidelity.

### RES-0004 — Hosting, staged deploy and production promotion

```yaml
id: RES-0004
question: "What must be true of Alchemy, Docker storage, and production promotion?"
status: answered
researched_at: 2026-12-08
project_version: "Docker CLI 28.5.2 in the default image; host engine and provider not selected"
sources:
  - {url: 'https://alchemy.run/cli/deploy/', accessed: 2026-12-08, version: "rolling Alchemy v2 docs"}
  - {url: 'https://alchemy.run/environments/stages/', accessed: 2026-12-08, version: "rolling Alchemy v2 docs"}
  - {url: 'https://registry.npmjs.org/alchemy/2.0.0-beta.88', accessed: 2026-12-08, version: "2.0.0-beta.88"}
  - {url: 'https://registry.npmjs.org/@alchemy.run%2fdocker/2.0.0-beta.88', accessed: 2026-12-08, version: "2.0.0-beta.88"}
  - {url: 'https://docs.docker.com/engine/storage/bind-mounts/', accessed: 2026-12-08, version: "rolling Docker Engine docs"}
  - {url: 'https://docs.docker.com/engine/swarm/services/', accessed: 2026-12-08, version: "rolling Swarm docs"}
  - {url: 'https://docs.docker.com/dhi/core-concepts/digests/', accessed: 2026-12-08, version: "rolling Docker digest docs"}
  - {url: 'https://sre.google/workbook/canarying-releases/', accessed: 2026-12-08, version: "The Site Reliability Workbook"}
confidence: high
```

**Answer & evidence:** Alchemy documents stage isolation and plan-only preview (`--dry-run`/`alchemy plan`). Docker documents scheduling and mount semantics; default `--mount` fails if a bind source is absent, unlike `--volume`, but neither alone proves the intended disk is mounted. Image digests identify immutable artifacts. SRE's partial, time-limited evaluation translates to an **installation-level** canary for a single-writer stateful cutover, not two writable stores per installation.

| Item | Value |
| --- | --- |
| Researched/project versions | Registry `latest` for both `alchemy` and `@alchemy.run/docker` resolved to 2.0.0-beta.88 (both Apache-2.0). No Alchemy package/provider or target host is selected in Dokploy. |
| Compatibility and support | Both declare Effect `~4.2.0`; Docker provider declares exact Alchemy peer `2.0.0-beta.88`. Effect 4.2.1 fits those ranges. This is an observed prerelease pairing, not a recommendation to accept it or choose Docker as the provider. |
| Dependency/security | Provider capabilities, host/daemon version, state persistence, volume fencing, secrets and immutable image promotion require exact-environment checks; no production support or advisory clearance inferred. |

**Gap / next check:** Qualify the chosen host and provider with approved non-production planning, workload replacement, mount-absence tests and a timed restore before any apply to production.

### RES-0005 — Multi-platform Dockerfile input pins

```yaml
id: RES-0005
question: "Which immutable image references preserve the Dokploy Dockerfile's existing Linux amd64 and arm64 build inputs?"
status: answered
researched_at: 2026-12-08
project_version: "Dockerfile at baseline 5c7ae73db315"
sources:
  - {url: 'https://docs.docker.com/reference/dockerfile/#syntax', accessed: 2026-12-08, version: "rolling Dockerfile reference"}
  - {url: 'https://docs.docker.com/build/building/best-practices/#pin-base-image-versions', accessed: 2026-12-08, version: "rolling Docker build docs"}
  - {url: 'https://registry-1.docker.io/v2/docker/dockerfile/manifests/1', accessed: 2026-12-08, version: "tag 1; anonymous pull token required"}
  - {url: 'https://registry-1.docker.io/v2/library/node/manifests/24.22.1-bookworm-slim', accessed: 2026-12-08, version: "24.22.1-bookworm-slim; anonymous pull token required"}
  - {url: 'https://registry-1.docker.io/v2/buildpacksio/pack/manifests/0.40.11', accessed: 2026-12-08, version: "0.40.11; anonymous pull token required"}
confidence: high
```

**Answer & evidence:** Use the OCI index digest, not a platform child digest, for each of the three [Dockerfile image inputs](../../Dockerfile). Two independent Registry API checks fetched manifests with public pull tokens; the coordinator verified that fetching by tag and by digest returned raw bytes with the same SHA-256 as `Docker-Content-Digest`. Each index has executable `linux/amd64` and `linux/arm64` descriptors (Node declares arm64 variant `v8`); attestations were excluded from this platform check.

| Current input | OCI index digest |
| --- | --- |
| `docker/dockerfile:1` | `sha256:572cebbc2b15e6f84c077742952674889cb63cd5e9b80abdffcbe587b6f19183` |
| `node:24.22.1-bookworm-slim` | `sha256:be8204d4bd327363357f532187b752ff62759c31bedf98e9e18fc08c9cbd605c` |
| `buildpacksio/pack:0.40.11` | `sha256:02dcad901ec15b55456723f8d04415911d32b7be475fc8252f3d0eec33a50e2a` |

The previously pulled Node arm64 digest `sha256:932a44adcdb8f5dfbf00f00eb38da8d22b450b2ad258b6d1b2319beca823bfbd` is the executable child of the proposed Node index, not the portable source reference.

**Gap / next check:** Verify the actual pinned Dockerfile parses in the isolated builder before running its stages. These observations do not attest to publisher identity, vulnerabilities, the package/installer downloads performed by `RUN`, or hosted release reproducibility.

### RES-0006 — ARM64 BuildKit input for the disposable baseline

```yaml
id: RES-0006
question: "Which native ARM64 BuildKit image can the disposable baseline use without a floating builder tag?"
status: answered
researched_at: 2026-12-08
project_version: "Docker 29.5.2 disposable lab; BuildKit 0.30.0"
sources:
  - {url: 'https://github.com/moby/buildkit/releases/tag/v0.30.0', accessed: 2026-12-08, version: "0.30.0"}
  - {url: 'https://docs.docker.com/build/builders/drivers/docker-container/', accessed: 2026-12-08, version: "rolling driver documentation"}
  - {url: 'https://registry-1.docker.io/v2/moby/buildkit/manifests/v0.30.0', accessed: 2026-12-08, version: "0.30.0; anonymous pull token required"}
confidence: high
```

**Answer & evidence:** Two independent public manifest checks confirmed the index `sha256:0168606be2315b7c807a03b3d8aa79beefdb31c98740cebdffdfeebf31190c9f` and its `linux/arm64` child `docker.io/moby/buildkit@sha256:b5c028faaade120f07ba841a0a0ff7a167e987a49590bed4261b495b2e1236be`. The raw 2,261-byte child matched its digest and index descriptor size; it declares config digest `sha256:9ad0bfd0970d33c76ea367b2c51653c14c97a39a748d8a66da25d01010abf8fa`. The digest-only pull was staged in the dedicated disposable lab with empty client credentials. On this engine, `docker image inspect` reports the child manifest digest as `.Id`, not the separate config digest; verify both bindings instead of treating them as interchangeable.

**Gap / next check:** No BuildKit container was started. When a solve is authorized, bind its builder container to the approved image descriptor and verify the adapter, environment and cleanup. These facts do not approve downstream installer egress or qualify a Dokploy image.

### RES-0007 — Versioned Railpack release assets

```yaml
id: RES-0007
question: "Can the self-hosted Dockerfile install its existing Railpack version without executing an installer downloaded at build time?"
status: answered
researched_at: 2026-12-08
project_version: "Railpack v0.15.4"
sources:
  - {url: 'https://api.github.com/repos/railwayapp/railpack/releases/tags/v0.15.4', accessed: 2026-12-08, version: "v0.15.4 immutable release"}
  - {url: 'https://github.com/railwayapp/railpack/releases/download/v0.15.4/checksums.txt', accessed: 2026-12-08, version: "v0.15.4 release asset"}
  - {url: 'https://github.com/railwayapp/railpack/blob/v0.15.4/install.sh', accessed: 2026-12-08, version: "v0.15.4 tagged source"}
  - {url: 'https://github.com/railwayapp/railpack/blob/v0.15.4/LICENSE', accessed: 2026-12-08, version: "v0.15.4 MIT notice"}
  - {url: 'https://github.com/curl/curl/blob/curl-7_88_1/docs/cmdline-opts/max-filesize.d', accessed: 2026-12-08, version: "curl 7.88.1 known-size behavior"}
  - {url: 'https://github.com/curl/curl/blob/curl-8_4_0/docs/cmdline-opts/max-filesize.d', accessed: 2026-12-08, version: "curl 8.4.0 streaming behavior"}
confidence: high
```

**Answer & evidence:** The stable release API reports `immutable: true`. Its published asset digests agree with the upstream 669-byte `checksums.txt` (SHA-256 `6126f0c6383daed3cd3603a291167d4bfb2b90a8324cf276100ba2b37cc738dc`). Independent full archive reads matched both digests, with HTTPS redirects from `github.com` to `release-assets.githubusercontent.com`. Both gzip tarballs contain `LICENSE`, `README.md`, and one root-level regular executable member `railpack` (mode `0755`). Do not substitute Nixpacks' `aarch64` asset label for Railpack's `arm64`.

| Image platform | Release asset | Size (bytes) | SHA-256 |
| --- | --- | ---: | --- |
| `linux/amd64` | `railpack-v0.15.4-x86_64-unknown-linux-musl.tar.gz` | 7,874,587 | `459d86f5a9d8698bee8c7be4f224a305f51158fe5f44eb528255dfd568e4eaf1` |
| `linux/arm64` | `railpack-v0.15.4-arm64-unknown-linux-musl.tar.gz` | 7,246,914 | `035856398a88894a7e57dbea44e8c88aacca33a86900d3b8c7750216b424806f` |

**Gap / next check:** No release executable ran. Preserve the archive's full MIT notice: the tagged installer extracts the whole archive, and no separate notice path was found for the final image. Verify the image notice and any bundled dependency notices for both targets. The publisher's hash establishes content identity, not full build reproducibility, release signing, or runtime behavior. Test platform mapping, checksum and failure behavior before accepting the source change. Do not interpret `curl --max-filesize` as a hard cap on unknown-length transfers with the Bookworm curl 7.88.1 line; upstream first documents streaming enforcement in 8.4.0, and the selected curl/libcurl revisions still need exact APT evidence.

### RES-0008 — Versioned rclone and Nixpacks release assets

```yaml
id: RES-0008
question: "Which Linux archives can replace the floating rclone and Nixpacks installer scripts in subsequent source slices?"
status: answered
researched_at: 2026-12-08
project_version: "rclone v1.76.0; Nixpacks v1.41.0"
sources:
  - {url: 'https://downloads.rclone.org/version.txt', accessed: 2026-12-08, version: "rclone v1.76.0 at observation"}
  - {url: 'https://downloads.rclone.org/v1.76.0/SHA256SUMS', accessed: 2026-12-08, version: "v1.76.0"}
  - {url: 'https://api.github.com/repos/rclone/rclone/releases/tags/v1.76.0', accessed: 2026-12-08, version: "v1.76.0"}
  - {url: 'https://api.github.com/repos/railwayapp/nixpacks/releases/tags/v1.41.0', accessed: 2026-12-08, version: "v1.41.0"}
  - {url: 'https://github.com/railwayapp/nixpacks/blob/v1.41.0/install.sh', accessed: 2026-12-08, version: "v1.41.0 tagged source"}
confidence: high
```

| Target | Archive | Published SHA-256 |
| --- | --- | --- |
| rclone Linux amd64 | `rclone-v1.76.0-linux-amd64.zip` | `b00f00b3266c3764413afe599d3ec316f6f43b3e0ea8a0bc1d186d2133e46df7` |
| rclone Linux arm64 | `rclone-v1.76.0-linux-arm64.zip` | `ee169016675e23a69d77240565133ff7dbc9b33d16fa8f7053d4af39f1eaeb78` |
| Nixpacks Linux amd64 | `nixpacks-v1.41.0-x86_64-unknown-linux-musl.tar.gz` | `0f55de7874507b9cf7502113120bd96f2ab6979f78d10eaf2eb2ade9207b3af6` |
| Nixpacks Linux arm64 | `nixpacks-v1.41.0-aarch64-unknown-linux-musl.tar.gz` | `912bd02dd2bb6f9c3a9ed965fe8a68b4aa318dc7a2546e2eca6f2806a894ba39` |

**Answer & evidence:** Two public metadata checks reported the same expected hashes. rclone's versioned downloads from `downloads.rclone.org` served ZIP byte ranges without a redirect. Its checksum text and GitHub release metadata agreed; no PGP-signature verification or whole-ZIP hash check was done. The ZIP central directories place a regular `rclone` executable under the versioned directory along with documentation. Full Nixpacks tarball reads matched the published API digests after one GitHub release-asset redirect; each contained only a regular `0755` file named `nixpacks`. The tagged Nixpacks installer selects musl for Linux; substituting the GNU archive would change that choice.

**Gap / next check:** These are inputs for separate reversible changes, not approvals or runtime results. Confirm existing executable destinations and any man-page, compatibility, or override requirements; lock and verify the chosen complete downloads before extraction. Resolve the mutable Nixpacks installer version lookup separately, and never use a floating fallback.

### RES-0009 — Inputs for a network-isolated native baseline build

```yaml
id: RES-0009
question: "What must be acquired and verified before the self-hosted ARM64 image can be built without Internet access?"
status: answered
researched_at: 2026-12-08
project_version: "5c7ae73db315 with the Dockerfile and migration overlays in the frozen Phase 0 context"
sources:
  - {url: 'https://github.com/nodejs/corepack#offline-workflow', accessed: 2026-12-08, version: "Corepack offline workflow"}
  - {url: 'https://docs.docker.com/reference/dockerfile/#run---network', accessed: 2026-12-08, version: "Dockerfile RUN network modes"}
  - {url: 'https://docs.docker.com/build/buildkit/configure/', accessed: 2026-12-08, version: "BuildKit configuration"}
  - {url: 'https://docs.docker.com/engine/install/debian/#install-using-the-apt-repository', accessed: 2026-12-08, version: "Docker Debian repository"}
confidence: high
```

**Observed in the frozen candidate:** The pinned ARM64 Node base's active APT sources use `http://deb.debian.org/debian` (`bookworm`, `bookworm-updates`) and `http://deb.debian.org/debian-security` (`bookworm-security`), with Debian's archive keyring. Its commented `20261027T000000Z` snapshot entries are not active. The [Dockerfile](../../Dockerfile) runs three transactions: Debian build packages, Debian runtime packages from a fresh base, then Debian plus Docker packages from the result of the first runtime transaction. The explicit Docker CLI version does not fix the plugin versions, transitive dependencies, Recommends, or upgrades. The archive's existing offline review does not qualify APT resolution.

**JavaScript inputs:** Corepack's pnpm `10.34.9` bootstrap is independent of the workspace lock. Frozen install and production deploy must both be replayed from reviewed platform inputs. Lockfile integrity covers the package tarballs, not further requests by their scripts. For example, `node-pty@1.1.0` has no bundled Linux ARM64 prebuild; test an offline compile with verified headers. `better-sqlite3@12.6.2` can request a prebuild, `esbuild@0.25.0` can attempt an unlocked recovery fetch when its platform package is absent, and workspace install can run `@scarf/scarf@1.4.0` telemetry. Final-stage pruning does not prevent earlier hooks from executing. No hook or build ran in this review.

**Recommendation, not an approved boundary:** Separate acquisition from execution. Freeze signed upstream APT metadata and per-transaction verified package closures, the pnpm bootstrap and store, and each required installer archive. Review package lifecycle policy and native outcomes. Replay with no network for Dockerfile `RUN` instructions, and independently fence the worker's network: frontend/base/external-stage resolution happens outside `RUN`. Prove cold resolution from preloaded objects or a restricted read-only OCI mirror with no upstream fallback. Do not substitute proxy environment variables or DNS filtering for enforced isolation. The reviewed archive must be regenerated and rechecked against any new Dockerfile and material manifest.

**First cold OCI control (design only):** After independent admission of the worker fence and the exact ARM64 worker, frontend, Node and Pack OCI material (indexes, selected manifests, configs and blobs), use a fresh worker store and a minimal pinned definition with no `RUN` to materialize the Node base and one known Pack-stage file. This checks frontend, base and external-stage resolution outside the executor; prior cached parser output does not. In a separate fresh store with one required blob withheld, require a bounded failure attributable to the missing object, with no upstream fallback. Retain the resolved identities and positive and negative fence evidence. This does not qualify APT, pnpm, installer execution or a packaged image.

**Still unverified:** The APT snapshots, Docker key fingerprint, package and plugin selections, exact native artifacts and compile behavior, and the worker boundary and its denial checks. The next approval is for preparing a reviewed material set and boundary, not a live-Internet build. A private native ARM64 solve would not qualify the packaged PostgreSQL runtime, amd64, or hosted release provenance.

### RES-0010 — Signed Bookworm ARM64 metadata for the pinned Docker CLI

```yaml
id: RES-0010
question: "Does the current signed Docker Bookworm ARM64 index still name the CLI version pinned by the self-hosted Dockerfile?"
status: answered
researched_at: 2026-12-08
project_version: "Docker CLI 5:28.5.2-1~debian.12~bookworm; Debian Bookworm ARM64"
sources:
  - {url: 'https://download.docker.com/linux/debian/dists/bookworm/InRelease', accessed: 2026-12-08, version: "live signed metadata; observed hash below"}
  - {url: 'https://download.docker.com/linux/debian/dists/bookworm/stable/binary-arm64/Packages.gz', accessed: 2026-12-08, version: "live stable ARM64 index; observed hash below"}
  - {url: 'https://download.docker.com/linux/debian/gpg', accessed: 2026-12-08, version: "Docker Debian archive key"}
  - {url: 'https://github.com/docker/docs/blob/d813acb6e172a9af209c4acdc0d6c7c03d969aa2/engine/install/debian.md', accessed: 2026-12-08, version: "pinned Docker docs commit; full key fingerprint"}
  - {url: 'https://snapshot.debian.org/', accessed: 2026-12-08, version: "Debian Snapshot source and expiry guidance"}
  - {url: 'https://manpages.debian.org/bookworm/apt/apt-secure.8.en.html', accessed: 2026-12-08, version: "Bookworm apt-secure"}
confidence: high
```

**Answer & evidence:** The metadata review reports `docker-ce-cli:arm64=5:28.5.2-1~debian.12~bookworm` in the signed Docker `stable` index. Preserve the `5:` epoch even though the authenticated filename is `dists/bookworm/pool/stable/arm64/docker-ce-cli_28.5.2-1~debian.12~bookworm_arm64.deb`. The entry gives size `14329528` and SHA-256 `f301ff2b4cfa3b5d2bf38dd98ef27029b45cb254a988bcf3f6132c9c30a1c7ce`. Observed SHA-256s: `InRelease` `40aba59dac4c3b81dc8b765eea19286b57848c1c1fcd98ec77ae446c6022cdb1`, authenticated `Packages.gz` `14b49e859fc212d63885b491e75b890f7dd5be3646209bd1a0fbc26b47c66b48`. Live index URLs are mutable; retain the exact signed bytes and indexes used.

**Replay contract:** Pin the Docker primary fingerprint `9DC858229FC7DD38854AE2D88D81803C0EBFCD88` from the separately reviewed docs. The observed signing subkey `D3306A018370199E527AE7997EA0A9C3F273FCD8` binds to that primary. Use a dedicated Docker keyring and source-scoped `Signed-By`; keep Debian trust separate. If replaying intentionally historical Debian Snapshot metadata, grant a source-local `Check-Valid-Until: no` only where needed. This does not remove signature, signer, or index-hash verification; do not enable unsigned sources. Preserve actual initial dpkg state, source set and solver actions for each of the three transactions, and bind each selected package's name, epoch-bearing version and architecture to its source index, filename, size and digest.

**Gap / next check:** A host-only read of `/tmp/cumbre-apt-proof.utD5Ls/docker/` independently matched the two raw hashes, the `InRelease` SHA256 section's binding to the compressed index, and the exact CLI stanza. That read did not independently rerun signature verification. The research agent's separate APT metadata fixture used the existing `podman-machine-default` VM outside the read-only brief, with a local Debian image, transient `--rm --pull=never --network=none` containers, and no `.deb` install. The agent also reported an initial configured credential-helper invocation before switching to empty client configs; it did not log in. This fixture receives no gate credit and must not be reused as an authorized resolver. The `.deb` payload, exact-image solver closure, package install, and runtime remain unverified.

**First proposed intake (not approved or run):** Before making any request, independently verify the retained Docker `InRelease` using the dedicated Docker key and pinned signer above, require an approved freshness bound for its signed `Date` (the file has no `Valid-Until`), and match the authenticated ARM64 `stable` index and exact CLI stanza. If the same payload is not already admitted, the proposed first batch is one anonymous HTTPS `GET` of the [exact CLI package](https://download.docker.com/linux/debian/dists/bookworm/pool/stable/arm64/docker-ce-cli_28.5.2-1~debian.12~bookworm_arm64.deb), no redirect, retry, or fallback, with verified TLS, status `200`, an exact `14329528`-byte body and streaming cap, the recorded SHA-256, and a proposed 60-second deadline. Require separate operator/reviewer and authorization in chat for the exact route, window and private evidence location. Accept only verified complete bytes; no package install or CLI/plugin closure credit.

**Independent offline-preflight review (design only):** Require the exact signed Docker/Bookworm identity (`Origin: Docker`, `Label: Docker CE`, `Suite: bookworm`) and `stable`/`arm64` membership in the signed component and architecture lists. The reviewer proposed a maximum signed age of `7 days` and future skew of `10 seconds` against a recorded trusted UTC timestamp; neither is approved. Require a bounded, no-network `gpgv` replay on the admitted local ARM64 image, exact subkey and primary on one `VALIDSIG`, and nonzero `BADSIG` without `VALIDSIG` on an altered cleartext control. Use only the authenticated positive output to bind the `108430`-byte compressed index and exact CLI stanza, rejecting ambiguous fields and bounding decompression. Retained key armor decodes to `2760` bytes, SHA-256 `a09e26b72228e330d55bf134b8eaca57365ef44bf70b8e27c5f55ea87a8b05e2`; the CRC and byte match are not signature verification. No lab execution or intake was approved or performed.

**Capture parser: independent HOLD.** Six inert tests passed, but a correctly shaped `VALIDSIG` record was rejected because the parser read the signature class as the primary fingerprint. Host-only readback found the signed `+0000` Date, 101 SHA-256 rows with one target path, and 102 CLI stanzas with one exact version/architecture tuple; all three shapes also disagree with the parser. Other inert controls showed it accepted conflicting altered-signature statuses, an incorrect weekday or expired `Valid-Until`, split index rows, extra gzip members or zero padding under synthetic pins, and a package tuple without the required payload path, size and digest. The real-format synthetic red is `/tmp/dokploy-apt-format-red.eOKQA7/format-red.log`, SHA-256 `7c1ae01af47a2ab5de08c221cac10ccb5defb1ef9278a97505831eae256ae7e3`. This is parser evidence only. Signature replay, freshness approval and intake remain separate and have not run.

**Retained-format parser correction: scoped PASS; signature integration HOLD.** Independent inert replay passed 21/21 and matched the retained Release layout (four digest sections of 101 rows each), RSA/SHA-512 canonical-text status fields (`1 / 10 / 01`), long `BADSIG` ID `7EA0A9C3F273FCD8`, and exact CLI tuple and compressed-index binding. Those tests used mocked statuses and the metadata as data; no signature verification ran. Follow-up probes found three gaps: an earlier `GOODSIG` UID containing `VALIDSIG` can confuse record selection, malformed `BADSIG` separators can pass, and differently cased duplicate Release field names can pass. The revised capture specification separates positive status, exit and authenticated output from the altered-body negative, but the exact capture and immutable inputs need independent admission. UTC freshness limits and the lab run are not approved.

**Final delimiter regressions: independent inert PASS.** The reviewer verified SHA-256 `6c6f9d45dd87c24cb9433522952622bc04044fcf600676e221c7721791be4db5` for `/tmp/apt-preflight-private-3LBovu/derivative/apt_preflight.py`. All four focused tests passed; independent controls additionally rejected vertical tab and form feed in both signature record types and leading UID spaces and tabs, while preserving repeated internal UID spaces. The signer, package, index, and inflation pins are unchanged. No `gpgv`, freshness check, or acquisition ran.

**Capture contract: HOLD for integration.** Independent review of the private in-memory adapter (SHA-256 `23df0e84bb57c57a3095b2129eb524861b53a6f00955e3a867ba9edc07b35387`) reproduced 9/9 synthetic tests. Those tests covered byte binding, the offset-49 negative mutation, capture separation and selected size limits. They did not establish canonical signer-status handling, role-bound exit expectations, exclusion of negative non-status output from authenticated cleartext, or a receipt binding each invocation to its tool, argv, keyring and stream lengths/digests. Correct and independently review those gaps before integrating an execution adapter. No `gpgv`, freshness decision, acquisition, or APT closure is established.

**Revised in-memory capture: 11/11, integration HOLD.** Independent replay verified `/tmp/apt-preflight-adapter-scratch/apt_preflight_adapter_contract.py` (SHA-256 `3cfef546c08c2bf2f665d5f52e7a0b4fa3f46f67389d705afeaa47a3f83aa38b`) and its tests, then recorded 110 extra probes (43 accepted, 67 rejected; not 110 passing tests). The adapter accepts noncanonical signer-status records that the reviewed signature parser rejects; both accepted appended `FAILURE`/`ERROR` and a tested non-LF separator. Standalone response validation accepts inconsistent source or mutation claims that pair validation rejects. Distinct IDs within a pair do not prevent reuse or collisions across pairs. Negative stdout rejection does not establish descriptor separation or non-retention of plaintext on stderr. Caller-supplied labels and stream hashes are in-memory consistency checks, not proof of tool execution or provenance. No backend, authenticated signature, freshness decision, acquisition, or APT replay ran.

**Third in-memory capture review: 17/17, integration HOLD.** The reviewer verified `/tmp/apt-preflight-adapter-scratch/apt_preflight_adapter_contract.py` (SHA-256 `d67b5c9750bd404d61afd5fc5d5dd5678fb16e77a03c1cfde2ed218d7aaea66d`) and the adjacent test (SHA-256 `4756266cc120815a6bb75e4a869a9b992a7b7cb88b0fd9adf97c8ede0142f408`) before and after replay with `python3 -I -B`. Pair admission rejected incorrect source and mutation bytes, but still accepted record separator `0x1e` in place of LF, appended `BADARMOR`, `UNEXPECTED 0` and unknown records, malformed or misordered positive records, and invalid negative marker count or signer form. It also accepted cross-role aliases involving the original input or positive plaintext path and a float-valued receipt keyring length. These are inert contract failures, not observed behavior of gpgv. [INT-0004](intent.md#L88) records the stop after three attempts and the subsequent offline-only restart. No signature, freshness, acquisition, or replay credit.

**First review after restart: 21/21, inert contract HOLD.** The reviewer matched the private adapter and test SHA-256s (`072048abe10160efea91e8ffb4f6f864f3c1b33380bab6b6fc0e8e31b223f241` and `cb7c6cfa0642e8e8095d85f78806ad41a8e6614fb5051c12efe3554a1c4c63fd`) and reproduced 21 tests with network, file writes, and child-process creation denied. Of 140 independent probes, 131 matched expectations. The prior status, cross-role path, and mutation probes passed, but a valid one-line `BADSIG` raised `IndexError: list index out of range`, and receipt keyring lengths `9.0` and `True` compared equal to valid plan lengths `9` and `1`. A narrow correction is pending. No live signature, descriptor custody, freshness, non-retention, or replay credit.

**GnuPG 2.2.40 wire format: source-backed incompatibility, not a replay.** Both the private signature parser and in-memory capture fixture expect `4 0 1 8 10` in the `VALIDSIG` version/reserved/public-key/hash/class fields. The reviewed packet is RSA/SHA-512/text class; GnuPG prints the hash ID in decimal and class with `%02X`, so the matching record requires `4 0 1 10 01`. The [formatter](https://github.com/gpg/gnupg/blob/gnupg-2.2.40/g10/mainproc.c#L2507-L2530) prints the date and numeric time from the same timestamp. On the straightforward local-keyring path, the [verifier](https://github.com/gpg/gnupg/blob/gnupg-2.2.40/g10/sig-check.c#L180-L303) and [verdict producer](https://github.com/gpg/gnupg/blob/gnupg-2.2.40/g10/mainproc.c#L2307-L2382) predict `NEWSIG → KEY_CONSIDERED → SIG_ID → KEY_CONSIDERED → GOODSIG → VALIDSIG` for success and `NEWSIG → KEY_CONSIDERED → KEY_CONSIDERED → BADSIG` for an altered signed byte that remains well framed. The current allowlist rejects these ordinary lookup and signature-ID records. `NEWSIG` can carry the hashed Signer's User ID; neither its presence nor an optional compliance trailer has been observed for the pinned inputs. Before live admission, reconcile both parsers and fixtures with this pinned profile and keep unknown or conflicting verdicts fail-closed. Earlier synthetic passes retain their narrow scope; no gpgv invocation, signature result, or package intake is implied.

**Pinned status profile: 31 inert tests passed; two wire mismatches remain.** The independent reviewer matched all five pins and ran 26 adapter and five signature-parser tests under network, fork, and write denial. Across 154 additional cases exercised through three entry points, the helper and both callers agreed. The modeled sequences, signer identities, `4 0 1 10 01`, and LF-only framing were verified in scope. The model requires bare `NEWSIG`, fixed lookup order and count, and no compliance trailer; these are not universal GnuPG guarantees. The fixtures used only midnight UTC, and the reviewer found that a coherent nonmidnight epoch is wrongly rejected, while creation or expiration beyond unsigned 32-bit range is accepted. See the tagged [date conversion](https://github.com/gpg/gnupg/blob/gnupg-2.2.40/common/gettime.c#L633-L650) and [packet fields](https://github.com/gpg/gnupg/blob/gnupg-2.2.40/g10/packet.h#L218-L226). The reviewed helper was `/tmp/apt-preflight-adapter-scratch/apt_preflight_status_wire.py` (SHA-256 `a779d51332cf800976943d060ffc842d19ab7f378d41d0047bd1c4a6da72d6ac`); the fixed scratch import is not execution custody. No real status capture, signature verification, or package admission ran.

**Receipt binding and standalone `BADSIG`: independent inert PASS only.** The reviewer matched `/tmp/apt-preflight-adapter-scratch/apt_preflight_adapter_contract.py` SHA-256 `3a67cde21c8adcf2d58c0e4b827865a4699b91054bcc35da87bad4e5d9c3f183` and `/tmp/apt-preflight-adapter-scratch/test_apt_preflight_adapter_contract.py` SHA-256 `6cd12e325d638a35d2c8af885f4ffc86d3d25d088d4a65bfb89c17493a3fa72f`, and reran all 24 inert tests with an empty environment and network, write, and fork denial. Independent probes confirmed final-line checking for the one-line synthetic `BADSIG`, explicit rejection of bad ID or framing, strict receipt keyring lengths (`9` and `1` pass; `9.0` and `True` reject in each role), and unchanged source-binding and writable-path overlap checks. This older synthetic grammar is not the pinned GnuPG wire profile above; the live-format and evidence-custody holds remain.

**Timestamp correction: independent PASS for the synthetic profile only.** The shared helper in `/tmp/apt-preflight-assignment.HQryt1/` and its byte-identical `derivative/` copy (SHA-256 `b705b1085bc5ad6a6434832220001d834842f6904baa9e8e740eedc4e6f57c18`) accept coherent nonmidnight UTC dates, still require exact identity between the two reported epochs, and reject values above `4294967295` before conversion. The independent `unittest discover` replay under network, fork, and write denial passed 52 root and five derivative tests; 17 separate cases probed the helper and both importing callers. The root `apt_preflight.py` is a legacy comparator with `4 0 1 8 10`, not a caller of the corrected `4 0 1 10 01` helper. In-range expiration is not freshness approval. The live status sequence, execution and capture custody, signature, and acquisition all remain open.

### RES-0011 — Cold Corepack and pnpm legacy-deploy replay

```yaml
id: RES-0011
question: "What separate materials and controls are needed to cold-replay both package operations in the ARM64 Docker build?"
status: answered
researched_at: 2026-12-08
project_version: "pnpm 10.34.9; Node 24.22.1; linux/arm64"
sources:
  - {url: 'https://github.com/pnpm/pnpm/blob/v10.34.9/releasing/plugin-commands-deploy/src/deploy.ts#L118-L196', accessed: 2026-12-08, version: "pnpm v10.34.9 legacy deploy"}
  - {url: 'https://github.com/pnpm/pnpm/blob/v10.34.9/resolving/npm-resolver/src/pickPackage.ts#L140-L179', accessed: 2026-12-08, version: "pnpm v10.34.9 offline metadata lookup"}
  - {url: 'https://github.com/pnpm/pnpm/blob/v10.34.9/pkg-manager/plugin-commands-installation/src/installDeps.ts#L259-L265', accessed: 2026-12-08, version: "pnpm v10.34.9 side-effect cache controls"}
  - {url: 'https://github.com/nodejs/corepack/blob/v0.36.0/README.md#offline-workflow', accessed: 2026-12-08, version: "Corepack v0.36.0 offline example; verify actual image version"}
  - {url: 'https://github.com/nodejs/node-gyp/blob/v11.5.0/lib/configure.js#L32-L78', accessed: 2026-12-08, version: "node-gyp v11.5.0 header-prefix behavior"}
confidence: high
```

**Answer & evidence:** Legacy deploy performs a second install without frozen or prefer-frozen behavior. It can need registry-keyed offline metadata even after a successful frozen install. Keep the [Dockerfile](../../Dockerfile#L2-L24) order, full workspace install, build, and filtered production deploy; prove `--offline` for both package operations and compare the deployed package inventory before optional-peer pruning. Preserve the lock SHA-256 `64d2bc87978acd09324eae5c372e80c802ba7c0e7f848ee6682ae01af5bf8685`, overrides and lifecycle policy.

**Replay contract:** Hash and stage a Corepack pnpm `10.34.9` pack, the complete pnpm v10 store and separate registry metadata cache from reviewed acquisition. Use fresh copies and explicit non-secret registry/store/cache settings. Deny worker and builder egress before bootstrap, with no alternate caches or host sockets. In the pinned Node base, retain `corepack enable` and replace the networked `corepack prepare pnpm@10.34.9 --activate` with `corepack install -g --cache-only <verified-archive>` under `COREPACK_ENABLE_NETWORK=0` and an initially empty `COREPACK_HOME`. Record the actual Node, Corepack and pnpm versions (`pnpm` must be `10.34.9`), then qualify the build APT transaction from that prepared base. Disable reading and writing native side-effect cache; keep reviewed hooks enabled, verify the header prefix (start with pinned image `/usr/local/include/node` and `npm_config_nodedir=/usr/local` if valid), and prove required native outputs load under the pinned Node. Require both a missing required blob failure and a controlled hook-egress denial; do not infer egress safety from loss of Internet access inside `RUN` alone.

**Gap / next check:** Acquisition policy, actual tool versions and native compilation, cache contents, negative controls, and cold install/build/deploy are untested. The current self-hosted candidate already removes the unlocked final-stage global `tsx` install; that is a source change, not final-image proof. Runtime APT, installer archives, and external image stages remain separate.

**Operator handoff (not run):** Start with the [current context gate](../design/disposable-packaged-baseline.md#a1-freeze-and-audit-the-exact-build-context): freeze and independently review the exact worktree overlays, bound inputs, full archive membership, and credential exclusions. Do not assume that the local-directory ignore precedence filters a stdin tar. The [historical archive PASS](prove/claims/disposable-packaged-baseline.md#L7-L9) does not qualify this candidate. On a clean native ARM64 worker with no host package cache, enforce the worker and builder fence, then prepare the pinned Node base and qualify build APT as above. Seed fresh copies of both staged pnpm caches and record the effective non-secret configuration for each operation. Run `pnpm install --frozen-lockfile --offline` before `NODE_ENV=production`, then `pnpm --filter=./apps/dokploy run build` ([source order](../../Dockerfile#L10-L15)); run `pnpm --filter=./apps/dokploy --prod --offline deploy --legacy /prod/app` ([source deploy](../../Dockerfile#L17-L20)). Compare the deployed inventory before pruning (packaged `@dokploy/server`, no checkout links), apply the [full prune](../../Dockerfile#L22-L24), then prove required native artifacts load from the deployed tree under the pinned Node. Require one failure attributable to a missing required blob and, separately, a recorded worker-egress denial from an inert allowed fixture hook, not a real outbound endpoint. An optional hook exiting zero proves neither. No phase advancement, replay, or activation.


### RES-0012 — Notice requirements for stock Linux rclone v1.76.0

```yaml
id: RES-0012
question: "What must the pinned Linux rclone distribution retain, and what composition evidence is missing?"
status: answered
researched_at: 2026-12-09
project_version: "rclone v1.76.0"
sources:
  - {url: 'https://github.com/rclone/rclone/blob/v1.76.0/COPYING', accessed: 2026-12-09, version: "v1.76.0"}
  - {url: 'https://github.com/rclone/rclone/blob/v1.76.0/cmd/bisync/LICENSE.cjnaz', accessed: 2026-12-09, version: "v1.76.0"}
  - {url: 'https://github.com/rclone/rclone/blob/v1.76.0/cmd/serve/dlna/LICENSE.anacrolix', accessed: 2026-12-09, version: "v1.76.0"}
  - {url: 'https://github.com/rclone/rclone/blob/v1.76.0/cmd/all/all.go', accessed: 2026-12-09, version: "v1.76.0 stock command registry"}
  - {url: 'https://github.com/rclone/rclone/blob/v1.76.0/.github/workflows/build.yml', accessed: 2026-12-09, version: "v1.76.0 build workflow"}
  - {url: 'https://github.com/rclone/rclone/blob/v1.76.0/bin/cross-compile.go', accessed: 2026-12-09, version: "v1.76.0 cross-compiler"}
  - {url: 'https://api.github.com/repos/rclone/rclone/releases/tags/v1.76.0', accessed: 2026-12-09, version: "rclone v1.76.0 asset metadata"}
  - {url: 'https://downloads.rclone.org/v1.76.0/', accessed: 2026-12-09, version: "rclone v1.76.0 download index"}
  - {url: 'https://github.com/rclone/rclone/blob/v1.76.0/docs/content/release_signing.md', accessed: 2026-12-09, version: "v1.76.0 release signing instructions"}
  - {url: 'https://rclone.org/KEYS', accessed: 2026-12-09, version: "official key publication"}
  - {url: 'https://downloads.rclone.org/v1.76.0/SHA256SUMS', accessed: 2026-12-09, version: "v1.76.0 clear-signed checksum text"}
confidence: high
```

**Answer & evidence:** Retain the tag's exact `COPYING`, plus the bisync and DLNA notices for those stock commands and the notices for code or material actually distributed. The documented Linux workflow selects Go `~1.27.3` and `GOTAGS=cmount`; the cross-compiler defaults to `CGO_ENABLED=0`. This is source recipe evidence, not provenance for the published archive. JS/Wasm support has a separate notice; include it if that material is shipped. No public release-specific SBOM or consolidated dependency notice was identified in either official asset listing. Neither `go.mod` nor a vendored source archive proves what appears in the two binaries.

Three upstream texts were retained as data from the [tag-resolved commit](https://github.com/rclone/rclone/tree/e982ff36668f5130d94b4f70409babb3d964df42) `e982ff36668f5130d94b4f70409babb3d964df42`. The public Contents API Git blob IDs and byte counts matched each decoded file. `/tmp/dokploy-rclone-notices.51A87DCS/inventory.json` records their identities: `COPYING` (1,095 bytes, SHA-256 `8cd2e9e750b90a04b7d82dbbca3930c696ae0309d7c10464f90a44f45754cd04`), `cmd/bisync/LICENSE.cjnaz` (1,074 bytes, SHA-256 `f3329cd6c4dcb098ddbbd8671f2457bbb7c82b3bd8129c73190d3468db77c4e6`), and `cmd/serve/dlna/LICENSE.anacrolix` (1,635 bytes, SHA-256 `d51c00bad765eba320d6f2f9c955a48f060835a3cd0b9803e06bbc345efffd4b`). This is not a complete linked/embedded notice inventory or proof of tag signing.

**Publisher checksum text — independently reviewed.** The tagged signing instructions and project DNS publication (`key.rclone.org` TXT) agree on primary fingerprint `FBF737ECE9F8AB18604BD2AC93935E02FF3B54FA`. A direct text-only fetch retained `KEYS` (8,037 bytes, SHA-256 `398761407ca77bd5a4aafda1b0176605aa9cb4cf0ae0c5a6dd1d2c2d11175100`) and `SHA256SUMS` (4,795 bytes, SHA-256 `70bb995ce08e93222b3ea894c81173e2dd30237d47371d7a6721e7f062cc3796`) under `/tmp/dokploy-rclone-signing.PorMn3ti/`. The dedicated, no-network Bookworm replay used `gpgv 2.2.40-1.1+deb12u2` with no weak-hash override: original exit `0`, one changed checksum digit exit `1`, and the authenticated text contained both exact pinned ZIP SHA-256 rows. The signature was DSA/SHA-1 (OpenPGP algorithms `17`/`2`), distinct from the SHA-256 ZIP digests. This is evidence of the named verifier's result, not approval of SHA-1 for release. If the applicable release policy rejects this signature, require an acceptable publisher authentication path rather than relaxing validation or substituting matching asset metadata.

Reproduction: copy `/tmp/dokploy-rclone-signing-replay.QUBR4dTu/replay.py` into an empty private directory and run `/usr/bin/python3 -I ./replay.py` there with the already-admitted Colima engine and local pinned base. Independent review matched the launcher SHA-256 `b665c78e45966487dd6848058406085581612ba87eeb918f302a47ff2a496b8c`, `stdout` SHA-256 `a9b78ee50d845b2d0c3ff830cdc0c71b7ac4cc08c1fad3bfb856993d18ba52f8`, and `stderr` SHA-256 `93aeb32cf028ad432e9d06566cdfda5159b69626ca935f7670f5280493f8b23f`. It also matched the primary fingerprint, distinct `VALIDSIG` and `BADSIG` records, and both authenticated ZIP rows. No ZIP was acquired or inspected.

Distribution also requires an explicit digest pass for each ZIP, digest-linked composition evidence covering Go runtime, linked and embedded materials, and final-image checks that both architectures ship the required texts under `/usr/share/doc/rclone/`. Static `go version -m` alone cannot establish all of that. A synthetic notice file or a successful fixture is not redistribution evidence. No runtime observations from outside the design brief contribute to this gate.

### RES-0013 — Bookworm tools for the inert rclone fixture

```yaml
id: RES-0013
question: "How can the rclone prototype use the intended Debian tools without an online container or a new base image?"
status: answered
researched_at: 2026-12-09
project_version: "Bookworm linux/arm64 fixture only"
sources:
  - {url: 'https://snapshot.debian.org/', accessed: 2026-12-09, version: "Debian Snapshot import rules"}
  - {url: 'https://manpages.debian.org/bookworm/apt/apt-secure.8.en.html', accessed: 2026-12-09, version: "Bookworm APT authentication"}
  - {url: 'https://packages.debian.org/bookworm/curl', accessed: 2026-12-09, version: "Bookworm curl 7.88.1 family"}
  - {url: 'https://packages.debian.org/bookworm/arm64/unzip/filelist', accessed: 2026-12-09, version: "Bookworm Info-ZIP"}
  - {url: 'https://packages.debian.org/bookworm/arm64/openssl/filelist', accessed: 2026-12-09, version: "Bookworm OpenSSL CLI"}
  - {url: 'https://packages.debian.org/bookworm/python3', accessed: 2026-12-09, version: "Bookworm Python 3.11 family"}
confidence: high
```

**Answer & evidence:** Resolve `python3`, `curl`, `openssl`, and `unzip` with Recommends disabled against the already selected ARM64 Bookworm child's package inventory. `unzip` provides both Info-ZIP tools; Python generates the synthetic ZIP. The scratch launcher still has a redundant `zip` admission check; remove it before freezing the replay revision. Do not pull a candidate fixture image just to discover its inventory. An official recipe or a digest alone does not establish exact installed tools.

**Metadata-only rehearsal:** The accepted base child reported 88 installed package records (`dpkg.status` SHA-256 `5bd5ff19a9c604ec78e29e3cd1bd14f5405405814f6a81a134ddfcce20c2a402`). Snapshot's October listing resolved the requested `20261027T000000Z` cutoff to Debian `20261026T202550Z` and Debian Security `20261026T184327Z`. Base `gpgv` returned zero for the three signed releases; their signed exact size and SHA-256 matched all six compressed ARM64/all indexes. In the same pinned base with no networking, host mounts, pulls, or package writes, APT authenticated the `file:` sources and simulated `apt-get -s --no-install-recommends install python3 curl openssl unzip`. Only the expired frozen security source used `check-valid-until=no`. The result was **34 new, 0 upgrades, 0 removals**. The [official Debian key listing](https://ftp-master.debian.org/keys.html) identifies the Bookworm primary archive, release and security signers.

**Resolved for the inert prototype only:** The independently admitted manifest at `/tmp/dokploy-fixture-apt-sim.FWZwWEeR/package-manifest.tsv` (SHA-256 `3b6b596ba5fb4c25dc1fc32f916f19c5d8cb9ed8bb624fe7ce3b18ef6d821a8b`) selected 34 packages totaling 11,950,408 bytes. Review closed the initial keyring, import and solver evidence holds. An isolated `--no-download` install of the exact verified bytes made 34 additions, no upgrades or removals, and an empty `dpkg --audit`. The [inert prototype replay](../design/prototypes/rclone-install-pin.md#bounded-arm64-replay) passed 7/7 on ARM64. This package set is not the real image's APT material closure.

### RES-0014 — Restoring the dedicated Colima lab after an unreachable socket

```yaml
---
id: RES-0014
question: "Can the pinned Colima connection failure identify the cause, and what is the smallest operator check before another replay?"
status: answered
researched_at: 2026-12-11
project_version: "Colima host binary 0.10.3; historically recorded lab Docker Engine 29.5.2; current daemon unverified"
sources:
  - {url: 'https://github.com/abiosoft/colima/blob/v0.10.3/docs/FAQ.md#docker-socket-location', accessed: 2026-12-11, version: 'Colima v0.10.3'}
  - {url: 'https://github.com/abiosoft/colima/blob/v0.10.3/cmd/root/root.go', accessed: 2026-12-11, version: 'Colima v0.10.3'}
  - {url: 'https://github.com/abiosoft/colima/blob/v0.10.3/cmd/status.go', accessed: 2026-12-11, version: 'Colima v0.10.3'}
  - {url: 'https://docs.docker.com/engine/daemon/troubleshoot/#unable-to-connect-to-the-docker-daemon', accessed: 2026-12-11, version: 'rolling Docker Engine docs'}
  - {url: 'https://formulae.brew.sh/api/formula/colima.json', accessed: 2026-12-11, version: 'Homebrew stable Colima 0.10.3'}
  - {url: 'https://github.com/abiosoft/colima/releases/tag/v0.10.3', accessed: 2026-12-11, version: 'Colima v0.10.3'}
  - {url: 'https://api.github.com/repos/abiosoft/colima/security-advisories', accessed: 2026-12-11, version: 'Colima repository advisory feed'}
  - {url: 'https://github.com/abiosoft/colima/blob/v0.10.3/LICENSE', accessed: 2026-12-11, version: 'Colima v0.10.3'}
confidence: high
---
```

**Answer:** The [independently reviewed attempt](prove/claims/disposable-packaged-baseline.md#prepared-and-observed) ended before create. An unreachable explicit socket does not establish why it was unreachable. The tagged FAQ documents checking the socket with Colima status, and tagged `cmd/root/root.go` and `cmd/status.go` establish `colima status --profile dokploy-migration` as a profile-selecting status check. Have the lab operator start with that check. Do not switch contexts, point to the default socket, or create a symlink to make preflight green.

**Versions and dependencies:** `/opt/homebrew/bin/colima version` reported `0.10.3`, commit `00f6c297e92a82c04a4ab507db0a61435650d7e8`, matching Homebrew's checked stable listing (not deprecated or disabled). The formula depends on Lima; the effective installed Lima and guest engine/image identities were not queried. MIT licence. The project advisory feed was empty when checked, not a transitive audit or support guarantee; no formal branch-lifetime policy was established.

**Gaps and next step:** No live status, Docker connection, VM change, or retry was made during this research. After the operator verifies the same dedicated profile and restores reachability within its existing isolation, request fresh one-attempt approval for the reviewed bundle. The adapter must still recheck the pinned engine, idle lab, and cached image; the in-image Docker CLI `5:28.5.2-1~debian.12~bookworm` is not the host daemon or client.

### RES-0015 — BuildKit security gate before the next packaged baseline build

```yaml
---
id: RES-0015
question: "Should the historically pinned BuildKit v0.30.0 worker be reused for the next A2 baseline build?"
status: answered
researched_at: 2026-12-11
project_version: "A2 BuildKit v0.30.0, Buildx v0.30.1, Dockerfile frontend 1.29.0"
sources:
  - {url: 'https://github.com/moby/buildkit/security/advisories/GHSA-43mw-2ggh-m759', accessed: 2026-12-11, version: 'BuildKit through v0.35.1; fixed in v0.35.2'}
  - {url: 'https://github.com/moby/buildkit/security/advisories/GHSA-vwjg-v86h-w7hx', accessed: 2026-12-11, version: 'BuildKit through v0.35.1; fixed in v0.35.2'}
  - {url: 'https://github.com/moby/buildkit/releases/tag/v0.35.2', accessed: 2026-12-11, version: 'BuildKit v0.35.2'}
  - {url: 'https://hub.docker.com/v2/repositories/moby/buildkit/tags/v0.35.2', accessed: 2026-12-11, version: 'moby/buildkit:v0.35.2 image tag metadata'}
  - {url: 'https://github.com/moby/buildkit/blob/v0.30.0/LICENSE', accessed: 2026-12-11, version: 'BuildKit v0.30.0'}
  - {url: 'https://github.com/docker/buildx/blob/v0.30.1/build/opt.go#L430-L454', accessed: 2026-12-11, version: 'Buildx v0.30.1'}
  - {url: 'https://github.com/moby/buildkit/blob/dockerfile/1.29.0/frontend/dockerui/config.go#L420-L477', accessed: 2026-12-11, version: 'Dockerfile frontend 1.29.0'}
  - {url: 'https://docs.docker.com/engine/release-notes/29/#29102', accessed: 2026-12-11, version: 'Docker Engine 29.10.2 release notes'}
confidence: high
---
```

**Answer:** Hold the old A2 worker. The 10 December advisories CVE-2026-147367 and CVE-2026-147368 explicitly include versions through `v0.35.1`, including the designed `v0.30.0` worker. Upstream lists `v0.35.2` as fixing both, and its Docker Hub tag lists Linux ARM64. Treat that as a candidate for separate admission, not permission to pull or a recommendation to substitute a floating tag. Updating the standalone worker is separate from restoring the plain Docker rclone fixture.

**Versions and dependencies:** The [A2 design](../design/disposable-packaged-baseline.md#a2-build-once-export-privately-verify-offline) pins worker, Buildx, and frontend separately. Historical worker vs reviewed fixed version: mismatch. The upstream v0.35.2 release notes record fsutil and gRPC dependency changes; check the complete worker/client/frontend tuple. The pinned v0.30.0 source licence is Apache-2.0; no complete new-image licence or advisory inventory was performed. The maintenance conclusion is limited to the reviewed release and advisory ranges, not an EOL declaration.

**Next step:** Before a packaged build, separately review the replacement worker's exact native artifact and compatibility with the pinned client and frontend. Repeat cold no-fallback OCI resolution and the directory-versus-stdin membership checks for that tuple. Buildx v0.30.1 uploads stdin archive bytes, and the pinned frontend returns the prebuilt context before local ignore filters; audit all admitted members. The source finding does not prove behavior after a worker change. No image was pulled, built, or run during this research.
