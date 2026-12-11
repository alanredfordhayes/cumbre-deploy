# Rclone pin: inert prototype

**Status: source reviewed; not executed.** This test is for the [rclone pin design](../rclone-install-pin.md), not a real rclone download, install, or Dokploy build.

## Questions

- Does a fixed HTTPS request return a redirect without requesting its target?
- Does `prlimit` constrain curl's own regular output file for exact-size and oversized chunked bodies?
- Does a wrong whole-archive digest prevent any Info-ZIP call, and does the valid archive install only its exact regular member without damaging a seeded destination on failure?

The first scratch version buffered curl output before capping a copy and opened the ZIP before checking an extracted member digest. It was rejected without execution. The revised version caps curl directly and checks exact archive length and SHA-256 before any reader. Test data and the local TLS certificate are synthetic; its server binds only to loopback.

## Frozen input and replay

Private scratch: `/tmp/cumbre-pom.e7ff0e`. SHA-256:

| File | SHA-256 |
| --- | --- |
| `run` | `6cac13d29c443f26fb6ae0bbed618e3768bbf0a1816c2863e0cf252541430fc5` |
| `proof.py` | `4782db0e7aa43239b9c80c75fff26e1aec04f51548a8e5df86d37e637ed7e709` |
| `README.txt` | `f67fc98ed3f967b79952c1190aea94b58ef3eade58e46c8ac5c4a12fe637b04f` |

`sh -n run`, Python `ast.parse` and all three SHA-256 checks passed. After admitting an independently qualified, network-isolated Bookworm tool set with loopback available, run from a private fixture directory:

```sh
timeout --signal=TERM --kill-after=5s 60s ./run
```

The early notes said six cases, but both frozen versions actually declare `1..7`. A source-only oracle review held replay: the overflow result could incorrectly require curl write-out after `SIGXFSZ`; the damaged ZIP and existing-target tests did not share the same guarded path as their positive cases. Revise and independently recheck the candidate before executing it. Expect exit `0`, `TAP version 13`, seven passing top-level cases and no skips after correction.

Candidate replay directory `/var/folders/rz/yyqg99z12739_zpyv4f0gpm00000gn/T/dokploy-rclone-fixture-candidate.k_3mkm10` retains the exact `run` above and only removes the unused standalone `zip` admission check from `proof.py`. Python `ast.parse` passed and found no `zip` tool literal in the derivative. New `proof.py` SHA-256: `0a5689afedf9a4251697c128779f61cf2456e2b5d6871dfa53ac712d882b5106`. No execution or package addition follows from this change.

## Tool admission blocker

The explicitly selected disposable Docker engine and cached ARM64 Node Bookworm image were checked with no pulls, no networking, no host mounts, a read-only root, and dropped capabilities. The image has `prlimit`, `sha256sum`, and GNU `timeout`, but lacks `python3`, `curl`, `openssl`, `unzip`, and `zipinfo`. The earlier out-of-scope agent downloads and container runs are excluded. Do not substitute another daemon or reuse those materials. The tool-set qualification must complete before running the prototype.

