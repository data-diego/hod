import { v } from "convex/values";
import { mutation, query } from "./_generated/server";
import { addNotes, notesOf, openTeam } from "./model";
import { noteFields } from "./schema";

export const list = query({
  args: { teamId: v.id("teams") },
  handler: async (ctx, { teamId }) => {
    await openTeam(ctx, teamId);
    return notesOf(ctx, teamId);
  },
});

const { at, text, replyTo } = noteFields;

export const add = mutation({
  args: { teamId: v.id("teams"), at, text, replyTo },
  handler: async (ctx, { teamId, ...note }) => {
    const { user } = await openTeam(ctx, teamId);
    await addNotes(ctx, teamId, user.name, [{ kind: "judge", ...note }], user._id);
  },
});

export const remove = mutation({
  args: { noteId: v.id("notes") },
  handler: async (ctx, { noteId }) => {
    const note = await ctx.db.get("notes", noteId);
    if (!note) return;
    await openTeam(ctx, note.teamId);
    for (const other of await notesOf(ctx, note.teamId))
      if (other._id === noteId || other.replyTo === noteId) await ctx.db.delete("notes", other._id);
  },
});
