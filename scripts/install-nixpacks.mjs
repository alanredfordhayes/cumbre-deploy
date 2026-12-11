import { createHash } from 'node:crypto';
import fs from 'node:fs';
import https from 'node:https';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { crc32, inflateRawSync } from 'node:zlib';

const VERSION = '1.41.0';
const MANIFEST_HEADER = 'nixpacks-asset-manifest-v1';
const LICENSE_BYTES = 1070;
const LICENSE_SHA256 = 'e15b5627f95225fa6d89176e806daa0abcad491006db7da981905a769d2d8f46';
const MAX_HEADER_BYTES = 16 * 1024;
const MAX_LOCATION_BYTES = 8 * 1024;
const MAX_ARCHIVE_BYTES = 5 * 1024 * 1024;
const MAX_EXECUTABLE_BYTES = 16 * 1024 * 1024;
const REQUEST_DEADLINE_MS = 30_000;
const CDN_HOST = 'release-assets.githubusercontent.com';
const RELEASE_URL = 'https://github.com/railwayapp/nixpacks/releases/download/v1.41.0/';

const ROWS = Object.freeze([
  Object.freeze({
    version: VERSION,
    platform: 'linux/amd64',
    assetId: '308363245',
    basename: 'nixpacks-v1.41.0-x86_64-unknown-linux-musl.tar.gz',
    size: 3_717_141,
    sha256: '0f55de7874507b9cf7502113120bd96f2ab6979f78d10eaf2eb2ade9207b3af6',
    cdnPath: '/github-production-release-asset/474540881/ca060ad0-7ddc-4dc5-9ace-ff18a749f965',
    machine: 62,
    nodeArch: 'x64',
  }),
  Object.freeze({
    version: VERSION,
    platform: 'linux/arm64',
    assetId: '308363265',
    basename: 'nixpacks-v1.41.0-aarch64-unknown-linux-musl.tar.gz',
    size: 4_111_227,
    sha256: '912bd02dd2bb6f9c3a9ed965fe8a68b4aa318dc7a2546e2eca6f2806a894ba39',
    cdnPath: '/github-production-release-asset/474540881/cb9faa93-1dbb-43b5-95f1-38bd70ef7b84',
    machine: 183,
    nodeArch: 'arm64',
  }),
]);

const SOURCE_DIR = path.dirname(fileURLToPath(import.meta.url));
const DEFAULT_PATHS = Object.freeze({
  manifest: path.join(SOURCE_DIR, 'nixpacks-v1.41.0.manifest'),
  license: path.join(SOURCE_DIR, 'nixpacks-v1.41.0.LICENSE'),
  binary: '/usr/local/bin/nixpacks',
  installedLicense: '/usr/local/share/doc/nixpacks/LICENSE',
});

class InstallError extends Error {
  constructor(message) {
    super(message);
    this.name = 'InstallError';
  }
}

function fail(message) {
  throw new InstallError(message);
}

function isBufferLike(value) {
  return Buffer.isBuffer(value) || value instanceof Uint8Array;
}

function strictAscii(bytes, label) {
  if (!isBufferLike(bytes)) fail(`${label} is unavailable`);
  const buffer = Buffer.from(bytes);
  for (const byte of buffer) {
    if (byte > 0x7f) fail(`${label} must be ASCII`);
  }
  return buffer.toString('ascii');
}

function rowAssociations() {
  return ROWS.map(({ version, platform, assetId, basename, cdnPath }) => ({
    version,
    platform,
    assetId,
    basename,
    cdnPath,
  }));
}

