#!/usr/bin/env python3
"""Offline behavioral tests for the checked-in Railpack installer."""
import hashlib
import json
import os
from pathlib import Path
import re
import shutil
import subprocess
import sys
import tempfile

ROOT = Path(sys.argv[1]).resolve() if len(sys.argv) == 2 else Path(__file__).resolve().parents[1]
DOCKERFILE = ROOT / "Dockerfile"
INSTALLER = ROOT / "scripts/install-railpack.sh"
REAL_PINS = {
    "amd64": "459d86f5a9d8698bee8c7be4f224a305f51158fe5f44eb528255dfd568e4eaf1",
    "arm64": "035856398a88894a7e57dbea44e8c88aacca33a86900d3b8c7750216b424806f",
}
ORIGIN = "https://github.com/railwayapp/railpack/releases/download/v0.15.4/railpack-v0.15.4-{}-unknown-linux-musl.tar.gz"
CDN = "https://release-assets.githubusercontent.com/object?signature=fixture"
CURL_PREFIX = ["-q", "--noproxy", "*", "--globoff", "--proto", "=https", "--fail", "--silent", "--show-error", "--connect-timeout", "15", "--max-time", "120", "--max-filesize", "16777216", "--output"]
NOTICE = b"Fixture Railpack MIT notice\nCopyright (c) 2024 Railway Corp\n"
BINARY = b"inert fixture bytes; never executed\n"


def require(ok, message):
    if not ok:
        raise AssertionError(message)


def check_static_contract():
    dockerfile = DOCKERFILE.read_text()
    expected = ('ARG RAILPACK_VERSION=0.15.4\n'
                'RUN --mount=type=bind,source=scripts/install-railpack.sh,target=/tmp/install-railpack.sh,readonly \\\n'
                '    /bin/sh /tmp/install-railpack.sh "$RAILPACK_VERSION"')
    require(expected in dockerfile,
            "Dockerfile must mount the checked-in installer read-only and pass exact default version")
    require("RUN curl -sSL https://railpack.com/install.sh | bash" not in dockerfile,
            "legacy curl-piped Railpack installer must be absent")
    require(INSTALLER.is_file(), "checked-in scripts/install-railpack.sh is missing")


# Check the target before launching a shell, subprocess-based tool, or fixture.
check_static_contract()
SOURCE = INSTALLER.read_text()
for architecture, pin in REAL_PINS.items():
    require(SOURCE.count("sha=" + pin) == 1,
            f"literal upstream {architecture} release digest missing or duplicated before substitution")


def run_checked(args):
    return subprocess.run(args, check=True, text=True, stdout=subprocess.PIPE,
                          stderr=subprocess.PIPE, timeout=6).stdout


def check_gnu_tools():
    require("GNU tar" in run_checked(["tar", "--version"]), "fixture requires real GNU tar")
    require("GNU coreutils" in run_checked(["sha256sum", "--version"]),
            "fixture requires real GNU coreutils sha256sum")


def create_archive(directory, name, binary=BINARY, notice=NOTICE):
    if name != "missing-binary":
        (directory / "railpack").write_bytes(b"" if name == "empty-binary" else binary)
    if name != "missing-license":
        (directory / "LICENSE").write_bytes(b"" if name == "empty-license" else notice)
    archive = directory / (name + ".tar.gz")
    members = [member for member in ("railpack", "LICENSE") if (directory / member).exists()]
    subprocess.run(["tar", "-czf", str(archive), "-C", str(directory), *members], check=True,
                   stdout=subprocess.PIPE, stderr=subprocess.PIPE, timeout=6)
    return archive


def response_pair(name):
    initial = {
        "origin-failure": "CURL-FAIL",
        "bad-host": "302 https://release-assets.githubusercontent.com.evil.invalid/object",
        "bad-scheme": "302 http://release-assets.githubusercontent.com/object",
        "bad-authority": "302 https://release-assets.githubusercontent.com@evil.invalid/object",
        "direct": "200 ",
    }.get(name, "302 " + CDN)
    final = "CURL-FAIL" if name == "cdn-failure" else (
        "302 https://release-assets.githubusercontent.com/another" if name == "extra-hop" else "200 ")
    return initial, final


