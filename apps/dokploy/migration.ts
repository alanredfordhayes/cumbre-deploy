import { dbUrl } from "@dokploy/server/db";
import { drizzle } from "drizzle-orm/postgres-js";
import { migrate } from "drizzle-orm/postgres-js/migrator";
import postgres from "postgres";

const sql = postgres(dbUrl, { max: 1 });
let failure = false;

try {
	const db = drizzle(sql);
	await migrate(db, { migrationsFolder: "drizzle" });
} catch (error) {
	failure = true;
	console.error("Migration failed", error);
}

try {
	await sql.end();
} catch (error) {
	failure = true;
	console.error("Migration cleanup failed", error);
}

if (!failure) {
	console.log("Migration complete");
} else {
	process.exitCode = 1;
}
