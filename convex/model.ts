import { getAuthUserId } from "@convex-dev/auth/server";
import { ConvexError, type Infer, type ObjectType, v } from "convex/values";
import type { Doc, Id } from "./_generated/dataModel";
import type { MutationCtx, QueryCtx } from "./_generated/server";
import { teamFields, entryFields, noteFields } from "./schema";
import { RESERVED_SLUGS, slugify } from "./slug";

const MAX_TEAMS = 50;
const MAX_NOTES = 500;
const MAX_FINDINGS = 50;
const MAX_COMMENTS = 500;

export const newTeam = v.object(teamFields);
export const newNote = v.object(noteFields);

export async function requireAdmin(ctx: QueryCtx): Promise<Doc<"users">> {
  const id = await getAuthUserId(ctx);
  const user = id && (await ctx.db.get("users", id));
  if (!user) throw new ConvexError("Sign in first");
  return user;
}

export async function getEvent(ctx: QueryCtx, id: Id<"events">) {
  const event = await ctx.db.get("events", id);
  if (!event) throw new ConvexError("Event not found");
  return event;
}

export async function getTeam(ctx: QueryCtx, id: Id<"teams">) {
  const team = await ctx.db.get("teams", id);
  if (!team) throw new ConvexError("Team not found");
  return team;
}

export const isHost = (user: Doc<"users">, { host }: Doc<"events">) => !host || host === user._id;

export const canOpen = (user: Doc<"users">, event: Doc<"events">) =>
  isHost(user, event) || event.sharedWith?.includes(user._id) === true;

export async function openEvent(ctx: QueryCtx, id: Id<"events">) {
  const user = await requireAdmin(ctx);
  const event = await getEvent(ctx, id);
  if (!canOpen(user, event)) throw new ConvexError("Event not found");
  return { user, event };
}

export async function openTeam(ctx: QueryCtx, id: Id<"teams">) {
  await requireAdmin(ctx);
  const team = await getTeam(ctx, id);
  return { team, ...(await openEvent(ctx, team.eventId)) };
}

/** For agents. Without a userId the caller holds the server's key, which opens every hackathon. */
export async function reachEvent(ctx: QueryCtx, id: Id<"events">, userId?: Id<"users">) {
  const event = await getEvent(ctx, id);
  if (!userId) return event;
  const user = await ctx.db.get("users", userId);
  if (!user || !canOpen(user, event)) throw new ConvexError("Event not found");
  return event;
}

export async function reachTeam(ctx: QueryCtx, id: Id<"teams">, userId?: Id<"users">) {
  const team = await getTeam(ctx, id);
  await reachEvent(ctx, team.eventId, userId);
  return team;
}

export async function openAsHost(ctx: QueryCtx, id: Id<"events">) {
  const opened = await openEvent(ctx, id);
  if (!isHost(opened.user, opened.event)) throw new ConvexError("Only the host can do that");
  return opened;
}

export const teamsOf = (ctx: QueryCtx, eventId: Id<"events">) =>
  ctx.db
    .query("teams")
    .withIndex("by_eventId", (q) => q.eq("eventId", eventId))
    .take(MAX_TEAMS);

export const notesOf = (ctx: QueryCtx, teamId: Id<"teams">) =>
  ctx.db
    .query("notes")
    .withIndex("by_teamId", (q) => q.eq("teamId", teamId))
    .take(MAX_NOTES);

export const findingsOf = (ctx: QueryCtx, teamId: Id<"teams">) =>
  ctx.db
    .query("findings")
    .withIndex("by_teamId", (q) => q.eq("teamId", teamId))
    .take(MAX_FINDINGS);

export async function commentsOf(ctx: QueryCtx, eventId: Id<"events">) {
  const comments = await ctx.db
    .query("comments")
    .withIndex("by_eventId", (q) => q.eq("eventId", eventId))
    .take(MAX_COMMENTS);
  return Promise.all(
    comments.map(async (c) => ({ ...c, author: (await ctx.db.get("users", c.userId))?.name ?? "Former admin" })),
  );
}

export async function withUrls(ctx: QueryCtx, team: Doc<"teams">) {
  const { entry } = team;
  return {
    ...team,
    filmUrl: entry ? await ctx.storage.getUrl(entry.film) : null,
    demoUrl: entry?.demo ? await ctx.storage.getUrl(entry.demo) : null,
  };
}

const required = (value: string, label: string) => {
  const text = value.trim();
  if (!text) throw new ConvexError(`${label} can't be empty`);
  return text;
};

const eventBySlug = (ctx: QueryCtx, slug: string) =>
  ctx.db
    .query("events")
    .withIndex("by_slug", (q) => q.eq("slug", slug))
    .unique();

/** Also accepts an event id, so links from before slugs keep working. */
export async function findEvent(ctx: QueryCtx, slug: string) {
  const id = ctx.db.normalizeId("events", slug);
  return (await eventBySlug(ctx, slug)) ?? (id && (await ctx.db.get("events", id)));
}

async function freeSlug(ctx: QueryCtx, title: string) {
  const base = slugify(title) || "hackathon";
  let slug = base;
  for (let n = 2; RESERVED_SLUGS.has(slug) || (await eventBySlug(ctx, slug)); n++) slug = `${base}-${n}`;
  return slug;
}

export async function createEvent(ctx: MutationCtx, { title, brief, host }: { title: string; brief: string; host?: Id<"users"> }) {
  const slug = await freeSlug(ctx, title);
  const eventId = await ctx.db.insert("events", { title: required(title, "Title"), slug, brief: brief.trim(), host });
  return { eventId, slug };
}