def run_case(name, source=SOURCE, architecture="amd64", version="0.15.4", succeeds=False):
    with tempfile.TemporaryDirectory(prefix="railpack-fixture-") as tmp:
        root = Path(tmp)
        bin_dir = root / "bin"
        bin_dir.mkdir()
        payload_dir = root / "payload"
        payload_dir.mkdir()
        expected_archive = create_archive(payload_dir, name)
        served_archive = expected_archive
        if name == "bad-hash":
            altered = root / "altered"
            altered.mkdir()
            served_archive = create_archive(altered, "valid-altered-payload", binary=b"different inert bytes\n")
        digest = hashlib.sha256(expected_archive.read_bytes()).hexdigest()
        for literal_pin in REAL_PINS.values():
            source = source.replace(literal_pin, digest)
        script = root / "installer.sh"
        script.write_text(source)
        script.chmod(0o755)

        records = root / "records.jsonl"
        tar_records = root / "tar-records"
        sha_record = root / "sha-record"
        installed = root / "installed/railpack"
        notice = root / "usr/share/doc/railpack/copyright"
        initial, final = response_pair(name)
        (bin_dir / "dpkg").write_text('#!/bin/sh\nprintf \'%s\\n\' "$FIXTURE_ARCH"\n')
        (bin_dir / "dpkg").chmod(0o755)
        (bin_dir / "curl").write_text(r'''#!/usr/bin/env python3
import json, os, pathlib, sys
args = sys.argv[1:]
with open(os.environ["RECORDS"], "a") as f: f.write(json.dumps(["curl", args]) + "\n")
url = args[args.index("--url") + 1]
out = pathlib.Path(args[args.index("--output") + 1])
if url.startswith("https://github.com/railwayapp/railpack/releases/download/v0.15.4/"):
    key = "INITIAL"
elif url == os.environ["CDN"]:
    key = "FINAL"
else:
    key = "UNEXPECTED"
response = os.environ.get(key, "200 ")
if response == "CURL-FAIL": sys.exit(22)
payload = pathlib.Path(os.environ["SERVED_ARCHIVE"]).read_bytes()
out.write_bytes(payload)
print(response, end="")
''')
        (bin_dir / "curl").chmod(0o755)
        (bin_dir / "tar").write_text('''#!/bin/sh
set -eu
printf '%s|%s\\n' "$2" "$5" >> "$TAR_RECORDS"
exec "$REAL_TAR" "$@"
''')
        (bin_dir / "tar").chmod(0o755)
        (bin_dir / "sha256sum").write_text('''#!/bin/sh
set -eu
line=$(cat)
printf '%s\\n' "$line" > "$SHA_RECORD"
printf '%s\\n' "$line" | exec "$REAL_SHA" "$@"
''')
        (bin_dir / "sha256sum").chmod(0o755)
        (bin_dir / "install").write_text(r'''#!/usr/bin/env python3
import json, os, pathlib, shutil, sys
args = sys.argv[1:]
with open(os.environ["RECORDS"], "a") as f: f.write(json.dumps(["install", args]) + "\n")
scenario = os.environ["SCENARIO"]
if len(args) == 5 and args[:3] == ["-m", "0755", "--"] and args[4] == "/usr/local/bin/railpack":
    if scenario == "binary-write-failure": sys.exit(73)
    source, target = pathlib.Path(args[3]), pathlib.Path(os.environ["INSTALLED"])
    target.parent.mkdir(parents=True, exist_ok=True); shutil.copyfile(source, target); target.chmod(0o755); sys.exit(0)
if len(args) == 6 and args[:4] == ["-D", "-m", "0644", "--"] and args[5] == "/usr/share/doc/railpack/copyright":
    if scenario == "notice-write-failure": sys.exit(73)
    source, target = pathlib.Path(args[4]), pathlib.Path(os.environ["NOTICE_PATH"])
    target.parent.mkdir(parents=True, exist_ok=True); shutil.copyfile(source, target); target.chmod(0o644); sys.exit(0)
sys.exit(98)
''')
        (bin_dir / "install").chmod(0o755)

        env = os.environ.copy()
        env.update({"PATH": str(bin_dir) + os.pathsep + os.environ["PATH"],
                    "RECORDS": str(records), "TAR_RECORDS": str(tar_records),
                    "SHA_RECORD": str(sha_record), "REAL_TAR": shutil.which("tar"),
                    "REAL_SHA": shutil.which("sha256sum"), "SERVED_ARCHIVE": str(served_archive),
                    "FIXTURE_ARCH": architecture, "SCENARIO": name,
                    "INSTALLED": str(installed), "NOTICE_PATH": str(notice),
                    "CDN": CDN, "INITIAL": initial, "FINAL": final})
        result = subprocess.run(["/bin/sh", str(script), version], env=env, text=True,
                               stdout=subprocess.PIPE, stderr=subprocess.PIPE, timeout=8)
        rows = [json.loads(line) for line in records.read_text().splitlines()] if records.exists() else []
        curl_rows = [row[1] for row in rows if row[0] == "curl"]
        install_rows = [row[1] for row in rows if row[0] == "install"]
        tar_rows = tar_records.read_text().splitlines() if tar_records.exists() else []
        valid_arch = architecture in REAL_PINS
        has_network = version == "0.15.4" and valid_arch
        expected_urls = []
        if has_network:
            expected_urls.append(ORIGIN.format("arm64" if architecture == "arm64" else "x86_64"))
            if name not in ("origin-failure", "bad-host", "bad-scheme", "bad-authority", "direct"):
                expected_urls.append(CDN)
        expected_tar_members = {
            "ok": ["railpack", "LICENSE"], "direct": ["railpack", "LICENSE"],
            "missing-license": ["railpack", "LICENSE"], "empty-license": ["railpack", "LICENSE"],
            "binary-write-failure": ["railpack", "LICENSE"],
            "notice-write-failure": ["railpack", "LICENSE"], "missing-binary": ["railpack"],
            "empty-binary": ["railpack", "LICENSE"], "bad-hash": [],
        }.get(name, [])
        expected_installs = {
            "ok": 2, "direct": 2, "binary-write-failure": 1, "notice-write-failure": 2,
        }.get(name, 0)
        require((result.returncode == 0) == succeeds,
                f"{name}: exit {result.returncode}, expected success={succeeds}, stderr={result.stderr!r}")
        require(len(install_rows) == expected_installs,
                f"{name}: install calls {len(install_rows)} != {expected_installs}")
        require(len(curl_rows) == len(expected_urls),
                f"{name}: curl destinations {len(curl_rows)} != {len(expected_urls)}")
        for argv, url in zip(curl_rows, expected_urls):
            require(len(argv) == len(CURL_PREFIX) + 1 + 4 and argv[:len(CURL_PREFIX)] == CURL_PREFIX,
                    f"{name}: curl options differ: {argv!r}")
            output_path = argv[len(CURL_PREFIX)]
            require(argv[len(CURL_PREFIX) + 1:] == ["--write-out", "%{http_code} %{redirect_url}", "--url", url],
                    f"{name}: curl URL/write-out arguments differ: {argv!r}")
            require(re.fullmatch(r"/tmp/railpack\.[A-Za-z0-9]{8}/asset\.tar\.gz", output_path) is not None,
                    f"{name}: wrong fixed curl temp path: {output_path!r}")
        output_paths = {argv[len(CURL_PREFIX)] for argv in curl_rows}
        require(len(output_paths) <= 1, f"{name}: redirect request changed archive output path")
        require([row.split("|", 1)[1] for row in tar_rows] == expected_tar_members,
                f"{name}: tar members {tar_rows!r} != {expected_tar_members!r}")
        if tar_rows:
            require(all(row.split("|", 1)[0] in output_paths for row in tar_rows),
                    f"{name}: tar archive path differs from curl output: {tar_rows!r}")
        if has_network and name not in ("origin-failure", "bad-host", "bad-scheme", "bad-authority",
                                        "cdn-failure", "extra-hop"):
            expected_hashline = sha_record.read_text().strip() if sha_record.exists() else ""
            require(expected_hashline.endswith("  " + next(iter(output_paths))),
                    f"{name}: checksum input path differs from curl output: {expected_hashline!r}")
        if succeeds:
            require(installed.read_bytes() == BINARY and installed.stat().st_mode & 0o777 == 0o755,
                    f"{name}: installed binary content/mode mismatch")
            require(notice.read_bytes() == NOTICE and notice.stat().st_mode & 0o777 == 0o644,
                    f"{name}: installed notice content/mode mismatch")
        if name in ("missing-binary", "empty-binary"):
            require(not install_rows, f"{name}: install attempted without a usable binary")
        if name == "notice-write-failure":
            require(installed.exists() and not notice.exists(), "notice write failure did not preserve partial state evidence")
        return result


