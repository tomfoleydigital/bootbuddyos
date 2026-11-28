import "server-only";
import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import * as schema from "./schema";
import type { Db } from "./types";

let db: Db | undefined;

/**
 * The app's database connection, created on first use.
 * DATABASE_URL comes from Secret Manager. On Cloud Run it points at the Cloud
 * SQL socket, e.g. postgres://app:PASSWORD@localhost/bootbuddy?host=/cloudsql/PROJECT:REGION:INSTANCE
 */
export function getDb(): Db {
  if (!db) {
    const url = process.env.DATABASE_URL;
    if (!url) throw new Error("DATABASE_URL is not set");
    // Small pool: the smallest Cloud SQL tier allows about 25 connections in total.
    const client = postgres(url, { max: Number(process.env.DATABASE_POOL_MAX ?? 5), idle_timeout: 30 });
    db = drizzle(client, { schema }) as unknown as Db;
  }
  return db;
}
