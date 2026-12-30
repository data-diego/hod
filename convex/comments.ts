import { ConvexError, v } from "convex/values";
import { mutation, query } from "./_generated/server";
import { addComment, commentsOf, openEvent } from "./model";

/** Every comment of the event. Those without a teamId are about the event as a whole. */
export const list = query({
  args: { eventId: v.id("events") },
  handler: async (ctx, { eventId }) => {
    const { user } = await openEvent(ctx, eventId);
    return (await commentsOf(ctx, eventId)).map(({ userId, ...comment }) => ({ ...comment, mine: userId === user._id }));
  },
});

export const add = mutation({
  args: { eventId: v.id("events"), teamId: v.optional(v.id("teams")), text: v.string() },
  handler: async (ctx, comment) => {
    const { user } = await openEvent(ctx, comment.eventId);
    await addComment(ctx, user._id, comment);
  },
});

export const remove = mutation({
  args: { commentId: v.id("comments") },
  handler: async (ctx, { commentId }) => {
    const comment = await ctx.db.get("comments", commentId);
    if (!comment) return;
    const { user } = await openEvent(ctx, comment.eventId);
    if (comment.userId !== user._id) throw new ConvexError("You can only delete your own comments");
    await ctx.db.delete("comments", commentId);
  },
});
