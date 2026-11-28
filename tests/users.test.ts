import { beforeEach, describe, expect, it } from "vitest";
import { auditLog, users } from "@/db/schema";
import type { Db } from "@/db/types";
import { authoriseSignIn, findActiveUserByEmail, upsertUser } from "@/server/users";
import { testDb } from "./db";

let db: Db;
beforeEach(async () => {
  db = await testDb();
});

const signIn = (email: string, extra: Partial<Parameters<typeof authoriseSignIn>[1]> = {}) =>
  authoriseSignIn(db, { email, emailVerified: true, bootstrapAdminEmail: "owner@example.com", ...extra });

describe("sign-in allow-list", () => {
  it("lets the bootstrap email in as the first admin when nobody exists yet", async () => {
    const user = await signIn("Owner@Example.com", { name: "Owner" });
    expect(user?.role).toBe("admin");
    expect(user?.email).toBe("owner@example.com");
  });

  it("does not create a second bootstrap admin once people exist", async () => {
    await db.insert(users).values({ email: "someone@example.com", role: "team" });
    expect(await signIn("owner@example.com")).toBeNull();
  });

  it("refuses anyone not on the list", async () => {
    await signIn("owner@example.com");
    expect(await signIn("stranger@example.com")).toBeNull();
  });

  it("refuses unverified Google emails, even the bootstrap one", async () => {
    expect(await signIn("owner@example.com", { emailVerified: false })).toBeNull();
  });

  it("refuses people who have been switched off", async () => {
    const admin = (await signIn("owner@example.com"))!;
    await upsertUser(db, admin, { email: "gaz@example.com", role: "leadership" });
    expect(await signIn("gaz@example.com")).not.toBeNull();
    await upsertUser(db, admin, { email: "gaz@example.com", role: "leadership", active: false });
    expect(await signIn("gaz@example.com")).toBeNull();
    expect(await findActiveUserByEmail(db, "gaz@example.com")).toBeNull();
  });
});

describe("managing people", () => {
  it("only admins can add people", async () => {
    const admin = (await signIn("owner@example.com"))!;
    const team = await upsertUser(db, admin, { email: "team@example.com", role: "team" });
    await expect(upsertUser(db, team, { email: "x@example.com", role: "admin" })).rejects.toThrow(/Only admins/);
  });

  it("records every change in the audit log", async () => {
    const admin = (await signIn("owner@example.com"))!;
    await upsertUser(db, admin, { email: "gaz@example.com", role: "team" });
    await upsertUser(db, admin, { email: "gaz@example.com", role: "leadership" });
    const rows = await db.select().from(auditLog);
    const actions = rows.map((r) => r.action);
    expect(actions).toEqual(["bootstrap_admin", "sign_in", "create", "update"]);
    expect(rows[3].before).toEqual({ role: "team", active: true });
    expect(rows[3].after).toEqual({ role: "leadership", active: true });
  });
});
