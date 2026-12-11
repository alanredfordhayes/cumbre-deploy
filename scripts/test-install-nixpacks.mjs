import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { EventEmitter } from 'node:events';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import https from 'node:https';
import os from 'node:os';
import path from 'node:path';
import { Duplex } from 'node:stream';
import { deflateRawSync, inflateRawSync, crc32 } from 'node:zlib';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';

const SCRIPT_DIR = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(SCRIPT_DIR, '..');
const LICENSE_PATH = path.join(SCRIPT_DIR, 'nixpacks-v1.41.0.LICENSE');
const MANIFEST_PATH = path.join(SCRIPT_DIR, 'nixpacks-v1.41.0.manifest');
const EXPECTED = [
  {
    version: '1.41.0',
    platform: 'linux/amd64',
    assetId: '308363245',
    basename: 'nixpacks-v1.41.0-x86_64-unknown-linux-musl.tar.gz',
    size: 3_717_141,
    sha256: '0f55de7874507b9cf7502113120bd96f2ab6979f78d10eaf2eb2ade9207b3af6',
    cdnPath: '/github-production-release-asset/474540881/ca060ad0-7ddc-4dc5-9ace-ff18a749f965',
    machine: 62,
    nodeArch: 'x64',
  },
  {
    version: '1.41.0',
    platform: 'linux/arm64',
    assetId: '308363265',
    basename: 'nixpacks-v1.41.0-aarch64-unknown-linux-musl.tar.gz',
    size: 4_111_227,
    sha256: '912bd02dd2bb6f9c3a9ed965fe8a68b4aa318dc7a2546e2eca6f2806a894ba39',
    cdnPath: '/github-production-release-asset/474540881/cb9faa93-1dbb-43b5-95f1-38bd70ef7b84',
    machine: 183,
    nodeArch: 'arm64',
  },
];
const INSTALLER_URL = './install-nixpacks.mjs';
const CDN_HOST = 'release-assets.githubusercontent.com';
const QUERY = '?name=nixpacks%20offline&sig=opaque%2Ffixture';
const DEBUG_PROBE_TEST_NAME = 'packaged command suppresses HTTP query diagnostics';
const DEBUG_QUERY_MARKER = 'nixpacks-query-leak-6e9c4d51';
let installerPromise;

function loadInstaller() {
  installerPromise ??= import(INSTALLER_URL);
  return installerPromise;
}

function sha256(bytes) {
  return createHash('sha256').update(bytes).digest('hex');
}

function buildManifest(rows) {
  const lines = ['nixpacks-asset-manifest-v1'];
  for (const row of rows) {
    lines.push([
      row.version,
      row.platform,
      row.assetId,
      row.basename,
      String(row.size),
      row.sha256,
      row.cdnPath,
    ].join('|'));
  }
  return Buffer.from(`${lines.join('\n')}\n`, 'ascii');
}

function writeOctalField(buffer, offset, width, value) {
  const digits = Number(value).toString(8);
  assert.ok(digits.length <= width - 1);
  buffer.write(`${digits.padStart(width - 1, '0')}\0`, offset, width, 'ascii');
}

function setTarChecksum(header) {
  header.fill(0x20, 148, 156);
  let sum = 0;
  for (const byte of header) sum += byte;
  header.write(sum.toString(8).padStart(6, '0'), 148, 6, 'ascii');
  header[154] = 0;
  header[155] = 0x20;
}

function makeSyntheticElf(machine, length = 83) {
  const bytes = Buffer.alloc(length);
  bytes.set([0x7f, 0x45, 0x4c, 0x46, 2, 1, 1, 0], 0);
  bytes.writeUInt16LE(2, 16);
  bytes.writeUInt16LE(machine, 18);
  bytes.writeUInt32LE(1, 20);
  bytes.writeUInt16LE(64, 52);
  for (let index = 64; index < bytes.length; index += 1) bytes[index] = (index * 29 + machine) & 0xff;
  return bytes;
}

function makeTar(payload, { gnu = false, endBlocks = 2, paddingByte = 0 } = {}) {
  const paddedSize = Math.ceil(payload.length / 512) * 512;
  const archive = Buffer.alloc(512 + paddedSize + endBlocks * 512);
  const header = archive.subarray(0, 512);
  Buffer.from('nixpacks\0', 'ascii').copy(header, 0);
  writeOctalField(header, 124, 12, payload.length);
  header[156] = 0x30;
  if (gnu) Buffer.from('ustar  \0', 'binary').copy(header, 257);
  else {
    Buffer.from('ustar\0', 'binary').copy(header, 257);
    Buffer.from('00', 'ascii').copy(header, 263);
  }
  payload.copy(archive, 512);
  if (paddingByte !== 0 && paddedSize > payload.length) {
    archive.fill(paddingByte, 512 + payload.length, 512 + paddedSize);
  }
  setTarChecksum(header);
  return archive;
}

function makeGzip(tar) {
  const compressed = deflateRawSync(tar);
  const header = Buffer.from([0x1f, 0x8b, 0x08, 0x00, 0, 0, 0, 0, 0, 0x03]);
  const trailer = Buffer.alloc(8);
  trailer.writeUInt32LE(crc32(tar), 0);
  trailer.writeUInt32LE(tar.length, 4);
  return Buffer.concat([header, compressed, trailer]);
}

function makeFixtureSet(machineOverrides = {}) {
  const rows = [];
  const archives = new Map();
  for (const spec of EXPECTED) {
    const machine = machineOverrides[spec.platform] ?? spec.machine;
    const archive = makeGzip(makeTar(makeSyntheticElf(machine)));
    const row = { ...spec, size: archive.length, sha256: sha256(archive) };
    rows.push(row);
    archives.set(row.platform, archive);
  }
  return { rows, archives, manifestBytes: buildManifest(rows) };
}
function makeFixtureSetWithPayload(platform, payload) {
  const fixtures = makeFixtureSet();
  const index = fixtures.rows.findIndex((row) => row.platform === platform);
  assert.notEqual(index, -1);
  const row = fixtures.rows[index];
  const archive = makeGzip(makeTar(payload));
  fixtures.rows[index] = { ...row, size: archive.length, sha256: sha256(archive) };
  fixtures.archives.set(platform, archive);
  fixtures.manifestBytes = buildManifest(fixtures.rows);
  return fixtures;
}

function responseWire(statusLine, headers, body = Buffer.alloc(0)) {
  const headerBlock = Buffer.from(
    `${statusLine}\r\n${headers.map(([name, value]) => `${name}: ${value}`).join('\r\n')}\r\n\r\n`,
    'latin1',
  );
  return Buffer.concat([headerBlock, Buffer.from(body)]);
}

function redirectLocation(row, query = QUERY) {
  return `https://${CDN_HOST}${row.cdnPath}${query}`;
}

function redirectWire(row, { location = redirectLocation(row), headers = [], status = 'HTTP/1.1 302 Found', body = Buffer.alloc(0) } = {}) {
  return responseWire(status, [
    ['Content-Length', String(body.length)],
    ['Location', location],
    ['Connection', 'close'],
    ...headers,
  ], body);
}

function assetWire(archive, { headers = [], status = 'HTTP/1.1 200 OK', body = archive, contentLength = archive.length } = {}) {
  return responseWire(status, [
    ['Content-Length', String(contentLength)],
    ['Content-Type', 'application/octet-stream'],
    ['Connection', 'close'],
    ...headers,
  ], body);
}

class FixtureDuplex extends Duplex {
  constructor(wire, events) {
    super();
    this.wire = Buffer.from(wire);
    this.events = events;
    this.sent = false;
    this.wasDestroyed = false;
    this.requestBytes = [];
    this.connecting = false;
    this.remoteAddress = 'memory';
    this.remotePort = 443;
    this.localAddress = 'memory';
    this.localPort = 12345;
  }

