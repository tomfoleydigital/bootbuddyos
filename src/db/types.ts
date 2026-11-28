import type { PgDatabase, PgQueryResultHKT } from "drizzle-orm/pg-core";
import type * as schema from "./schema";

/** Any Drizzle Postgres database with our schema: the live one, or the
 *  in-memory one the tests use. Services take this so they can be tested. */
export type Db = PgDatabase<PgQueryResultHKT, typeof schema>;
