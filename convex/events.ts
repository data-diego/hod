import { ConvexError, v } from "convex/values";
import { components } from "./_generated/api";
import { mutation, query } from "./_generated/server";
import { addTeams, canOpen, checkBrief, checkLength, commentsOf, createEvent, eventsOf, findEvent, isHost, openAsHost, openEvent, openTeam, removeTeam, requireUser, shareEvent, sharesOf, teamsOf, updateTeam, withUrls } from "./model";
import { teamFields } from "./schema";
import { VOICES } from "./voices";

export const list = query({
  args: {},
  handler: async (ctx) => {
    const user = await requireUser(ctx);
    return Promise.all(
      (await eventsOf(ctx, user)).map(async ({ _id, _creationTime, title, slug, winner }) => ({
        _id,
        _creationTime,
        title,
        slug,
        winner,
        teams: (await teamsOf(ctx, _id)).map(({ _id, name, status, entry }) => ({ _id, name, status, hasFilm: entry !== undefined })),
      })),
    );
  },
});

export const get = query({
  args: { slug: v.string() },
  handler: async (ctx, { slug }) => {
    const user = await requireUser(ctx);
    const event = await findEvent(ctx, slug);
    if (!event || !(await canOpen(ctx, user, event))) return null;
    return { event, hosting: isHost(user, event), teams: await Promise.all((await teamsOf(ctx, event._id)).map((t) => withUrls(ctx, t))) };
  },
});

export const create = mutation({
  args: { title: v.string(), brief: v.string() },
  handler: async (ctx, args) => {
    const { _id: host } = await requireUser(ctx);
    return (await createEvent(ctx, { ...args, host })).slug;
  },
});

export const update = mutation({
  args: { eventId: v.id("events"), title: v.optional(v.string()), brief: v.optional(v.string()), voiceId: v.optional(v.string()) },
  handler: async (ctx, { eventId, ...fields }) => {
    await openEvent(ctx, eventId);
    checkLength(fields.title ?? "", "Title");
    checkBrief(fields.brief ?? "");
    if (fields.title?.trim() === "") throw new ConvexError("Title can't be empty");
    if (fields.voiceId !== undefined && !VOICES.some((v) => v.voiceId === fields.voiceId)) throw new ConvexError("Unknown voice");
    await ctx.db.patch("events", eventId, fields);
  },
});

/** The emails of the people it is shared with. */
export const sharedWith = query({
  args: { eventId: v.id("events") },
  handler: async (ctx, { eventId }) => {
    await openAsHost(ctx, eventId);
    const emails = await Promise.all((await sharesOf(ctx, eventId)).map(({ userId }) => ctx.runQuery(components.authUsername.public.getUsername, { userId })));
    return emails.filter((email) => email !== null);
  },
});

/** Sharing a hackathon that has no host makes the caller its host. */
export const share = mutation({
  args: { eventId: v.id("events"), emails: v.array(v.string()) },
  handler: async (ctx, { eventId, emails }) => {
    const { user } = await openAsHost(ctx, eventId);
    await shareEvent(ctx, eventId, user._id, emails);
  },
});

export const crown = mutation({
  args: { teamId: v.id("teams"), why: v.string() },
  handler: async (ctx, winner) => {
    const { team } = await openTeam(ctx, winner.teamId);
    checkLength(winner.why, "The reason");
    if (!team.entry) throw new ConvexError("That team has no film yet");
    await ctx.db.patch("events", team.eventId, { winner });
  },
});

export const remove = mutation({
  args: { eventId: v.id("events") },
  handler: async (ctx, { eventId }) => {
    await openAsHost(ctx, eventId);
    for (const team of await teamsOf(ctx, eventId)) await removeTeam(ctx, team._id);
    for (const comment of await commentsOf(ctx, eventId)) await ctx.db.delete("comments", comment._id);
    for (const { _id } of await sharesOf(ctx, eventId)) await ctx.db.delete("shares", _id);
    await ctx.db.delete("events", eventId);
  },
});

export const addTeam = mutation({
  args: { eventId: v.id("events"), ...teamFields },
  handler: async (ctx, { eventId, ...team }) => {
    await openEvent(ctx, eventId);
    await addTeams(ctx, eventId, [team]);
  },
});

export const editTeam = mutation({
  args: { teamId: v.id("teams"), ...v.object(teamFields).partial().fields },
  handler: async (ctx, { teamId, ...fields }) => {
    await openTeam(ctx, teamId);
    await updateTeam(ctx, teamId, fields);
  },
});

export const deleteTeam = mutation({
  args: { teamId: v.id("teams") },
  handler: async (ctx, { teamId }) => {
    await openTeam(ctx, teamId);
    await removeTeam(ctx, teamId);
  },
});