  _read() {
    this.events.push('socket:read');
  }

  _write(chunk, _encoding, callback) {
    this.events.push(`socket:write:${chunk.length}`);
    this.requestBytes.push(Buffer.from(chunk));
    callback();
    if (this.sent) return;
    this.sent = true;
    queueMicrotask(() => {
      if (this.destroyed) {
        this.events.push('socket:destroyed-before-response');
        return;
      }
      this.events.push(`fixture:push-response:${this.wire.length}`);
      this.push(this.wire);
      this.push(null);
    });
  }

  setNoDelay() { return this; }
  setKeepAlive() { return this; }
  setTimeout(_milliseconds, callback) {
    if (callback) this.once('timeout', callback);
    return this;
  }
  ref() { return this; }
  unref() { return this; }

  destroy(error, callback) {
    this.wasDestroyed = true;
    this.events.push('socket:destroy');
    return super.destroy(error, callback);
  }
}

class FixtureAgent extends https.Agent {
  constructor(wire, events) {
    super({ keepAlive: false, maxSockets: 1 });
    this.wire = wire;
    this.events = events;
    this.fixtureSocket = null;
  }

  createConnection() {
    this.events.push('agent:createConnection');
    this.fixtureSocket = new FixtureDuplex(this.wire, this.events);
    return this.fixtureSocket;
  }
}

function parserTransport(wires, captures) {
  return (options, callback) => {
    const index = captures.length;
    const wire = typeof wires[index] === 'function' ? wires[index](options, index) : wires[index];
    if (!wire) throw new Error('unexpected offline fixture request');
    const events = [`hop${index + 1}:request-created`];
    const agent = new FixtureAgent(wire, events);
    const requestOptions = { ...options, agent };
    const request = https.request(requestOptions, (response) => {
      events.push(`response:${response.statusCode}`);
      response.once('end', () => events.push('response:end'));
      response.once('aborted', () => events.push('response:aborted'));
      callback(response);
    });
    request.on('socket', () => events.push('request:socket'));
    request.on('finish', () => events.push('request:finish'));
    request.on('error', (error) => events.push(`request:error:${error.code ?? error.name}`));
    request.on('close', () => events.push('request:close'));
    captures.push({
      options: requestOptions,
      productionAgent: options.agent,
      request,
      fixtureAgent: agent,
      events,
    });
    return request;
  };
}

class FakeResponse extends EventEmitter {
  constructor({ statusCode, httpVersion = '1.1', headers, body = Buffer.alloc(0), chunks, complete = true, trailers = [] }) {
    super();
    this.statusCode = statusCode;
    this.httpVersion = httpVersion;
    this.rawHeaders = headers.flatMap(([name, value]) => [name, value]);
    this.rawTrailers = trailers.flatMap(([name, value]) => [name, value]);
    this.trailers = Object.fromEntries(trailers);
    this.complete = complete;
    this.destroyed = false;
    this.socket = { destroyed: false, destroy() { this.destroyed = true; } };
    this.bodyChunks = chunks ?? (body.length ? [body] : []);
  }

  destroy() {
    this.destroyed = true;
    this.socket.destroy();
    return this;
  }
}

class FakeRequest extends EventEmitter {
  constructor(plan, callback, capture) {
    super();
    this.plan = plan;
    this.callback = callback;
    this.capture = capture;
    this.maxHeadersCount = 2000;
    this.destroyed = false;
    this.errorSent = false;
  }

  end() {
    if (this.plan.stall) {
      this.plan.onStall?.(this);
      return this;
    }
    if (this.plan.information) this.emit('information', this.plan.information);
    if (!this.plan.response) return this;
    const response = new FakeResponse(this.plan.response);
    this.capture.response = response;
    this.callback(response);
    for (const chunk of response.bodyChunks) response.emit('data', chunk);
    this.plan.afterData?.();
    response.emit('end');
    this.plan.afterEnd?.();
    if (this.plan.parserErrorAfterComplete) {
      this.emit('error', new Error('synthetic parser error after complete response'));
    }
    return this;
  }

  destroy() {
    if (this.destroyed) return this;
    this.destroyed = true;
    if (!this.plan.silentDestroy && !this.errorSent && this.listenerCount('error') !== 0) {
      this.errorSent = true;
      queueMicrotask(() => this.emit('error', new Error('synthetic request destroy')));
    }
    return this;
  }
}

function eventTransport(plans, captures) {
  return (options, callback) => {
    const index = captures.length;
    const plan = plans[index];
    if (!plan) throw new Error('unexpected offline fixture request');
    const capture = { options, request: null, response: null };
    const request = new FakeRequest(plan, callback, capture);
    capture.request = request;
    captures.push(capture);
    return request;
  };
}

function scratchFor(t) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'nixpacks-offline-test-'));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  return {
    root,
    binary: path.join(root, 'usr', 'local', 'bin', 'nixpacks'),
    license: path.join(root, 'usr', 'local', 'share', 'doc', 'nixpacks', 'LICENSE'),
  };
}

function findStageDirs(directory) {
  if (!fs.existsSync(directory)) return [];
  const found = [];
  for (const entry of fs.readdirSync(directory, { withFileTypes: true })) {
    const full = path.join(directory, entry.name);
    if (entry.name.startsWith('.nixpacks-stage-')) found.push(full);
    if (entry.isDirectory()) found.push(...findStageDirs(full));
  }
  return found;
}

function assertNoFinalWrites(scratch) {
  assert.equal(fs.existsSync(scratch.binary), false, 'binary must not be published on failure');
  assert.equal(fs.existsSync(scratch.license), false, 'license must not be published on failure');
  assert.deepEqual(findStageDirs(scratch.root), [], 'temporary staging directories must be removed');
}

function canonicalRow(rows, platform) {
  return rows.find((row) => row.platform === (platform === 'linux/arm64/v8' ? 'linux/arm64' : platform));
}

function normalWires(rows, archives, platform, location = undefined) {
  const row = canonicalRow(rows, platform);
  const archive = archives.get(row.platform);
  return [redirectWire(row, { location: location ?? redirectLocation(row) }), assetWire(archive)];
}

function makeRun(t, {
  targetPlatform = 'linux/amd64',
  version = '1.41.0',
  fixtures = makeFixtureSet(),
  wires = undefined,
  request = undefined,
  runtime = undefined,
  manifestBytes = undefined,
  licenseBytes = fs.readFileSync(LICENSE_PATH),
  clock = undefined,
  inflate = undefined,
  setImmediate = undefined,
  removeStage = undefined,
} = {}) {
  const scratch = scratchFor(t);
  const captures = [];
  const row = canonicalRow(fixtures.rows, targetPlatform);
  const fixtureWires = wires ?? (row ? normalWires(fixtures.rows, fixtures.archives, targetPlatform) : []);
  const requestFactory = request ?? parserTransport(fixtureWires, captures);
  const dependencies = {
    paths: { binary: scratch.binary, installedLicense: scratch.license },
    manifestBytes: manifestBytes ?? fixtures.manifestBytes,
    licenseBytes,
    request: requestFactory,
    runtime: runtime ?? { platform: 'linux', arch: row?.nodeArch ?? 'x64' },
  };
  if (clock) dependencies.clock = clock;
  if (inflate) dependencies.inflateRawSync = inflate;
  if (setImmediate) dependencies.setImmediate = setImmediate;
  if (removeStage) dependencies.removeStage = removeStage;
  return {
    scratch,
    captures,
    fixtures,
    run: async () => (await loadInstaller()).installNixpacksForTest({ version, targetPlatform }, dependencies),
  };
}

