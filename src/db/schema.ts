/**
 * The shared core. Every module (numbers, work, briefs, stock, agents) builds
 * on these tables rather than keeping its own copy of people, products or tasks.
 */
import {
  bigserial,
  boolean,
  date,
  index,
  jsonb,
  pgEnum,
  pgTable,
  text,
  timestamp,
  uuid,
  type AnyPgColumn,
} from "drizzle-orm/pg-core";

const timestamps = {
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
};

/** Admin: everything incl. fixed costs. Leadership: all numbers and work.
 *  Team: create and update work. Contributor: only items assigned to them.
 *  Viewer: read-only. */
export const roleEnum = pgEnum("role", ["admin", "leadership", "team", "contributor", "viewer"]);

export const users = pgTable("users", {
  id: uuid("id").primaryKey().defaultRandom(),
  /** Always stored lower-case. This is the sign-in allow-list. */
  email: text("email").notNull().unique(),
  name: text("name"),
  role: roleEnum("role").notNull().default("viewer"),
  active: boolean("active").notNull().default(true),
  lastSignInAt: timestamp("last_sign_in_at", { withTimezone: true }),
  ...timestamps,
});

export const productStatusEnum = pgEnum("product_status", ["active", "launching", "discontinued"]);

export const products = pgTable("products", {
  id: uuid("id").primaryKey().defaultRandom(),
  sku: text("sku").notNull().unique(),
  name: text("name").notNull(),
  family: text("family"),
  status: productStatusEnum("status").notNull().default("active"),
  /** Shopify variant SKUs that map to this product. */
  shopifySkus: text("shopify_skus").array().notNull().default([]),
  /** ASIN per Amazon marketplace, e.g. { "UK": "B0...", "US": "B0..." }. */
  asins: jsonb("asins").$type<Record<string, string>>().notNull().default({}),
  /** Amazon seller SKU per marketplace. */
  amazonSkus: jsonb("amazon_skus").$type<Record<string, string>>().notNull().default({}),
  /** For bundles: component SKU -> quantity. */
  bundleContents: jsonb("bundle_contents").$type<Record<string, number>>(),
  ...timestamps,
});

export const workItemTypeEnum = pgEnum("work_item_type", [
  "project",
  "task",
  "milestone",
  "brief",
  "approval",
  "experiment",
  "seo_action",
  "po_date",
]);

export const workItemStatusEnum = pgEnum("work_item_status", [
  "not_started",
  "in_progress",
  "blocked",
  "in_review",
  "done",
  "cancelled",
]);

/** One table for all work. The calendar is a view over due/start dates here. */
export const workItems = pgTable(
  "work_items",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    type: workItemTypeEnum("type").notNull(),
    title: text("title").notNull(),
    description: text("description"),
    status: workItemStatusEnum("status").notNull().default("not_started"),
    parentId: uuid("parent_id").references((): AnyPgColumn => workItems.id, { onDelete: "cascade" }),
    ownerId: uuid("owner_id").references(() => users.id, { onDelete: "set null" }),
    startDate: date("start_date"),
    dueDate: date("due_date"),
    completedAt: timestamp("completed_at", { withTimezone: true }),
    createdById: uuid("created_by_id").references(() => users.id, { onDelete: "set null" }),
    ...timestamps,
  },
  (t) => [
    index("work_items_parent_idx").on(t.parentId),
    index("work_items_owner_idx").on(t.ownerId),
    index("work_items_due_idx").on(t.dueDate),
  ],
);

/** Who changed what, and when. Written in the same transaction as the change. */
export const auditLog = pgTable(
  "audit_log",
  {
    id: bigserial("id", { mode: "number" }).primaryKey(),
    actorId: uuid("actor_id").references(() => users.id, { onDelete: "set null" }),
    entity: text("entity").notNull(),
    entityId: text("entity_id").notNull(),
    action: text("action").notNull(),
    before: jsonb("before"),
    after: jsonb("after"),
    at: timestamp("at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("audit_log_entity_idx").on(t.entity, t.entityId)],
);

export type User = typeof users.$inferSelect;
export type Role = (typeof roleEnum.enumValues)[number];
