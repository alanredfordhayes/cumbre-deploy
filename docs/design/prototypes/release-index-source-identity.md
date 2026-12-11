# Release-index source identity prototype

## Result

**Buildx dry-run: PASS for the tested synthetic registry shapes. Producer-identity integration: HOLD.** The prototype supports the design prediction that digest-pinned sources avoid mutable-tag retag races, but its identity check is a synthetic predicate, not the workflow's producer-output validation. No GitHub jobs, producer steps, or hosted reruns were executed. Per the prototype scope, GitHub output trust and job mapping are static-only evidence.

## Environment and safety

- Temporary private tree: `/var/folders/rz/yyqg99z12739_zpyv4f0gpm00000gn/T/release-index-source-identity-yncve31g`.
- Host/platform: macOS `arm64`; installed official `buildx-v0.30.1.darwin-arm64`, 68,953,216 bytes, SHA-256 `48567264b45ee810e26fc805e5628a98ba27ddaf44506ea3c266544f68a30b2b`. Verified against the `digest` field from the official GitHub Buildx v0.30.1 release API asset record. `docker buildx version`: `github.com/docker/buildx v0.30.1 9e66234aa13328a5e75b75aa5574e1ca6d6d9c01`.
- Buildx was installed only under the temporary tree's `docker-config/cli-plugins/`; `DOCKER_CONFIG` and `BUILDX_CONFIG` were isolated. `DOCKER_HOST=unix:///nonexistent-docker-daemon`; no Docker daemon was available or used.
- Registry fixture bound only to `127.0.0.1:64662`, repository `lab/fixture`. It served synthetic manifest/blob content over GET/HEAD only; its POST/PUT/PATCH/DELETE handlers record and reject mutations with 405. Observed methods were only GET and HEAD; recorded mutation requests: none. No public registry was used, and no registry write was attempted.

## Identity and interleaved-tag model

A private, synthetic-only model used run `synthetic-run-42`, attempt `3`, SHA `aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa`, workflow `.github/workflows/dokploy.yml`, and `linux/amd64` + `linux/arm64` producer rows. Both matching rows passed; a row with stale attempt `2` and a row with a different SHA failed. The generated source arguments were exactly `127.0.0.1:64662/lab/fixture@sha256:<64 hex>` for each producer. Changing the simulated mutable tag mapping from `tagged-old` to `tagged-new` between argument creation and use left both arguments unchanged.

This demonstrates the *model's* identity predicate and digest-reference behavior, not the correctness of any production validator or GitHub job-output provenance. Static inspection of `.github/workflows/dokploy.yml` found the current combiner invoking `imagetools create` with mutable `:${TAG}`/platform-suffixed references; the workflow still uses floating action majors `docker/setup-buildx-action@v4` and `docker/build-push-action@v7`. No edits were made to that file. A concurrent/older run replacing a public tag remains a separate tag-publication race, not evidence of same-index source mixing.

## Buildx commands and observations

For each case the command was `DOCKER_CONFIG=<temp>/docker-config DOCKER_HOST=unix:///nonexistent-docker-daemon docker buildx imagetools create --dry-run --tag 127.0.0.1:64662/lab/fixture:assembled <source...>`.

| Case | Digest-bound sources | Exit / observed result |
| --- | --- | --- |
| OCI index root with embedded attestation descriptor | `127.0.0.1:64662/lab/fixture@sha256:ab9eedea436904c9297169afd02bc325e7ff9da894b3b2cb0b7bfba93f40860c` | 0; emitted an OCI index with both executable platform descriptors plus the attestation descriptor |
| Docker manifest-list root with embedded attestation descriptor | `127.0.0.1:64662/lab/fixture@sha256:b8dd5f4d429338963a2ae3bcc18d5ffa40d386fb29e5b83d224febfd997226fa` | 0; emitted a Docker manifest list with both executable platform descriptors plus the attestation descriptor |
| Separate platform manifest roots | `127.0.0.1:64662/lab/fixture@sha256:770cf70f4068e8e3bfa83958f61944d74a27015cc3d94dafe69a725a5ec7de65` (linux/amd64), `127.0.0.1:64662/lab/fixture@sha256:56d9f80ea10b51efdb5f5c48c8786cbfb48866c90f759c608baf0f04c81aed74` (linux/arm64) | 0; emitted an OCI index containing exactly the two distinct platform digests |