async function settleOfflineFixture(run, expectedRequests, maxTurns = 64) {
  let outcome = 'pending';
  let result;
  let failure;
  const pending = run.run().then(
    (value) => { outcome = 'fulfilled'; result = value; },
    (error) => { outcome = 'rejected'; failure = error; },
  );
  for (let turn = 0; turn < maxTurns && outcome === 'pending'; turn += 1) {
    await new Promise((resolve) => setImmediate(resolve));
  }
  if (outcome === 'pending') {
    const trace = run.captures
      .map(({ events }, index) => `hop${index + 1}[${events.join(' -> ')}]`)
      .join('; ');
    for (const capture of run.captures) {
      capture.request.destroy();
      capture.fixtureAgent.destroy();
    }
    assert.fail(
      `offline parser fixture did not settle after ${maxTurns} event-loop turns; requests ${run.captures.length}/${expectedRequests}; ${trace || 'no request reached fixture transport'}`,
    );
  }
  if (outcome === 'rejected') throw failure;
  await pending;
  return result;
}

function makeFakeClock() {
  let time = 0;
  const timers = [];
  return {
    timers,
    now: () => time,
    advance: (milliseconds) => { time += milliseconds; },
    setTimeout(callback, milliseconds) {
      const timer = { callback, milliseconds, cleared: false };
      timers.push(timer);
      return timer;
    },
    clearTimeout(timer) { timer.cleared = true; },
    fire(timer = timers[0]) { timer.callback(); },
  };
}

function tarWithRecomputedChecksum(tar, mutate) {
  const copy = Buffer.from(tar);
  mutate(copy);
  setTarChecksum(copy.subarray(0, 512));
  return copy;
}

function archiveForTar(tar) {
  return makeGzip(tar);
}

function rowForArchive(archive, machine = 62) {
  return {
    version: '1.41.0',
    platform: machine === 62 ? 'linux/amd64' : 'linux/arm64',
    assetId: machine === 62 ? '308363245' : '308363265',
    basename: machine === 62 ? EXPECTED[0].basename : EXPECTED[1].basename,
    size: archive.length,
    sha256: sha256(archive),
    cdnPath: machine === 62 ? EXPECTED[0].cdnPath : EXPECTED[1].cdnPath,
    machine,
  };
}

function flattenFields(headers) {
  return headers.flatMap(([name, value]) => [name, value]);
}

function makeEventPlan(statusCode, headers, body = Buffer.alloc(0), extra = {}) {
  return {
    response: {
      statusCode,
      httpVersion: '1.1',
      headers,
      body,
      ...extra,
    },
  };
}

// The coordinator runs this suite with the pinned Node binary in a deny-network sandbox.
test('acceptance suite runs on the pinned Node 24.22.1 runtime', () => {
  assert.equal(process.version, 'v24.22.1');
});

test('Dockerfile pins the self-hosted Nixpacks RUN without an unlocked global tsx install', () => {
  const dockerfile = fs.readFileSync(path.join(ROOT, 'Dockerfile'), 'utf8');
  const stageStart = dockerfile.indexOf('FROM base AS dokploy');
  assert.notEqual(stageStart, -1);
  assert.equal((dockerfile.match(/^FROM base AS dokploy$/gm) ?? []).length, 1);
  const nextStage = dockerfile.indexOf('\nFROM ', stageStart + 1);
  const stage = dockerfile.slice(stageStart, nextStage < 0 ? dockerfile.length : nextStage);
  assert.match(stage, /^ARG NIXPACKS_VERSION=1\.41\.0\nARG TARGETPLATFORM$/m);
  const expectedRun = [
    'RUN --mount=type=bind,source=scripts/install-nixpacks.mjs,target=/tmp/install-nixpacks.mjs,readonly \\',
    '    --mount=type=bind,source=scripts/nixpacks-v1.41.0.manifest,target=/tmp/nixpacks-v1.41.0.manifest,readonly \\',
    '    --mount=type=bind,source=scripts/nixpacks-v1.41.0.LICENSE,target=/tmp/nixpacks-v1.41.0.LICENSE,readonly \\',
    '    env -u NODE_DEBUG node /tmp/install-nixpacks.mjs "$NIXPACKS_VERSION" "$TARGETPLATFORM"',
  ].join('\n');
  const runStartMarker = expectedRun.split('\n', 1)[0];
  const getRun = (dockerStage) => {
    const start = dockerStage.indexOf(runStartMarker);
    const end = dockerStage.indexOf('\nARG RAILPACK_VERSION', start);
    assert.ok(start >= 0 && end > start, 'dokploy Nixpacks RUN command must have a bounded stage value');
    return dockerStage.slice(start, end).trim();
  };
  const normalizeRun = (value) => value.replace(/\\\r?\n[ \t]*/g, ' ').replace(/[ \t]+/g, ' ').trim();
  const matchesExpectedRun = (dockerStage) => normalizeRun(getRun(dockerStage)) === normalizeRun(expectedRun);
  assert.equal(matchesExpectedRun(stage), true, 'exact read-only mounts and arguments must end the Nixpacks RUN');
  assert.doesNotMatch(stage, /\bpnpm[ \t]+install[ \t]+-g[ \t]+tsx\b/);
  const originalRun = getRun(stage);
  for (const alteredRun of [
    `${originalRun} \\\n    && pnpm install -g tsx`,
    `${originalRun} || true`,
    originalRun.replace('target=/tmp/nixpacks-v1.41.0.manifest', 'target=/tmp/other.manifest'),
    originalRun.replace('"$TARGETPLATFORM"', '"$BUILDPLATFORM"'),
  ]) {
    assert.notEqual(alteredRun, originalRun, 'negative control must change the inspected RUN');
    assert.equal(matchesExpectedRun(stage.replace(originalRun, alteredRun)), false, 'unexpected Nixpacks RUN');
  }
  assert.doesNotMatch(stage, /curl\s+-sSL\s+https:\/\/nixpacks\.com\/install\.sh/);
});

