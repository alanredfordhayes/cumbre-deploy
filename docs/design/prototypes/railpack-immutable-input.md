# Offline Railpack installer prototype

**Historical fixture: 13 cases passed; binary-only design superseded.** This evidence applies only to the retained first revision. The [current Railpack design](../railpack-immutable-input.md) must preserve the full upstream MIT notice and pass its own gate.

## Inputs and replay

| Input | SHA-256 |
| --- | --- |
| Retained first revision of `docs/design/railpack-immutable-input.md` | `d6f920b1bbd0d658de0438bcfc19d178061834574619aadb8b39dc3eca374cdd` |
| Fenced installer (with final newline) | `3660c14b07f761f22720745ac9fe2385457b79d6ff236417a4c46490809593b6` |
| Fenced Python fixture (with final newline) | `2021f034d05fa0040caec793d8b4e050ee3cd3f4a3d03a9b5719a7d9f7e09c11` |

Host replay files: `/var/folders/rz/yyqg99z12739_zpyv4f0gpm00000gn/T/dokploy-railpack-prototype-j4h_rsk0/observe-stdin.py`, `guest.sh`, and `design.md` in that directory. The runner uses `colima ssh --profile dokploy-migration -- sh -s` with the launcher on stdin and a 25-second host deadline. Before using the retained launcher, inspect it and verify that its embedded installer, fixture and design bytes match the table. Alternatively, extract the two fenced blocks from the exact design and stage them with the design text in a new private guest directory. No shared mount is needed.

The launcher checks the guest hostname, verifies all staged files, then runs the namespace script through `sudo -n unshare --net --setuid "$u" --setgid "$g"`. The namespace script verifies matching nonroot UID/GID, a new network namespace, zero effective capabilities, only `lo` (down), and no route. From the private directory, with the design at its repository-relative path:

```sh
/bin/sh -n installer.sh
PYTHONNOUSERSITE=1 timeout --kill-after=1s 10s python3 -I fixture.py
```

The fixture substitutes hashes of inert, distinct gzip archives for the two release hashes. It stubs `curl`, `dpkg` and installation, while using real GNU checksum and tar tools for verification and member streaming. The earlier attempt to pass a nested quoted command through Colima failed checksum and shell parsing checks; its private staging directory was removed. The successful stdin replay does not rely on that attempt.

## Results and limits

- Linux guest: Python `3.12.3`, GNU tar `1.35`, GNU coreutils `9.4` for `sha256sum`.
- REA process observation `ev_76e52a8f6e71bd15eee265bdb44648d659630108e703cf9c1f36e5eb88c50efd`: exit `0`, no signal, no omitted terminal frames; all staged checksums reported `OK`, and the fixture printed `13 Railpack fixture cases passed`.
- Independent replay: verified the exact design, installer, and fixture bytes and repeated the same two commands in the same isolated guest with a tightened namespace guard. Result: exit `0`, `13 Railpack fixture cases passed`. The original guard used chained identity assertions with `&&` under `set -e`; nonfinal failures could be ignored. The replay checked each assertion separately and verified zero inheritable, permitted, effective, and ambient capabilities, no links up, and no routes in any IPv4 or IPv6 routing table. Only the streamed guard and its checksum changed. The retained launcher is not the independent isolation oracle. Tightened guard SHA-256 `a17c98064e851d9d47406e0f3b5eb73ad132f4faf1c4dc8d68c8b6db0dedecc4`; streamed launcher SHA-256 `75345518973e7000127712c1af9672ec960a25b4d9d6f1d674f51cace7a17332`.
- Static review accepted the fixed version and target mapping, upstream digest pins, checksum-before-extraction ordering, fixed destination, and one-hop HTTPS authority check. It did not verify actual image curl behavior or a hard transfer cap without `Content-Length`. Reviewer could not load the named skills and reported a direct review; the REA process observation above was the coordinator replay.
- No upstream network, Docker or BuildKit solve, Railpack release executable, Dokploy app, or database ran. Native integration, real HTTPS behavior, and runner egress approval remain on hold.

## Why the gate reopened

The [v0.15.4 MIT license](https://github.com/railwayapp/railpack/blob/v0.15.4/LICENSE) requires the notice to accompany redistribution. The [tagged upstream installer](https://github.com/railwayapp/railpack/blob/v0.15.4/install.sh#L130-L145) extracts the whole release archive, including `LICENSE`. The first prototype installed only the executable and no separate image notice path was identified. The design must preserve the release archive's unmodified `LICENSE`, add inert notice-specific red/green checks, and pass independent re-review before changing the Dockerfile.

## Notice-preserving replay

**Coordinator red/green and independent static/replay review: PASS.** Verified the revised design (`19908325604cb1e7e3a5f4480cf442edea1b80869aff1b8f6f323330f6c20927`), installer body (`45ac0c8ff45d8fb628ed7c2ee5ffe44b723a6ba1fde0a898c2a152f484725639`), fixture shell fence (`1d130d539157059e5b2b0a7bc3154b0afb5754ff161d360643634a2cfa391eeb`), and inner Python fixture (`6ad65806365d94d209574226c2bbe809e5777b7b3411442fe7ef0fa8fa644f6c`). The installer and Python bodies include their final newline. Both runs reused the independent guard from the earlier replay.

| Case | Exit | Evidence |
| --- | --- | --- |
| Revised fixture with prior binary-only installer | `1` | `ev_d8ddae0fd00fe81c2bb03a207058e5d34ca4fe443703349f3f044710d68ab052`; first positive scenario observed `origin`, `cdn`, `tar:railpack`, `install:railpack` without staging and installing the notice, as intended for this control. |
| Exact revised installer and fixture | `0` | `ev_5cf2e7b97676a7170d0ed6f3d8a5473e118a843c4e71e725116aae7b67fd61ce`; `17 Railpack fixture cases passed`. |

Both captures reported no signal or omitted terminal frames. The controls used `/var/folders/rz/yyqg99z12739_zpyv4f0gpm00000gn/T/dokploy-railpack-notice-review-hz9pj1d1/` with `diagnostic-red.sh` (`3b8e64e7a8fe84e7f3524749aad895ac9d1097bee635c65084603eb003e395c5`), `green-with-notice.sh` (`e90b07220861968a7664c45af10ca76cdb6732e7c740541d0cc9b596cb3c2054`), and per-case material and log files. To replay, inspect the launchers and verify their hashes and embedded inputs, then run the prior `observe-stdin.py` with each launcher path as its sole argument under host Python `-I`. No files were installed into an image; all archive members were inert fixtures. The fixture verifies notice bytes and file mode, not final-image ownership or real dependencies.

The fresh reviewer loaded `prove` and `verify`, checked all embedded bytes, and independently reproduced the two results with the same nonroot and no-network guard and timeouts. A disposable matcher also rejected a mutated installer that appended to the staged notice (exit `1` on installed-byte equality; mutant launcher SHA-256 `29e29650eaa695971c960b937a8c8909a04dca18adb5ee43828270e79f764720`). The independent REA CLI was unavailable because `node` was not on the reviewer's PATH; the coordinator captures above are separate REA observations. Review accepted the target paths and notice preservation at design scope. Actual script, ARG and mount integration, exact curl flag tests, packaged file ownership, and both native build lanes are separate checks.
