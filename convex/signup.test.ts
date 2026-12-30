/// <reference types="vite/client" />
import { registerUsername } from "@convex-dev/auth/components/username/test";
import { registerCore, sessionIdentity } from "@convex-dev/auth/test";
import { convexTest } from "convex-test";
import { defineSchema, mutationGeneric } from "convex/server";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { api, components, internal } from "./_generated/api";
import schema from "./schema";

const HOUR = 60 * 60_000;

beforeEach(() => {
  vi.useFakeTimers();
  vi.stubEnv("CONVEX_CLOUD_URL", "https://hod.test");
});
afterEach(() => vi.useRealTimers());

const passwords = new Map<string, string>();

// why: Vitest can't load the WebAssembly that the real component hashes with.
const passwordsWithoutHashing = {
  "./_generated/api.ts": async () => ({}),
  "./public.ts": async () => ({ _internal_dangerous_setPassword: mutationGeneric(async (_, { userId, password }) => {
      passwords.set(userId as string, password as string);
      return { success: true };
    }),
  }),
};

function setup() {
  const t = convexTest(schema, import.meta.glob("./**/*.ts"));
  registerCore(t);
  t.registerComponent("authPassword", defineSchema({}), passwordsWithoutHashing);
  registerUsername(t);
  const signUp = async (name: string) => {
    const result = await t.mutation(api.auth.signUpWithUsernamePassword, { username: `${name}@hod.test`, password: "correct horse battery" });
    await t.finishAllScheduledFunctions(vi.runAllTimers);
    if (result.status === "error") throw new Error(result.userError.error);
    return t.withIdentity(sessionIdentity(result.tokens));
  };
  const userIdOf = (name: string) => t.run(async (ctx) => (await ctx.db.query("users").collect()).find((u) => u.name === name)!._id);
  const store = (size: number, type = "video/mp4") => t.run((ctx) => ctx.storage.store(new Blob([new Uint8Array(size)], { type })));
  const exists = (id: Awaited<ReturnType<typeof store>>) => t.run(async (ctx) => (await ctx.db.system.get("_storage", id)) !== null);
  return { t, signUp, userIdOf, store, exists };
}

const entry = { name: "A", oneLiner: "B", findings: [], buildNotes: "C" };

test("anyone can sign up, but can't reach the hackathons of the server's key", async () => {
  const { t, signUp, userIdOf } = setup();
  const { eventId, slug } = await t.mutation(internal.agent.createEvent, { title: "Private", brief: "" });
  const eve = await signUp("eve");
  const userId = await userIdOf("eve");

  expect(await eve.query(api.admins.me, {})).toBe("eve");
  expect(await eve.query(api.events.list, {})).toEqual([]);
  expect(await eve.query(api.events.get, { slug })).toBeNull();
  await expect(eve.mutation(api.events.share, { eventId, emails: [] })).rejects.toThrow("Event not found");
  await expect(eve.mutation(api.events.remove, { eventId })).rejects.toThrow("Event not found");
  expect(await t.query(internal.agent.listEvents, { userId })).toEqual([]);
  await expect(t.query(internal.agent.getEvent, { eventId, userId })).rejects.toThrow("Event not found");
  await expect(signUp("Eve")).rejects.toThrow("USERNAME_TAKEN");
});

test("people who sign up have limits, and their hackathons stay out of the key's list", async () => {
  const { t, signUp, userIdOf } = setup();
  const eve = await signUp("eve");
  const userId = await userIdOf("eve");
  const slugs = [];
  for (const title of ["One", "Two", "Three"]) slugs.push(await eve.mutation(api.events.create, { title, brief: "" }));
  await expect(eve.mutation(api.events.create, { title: "Four", brief: "" })).rejects.toThrow("You can host 3 hackathons");
  await expect(t.mutation(internal.agent.createEvent, { title: "Four", brief: "", userId })).rejects.toThrow("You can host 3 hackathons");
  expect(await t.query(internal.agent.listEvents, {})).toEqual([]);

  const { event } = (await eve.query(api.events.get, { slug: slugs[0] }))!;
  const teams = Array.from({ length: 10 }, (_, i) => ({ name: `Team ${i}`, description: "Builds it" }));
  await t.mutation(internal.agent.addTeams, { eventId: event._id, teams, userId });
  await expect(eve.mutation(api.events.addTeam, { eventId: event._id, name: "x", description: "x" })).rejects.toThrow("up to 10 teams");

  for (let i = 0; i < 40; i++) await t.mutation(internal.agent.createUpload, { userId });
  await expect(t.mutation(internal.agent.createUpload, { userId })).rejects.toThrow("40 files a day");
  await t.mutation(internal.agent.createUpload, {});
  vi.setSystemTime(Date.now() + 25 * HOUR);
  await t.mutation(internal.agent.createUpload, { userId });
});

test("refuses a film that is too big for someone who signed up, not for an admin", async () => {
  const { t, signUp, userIdOf, store } = setup();
  await signUp("eve");
  const userId = await userIdOf("eve");
  const event = { title: "Event", brief: "", teams: [{ name: "x", description: "x" }] };
  const film = await store(100_000_001);
  const { teamIds: [limited] } = await t.mutation(internal.agent.createEvent, { ...event, userId });
  await expect(t.mutation(internal.agent.submitEntry, { teamId: limited, film, ...entry, userId })).rejects.toThrow("over 100 MB");
  const { teamIds: [free] } = await t.mutation(internal.agent.createEvent, event);
  await t.mutation(internal.agent.submitEntry, { teamId: free, film, ...entry });
});