test(DEBUG_PROBE_TEST_NAME, async (t) => {
  const childMode = process.env.NIXPACKS_IMMUTABLE_DEBUG_FIXTURE;
  if (childMode) {
    const fixtures = makeFixtureSet();
    const row = canonicalRow(fixtures.rows, 'linux/amd64');
    const query = `?sig=${DEBUG_QUERY_MARKER}`;
    const location = redirectLocation(row, childMode === 'accepted' ? query : `${query}#rejected`);
    const wires = [redirectWire(row, { location })];
    if (childMode === 'accepted') wires.push(assetWire(fixtures.archives.get(row.platform)));
    const run = makeRun(t, { fixtures, wires });
    if (childMode === 'accepted') {
      await run.run();
      assert.equal(run.captures.length, 2);
    } else {
      assert.equal(childMode, 'failing');
      await assert.rejects(run.run());
      assert.equal(run.captures.length, 1);
      assertNoFinalWrites(run.scratch);
    }
    return;
  }

  const assertFixtureCompleted = (output, label) => {
    assert.match(output, /^ℹ tests 1$/m, `${label} child must report one selected fixture`);
    assert.match(output, /^ℹ pass 1$/m, `${label} child must report one passing fixture`);
    assert.match(output, /^ℹ fail 0$/m, `${label} child must report no failing fixtures`);
  };

  for (const mode of ['accepted', 'failing']) {
    const env = {
      ...process.env,
      NODE_DEBUG: 'http',
      NIXPACKS_IMMUTABLE_DEBUG_FIXTURE: mode,
    };
    delete env.NODE_TEST_CONTEXT;
    const args = [
      '--test',
      `--test-name-pattern=${DEBUG_PROBE_TEST_NAME}`,
      fileURLToPath(import.meta.url),
    ];
    const options = { cwd: ROOT, env, encoding: 'utf8' };
    const unwrapped = spawnSync(process.execPath, args, options);
    assert.ifError(unwrapped.error);
    assert.equal(unwrapped.status, 0, `${mode} unwrapped child stdout/stderr:\n${unwrapped.stdout}\n${unwrapped.stderr}`);
    const unwrappedOutput = `${unwrapped.stdout}\n${unwrapped.stderr}`;
    assertFixtureCompleted(unwrappedOutput, `${mode} unwrapped`);
    assert.match(
      unwrappedOutput,
      /^(?:HTTP|HTTPS) \d+:/m,
      `${mode} unwrapped control must emit an actual Node HTTP diagnostic`,
    );
    assert.equal(
      unwrappedOutput.includes(DEBUG_QUERY_MARKER),
      false,
      `${mode} control must demonstrate that marker-only checking misses HTTP diagnostics`,
    );

    const wrapped = spawnSync('/usr/bin/env', ['-u', 'NODE_DEBUG', process.execPath, ...args], options);
    assert.ifError(wrapped.error);
    assert.equal(wrapped.status, 0, `${mode} wrapped child stdout/stderr:\n${wrapped.stdout}\n${wrapped.stderr}`);
    const wrappedOutput = `${wrapped.stdout}\n${wrapped.stderr}`;
    assertFixtureCompleted(wrappedOutput, `${mode} wrapped`);
    assert.doesNotMatch(wrappedOutput, /^(?:HTTP|HTTPS) \d+:/m, `${mode} wrapped child must suppress Node HTTP diagnostics`);
    assert.equal(wrappedOutput.includes(DEBUG_QUERY_MARKER), false, `${mode} wrapped child must not disclose the query marker`);
  }
});

test('checked-in manifest pins exactly the reviewed two assets and the full first-party notice', async () => {
  const api = await loadInstaller();
  const manifestBytes = fs.readFileSync(MANIFEST_PATH);
  const rows = api.parseManifest(manifestBytes);
  assert.deepEqual(rows.map(({ version, platform, assetId, basename, size, sha256, cdnPath }) => ({
    version, platform, assetId, basename, size, sha256, cdnPath,
  })), EXPECTED.map(({ version, platform, assetId, basename, size, sha256, cdnPath }) => ({
    version, platform, assetId, basename, size, sha256, cdnPath,
  })));
  const notice = fs.readFileSync(LICENSE_PATH);
  assert.equal(notice.length, 1070);
  assert.equal(sha256(notice), 'e15b5627f95225fa6d89176e806daa0abcad491006db7da981905a769d2d8f46');
});

test('manifest parser rejects malformed, duplicate, missing, extra, and over-limit data', async (t) => {
  const api = await loadInstaller();
  const original = fs.readFileSync(MANIFEST_PATH, 'ascii');
  const lines = original.trimEnd().split('\n');
  const rowFields = lines.slice(1).map((line) => line.split('|'));
  const invalid = [
    ['missing final newline', Buffer.from(original.trimEnd(), 'ascii')],
    ['missing row', buildManifest([api.parseManifest(fs.readFileSync(MANIFEST_PATH))[0]])],
    ['duplicate row', buildManifest([api.parseManifest(fs.readFileSync(MANIFEST_PATH))[0], api.parseManifest(fs.readFileSync(MANIFEST_PATH))[0]])],
    ['extra row', Buffer.from(`${original}extra|row|fields\n`, 'ascii')],
    ['extra field', Buffer.from(`${lines[0]}\n${rowFields[0].join('|')}|surplus\n${lines[2]}\n`, 'ascii')],
    ['noncanonical size', Buffer.from(`${lines[0]}\n${rowFields[0].map((value, index) => index === 4 ? `0${value}` : value).join('|')}\n${lines[2]}\n`, 'ascii')],
    ['uppercase digest', Buffer.from(`${lines[0]}\n${rowFields[0].map((value, index) => index === 5 ? value.toUpperCase() : value).join('|')}\n${lines[2]}\n`, 'ascii')],
    ['wrong platform association', Buffer.from(`${lines[0]}\n${rowFields[0].map((value, index) => index === 1 ? 'linux/arm64' : value).join('|')}\n${lines[2]}\n`, 'ascii')],
    ['CRLF', Buffer.from(original.replaceAll('\n', '\r\n'), 'ascii')],
    ['too-large archive', Buffer.from(`${lines[0]}\n${rowFields[0].map((value, index) => index === 4 ? '5242881' : value).join('|')}\n${lines[2]}\n`, 'ascii')],
  ];
  for (const [name, input] of invalid) {
    await t.test(name, () => assert.throws(() => api.parseManifest(input)));
  }
  const boundaryRows = api.parseManifest(fs.readFileSync(MANIFEST_PATH)).map((row) => ({ ...row }));
  boundaryRows[0].size = 5 * 1024 * 1024;
  const boundary = buildManifest(boundaryRows);
  assert.equal(api.parseManifest(boundary)[0].size, 5 * 1024 * 1024);
  boundaryRows[0].size += 1;
  assert.throws(() => api.parseManifest(buildManifest(boundaryRows)));
});

test('two-hop offline HTTPS fixture installs both rows, arm64/v8, and exact modes', async (t) => {
  const cases = [
    ['linux/amd64', 'x64'],
    ['linux/arm64', 'arm64'],
    ['linux/arm64/v8', 'arm64'],
  ];
  for (const [platform, arch] of cases) {
    await t.test(platform, async (subtest) => {
      const run = makeRun(subtest, { targetPlatform: platform, version: '1.41.0' });
      await settleOfflineFixture(run, 2);
      const row = canonicalRow(run.fixtures.rows, platform);
      const archive = run.fixtures.archives.get(row.platform);
      const elf = makeSyntheticElf(row.machine);
      assert.equal(run.captures.length, 2);
      assert.deepEqual(run.captures.map(({ options }) => [options.protocol, options.hostname, options.port, options.method]), [
        ['https:', 'github.com', 443, 'GET'],
        ['https:', CDN_HOST, 443, 'GET'],
      ]);
      assert.equal(run.captures[0].options.path, `/railwayapp/nixpacks/releases/download/v1.41.0/${row.basename}`);
      assert.equal(run.captures[1].options.path, `${row.cdnPath}${QUERY}`);
      const productionAgent = run.captures[0].productionAgent;
      assert.ok(productionAgent instanceof https.Agent);
      assert.notStrictEqual(productionAgent, https.globalAgent);
      assert.strictEqual(run.captures[1].productionAgent, productionAgent);
      assert.equal(productionAgent.options.rejectUnauthorized, true);
      assert.equal(productionAgent.keepAlive, false);
      assert.equal(productionAgent.maxSockets, 1);
      assert.equal(Object.hasOwn(productionAgent.options, 'proxyEnv'), false);
      for (const capture of run.captures) {
        const options = capture.options;
        assert.equal(options.httpValidation, 'strict');
        assert.equal(Object.hasOwn(options, 'insecureHTTPParser'), false);
        assert.equal(options.maxHeaderSize, 16 * 1024);
        assert.equal(options.agent.keepAlive, false);
        assert.equal(options.agent.maxSockets, 1);
        assert.equal(Object.hasOwn(options.agent.options, 'proxyEnv'), false);
        assert.equal(capture.request.maxHeadersCount, 0);
        const names = Object.keys(options.headers).map((name) => name.toLowerCase());
        assert.deepEqual(names, ['connection']);
        assert.equal(options.headers.Connection, 'close');
      }
      assert.equal(fs.readFileSync(run.scratch.binary).compare(elf), 0);
      assert.equal(fs.statSync(run.scratch.binary).mode & 0o777, 0o755);
      const installedNotice = fs.readFileSync(run.scratch.license);
      assert.equal(installedNotice.compare(fs.readFileSync(LICENSE_PATH)), 0);
      assert.equal(fs.statSync(run.scratch.license).mode & 0o777, 0o644);
      assert.equal(sha256(archive), row.sha256);
      assert.deepEqual(findStageDirs(run.scratch.root), []);
      assert.equal(arch, row.nodeArch);
    });
  }
});

