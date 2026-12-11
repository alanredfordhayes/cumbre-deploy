# Nixpacks immutable-input bounded spike (throwaway)

Status: **independent client-response and corrected format replays passed; proceed to implementation only.** The tests exercise Node's pinned HTTP parser through an in-memory Duplex and a minimal in-memory archive/gzip grammar checker. They do not run the installer or consume external/caller-supplied assets.

## Runtime and no-network execution

- Host/runtime: macOS Darwin 25.5.0 arm64; Node `v24.22.1`, invoked by absolute path `/tmp/dokploy-migration-tools.er7Msv/node-v24.22.1-darwin-arm64/bin/node`; binary SHA-256 `6f32069480ec14d52b6d7b1f3c7124cfbbc46203abf5ddf5c65b127435f3f329`.
- Reviewed host policy: `/tmp/dokploy-nixpacks-offline.f93OUM/offline.sb`, SHA-256 `5c358b8d847211333e7ba22df82d84f796b5f30a41a2682209a949d783adbd08`; profile is `(version 1)`, `(allow default)`, `(deny network*)`. Coordinator's clean-env preflight also attempted a localhost connect and observed `EPERM`; no listener was created. No external network was used.
- Throwaway source: `/tmp/dokploy-nixpacks-offline.f93OUM/build-red-spike.js`, SHA-256 `3e69450b0960db32599e673a9bab33bb41e641cb0c21abe3fac4e5bce844aba1`.
- Raw run log: `/tmp/dokploy-nixpacks-offline.f93OUM/build-red-spike.log`, SHA-256 `1d5f3098adca8603e147acd7785ad3393e4947bc87fa4e569dcc784c3842e821`.
- Exact replay command (clean environment, enforced profile):

  ```sh
  /usr/bin/sandbox-exec -f /tmp/dokploy-nixpacks-offline.f93OUM/offline.sb \
    /usr/bin/env -i PATH=/usr/bin:/bin \
    /tmp/dokploy-migration-tools.er7Msv/node-v24.22.1-darwin-arm64/bin/node \
    /tmp/dokploy-nixpacks-offline.f93OUM/build-red-spike.js \
    > /tmp/dokploy-nixpacks-offline.f93OUM/build-red-spike.log 2>&1
  ```

- Exit status: `0`. The source calls no `listen()`, `connect()`, or process-spawn API. HTTP parsing uses `http.createServer()` only as an inert parser owner and injects a custom `Duplex` with `server.emit('connection', socket)`; all input bytes are pushed in memory. It creates no OS socket/listener. The archive and gzip bytes are generated and consumed in memory.

## 1. Supplemental server request-parser observations

- **Default-count RED:** server `maxHeadersCount` left at Node's default; an inert request with 2,003 header pairs (under the separate 16 KiB byte limit) produced `HPE_HEADER_OVERFLOW` before a request event. This is the expected default-count failure edge.
- **Unlimited-count GREEN:** `server.maxHeadersCount=0`; request object is assigned `req.maxHeadersCount=0` in the request callback. `rawHeaders` included the late second `Location` and late second `Content-Encoding`; normalized `headers.location` remained the first value (`first`), while `headers['content-encoding']` was `gzip, br`. Important seam: the Node parser's bound is configured on the server before parsing; assigning `req.maxHeadersCount` in the callback is after header parsing and is not what enabled the late fields.
- A request with a 16,500-byte header value was rejected as `HPE_HEADER_OVERFLOW` even with unlimited header count.
- HTTP/1.0 request headers parsed and were delivered (`httpVersion: "1.0"`).
- Short framing: `Content-Length: 5` with only `ab` delivered a request containing the complete header snapshot before application data consumption (`requestOrder: 1`, `dataOrder: 2`); the two body bytes were observed, followed by `HPE_INVALID_EOF_STATE`.
- A low-count control (`maxHeadersCount=1`) also rejected with `HPE_HEADER_OVERFLOW`.
- **Not covered:** contradictory Transfer-Encoding/Content-Length framing; alternate short-framing layouts; a pre-socket/late-completion deadline seam. The memory-only parser probe has no installer/build deadline seam, so that case was not represented.

### Client response parser (design-critical)

The server results above do not exercise `https.request()`. The coordinator ran a separate inert probe through `node:https` with a dedicated `Agent` whose `createConnection` synchronously returns a memory `Duplex` instead of opening a socket. Corrected runs set `req.maxHeadersCount = 0` before `req.end()` and keep `maxHeaderSize: 16384` on both hops. For each late-field case the same bytes are replayed with the Node default as a negative control.

- Source `/tmp/dokploy-nixpacks-offline.f93OUM/client-response-spike.mjs`, SHA-256 `a232deab48542bcf214c714ec47f0ac84f41e4b9a4f04f7f243484faf1e56a0e`.
- Log `/tmp/dokploy-nixpacks-offline.f93OUM/client-response-spike.log`, SHA-256 `e8ffa99c8af9bf4e6f454d7c53db5dcb853e59692b7813199b6ba29951494cd0`; exit `0`.
- Hop 1 second `Location` at field 1,001 (6,117 wire bytes) and hop 2 `Content-Encoding` at field 1,001 (6,058 bytes) were both hidden and accepted with the default. With the correction, `rawHeaders` exposed the extra fields and the probe rejected both responses before staging a body byte.
- Valid inert `302` and `200` responses were accepted. Each hop's over-budget response failed with `HPE_HEADER_OVERFLOW` before the response callback. HTTP/1.0, a missing length, and a chunked entity were rejected before staging body data. A body one byte short of `Content-Length` staged that byte but failed with `ECONNRESET`; no result was accepted.

