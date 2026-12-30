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
  users: defineTable({
    name: v.string(),
    // why: admins come from the terminal and accounts from before open sign-up have no flag, so only sign-ups carry it.
    signedUp: v.optional(v.boolean()),
    uploads: v.optional(v.array(v.number())),
  }).index("by_signedUp", ["signedUp"]),

  events: defineTable({
    title: v.string(),
    slug: v.string(),
    brief: v.string(),
    voiceId: v.optional(v.string()),
    // why: hackathons created with the server's key have no host, and every admin can open those.
    host: v.optional(v.id("users")),
    winner: v.optional(v.object({ teamId: v.id("teams"), why: v.string() })),
  }).index("by_slug", ["slug"]).index("by_host", ["host"]),

  shares: defineTable({
    eventId: v.id("events"),
    userId: v.id("users"),
  }).index("by_userId", ["userId"]).index("by_eventId_and_userId", ["eventId", "userId"]),

  teams: defineTable({
    eventId: v.id("events"),
    ...teamFields,
    status: v.union(v.literal("waiting"), v.literal("building"), v.literal("ready")),
    progress: v.optional(v.string()),
    // why: entries from before films stood alone still have a demo.
    entry: v.optional(v.object({ ...entryFields, demo: v.optional(v.id("_storage")) })),
    source: v.optional(v.id("_storage")),
  })
    .index("by_eventId", ["eventId"])
    .index("by_film", ["entry.film"])
    .index("by_demo", ["entry.demo"])
    .index("by_source", ["source"]),

  notes: defineTable({
    teamId: v.id("teams"),
    author: v.string(),
    userId: v.optional(v.id("users")),
    ...noteFields,
  }).index("by_teamId", ["teamId"]).index("by_userId", ["userId"]),

  comments: defineTable({
    eventId: v.id("events"),
    teamId: v.optional(v.id("teams")),
    userId: v.id("users"),
    text: v.string(),
  }).index("by_eventId", ["eventId"]),

  connections: defineTable({
    userId: v.id("users"),
    clientId: v.string(),
    clientName: v.string(),
  }).index("by_userId", ["userId"]),

  credentials: defineTable({
    connectionId: v.id("connections"),
    kind: v.union(v.literal("code"), v.literal("access"), v.literal("refresh")),
    hash: v.string(),
    expiresAt: v.number(),
    usedAt: v.optional(v.number()),
    request: v.optional(v.object({ redirectUri: v.string(), challenge: v.string() })),
  }).index("by_hash", ["hash"]).index("by_connectionId", ["connectionId"]).index("by_expiresAt", ["expiresAt"]),

  findings: defineTable({
    teamId: v.id("teams"),
    text: v.string(),
    important: v.boolean(),
  }).index("by_teamId", ["teamId"]),
});
