import { v } from "convex/values";
import { internal } from "./_generated/api";
import { internalMutation, internalQuery } from "./_generated/server";
import * as model from "./model";
import { teamFields, entryFields } from "./schema";
import { voiceOf } from "./voices";

const eventId = v.id("events");
const teamId = v.id("teams");
const userId = v.optional(v.id("users"));

export const listEvents = internalQuery({
  args: { userId },
  handler: async (ctx, { userId }) => {
    const user = userId && (await ctx.db.get("users", userId));
    const events = user ? await model.eventsOf(ctx, user) : await model.eventsOfAdmins(ctx);
    return events.map(({ _id, title, slug, winner }) => ({ eventId: _id, title, slug, finished: winner !== undefined }));
  },
});

export const getEvent = internalQuery({
  args: { eventId, userId },
  handler: async (ctx, args) => {
    const event = await model.reachEvent(ctx, args.eventId, args.userId);
    const { voiceId, name, language } = voiceOf(event);
    return { ...event, voice: { voiceId, name, language }, teams: await model.teamsOf(ctx, args.eventId), comments: await model.commentsOf(ctx, args.eventId) };
  },
});

export const getEntry = internalQuery({
  args: { teamId, userId },
  handler: async (ctx, args) => {
    const team = await model.reachTeam(ctx, args.teamId, args.userId);
    return {
      ...(await model.withUrls(ctx, team)),
      sourceUrl: team.source ? await ctx.storage.getUrl(team.source) : null,
      findings: await model.findingsOf(ctx, args.teamId),
      notes: await model.notesOf(ctx, args.teamId),
    };
  },
});

export const createEvent = internalMutation({
  args: { title: v.string(), brief: v.string(), teams: v.optional(v.array(model.newTeam)), userId },
  handler: async (ctx, { teams = [], userId: host, ...event }) => {
    const created = await model.createEvent(ctx, { ...event, host });
    return { ...created, teamIds: await model.addTeams(ctx, created.eventId, teams) };
  },
});

export const addTeams = internalMutation({
  args: { eventId, teams: v.array(model.newTeam), userId },
  handler: async (ctx, args) => {
    await model.reachEvent(ctx, args.eventId, args.userId);
    return { teamIds: await model.addTeams(ctx, args.eventId, args.teams) };
  },
});

export const updateTeam = internalMutation({
  args: { teamId, ...v.object(teamFields).partial().fields, userId },
  handler: async (ctx, { teamId, userId, ...fields }) => {
    await model.reachTeam(ctx, teamId, userId);
    await model.updateTeam(ctx, teamId, fields);
  },
});

export const removeTeam = internalMutation({
  args: { teamId, userId },
  handler: async (ctx, args) => {
    await model.reachTeam(ctx, args.teamId, args.userId);
    await model.removeTeam(ctx, args.teamId);
  },
});

export const postProgress = internalMutation({
  args: { teamId, progress: v.string(), stopped: v.optional(v.boolean()), userId },
  handler: async (ctx, { teamId, progress, stopped, userId }) => {
    await model.reachTeam(ctx, teamId, userId);
    model.checkLength(progress, "Progress");
    await ctx.db.patch("teams", teamId, { status: stopped ? "waiting" : "building", progress });
  },
});

export const createUpload = internalMutation({
  args: { userId },
  handler: async (ctx, { userId }) => {
    await model.countUpload(ctx, userId);
    return { uploadUrl: await ctx.storage.generateUploadUrl() };
  },
});

const HOUR = 60 * 60_000;

export const sweepUploads = internalMutation({
  args: { after: v.optional(v.number()) },
  handler: async (ctx, { after = Date.now() - 48 * HOUR }) => {
    // why: an agent uploads a file before it submits it, so a recent one can still be claimed.
    const next = await model.deleteUnusedUploads(ctx, after, Date.now() - 3 * HOUR);
    if (next !== null) await ctx.scheduler.runAfter(0, internal.agent.sweepUploads, { after: next });
  },
});

export const saveSource = internalMutation({
  args: { teamId, source: v.id("_storage"), userId },
  handler: async (ctx, args) => {
    await model.reachTeam(ctx, args.teamId, args.userId);
    await model.saveSource(ctx, args.teamId, args.source);
  },
});

export const submitEntry = internalMutation({
  args: { teamId, ...entryFields, findings: v.array(v.string()), userId },
  handler: async (ctx, { teamId, findings, userId, ...entry }) => {
    await model.reachTeam(ctx, teamId, userId);
    await model.submitEntry(ctx, teamId, entry, findings);
  },
});

export const addNotes = internalMutation({
  args: { teamId, notes: v.array(model.newNote), userId },
  handler: async (ctx, args) => {
    await model.reachTeam(ctx, args.teamId, args.userId);
    await model.addNotes(
      ctx,
      args.teamId,
      "Scout",
      args.notes.map((n) => (n.kind === "judge" ? { ...n, kind: "headsUp" as const } : n)),
    );
  },
});