test('staging cleanup failure rejects and rolls back files published by this invocation', async (t) => {
  const cleanupAttempts = [];
  const run = makeRun(t, {
    removeStage(stage, options) {
      cleanupAttempts.push(stage);
      if (cleanupAttempts.length === 1) throw new Error('injected cleanup failure');
      return fs.rmSync(stage, options);
    },
  });
  await assert.rejects(run.run(), (error) => {
    assert.equal(error.message, 'staged Nixpacks installation cleanup failed');
    assert.doesNotMatch(error.message, /injected cleanup failure/);
    return true;
  });
  assert.ok(cleanupAttempts.length >= 2);
  assert.equal(new Set(cleanupAttempts).size, 2, 'both staging directories must be attempted');
  assert.ok(cleanupAttempts.every((stage) => path.basename(stage).startsWith('.nixpacks-stage-')));
  assert.equal(fs.existsSync(run.scratch.binary), false);
  assert.equal(fs.existsSync(run.scratch.license), false);
});

test('preflight rejects invalid versions, platforms, runtime, manifest, or notice before any request', async (t) => {
  const invalidConfigs = [
    ['blank version', { version: '' }],
    ['v-prefixed version', { version: 'v1.41.0' }],
    ['unsupported version', { version: '1.42.0' }],
    ['blank platform', { targetPlatform: '' }],
    ['unsupported platform', { targetPlatform: 'linux/386' }],
    ['unrecognized arm64 variant', { targetPlatform: 'linux/arm64/v9' }],
  ];
  for (const [name, config] of invalidConfigs) {
    await t.test(name, async (subtest) => {
      let requests = 0;
      const run = makeRun(subtest, {
        ...config,
        request: () => { requests += 1; throw new Error('network request forbidden'); },
      });
      await assert.rejects(run.run());
      assert.equal(requests, 0);
      assertNoFinalWrites(run.scratch);
    });
  }

  for (const [name, runtime] of [
    ['wrong OS', { platform: 'darwin', arch: 'x64' }],
    ['wrong amd64 ABI', { platform: 'linux', arch: 'arm64' }],
  ]) {
    await t.test(name, async (subtest) => {
      let requests = 0;
      const run = makeRun(subtest, {
        runtime,
        request: () => { requests += 1; throw new Error('network request forbidden'); },
      });
      await assert.rejects(run.run());
      assert.equal(requests, 0);
      assertNoFinalWrites(run.scratch);
    });
  }

  const sameLengthDamagedNotice = Buffer.from(fs.readFileSync(LICENSE_PATH));
  sameLengthDamagedNotice[0] ^= 0x01;
  for (const [name, overrides] of [
    ['missing notice', { licenseBytes: null }],
    ['corrupt notice', { licenseBytes: Buffer.from('not the pinned license') }],
    ['same-length damaged notice', { licenseBytes: sameLengthDamagedNotice }],
    ['missing manifest row', { manifestBytes: buildManifest(makeFixtureSet().rows.slice(0, 1)) }],
  ]) {
    await t.test(name, async (subtest) => {
      let requests = 0;
      const run = makeRun(subtest, {
        ...overrides,
        request: () => { requests += 1; throw new Error('network request forbidden'); },
      });
      await assert.rejects(run.run());
      assert.equal(requests, 0);
      assertNoFinalWrites(run.scratch);
    });
  }
});

test('strict redirect validation accepts encoded %20 unchanged and rejects authority, path, controls, and query mutations', async (t) => {
  const fixtures = makeFixtureSet();
  const row = fixtures.rows[0];
  const canonical = redirectLocation(row);
  const malformedPercent = canonical.replace('%2Ffixture', '%2');
  assert.ok(malformedPercent.endsWith('%2'), 'fixture ends with an incomplete percent triplet');
  const invalidLocations = [
    ['HTTP instead of HTTPS', canonical.replace('https://', 'http://')],
    ['unapproved authority', canonical.replace(CDN_HOST, 'release-assets.githubusercontent.com.evil.example')],
    ['different path', canonical.replace(row.cdnPath, `${row.cdnPath}/extra`)],
    ['userinfo', canonical.replace('https://', 'https://user@')],
    ['explicit port', canonical.replace(CDN_HOST, `${CDN_HOST}:443`)],
    ['fragment', `${canonical}#fragment`],
    ['raw whitespace', canonical.replace('nixpacks%20offline', 'nixpacks offline')],
    ['malformed percent', malformedPercent],
    ['encoded control', canonical.replace('%2F', '%0a')],
    ['encoded backslash', canonical.replace('%2F', '%5c')],
    ['raw backslash', canonical.replace('%2F', '\\')],
    ['non-ASCII query', canonical.replace('opaque', 'é')],
    ['over-eight-kibibyte Location', `https://${CDN_HOST}${row.cdnPath}?${'a'.repeat(8200)}`],
  ];
  for (const [name, location] of invalidLocations) {
    await t.test(name, async (subtest) => {
      const run = makeRun(subtest, {
        fixtures,
        wires: [redirectWire(row, { location }), assetWire(fixtures.archives.get(row.platform))],
      });
      await assert.rejects(run.run());
      assert.equal(run.captures.length, 1, 'invalid redirect must not issue a CDN request');
      assertNoFinalWrites(run.scratch);
    });
  }

  const api = await loadInstaller();
  assert.equal(api.validateLocation(canonical, row), `${row.cdnPath}${QUERY}`);
  const withOws = ` \t${canonical}\t `;
  assert.equal(api.validateLocation(withOws, row), `${row.cdnPath}${QUERY}`);
});


