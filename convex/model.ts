import { getAuthUserId } from "@convex-dev/auth/server";
import { ConvexError, type Infer, type ObjectType, v } from "convex/values";
import { components } from "./_generated/api";
import type { Doc, Id } from "./_generated/dataModel";
import type { MutationCtx, QueryCtx } from "./_generated/server";
import { teamFields, entryFields, noteFields } from "./schema";
import { RESERVED_SLUGS, slugify } from "./slug";

const MAX_TEAMS = 50;
const MAX_NOTES = 500;
const MAX_FINDINGS = 50;
const MAX_COMMENTS = 500;
const MAX_SHARES = 50;
const MAX_LISTED = 100;
const MAX_SWEPT = 200;
const MAX_TEXT = 20_000;
const MAX_BRIEF = 100_000;
const DAY = 24 * 60 * 60_000;

export const FORMER_MEMBER = "Former member";

const SIGNED_UP = { events: 3, teams: 10, uploadsPerDay: 40, fileMegabytes: 100 };

export const newTeam = v.object(teamFields);
export const newNote = v.object(noteFields);

export async function requireUser(ctx: QueryCtx): Promise<Doc<"users">> {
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

export const isHost = (user: Doc<"users">, { host }: Doc<"events">) => (host ? host === user._id : !user.signedUp);

export const canOpen = async (ctx: QueryCtx, user: Doc<"users">, event: Doc<"events">) =>
  isHost(user, event) ||
  (await ctx.db
    .query("shares")
    .withIndex("by_eventId_and_userId", (q) => q.eq("eventId", event._id).eq("userId", user._id))
    .first()) !== null;

export const hostedBy = (ctx: QueryCtx, host?: Id<"users">) =>
  ctx.db
    .query("events")
    .withIndex("by_host", (q) => q.eq("host", host))
    .order("desc")
    .take(MAX_LISTED);

const newestFirst = (events: Doc<"events">[]) => events.sort((a, b) => b._creationTime - a._creationTime).slice(0, MAX_LISTED);

export async function eventsOf(ctx: QueryCtx, user: Doc<"users">) {
  const shares = await ctx.db
    .query("shares")
    .withIndex("by_userId", (q) => q.eq("userId", user._id))
    .order("desc")
    .take(MAX_LISTED);
  const shared = await Promise.all(shares.map(({ eventId }) => ctx.db.get("events", eventId)));
  const unhosted = user.signedUp ? [] : await hostedBy(ctx);
  return newestFirst([...(await hostedBy(ctx, user._id)), ...shared.filter((event) => event !== null), ...unhosted]);
}

/** For the server's key. Leaves out what people who signed up host, which would bury the rest. */
export async function eventsOfAdmins(ctx: QueryCtx) {
  const admins = await ctx.db.query("users").withIndex("by_signedUp", (q) => q.eq("signedUp", undefined)).take(MAX_LISTED);
  const hosts = [undefined, ...admins.map(({ _id }) => _id)];
  return newestFirst((await Promise.all(hosts.map((host) => hostedBy(ctx, host)))).flat());
}

export async function openEvent(ctx: QueryCtx, id: Id<"events">) {
  const user = await requireUser(ctx);
  const event = await getEvent(ctx, id);
  if (!(await canOpen(ctx, user, event))) throw new ConvexError("Event not found");
  return { user, event };
}

export async function openTeam(ctx: QueryCtx, id: Id<"teams">) {
  await requireUser(ctx);
  const team = await getTeam(ctx, id);
  return { team, ...(await openEvent(ctx, team.eventId)) };
}

/** For agents. Without a userId the caller holds the server's key, which opens every hackathon. */
export async function reachEvent(ctx: QueryCtx, id: Id<"events">, userId?: Id<"users">) {
  const event = await getEvent(ctx, id);
  if (!userId) return event;
  const user = await ctx.db.get("users", userId);
  if (!user || !(await canOpen(ctx, user, event))) throw new ConvexError("Event not found");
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
    comments.map(async (c) => ({ ...c, author: (await ctx.db.get("users", c.userId))?.name ?? FORMER_MEMBER })),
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

export const sharesOf = (ctx: QueryCtx, eventId: Id<"events">) =>
  ctx.db
    .query("shares")
    .withIndex("by_eventId_and_userId", (q) => q.eq("eventId", eventId))
    .collect();

/** The email is what they sign in with. Accounts from before emails still have a username there. */
export async function userWithEmail(ctx: QueryCtx, email: string) {
  const found = await ctx.runQuery(components.authUsername.public.getUserIdByUsername, { username: email });
  const id = found && ctx.db.normalizeId("users", found);
  if (!id) throw new ConvexError(`Nobody has an account with ${email}`);
  return id;
}

/** Replaces who the event is shared with, and makes the user its host. */
export async function shareEvent(ctx: MutationCtx, eventId: Id<"events">, host: Id<"users">, emails: string[]) {
  if (emails.length > MAX_SHARES) throw new ConvexError(`You can share with up to ${MAX_SHARES} people`);
  const people = new Set(await Promise.all(emails.map((email) => userWithEmail(ctx, email))));
  people.delete(host);
  for (const { _id } of await sharesOf(ctx, eventId)) await ctx.db.delete("shares", _id);
  for (const userId of people) await ctx.db.insert("shares", { eventId, userId });
  await ctx.db.patch("events", eventId, { host });
}

const isHostSignedUp = async (ctx: QueryCtx, { host }: { host?: Id<"users"> }) =>
  host !== undefined && (await ctx.db.get("users", host))?.signedUp === true;

export async function countUpload(ctx: MutationCtx, userId?: Id<"users">) {
  const user = userId && (await ctx.db.get("users", userId));
  if (!user || !user.signedUp) return;
  const recent = (user.uploads ?? []).filter((at) => at > Date.now() - DAY);
  if (recent.length >= SIGNED_UP.uploadsPerDay) throw new ConvexError(`You can upload ${SIGNED_UP.uploadsPerDay} files a day. Try again tomorrow.`);
  await ctx.db.patch("users", user._id, { uploads: [...recent, Date.now()] });
}

export function checkLength(value: string, label: string, max = MAX_TEXT) {
  if (value.length > max) throw new ConvexError(`${label} is too long: up to ${max} characters`);
}

export const checkBrief = (brief: string) => checkLength(brief, "The challenge", MAX_BRIEF);

const required = (value: string, label: string) => {
  checkLength(value, label);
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
  checkBrief(brief);
  if ((await isHostSignedUp(ctx, { host })) && (await hostedBy(ctx, host)).length >= SIGNED_UP.events)
    throw new ConvexError(`You can host ${SIGNED_UP.events} hackathons. Delete one to make room.`);
  const slug = await freeSlug(ctx, title);
  const eventId = await ctx.db.insert("events", { title: required(title, "Title"), slug, brief: brief.trim(), host });
  return { eventId, slug };
}

export async function addTeams(ctx: MutationCtx, eventId: Id<"events">, teams: Infer<typeof newTeam>[]) {
  const event = await getEvent(ctx, eventId);
  const existing = await teamsOf(ctx, eventId);
  const max = (await isHostSignedUp(ctx, event)) ? SIGNED_UP.teams : MAX_TEAMS;
  if (existing.length + teams.length > max) throw new ConvexError(`This hackathon holds up to ${max} teams`);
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

async function isUsed(ctx: QueryCtx, file: Id<"_storage">) {
  return (
    (await ctx.db.query("teams").withIndex("by_film", (q) => q.eq("entry.film", file)).first()) ??
    (await ctx.db.query("teams").withIndex("by_demo", (q) => q.eq("entry.demo", file)).first()) ??
    (await ctx.db.query("teams").withIndex("by_source", (q) => q.eq("source", file)).first())
  ) !== null;
}

/** Call it once no team should hold the files: the ones a team still uses stay. */
async function deleteFiles(ctx: MutationCtx, files: (Id<"_storage"> | undefined)[]) {
  for (const file of files)
    if (file && !(await isUsed(ctx, file)) && (await ctx.db.system.get("_storage", file))) await ctx.storage.delete(file);
}

/** Deletes uploads from that range that no team uses. Returns where to continue, or null at the end. */
export async function deleteUnusedUploads(ctx: MutationCtx, after: number, before: number) {
  const files = await ctx.db.system
    .query("_storage")
    .withIndex("by_creation_time", (q) => q.gt("_creationTime", after).lt("_creationTime", before))
    .take(MAX_SWEPT);
  await deleteFiles(ctx, files.map(({ _id }) => _id));
  return files.length === MAX_SWEPT ? files[MAX_SWEPT - 1]._creationTime : null;
}

export async function removeTeam(ctx: MutationCtx, teamId: Id<"teams">) {
  const team = await getTeam(ctx, teamId);
  for (const note of await notesOf(ctx, teamId)) await ctx.db.delete("notes", note._id);
  for (const finding of await findingsOf(ctx, teamId)) await ctx.db.delete("findings", finding._id);
  for (const comment of await commentsOf(ctx, team.eventId))
    if (comment.teamId === teamId) await ctx.db.delete("comments", comment._id);
  const event = await ctx.db.get("events", team.eventId);
  if (event?.winner?.teamId === teamId) await ctx.db.patch("events", event._id, { winner: undefined });
  await ctx.db.delete("teams", teamId);
  await deleteFiles(ctx, [team.entry?.film, team.entry?.demo, team.source]);
}

export async function removeEvent(ctx: MutationCtx, eventId: Id<"events">) {
  // why: removing a team reads the comments left in its hackathon, so with these gone first a big one fits in a transaction.
  for (const comment of await commentsOf(ctx, eventId)) await ctx.db.delete("comments", comment._id);
  for (const team of await teamsOf(ctx, eventId)) await removeTeam(ctx, team._id);
  for (const { _id } of await sharesOf(ctx, eventId)) await ctx.db.delete("shares", _id);
  await ctx.db.delete("events", eventId);
}

const requireFile = async (ctx: MutationCtx, { eventId }: Doc<"teams">, id: Id<"_storage">, type: string) => {
  const file = await ctx.db.system.get("_storage", id);
  if (!file) throw new ConvexError("Uploaded file not found");
  if (!file.contentType?.startsWith(type))
    throw new ConvexError(`Expected ${type}, got ${file.contentType}. Send the Content-Type header when uploading.`);
  if (file.size > SIGNED_UP.fileMegabytes * 1e6 && (await isHostSignedUp(ctx, await getEvent(ctx, eventId))))
    throw new ConvexError(`That file is over ${SIGNED_UP.fileMegabytes} MB. Make it smaller and upload it again.`);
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
  await requireFile(ctx, team, entry.film, "video/mp4");
  checkLength(entry.name, "The name");
  checkLength(entry.oneLiner, "The one-liner");
  checkLength(entry.buildNotes, "buildNotes");
  await replaceFindings(ctx, teamId, findings);
  await ctx.db.patch("teams", teamId, { entry, status: "ready", progress: undefined });
  await deleteFiles(ctx, [team.entry?.film, team.entry?.demo]);
}

export async function saveSource(ctx: MutationCtx, teamId: Id<"teams">, source: Id<"_storage">) {
  const team = await getTeam(ctx, teamId);
  await requireFile(ctx, team, source, "application/gzip");
  await ctx.db.patch("teams", teamId, { source });
  await deleteFiles(ctx, [team.source]);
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
  userId?: Id<"users">,
) {
  await getTeam(ctx, teamId);
  if ((await notesOf(ctx, teamId)).length + notes.length > MAX_NOTES) throw new ConvexError("Too many notes");
  for (const note of notes) {
    const parent = note.replyTo && (await ctx.db.get("notes", note.replyTo));
    if (note.replyTo && parent?.teamId !== teamId) throw new ConvexError("replyTo is not a note on this team");
    if (!(note.at >= 0)) throw new ConvexError("at must be 0 or more seconds");
    await ctx.db.insert("notes", { ...note, text: required(note.text, "Note"), teamId, author, userId });
  }
}
