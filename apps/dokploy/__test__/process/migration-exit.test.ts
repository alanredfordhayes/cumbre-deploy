import { execFile } from "node:child_process";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { promisify } from "node:util";
import { afterEach, describe, expect, it } from "vitest";

const execFileAsync = promisify(execFile);
const temporaryDirectories: string[] = [];
const migrationPath = path.resolve(process.cwd(), "migration.ts");
const fixturePath = path.resolve(
	process.cwd(),
	"__test__/process/fixtures/migration-deps.mjs",
);

async function runMigration(overrides: NodeJS.ProcessEnv = {}) {
	const directory = await mkdtemp(path.join(os.tmpdir(), "dokploy-migration-"));
	temporaryDirectories.push(directory);
	const markerFile = path.join(directory, "markers.jsonl");
	const env = {
		PATH: process.env.PATH,
		HOME: directory,
		TMPDIR: directory,
		MIGRATION_MARKER_FILE: markerFile,
		...overrides,
	};
	let result: {
		stdout: string;
		stderr: string;
		status: number | null;
		signal: NodeJS.Signals | null;
	};
	try {
		const { stdout, stderr } = await execFileAsync(
			process.execPath,
			["--import", fixturePath, migrationPath],
			{ env, timeout: 8_000, maxBuffer: 1024 * 1024 },
		);
		result = { stdout, stderr, status: 0, signal: null };
	} catch (error) {
		const childError = error as Error & {
			code?: number | string;
			killed?: boolean;
			signal?: NodeJS.Signals | null;
			stdout?: string;
			stderr?: string;
		};
		if (childError.killed || childError.signal) {
			throw new Error(
				`Migration child timed out or received a signal: ${childError.message}`,
			);
		}
		if (typeof childError.code !== "number") throw error;
		result = {
			stdout: childError.stdout ?? "",
			stderr: childError.stderr ?? "",
			status: childError.code,
			signal: null,
		};
	}
	const markerText = await readFile(markerFile, "utf8").catch(() => "");
	return {
		...result,
		markers: markerText
			.split("\n")
			.filter(Boolean)
			.map(
				(line) => JSON.parse(line) as { name: string; [key: string]: unknown },
			),
	};
}

afterEach(async () => {
	await Promise.all(
		temporaryDirectories
			.splice(0)
			.map((directory) => rm(directory, { recursive: true, force: true })),
	);
});