```sh
d=/tmp/dokploy-nixpacks-offline.f93OUM
n=/tmp/dokploy-migration-tools.er7Msv/node-v24.22.1-darwin-arm64/bin/node
env -i PATH=/usr/bin:/bin HOME="$d/home" TMPDIR="$d/tmp" LC_ALL=C TZ=UTC \
  /usr/bin/sandbox-exec -f "$d/offline.sb" "$n" "$d/client-response-spike.mjs"
```

The response transport and installer's gate are not implemented by this probe. TLS, redirect URL policy, archive acquisition, the shared wall-clock deadline around pre-socket and late events, and native compatibility remain unverified.

## 2. Minimal generated tar/gzip grammar probe

- Bounds: maximum whole archive `1,048,576` bytes; maximum raw-inflate output `1,024` bytes. Inert payload `inert\n` generated the fixtures.
- The minimal checker required GNU or POSIX USTAR magic/version, a regular-file type, valid octal fields and header checksum, declared payload size, zero data padding, and exactly two zero end blocks with no trailing record. Gzip validation used raw inflate, checked CRC32 and ISIZE, required exactly one member/no trailing bytes, and rejected empty decoded output.
- **Positives:** generated POSIX USTAR record, generated GNU tar record, and one-member gzip all accepted.
- **11 negatives reproduced:** checksum corruption; prefix junk before an otherwise checksum-valid archive; unexpected type `2`; extension records `x`, `L`, `g`, `K`; a second tar record inserted before end-of-archive; concatenated gzip members with matching trailers; a valid empty gzip member; and a valid gzip whose decoded output exceeds the 1,024-byte cap.
- Output: `TAR/gzip positives=3 negatives=11 passed; CAP=1024 MAX_ARCHIVE=1048576`.
- This is a small spike checker, not the production installer or a comprehensive tar implementation. It does not extract/write files and does not establish that the installer uses equivalent checks.

The first independent replay (`/private/tmp/dokploy-nixpacks-independent.1kLHeEEp/review.md`) matched the recorded stdout byte-for-byte under the verified offline profile. It held the build handoff: the tar fixture removed the first archive's end blocks before appending the record, so it did not cover append-after-EOF; the gzip checker passed the trailer to raw inflate instead of comparing consumed bytes against the exact DEFLATE slice. The separate client-response claim passed.

### Corrected archive probe (independent recheck passed)

The coordinator kept the original source and log unchanged and ran a scratch-only derivative without the supplemental server parser. Both generated tar archives pass alone; appending the second after both intact zero blocks is rejected specifically as `record count/trailing member`. The gzip oracle now passes only bytes after the fixed ten-byte header and before the last eight trailer bytes to bounded raw inflate. The unchanged CRC/ISIZE trailer matches the first member's output in both tests: adding a byte before the trailer consumed **8 of 9** bytes and appending an identical second member consumed **8 of 34**. Both reject at the exact-consumption guard; separately, corrupting the CRC with exact DEFLATE consumption is rejected at trailer validation.

- Source `/tmp/dokploy-nixpacks-offline.f93OUM/format-restart.PjQY1D/archive-format.cjs`, SHA-256 `107d37360d60c1682bdbb37af803cb84737c528e14f731428d3338277a0f8f35`.
- Log `/tmp/dokploy-nixpacks-offline.f93OUM/format-restart.PjQY1D/replay.log`, SHA-256 `ae6d82acdd96d9287f66830bb48158259fa412e14e5b01a9e6149728f190a232`; exit `0`, empty stderr, four positives and thirteen negatives. Bounds unchanged.

```sh
d=/tmp/dokploy-nixpacks-offline.f93OUM
n=/tmp/dokploy-migration-tools.er7Msv/node-v24.22.1-darwin-arm64/bin/node
env -i PATH=/usr/bin:/bin HOME="$d/home" TMPDIR="$d/tmp" LC_ALL=C TZ=UTC \
  /usr/bin/sandbox-exec -f "$d/offline.sb" "$n" "$d/format-restart.PjQY1D/archive-format.cjs"
```

The independent reviewer verified the exact source, Node binary and sandbox profile hashes and reran the same command with a fresh private empty `HOME` and `TMPDIR`. All four output lines matched, stderr was empty, and exit status was `0`. Both formerly held controls passed at the specific guards above; this authorizes the five-file implementation only. The client test was not rerun because its accepted evidence was unchanged.

## Scope and disposition

No CLI, installer, caller-supplied asset, container/VM, or repository production code was changed. Neither spike opened an actual socket or listener or used external networking. Source and raw logs remain throwaway files under `/tmp/dokploy-nixpacks-offline.f93OUM/` for independent review; do not promote them as implementation. The real client parser checks above supersede the server observations for the design-critical header-count claim. The implementation must still verify its exact request ordering, transport cleanup and deadlines, archive grammar, and target runtime.
