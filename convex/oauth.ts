import { ConvexError, v } from "convex/values";
import { internal } from "./_generated/api";
import type { Doc, Id } from "./_generated/dataModel";
import { action, env, httpAction, internalMutation, internalQuery, mutation, type MutationCtx, query, type QueryCtx } from "./_generated/server";
import { requireUser } from "./model";
import { isOwnResource, readAuthorization, redirectWith, registerClient, toBase64Url } from "./oauthClient";

const MINUTE = 60_000;
const DAY = 24 * 60 * MINUTE;
const LIFETIME = { code: 5 * MINUTE, access: 60 * MINUTE, refresh: 30 * DAY };
// why: agents that share one sign-in can renew it at the same moment.
const RENEWAL_GRACE = MINUTE;
const PURGE_BATCH = 1000;

const newSecret = () => toBase64Url(crypto.getRandomValues(new Uint8Array(32)));

export const hashOf = async (secret: string) =>
  toBase64Url(new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(secret))));

const credentialOf = (ctx: QueryCtx, hash: string) =>
  ctx.db.query("credentials").withIndex("by_hash", (q) => q.eq("hash", hash)).unique();

const credentialsOf = (ctx: QueryCtx, connectionId: Id<"connections">) =>
  ctx.db.query("credentials").withIndex("by_connectionId", (q) => q.eq("connectionId", connectionId));

const issue = (ctx: MutationCtx, connectionId: Id<"connections">, kind: Doc<"credentials">["kind"], hash: string, request?: Doc<"credentials">["request"]) =>
  ctx.db.insert("credentials", { connectionId, kind, hash, expiresAt: Date.now() + LIFETIME[kind], request });

export async function disconnectAgent(ctx: MutationCtx, connectionId: Id<"connections">) {
  for await (const { _id } of credentialsOf(ctx, connectionId)) await ctx.db.delete("credentials", _id);
  await ctx.db.delete("connections", connectionId);
}

/** Lets an agent act as the signed-in admin. Takes the query of /authorize and returns the address to send the browser to. */
export const approve = action({
  args: { query: v.string() },
  returns: v.string(),
  handler: async (ctx, { query }) => {
    const issuer = env.PANEL_URL;
    const request = issuer ? readAuthorization(new URLSearchParams(query), issuer) : null;
    if (!request) throw new ConvexError("This link isn't valid");
    const { clientId, clientName, redirectUri, challenge, state } = request;
    const code = newSecret();
    await ctx.runMutation(internal.oauth.connect, { clientId, clientName, redirectUri, challenge, hash: await hashOf(code) });
    return redirectWith(redirectUri, { code, state, iss: issuer });
  },
});

export const connect = internalMutation({
  args: { clientId: v.string(), clientName: v.string(), redirectUri: v.string(), challenge: v.string(), hash: v.string() },
  handler: async (ctx, { clientId, clientName, hash, ...request }) => {
    const { _id: userId } = await requireUser(ctx);
    const connectionId = await ctx.db.insert("connections", { userId, clientId, clientName });
    await issue(ctx, connectionId, "code", hash, request);
  },
});

/** Trades a code or a refresh token for new tokens. False when it isn't valid; one that was already used also disconnects the agent. */
export const redeem = internalMutation({
  args: {
    kind: v.union(v.literal("code"), v.literal("refresh")),
    hash: v.string(),
    clientId: v.string(),
    redirectUri: v.optional(v.string()),
    challenge: v.optional(v.string()),
    access: v.string(),
    refresh: v.string(),
  },
  returns: v.boolean(),
  handler: async (ctx, { kind, hash, clientId, redirectUri, challenge, access, refresh }) => {
    const credential = await credentialOf(ctx, hash);
    if (credential?.kind !== kind || credential.expiresAt <= Date.now()) return false;
    const { connectionId, request, usedAt } = credential;
    if ((await ctx.db.get("connections", connectionId))?.clientId !== clientId) return false;
    if (request && (request.challenge !== challenge || (redirectUri !== undefined && redirectUri !== request.redirectUri))) return false;
    if (usedAt !== undefined && (kind === "code" || Date.now() - usedAt > RENEWAL_GRACE)) {
      await disconnectAgent(ctx, connectionId);
      return false;
    }
    if (usedAt === undefined) await ctx.db.patch("credentials", credential._id, { usedAt: Date.now() });
    await issue(ctx, connectionId, "access", access);
    await issue(ctx, connectionId, "refresh", refresh);
    return true;
  },
});

