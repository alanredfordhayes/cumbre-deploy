#!/usr/bin/env python3
"""Check release-index producer identity and immutable source composition.

Use --workflow PATH --mode shell for workflow-shell checks, or
--workflow PATH --mode buildx-dry-run --expected-buildx VERSION
--buildx-binary PATH for the local-only registry composition probe.
"""
from __future__ import annotations

import argparse
import hashlib
import json
import os
from pathlib import Path
import re
import shutil
import subprocess
import tempfile
import threading
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from urllib.parse import urlsplit
from typing import Any

BUILD_ACTION = "docker/build-push-action@v7"
BUILDX_SHA256 = "48567264b45ee810e26fc805e5628a98ba27ddaf44506ea3c266544f68a30b2b"
AMD_SHA = "a" * 40
ARM_SHA = "a" * 40
DIGEST_AMD = "sha256:" + "1" * 64
DIGEST_ARM = "sha256:" + "2" * 64
RETAG_AMD = "sha256:" + "3" * 64
RETAG_ARM = "sha256:" + "4" * 64
RUN_ID = "18432"


def require(condition: bool, message: str) -> None:
    if not condition:
        raise AssertionError(message)


def block(text: str, start: str, end: str) -> str:
    match = re.search(rf"(?ms)^{re.escape(start)}\n(?P<body>.*?)(?=^{end}|\Z)", text)
    require(match is not None, f"workflow block not found: {start}")
    return match.group("body")


def step(job: str, name: str, text: str) -> tuple[str, str]:
    jobs = block(text, f"  {job}:", "  [a-zA-Z0-9_-]+:")
    matches = list(re.finditer(r"(?m)^      - name: (.+)$", jobs))
    selected = next((i for i, m in enumerate(matches) if m.group(1) == name), None)
    require(selected is not None, f"workflow step not found: {job}/{name}")
    start = matches[selected].start()
    end = matches[selected + 1].start() if selected + 1 < len(matches) else len(jobs)
    content = jobs[start:end]
    shell_match = re.search(r"(?m)^        shell: ([^\n]+)$", content)
    run_match = re.search(r"(?m)^        run: \|\n((?:^          .*\n|^\s*\n)+)", content)
    require(shell_match is not None and shell_match.group(1) == "bash", f"{job}/{name} must declare shell: bash")
    require(run_match is not None, f"{job}/{name} must have a literal run block")
    shell = "\n".join(line[10:] if line.startswith("          ") else "" for line in run_match.group(1).splitlines())
    return content, shell


def producer_shells(text: str) -> dict[str, str]:
    shells: dict[str, str] = {}
    for job in ("docker-amd", "docker-arm"):
        job_text = block(text, f"  {job}:", "  [a-zA-Z0-9_-]+:")
        build = re.search(rf"(?ms)^      - name: Build and push\n(?P<body>.*?uses: {re.escape(BUILD_ACTION)}.*?)(?=^      - name:|\Z)", job_text)
        identity = re.search(r"(?ms)^      - name: Record build source identity\n(?P<body>.*?)(?=^      - name:|\Z)", job_text)
        require(build is not None and identity is not None, f"{job} must contain build and identity steps")
        require(build.start() < identity.start(), f"{job} must record identity only after successful build/push")
        require(re.search(r"(?m)^        id: build$", build.group("body")) is not None
                and "push: true" in build.group("body"),
                f"{job} build action must expose its digest after a push")
        platform = "linux/amd64" if job == "docker-amd" else "linux/arm64"
        require(re.search(rf"(?m)^          platforms: {re.escape(platform)}$", build.group("body")) is not None,
                f"{job} build target must remain {platform}")
        require(re.search(r"(?m)^        if:", identity.group("body")) is None
                and re.search(r"(?m)^        continue-on-error:\s*true$", identity.group("body")) is None,
                f"{job} identity must run only on the normal successful path")
        require(re.search(r"(?m)^        continue-on-error:\s*true$", build.group("body")) is None
                and re.search(r"(?m)^    if:.*always\(", job_text) is None,
                f"{job} must not continue after a failed build or force producer steps")
        require(re.search(r"(?m)^        id: identity$", identity.group("body")) is not None,
                f"{job} identity step must have an output ID")
        _, shells[job] = step(job, "Record build source identity", text)
        outputs = re.search(r"(?ms)^    outputs:\n(?P<body>.*?)(?=^    runs-on:)", job_text)
        require(outputs is not None, f"{job} job outputs missing")
        for key, expression in (("digest", "steps.build.outputs.digest"),
                                ("source_sha", "steps.identity.outputs.source_sha"),
                                ("source_run_id", "steps.identity.outputs.source_run_id"),
                                ("source_run_attempt", "steps.identity.outputs.source_run_attempt")):
            require(re.search(rf"(?m)^      {key}:\s*\$\{{\{{\s*{re.escape(expression)}\s*\}}\}}", outputs.group("body")) is not None,
                    f"{job} must expose {key} from {expression}")
    return shells