export function parseManifest(input) {
  const text = strictAscii(input, 'asset manifest');
  if (!text.endsWith('\n') || text.includes('\r') || text.includes('\0')) {
    fail('asset manifest framing is invalid');
  }
  const lines = text.slice(0, -1).split('\n');
  if (lines.length !== 3 || lines[0] !== MANIFEST_HEADER) {
    fail('asset manifest schema is invalid');
  }

  const expected = rowAssociations();
  const parsed = [];
  for (let index = 0; index < 2; index += 1) {
    const fields = lines[index + 1].split('|');
    if (fields.length !== 7) fail('asset manifest row schema is invalid');
    const [version, platform, assetId, basename, sizeText, sha256, cdnPath] = fields;
    const association = expected[index];
    if (
      version !== VERSION ||
      platform !== association.platform ||
      assetId !== association.assetId ||
      basename !== association.basename ||
      cdnPath !== association.cdnPath
    ) {
      fail('asset manifest row identity is invalid');
    }
    if (!/^(0|[1-9][0-9]*)$/.test(sizeText)) fail('asset manifest size is invalid');
    const size = Number(sizeText);
    if (!Number.isSafeInteger(size) || size < 18 || size > MAX_ARCHIVE_BYTES) {
      fail('asset manifest size is outside the permitted range');
    }
    if (!/^[0-9a-f]{64}$/.test(sha256)) fail('asset manifest digest is invalid');
    parsed.push(Object.freeze({
      version,
      platform,
      assetId,
      basename,
      size,
      sha256,
      cdnPath,
      machine: ROWS[index].machine,
      nodeArch: ROWS[index].nodeArch,
    }));
  }
  if (new Set(parsed.map((row) => row.platform)).size !== 2) {
    fail('asset manifest platforms are not unique');
  }
  return Object.freeze(parsed);
}

export function validateLicense(input) {
  if (!isBufferLike(input)) fail('first-party license is unavailable');
  const bytes = Buffer.from(input);
  if (bytes.length !== LICENSE_BYTES) fail('first-party license length is invalid');
  const digest = createHash('sha256').update(bytes).digest('hex');
  if (digest !== LICENSE_SHA256) fail('first-party license digest is invalid');
  return bytes;
}

export function normalizeTargetPlatform(targetPlatform) {
  if (targetPlatform === 'linux/amd64') return 'linux/amd64';
  if (targetPlatform === 'linux/arm64' || targetPlatform === 'linux/arm64/v8') {
    return 'linux/arm64';
  }
  fail('unsupported target platform');
}

function validateVersion(version) {
  if (version !== VERSION) fail('unsupported Nixpacks version');
}

function validateRuntime(row, runtime) {
  if (!runtime || runtime.platform !== 'linux' || runtime.arch !== row.nodeArch) {
    fail('Node runtime does not match the requested Linux platform');
  }
}

function trimOws(value) {
  return value.replace(/^[\t ]+|[\t ]+$/g, '');
}

function rawHeaderValues(response, wantedName) {
  const rawHeaders = response.rawHeaders;
  if (!Array.isArray(rawHeaders) || rawHeaders.length % 2 !== 0) {
    fail('HTTP response headers are malformed');
  }
  const values = [];
  for (let index = 0; index < rawHeaders.length; index += 2) {
    const name = rawHeaders[index];
    const value = rawHeaders[index + 1];
    if (typeof name !== 'string' || typeof value !== 'string') {
      fail('HTTP response headers are malformed');
    }
    if (name.toLowerCase() === wantedName) values.push(value);
  }
  return values;
}

function hasRawHeader(response, name) {
  return rawHeaderValues(response, name).length !== 0;
}

function exactlyOneHeader(response, name) {
  const values = rawHeaderValues(response, name);
  if (values.length !== 1) fail(`HTTP response must contain exactly one ${name} header`);
  return trimOws(values[0]);
}

function validateCommonResponse(response, expectedStatus) {
  if (!response || response.httpVersion !== '1.1') fail('HTTP response version is not permitted');
  if (response.statusCode !== expectedStatus) fail('HTTP response status is not permitted');
  if (hasRawHeader(response, 'transfer-encoding')) fail('HTTP transfer encoding is not permitted');
  if (hasRawHeader(response, 'content-encoding')) fail('HTTP content encoding is not permitted');
  if (hasRawHeader(response, 'trailer')) fail('HTTP trailers are not permitted');
}

