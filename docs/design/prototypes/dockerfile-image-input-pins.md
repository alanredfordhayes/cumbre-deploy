# Dockerfile image-input pin parse prototype

## Result

**Independent parser gate: PASS.** A separate verifier reconstructed both exact inputs and ran one 30-second-bounded `--call=targets` request per input from the same empty context. Both exited `0`; the pinned frontend was selected and targets matched exactly. No Dockerfile `RUN` instructions executed and no image was produced.

## Inputs and integrity

Baseline: committed `Dockerfile` at Git HEAD `5c7ae73db3158d4d5b352751fecf0f820994d138`; SHA256 `131a471ecfba2afe8300729561479bfef620f4418a091c3e97868c295ff67d4e`.

Approved candidate: baseline plus only these three suffixes, as specified in `docs/design/dockerfile-image-input-pins.md:24-41`:
- frontend syntax reference `docker/dockerfile:1` pinned to `sha256:572cebbc2b15e6f84c077742952674889cb63cd5e9b80abdffcbe587b6f19183`;
- `node:24.22.1-bookworm-slim` pinned to `sha256:be8204d4bd327363357f532187b752ff62759c31bedf98e9e18fc08c9cbd605c`;
- `buildpacksio/pack:0.40.11` pinned to `sha256:02dcad901ec15b55456723f8d04415911d32b7be475fc8252f3d0eec33a50e2a`.

Candidate SHA256 `95814cf6f1a6a6596141f63f6e2adf2ee8c9c8e16a2288f66d3a227145a2cb23`.

Materialized outside the repository:
- `/var/folders/rz/yyqg99z12739_zpyv4f0gpm00000gn/T/dockerfile-approved-qd0ptdte/baseline`
- `/var/folders/rz/yyqg99z12739_zpyv4f0gpm00000gn/T/dockerfile-approved-qd0ptdte/candidate`
- Captured stdout/stderr: `/tmp/dockerfile-approved-logs/baseline.stdout`, `/tmp/dockerfile-approved-logs/baseline.stderr`, `/tmp/dockerfile-approved-logs/candidate.stdout`, `/tmp/dockerfile-approved-logs/candidate.stderr`.

## Boundary and method

Verified dedicated socket `/Users/alanhayes/.colima/dokploy-migration/docker.sock` against `docker context inspect colima-dokploy-migration --format '{{.Endpoints.docker.Host}}'`. Existing builder, explicitly addressed through that socket and private config `/tmp/dokploy-parser-config.qhNAwB`, is `default`, docker driver, node running, BuildKit `v0.30.0`, worker `colima-dokploy-migration`. Private plugin SHA256: `48567264b45ee810e26fc805e5628a98ba27ddaf44506ea3c266544f68a30b2b`.

The only two build requests were (once per input, substituting `$f`):

```sh
unset DOCKER_HOST DOCKER_CONTEXT BUILDX_BUILDER BUILDX_CONFIG
sock=unix://$HOME/.colima/dokploy-migration/docker.sock
cd /var/folders/rz/yyqg99z12739_zpyv4f0gpm00000gn/T/dockerfile-approved-qd0ptdte
docker --config /tmp/dokploy-parser-config.qhNAwB --host "$sock" buildx build --builder default --call=targets --progress=plain --file - . < "$f"
```

Each input SHA256 was verified immediately before its request. Baseline selected frontend `docker/dockerfile:1` and resolved it to the expected digest; candidate selected the digest-pinned frontend directly. Both listed `base`, `build`, `dokploy (default)` and exited 0. Logs contain frontend resolution/cache output and the target table. The context contained only the two disposable Dockerfile inputs, not the repository or secrets.

## Limitations and history

The first experiment was incorrect: it changed the unrelated APT Buildx plugin version, used `--file "$f"` and was not the approved candidate. Its former PASS claim is withdrawn; its inputs/hashes and command are not evidence for the requested suffix-pin experiment. The corrected experiment above used the approved hashes and stdin Dockerfile input.

A separate attempted timeout wrapper failed before invoking Buildx because macOS lacked `timeout` (`/bin/sh: timeout: command not found`, status 127). The two actual parse calls completed directly, without an external timeout wrapper. No default-host Docker invocation, configuration switching, bootstrap, install, ordinary build, Swarm operation, or publishing was performed. Existing unrelated worktree modifications were preserved.

## Independent gate

The independent replay used the same explicit lab socket, running `default` builder, private checksum-verified Buildx plugin and stdin command shown above. It used Python `subprocess.run` with a 30-second timeout and `/tmp/dockerfile-parser-replay-oo0fxyiy/empty/` as the context; stdout, stderr, exit status and builder evidence are outside that subdirectory in `/tmp/dockerfile-parser-replay-oo0fxyiy/`. The verifier reproduced both hashes from Git source and reconstructed candidate bytes before either request. Both listed `base`, `build`, and `dokploy (default)` in order. The candidate request resolved `docker.io/docker/dockerfile:1@sha256:572cebbc2b15e6f84c077742952674889cb63cd5e9b80abdffcbe587b6f19183`. This only qualifies target discovery and frontend selection, not the Node or Pack pulls, image build, or packaged runtime.