def combiner_shell(text: str) -> str:
    _, shell = step("combine-manifests", "Validate source identities and create release index", text)
    env = block(step("combine-manifests", "Validate source identities and create release index", text)[0],
                "        env:", "        run:")
    mappings = {
        "DIGEST_AMD": ("docker-amd", "digest"), "DIGEST_ARM": ("docker-arm", "digest"),
        "SOURCE_SHA_AMD": ("docker-amd", "source_sha"), "SOURCE_SHA_ARM": ("docker-arm", "source_sha"),
        "SOURCE_RUN_ID_AMD": ("docker-amd", "source_run_id"), "SOURCE_RUN_ID_ARM": ("docker-arm", "source_run_id"),
        "SOURCE_RUN_ATTEMPT_AMD": ("docker-amd", "source_run_attempt"),
        "SOURCE_RUN_ATTEMPT_ARM": ("docker-arm", "source_run_attempt"),
    }
    for variable, (job, output) in mappings.items():
        require(re.search(rf"(?m)^          {variable}:\s*\$\{{\{{\s*needs\.{job}\.outputs\.{output}\s*\}}\}}", env) is not None,
                f"combiner must map {variable} from needs.{job}.outputs.{output}")
    require("Re-run all jobs" in shell, "stale producer attempt error must instruct Re-run all jobs")
    require("SOURCE_AMD=\"${IMAGE_NAME}@${DIGEST_AMD}\"" in shell and "SOURCE_ARM=\"${IMAGE_NAME}@${DIGEST_ARM}\"" in shell,
            "combiner must assemble each quoted digest ref exactly once")
    return shell


def clean_workspace() -> Path:
    return Path(tempfile.mkdtemp(prefix="release-index-source-identity-"))


def fake_tools(root: Path) -> Path:
    bindir = root / "bin"
    bindir.mkdir()
    py = shutil.which("python3") or "/usr/bin/python3"
    git_code = f'''#!{py}
import os,sys
if sys.argv[1:] == ['rev-parse','HEAD']:
 print(os.environ['FAKE_CHECKOUT_SHA'])
else:
 raise SystemExit(91)
'''
    docker_code = f'''#!{py}
import json,os,sys
args=sys.argv[1:]
print(json.dumps(args))
with open(os.environ['FAKE_DOCKER_LOG'],'a') as f: f.write(json.dumps(args)+'\\n')
if args[:3] == ['buildx','imagetools','create']:
 marker=os.environ['FAKE_CREATE_MARKER']
 n=len(open(marker).read().splitlines())+1 if os.path.exists(marker) else 1
 with open(marker,'a') as f: f.write(str(n)+'\\n')
 aliases=json.load(open(os.environ['FAKE_ALIAS_STATE']))
 sources=args[args.index('--tag')+2:]
 resolved=[]
 for source in sources:
  if '@' in source:
   resolved.append(source.rsplit('@',1)[1])
  elif source.endswith(':latest-amd64'):
   resolved.append(aliases['amd64'])
  elif source.endswith(':latest-arm64'):
   resolved.append(aliases['arm64'])
  else:
   raise SystemExit(92)
 with open(os.environ['FAKE_RESOLUTION_LOG'],'a') as f:
  f.write(json.dumps({{'argv':args,'resolved_sources':resolved}})+'\\n')
 if n == 1 and os.environ.get('FAKE_RETAG_BETWEEN_CREATES') == '1':
  aliases={{'amd64':os.environ['FAKE_RETAG_AMD'],'arm64':os.environ['FAKE_RETAG_ARM']}}
  json.dump(aliases,open(os.environ['FAKE_ALIAS_STATE'],'w'))
  open(os.path.join(os.path.dirname(marker),'retag.marker'),'w').write(json.dumps(aliases)+'\\n')
 if n == int(os.environ.get('FAKE_FAIL_CALL','0')): raise SystemExit(73)
'''
    node_code = f'''#!{py}
print('v4.8.0')
'''
    for name, content in (("git", git_code), ("docker", docker_code), ("node", node_code)):
        target = bindir / name
        target.write_text(content)
        target.chmod(0o755)
    return bindir


