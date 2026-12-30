/// <reference types="vite/client" />
import { registerUsername } from "@convex-dev/auth/components/username/test";
import { convexTest } from "convex-test";
import { expect, test, vi } from "vitest";
import { api, components, internal } from "./_generated/api";
import type { QueryCtx } from "./_generated/server";
import schema from "./schema";

vi.mock("@convex-dev/auth/server", async (original) => ({
  ...(await original<object>()),
  getAuthUserId: async (ctx: QueryCtx) => (await ctx.auth.getUserIdentity())?.subject ?? null,
}));

async function setup() {
  const t = convexTest(schema, import.meta.glob("./**/*.ts"));
  registerUsername(t);
  const admin = async (name: string) => {
    const id = await t.run((ctx) => ctx.db.insert("users", { name }));
    await t.run((ctx) => ctx.runMutation(components.authUsername.public.setUsername, { userId: id, username: `${name}@hod.test` }));
    return { id, ...t.withIdentity({ subject: id }) };
  };
  const [ana, ben, eve] = [await admin("ana"), await admin("ben"), await admin("eve")];
  const slug = await ana.mutation(api.events.create, { title: "Event", brief: "" });
  const eventId = (await ana.query(api.events.get, { slug }))!.event._id;
  await ana.mutation(api.events.addTeam, { eventId, name: "Team", description: "Builds it" });
  const teamId = (await ana.query(api.events.get, { slug }))!.teams[0]._id;
  return { t, ana, ben, eve, slug, eventId, teamId };
}

test("only the host and the admins it is shared with can reach a hackathon", async () => {
  const { t, ana, ben, eve, slug, eventId, teamId } = await setup();
  await ana.mutation(api.events.share, { eventId, emails: ["Ben@hod.test"] });
  const { noteId, findingId } = await t.run(async (ctx) => ({
    noteId: await ctx.db.insert("notes", { teamId, author: "ana", kind: "judge", at: 0, text: "Why?" }),
    findingId: await ctx.db.insert("findings", { teamId, text: "Voice first", important: false }),
  }));
  await ana.mutation(api.comments.add, { eventId, text: "Hi" });

  expect(await ben.query(api.events.list, {})).toHaveLength(1);
  expect((await ben.query(api.events.get, { slug }))?.hosting).toBe(false);
  await ben.mutation(api.events.update, { eventId, title: "Better" });

  expect(await eve.query(api.events.list, {})).toEqual([]);
  expect(await eve.query(api.events.get, { slug })).toBeNull();
  const refused = [
    () => eve.mutation(api.events.update, { eventId, title: "x" }),
    () => eve.mutation(api.events.share, { eventId, emails: ["eve@hod.test"] }),
    () => eve.mutation(api.events.remove, { eventId }),
    () => eve.mutation(api.events.addTeam, { eventId, name: "x", description: "x" }),
    () => eve.mutation(api.events.editTeam, { teamId, name: "x" }),
    () => eve.mutation(api.events.deleteTeam, { teamId }),
    () => eve.mutation(api.events.crown, { teamId, why: "x" }),
    () => eve.query(api.notes.list, { teamId }),
    () => eve.mutation(api.notes.add, { teamId, at: 0, text: "x" }),
    () => eve.mutation(api.notes.remove, { noteId }),
    () => eve.query(api.findings.list, { teamId }),
    () => eve.mutation(api.findings.star, { findingId, important: true }),
    () => eve.mutation(api.findings.remove, { findingId }),
    () => eve.query(api.comments.list, { eventId }),
    () => eve.mutation(api.comments.add, { eventId, text: "x" }),
  ];
  for (const attempt of refused) await expect(attempt()).rejects.toThrow("Event not found");

  expect(await ana.query(api.events.sharedWith, { eventId })).toEqual(["ben@hod.test"]);
  await expect(ben.query(api.events.sharedWith, { eventId })).rejects.toThrow("Only the host");
  await expect(ana.mutation(api.events.share, { eventId, emails: ["nobody@hod.test"] })).rejects.toThrow("Nobody has an account with nobody@hod.test");
  await ana.mutation(api.events.share, { eventId, emails: [] });
  expect(await ben.query(api.events.get, { slug })).toBeNull();
  expect(await ben.query(api.events.list, {})).toEqual([]);
});

test("only the host can share or delete a hackathon", async () => {
  const { ana, ben, eventId } = await setup();
  await ana.mutation(api.events.share, { eventId, emails: ["Ben@hod.test"] });
  await expect(ben.mutation(api.events.share, { eventId, emails: [] })).rejects.toThrow("Only the host");
  await expect(ben.mutation(api.events.remove, { eventId })).rejects.toThrow("Only the host");
  await ana.mutation(api.events.remove, { eventId });
});

test("a hackathon without a host is open to every admin until one of them shares it", async () => {
  const { t, ben, eve } = await setup();
  const { eventId, slug } = await t.mutation(internal.agent.createEvent, { title: "From the MCP", brief: "" });
  expect((await eve.query(api.events.get, { slug }))?.hosting).toBe(true);
  await ben.mutation(api.events.share, { eventId, emails: [] });
  expect(await eve.query(api.events.get, { slug })).toBeNull();
  expect((await ben.query(api.events.get, { slug }))?.hosting).toBe(true);
});

test("admins comment on a project or the whole hackathon and delete only their own", async () => {
  const { t, ana, ben, eventId, teamId } = await setup();
  await ana.mutation(api.events.share, { eventId, emails: ["Ben@hod.test"] });
  await ana.mutation(api.comments.add, { eventId, text: " Overall " });
  await ben.mutation(api.comments.add, { eventId, teamId, text: "On the project" });
  await expect(ben.mutation(api.comments.add, { eventId, text: " " })).rejects.toThrow("can't be empty");

  const other = await t.mutation(internal.agent.createEvent, { title: "Other", brief: "", teams: [{ name: "x", description: "x" }] });
  await expect(ana.mutation(api.comments.add, { eventId, teamId: other.teamIds[0], text: "x" })).rejects.toThrow("another event");

  const [overall, project] = await ben.query(api.comments.list, { eventId });
  expect(overall).toMatchObject({ author: "ana", text: "Overall", mine: false });
  expect(project).toMatchObject({ author: "ben", teamId, mine: true });
  await expect(ben.mutation(api.comments.remove, { commentId: overall._id })).rejects.toThrow("your own");

  await ana.mutation(api.events.deleteTeam, { teamId });
  expect((await ana.query(api.comments.list, { eventId })).map((c) => c.text)).toEqual(["Overall"]);
  await ana.mutation(api.events.remove, { eventId });
  expect(await t.run((ctx) => ctx.db.query("comments").collect())).toEqual([]);
});
