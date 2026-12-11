import { writeFileSync } from "node:fs";
import { registerHooks } from "node:module";

const markerFile = process.env.MIGRATION_MARKER_FILE;
if (!markerFile) throw new Error("MIGRATION_MARKER_FILE is required");

const marker = (name, details = {}) => {
	writeFileSync(markerFile, `${JSON.stringify({ name, ...details })}\n`, {
		flag: "a",
	});
};

const dbUrl = "postgres://fixture.invalid/test";
const sql = {
	end() {
		marker("close-called");
		return makeCloseThenable();
	},
};

function makeCloseThenable() {
	return {
		// biome-ignore lint/suspicious/noThenProperty: fixture verifies production awaits postgres-js sql.end().
		then(resolve, reject) {
			marker("close-awaited");
			if (process.env.MIGRATION_CLOSE_FAIL === "true") {
				if (process.env.MIGRATION_CLOSE_UNDEFINED === "true") {
					reject(undefined);
					return;
				}
				reject(closeError());
				return;
			}
			resolve();
		},
	};
}

const db = { __fixtureDb: true };

function migrationError() {
	return process.env.MIGRATION_FAIL_UNDEFINED === "true"
		? undefined
		: new Error("fixture migration failure");
}

function closeError() {
	return process.env.MIGRATION_CLOSE_UNDEFINED === "true"
		? undefined
		: new Error("fixture close failure");
}

function drizzleError() {
	return process.env.MIGRATION_DRIZZLE_UNDEFINED === "true"
		? undefined
		: new Error("fixture drizzle failure");
}

registerHooks({
	resolve(specifier, context, nextResolve) {
		if (
			specifier === "@dokploy/server/db" ||
			specifier === "drizzle-orm/postgres-js" ||
			specifier === "drizzle-orm/postgres-js/migrator" ||
			specifier === "postgres"
		) {
			return {
				url: `migration-fixture:${encodeURIComponent(specifier)}`,
				shortCircuit: true,
			};
		}
		return nextResolve(specifier, context);
	},
	load(url, context, nextLoad) {
		if (!url.startsWith("migration-fixture:")) return nextLoad(url, context);
		const specifier = decodeURIComponent(
			url.slice("migration-fixture:".length),
		);
		switch (specifier) {
			case "@dokploy/server/db":
				return {
					format: "module",
					shortCircuit: true,
					source: `export const dbUrl = ${JSON.stringify(dbUrl)};`,
				};
			case "drizzle-orm/postgres-js":
				return {
					format: "module",
					shortCircuit: true,
					source: `
						export const drizzle = () => {
							globalThis.__migrationFixture.mark("drizzle-called");
							if (process.env.MIGRATION_DRIZZLE_FAIL === "true") {
								throw globalThis.__migrationFixture.drizzleError();
							}
							return globalThis.__migrationFixture.db;
						};
					`,
				};
			case "drizzle-orm/postgres-js/migrator":
				return {
					format: "module",
					shortCircuit: true,
					source: `
						export const migrate = async () => {
							globalThis.__migrationFixture.mark("migration-start");
							if (process.env.MIGRATION_FAIL === "true") {
								throw globalThis.__migrationFixture.migrationError();
							}
							if (process.env.MIGRATION_FAIL_UNDEFINED === "true") {
								throw undefined;
							}
							globalThis.__migrationFixture.mark("migration-success");
						};
					`,
				};
			case "postgres":
				return {
					format: "module",
					shortCircuit: true,
					source: `
						export default () => {
							globalThis.__migrationFixture.mark("postgres-created");
							return globalThis.__migrationFixture.sql;
						};
					`,
				};
			default:
				throw new Error(`Unexpected migration fixture import: ${specifier}`);
		}
	},
});

globalThis.__migrationFixture = {
	db,
	sql,
	mark: marker,
	migrationError,
	drizzleError,
};