def env_for(root: Path, bindir: Path, *, checkout: str = AMD_SHA, ref: str = "refs/heads/main",
            run_id: str = RUN_ID, attempt: str = "1", fail_call: str = "0") -> dict[str, str]:
    home = root / "home"; home.mkdir(exist_ok=True)
    docker_config = root / "docker-config"; docker_config.mkdir(exist_ok=True)
    xdg = root / "xdg"; xdg.mkdir(exist_ok=True)
    temp = root / "tmp"; temp.mkdir(exist_ok=True)
    alias_state = root / "aliases.json"
    alias_state.write_text(json.dumps({"amd64": DIGEST_AMD, "arm64": DIGEST_ARM}))
    return {
        "PATH": str(bindir), "HOME": str(home), "TMPDIR": str(temp), "XDG_CONFIG_HOME": str(xdg), "DOCKER_CONFIG": str(docker_config),
        "FAKE_DOCKER_LOG": str(root / "docker.jsonl"), "FAKE_CREATE_MARKER": str(root / "creates.log"),
        "FAKE_RESOLUTION_LOG": str(root / "resolutions.jsonl"), "FAKE_ALIAS_STATE": str(alias_state),
        "FAKE_RETAG_AMD": RETAG_AMD, "FAKE_RETAG_ARM": RETAG_ARM,
        "FAKE_CHECKOUT_SHA": checkout, "FAKE_FAIL_CALL": fail_call,
        "GITHUB_REF": ref, "GITHUB_SHA": AMD_SHA, "GITHUB_RUN_ID": run_id, "GITHUB_RUN_ATTEMPT": attempt,
        "IMAGE_NAME": "example.invalid/acme/dokploy", "VERSION": "v4.8.0",
        "DIGEST_AMD": DIGEST_AMD, "DIGEST_ARM": DIGEST_ARM,
        "SOURCE_SHA_AMD": AMD_SHA, "SOURCE_SHA_ARM": AMD_SHA,
        "SOURCE_RUN_ID_AMD": run_id, "SOURCE_RUN_ID_ARM": run_id,
        "SOURCE_RUN_ATTEMPT_AMD": attempt, "SOURCE_RUN_ATTEMPT_ARM": attempt,
    }


def exec_shell(shell: str, env: dict[str, str], root: Path) -> subprocess.CompletedProcess[str]:
    return subprocess.run(["/bin/bash", "--noprofile", "--norc", "-euo", "pipefail", "-c", shell],
                          cwd=root, env=env, text=True, capture_output=True, timeout=10)


def read_jsonl(path: Path) -> list[Any]:
    return [json.loads(line) for line in path.read_text().splitlines()] if path.exists() else []


