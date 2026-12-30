/// <reference types="vite/client" />
import { registerUsername } from "@convex-dev/auth/components/username/test";
import { convexTest } from "convex-test";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { api, components, internal } from "./_generated/api";
import type { QueryCtx } from "./_generated/server";
import { hashOf } from "./oauth";
import schema from "./schema";

vi.mock("@convex-dev/auth/server", async (original) => ({
  ...(await original<object>()),
  getAuthUserId: async (ctx: QueryCtx) => (await ctx.auth.getUserIdentity())?.subject ?? null,
}));

const PANEL = "https://hod.test";
const VERIFIER = "a-verifier-that-is-long-enough-for-the-specification";
const DAY = 24 * 60 * 60_000;

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.stubEnv("PANEL_URL", PANEL);
  vi.stubEnv("MCP_KEY", "server-key");
});
afterEach(() => vi.useRealTimers());

const later = (milliseconds: number) => vi.setSystemTime(Date.now() + milliseconds);

async function setup() {
  const t = convexTest(schema, import.meta.glob("./**/*.ts"));
  registerUsername(t);
  const admin = async (name: string) => {
    const id = await t.run((ctx) => ctx.db.insert("users", { name }));
    await t.run((ctx) => ctx.runMutation(components.authUsername.public.setUsername, { userId: id, username: `${name}@hod.test` }));
    return { id, ...t.withIdentity({ subject: id }) };
  };
  const register = async (redirectUri: string) =>
    t.fetch("/register", { method: "POST", body: JSON.stringify({ client_name: "Claude Code", redirect_uris: [redirectUri] }) });
  const { client_id: clientId } = await (await register("http://localhost:1234/callback")).json();

  const ask = async (changes: Record<string, string> = {}) =>
    new URLSearchParams({
      response_type: "code", client_id: clientId, redirect_uri: "http://localhost:5678/callback", state: "s1", resource: `${PANEL}/mcp`,
      code_challenge: await hashOf(VERIFIER), code_challenge_method: "S256", ...changes,
    }).toString();
  const trade = async (fields: Record<string, string>) => {
    const response = await t.fetch("/token", { method: "POST", body: new URLSearchParams({ client_id: clientId, ...fields }) });
    return { status: response.status, ...(await response.json()) };
  };
  const redeem = (code: string, changes = {}) => trade({ grant_type: "authorization_code", code, code_verifier: VERIFIER, redirect_uri: "http://localhost:5678/callback", ...changes });
  const renew = (refresh_token: string) => trade({ grant_type: "refresh_token", refresh_token });
  const post = (token: string, method: string, params = {}) =>
    t.fetch("/mcp", { method: "POST", headers: { Authorization: `Bearer ${token}` }, body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params }) });
  const call = async (token: string, name: string, args = {}) => {
    const { result } = await (await post(token, "tools/call", { name, arguments: args })).json();
    return result.isError ? { error: result.content[0].text } : JSON.parse(result.content[0].text);
  };
  const ana = await admin("ana");
  const codeFor = async (user: typeof ana) => new URL(await user.action(api.oauth.approve, { query: await ask() })).searchParams.get("code")!;
  const signIn = async (user: typeof ana) => redeem(await codeFor(user));
  const works = async (token: string) => (await post(token, "ping")).status === 200;
  return { t, admin, ana, register, ask, redeem, renew, call, codeFor, signIn, works };
}

test("an agent finds the sign-in from a refused request", async () => {
  const { t } = await setup();
  const refused = await t.fetch("/mcp", { method: "POST", body: "{}" });
  expect(refused.status).toBe(401);
  const { pathname } = new URL(/resource_metadata="(.+)"/.exec(refused.headers.get("WWW-Authenticate")!)![1]);
  const resource = await (await t.fetch(pathname)).json();
  expect(resource).toMatchObject({ resource: `${PANEL}/mcp`, authorization_servers: [PANEL] });
  const server = await (await t.fetch("/.well-known/oauth-authorization-server")).json();
  expect(server).toMatchObject({ issuer: PANEL, code_challenge_methods_supported: ["S256"] });
});

test("signs an agent in, on whatever local port it listens", async () => {
  const { ana, ask, redeem, works } = await setup();
  const back = new URL(await ana.action(api.oauth.approve, { query: await ask() }));
  expect(back.host).toBe("localhost:5678");
  expect(Object.fromEntries(back.searchParams)).toMatchObject({ state: "s1", iss: PANEL });
  const tokens = await redeem(back.searchParams.get("code")!);
  expect(await works(tokens.access_token)).toBe(true);
  expect(await works(tokens.refresh_token)).toBe(false);
  expect(await ana.query(api.oauth.connections, {})).toMatchObject([{ clientName: "Claude Code" }]);
});