test('redirect query remains opaque in the outgoing target and never appears in errors', async (t) => {
  const fixtures = makeFixtureSet();
  const row = fixtures.rows[0];
  const secret = 'OPAQUE_QUERY_MUST_NOT_LEAK';
  const invalidLocation = `https://${CDN_HOST}${row.cdnPath}?sig=${secret}%5c`;
  const run = makeRun(t, {
    fixtures,
    wires: [redirectWire(row, { location: invalidLocation })],
  });
  let failure;
  try {
    await run.run();
  } catch (error) {
    failure = error;
  }
  assert.ok(failure);
  assert.equal(String(failure).includes(secret), false);
  assert.equal(run.captures.length, 1);
  assertNoFinalWrites(run.scratch);
});
test('strict response framing rejects missing, duplicate, encoded, chunked, short, overrun, and extra-hop responses', async (t) => {
  const fixtures = makeFixtureSet();
  const row = fixtures.rows[0];
  const archive = fixtures.archives.get(row.platform);
  const location = redirectLocation(row);
  const badCases = [
    ['missing Location', [responseWire('HTTP/1.1 302 Found', [['Content-Length', '0'], ['Connection', 'close']]), assetWire(archive)], 1],
    ['duplicate Location', [redirectWire(row, { headers: [['Location', location]] }), assetWire(archive)], 1],
    ['missing redirect length', [responseWire('HTTP/1.1 302 Found', [['Location', location], ['Connection', 'close']]), assetWire(archive)], 1],
    ['duplicate redirect length', [responseWire('HTTP/1.1 302 Found', [['Content-Length', '0'], ['Content-Length', '0'], ['Location', location], ['Connection', 'close']]), assetWire(archive)], 1],
    ['nonzero redirect length and body', [redirectWire(row, { body: Buffer.from('x') }), assetWire(archive)], 1],
    ['redirect transfer encoding', [responseWire('HTTP/1.1 302 Found', [['Transfer-Encoding', 'chunked'], ['Location', location], ['Connection', 'close']]), assetWire(archive)], 1],
    ['redirect content encoding', [redirectWire(row, { headers: [['Content-Encoding', 'gzip']] }), assetWire(archive)], 1],
    ['informational response', [Buffer.concat([Buffer.from('HTTP/1.1 100 Continue\r\n\r\n'), redirectWire(row)]), assetWire(archive)], 1],
    ['protocol upgrade', [responseWire('HTTP/1.1 101 Switching Protocols', [['Connection', 'upgrade'], ['Upgrade', 'fixture']])], 1],
    ['error status', [redirectWire(row, { status: 'HTTP/1.1 500 Server Error' }), assetWire(archive)], 1],
    ['second response missing length', [redirectWire(row), responseWire('HTTP/1.1 200 OK', [['Connection', 'close']], archive)], 2],
    ['second response unknown length', [redirectWire(row), responseWire('HTTP/1.1 200 OK', [['Connection', 'close']], archive)], 2],
    ['second response duplicate length', [redirectWire(row), assetWire(archive, { headers: [['Content-Length', String(archive.length)]] })], 2],
    ['second response transfer encoding', [redirectWire(row), assetWire(archive, { headers: [['Transfer-Encoding', 'chunked']] })], 2],
    ['second response content encoding', [redirectWire(row), assetWire(archive, { headers: [['Content-Encoding', 'gzip']] })], 2],
    ['second response trailer declaration', [redirectWire(row), assetWire(archive, { headers: [['Trailer', 'x-extra']] })], 2],
    ['second response conflicting length', [redirectWire(row), responseWire('HTTP/1.1 200 OK', [['Content-Length', String(archive.length)], ['Content-Length', String(archive.length + 1)], ['Connection', 'close']], archive)], 2],
    ['second response Location header', [redirectWire(row), assetWire(archive, { headers: [['Location', location]] })], 2],
    ['second response further redirect', [redirectWire(row), responseWire('HTTP/1.1 302 Found', [['Content-Length', '0'], ['Location', location], ['Connection', 'close']])], 2],
    ['second response partial status', [redirectWire(row), assetWire(archive, { status: 'HTTP/1.1 206 Partial Content' })], 2],
    ['second response empty status', [redirectWire(row), assetWire(archive, { status: 'HTTP/1.1 204 No Content' })], 2],
    ['short asset body', [redirectWire(row), assetWire(archive, { body: archive.subarray(0, -1), contentLength: archive.length })], 2],
    ['surplus wire bytes after fixed-length body', [redirectWire(row), assetWire(archive, { body: Buffer.concat([archive, Buffer.from('x')]), contentLength: archive.length })], 2],
  ];
  for (const [name, wires, expectedRequests] of badCases) {
    await t.test(name, async (subtest) => {
      const run = makeRun(subtest, { fixtures, wires });
      await assert.rejects(run.run());
      assert.equal(run.captures.length, expectedRequests);
      assertNoFinalWrites(run.scratch);
    });
  }
});

test('real Node HTTP parser rejects HTTP/1.0 and over-budget headers on either hop', async (t) => {
  const fixtures = makeFixtureSet();
  const row = fixtures.rows[0];
  const archive = fixtures.archives.get(row.platform);
  const overBudget = `X-Oversize: ${'a'.repeat(17 * 1024)}`;
  const cases = [
    ['HTTP/1.0 first hop', [redirectWire(row, { status: 'HTTP/1.0 302 Found' })], 1],
    ['over-budget first-hop headers', [responseWire('HTTP/1.1 302 Found', [['Content-Length', '0'], ['Location', redirectLocation(row)], ['Connection', 'close'], ['X-Oversize', 'a'.repeat(17 * 1024)]])], 1],
    ['HTTP/1.0 second hop', [redirectWire(row), assetWire(archive, { status: 'HTTP/1.0 200 OK' })], 2],
    ['over-budget second-hop headers', [redirectWire(row), responseWire('HTTP/1.1 200 OK', [['Content-Length', String(archive.length)], ['X-Oversize', 'a'.repeat(17 * 1024)], ['Connection', 'close']], archive)], 2],
  ];
  for (const [name, wires, expectedRequests] of cases) {
    await t.test(name, async (subtest) => {
      const run = makeRun(subtest, { fixtures, wires });
      await assert.rejects(run.run());
      assert.equal(run.captures.length, expectedRequests);
      assertNoFinalWrites(run.scratch);
    });
  }
});

test('rawHeaders count is not truncated at field 1001 on either hop', async (t) => {
  const fixtures = makeFixtureSet();
  const row = fixtures.rows[0];
  const archive = fixtures.archives.get(row.platform);
  const filler = Array.from({ length: 998 }, () => ['X-Fill', 'a']);
  const duplicateLocation = responseWire('HTTP/1.1 302 Found', [
    ['Content-Length', '0'], ['Location', redirectLocation(row)], ...filler,
    ['Location', redirectLocation(row)], ['Connection', 'close'],
  ]);
  const secondHopEncoding = responseWire('HTTP/1.1 200 OK', [
    ['Content-Length', String(archive.length)], ...Array.from({ length: 999 }, () => ['X-Fill', 'a']),
    ['Content-Encoding', 'gzip'], ['Connection', 'close'],
  ], archive);

  await t.test('duplicate Location field 1001 stops before hop two', async (subtest) => {
    const run = makeRun(subtest, { fixtures, wires: [duplicateLocation, assetWire(archive)] });
    await assert.rejects(run.run());
    assert.equal(run.captures.length, 1);
    assert.equal(run.captures[0].request.maxHeadersCount, 0);
    assertNoFinalWrites(run.scratch);
  });

  await t.test('Content-Encoding field 1001 stops before decode or write', async (subtest) => {
    let inflateCalls = 0;
    const run = makeRun(subtest, {
      fixtures,
      wires: [redirectWire(row), secondHopEncoding],
      inflate: (...args) => { inflateCalls += 1; return inflateRawSync(...args); },
    });
    await assert.rejects(run.run());
    assert.equal(run.captures.length, 2);
    assert.equal(run.captures[1].request.maxHeadersCount, 0);
    assert.equal(inflateCalls, 0);
    assertNoFinalWrites(run.scratch);
  });
});

