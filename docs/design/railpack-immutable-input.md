# Pin the Dokploy image’s Railpack archive

## Decision and scope

Replace only `Dockerfile:48-49`: keep the image’s Railpack CLI at **0.15.4**, download the matching official Linux release archive, and verify its SHA-256 **before opening it as gzip or tar**. Install `railpack` as root-owned mode `0755` at `/usr/local/bin/railpack` and preserve the full, unmodified archive `LICENSE` as root-owned mode `0644` at `/usr/share/doc/railpack/copyright`. The binary is the default PATH command used by the builder (`packages/server/src/utils/builders/railpack.ts:98-102`); no wrapper, rebuild of the binary, or version probe during install.

The [tagged upstream installer](https://github.com/railwayapp/railpack/blob/v0.15.4/install.sh) unpacked the whole archive into the bin directory. This proposal instead preserves the [tagged license](https://github.com/railwayapp/railpack/blob/v0.15.4/LICENSE) via the actual `LICENSE` member of the verified archive, at the documentation path above; it does not copy `README.md` and has no README installation requirement. No separate notice path was found in the tagged sources and reviewed archive layout. That is not a determination that the installed license covers all obligations: verifying the exact image notices and any dependency notice/license requirements remains a release check.

`dpkg --print-architecture` selects the runtime stage’s Debian userland, not the builder host or an independently overridable `TARGETARCH`. On the native CI jobs (`.github/workflows/dokploy.yml:49-56` and `.github/workflows/dokploy.yml:105-112`), `amd64` corresponds to upstream `amd64|x86_64`, and `arm64` to `arm64|aarch64`. No fallback to x86_64 for unknown architectures. This is a Linux image change, not a cross-build or host-install compatibility promise.

### Version callers and context

- Keep `ARG RAILPACK_VERSION=0.15.4`. The default and an explicit `--build-arg RAILPACK_VERSION=0.15.4` work; any other value (including empty, `v0.15.4`, or `latest`) fails before curl. No tracked caller was found passing this Docker build arg; the two publication jobs use root context `.` and do not set it. Out-of-tree callers that used arbitrary overrides must use the pinned version or add a reviewed version with both asset pins and fixtures. Never let a build arg supply the digest or base URL.
- `packages/server/src/setup/server-setup.ts:850-858` exports `0.15.4` in a separate host bootstrap script. `packages/server/src/utils/builders/railpack.ts:55-62,85-102` independently installs the application-selected version and uses it for `railpack-frontend`. Neither export feeds the image Dockerfile. Preserve those version selections, UI/DB defaults, and runtime behavior; in particular, the application installer can still replace the baked binary. `CONTRIBUTING.md:146` is a separate development install instruction.
- For this root Dockerfile, `Dockerfile.dockerignore` takes precedence over `.dockerignore`. Neither excludes `scripts/install-railpack.sh`; `apps/dokploy/.dockerignore` is not used by these jobs. The root `.dockerignore` excludes `*.md`, but the Dockerfile-specific rules do not, so do not rely on the Markdown exclusion for root builds. Mount the `.sh` source, not this document, read-only into just the install step. No ignore-file change is needed. Any alternate context must include the script.

## Release evidence and gate

Source: [official GitHub release API, v0.15.4](https://api.github.com/repos/railwayapp/railpack/releases/tags/v0.15.4) (release `271969768`), [published checksums](https://github.com/railwayapp/railpack/releases/download/v0.15.4/checksums.txt), [tagged packaging config](https://github.com/railwayapp/railpack/blob/v0.15.4/.goreleaser.yml), and [tagged installer](https://github.com/railwayapp/railpack/blob/v0.15.4/install.sh). These are the compressed archive digests, not executable hashes:

| Debian arch | Asset | Asset ID / bytes | SHA-256 |
|---|---|---|---|
| `amd64` | `railpack-v0.15.4-x86_64-unknown-linux-musl.tar.gz` | `331127217` / `7874587` | `459d86f5a9d8698bee8c7be4f224a305f51158fe5f44eb528255dfd568e4eaf1` |
| `arm64` | `railpack-v0.15.4-arm64-unknown-linux-musl.tar.gz` | `331127215` / `7246914` | `035856398a88894a7e57dbea44e8c88aacca33a86900d3b8c7750216b424806f` |

The API alone is not the archive confirmation. The independent archive check was a gate: the reviewer reported streaming both complete archives, matching their SHA-256s against both the API digests and `checksums.txt`, and confirming that both contain exactly `LICENSE`, `README.md`, and root-level, regular mode-`0755` `railpack`. The coordinator separately fetched and hash-verified `checksums.txt` (asset `331127224`, SHA-256 `6126f0c6383daed3cd3603a291167d4bfb2b90a8324cf276100ba2b37cc738dc`). The reviewer observed one HTTPS redirect, `github.com` → `release-assets.githubusercontent.com`. The archive gate is therefore satisfied for these two pins, not for any future version. None of this is a publisher signature, a network approval, or a report of a Dokploy build.

## Proposed patch (not applied)

BuildKit [`ADD --checksum`](https://docs.docker.com/reference/dockerfile/#add---checksum) is the simplest standard remote-artifact pin when a checksum is the only requirement. It checks the compressed bytes before a subsequent extraction step. Here it would need arch-specific literal URL/checksum pairs (separate platform-selected stages or equivalent, with an explicit version guard); an unconditional pair would fetch both. A digest also does not constrain where the BuildKit HTTP fetch follows redirects, and the Dockerfile instruction cannot impose a one-hop host allowlist. Use one small installer instead, retaining the standard `sha256sum --check --strict` mechanism and keeping URL and digest together in each architecture branch.

Replace the two lines with:

```dockerfile
ARG RAILPACK_VERSION=0.15.4
RUN --mount=type=bind,source=scripts/install-railpack.sh,target=/tmp/install-railpack.sh,readonly \
    /bin/sh /tmp/install-railpack.sh "$RAILPACK_VERSION"
```

This `RUN` executes in the existing root context (UID/GID 0); the two `install` calls create root-owned files there. This is not a non-root host installer.

Candidate contents of `scripts/install-railpack.sh` (not created):

<!-- installer:start -->
```sh
#!/bin/sh
set -eu
export LC_ALL=C
umask 077

die() { printf 'Railpack: %s\n' "$*" >&2; exit 1; }
[ "${1-}" = 0.15.4 ] || die 'unsupported RAILPACK_VERSION (expected 0.15.4)'
arch=$(dpkg --print-architecture) || die 'cannot determine Debian architecture'
case "$arch" in
    amd64)
        asset=railpack-v0.15.4-x86_64-unknown-linux-musl.tar.gz
        sha=459d86f5a9d8698bee8c7be4f224a305f51158fe5f44eb528255dfd568e4eaf1 ;;
    arm64)
        asset=railpack-v0.15.4-arm64-unknown-linux-musl.tar.gz
        sha=035856398a88894a7e57dbea44e8c88aacca33a86900d3b8c7750216b424806f ;;
    *) die 'unsupported Debian architecture' ;;
esac

scratch=$(mktemp -d /tmp/railpack.XXXXXXXX)
trap 'rm -rf -- "$scratch"' EXIT
trap 'exit 1' HUP INT TERM
archive=$scratch/asset.tar.gz
fetch() {
    curl -q --noproxy '*' --globoff --proto '=https' \
        --fail --silent --show-error --connect-timeout 15 --max-time 120 \
        --max-filesize 16777216 --output "$archive" \
        --write-out '%{http_code} %{redirect_url}' --url "$1"
}

response=$(fetch "https://github.com/railwayapp/railpack/releases/download/v0.15.4/$asset") \
    || die 'release download failed'
case "$response" in
    '200 ') ;;
    '301 '*|'302 '*|'303 '*|'307 '*|'308 '*)
        redirect=${response#* }
        case "$redirect" in
            *[![:graph:]]*|*\\*|*'#'*) die 'invalid redirect URL' ;;
            https://release-assets.githubusercontent.com/?*) ;;
            *) die 'redirect outside allowed Railpack asset host' ;;
        esac
        response=$(fetch "$redirect") || die 'asset download failed'
        [ "$response" = '200 ' ] || die 'asset endpoint did not return 200'
        ;;
    *) die 'release endpoint did not return 200 or an allowed redirect' ;;
esac

printf '%s  %s\n' "$sha" "$archive" | sha256sum --check --strict --status \
    || die 'archive checksum mismatch'
# Never give tar a filesystem extraction destination. Use only fixed exact
# member names on stdout; no archive paths, ownership, or modes are applied.
tar -xOzf "$archive" --no-wildcards -- railpack > "$scratch/railpack" \
    || die 'cannot read railpack member'
tar -xOzf "$archive" --no-wildcards -- LICENSE > "$scratch/LICENSE" \
    || die 'cannot read LICENSE member'
[ -s "$scratch/railpack" ] || die 'empty railpack member'
[ -s "$scratch/LICENSE" ] || die 'empty LICENSE member'
install -m 0755 -- "$scratch/railpack" /usr/local/bin/railpack \
    || die 'cannot install railpack'
install -D -m 0644 -- "$scratch/LICENSE" /usr/share/doc/railpack/copyright \
    || die 'cannot install Railpack copyright'
```
<!-- installer:end -->

`curl -q` as the first option disables curl config; `--noproxy '*'` avoids implicit proxy destinations. TLS verification remains enabled. Neither curl invocation follows redirects automatically or sends authorization. The second URL must have the exact HTTPS authority and slash (no alternate port, userinfo, lookalike host, fragment, backslash or whitespace); only one request is made to that URL. No `latest` API lookup, mirror, installer-script request, third hop, or token. Do not log the signed URL. This scopes this step’s application-level HTTP destinations, not DNS/IP resolution, the runner’s network as a whole, or other build inputs. Proxy-only runners or upstream CDN hostname changes fail closed and need separate review rather than a fallback.

`--max-filesize 16777216` is a 16 MiB known-length guard with the typical [Debian Bookworm curl 7.88.1 series](https://packages.debian.org/bookworm/curl): it rejects a response whose size is known ahead of time and exceeds the threshold, but does not cap a download whose size is unknown ahead of time. See the [Bookworm curl manual](https://manpages.debian.org/bookworm/curl/curl.1.en.html) and the [upstream curl option documentation](https://curl.se/docs/manpage.html#--max-filesize), which dates aborting unknown-length transfers once they reach the threshold to curl **8.4.0**. No hard streaming byte limit is claimed here; the option and the existing per-request timeouts are unchanged.

Both responses write only to a fixed file in a private `mktemp` directory, removed on exit; neither server filenames nor tar member paths become local destinations. After the single archive SHA check, each `tar -xO` writes the bytes of one fixed, exact member to its own private file. Both members must be staged and nonempty before either install. `install` supplies the destinations and modes instead of inheriting archive ownership, modes, or links; `-D` creates any missing parent directories for the notice. The archive gate applies to these reviewed bytes, not to new/unreviewed archives. A transfer error, unexpected status, changed digest, broken archive, missing or empty member, or failure of either install aborts the Docker layer. If the notice write fails after the binary write, the failed `RUN` does not publish a binary-only layer. No new package dependency is proposed: the stage already uses curl and Debian tooling; confirm GNU tar/gzip and coreutils in the pinned runtime base before implementation.

## Read-only prototype and exact offline fixtures

From repository root, syntax-check the fenced candidate without creating a script or invoking it:

```sh
awk '/^<!-- installer:end -->/{exit} on && !/^```/{print} /^<!-- installer:start -->/{on=1}' \
  docs/design/railpack-immutable-input.md | /bin/sh -n
```

For implementation review, run the following exact fixture command from repository root on a GNU/Linux userland with Python 3, GNU tar and coreutils. It reads this design, uses only temporary fixtures, and needs no engine, network, privileges, checkout edits, or Railpack execution. Both pins are substituted **only in the test process** with hashes of distinct inert gzip fixtures, including the matching hashes for missing/empty `LICENSE` cases. `curl` and `dpkg` are stand-ins. Checksum and tar extraction are real; the tar wrapper records every invocation, and the install wrapper checks the exact destination and mode arguments and delegates writes to real `install` under the temporary root, except when injecting a write failure. Set `RAILPACK_FIXTURE_SOURCE` to a local source path to check the prior source, independent mutants, or the eventual implementation instead of the fence.

```sh
python3 - <<'PY'
import hashlib, io, os, pathlib, re, shutil, stat, subprocess, tarfile, tempfile

text = pathlib.Path('docs/design/railpack-immutable-input.md').read_text()
script = text.split('<!-- installer:start -->\n```sh\n', 1)[1].split('\n```', 1)[0]
if source := os.environ.get('RAILPACK_FIXTURE_SOURCE'):
    script = pathlib.Path(source).read_text()
real_tar = shutil.which('tar')
real_install = shutil.which('install')
assert real_tar and real_install
with tempfile.TemporaryDirectory(prefix='railpack-fixture-') as d:
    root = pathlib.Path(d)
    bin_dir = root / 'bin'
    bin_dir.mkdir()
    notices = {a: f'Fixture notice for {a}\nSecond line.\n'.encode()
               for a in ('amd64', 'arm64')}

    def archive(name, arch, notice):
        members = [('railpack', arch.encode())]
        if notice is not None:
            members.insert(0, ('LICENSE', notice))
        with tarfile.open(root / (name + '.tgz'), 'w:gz') as f:
            for member_name, data in members:
                member = tarfile.TarInfo(member_name)
                member.mode = 0o600  # assert install, not tar, sets the final mode
                member.size = len(data)
                f.addfile(member, io.BytesIO(data))

    normal = {a: a + '.tgz' for a in notices}
    for arch, notice in notices.items():
        archive(arch, arch, notice)
    archive('missing-license', 'amd64', None)
    archive('empty-license', 'amd64', b'')
    mocks = {
        'dpkg': 'test "$1" = --print-architecture; printf "%s\\n" "$ARCH"',
        'tar': '''printf 'tar:%s\\n' "${5-}" >> "$ROOT/events"
[ "$#" -eq 5 ] && [ "$1 $3 $4" = '-xOzf --no-wildcards --' ] || exit 99
case "$5" in railpack|LICENSE) ;; *) exit 99 ;; esac
exec "$REAL_TAR" "$@"''',
        'install': '''case "$#" in
    5)
        echo install:railpack >> "$ROOT/events"
        [ "$1 $2 $3 $5" = '-m 0755 -- /usr/local/bin/railpack' ] || exit 99
        [ "$SCENARIO" != binary-write-failure ] || exit 73
        exec "$REAL_INSTALL" -m "$2" -- "$4" "$ROOT/installed" ;;
    6)
        echo install:copyright >> "$ROOT/events"
        [ "$1 $2 $3 $4 $6" = '-D -m 0644 -- /usr/share/doc/railpack/copyright' ] || exit 99
        [ "$SCENARIO" != notice-write-failure ] || exit 73
        exec "$REAL_INSTALL" -D -m "$3" -- "$5" "$ROOT$6" ;;
    *) echo unexpected-install >> "$ROOT/events"; exit 99 ;;
esac''',
        'curl': '''[ "$1" = -q ]
while [ "$#" -gt 0 ]; do
    case "$1" in
        --output) out=$2; shift ;;
        --url) url=$2; shift ;;
        -L|--location|--location-trusted) exit 99 ;;
    esac
    shift
done
case "$url" in
    https://github.com/railwayapp/railpack/releases/download/v0.15.4/railpack-v0.15.4-"$SUFFIX"-unknown-linux-musl.tar.gz)
        echo origin >> "$ROOT/events"
        case "$SCENARIO" in
            origin-failure) printf partial > "$out"; exit 18 ;;
            bad-host) printf '302 https://release-assets.githubusercontent.com.evil.invalid/object'; exit ;;
            bad-scheme) printf '302 http://release-assets.githubusercontent.com/object'; exit ;;
            bad-authority) printf '302 https://release-assets.githubusercontent.com@evil.invalid/object'; exit ;;
            direct) ;;
            *) printf '302 https://release-assets.githubusercontent.com/object?signature=fixture'; exit ;;
        esac ;;
    'https://release-assets.githubusercontent.com/object?signature=fixture')
        echo cdn >> "$ROOT/events"
        case "$SCENARIO" in
            cdn-failure) printf partial > "$out"; exit 18 ;;
            extra-hop) printf '302 https://release-assets.githubusercontent.com/another'; exit ;;
        esac ;;
    *) echo unexpected-url >> "$ROOT/events"; exit 99 ;;
esac
cp "$ROOT/$FIXTURE" "$out"
if [ "$SCENARIO" = bad-hash ]; then printf x >> "$out"; fi
printf '200 '
''',
    }
    for name, body in mocks.items():
        path = bin_dir / name
        path.write_text('#!/bin/sh\nset -eu\n' + body + '\n')
        path.chmod(0o755)
    reads = 'tar:railpack tar:LICENSE'
    writes = 'install:railpack install:copyright'
    cases = [
        ('ok', 'amd64', '0.15.4', f'origin cdn {reads} {writes}'),
        ('ok', 'arm64', '0.15.4', f'origin cdn {reads} {writes}'),
        ('direct', 'amd64', '0.15.4', f'origin {reads} {writes}'),
        ('bad-version', 'amd64', 'latest', ''),
        ('empty-version', 'amd64', '', ''),
        ('bad-arch', 'i386', '0.15.4', ''),
        ('origin-failure', 'amd64', '0.15.4', 'origin'),
        ('bad-host', 'amd64', '0.15.4', 'origin'),
        ('bad-scheme', 'amd64', '0.15.4', 'origin'),
        ('bad-authority', 'amd64', '0.15.4', 'origin'),
        ('cdn-failure', 'amd64', '0.15.4', 'origin cdn'),
        ('extra-hop', 'amd64', '0.15.4', 'origin cdn'),
        ('bad-hash', 'arm64', '0.15.4', 'origin cdn'),
        ('missing-license', 'amd64', '0.15.4', f'origin cdn {reads}'),
        ('empty-license', 'amd64', '0.15.4', f'origin cdn {reads}'),
        ('binary-write-failure', 'amd64', '0.15.4', f'origin cdn {reads} install:railpack'),
        ('notice-write-failure', 'amd64', '0.15.4', f'origin cdn {reads} {writes}'),
    ]
    diagnostics = {
        'missing-license': 'Railpack: cannot read LICENSE member',
        'empty-license': 'Railpack: empty LICENSE member',
        'binary-write-failure': 'Railpack: cannot install railpack',
        'notice-write-failure': 'Railpack: cannot install Railpack copyright',
    }
    for scenario, arch, version, expected in cases:
        events, installed = root / 'events', root / 'installed'
        copyright_file = root / 'usr/share/doc/railpack/copyright'
        events.write_text('')
        installed.unlink(missing_ok=True)
        copyright_file.unlink(missing_ok=True)
        assets = normal.copy()
        if scenario in ('missing-license', 'empty-license'):
            assets[arch] = scenario + '.tgz'
        pins = iter(hashlib.sha256((root / assets[a]).read_bytes()).hexdigest()
                    for a in ('amd64', 'arm64'))
        candidate, n = re.subn(r'(?m)(?<=sha=)[a-f0-9]{64}', lambda _: next(pins), script)
        assert n == 2
        result = subprocess.run(['/bin/sh', '-s', '--', version], input=candidate,
            text=True, capture_output=True, env={**os.environ,
            'PATH': f'{bin_dir}:/usr/bin:/bin', 'ROOT': d, 'ARCH': arch,
            'SCENARIO': scenario, 'SUFFIX': 'arm64' if arch == 'arm64' else 'x86_64',
            'FIXTURE': assets.get(arch, 'unexpected-arch.tgz'),
            'REAL_TAR': real_tar, 'REAL_INSTALL': real_install})
        ok = scenario in ('ok', 'direct')
        assert (result.returncode == 0) == ok, (scenario, arch, result.stderr)
        assert events.read_text().split() == expected.split(), (scenario, events.read_text())
        if scenario in diagnostics:
            assert diagnostics[scenario] in result.stderr, (scenario, result.stderr)
        binary_written = ok or scenario == 'notice-write-failure'
        assert installed.exists() == binary_written, scenario
        assert copyright_file.exists() == ok, scenario
        if binary_written:
            assert installed.read_bytes() == arch.encode()
            assert stat.S_IMODE(installed.stat().st_mode) == 0o755
        if ok:
            assert copyright_file.read_bytes() == notices[arch]
            assert stat.S_IMODE(copyright_file.stat().st_mode) == 0o644
    print(f'{len(cases)} Railpack fixture cases passed')
PY
```

The prior binary-only source is expected to be red: the first successful amd64 case would record `origin cdn tar:railpack install:railpack`, not `origin cdn tar:railpack tar:LICENSE install:railpack install:copyright`, and would have no notice file. From the revised candidate, check mutations independently (one change at a time): move checksum verification after extraction (bad hash must not reach tar); tolerate missing `LICENSE` or remove its nonempty check (the matching-digest cases require their distinct errors and no install); install the binary before notice staging/checks (the exact event order must fail); alter notice bytes or its destination/mode (success cases must fail); or suppress either install failure (the corresponding write-failure case must fail). These are expected results, not completed test runs. The coordinator runs the exact offline fixture and arranges independent review before implementation resumes.

The fixture does not emulate GitHub’s real HTTP response, Dockerfile ARG propagation, root ownership, or the runtime PATH. In authorized disposable validation, verify native architecture, actual build-arg propagation, stage tooling, and both installed file paths, modes, and ownership on both lanes. Compare the installed notice byte-for-byte with the corresponding archive `LICENSE` and verify exact image notices and any dependency license/notice requirements before release. Review release-asset reachability through the intended runner network; if runtime CLI smoke or build-plan equivalence testing is required, authorize it separately. No production validation, engine invocation, full image build, or local Railpack execution is part of this design task.

## Bounds and rollback

Three touch paths including this document: `docs/design/railpack-immutable-input.md`, `Dockerfile`, and `scripts/install-railpack.sh`. A committed fixture later could add `scripts/test-install-railpack.py` as a fourth path. Revert the replacement and remove the script to roll back (explicitly restoring the mutable installer risk); no schema, host bootstrap, app builder, ignore file, or workflow change. rclone, Nixpacks, other image/network inputs, downstream Railpack plans/frontends, and offline package solving remain out of scope. Runner egress/egress-policy approval and disposable native validation remain open; a live request or a successful hash check does not approve the full build network.