def shell_mode(workflow: Path) -> None:
    text = workflow.read_text()
    producers = producer_shells(text)
    shell = combiner_shell(text)
    release_job = block(text, "  generate-release:", "  [a-zA-Z0-9_-]+:")
    require(re.search(r"(?m)^    if: github\.ref == 'refs/heads/main'$", release_job) is not None,
            "generate-release must remain gated to main")
    for suffix in ("amd64", "arm64"):
        require(f"echo \"tags=${{IMAGE_NAME}}:${{TAG}}-{suffix}\" >> \"$GITHUB_OUTPUT\"" in text,
                f"{suffix} architecture build tag changed")
    root = clean_workspace()
    try:
        bindir = fake_tools(root)
        for job, script in producers.items():
            env = env_for(root, bindir)
            env["GITHUB_OUTPUT"] = str(root / f"{job}.outputs")
            result = exec_shell(script, env, root)
            require(result.returncode == 0, f"{job} identity producer failed: {result.stderr}")
            output = (root / f"{job}.outputs").read_text()
            require(output == f"source_sha={AMD_SHA}\nsource_run_id={RUN_ID}\nsource_run_attempt=1\n",
                    f"{job} emitted an incorrect or ungrouped identity tuple: {output!r}")
            env = env_for(root, bindir, checkout="b" * 40)
            env["GITHUB_OUTPUT"] = str(root / f"{job}.mismatch.outputs")
            result = exec_shell(script, env, root)
            require(result.returncode != 0 and not (root / f"{job}.mismatch.outputs").exists(),
                    f"{job} must reject a checkout SHA mismatch before emitting outputs")

        positives = [
            ("refs/heads/main", "1", ["example.invalid/acme/dokploy:latest", "example.invalid/acme/dokploy:v4.8.0"]),
            ("refs/heads/canary", "1", ["example.invalid/acme/dokploy:canary"]),
            ("refs/heads/feature/fixture", "1", ["example.invalid/acme/dokploy:feature"]),
            ("refs/heads/fix/re-apply-database-migration-fix", "1", ["example.invalid/acme/dokploy:feature"]),
            ("refs/heads/main", "1", ["example.invalid/acme/dokploy:latest", "example.invalid/acme/dokploy:v4.8.0"]),
            ("refs/heads/main", "2", ["example.invalid/acme/dokploy:latest", "example.invalid/acme/dokploy:v4.8.0"]),
        ]
        retagged = False
        for index, (ref, attempt, expected_destinations) in enumerate(positives):
            env = env_for(root, bindir, ref=ref, attempt=attempt)
            env["FAKE_RETAG_BETWEEN_CREATES"] = "1" if index == 0 else "0"
            for name in ("docker.jsonl", "resolutions.jsonl", "creates.log"):
                (root / name).write_text("")
            (root / "retag.marker").unlink(missing_ok=True)
            result = exec_shell(shell, env, root)
            require(result.returncode == 0, f"valid branch/run attempt rejected ({ref}, attempt {attempt}): {result.stderr}")
            calls = read_jsonl(root / "docker.jsonl")
            records = read_jsonl(root / "resolutions.jsonl")
            stdout_calls = [json.loads(line) for line in result.stdout.splitlines() if line.startswith('["buildx"')]
            require(stdout_calls == calls, f"fake Docker stdout argv JSON differs from recorded calls: {stdout_calls}")
            sources = [f"{env['IMAGE_NAME']}@{DIGEST_AMD}", f"{env['IMAGE_NAME']}@{DIGEST_ARM}"]
            expected_calls = [["buildx", "imagetools", "create", "--tag", destination, *sources]
                              for destination in expected_destinations]
            require(calls == expected_calls, f"complete create argv differs (including extra options): {calls}")
            require(records == [{"argv": call, "resolved_sources": [DIGEST_AMD, DIGEST_ARM]} for call in expected_calls],
                    f"digest refs did not remain immutable across alias retagging: {records}")
            if index == 0:
                require((root / "creates.log").read_text().splitlines() == ["1", "2"], "both main index creates were not observed")
                require((root / "retag.marker").is_file(), "fake shared aliases did not change between main creates")
                require(json.loads((root / "aliases.json").read_text()) == {"amd64": RETAG_AMD, "arm64": RETAG_ARM},
                        "fake registry did not retag both shared aliases")
                retagged = True
        require(retagged, "retag-between-creates case did not run")

        mutable_shell = shell
        mutable_sources = [
            ('SOURCE_AMD="${IMAGE_NAME}@${DIGEST_AMD}"', 'SOURCE_AMD="${IMAGE_NAME}:latest-amd64"'),
            ('SOURCE_ARM="${IMAGE_NAME}@${DIGEST_ARM}"', 'SOURCE_ARM="${IMAGE_NAME}:latest-arm64"'),
        ]
        for immutable, mutable in mutable_sources:
            require(mutable_shell.count(immutable) == 1, f"cannot create mutable-source downgrade for {immutable}")
            mutable_shell = mutable_shell.replace(immutable, mutable)
        env = env_for(root, bindir)
        env["FAKE_RETAG_BETWEEN_CREATES"] = "1"
        for name in ("docker.jsonl", "resolutions.jsonl", "creates.log"):
            (root / name).write_text("")
        (root / "retag.marker").unlink(missing_ok=True)
        result = exec_shell(mutable_shell, env, root)
        require(result.returncode == 0, f"downgraded mutable-source control did not execute: {result.stderr}")
        records = read_jsonl(root / "resolutions.jsonl")
        require(len(records) == 2
                and records[0]["resolved_sources"] == [DIGEST_AMD, DIGEST_ARM]
                and records[1]["resolved_sources"] == [RETAG_AMD, RETAG_ARM]
                and records[0]["resolved_sources"] != records[1]["resolved_sources"],
                f"fake registry failed to expose mixed mutable-source inputs: {records}")
        require((root / "retag.marker").is_file(), "downgraded mutable-source case did not retag between creates")

        negatives = [
            ("missing amd digest", {"DIGEST_AMD": ""}), ("missing arm digest", {"DIGEST_ARM": ""}),
            ("malformed amd digest", {"DIGEST_AMD": "sha256:abc"}), ("malformed arm digest", {"DIGEST_ARM": "sha256:ABC"}),
            ("duplicate digest", {"DIGEST_ARM": DIGEST_AMD}),
            ("missing amd SHA", {"SOURCE_SHA_AMD": ""}), ("missing arm SHA", {"SOURCE_SHA_ARM": ""}),
            ("malformed amd SHA", {"SOURCE_SHA_AMD": "not-a-sha"}), ("malformed arm SHA", {"SOURCE_SHA_ARM": "not-a-sha"}),
            ("missing amd run", {"SOURCE_RUN_ID_AMD": ""}), ("missing arm run", {"SOURCE_RUN_ID_ARM": ""}),
            ("malformed amd run", {"SOURCE_RUN_ID_AMD": "0"}), ("malformed arm run", {"SOURCE_RUN_ID_ARM": "0"}),
            ("missing amd attempt", {"SOURCE_RUN_ATTEMPT_AMD": ""}), ("missing arm attempt", {"SOURCE_RUN_ATTEMPT_ARM": ""}),
            ("malformed amd attempt", {"SOURCE_RUN_ATTEMPT_AMD": "01"}), ("malformed arm attempt", {"SOURCE_RUN_ATTEMPT_ARM": "0"}),
            ("interleaved run", {"SOURCE_RUN_ID_ARM": "18433"}),
            ("both producer run IDs stale", {"SOURCE_RUN_ID_AMD": "18431", "SOURCE_RUN_ID_ARM": "18431"}),
            ("stale AMD attempt", {"SOURCE_RUN_ATTEMPT_AMD": "1"}),
            ("stale ARM attempt", {"SOURCE_RUN_ATTEMPT_ARM": "1"}),
            ("both producer attempts stale", {"SOURCE_RUN_ATTEMPT_AMD": "1", "SOURCE_RUN_ATTEMPT_ARM": "1"}),
            ("stale event SHA", {"GITHUB_SHA": "b" * 40}),
            ("stale event run ID", {"GITHUB_RUN_ID": "18433"}),
            ("stale SHA", {"SOURCE_SHA_ARM": "b" * 40}),
            ("combiner checkout mismatch", {"FAKE_CHECKOUT_SHA": "b" * 40}),
        ]
        before = len(read_jsonl(root / "docker.jsonl"))
        stale_guidance = False
        for label, changes in negatives:
            env = env_for(root, bindir, attempt="2")
            env.update(changes)
            result = exec_shell(shell, env, root)
            require(result.returncode != 0, f"invalid producer identity accepted: {label}")
            require(len(read_jsonl(root / "docker.jsonl")) == before, f"{label}: docker create occurred before validation")
            if label == "stale AMD attempt":
                stale_guidance = "Re-run all jobs" in result.stderr
        require(stale_guidance, "stale attempt error must say Re-run all jobs")

        (root / "creates.log").write_text("")
        env = env_for(root, bindir, fail_call="1")
        before = len(read_jsonl(root / "docker.jsonl"))
        result = exec_shell(shell, env, root)
        calls = read_jsonl(root / "docker.jsonl")[before:]
        require(result.returncode != 0 and len(calls) == 1, "first create failure must prevent the second create")
        print(f"shell mode PASS: producers, branch tags/order, both attempts, retag, {len(negatives)} identity negatives, create failure")
    finally:
        shutil.rmtree(root)