test('over-cap delivered chunks, late parser errors, and deadline races fail closed', async (t) => {
  const fixtures = makeFixtureSet();
  const row = fixtures.rows[0];
  const archive = fixtures.archives.get(row.platform);

  await t.test('over-cap chunk at the response seam is rejected before retention', async (subtest) => {
    let inflateCalls = 0;
    const plans = [
      makeEventPlan(302, [['Content-Length', '0'], ['Location', redirectLocation(row)]]),
      makeEventPlan(200, [['Content-Length', String(archive.length)]], Buffer.alloc(archive.length + 1)),
    ];
    const captures = [];
    const run = makeRun(subtest, {
      fixtures,
      request: eventTransport(plans, captures),
      inflate: (...args) => { inflateCalls += 1; return inflateRawSync(...args); },
    });
    await assert.rejects(run.run());
    assert.equal(inflateCalls, 0);
    assertNoFinalWrites(run.scratch);
  });

  await t.test('observed trailers are rejected even on an otherwise complete response', async (subtest) => {
    const plans = [
      makeEventPlan(302, [['Content-Length', '0'], ['Location', redirectLocation(row)]]),
      makeEventPlan(200, [['Content-Length', String(archive.length)]], archive, { trailers: [['X-Extra', 'unexpected']] }),
    ];
    const captures = [];
    const run = makeRun(subtest, { fixtures, request: eventTransport(plans, captures) });
    await assert.rejects(run.run());
    assertNoFinalWrites(run.scratch);
  });

  await t.test('observed parser error after complete response still rejects', async (subtest) => {
    const plans = [
      { response: { statusCode: 302, headers: [['Content-Length', '0'], ['Location', redirectLocation(row)]] }, parserErrorAfterComplete: true },
      makeEventPlan(200, [['Content-Length', String(archive.length)]], archive),
    ];
    const captures = [];
    const run = makeRun(subtest, { fixtures, request: eventTransport(plans, captures) });
    await assert.rejects(run.run());
    assert.equal(captures.length, 1);
    assertNoFinalWrites(run.scratch);
  });

  await t.test('stall before socket assignment is destroyed at the absolute deadline', async (subtest) => {
    const clock = makeFakeClock();
    const captures = [];
    const plans = [{ stall: true, silentDestroy: true, onStall(request) { clock.advance(30_000); clock.fire(); } }];
    const run = makeRun(subtest, { fixtures, request: eventTransport(plans, captures), clock });
    await assert.rejects(run.run(), /absolute HTTPS request deadline exceeded/);
    assert.equal(clock.timers.length, 1);
    assert.equal(clock.timers[0].milliseconds, 30_000);
    assert.equal(clock.timers[0].cleared, true);
    assert.equal(captures[0].request.destroyed, true);
    assert.equal(captures[0].request.errorSent, false, 'the synthetic request stays silent after destroy');
    assertNoFinalWrites(run.scratch);
  });

  await t.test('deadline destroys active response and socket', async (subtest) => {
    const clock = makeFakeClock();
    const captures = [];
    const plans = [
      makeEventPlan(302, [['Content-Length', '0'], ['Location', redirectLocation(row)]]),
      {
        stall: true,
        silentDestroy: true,
        onStall(request) {
          const response = new FakeResponse({ statusCode: 200, headers: [['Content-Length', String(archive.length)]] });
          captures[1].response = response;
          request.callback(response);
          clock.advance(30_000);
          clock.fire();
        },
      },
    ];
    const run = makeRun(subtest, { fixtures, request: eventTransport(plans, captures), clock });
    await assert.rejects(run.run(), /absolute HTTPS request deadline exceeded/);
    assert.equal(captures[1].request.destroyed, true);
    assert.equal(captures[1].response.destroyed, true);
    assert.equal(captures[1].response.socket.destroyed, true);
    assertNoFinalWrites(run.scratch);
  });

  await t.test('late response callback before timer callback cannot beat deadline', async (subtest) => {
    const clock = makeFakeClock();
    const captures = [];
    const plans = [{
      stall: true,
      onStall(request) {
        clock.advance(30_000);
        const response = new FakeResponse({ statusCode: 302, headers: [['Content-Length', '0'], ['Location', redirectLocation(row)]] });
        captures[0].response = response;
        request.callback(response);
        response.emit('end');
      },
    }];
    const run = makeRun(subtest, { fixtures, request: eventTransport(plans, captures), clock });
    await assert.rejects(run.run());
    assert.equal(captures.length, 1);
    assert.equal(captures[0].request.destroyed, true);
    assert.equal(captures[0].response.destroyed, true);
    assert.equal(captures[0].response.socket.destroyed, true);
    assertNoFinalWrites(run.scratch);
  });

  await t.test('deadline progress carries across both hops without resetting', async (subtest) => {
    const clock = makeFakeClock();
    const captures = [];
    const plans = [
      { ...makeEventPlan(302, [['Content-Length', '0'], ['Location', redirectLocation(row)]]), afterEnd() { clock.advance(20_000); } },
      { ...makeEventPlan(200, [['Content-Length', String(archive.length)]], archive), afterData() { clock.advance(11_000); } },
    ];
    const run = makeRun(subtest, { fixtures, request: eventTransport(plans, captures), clock });
    await assert.rejects(run.run());
    assert.equal(captures.length, 2);
    assert.equal(clock.timers.length, 1);
    assertNoFinalWrites(run.scratch);
  });
});

test('size and digest checks happen before gzip decoding; compressed byte cap has a hard boundary', async () => {
  const api = await loadInstaller();
  const fixtures = makeFixtureSet();
  const archive = fixtures.archives.get('linux/amd64');
  let inflateCalls = 0;
  const spy = (...args) => { inflateCalls += 1; return inflateRawSync(...args); };

  assert.throws(() => api.extractNixpacksExecutable(archive, { ...fixtures.rows[0], size: archive.length + 1 }, spy));
  assert.equal(inflateCalls, 0);
  const sameSizeFlip = Buffer.from(archive);
  sameSizeFlip[sameSizeFlip.length - 10] ^= 0x01;
  assert.throws(() => api.extractNixpacksExecutable(sameSizeFlip, fixtures.rows[0], spy));
  assert.equal(inflateCalls, 0);
  assert.throws(() => api.extractNixpacksExecutable(
    fixtures.archives.get('linux/arm64'),
    fixtures.rows[0],
    spy,
  ));
  assert.equal(inflateCalls, 0, 'cross-platform bytes are rejected before decoding');

  const cap = api.testConstants.maxArchiveBytes;
  const atCap = Buffer.alloc(cap);
  atCap.set([0x1f, 0x8b, 0x08, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x03]);
  const capRow = { ...fixtures.rows[0], size: cap, sha256: sha256(atCap) };
  assert.throws(() => api.extractNixpacksExecutable(atCap, capRow, (...args) => {
    inflateCalls += 1;
    return inflateRawSync(...args);
  }));
  assert.equal(inflateCalls, 1, 'exactly-at-cap asset reaches gzip validation');
  const overCap = Buffer.alloc(cap + 1);
  const overCapRow = { ...capRow, size: overCap.length, sha256: sha256(overCap) };
  assert.throws(() => api.extractNixpacksExecutable(overCap, overCapRow, spy));

  assert.equal(inflateCalls, 1, 'over-cap asset is rejected before decompression');
});
test('installer applies the 16 MiB raw-inflate cap to a downloaded archive', async (t) => {
  const fixtures = makeFixtureSetWithPayload('linux/amd64', Buffer.alloc(16 * 1024 * 1024));
  const archive = fixtures.archives.get('linux/amd64');
  assert.ok(archive.length < 5 * 1024 * 1024);
  const run = makeRun(t, { fixtures });
  await assert.rejects(run.run(), /gzip DEFLATE stream is invalid/);
  assert.equal(run.captures.length, 2);
  assertNoFinalWrites(run.scratch);
});

