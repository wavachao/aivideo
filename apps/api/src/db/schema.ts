import type { Project } from "@scenesvg/schema";
import {
  index,
  integer,
  jsonb,
  pgTable,
  text,
  timestamp,
  unique,
} from "drizzle-orm/pg-core";

export const projects = pgTable(
  "projects",
  {
    id: text().primaryKey(),
    workspaceId: text("workspace_id").notNull(),
    title: text().notNull(),
    currentRevision: integer("current_revision").notNull(),
    deletedAt: timestamp("deleted_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [index("projects_workspace_idx").on(table.workspaceId, table.id)],
);

export const projectRevisions = pgTable(
  "project_revisions",
  {
    id: text().primaryKey(),
    projectId: text("project_id")
      .notNull()
      .references(() => projects.id),
    workspaceId: text("workspace_id").notNull(),
    revision: integer().notNull(),
    contentHash: text("content_hash").notNull(),
    snapshot: jsonb().$type<Project>().notNull(),
    source: text().notNull(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [unique().on(table.projectId, table.revision)],
);

export const databaseSchema = { projects, projectRevisions };