export async function addTeams(ctx: MutationCtx, eventId: Id<"events">, teams: Infer<typeof newTeam>[]) {
  await getEvent(ctx, eventId);
  const existing = await teamsOf(ctx, eventId);
  if (existing.length + teams.length > MAX_TEAMS) throw new ConvexError(`An event holds up to ${MAX_TEAMS} teams`);
  return Promise.all(
    teams.map(({ name, description }) =>
      ctx.db.insert("teams", {
        eventId,
        name: required(name, "Team name"),
        description: required(description, "Team description"),
        status: "waiting",
      }),
    ),
  );
}

export async function updateTeam(ctx: MutationCtx, teamId: Id<"teams">, fields: Partial<Infer<typeof newTeam>>) {
  await getTeam(ctx, teamId);
  if (fields.name !== undefined) required(fields.name, "Team name");
  if (fields.description !== undefined) required(fields.description, "Team description");
  await ctx.db.patch("teams", teamId, fields);
}

async function deleteFiles(ctx: MutationCtx, files: (Id<"_storage"> | undefined)[], keep?: Id<"_storage">) {
  for (const file of files) {
    if (!file || file === keep) continue;
    // why: two entries can share an uploaded file, and deleting a missing one throws.
    if (await ctx.db.system.get("_storage", file)) await ctx.storage.delete(file);
  }
}

export async function removeTeam(ctx: MutationCtx, teamId: Id<"teams">) {
  const team = await getTeam(ctx, teamId);
  await deleteFiles(ctx, [team.entry?.film, team.entry?.demo, team.source]);
  for (const note of await notesOf(ctx, teamId)) await ctx.db.delete("notes", note._id);
  for (const finding of await findingsOf(ctx, teamId)) await ctx.db.delete("findings", finding._id);
  for (const comment of await commentsOf(ctx, team.eventId))
    if (comment.teamId === teamId) await ctx.db.delete("comments", comment._id);
  const event = await ctx.db.get("events", team.eventId);
  if (event?.winner?.teamId === teamId) await ctx.db.patch("events", event._id, { winner: undefined });
  await ctx.db.delete("teams", teamId);
}

const requireFile = async (ctx: MutationCtx, id: Id<"_storage">, type: string) => {
  const file = await ctx.db.system.get("_storage", id);
  if (!file) throw new ConvexError("Uploaded file not found");
  if (!file.contentType?.startsWith(type))
    throw new ConvexError(`Expected ${type}, got ${file.contentType}. Send the Content-Type header when uploading.`);
};

/** Findings the host starred survive a new submission; the rest are replaced. */
async function replaceFindings(ctx: MutationCtx, teamId: Id<"teams">, texts: string[]) {
  const existing = await findingsOf(ctx, teamId);
  const starred = existing.filter((f) => f.important);
  const added = new Set(texts.map((text) => required(text, "Finding")));
  for (const { text } of starred) added.delete(text);
  if (starred.length + added.size > MAX_FINDINGS) throw new ConvexError(`A team holds up to ${MAX_FINDINGS} findings`);
  for (const finding of existing) if (!finding.important) await ctx.db.delete("findings", finding._id);
  for (const text of added) await ctx.db.insert("findings", { teamId, text, important: false });
}

export async function submitEntry(
  ctx: MutationCtx,
  teamId: Id<"teams">,
  entry: ObjectType<typeof entryFields>,
  findings: string[],
) {
  const team = await getTeam(ctx, teamId);
  await requireFile(ctx, entry.film, "video/mp4");
  await replaceFindings(ctx, teamId, findings);
  await deleteFiles(ctx, [team.entry?.film, team.entry?.demo], entry.film);
  await ctx.db.patch("teams", teamId, { entry, status: "ready", progress: undefined });
}

export async function saveSource(ctx: MutationCtx, teamId: Id<"teams">, source: Id<"_storage">) {
  const team = await getTeam(ctx, teamId);
  await requireFile(ctx, source, "application/gzip");
  await deleteFiles(ctx, [team.source], source);
  await ctx.db.patch("teams", teamId, { source });
}

export async function addComment(
  ctx: MutationCtx,
  userId: Id<"users">,
  { eventId, teamId, text }: { eventId: Id<"events">; teamId?: Id<"teams">; text: string },
) {
  if (teamId && (await getTeam(ctx, teamId)).eventId !== eventId) throw new ConvexError("That team is in another event");
  if ((await commentsOf(ctx, eventId)).length >= MAX_COMMENTS) throw new ConvexError("Too many comments");
  await ctx.db.insert("comments", { eventId, teamId, userId, text: required(text, "Comment") });
}

export async function addNotes(
  ctx: MutationCtx,
  teamId: Id<"teams">,
  author: string,
  notes: Infer<typeof newNote>[],
) {
  await getTeam(ctx, teamId);
  if ((await notesOf(ctx, teamId)).length + notes.length > MAX_NOTES) throw new ConvexError("Too many notes");
  for (const note of notes) {
    const parent = note.replyTo && (await ctx.db.get("notes", note.replyTo));
    if (note.replyTo && parent?.teamId !== teamId) throw new ConvexError("replyTo is not a note on this team");
    if (!(note.at >= 0)) throw new ConvexError("at must be 0 or more seconds");
    await ctx.db.insert("notes", { ...note, text: required(note.text, "Note"), teamId, author });
  }
}