describe("migration process exit and cleanup", () => {
	it("awaits one close and exits successfully after a successful migration", async () => {
		const result = await runMigration();
		expect(result.signal).toBeNull();
		expect(result.status).toBe(0);
		expect(result.stderr).not.toMatch(
			/ERR_MODULE_NOT_FOUND|Cannot find package|ExperimentalWarning/i,
		);
		expect(result.stdout).toContain("Migration complete");
		expect(result.markers.map(({ name }) => name)).toEqual([
			"postgres-created",
			"drizzle-called",
			"migration-start",
			"migration-success",
			"close-called",
			"close-awaited",
		]);
		expect(
			result.markers.filter(({ name }) => name === "close-called"),
		).toHaveLength(1);
		expect(
			result.markers.filter(({ name }) => name === "close-awaited"),
		).toHaveLength(1);
	});

	it("preserves migration failure, awaits one close, and exits nonzero", async () => {
		const result = await runMigration({ MIGRATION_FAIL: "true" });
		expect(result.signal).toBeNull();
		expect(result.status).toBe(1);
		expect(result.stderr).not.toMatch(
			/ERR_MODULE_NOT_FOUND|Cannot find package|ExperimentalWarning/i,
		);
		expect(`${result.stdout}\n${result.stderr}`).toContain("Migration failed");
		expect(`${result.stdout}\n${result.stderr}`).toContain(
			"fixture migration failure",
		);
		expect(result.markers.map(({ name }) => name)).toEqual([
			"postgres-created",
			"drizzle-called",
			"migration-start",
			"close-called",
			"close-awaited",
		]);
		expect(
			result.markers.filter(({ name }) => name === "close-called"),
		).toHaveLength(1);
		expect(
			result.markers.filter(({ name }) => name === "close-awaited"),
		).toHaveLength(1);
	});

	it("reports a cleanup rejection on success and exits nonzero", async () => {
		const result = await runMigration({ MIGRATION_CLOSE_FAIL: "true" });
		expect(result.signal).toBeNull();
		expect(result.status).toBe(1);
		expect(result.stderr).not.toMatch(
			/ERR_MODULE_NOT_FOUND|Cannot find package|ExperimentalWarning/i,
		);
		expect(result.stdout).not.toContain("Migration complete");
		expect(`${result.stdout}\n${result.stderr}`).toContain(
			"Migration cleanup failed",
		);
		expect(`${result.stdout}\n${result.stderr}`).toContain(
			"fixture close failure",
		);
		expect(
			result.markers.filter(({ name }) => name === "close-called"),
		).toHaveLength(1);
		expect(
			result.markers.filter(({ name }) => name === "close-awaited"),
		).toHaveLength(1);
	});

	it("reports cleanup rejection without hiding the original migration failure", async () => {
		const result = await runMigration({
			MIGRATION_FAIL: "true",
			MIGRATION_CLOSE_FAIL: "true",
		});
		expect(result.signal).toBeNull();
		expect(result.status).toBe(1);
		expect(result.stderr).not.toMatch(
			/ERR_MODULE_NOT_FOUND|Cannot find package|ExperimentalWarning/i,
		);
		expect(`${result.stdout}\n${result.stderr}`).toContain(
			"fixture migration failure",
		);
		expect(`${result.stdout}\n${result.stderr}`).toContain(
			"fixture close failure",
		);
		expect(
			result.markers.filter(({ name }) => name === "close-called"),
		).toHaveLength(1);
		expect(
			result.markers.filter(({ name }) => name === "close-awaited"),
		).toHaveLength(1);
	});
	it("treats undefined migration and cleanup rejections as failures", async () => {
		const migration = await runMigration({
			MIGRATION_FAIL_UNDEFINED: "true",
		});
		expect(migration.signal).toBeNull();
		expect(migration.status).toBe(1);
		expect(migration.markers.map(({ name }) => name)).toEqual([
			"postgres-created",
			"drizzle-called",
			"migration-start",
			"close-called",
			"close-awaited",
		]);
		expect(migration.stdout).not.toContain("Migration complete");
		expect(`${migration.stdout}\n${migration.stderr}`).toContain(
			"Migration failed",
		);

		const cleanup = await runMigration({
			MIGRATION_CLOSE_FAIL: "true",
			MIGRATION_CLOSE_UNDEFINED: "true",
		});
		expect(cleanup.signal).toBeNull();
		expect(cleanup.status).toBe(1);
		expect(cleanup.markers.map(({ name }) => name)).toEqual([
			"postgres-created",
			"drizzle-called",
			"migration-start",
			"migration-success",
			"close-called",
			"close-awaited",
		]);
		expect(cleanup.stdout).not.toContain("Migration complete");
		expect(`${cleanup.stdout}\n${cleanup.stderr}`).toContain(
			"Migration cleanup failed",
		);
	});

	it("closes the client when Drizzle initialization throws", async () => {
		const result = await runMigration({ MIGRATION_DRIZZLE_FAIL: "true" });
		expect(result.signal).toBeNull();
		expect(result.status).toBe(1);
		expect(result.markers.map(({ name }) => name)).toEqual([
			"postgres-created",
			"drizzle-called",
			"close-called",
			"close-awaited",
		]);
		expect(result.stdout).not.toContain("Migration complete");
		expect(`${result.stdout}\n${result.stderr}`).toContain("Migration failed");
		expect(`${result.stdout}\n${result.stderr}`).toContain(
			"fixture drizzle failure",
		);
	});
});
