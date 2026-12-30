import { ConvexError, v } from "convex/values";
import { components } from "./_generated/api";
import { internalMutation, query } from "./_generated/server";
import { requireAdmin } from "./model";

const MIN_PASSWORD_LENGTH = 8;

export const me = query({ args: {}, handler: async (ctx) => (await requireAdmin(ctx)).name });

export const others = query({
  args: {},
  handler: async (ctx) => {
    const me = await requireAdmin(ctx);
    const admins = await ctx.db.query("users").take(100);
    return admins.filter(({ _id }) => _id !== me._id).map(({ _id, name }) => ({ _id, name }));
  },
});

/** Run from the CLI only: `convex run admins:create '{"username":"…","password":"…"}'`. */
export const create = internalMutation({
  args: { username: v.string(), password: v.string() },
  handler: async (ctx, { username, password }) => {
    const existing = await ctx.runQuery(components.authUsername.public.getUserIdByUsername, { username });
    if (existing) throw new ConvexError(`${username} already exists`);
    const userId = await ctx.db.insert("users", { name: username });
    const named = await ctx.runMutation(components.authUsername.public.setUsername, { userId, username });
    if (!named.success) throw new ConvexError(named.userError.error);
    // why: the library reserves this call for a user created in the same mutation, which is the case here.
    const secured = await ctx.runMutation(components.authPassword.public._internal_dangerous_setPassword, {
      userId,
      password,
      minimumLength: MIN_PASSWORD_LENGTH,
    });
    if (!secured.success) throw new ConvexError(secured.userError.error);
    return userId;
  },
});

export const refuseSignUp = internalMutation({
  args: { method: v.object({ name: v.literal("usernamePassword"), profile: v.object({}) }) },
  returns: v.id("users"),
  handler: async () => {
    throw new ConvexError("Sign-up is closed. Create admins with admins:create.");
  },
});
