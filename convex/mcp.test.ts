/// <reference types="vite/client" />
import { convexTest } from "convex-test";
import { beforeEach, expect, test, vi } from "vitest";
import { api, internal } from "./_generated/api";
import type { Id } from "./_generated/dataModel";
import { findEvent } from "./model";
import schema from "./schema";
import { VOICES } from "./voices";

const modules = import.meta.glob("./**/*.ts");
const KEY = "test-key";
const setup = () => convexTest(schema, modules);
type T = ReturnType<typeof setup>;

beforeEach(() => vi.stubEnv("MCP_KEY", KEY));

const post = (t: T, body: unknown, key = KEY) =>
  t.fetch("/mcp", { method: "POST", headers: { Authorization: `Bearer ${key}` }, body: JSON.stringify(body) });

async function call(t: T, name: string, args: object = {}) {
  const response = await post(t, { jsonrpc: "2.0", id: 1, method: "tools/call", params: { name, arguments: args } });
  const { result } = await response.json();
  const text: string = result.content[0].text;
  return { isError: result.isError === true, text, data: result.isError ? null : JSON.parse(text) };
}

const store = (t: T, type: string) => t.run((ctx) => ctx.storage.store(new Blob(["x"], { type })));

async function eventWithTeams(t: T, count: number) {
  const teams = Array.from({ length: count }, (_, i) => ({ name: `Team ${i}`, description: "Builds it" }));
  const { data } = await call(t, "create_event", { title: "Event", brief: "Brief", teams });
  return data as { eventId: Id<"events">; teamIds: Id<"teams">[] };
}

test("rejects a wrong key, and every key when none is configured", async () => {
  const t = setup();
  const ping = { jsonrpc: "2.0", id: 1, method: "ping" };
  expect((await post(t, ping, "wrong")).status).toBe(401);
  expect((await post(t, ping)).status).toBe(200);
  vi.stubEnv("MCP_KEY", "");
  expect((await post(t, ping, "")).status).toBe(401);
});

test("answers the MCP handshake and lists tools", async () => {
  const t = setup();
  const init = await (await post(t, { jsonrpc: "2.0", id: 1, method: "initialize", params: {} })).json();
  expect(init.result.serverInfo.name).toBe("hackathons");
  expect((await post(t, { jsonrpc: "2.0", method: "notifications/initialized" })).status).toBe(202);
  const { result } = await (await post(t, { jsonrpc: "2.0", id: 2, method: "tools/list" })).json();
  expect(result.tools.map((x: { name: string }) => x.name)).toContain("add_teams");
  const unknown = await post(t, { jsonrpc: "2.0", id: 3, method: "tools/call", params: { name: "toString" } });
  expect((await unknown.json()).error.code).toBe(-32602);
});

test("creates any number of teams and refuses one without a description", async () => {
  const t = setup();
  const { eventId, teamIds } = await eventWithTeams(t, 7);
  await call(t, "add_teams", { eventId, teams: [{ name: "Late", description: "Arrives late" }] });
  expect(teamIds).toHaveLength(7);
  expect((await call(t, "get_event", { eventId })).data.teams).toHaveLength(8);
  expect((await call(t, "add_teams", { eventId, teams: [{ name: "Empty", description: " " }] })).isError).toBe(true);
});

test("gives each event its own readable link and still opens old id links", async () => {
  const t = setup();
  const create = async (title: string) => (await call(t, "create_event", { title, brief: "" })).data;
  const first = await create("¡Señal Única 2026!");
  expect(first.slug).toBe("senal-unica-2026");
  expect((await create("Señal única 2026")).slug).toBe("senal-unica-2026-2");
  expect((await create("🎉")).slug).toBe("hackathon");
  expect((await create("Films")).slug).toBe("films-2");
  const find = (slug: string) => t.run(async (ctx) => (await findEvent(ctx, slug))?._id);
  expect(await find("senal-unica-2026")).toBe(first.eventId);
  expect(await find(first.eventId)).toBe(first.eventId);
  expect(await find("nothing-here")).toBeNull();
});

test("progress shows while building and clears on submit", async () => {
  const t = setup();
  const { teamIds } = await eventWithTeams(t, 1);
  const [teamId] = teamIds;
  await call(t, "post_progress", { teamId, progress: "Filming" });
  expect((await call(t, "get_entry", { teamId })).data).toMatchObject({ status: "building", progress: "Filming" });
  await call(t, "post_progress", { teamId, progress: "Render failed", stopped: true });
  expect((await call(t, "get_entry", { teamId })).data).toMatchObject({ status: "waiting", progress: "Render failed" });
  await call(t, "submit_entry", { teamId, film: await store(t, "video/mp4"), name: "A", oneLiner: "B", findings: [], buildNotes: "C" });
  const { data } = await call(t, "get_entry", { teamId });
  expect(data.status).toBe("ready");
  expect(data.progress).toBeUndefined();
});

test("a resubmitted entry replaces the film and deletes the old file", async () => {
  const t = setup();
  const { teamIds } = await eventWithTeams(t, 1);
  const entry = { teamId: teamIds[0], name: "App", oneLiner: "Does it", findings: [], buildNotes: "Notes" };
  const [first, second, page] = [await store(t, "video/mp4"), await store(t, "video/mp4"), await store(t, "text/html")];
  expect((await call(t, "submit_entry", { ...entry, film: page })).isError).toBe(true);
  await call(t, "submit_entry", { ...entry, film: first });
  await t.run(async (ctx) => {
    const team = await ctx.db.get("teams", teamIds[0]);
    await ctx.db.patch("teams", teamIds[0], { entry: { ...team!.entry!, demo: page } });
  });
  await call(t, "submit_entry", { ...entry, film: second });
  const { data } = await call(t, "get_entry", { teamId: teamIds[0] });
  expect(data).toMatchObject({ status: "ready", entry: { film: second, buildNotes: "Notes" } });
  const left = await t.run((ctx) => ctx.db.system.query("_storage").collect());
  expect(left.map((f) => f._id)).toEqual([second]);
});