The index-root outputs preserved the attestation descriptor `sha256:5c19a0bd1395e8338f4d7807e8fc7897c336b0e49e6ed1862e2b2b44824922b7` with `platform: unknown/unknown`, annotation `vnd.docker.reference.type=attestation-manifest`, and `vnd.docker.reference.digest=sha256:770cf70f4068e8e3bfa83958f61944d74a27015cc3d94dafe69a725a5ec7de65` (the linux/amd64 subject). That descriptor annotation-based subject link was retained exactly in both dry-run output roots. The synthetic attestation manifest did not include an OCI `subject` field; this tests descriptor annotation preservation, not validation of OCI artifact subject semantics. The separate-manifest case produced no attestation descriptor because none was supplied.

Distinct-manifest inputs had separate HEAD and GET round trips to `/v2/lab/fixture/manifests/sha256:770cf70f4068e8e3bfa83958f61944d74a27015cc3d94dafe69a725a5ec7de65` and `/v2/lab/fixture/manifests/sha256:56d9f80ea10b51efdb5f5c48c8786cbfb48866c90f759c608baf0f04c81aed74`; Buildx also fetched each config blob. Index-root cases fetched their root digest and queried referrers. All requests recorded by the fixture are in the evidence JSON. No PUT or other registry mutation was observed; dry-run output is metadata, not evidence of a published index.

## Design comparison, limits, and disposition

- **Prediction supported by observation:** v0.30.1 `imagetools create --dry-run` consumed both tested digest-bound root forms (OCI index and Docker manifest list), and a set of separate digest-bound platform manifests. Its emitted metadata included the expected platform manifest digests; the supplied attestation descriptor and subject annotation survived unchanged. Fixture logs showed GET/HEAD only and no registry mutations.
- **Not established:** production workflow validation of run ID/attempt/SHA/workflow/platform mapping; trustworthy propagation of build-action digest outputs through GitHub job outputs; hosted rerun behavior; real registry behavior, registry auth, other attestation/referrer layouts, or actual index publication. The fixture's referrers endpoint returned an empty OCI index, so this does not test discovery of attestations solely through the Referrers API. Synthetic minimal manifests are not a substitute for real producer evidence.
- **Disposition:** targeted **HOLD** on claiming production same-run/attempt identity enforcement or hosted rerun safety until separately authorized CI evidence validates producer outputs and combiner mapping. The dry-run tool/metadata question itself passed for these fixture cases. No `.github` or repository scripts were edited, and no full build was run. Throwaway code and evidence remain only in the private temporary tree and are untracked: `probe.py`, `probe-results.json`, and `identity-model.json`; they may be deleted after review.

## Reproduction and evidence paths

- Version: `DOCKER_CONFIG=<temp>/docker-config docker buildx version`.
- Probe: `python3 /var/folders/rz/yyqg99z12739_zpyv4f0gpm00000gn/T/release-index-source-identity-yncve31g/probe.py` (starts the loopback-only fixture, runs all three `--dry-run` cases, and records the fixture request log).
- Fixture request log, result metadata and command output: `/var/folders/rz/yyqg99z12739_zpyv4f0gpm00000gn/T/release-index-source-identity-yncve31g/probe-results.json`.
- Synthetic identity assertions: `/var/folders/rz/yyqg99z12739_zpyv4f0gpm00000gn/T/release-index-source-identity-yncve31g/identity-model.json`.

## Independent gate

**PASS for writing the workflow regression test. HOLD for hosted producer identity and candidate provenance.** The independent reviewer reran the version- and digest-checked plugin with the loopback fixture and verified the exact `linux/amd64` and `linux/arm64` children. Both applicable root cases preserved the embedded attestation's reference to the exact amd64 digest. The three runs produced 4, 4, and 8 requests, all GET/HEAD with no writes. Independent artifacts: `/tmp/release-index-review.W9WpCa/{probe-results.json,probe-stdout.json,check.py,check.log}`.

REA process evidence `ev_53f66a6de164f5ba69f6f9125eb4a5e35068c1a94293513d99c10b0322a3e20b` corroborates exit `0`, no signal, and no omitted normalized terminal frames. Coordinator postconditions independently checked both platform digests, the attestation descriptor reference, and the request method set in the captured run's JSON. Neither witness exercised GitHub reruns, registry writes, attestation signatures or external referrers, the shipped artifact, or the production validator.
