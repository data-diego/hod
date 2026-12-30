import { defineSchema, defineTable } from "convex/server";
import { v } from "convex/values";

export const teamFields = {
  name: v.string(),
  description: v.string(),
};

export const entryFields = {
  name: v.string(),
  oneLiner: v.string(),
  film: v.id("_storage"),
  buildNotes: v.string(),
};

export const noteFields = {
  kind: v.union(v.literal("judge"), v.literal("headsUp"), v.literal("further")),
  at: v.number(),
  text: v.string(),
  replyTo: v.optional(v.id("notes")),
};

export default defineSchema({
  users: defineTable({ name: v.string() }),

  events: defineTable({
    title: v.string(),
    slug: v.string(),
    brief: v.string(),
    voiceId: v.optional(v.string()),
    // why: hackathons created over the MCP have no host, and every admin can open those.
    host: v.optional(v.id("users")),
    sharedWith: v.optional(v.array(v.id("users"))),
    winner: v.optional(v.object({ teamId: v.id("teams"), why: v.string() })),
  }).index("by_slug", ["slug"]),

  teams: defineTable({
    eventId: v.id("events"),
    ...teamFields,
    status: v.union(v.literal("waiting"), v.literal("building"), v.literal("ready")),
    progress: v.optional(v.string()),
    // why: entries from before films stood alone still have a demo.
    entry: v.optional(v.object({ ...entryFields, demo: v.optional(v.id("_storage")) })),
    source: v.optional(v.id("_storage")),
  }).index("by_eventId", ["eventId"]),

  notes: defineTable({
    teamId: v.id("teams"),
    author: v.string(),
    ...noteFields,
  }).index("by_teamId", ["teamId"]),

  comments: defineTable({
    eventId: v.id("events"),
    teamId: v.optional(v.id("teams")),
    userId: v.id("users"),
    text: v.string(),
  }).index("by_eventId", ["eventId"]),

  findings: defineTable({
    teamId: v.id("teams"),
    text: v.string(),
    important: v.boolean(),
  }).index("by_teamId", ["teamId"]),
});