test("starred findings survive a new submission, the rest are replaced, and removing the team clears them", async () => {
  const t = setup();
  const { teamIds } = await eventWithTeams(t, 1);
  const [teamId] = teamIds;
  const submit = async (findings: string[]) =>
    call(t, "submit_entry", { teamId, film: await store(t, "video/mp4"), name: "A", oneLiner: "B", buildNotes: "C", findings });
  const kept = async () =>
    (await call(t, "get_entry", { teamId })).data.findings.map((f: { text: string; important: boolean }) => [f.text, f.important]);

  await submit(["Voice first", "Needs a login"]);
  await t.run(async (ctx) => {
    const [first] = await ctx.db.query("findings").collect();
    await ctx.db.patch("findings", first._id, { important: true });
  });
  await submit(["Voice first", "Text as a way out"]);
  expect(await kept()).toEqual([["Voice first", true], ["Text as a way out", false]]);
  expect((await submit([" "])).isError).toBe(true);
  expect(await kept()).toHaveLength(2);
  await call(t, "remove_team", { teamId });
  expect(await t.run((ctx) => ctx.db.query("findings").collect())).toEqual([]);
});

test("films are narrated in Spanish until the host picks another voice", async () => {
  const t = setup();
  const { eventId } = await eventWithTeams(t, 0);
  const voice = async () => (await call(t, "get_event", { eventId })).data.voice;
  expect((await voice()).language).toBe("es");
  const english = VOICES.find((v) => v.language === "en")!;
  await t.run((ctx) => ctx.db.patch("events", eventId, { voiceId: english.voiceId }));
  expect(await voice()).toEqual({ voiceId: english.voiceId, name: english.name, language: "en" });
});

test("scouts can answer a judge's note but not write as a judge or across teams", async () => {
  const t = setup();
  const { teamIds } = await eventWithTeams(t, 2);
  const [teamId, other] = teamIds;
  const judgeNote = await t.run((ctx) =>
    ctx.db.insert("notes", { teamId, author: "diego", kind: "judge", at: 3, text: "Why?" }),
  );
  const note = { kind: "further", at: 3, text: "Because", replyTo: judgeNote };
  expect((await call(t, "add_notes", { teamId, notes: [note, { ...note, kind: "judge" }] })).isError).toBe(false);
  expect((await call(t, "add_notes", { teamId: other, notes: [note] })).isError).toBe(true);
  const { data } = await call(t, "get_entry", { teamId });
  expect(data.notes.map((n: { kind: string }) => n.kind)).toEqual(["judge", "further", "headsUp"]);
});

test("removing the winning team clears its notes and the win", async () => {
  const t = setup();
  const { eventId, teamIds } = await eventWithTeams(t, 2);
  const [teamId] = teamIds;
  await t.run(async (ctx) => {
    await ctx.db.insert("notes", { teamId, author: "diego", kind: "judge", at: 0, text: "Nice" });
    await ctx.db.patch("events", eventId, { winner: { teamId, why: "Clear" } });
  });
  await call(t, "remove_team", { teamId });
  const after = await t.run(async (ctx) => ({
    notes: await ctx.db.query("notes").collect(),
    event: await ctx.db.get("events", eventId),
  }));
  expect(after.notes).toEqual([]);
  expect(after.event?.winner).toBeUndefined();
});

test("teams that share an uploaded file can both be removed", async () => {
  const t = setup();
  const { teamIds } = await eventWithTeams(t, 2);
  const film = await store(t, "video/mp4");
  for (const teamId of teamIds) await call(t, "submit_entry", { teamId, film, name: "A", oneLiner: "B", findings: [], buildNotes: "C" });
  for (const teamId of teamIds) expect((await call(t, "remove_team", { teamId })).isError).toBe(false);
});

test("the panel's functions refuse anyone who isn't signed in", async () => {
  const t = setup();
  await expect(t.query(api.events.list, {})).rejects.toThrow("Sign in first");
  await expect(t.mutation(api.events.create, { title: "x", brief: "" })).rejects.toThrow("Sign in first");
  await expect(
    t.mutation(internal.admins.refuseSignUp, { method: { name: "usernamePassword", profile: {} } }),
  ).rejects.toThrow("Sign-up is closed");
});

test("keeps the code of a film, replaces it, and deletes it with its team", async () => {
  const t = setup();
  const { teamIds: [teamId] } = await eventWithTeams(t, 1);
  expect((await call(t, "get_entry", { teamId })).data.sourceUrl).toBeNull();
  expect((await call(t, "save_source", { teamId, source: await store(t, "video/mp4") })).isError).toBe(true);

  const [first, second] = [await store(t, "application/gzip"), await store(t, "application/gzip")];
  await call(t, "save_source", { teamId, source: first });
  await call(t, "submit_entry", { teamId, film: await store(t, "video/mp4"), name: "A", oneLiner: "B", findings: [], buildNotes: "C" });
  expect((await call(t, "get_entry", { teamId })).data.sourceUrl).toEqual(expect.any(String));

  await call(t, "save_source", { teamId, source: second });
  const exists = (file: string) => t.run(async (ctx) => (await ctx.db.system.get("_storage", file as Id<"_storage">)) !== null);
  expect([await exists(first), await exists(second)]).toEqual([false, true]);
  await call(t, "remove_team", { teamId });
  expect(await exists(second)).toBe(false);
});
