import initSqlJs, { type Database as SqlDatabase, type SqlJsStatic } from "sql.js";
import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import { basename, dirname, join } from "node:path";
import { NextRequest, NextResponse } from "next/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type StoredState = {
  characters: unknown[];
  activeId?: unknown;
  profile?: unknown;
  aiSettings?: unknown;
};

const requestedDatabaseName = basename(process.env.KINDRED_DATABASE_NAME || "kindred.sqlite");
const databaseName = /^[\w][\w.-]*$/.test(requestedDatabaseName) ? requestedDatabaseName : "kindred.sqlite";
const databasePath = join(process.cwd(), "data", databaseName);
const globalForDatabase = globalThis as typeof globalThis & { kindredDatabase?: Promise<SqlDatabase> };

function getDatabase() {
  if (!globalForDatabase.kindredDatabase) {
    globalForDatabase.kindredDatabase = (async () => {
      mkdirSync(dirname(databasePath), { recursive: true });
      const SQL: SqlJsStatic = await initSqlJs({ locateFile: () => join(process.cwd(), "node_modules", "sql.js", "dist", "sql-wasm.wasm") });
      const database = existsSync(databasePath)
        ? new SQL.Database(new Uint8Array(readFileSync(databasePath)))
        : new SQL.Database();
      database.run(`
        CREATE TABLE IF NOT EXISTS app_state (
          id INTEGER PRIMARY KEY CHECK (id = 1),
          payload TEXT NOT NULL,
          updated_at TEXT NOT NULL
        )
      `);
      return database;
    })();
  }
  return globalForDatabase.kindredDatabase;
}

function persistDatabase(database: SqlDatabase) {
  const temporaryPath = `${databasePath}.tmp`;
  writeFileSync(temporaryPath, Buffer.from(database.export()));
  renameSync(temporaryPath, databasePath);
}

export async function GET() {
  try {
    const database = await getDatabase();
    const rows = database.exec("SELECT payload FROM app_state WHERE id = 1");
    const payload = rows[0]?.values[0]?.[0];
    return NextResponse.json({ state: typeof payload === "string" ? JSON.parse(payload) : null });
  } catch (error) {
    console.error("Could not read Kindred's local database:", error);
    return NextResponse.json({ error: "Could not read the local database." }, { status: 500 });
  }
}

export async function PUT(request: NextRequest) {
  let body: { state?: StoredState } | null;
  try {
    body = await request.json() as { state?: StoredState };
  } catch {
    return NextResponse.json({ error: "Send a valid app state." }, { status: 400 });
  }

  const state = body?.state;
  if (!state || typeof state !== "object" || !Array.isArray(state.characters)) {
    return NextResponse.json({ error: "The app state is missing its character list." }, { status: 400 });
  }

  try {
    const database = await getDatabase();
    database.run(
      `INSERT INTO app_state (id, payload, updated_at) VALUES (1, ?, ?)
       ON CONFLICT(id) DO UPDATE SET payload = excluded.payload, updated_at = excluded.updated_at`,
      [JSON.stringify(state), new Date().toISOString()],
    );
    persistDatabase(database);
    return NextResponse.json({ saved: true });
  } catch (error) {
    console.error("Could not save Kindred's local database:", error);
    return NextResponse.json({ error: "Could not save to the local database." }, { status: 500 });
  }
}