function validQuery(query) {
  if (query.length === 0) return false;
  for (let index = 0; index < query.length; index += 1) {
    const character = query[index];
    if (character === '%') {
      if (index + 2 >= query.length || !/^[0-9a-fA-F]{2}$/.test(query.slice(index + 1, index + 3))) {
        return false;
      }
      const decoded = Number.parseInt(query.slice(index + 1, index + 3), 16);
      if (decoded <= 0x1f || decoded === 0x7f || decoded === 0x5c) return false;
      index += 2;
      continue;
    }
    if (!/[A-Za-z0-9\-._~!$&'()*+,;=:@/?]/.test(character)) return false;
  }
  return true;
}

export function validateLocation(location, row) {
  if (typeof location !== 'string') fail('HTTP redirect location is invalid');
  const value = trimOws(location);
  if (Buffer.byteLength(value, 'utf8') > MAX_LOCATION_BYTES) {
    fail('HTTP redirect location exceeds its limit');
  }
  const prefix = `https://${CDN_HOST}${row.cdnPath}?`;
  if (!value.startsWith(prefix)) fail('HTTP redirect destination is not permitted');
  const query = value.slice(prefix.length);
  if (!validQuery(query)) fail('HTTP redirect query is invalid');
  return `${row.cdnPath}?${query}`;
}

function validateResponseHeaders(response, row, hop) {
  if (hop === 1) {
    validateCommonResponse(response, 302);
    if (exactlyOneHeader(response, 'content-length') !== '0') {
      fail('HTTP redirect framing is invalid');
    }
    const location = exactlyOneHeader(response, 'location');
    return { expectedBodyBytes: 0, requestTarget: validateLocation(location, row) };
  }

  validateCommonResponse(response, 200);
  if (rawHeaderValues(response, 'location').length !== 0) {
    fail('HTTP asset response must not redirect');
  }
  const contentLength = exactlyOneHeader(response, 'content-length');
  if (!/^(0|[1-9][0-9]*)$/.test(contentLength) || Number(contentLength) !== row.size) {
    fail('HTTP asset framing does not match the pinned length');
  }
  if (row.size > MAX_ARCHIVE_BYTES) fail('HTTP asset exceeds its size limit');
  return { expectedBodyBytes: row.size, requestTarget: null };
}

function assertNoTrailers(response) {
  if (
    (Array.isArray(response.rawTrailers) && response.rawTrailers.length !== 0) ||
    (response.trailers && Object.keys(response.trailers).length !== 0)
  ) {
    fail('HTTP response trailers are not permitted');
  }
}

function createRequestOptions(row, hop, target, agent) {
  if (hop === 1) {
    const requestPath = `/railwayapp/nixpacks/releases/download/v${VERSION}/${row.basename}`;
    return {
      protocol: 'https:',
      hostname: 'github.com',
      port: 443,
      method: 'GET',
      path: requestPath,
      headers: { Connection: 'close' },
      agent,
      maxHeaderSize: MAX_HEADER_BYTES,
      httpValidation: 'strict',
    };
  }
  return {
    protocol: 'https:',
    hostname: CDN_HOST,
    port: 443,
    method: 'GET',
    path: target,
    headers: { Connection: 'close' },
    agent,
    maxHeaderSize: MAX_HEADER_BYTES,
    httpValidation: 'strict',
  };
}

function safeDestroy(value) {
  try {
    value?.destroy?.();
  } catch {
    // Best-effort teardown must not replace the original fail-closed error.
  }
}

function requestHop(options, row, hop, state, dependencies) {
  return new Promise((resolve, reject) => {
    let request;
    let response;
    let settled = false;
    let responseSeen = false;
    let responseEnded = false;
    let lateError = false;
    let received = 0;
    const chunks = [];

    let deadlineRejector;
    const rejectOnce = (message) => {
      if (settled) return;
      settled = true;
      if (state.deadlineRejector === deadlineRejector) state.deadlineRejector = null;
      safeDestroy(request);
      safeDestroy(response);
      reject(new InstallError(message));
    };
    deadlineRejector = () => rejectOnce('absolute HTTPS request deadline exceeded');
    state.deadlineRejector = deadlineRejector;

    const noteTransportError = () => {
      if (settled) {
        lateError = true;
        return;
      }
      if (responseEnded) {
        lateError = true;
        return;
      }
      rejectOnce('HTTPS transport failed');
    };

    const onResponse = (incoming) => {
      if (settled) {
        safeDestroy(incoming);
        return;
      }
      if (responseSeen) {
        safeDestroy(incoming);
        rejectOnce('HTTP response contains more than one message');
        return;
      }
      responseSeen = true;
      response = incoming;
      state.activeResponse = incoming;
      if (incoming.socket) state.activeSocket = incoming.socket;
      try {
        state.checkDeadline();
        const validated = validateResponseHeaders(incoming, row, hop);
        incoming.on('data', (chunk) => {
          if (settled) return;
          try {
            state.checkDeadline();
            const bytes = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
            if (received + bytes.length > validated.expectedBodyBytes) {
              rejectOnce('HTTP response body exceeds its pinned length');
              return;
            }
            received += bytes.length;
            if (bytes.length !== 0) chunks.push(bytes);
          } catch (error) {
            rejectOnce(error instanceof InstallError ? error.message : 'HTTP response body failed');
          }
        });
        incoming.on('aborted', () => rejectOnce('HTTP response was aborted'));
        incoming.on('error', () => {
          if (responseEnded) lateError = true;
          else rejectOnce('HTTP response failed');
        });
        incoming.on('close', () => {
          if (!responseEnded && !settled) rejectOnce('HTTP response closed prematurely');
        });
        incoming.on('end', () => {
          if (settled) return;
          try {
            state.checkDeadline();
            responseEnded = true;
            if (incoming.complete !== true) fail('HTTP response is incomplete');
            assertNoTrailers(incoming);
            if (received !== validated.expectedBodyBytes) fail('HTTP response body length is incomplete');
            dependencies.setImmediate(() => {
              if (settled) return;
              try {
                state.checkDeadline();
                if (lateError) fail('HTTP parser reported an error');
                if (state.deadlineRejector === deadlineRejector) state.deadlineRejector = null;
                settled = true;
                resolve({
                  body: Buffer.concat(chunks, received),
                  requestTarget: validated.requestTarget,
                });
              } catch (error) {
                rejectOnce(error instanceof InstallError ? error.message : 'HTTP response failed');
              }
            });
          } catch (error) {
            rejectOnce(error instanceof InstallError ? error.message : 'HTTP response failed');
          }
        });
      } catch (error) {
        rejectOnce(error instanceof InstallError ? error.message : 'HTTP response failed');
      }
    };

    try {
      state.checkDeadline();
      request = dependencies.request(options, onResponse);
      state.activeRequest = request;
      // The Node parser's byte cap remains active; zero disables only rawHeaders count truncation.
      request.maxHeadersCount = 0;
      request.on('socket', (socket) => {
        state.activeSocket = socket;
        if (state.timedOut) safeDestroy(socket);
      });
      request.on('error', noteTransportError);
      request.on('information', () => rejectOnce('HTTP informational responses are not permitted'));
      request.on('upgrade', (_incoming, socket) => {
        rejectOnce('HTTP protocol upgrades are not permitted');
        safeDestroy(socket);
      });
      request.on('connect', (_incoming, socket) => {
        rejectOnce('HTTP tunnels are not permitted');
        safeDestroy(socket);
      });
      request.end();
    } catch (error) {
      rejectOnce(error instanceof InstallError ? error.message : 'HTTPS request could not be started');
    }
  });
}

function extractTarPayload(tar) {
  if (!Buffer.isBuffer(tar) || tar.length < 512 + 1024 || tar.length % 512 !== 0) {
    fail('tar record framing is invalid');
  }
  const header = tar.subarray(0, 512);
  const expectedName = Buffer.from('nixpacks', 'ascii');
  if (!header.subarray(0, expectedName.length).equals(expectedName) || !header.subarray(expectedName.length, 100).every((byte) => byte === 0)) {
    fail('tar member name is invalid');
  }
  if (!header.subarray(157, 257).every((byte) => byte === 0)) fail('tar linkname is invalid');
  if (header[156] !== 0x30) fail('tar member type is invalid');

  const magic = header.subarray(257, 265);
  const posix = magic.subarray(0, 6).equals(Buffer.from('ustar\0', 'binary')) &&
    magic.subarray(6, 8).equals(Buffer.from('00', 'ascii'));
  const gnu = magic.equals(Buffer.from('ustar  \0', 'binary'));
  if (!posix && !gnu) fail('tar format is not permitted');
  if (posix) {
    if (!header.subarray(345, 500).every((byte) => byte === 0) || !header.subarray(500, 512).every((byte) => byte === 0)) {
      fail('POSIX tar prefix or reserved padding is not zero');
    }
  } else if (!header.subarray(345, 512).every((byte) => byte === 0)) {
    fail('GNU tar extension region is not zero');
  }

  const parseOctalField = (field, name) => {
    let offset = 0;
    while (offset < field.length && field[offset] === 0x20) offset += 1;
    const start = offset;
    while (offset < field.length && field[offset] >= 0x30 && field[offset] <= 0x37) offset += 1;
    if (offset === start) fail(`tar ${name} field is invalid`);
    const digits = field.subarray(start, offset).toString('ascii');
    const terminatorStart = offset;
    while (offset < field.length && (field[offset] === 0 || field[offset] === 0x20)) offset += 1;
    if (offset === terminatorStart || offset !== field.length) fail(`tar ${name} field is invalid`);
    const value = Number.parseInt(digits, 8);
    if (!Number.isSafeInteger(value)) fail(`tar ${name} field is out of range`);
    return value;
  };

  const memberSize = parseOctalField(header.subarray(124, 136), 'size');
  const storedChecksum = parseOctalField(header.subarray(148, 156), 'checksum');
  const checksumHeader = Buffer.from(header);
  checksumHeader.fill(0x20, 148, 156);
  let calculatedChecksum = 0;
  for (const byte of checksumHeader) calculatedChecksum += byte;
  if (storedChecksum !== calculatedChecksum) fail('tar header checksum is invalid');
  if (memberSize === 0 || memberSize > MAX_EXECUTABLE_BYTES) fail('tar member size is invalid');

  const paddedSize = Math.ceil(memberSize / 512) * 512;
  const payloadEnd = 512 + memberSize;
  const paddedEnd = 512 + paddedSize;
  if (paddedEnd + 1024 > tar.length) fail('tar member exceeds archive bounds');
  if (!tar.subarray(payloadEnd, paddedEnd).every((byte) => byte === 0)) fail('tar payload padding is not zero');
  for (let offset = paddedEnd; offset < tar.length; offset += 512) {
    if (!tar.subarray(offset, offset + 512).every((byte) => byte === 0)) {
      fail('tar archive contains an extra member or nonzero trailing data');
    }
  }
  return Buffer.from(tar.subarray(512, payloadEnd));
}

export function inflateSingleGzipMember(archive, inflate = inflateRawSync) {
  if (!Buffer.isBuffer(archive) || archive.length < 18 || archive.length > MAX_ARCHIVE_BYTES) {
    fail('gzip archive length is invalid');
  }
  if (
    archive[0] !== 0x1f || archive[1] !== 0x8b || archive[2] !== 0x08 || archive[3] !== 0
  ) {
    fail('gzip header or flags are invalid');
  }
  const deflateBytes = archive.subarray(10, archive.length - 8);
  if (deflateBytes.length === 0) fail('gzip DEFLATE stream is empty');
  const expectedCrc = archive.readUInt32LE(archive.length - 8);
  const expectedSize = archive.readUInt32LE(archive.length - 4);
  let result;
  try {
    result = inflate(deflateBytes, { info: true, maxOutputLength: MAX_EXECUTABLE_BYTES });
  } catch {
    fail('gzip DEFLATE stream is invalid');
  }
  if (!result || !Buffer.isBuffer(result.buffer) || !result.engine) fail('gzip decoder result is invalid');
  const output = result.buffer;
  if (result.engine.bytesWritten !== deflateBytes.length) fail('gzip stream has trailing or concatenated data');
  if (output.length > MAX_EXECUTABLE_BYTES) fail('gzip output exceeds its limit');
  if (crc32(output) !== expectedCrc || output.length !== expectedSize) fail('gzip trailer checksum or size is invalid');
  return output;
}

export function extractNixpacksExecutable(archive, row, inflate = inflateRawSync) {
  if (!Buffer.isBuffer(archive) || archive.length !== row.size || archive.length > MAX_ARCHIVE_BYTES) {
    fail('compressed asset length does not match the manifest');
  }
  const digest = createHash('sha256').update(archive).digest('hex');
  if (digest !== row.sha256) fail('compressed asset digest does not match the manifest');
  const tar = inflateSingleGzipMember(archive, inflate);
  const executable = extractTarPayload(tar);
  if (executable.length < 64) fail('ELF header is truncated');
  if (executable[0] !== 0x7f || executable[1] !== 0x45 || executable[2] !== 0x4c || executable[3] !== 0x46) {
    fail('asset is not an ELF executable');
  }
  if (
    executable[4] !== 2 ||
    executable[5] !== 1 ||
    executable[6] !== 1 ||
    (executable[7] !== 0 && executable[7] !== 3) ||
    executable[8] !== 0 ||
    !executable.subarray(9, 16).every((byte) => byte === 0)
  ) {
    fail('ELF header is not Linux-compatible ELF64 little-endian');
  }
  const type = executable.readUInt16LE(16);
  if (type !== 2 && type !== 3) fail('ELF file type is not executable');
  if (executable.readUInt32LE(20) !== 1 || executable.readUInt16LE(52) !== 64) {
    fail('ELF header metadata is invalid');
  }
  if (executable.readUInt16LE(18) !== row.machine) fail('ELF machine does not match the selected platform');
  return executable;
}

function getManifestAndLicense(dependencies) {
  let manifest;
  let license;
  try {
    manifest = Object.hasOwn(dependencies, 'manifestBytes')
      ? dependencies.manifestBytes
      : fs.readFileSync(dependencies.paths.manifest);
    license = Object.hasOwn(dependencies, 'licenseBytes')
      ? dependencies.licenseBytes
      : fs.readFileSync(dependencies.paths.license);
  } catch {
    fail('pinned manifest or license is unavailable');
  }
  const rows = parseManifest(manifest);
  const verifiedLicense = validateLicense(license);
  return { rows, verifiedLicense };
}

function createClockState(clock, destroyActive) {
  const now = clock.now;
  const start = now();
  const deadline = start + REQUEST_DEADLINE_MS;
  const state = {
    activeRequest: null,
    activeResponse: null,
    activeSocket: null,
    deadlineRejector: null,
    timedOut: false,
    checkDeadline() {
      if (state.timedOut || now() >= deadline) {
        state.timedOut = true;
        destroyActive();
        fail('absolute HTTPS request deadline exceeded');
      }
    },
  };
  const timer = clock.setTimeout(() => {
    state.timedOut = true;
    destroyActive();
    state.deadlineRejector?.();
  }, REQUEST_DEADLINE_MS);
  return { state, timer, deadline };
}

function writeStagedFiles(binary, licenseBytes, binaryPath, licensePath, removeStage = fs.rmSync) {
  const binaryDirectory = path.dirname(binaryPath);
  const licenseDirectory = path.dirname(licensePath);
  let binaryStage;
  let licenseStage;
  let binaryPublished = false;
  let licensePublished = false;
  let operationError;
  try {
    fs.mkdirSync(binaryDirectory, { recursive: true, mode: 0o755 });
    fs.mkdirSync(licenseDirectory, { recursive: true, mode: 0o755 });
    if (fs.existsSync(binaryPath) || fs.existsSync(licensePath)) fail('Nixpacks destination already exists');
    binaryStage = fs.mkdtempSync(path.join(binaryDirectory, '.nixpacks-stage-'));
    licenseStage = fs.mkdtempSync(path.join(licenseDirectory, '.nixpacks-stage-'));
    const stagedBinary = path.join(binaryStage, 'nixpacks');
    const stagedLicense = path.join(licenseStage, 'LICENSE');
    fs.writeFileSync(stagedBinary, binary, { flag: 'wx', mode: 0o600 });
    fs.chmodSync(stagedBinary, 0o755);
    fs.writeFileSync(stagedLicense, licenseBytes, { flag: 'wx', mode: 0o600 });
    fs.chmodSync(stagedLicense, 0o644);
    fs.linkSync(stagedBinary, binaryPath);
    binaryPublished = true;
    fs.linkSync(stagedLicense, licensePath);
    licensePublished = true;
    fs.unlinkSync(stagedBinary);
    fs.unlinkSync(stagedLicense);
  } catch (error) {
    operationError = error;
  }

  let cleanupFailed = false;
  if (binaryStage) {
    try { removeStage(binaryStage, { recursive: true, force: true }); } catch { cleanupFailed = true; }
  }
  if (licenseStage) {
    try { removeStage(licenseStage, { recursive: true, force: true }); } catch { cleanupFailed = true; }
  }

  if (cleanupFailed || operationError) {
    if (licensePublished) {
      try { fs.unlinkSync(licensePath); } catch { /* best-effort rollback */ }
    }
    if (binaryPublished) {
      try { fs.unlinkSync(binaryPath); } catch { /* best-effort rollback */ }
    }
  }
  if (cleanupFailed) fail('staged Nixpacks installation cleanup failed');
  if (operationError instanceof InstallError) throw operationError;
  if (operationError) fail('staged Nixpacks installation failed');
}

function resolveDependencies(testDependencies = {}) {
  const clockInput = testDependencies.clock ?? {};
  const clock = {
    now: clockInput.now ?? (() => Number(process.hrtime.bigint()) / 1_000_000),
    setTimeout: clockInput.setTimeout ?? globalThis.setTimeout,
    clearTimeout: clockInput.clearTimeout ?? globalThis.clearTimeout,
  };
  return {
    ...testDependencies,
    paths: { ...DEFAULT_PATHS, ...(testDependencies.paths ?? {}) },
    runtime: testDependencies.runtime ?? { platform: process.platform, arch: process.arch },
    request: testDependencies.request ?? https.request,
    createAgent: testDependencies.createAgent ?? (() => new https.Agent({
      keepAlive: false,
      maxSockets: 1,
      maxTotalSockets: 1,
      maxFreeSockets: 0,
      maxCachedSessions: 0,
      rejectUnauthorized: true,
    })),
    inflateRawSync: testDependencies.inflateRawSync ?? inflateRawSync,
    removeStage: testDependencies.removeStage ?? fs.rmSync,
    clock,
    setImmediate: testDependencies.setImmediate ?? globalThis.setImmediate,
  };
}

async function installWithDependencies(config, testDependencies = {}) {
  const dependencies = resolveDependencies(testDependencies);
  validateVersion(config?.version);
  const platform = normalizeTargetPlatform(config?.targetPlatform);
  const parsedRows = getManifestAndLicense(dependencies);
  const row = parsedRows.rows.find((candidate) => candidate.platform === platform);
  if (!row) fail('asset manifest has no row for the selected platform');
  validateRuntime(row, dependencies.runtime);

  const agent = dependencies.createAgent();
  let timer;
  let state;
  const destroyActive = () => {
    safeDestroy(state?.activeRequest);
    safeDestroy(state?.activeResponse);
    safeDestroy(state?.activeSocket);
  };
  try {
    const timing = createClockState(dependencies.clock, destroyActive);
    state = timing.state;
    timer = timing.timer;
    state.checkDeadline();
    const first = createRequestOptions(row, 1, null, agent);
    const firstResult = await requestHop(first, row, 1, state, dependencies);
    if (firstResult.body.length !== 0) fail('HTTP redirect carried an entity body');
    state.activeRequest = null;
    state.activeResponse = null;
    state.activeSocket = null;

    state.checkDeadline();
    const second = createRequestOptions(row, 2, firstResult.requestTarget, agent);
    const archiveResult = await requestHop(second, row, 2, state, dependencies);
    state.checkDeadline();
    const executable = extractNixpacksExecutable(archiveResult.body, row, dependencies.inflateRawSync);
    writeStagedFiles(executable, parsedRows.verifiedLicense, dependencies.paths.binary, dependencies.paths.installedLicense, dependencies.removeStage);
  } finally {
    destroyActive();
    if (timer !== undefined) {
      try { dependencies.clock.clearTimeout(timer); } catch { /* best-effort timer cleanup */ }
    }
    try { agent?.destroy?.(); } catch { /* best-effort agent cleanup */ }
  }
}

export function installNixpacksForTest(config, dependencies = {}) {
  return installWithDependencies(config, dependencies);
}

export async function runCli(args = process.argv.slice(2)) {
  if (!Array.isArray(args) || args.length !== 2) fail('expected Nixpacks version and target platform arguments');
  return installWithDependencies({ version: args[0], targetPlatform: args[1] });
}

const isDirectExecution = process.argv[1] &&
  pathToFileURL(path.resolve(process.argv[1])).href === import.meta.url;
if (isDirectExecution) {
  runCli().catch((error) => {
    const message = error instanceof InstallError ? error.message : 'unexpected installer failure';
    process.stderr.write(`nixpacks install failed: ${message}\n`);
    process.exitCode = 1;
  });
}

export const testConstants = Object.freeze({
  version: VERSION,
  manifestHeader: MANIFEST_HEADER,
  licenseBytes: LICENSE_BYTES,
  licenseSha256: LICENSE_SHA256,
  maxHeaderBytes: MAX_HEADER_BYTES,
  maxLocationBytes: MAX_LOCATION_BYTES,
  maxArchiveBytes: MAX_ARCHIVE_BYTES,
  maxExecutableBytes: MAX_EXECUTABLE_BYTES,
  requestDeadlineMs: REQUEST_DEADLINE_MS,
  rows: ROWS,
});