INDEX = "application/vnd.oci.image.index.v1+json"
MANIFEST = "application/vnd.oci.image.manifest.v1+json"
CONFIG = "application/vnd.oci.image.config.v1+json"
IN_TOTO = "application/vnd.in-toto+json"
REF_TYPE = "vnd.docker.reference.type"
REF_DIGEST = "vnd.docker.reference.digest"


def buildx_mode(workflow: Path, expected_version: str, binary: Path) -> None:
    require(binary.is_file(), f"Buildx binary unavailable: {binary}")
    require(hashlib.sha256(binary.read_bytes()).hexdigest() == BUILDX_SHA256, "Buildx plugin SHA-256 differs from approved v0.30.1 artifact")
    workflow_text = workflow.read_text()
    producer_shells(workflow_text)
    combiner_shell(workflow_text)
    evidence = Path(os.environ.get("RELEASE_INDEX_EVIDENCE_DIR", "/tmp/release-index-source-identity-results"))
    evidence.mkdir(parents=True, exist_ok=True)
    docker = shutil.which("docker")
    require(docker is not None, "Docker CLI required to invoke the Buildx plugin")
    root = clean_workspace()
    objects: dict[str, tuple[str, bytes]] = {}
    requests: list[tuple[str, str]] = []

    def store(media_type: str, value: dict[str, Any]) -> dict[str, Any]:
        content = json.dumps(value, separators=(",", ":")).encode()
        digest = "sha256:" + hashlib.sha256(content).hexdigest()
        objects[digest] = (media_type, content)
        return {"mediaType": media_type, "digest": digest, "size": len(content)}

    def executable(arch: str) -> dict[str, Any]:
        config = store(CONFIG, {"architecture": arch, "os": "linux", "rootfs": {"type": "layers", "diff_ids": []}})
        return {**store(MANIFEST, {"schemaVersion": 2, "mediaType": MANIFEST, "config": config, "layers": []}),
                "platform": {"os": "linux", "architecture": arch}}

    children: list[dict[str, Any]] = []
    attestations: list[dict[str, Any]] = []
    roots: list[dict[str, Any]] = []
    for arch in ("amd64", "arm64"):
        child = executable(arch)
        statement = store(IN_TOTO, {"_type": "https://in-toto.io/Statement/v0.1", "subject": [{"digest": {"sha256": child["digest"][7:]}}]})
        att_manifest = {**store(MANIFEST, {"schemaVersion": 2, "mediaType": MANIFEST,
                                           "config": store(CONFIG, {"architecture": "unknown", "os": "unknown", "rootfs": {"type": "layers", "diff_ids": []}}),
                                           "layers": [statement]}),
                        "platform": {"os": "unknown", "architecture": "unknown"},
                        "annotations": {REF_TYPE: "attestation-manifest", REF_DIGEST: child["digest"]}}
        root_index = store(INDEX, {"schemaVersion": 2, "mediaType": INDEX, "manifests": [child, att_manifest]})
        children.append(child); attestations.append(att_manifest); roots.append(root_index)
    subjects = {item["digest"] for item in children + attestations + roots}
    (evidence / "buildx-fixture-digests.json").write_text(json.dumps({"children": children, "attestations": attestations, "roots": roots}, indent=2))

    class Handler(BaseHTTPRequestHandler):
        def log_message(self, *_: Any) -> None:
            pass

        def do_GET(self) -> None:
            self.serve(False)

        def do_HEAD(self) -> None:
            self.serve(True)

        def do_POST(self) -> None:
            self.reject()

        def do_PUT(self) -> None:
            self.reject()

        def do_PATCH(self) -> None:
            self.reject()

        def do_DELETE(self) -> None:
            self.reject()

        def reject(self) -> None:
            requests.append((self.command, self.path))
            self.send_response(405, "mutating methods disabled")
            self.send_header("Allow", "GET, HEAD")
            self.end_headers()

        def serve(self, head: bool) -> None:
            requests.append((self.command, self.path))
            if self.path == "/v2/":
                self.send_response(200); self.end_headers(); return
            match = re.fullmatch(r"/v2/fixture/proof/(?:manifests|blobs)/(sha256:[0-9a-f]{64})", self.path)
            if match:
                record = objects.get(match.group(1))
                if record:
                    media_type, content = record
                    self.send_response(200); self.send_header("Content-Type", media_type)
                    self.send_header("Content-Length", str(len(content))); self.send_header("Docker-Content-Digest", match.group(1)); self.end_headers()
                    if not head: self.wfile.write(content)
                    return
            parsed = urlsplit(self.path)
            referrer = re.fullmatch(r"/v2/fixture/proof/referrers/(sha256:[0-9a-f]{64})", parsed.path)
            if referrer and referrer.group(1) in subjects:
                self.send_response(404); self.end_headers(); return
            alias = re.fullmatch(r"/v2/fixture/proof/manifests/sha256-([0-9a-f]{64})", parsed.path)
            if alias and "sha256:" + alias.group(1) in subjects:
                self.send_response(404); self.end_headers(); return
            self.send_error(404)

    try:
        plugin_dir = root / "docker-config" / "cli-plugins"; plugin_dir.mkdir(parents=True)
        (plugin_dir / "docker-buildx").symlink_to(binary.resolve())
        (root / "buildx-config").mkdir()
        env = {
            "PATH": os.pathsep.join((str(Path(docker).parent), "/usr/bin", "/bin")),
            "HOME": str(root / "home"), "XDG_CONFIG_HOME": str(root / "xdg"),
            "DOCKER_CONFIG": str(root / "docker-config"), "BUILDX_CONFIG": str(root / "buildx-config"),
            "DOCKER_HOST": "unix:///nonexistent-docker-daemon", "NO_PROXY": "127.0.0.1,localhost",
            "no_proxy": "127.0.0.1,localhost", "LC_ALL": "C",
        }
        (root / "home").mkdir(); (root / "xdg").mkdir()
        with ThreadingHTTPServer(("127.0.0.1", 0), Handler) as server:
            threading.Thread(target=server.serve_forever, daemon=True).start()
            base = f"127.0.0.1:{server.server_port}/fixture/proof"
            cases = [
                ("flat", children, children),
                ("two-single-platform-index-roots", roots, [children[0], attestations[0], children[1], attestations[1]]),
            ]
            stale_att = dict(attestations[1])
            stale_att["annotations"] = {**stale_att["annotations"], REF_DIGEST: children[0]["digest"]}
            stale_root = store(INDEX, {"schemaVersion": 2, "mediaType": INDEX, "manifests": [children[1], stale_att]})
            cases.append(("altered-attestation", [roots[0], stale_root],
                          [children[0], attestations[0], children[1], stale_att]))
            for name, inputs, expected_descriptors in cases:
                source_refs = [base + "@" + item["digest"] for item in inputs]
                command = [docker, "buildx", "imagetools", "create", "--dry-run", *source_refs]
                require("-t" not in command and "--tag" not in command, f"{name}: dry-run must not mutate tags")
                require(command[-len(source_refs):] == source_refs, f"{name}: source argv order changed")
                process = subprocess.run(command, env=env, text=True, capture_output=True, timeout=60)
                result = {"argv": command, "exit": process.returncode, "stdout": process.stdout, "stderr": process.stderr}
                (root / f"{name}.json").write_text(json.dumps(result, indent=2))
                (evidence / f"buildx-{name}.json").write_text(json.dumps(result, indent=2))
                if name == "altered-attestation":
                    require(process.returncode == 0, f"altered attestation dry-run unexpectedly failed: {process.stderr}")
                    actual = json.loads(process.stdout).get("manifests")
                    valid_descriptors = [children[0], attestations[0], children[1], attestations[1]]
                    require(actual == expected_descriptors, "Buildx output did not preserve the altered attestation identity")
                    require(actual != valid_descriptors, "altered attestation passed the exact descriptor oracle")
                    continue
                require(process.returncode == 0, f"Buildx {name} failed: {process.stderr}")
                output = json.loads(process.stdout)
                require(output.get("mediaType") == INDEX, f"{name}: Buildx did not return an OCI index")
                require(output.get("manifests") == expected_descriptors,
                        f"{name}: exact descriptors/cardinality/order differ\nactual={output.get('manifests')}\nexpected={expected_descriptors}")
            server.shutdown()
            (evidence / "buildx-requests.json").write_text(json.dumps(requests, indent=2))
        require(all(method in ("GET", "HEAD") for method, _ in requests),
                f"registry mutation method observed: {[r for r in requests if r[0] not in ('GET','HEAD')]}")
        def expected_request(path: str) -> bool:
            path = urlsplit(path).path
            if path == "/v2/":
                return True
            content = re.fullmatch(r"/v2/fixture/proof/(?:manifests|blobs)/(sha256:[0-9a-f]{64})", path)
            referrer = re.fullmatch(r"/v2/fixture/proof/referrers/(sha256:[0-9a-f]{64})", path)
            alias = re.fullmatch(r"/v2/fixture/proof/manifests/sha256-([0-9a-f]{64})", path)
            return bool((content and content.group(1) in objects)
                        or (referrer and referrer.group(1) in subjects)
                        or (alias and "sha256:" + alias.group(1) in subjects))
        invalid_requests = [(method, path) for method, path in requests if not expected_request(path)]
        require(not invalid_requests, f"unexpected or non-digest-scoped registry request: {invalid_requests}")
        evidence = Path(os.environ.get("RELEASE_INDEX_EVIDENCE_DIR", "/tmp/release-index-source-identity-results"))
        evidence.mkdir(parents=True, exist_ok=True)
        (evidence / "buildx-requests.json").write_text(json.dumps(requests, indent=2))
        (evidence / "buildx-fixture-digests.json").write_text(json.dumps({"children": children, "attestations": attestations, "roots": roots}, indent=2))
        version = subprocess.run([docker, "buildx", "version"], env=env, text=True, capture_output=True, timeout=10)
        require(version.returncode == 0 and expected_version in version.stdout,
                f"expected Buildx {expected_version}, observed {version.stdout.strip()!r}")
        (evidence / "buildx-version.stdout").write_text(version.stdout)
        (evidence / "buildx-version.stderr").write_text(version.stderr)
        print(f"Buildx {expected_version} dry-run PASS: flat and two-root exact descriptors; altered-attestation oracle rejected; {len(requests)} GET/HEAD requests; no writes")
    finally:
        shutil.rmtree(root)


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--workflow", required=True, type=Path)
    parser.add_argument("--mode", required=True, choices=("shell", "buildx-dry-run"))
    parser.add_argument("--expected-buildx")
    parser.add_argument("--buildx-binary", type=Path)
    args = parser.parse_args()
    if args.mode == "shell":
        shell_mode(args.workflow)
    else:
        require(args.expected_buildx is not None, "--expected-buildx is required for buildx-dry-run")
        require(args.buildx_binary is not None, "--buildx-binary is required for buildx-dry-run")
        buildx_mode(args.workflow, args.expected_buildx, args.buildx_binary)


if __name__ == "__main__":
    main()
