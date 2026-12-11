# Proof: Dokploy Dockerfile image-input pins

## Statement

**OCI source references and parser target discovery: PASS. Packaged build, runtime and hosted provenance: HOLD.** The Dokploy Dockerfile selects fixed multi-platform OCI indexes for its syntax frontend, Node base and Pack image, and no other byte changed from the baseline. The [independent parser replay](../../../design/prototypes/dockerfile-image-input-pins.md#independent-gate) resolved the pinned frontend and listed the same targets in the dedicated lab.

## Reasoning

The [design](../../../design/dockerfile-image-input-pins.md#source-verifier-red-green-and-negative-controls) checks the whole file against the baseline plus three exact digest suffixes. [RES-0005](../../RESEARCH.md#res-0005--multi-platform-dockerfile-input-pins) verifies each source index by raw manifest hash and shows executable amd64 and arm64 descriptors; a Node arm64 child digest alone would not identify the multi-platform input. `--call=targets` resolves the frontend but does not prove the application stages run or resolve their images.

## Evidence

- Baseline `5c7ae73db3158d4d5b352751fecf0f820994d138`; baseline `Dockerfile` SHA-256 `131a471ecfba2afe8300729561479bfef620f4418a091c3e97868c295ff67d4e`; accepted `Dockerfile` SHA-256 `95814cf6f1a6a6596141f63f6e2adf2ee8c9c8e16a2288f66d3a227145a2cb23`.
- An independent reviewer ran the unchanged source verifier from the design in four disposable directories. Baseline, the single-platform substitution and the extra instruction each exited `1`; the exact candidate exited `0`. A separate comparison removed exactly three digest suffixes (216 bytes) and recovered the byte-identical Git baseline.
- Coordinator REA reproduced baseline red `ev_0011a419e849a01f559d2b64668a12c70b3f224447dc2dcf0475b9b47ae50211` (exit `1`) and candidate green `ev_617416c24e4c0a802cf3acd004b2ee73c38a004a56730a01d8b29decb402cc7c` (exit `0`). Neither exited by signal or omitted normalized terminal frames.
- Independently bound the accepted bytes to the saved Buildx v0.30.1 / BuildKit v0.30.0 parser evidence at `/tmp/dockerfile-parser-replay-oo0fxyiy/`. Both `--call=targets --progress=plain --file - .` calls exited `0`, listed `base`, `build`, and `dokploy (default)`, and had no `RUN` or image output. Candidate stderr confirmed resolution of the digest-pinned frontend in that request. No production access, publication or hosted workflow occurred.
- The APT transactions, downloaded installer scripts and payloads, global `tsx` install, hosted tooling, real image identities and startup/release behavior are outside this acceptance.
