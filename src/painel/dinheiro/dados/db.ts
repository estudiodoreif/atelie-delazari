import "server-only";
import { drizzle } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import * as schema from "./schema";

// Dinheiro's connection: the studio's own database (DATABASE_URL, the same one Payload uses), with a small
// pool of its own and Drizzle over Planej's tables in the "dinheiro" schema. Kept in a global so the dev
// server's reloads don't open a new pool each time.

const global = globalThis as unknown as { dinheiroPool?: Pool };
const pool = (global.dinheiroPool ??= new Pool({ connectionString: process.env.DATABASE_URL, max: 3 }));

export const db = drizzle(pool, { schema, casing: "snake_case" });
export type Db = typeof db;