The proposed [34-package Snapshot manifest](../../project/RESEARCH.md#res-0013--bookworm-tools-for-the-inert-rclone-fixture) is for this fixture only. Keep acquisition and execution separate: after manifest admission, acquire only its exact hashed bytes on the host, and inspect package identities and maintainer-script scope. Separately review a throwaway installation with the pinned, already present image, a private input stream, no host mounts or socket, no network or port publishing, and package downloads disabled. First reproduce the exact no-upgrades/no-removals solver result against the bundled files. Then install only that delta, check the fixture tool versions and package inventory, and run the synthetic loopback server and test as a non-root process with no inherited privileges. No release binaries, real archive, production service or image publication are involved.

**Manifest admitted; exact bytes acquired.** An independent reviewer checked the exact bookmarked sources, Debian primary/signing keys, six signed indexes, and retained offline solver result for manifest SHA-256 `3b6b596ba5fb4c25dc1fc32f916f19c5d8cb9ed8bb624fe7ce3b18ef6d821a8b`: 34 new packages, no upgrades or removals, 11,950,408 bytes. These are historical fixture inputs, not a security-freshness claim. Host scratch `/tmp/dokploy-rclone-acquire.oc5UQFqU/` holds the exact acquired set, report SHA-256 `e5d28c76a02417bf76acebe437cc8e69684e2ddaee709b3dd8854fea5d022a2d`. The first attempt stopped before following any redirect because Snapshot uses the package basename after `/file/<sha1>/`. The retry allowed only that single same-origin redirect with the exact decoded package basename, then required the manifest size and SHA-256 plus the redirect SHA-1. All 34 matched; no fallback mirror or code execution.

**Control inventory, not an installation.** In `/tmp/dokploy-rclone-package-review.DADDn5Mz/`, control inventory SHA-256 `dc060ecc76fefc94267b91b875c5b0c21c36688ae55f6ed8d89411ca8644b1a2` rebinds package/version/architecture to the exact `.deb` digests and retains the control text. It identified two `preinst`, nine `postinst`, six each `prerm`/`postrm`, and twenty `ldconfig` trigger declarations. No package payload or maintainer script was executed. Review the scripts and base triggers before any writable fixture run.

**Local-object solve passed; writable replay not run.** The separately isolated read-only solver rechecked the pinned Bookworm base inventory and every local `.deb`, then simulated APT with no sources, removals, or downloads. Its `Inst` and `Conf` rows each match the exact 34 package/version/architecture tuples; no upgrades or removals. The initial run stopped because APT could not create its local index on read-only `/tmp`; the repeat used a bounded private tmpfs. Evidence: `/tmp/dokploy-rclone-local-solve.1HXd5pvf/local-solve.log`, SHA-256 `545b8d985e71f73049af46aab444da7cebfcb6919fed87a78040024c41c520c1`. The base trigger inventory, SHA-256 `b8a60d1c041730dc237d773b6015d8cb0f2ddba9a9b9e2295d764a9cceb01e73`, includes `libc-bin`'s `ldconfig` trigger. These checks did not install anything.

**Synthetic fixture passed source review only.** `/tmp/dokploy-rclone-fixture-oracle.A7XAthRf/proof.py`, SHA-256 `27ff3493ffdfff726b1b7fa8b8a0c00810e591ab400c16cf61de6fa26cd326f6`, corrects the exact request sequence, mode-line whitespace and size-line anchoring. Host Info-ZIP confirmed the output shape and changed-mode/size controls. An independent reviewer cleared this exact seven-case fixture for an inert replay; no Bookworm TAP result exists.

**Writable runner review held, then cleared for the exact fixture only.** The first review found cleanup was armed too late, the inspect validator assumed an optional field was present, and conditional package-hook scope was not closed. The revision arms cleanup before create, reconciles an exact lab-engine/name/label match, handles absent optional Docker mount fields without admitting effective external mounts, and retains the plan, inventories, audit, privilege and final state records. Inert mocks passed for lost creation response, malformed ID, ambiguous lookup, acknowledged cleanup and refusal of an effective bind mount. The reviewer independently checked the pinned base and all 34 package payload inventories in `/tmp/dokploy-rclone-hooks.YWVSXKXy/`: no `update-binfmts`, `update-mime`, or candidate files activating the Debian shell trigger, and only the pinned `python3` package shipped runtime hooks. The normal install still executes package code, including Python setup and the reviewed `ldconfig` handler.

**First pre-start result: held; no guest execution.** The exact reviewed launcher reached container inspection, then failed closed with `AssertionError` because Docker returns `CAP_*` names for `CapAdd`. `/tmp/dokploy-rclone-replay.11u24VV9/` retains the inspection, `created`/PID `0` final state, and cleanup acknowledgment. Independent recheck approved the narrow capability-name normalization: the captured inspection passed, but extra, missing, and duplicate capability controls still failed.

**Second attempt: APT held; no package installation or fixture execution.** `/tmp/dokploy-rclone-replay.ppWKbBUQ/` records APT exit `100`, `E: Internal Error, Pathname to install is not absolute 'libssl3_3.0.22-1~deb12u2_arm64.deb'`, and acknowledged cleanup. A separate read-only `apt-get --print-uris` preflight on the same pinned base and inputs emitted 34 exact local archive/cache-name/size rows. The restart pins that mapping (`cache-map.tsv` SHA-256 `eb232321317a51df90b87327e199fffe6d9cc856c15e52e4dcedb92f8427bf0d`), stages only verified bytes under APT's private cache names, and retains `--no-download`. Parser controls reject non-local URLs, traversal, cache-name substitution, and size drift. No package or fixture result follows from this preflight.

## Bounded ARM64 replay

**PASS — independently reviewed synthetic replay only.** Ran `/bin/sh /tmp/dokploy-rclone-fixture-layer.FsW62H0d/launch.sh` (SHA-256 `9490194b443a93ba05400d81825b5d683b017588eeccd169526c79b8d70531f6`) after independent approval of the cache correction. The dedicated lab used the pinned, already-local Bookworm ARM64 base, no external network or host mounts, `--no-download`, and exactly the admitted 34-package addition, with no upgrades or removals. `dpkg --audit` was empty. Independent review verified the retained inputs, package records, container inspection and output. The fixture ran as UID/GID `1000` with all five capability masks zero, `NoNewPrivs: 1`, and only loopback. The container exited `0` without OOM, and cleanup acknowledged the exact inspected container ID, `3fac455fc2e8e7450e51266f2b157b899ea960c4e132e09106ed3ad657404b03`.

The replay produced seven ordered TAP passes and no skips: one un-followed `302`, exact `200` with 32 bytes, expected `SIGXFSZ` (`curl_rc=-25`) at the 4,096-byte file cap, matching-length corrupt ZIP rejected before any Info-ZIP reader, exact approved synthetic inventory and member metadata on the valid ZIP, unchanged sentinel on digest rejection, and one atomic replace plus sentinel preservation on injected rename failure. Curl was `7.88.1` with OpenSSL `3.0.22`; Python was `3.11.2`. No release assets or executable were used.

Retained evidence: `/tmp/dokploy-rclone-replay.w0tTJy4C/replay.log` SHA-256 `d3ca17cfa15d5f4708cf9c7417dbe9a31cbfc096ba78e056bc676e067284e325`, `container.json` SHA-256 `7988ce940d4413ce0e0831c6e56f85b9d3f2fc2ace59192873e99afe930f0702`, `final-state.json` SHA-256 `6f652ba0eaa639d5b31c3e128e99d31468c16b953121e1640ea163a2935b5140`, `cleanup.log` SHA-256 `93f2de343d7fdda24c8919cc6012ba821c656d4dfb28ca83556a89eb0163b85a`. `/tmp/dokploy-rclone-replay-launch.hAiFZFq6` holds host output.

This fixture cannot satisfy the [rclone redistribution gate](../../project/RESEARCH.md#res-0012--notice-requirements-for-stock-linux-rclone-v1760), validate real archives, qualify native Dokploy, or advance Phase 0.
