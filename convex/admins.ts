import { ConvexError, v } from "convex/values";
import { components, internal } from "./_generated/api";
import type { Id } from "./_generated/dataModel";
import { internalMutation, mutation, type MutationCtx, query } from "./_generated/server";
import { FORMER_MEMBER, hostedBy, requireUser, userWithEmail } from "./model";
import { disconnectAgent } from "./oauth";

const MIN_PASSWORD_LENGTH = 8;
const HOUR = 60 * 60_000;
const MAX_SIGN_UPS_PER_HOUR = 20;

// why: other people see it beside comments and notes, where a full address doesn't belong.
const nameFrom = (email: string) => email.split("@")[0];

export const me = query({ args: {}, handler: async (ctx) => (await requireUser(ctx)).name });

// warning: the library doesn't check who calls this. Use it only from the terminal, or on the caller's own account.
async function storePassword(ctx: MutationCtx, userId: Id<"users">, password: string) {
  const stored = await ctx.runMutation(components.authPassword.public._internal_dangerous_setPassword, {
    userId,
    password,
    minimumLength: MIN_PASSWORD_LENGTH,
  });
  if (!stored.success) throw new ConvexError(stored.userError.error);
}

/** Creates an account without the limits of those who sign up. Run from the CLI only: `convex run admins:create '{"email":"…","password":"…"}'`. */
export const create = internalMutation({
  args: { email: v.string(), password: v.string() },
  handler: async (ctx, { email, password }) => {
    const existing = await ctx.runQuery(components.authUsername.public.getUserIdByUsername, { username: email });
    if (existing) throw new ConvexError(`${email} already has an account`);
    const userId = await ctx.db.insert("users", { name: nameFrom(email) });
    const named = await ctx.runMutation(components.authUsername.public.setUsername, { userId, username: email });
    if (!named.success) throw new ConvexError(named.userError.error);
    await storePassword(ctx, userId, password);
    return userId;
  },
});

export const signUp = internalMutation({
  args: { method: v.object({ name: v.literal("usernamePassword"), profile: v.object({}) }) },
  returns: v.id("users"),
  handler: async (ctx) => {
    const recent = await ctx.db
      .query("users")
      .withIndex("by_signedUp", (q) => q.eq("signedUp", true).gt("_creationTime", Date.now() - HOUR))
      .take(MAX_SIGN_UPS_PER_HOUR);
    if (recent.length === MAX_SIGN_UPS_PER_HOUR) throw new ConvexError("Too many people are signing up right now. Try again in an hour.");
    const userId = await ctx.db.insert("users", { name: "", signedUp: true });
    // why: the library stores the email after this call, and doesn't pass it here.
    await ctx.scheduler.runAfter(0, internal.admins.nameAfterEmail, { userId });
    return userId;
  },
});

/** Deletes the caller's account and the hackathons they host. What they wrote in other people's stays, without their name. */
export const deleteAccount = mutation({
  args: {},
  handler: async (ctx) => {
    const { _id: userId } = await requireUser(ctx);
    // why: all of someone's hackathons may not fit in one transaction, so each gets its own.
    for await (const { _id: eventId } of ctx.db.query("events").withIndex("by_host", (q) => q.eq("host", userId)))
      await ctx.scheduler.runAfter(0, internal.events.removeWithoutHost, { eventId });
    for await (const { _id } of ctx.db.query("shares").withIndex("by_userId", (q) => q.eq("userId", userId))) await ctx.db.delete("shares", _id);
    for (const { _id } of await ctx.db.query("notes").withIndex("by_userId", (q) => q.eq("userId", userId)).collect())
      await ctx.db.patch("notes", _id, { author: FORMER_MEMBER, userId: undefined });
    for await (const { _id } of ctx.db.query("connections").withIndex("by_userId", (q) => q.eq("userId", userId))) await disconnectAgent(ctx, _id);

    const sessions = await ctx.runQuery(components.auth.public.listSessions, { userId });
    await ctx.runMutation(components.auth.public.revokeSessions, { sessionIds: sessions.map(({ sessionId }) => sessionId) });
    // why: the library can't delete a password, so a random one replaces it.
    await storePassword(ctx, userId, crypto.randomUUID());
    await ctx.runMutation(components.authUsername.public.deleteUsername, { userId });
    await ctx.db.delete("users", userId);
  },
});

export const nameAfterEmail = internalMutation({
  args: { userId: v.id("users") },
  handler: async (ctx, { userId }) => {
    const email = await ctx.runQuery(components.authUsername.public.getUsername, { userId });
    if (email) await ctx.db.patch("users", userId, { name: nameFrom(email) });
  },
});

/** Changes what someone signs in with. Their password and name stay. */
export const setEmail = internalMutation({
  args: { current: v.string(), email: v.string() },
  handler: async (ctx, { current, email }) => {
    const changed = await ctx.runMutation(components.authUsername.public.setUsername, { userId: await userWithEmail(ctx, current), username: email });
    if (!changed.success) throw new ConvexError(changed.userError.error);
  },
});

/** Replaces a lost password. Where they are already signed in, they stay signed in. */
export const setPassword = internalMutation({
  args: { email: v.string(), password: v.string() },
  handler: async (ctx, { email, password }) => storePassword(ctx, await userWithEmail(ctx, email), password),
});

/** Makes someone the host of every hackathon that has none. Returns their titles. */
export const adopt = internalMutation({
  args: { email: v.string() },
  returns: v.array(v.string()),
  handler: async (ctx, { email }) => {
    const host = await userWithEmail(ctx, email);
    const events = await hostedBy(ctx);
    for (const { _id } of events) await ctx.db.patch("events", _id, { host });
    return events.map(({ title }) => title);
  },
});
