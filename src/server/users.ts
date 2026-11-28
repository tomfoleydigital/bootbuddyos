import { count, eq } from "drizzle-orm";
import { users, type Role, type User } from "@/db/schema";
import type { Db } from "@/db/types";
import { recordAudit } from "./audit";

export function normaliseEmail(email: string): string {
  return email.trim().toLowerCase();
}

export async function findActiveUserByEmail(db: Db, email: string): Promise<User | null> {
  const [user] = await db
    .select()
    .from(users)
    .where(eq(users.email, normaliseEmail(email)))
    .limit(1);
  return user && user.active ? user : null;
}

/**
 * Decide whether a Google account may sign in, and record the sign-in.
 *
 * Only people on the users table (the allow-list) get in. The one exception is
 * the very first sign-in: if the table is empty and the email matches
 * BOOTSTRAP_ADMIN_EMAIL, that person is created as the first admin. After that,
 * admins add everyone else, so no email address is ever written into the code.
 */
export async function authoriseSignIn(
  db: Db,
  params: { email: string | null | undefined; emailVerified: boolean; name?: string | null; bootstrapAdminEmail?: string },
): Promise<User | null> {
  if (!params.email || !params.emailVerified) return null;
  const email = normaliseEmail(params.email);

  return db.transaction(async (tx) => {
    let user = await findActiveUserByEmail(tx, email);

    if (!user && params.bootstrapAdminEmail && normaliseEmail(params.bootstrapAdminEmail) === email) {
      const [{ value: existing }] = await tx.select({ value: count() }).from(users);
      if (existing === 0) {
        [user] = await tx
          .insert(users)
          .values({ email, name: params.name ?? null, role: "admin" })
          .returning();
        await recordAudit(tx, {
          actorId: user.id,
          entity: "user",
          entityId: user.id,
          action: "bootstrap_admin",
          after: { email, role: "admin" },
        });
      }
    }

    if (!user) return null;

    const now = new Date();
    await tx.update(users).set({ lastSignInAt: now }).where(eq(users.id, user.id));
    await recordAudit(tx, { actorId: user.id, entity: "user", entityId: user.id, action: "sign_in" });
    return { ...user, lastSignInAt: now };
  });
}

/** Add someone to the allow-list, or change their role or access. Admins only. */
export async function upsertUser(
  db: Db,
  actor: Pick<User, "id" | "role">,
  input: { email: string; name?: string | null; role: Role; active?: boolean },
): Promise<User> {
  if (actor.role !== "admin") throw new Error("Only admins can manage people");
  const email = normaliseEmail(input.email);

  return db.transaction(async (tx) => {
    const [before] = await tx.select().from(users).where(eq(users.email, email)).limit(1);
    const values = { email, name: input.name ?? before?.name ?? null, role: input.role, active: input.active ?? true };
    const [after] = before
      ? await tx.update(users).set({ ...values, updatedAt: new Date() }).where(eq(users.id, before.id)).returning()
      : await tx.insert(users).values(values).returning();
    await recordAudit(tx, {
      actorId: actor.id,
      entity: "user",
      entityId: after.id,
      action: before ? "update" : "create",
      before: before ? { role: before.role, active: before.active } : undefined,
      after: { role: after.role, active: after.active },
    });
    return after;
  });
}
