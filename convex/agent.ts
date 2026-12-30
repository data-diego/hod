import { v } from "convex/values";
import { internalMutation, internalQuery } from "./_generated/server";
import * as model from "./model";
import { teamFields, entryFields } from "./schema";
import { voiceOf } from "./voices";

const eventId = v.id("events");
const teamId = v.id("teams");

export const listEvents = internalQuery({
  args: {},
  handler: async (ctx) =>
    (await ctx.db.query("events").order("desc").take(100)).map(({ _id, title, slug, winner }) => ({
      eventId: _id,
      title,
      slug,
      finished: winner !== undefined,
    })),
});

export const getEvent = internalQuery({
  args: { eventId },
  handler: async (ctx, args) => {
    const event = await model.getEvent(ctx, args.eventId);
    const { voiceId, name, language } = voiceOf(event);
    return { ...event, voice: { voiceId, name, language }, teams: await model.teamsOf(ctx, args.eventId), comments: await model.commentsOf(ctx, args.eventId) };
  },
});

export const getEntry = internalQuery({
  args: { teamId },
  handler: async (ctx, args) => {
    const team = await model.getTeam(ctx, args.teamId);
    return {
      ...(await model.withUrls(ctx, team)),
      sourceUrl: team.source ? await ctx.storage.getUrl(team.source) : null,
      findings: await model.findingsOf(ctx, args.teamId),
      notes: await model.notesOf(ctx, args.teamId),
    };
  },
});

export const createEvent = internalMutation({
  args: { title: v.string(), brief: v.string(), teams: v.optional(v.array(model.newTeam)) },
  handler: async (ctx, { teams = [], ...event }) => {
    const created = await model.createEvent(ctx, event);
    return { ...created, teamIds: await model.addTeams(ctx, created.eventId, teams) };
  },
});

export const addTeams = internalMutation({
  args: { eventId, teams: v.array(model.newTeam) },
  handler: async (ctx, args) => ({ teamIds: await model.addTeams(ctx, args.eventId, args.teams) }),
});

export const updateTeam = internalMutation({
  args: { teamId, ...v.object(teamFields).partial().fields },
  handler: async (ctx, { teamId, ...fields }) => model.updateTeam(ctx, teamId, fields),
});

export const removeTeam = internalMutation({
  args: { teamId },
  handler: (ctx, args) => model.removeTeam(ctx, args.teamId),
});

export const postProgress = internalMutation({
  args: { teamId, progress: v.string(), stopped: v.optional(v.boolean()) },
  handler: async (ctx, { teamId, progress, stopped }) => {
    await model.getTeam(ctx, teamId);
    await ctx.db.patch("teams", teamId, { status: stopped ? "waiting" : "building", progress });
  },
});

export const createUpload = internalMutation({
  args: {},
  handler: async (ctx) => ({ uploadUrl: await ctx.storage.generateUploadUrl() }),
});

export const saveSource = internalMutation({
  args: { teamId, source: v.id("_storage") },
  handler: (ctx, args) => model.saveSource(ctx, args.teamId, args.source),
});

export const submitEntry = internalMutation({
  args: { teamId, ...entryFields, findings: v.array(v.string()) },
  handler: async (ctx, { teamId, findings, ...entry }) => model.submitEntry(ctx, teamId, entry, findings),
});

export const addNotes = internalMutation({
  args: { teamId, notes: v.array(model.newNote) },
  handler: (ctx, args) =>
    model.addNotes(
      ctx,
      args.teamId,
      "Scout",
      args.notes.map((n) => (n.kind === "judge" ? { ...n, kind: "headsUp" as const } : n)),
    ),
});
