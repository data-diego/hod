import { v } from "convex/values";
import { mutation, query } from "./_generated/server";
import { findingsOf, openTeam } from "./model";

export const list = query({
  args: { teamId: v.id("teams") },
  handler: async (ctx, { teamId }) => {
    await openTeam(ctx, teamId);
    return findingsOf(ctx, teamId);
  },
});

export const star = mutation({
  args: { findingId: v.id("findings"), important: v.boolean() },
  handler: async (ctx, { findingId, important }) => {
    const finding = await ctx.db.get("findings", findingId);
    if (!finding) return;
    await openTeam(ctx, finding.teamId);
    await ctx.db.patch("findings", findingId, { important });
  },
});

export const remove = mutation({
  args: { findingId: v.id("findings") },
  handler: async (ctx, { findingId }) => {
    const finding = await ctx.db.get("findings", findingId);
    if (!finding) return;
    await openTeam(ctx, finding.teamId);
    await ctx.db.delete("findings", findingId);
  },
});