export const accessOf = internalQuery({
  args: { hash: v.string() },
  handler: async (ctx, { hash }) => {
    const credential = await credentialOf(ctx, hash);
    if (credential?.kind !== "access") return null;
    const connection = await ctx.db.get("connections", credential.connectionId);
    const user = connection && (await ctx.db.get("users", connection.userId));
    return user && { userId: user._id, expiresAt: credential.expiresAt };
  },
});

export const connections = query({
  args: {},
  handler: async (ctx) => {
    const { _id: userId } = await requireUser(ctx);
    const mine = await ctx.db.query("connections").withIndex("by_userId", (q) => q.eq("userId", userId)).order("desc").take(50);
    const latest = await Promise.all(mine.map(({ _id }) => credentialsOf(ctx, _id).order("desc").first()));
    return mine
      .filter((_, i) => latest[i] && latest[i].kind !== "code")
      .map(({ _id, _creationTime, clientName }) => ({ _id, _creationTime, clientName }));
  },
});

export const disconnect = mutation({
  args: { connectionId: v.id("connections") },
  handler: async (ctx, { connectionId }) => {
    const { _id: userId } = await requireUser(ctx);
    const connection = await ctx.db.get("connections", connectionId);
    if (connection?.userId === userId) await disconnectAgent(ctx, connectionId);
  },
});

export const purge = internalMutation({
  args: {},
  handler: async (ctx) => {
    const expired = await ctx.db.query("credentials").withIndex("by_expiresAt", (q) => q.lt("expiresAt", Date.now())).take(PURGE_BATCH);
    for (const { _id } of expired) await ctx.db.delete("credentials", _id);
    for (const connectionId of new Set(expired.map((credential) => credential.connectionId)))
      if (!(await credentialsOf(ctx, connectionId).first())) await ctx.db.delete("connections", connectionId);
    if (expired.length === PURGE_BATCH) await ctx.scheduler.runAfter(0, internal.oauth.purge, {});
  },
});

const json = (body: object, status = 200) => Response.json(body, { status, headers: { "Cache-Control": "no-store" } });

export const describeResource = httpAction(async () => {
  if (!env.PANEL_URL) return new Response("Not found", { status: 404 });
  return json({ resource: `${env.PANEL_URL}/mcp`, authorization_servers: [env.PANEL_URL], bearer_methods_supported: ["header"], resource_name: "HoD" });
});

export const describeServer = httpAction(async () => {
  const issuer = env.PANEL_URL;
  if (!issuer) return new Response("Not found", { status: 404 });
  return json({
    issuer,
    authorization_endpoint: `${issuer}/authorize`,
    token_endpoint: `${issuer}/token`,
    registration_endpoint: `${issuer}/register`,
    response_types_supported: ["code"],
    grant_types_supported: ["authorization_code", "refresh_token"],
    code_challenge_methods_supported: ["S256"],
    token_endpoint_auth_methods_supported: ["none"],
    authorization_response_iss_parameter_supported: true,
  });
});

export const register = httpAction(async (_ctx, request) => {
  const body = await request.json().catch(() => null);
  const client = registerClient(body?.client_name, body?.redirect_uris);
  if (!client) return json({ error: "invalid_redirect_uri", error_description: "Use https, or http on localhost" }, 400);
  return json({
    client_id: client.clientId,
    client_name: client.name,
    redirect_uris: client.redirectUris,
    grant_types: ["authorization_code", "refresh_token"],
    response_types: ["code"],
    token_endpoint_auth_method: "none",
  }, 201);
});

const GRANTS = {
  authorization_code: { kind: "code", field: "code" },
  refresh_token: { kind: "refresh", field: "refresh_token" },
} as const;

export const token = httpAction(async (ctx, request) => {
  const form = new URLSearchParams(await request.text());
  const type = form.get("grant_type") ?? "";
  if (!Object.hasOwn(GRANTS, type)) return json({ error: "unsupported_grant_type" }, 400);
  if (!env.PANEL_URL || !isOwnResource(form.get("resource"), env.PANEL_URL)) return json({ error: "invalid_target" }, 400);
  const { kind, field } = GRANTS[type as keyof typeof GRANTS];
  const [access, refresh] = [newSecret(), newSecret()];
  const isRedeemed = await ctx.runMutation(internal.oauth.redeem, {
    kind,
    hash: await hashOf(form.get(field) ?? ""),
    clientId: form.get("client_id") ?? "",
    redirectUri: form.get("redirect_uri") ?? undefined,
    challenge: kind === "code" ? await hashOf(form.get("code_verifier") ?? "") : undefined,
    access: await hashOf(access),
    refresh: await hashOf(refresh),
  });
  if (!isRedeemed) return json({ error: "invalid_grant" }, 400);
  return json({ access_token: access, token_type: "Bearer", expires_in: LIFETIME.access / 1000, refresh_token: refresh });
});