def mutant_must_fail(label, mutant, scenario, **kwargs):
    try:
        run_case(scenario, source=mutant, **kwargs)
    except AssertionError:
        print(f"mutant killed: {label}")
        return
    raise AssertionError(f"mutant survived: {label}")


def main():
    check_gnu_tools()
    cases = [
        ("ok", "amd64", "0.15.4", True),
        ("ok", "arm64", "0.15.4", True),
        ("direct", "amd64", "0.15.4", True),
        ("bad-version", "amd64", "latest", False),
        ("empty-version", "amd64", "", False),
        ("bad-arch", "i386", "0.15.4", False),
        ("origin-failure", "amd64", "0.15.4", False),
        ("bad-host", "amd64", "0.15.4", False),
        ("bad-scheme", "amd64", "0.15.4", False),
        ("bad-authority", "amd64", "0.15.4", False),
        ("cdn-failure", "amd64", "0.15.4", False),
        ("extra-hop", "amd64", "0.15.4", False),
        ("bad-hash", "arm64", "0.15.4", False),
        ("missing-license", "amd64", "0.15.4", False),
        ("empty-license", "amd64", "0.15.4", False),
        ("binary-write-failure", "amd64", "0.15.4", False),
        ("notice-write-failure", "amd64", "0.15.4", False),
        ("missing-binary", "amd64", "0.15.4", False),
        ("empty-binary", "amd64", "0.15.4", False),
    ]
    for scenario, arch, version, success in cases:
        run_case(scenario, architecture=arch, version=version, succeeds=success)

    checksum = '''printf '%s  %s\\n' "$sha" "$archive" | sha256sum --check --strict --status \\
    || die 'archive checksum mismatch' '''.rstrip()
    require(checksum in SOURCE, "checksum mutation anchor absent")
    mutant_must_fail("checksum bypass", SOURCE.replace(checksum, ":"), "bad-hash")
    authority = "https://release-assets.githubusercontent.com/?*"
    require(authority in SOURCE, "redirect authority mutation anchor absent")
    mutant_must_fail("weakened redirect authority", SOURCE.replace(authority, "https://*"), "bad-host")
    proxy = "--noproxy '*' "
    require(proxy in SOURCE, "curl proxy mutation anchor absent")
    mutant_must_fail("deleted --noproxy", SOURCE.replace(proxy, ""), "direct", succeeds=True)
    mutant_must_fail("automatic redirect", SOURCE.replace(proxy, "--location --noproxy '*' "), "direct", succeeds=True)
    notice_extract = 'tar -xOzf "$archive" --no-wildcards -- LICENSE > "$scratch/LICENSE"'
    require(notice_extract in SOURCE, "notice extraction mutation anchor absent")
    mutant_must_fail("corrupted notice", SOURCE.replace(notice_extract,
                     "printf 'altered notice\\n' > \"$scratch/LICENSE\""), "ok", succeeds=True)
    ignored_install = SOURCE.replace("|| die 'cannot install railpack'", "|| :")
    require(ignored_install != SOURCE, "install failure mutation anchor absent")
    mutant_must_fail("ignored install failure", ignored_install, "binary-write-failure")
    print(f"{len(cases)} checked-in Railpack cases passed; 6 named mutants killed")


if __name__ == "__main__":
    main()