test("refuses unsafe registrations and altered requests", async () => {
  const { t, ana, register, ask } = await setup();
  for (const uri of ["http://evil.test/", "javascript:alert(1)", "https://ok.test/#x", "http://localhost.evil.test/"]) expect((await register(uri)).status).toBe(400);
  const altered = [
    { redirect_uri: "https://evil.test/callback" }, { redirect_uri: "http://localhost:1234/other" }, { code_challenge_method: "plain" },
    { code_challenge: "" }, { resource: "https://other.test/mcp" }, { client_id: "made-up" }, { response_type: "token" },
  ];
  for (const change of altered) await expect(ana.action(api.oauth.approve, { query: await ask(change) })).rejects.toThrow("isn't valid");
  await expect(t.action(api.oauth.approve, { query: await ask() })).rejects.toThrow("Sign in first");
});

test("a code needs its verifier, address and client, and expires", async () => {
  const { ana, codeFor, redeem } = await setup();
  const code = await codeFor(ana);
  for (const change of [{ code_verifier: "wrong" }, { redirect_uri: "http://localhost:1/callback" }, { client_id: "other" }, { resource: "https://other.test/mcp" }])
    expect((await redeem(code, change)).status).toBe(400);
  later(6 * 60_000);
  expect(await redeem(code)).toEqual({ status: 400, error: "invalid_grant" });
});

test("using a code twice disconnects the agent", async () => {
  const { ana, codeFor, redeem, works } = await setup();
  const code = await codeFor(ana);
  const { access_token } = await redeem(code);
  expect((await redeem(code)).status).toBe(400);
  expect(await works(access_token)).toBe(false);
});

test("access lasts an hour and renews; a stolen refresh token disconnects the agent", async () => {
  const { ana, signIn, renew, works } = await setup();
  const first = await signIn(ana);
  later(61 * 60_000);
  expect(await works(first.access_token)).toBe(false);
  const second = await renew(first.refresh_token);
  const atTheSameTime = await renew(first.refresh_token);
  expect([await works(second.access_token), await works(atTheSameTime.access_token)]).toEqual([true, true]);
  later(2 * 60_000);
  expect((await renew(first.refresh_token)).status).toBe(400);
  expect(await works(second.access_token)).toBe(false);
});

test("an agent reaches only what its admin can open", async () => {
  const { admin, ana, signIn, call } = await setup();
  const eve = await admin("eve");
  const [mine, hers] = [(await signIn(ana)).access_token, (await signIn(eve)).access_token];
  const { eventId, teamIds: [teamId] } = await call(mine, "create_event", { title: "Mine", brief: "", teams: [{ name: "A", description: "B" }] });

  expect(await call(mine, "list_events")).toHaveLength(1);
  expect(await call("server-key", "list_events")).toHaveLength(1);
  expect(await call(hers, "list_events")).toEqual([]);
  expect(await call(hers, "list_events", { userId: ana.id })).toEqual([]);
  const film = { name: "x", oneLiner: "x", film: "x", findings: [], buildNotes: "x" };
  const refused: [string, object][] = [
    ["get_event", { eventId }], ["add_teams", { eventId, teams: [] }], ["get_entry", { teamId }], ["update_team", { teamId, name: "x" }],
    ["remove_team", { teamId }], ["post_progress", { teamId, progress: "x" }], ["add_notes", { teamId, notes: [] }],
  ];
  for (const [name, args] of refused) expect(await call(hers, name, args), name).toEqual({ error: "Event not found" });
  expect(await call(hers, "submit_entry", { teamId, ...film })).toHaveProperty("error");

  await ana.mutation(api.events.share, { eventId, emails: ["eve@hod.test"] });
  expect(await call(hers, "get_event", { eventId })).toMatchObject({ title: "Mine", host: ana.id });
});

test("only the admin who let an agent in can disconnect it", async () => {
  const { admin, ana, signIn, works } = await setup();
  const eve = await admin("eve");
  const { access_token } = await signIn(ana);
  const [{ _id: connectionId }] = await ana.query(api.oauth.connections, {});
  await eve.mutation(api.oauth.disconnect, { connectionId });
  expect(await works(access_token)).toBe(true);
  await ana.mutation(api.oauth.disconnect, { connectionId });
  expect(await works(access_token)).toBe(false);
});

test("forgets expired sign-ins and keeps live ones", async () => {
  const { t, ana, codeFor, signIn } = await setup();
  await codeFor(ana);
  await signIn(ana);
  later(2 * DAY);
  await t.mutation(internal.oauth.purge, {});
  expect(await t.run((ctx) => ctx.db.query("connections").collect())).toHaveLength(1);
  later(31 * DAY);
  await t.mutation(internal.oauth.purge, {});
  expect(await t.run(async (ctx) => [...(await ctx.db.query("connections").collect()), ...(await ctx.db.query("credentials").collect())])).toEqual([]);
});