test("stops sign-ups after 20 in an hour", async () => {
  const { t, signUp } = setup();
  await t.run(async (ctx) => {
    for (let i = 0; i < 20; i++) await ctx.db.insert("users", { name: `bot ${i}`, signedUp: true });
  });
  await expect(signUp("eve")).rejects.toThrow("Too many people");
  vi.setSystemTime(Date.now() + 2 * HOUR);
  await signUp("eve");
});

test("the sweep deletes uploads no team uses, once they are a few hours old", async () => {
  const { t, store, exists } = setup();
  const { teamIds: [one, two] } = await t.mutation(internal.agent.createEvent, {
    title: "Event", brief: "", teams: [{ name: "x", description: "x" }, { name: "y", description: "y" }],
  });
  const [film, source, unused] = [await store(1), await store(1, "application/gzip"), await store(1)];
  for (const teamId of [one, two]) await t.mutation(internal.agent.submitEntry, { teamId, film, ...entry });
  await t.mutation(internal.agent.saveSource, { teamId: one, source });

  await t.mutation(internal.agent.sweepUploads, {});
  expect(await exists(unused)).toBe(true);
  vi.setSystemTime(Date.now() + 4 * HOUR);
  await t.mutation(internal.agent.sweepUploads, {});
  expect([await exists(film), await exists(source), await exists(unused)]).toEqual([true, true, false]);

  await t.mutation(internal.agent.removeTeam, { teamId: one });
  expect([await exists(film), await exists(source)]).toEqual([true, false]);
  await t.mutation(internal.agent.removeTeam, { teamId: two });
  expect(await exists(film)).toBe(false);
});

test("adopt gives the hackathons without a host to one person, who can change their email", async () => {
  const { t, signUp } = setup();
  const eve = await signUp("eve");
  await t.mutation(internal.admins.create, { email: "ana", password: "correct horse battery" });
  const { slug } = await t.mutation(internal.agent.createEvent, { title: "Private", brief: "" });
  const hers = await eve.mutation(api.events.create, { title: "Hers", brief: "" });
  await t.mutation(internal.admins.setEmail, { current: "ana", email: "ana@hod.test" });
  await expect(t.mutation(internal.admins.adopt, { email: "ana" })).rejects.toThrow("Nobody has an account");
  await expect(t.mutation(internal.admins.setEmail, { current: "ana@hod.test", email: "eve@hod.test" })).rejects.toThrow("USERNAME_TAKEN");

  expect(await t.mutation(internal.admins.adopt, { email: "ana@hod.test" })).toEqual(["Private"]);
  const hosts = await t.run(async (ctx) =>
    Promise.all((await ctx.db.query("events").collect()).map(async ({ slug, host }) => [slug, (await ctx.db.get("users", host!))?.name])));
  expect(hosts).toEqual([[slug, "ana"], [hers, "eve"]]);
});

test("deleting an account takes its hackathons, sign-ins and agents, and its name off what stays", async () => {
  const { t, signUp, userIdOf, store, exists } = setup();
  const [ana, eve] = [await signUp("ana"), await signUp("eve")];
  const userId = await userIdOf("eve");
  const film = await store(1);
  const { eventId: hers, teamIds: [herTeam] } = await t.mutation(internal.agent.createEvent, { title: "Hers", brief: "", teams: [{ name: "x", description: "x" }], userId });
  await t.mutation(internal.agent.submitEntry, { teamId: herTeam, film, ...entry });
  await eve.mutation(api.events.share, { eventId: hers, emails: ["ana@hod.test"] });
  await ana.mutation(api.comments.add, { eventId: hers, teamId: herTeam, text: "Nice" });

  const { eventId, teamIds: [teamId] } = await t.mutation(internal.agent.createEvent, {
    title: "Shared", brief: "", teams: [{ name: "y", description: "y" }], userId: await userIdOf("ana"),
  });
  await ana.mutation(api.events.share, { eventId, emails: ["eve@hod.test"] });
  await eve.mutation(api.comments.add, { eventId, text: "Hi" });
  await eve.mutation(api.notes.add, { teamId, at: 1, text: "Why?" });
  await ana.mutation(api.notes.add, { teamId, at: 2, text: "Because" });
  await t.run(async (ctx) => {
    const connectionId = await ctx.db.insert("connections", { userId, clientId: "c", clientName: "Claude Code" });
    await ctx.db.insert("credentials", { connectionId, kind: "access", hash: "h", expiresAt: Date.now() + HOUR });
  });

  await eve.mutation(api.admins.deleteAccount, {});
  await t.finishAllScheduledFunctions(vi.runAllTimers);

  await expect(eve.query(api.events.list, {})).rejects.toThrow("Sign in first");
  expect((await ana.query(api.events.list, {})).map(({ title }) => title)).toEqual(["Shared"]);
  expect(await exists(film)).toBe(false);
  expect(await ana.query(api.events.sharedWith, { eventId })).toEqual([]);
  expect((await ana.query(api.comments.list, { eventId })).map(({ author, text }) => [author, text])).toEqual([["Former member", "Hi"]]);
  expect((await ana.query(api.notes.list, { teamId })).map(({ author, text }) => [author, text])).toEqual([["Former member", "Why?"], ["ana", "Because"]]);
  expect(passwords.get(userId)).not.toBe("correct horse battery");
  await t.run(async (ctx) => {
    for (const table of ["connections", "credentials"] as const) expect(await ctx.db.query(table).collect()).toEqual([]);
    expect(await ctx.runQuery(components.auth.public.listSessions, { userId })).toEqual([]);
  });
  await signUp("eve");
});
