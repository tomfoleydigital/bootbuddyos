import { auditLog } from "@/db/schema";
import type { Db } from "@/db/types";

export type AuditEntry = {
  actorId: string | null;
  entity: string;
  entityId: string;
  action: string;
  before?: unknown;
  after?: unknown;
};

/** Record a change. Call it with the same transaction as the change itself,
 *  so a change can never land without its audit row (or the other way round). */
export async function recordAudit(db: Db, entry: AuditEntry): Promise<void> {
  await db.insert(auditLog).values({
    actorId: entry.actorId,
    entity: entry.entity,
    entityId: entry.entityId,
    action: entry.action,
    before: entry.before ?? null,
    after: entry.after ?? null,
  });
}