test('single-member gzip uses raw inflate EOF, CRC, ISIZE, flags, and output limits', async () => {
  const api = await loadInstaller();
  const tar = makeTar(makeSyntheticElf(62));
  const archive = makeGzip(tar);
  assert.equal(api.inflateSingleGzipMember(archive).compare(tar), 0);
  const deflateBytes = archive.subarray(10, archive.length - 8);
  const probe = inflateRawSync(deflateBytes, { info: true });
  assert.equal(probe.engine.bytesWritten, deflateBytes.length);
  assert.throws(() => inflateRawSync(deflateBytes, { maxOutputLength: 16 }));

  const invalid = [];
  invalid.push(['truncated deflate', Buffer.concat([archive.subarray(0, 10), archive.subarray(10, -9), archive.subarray(-8)])]);
  const badCrc = Buffer.from(archive); badCrc[badCrc.length - 8] ^= 1; invalid.push(['bad CRC32', badCrc]);
  const badSize = Buffer.from(archive); badSize[badSize.length - 4] ^= 1; invalid.push(['bad ISIZE', badSize]);
  const optionalFlags = Buffer.from(archive); optionalFlags[3] = 4; invalid.push(['optional gzip flags', optionalFlags]);
  const garbageDeflate = Buffer.concat([archive.subarray(0, -8), Buffer.from([0xaa]), archive.subarray(-8)]); invalid.push(['appended DEFLATE junk', garbageDeflate]);
  const secondMember = Buffer.concat([archive, makeGzip(Buffer.alloc(0))]); invalid.push(['appended member with matching final empty trailer', secondMember]);
  for (const [name, bytes] of invalid) {
    assert.throws(() => api.inflateSingleGzipMember(bytes), name);
  }
});

test('plain POSIX and GNU tar records pass; malformed, extended, sparse, and appended records fail', async (t) => {
  const api = await loadInstaller();
  const payload = makeSyntheticElf(62);
  const posixTar = makeTar(payload);
  const gnuTar = makeTar(payload, { gnu: true });
  for (const [name, tar] of [['POSIX', posixTar], ['GNU', gnuTar]]) {
    await t.test(`${name} header and zero padding accepted`, () => {
      const archive = archiveForTar(tar);
      assert.equal(api.extractNixpacksExecutable(archive, rowForArchive(archive)).compare(payload), 0);
    });
  }

  const mutationCases = [
    ['bad checksum', (tar) => { tar[148] ^= 1; }, false],
    ['correct checksum prefix followed by junk', (tar) => {
      const check = Buffer.from(tar.subarray(0, 512));
      check.fill(0x20, 148, 156);
      let sum = 0; for (const byte of check) sum += byte;
      const digits = sum.toString(8).padStart(6, '0');
      tar.write(`${digits}x `, 148, 8, 'ascii');
    }, false],
    ['octal size prefix followed by junk despite recomputed checksum', (tar) => { tar.write('0000000001x ', 124, 12, 'ascii'); }, true],
    ['empty size', (tar) => { tar.fill(0x30, 124, 135); tar[135] = 0; }, true],
    ['base-256 size', (tar) => { tar.fill(0, 124, 136); tar[124] = 0x80; }, true],
    ['out-of-bounds size', (tar) => { writeOctalField(tar, 124, 12, 4096); }, true],
    ['alternate member path', (tar) => { tar.fill(0, 0, 100); tar.write('other', 0, 'ascii'); }, true],
    ['nonzero linkname', (tar) => { tar[157] = 0x78; }, true],
    ['nonzero POSIX prefix', (tar) => { tar[345] = 0x78; }, true],
    ['nonzero POSIX reserved tail', (tar) => { tar[500] = 0x78; }, true],
    ['nonzero GNU extension region', (tar) => { tar[345] = 0x78; }, true, true],
    ['nonzero payload padding', (tar) => { tar[512 + payload.length] = 0x78; }, true],
    ['octal size field without a terminator', (tar) => {
      tar.fill(0x20, 124, 136);
      tar.write('123', 133, 3, 'ascii');
    }, true],
    ['octal checksum field without a terminator', (tar) => {
      const header = tar.subarray(0, 512);
      header.fill(0x20, 148, 156);
      let sum = 0;
      for (const byte of header) sum += byte;
      header.write(sum.toString(8).padStart(8, '0'), 148, 8, 'ascii');
    }, false],
  ];
  for (const [name, mutate, rechecksum, gnu = false] of mutationCases) {
    await t.test(name, () => {
      const base = makeTar(payload, { gnu });
      const changed = Buffer.from(base);
      mutate(changed);
      if (rechecksum) setTarChecksum(changed.subarray(0, 512));
      const archive = archiveForTar(changed);
      assert.throws(() => api.extractNixpacksExecutable(archive, rowForArchive(archive)));
    });
  }

  for (const type of ['S', 'x', 'g', 'L', 'K', '1', '2', '3', '4', '5', '6', '7']) {
    await t.test(`reject tar typeflag ${type}`, () => {
      const changed = tarWithRecomputedChecksum(posixTar, (tar) => { tar[156] = type.charCodeAt(0); });
      const archive = archiveForTar(changed);
      assert.throws(() => api.extractNixpacksExecutable(archive, rowForArchive(archive)));
    });
  }

  for (const endBlocks of [0, 1]) {
    await t.test(`reject only ${endBlocks} full zero end block(s)`, () => {
      const changed = makeTar(payload, { endBlocks });
      const archive = archiveForTar(changed);
      assert.throws(() => api.extractNixpacksExecutable(archive, rowForArchive(archive)));
    });
  }

  await t.test('reject single trailing byte', () => {
    const changed = Buffer.concat([posixTar, Buffer.from([0])]);
    const archive = archiveForTar(changed);
    assert.throws(() => api.extractNixpacksExecutable(archive, rowForArchive(archive)));
  });

  await t.test('reject an appended member before the EOF blocks', () => {
    const firstEnd = 512 + Math.ceil(payload.length / 512) * 512;
    const secondTar = makeTar(makeSyntheticElf(62));
    const changed = Buffer.concat([posixTar.subarray(0, firstEnd), secondTar]);
    const archive = archiveForTar(changed);
    assert.throws(() => api.extractNixpacksExecutable(archive, rowForArchive(archive)));
  });

  await t.test('reject an appended member after the EOF blocks', () => {
    const changed = Buffer.concat([posixTar, makeTar(makeSyntheticElf(62))]);
    const archive = archiveForTar(changed);
    assert.throws(() => api.extractNixpacksExecutable(archive, rowForArchive(archive)));
  });
});

test('ELF headers require complete Linux-compatible ELF64 metadata before staging', async (t) => {
  const api = await loadInstaller();
  for (const [name, abi, type] of [['System V executable', 0, 2], ['Linux PIE', 3, 3]]) {
    await t.test(`${name} accepted`, () => {
      const elf = makeSyntheticElf(62);
      elf[7] = abi;
      elf.writeUInt16LE(type, 16);
      const archive = archiveForTar(makeTar(elf));
      assert.equal(api.extractNixpacksExecutable(archive, rowForArchive(archive)).compare(elf), 0);
    });
  }

  const invalidCases = [
    ['20-byte ELF stub', (elf) => elf.subarray(0, 20)],
    ['foreign OS ABI', (elf) => { elf[7] = 9; return elf; }],
    ['nonzero ABI version', (elf) => { elf[8] = 1; return elf; }],
    ['nonzero ELF identification padding', (elf) => { elf[9] = 1; return elf; }],
    ['invalid ELF type', (elf) => { elf.writeUInt16LE(1, 16); return elf; }],
    ['invalid ELF version', (elf) => { elf.writeUInt32LE(0, 20); return elf; }],
    ['invalid ELF header size', (elf) => { elf.writeUInt16LE(63, 52); return elf; }],
    ['foreign machine', (elf) => { elf.writeUInt16LE(183, 18); return elf; }],
  ];
  for (const [name, mutate] of invalidCases) {
    await t.test(name, async (subtest) => {
      const payload = mutate(makeSyntheticElf(62));
      const fixtures = makeFixtureSetWithPayload('linux/amd64', payload);
      const run = makeRun(subtest, { fixtures });
      await assert.rejects(run.run());
      assert.equal(run.captures.length, 2);
      assertNoFinalWrites(run.scratch);
    });
  }
});
