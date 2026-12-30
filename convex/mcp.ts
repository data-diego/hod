import { ConvexError } from "convex/values";
import { internal } from "./_generated/api";
import type { Id } from "./_generated/dataModel";
import { type ActionCtx, env, httpAction } from "./_generated/server";
import { hashOf } from "./oauth";

const PROTOCOL_VERSION = "2025-06-18";

const INSTRUCTIONS = `HoD (Hackathon on Demand): a person hosts an event with a challenge and any number of teams. Each team is one agent that turns its description into a narrated film of the product, within the caveats of the challenge, plus a list of findings. Nothing is built: the film is the entry. People judge; you never rank entries or name a winner.
The host stars the findings that matter and deletes the rest. To answer "how would this really work?" or "did they meet the caveats?", read buildNotes in get_entry.
Times ("at") are seconds into the film.
Writing the challenge, adding teams and answering questions about an entry need only these tools. Making a film also needs the kit, a terminal, and keys for ElevenLabs and OpenRouter: work inside a clone of https://github.com/data-diego/hod and follow .claude/skills/hackathon/SKILL.md there. If the person has no clone, offer to make one with the steps under "What you need" and "Get the film kit" in its README.`;

const id = (of: string) => ({ type: "string", description: `Id of the ${of}` });
const text = (description: string) => ({ type: "string", description });

const team = {
  name: text("Short, memorable team name"),
  description: text("What this team will build, for whom, and what makes it different from the other teams. Two or three sentences."),
};
const teams = { type: "array", items: { type: "object", properties: team, required: ["name", "description"] } };

// why: JSON from the network; each internal function validates it with its own Convex validators.
type Args = any;
type Tool = {
  description: string;
  properties?: Record<string, unknown>;
  required?: string[];
  run: (ctx: ActionCtx, args: Args) => Promise<unknown>;
};

const TOOLS: Record<string, Tool> = {
  list_events: {
    description: "List events, newest first.",
    run: (ctx, { userId }) => ctx.runQuery(internal.agent.listEvents, { userId }),
  },
  get_event: {
    description: "Read an event: the challenge, the ElevenLabs voice and language its films are narrated in, its teams with their progress and entries, people's comments (about one team when they have a teamId, about the whole event when they don't), and the winner if there is one.",
    properties: { eventId: id("event") },
    required: ["eventId"],
    run: (ctx, args) => ctx.runQuery(internal.agent.getEvent, args),
  },
  create_event: {
    description: "Create an event, optionally with its first teams.",
    properties: {
      title: text("Short title"),
      brief: text("The challenge, in markdown: the problem, who it is for, the caveats every team must meet, facts and sample data"),
      teams,
    },
    required: ["title", "brief"],
    run: (ctx, args) => ctx.runMutation(internal.agent.createEvent, args),
  },
  add_teams: {
    description: "Add any number of teams to an event. Give each one something different to build.",
    properties: { eventId: id("event"), teams },
    required: ["eventId", "teams"],
    run: (ctx, args) => ctx.runMutation(internal.agent.addTeams, args),
  },
  update_team: {
    description: "Change a team's name or description. Fields you leave out stay as they are.",
    properties: { teamId: id("team"), ...team },
    required: ["teamId"],
    run: (ctx, args) => ctx.runMutation(internal.agent.updateTeam, args),
  },
  remove_team: {
    description: "Permanently delete a team with its film, findings, notes and comments. Only when the user asked for this team to go.",
    properties: { teamId: id("team") },
    required: ["teamId"],
    run: (ctx, args) => ctx.runMutation(internal.agent.removeTeam, args),
  },
  post_progress: {
    description: "Tell the host what your team is doing right now. It shows live on the team's card.",
    properties: {
      teamId: id("team"),
      progress: text("At most 8 words, in the language of the challenge"),
      stopped: { type: "boolean", description: "True when the team gave up, so the host can start it again" },
    },
    required: ["teamId", "progress"],
    run: (ctx, args) => ctx.runMutation(internal.agent.postProgress, args),
  },
  create_upload: {
    description:
      'Get a one-time URL for one file. For the film, run: curl -X POST -H "Content-Type: video/mp4" --data-binary @film.mp4 "<uploadUrl>". The response has the storageId that submit_entry needs. For the film\'s code, see save_source.',
    run: (ctx, { userId }) => ctx.runMutation(internal.agent.createUpload, { userId }),
  },
  save_source: {
    description: "Keep the code of your team's film, so it can be changed later on any machine. Replaces the code saved before. Get an uploadUrl from create_upload, then run: node .claude/skills/hackathon/source.mjs save <your folder> <uploadUrl>. It prints the storageId.",
    properties: { teamId: id("team"), source: text("storageId that source.mjs printed") },
    required: ["teamId", "source"],
    run: (ctx, args) => ctx.runMutation(internal.agent.saveSource, args),
  },
  submit_entry: {
    description: "Submit your team's entry. Submitting again replaces the earlier film and the findings the host hasn't starred.",
    properties: {
      teamId: id("team"),
      name: text("Product name"),
      oneLiner: text("What it does, in one sentence"),
      film: text("storageId of the MP4"),
      findings: {
        type: "array",
        items: { type: "string" },
        description: "6 to 12 things you learned that should shape a proof of concept. One idea each, at most 30 words, understandable without the film, with a link when it rests on an outside fact. In the language of the challenge.",
      },
      buildNotes: text("How each caveat is met, how it would be built for real, what the film makes look easier than it is, the assumption that would sink it and the cheapest way to test it, sources. Not shown to judges; they ask for it."),
    },
    required: ["teamId", "name", "oneLiner", "film", "findings", "buildNotes"],
    run: (ctx, args) => ctx.runMutation(internal.agent.submitEntry, args),
  },
  get_entry: {
    description: "Read one team with its entry, build notes, film URL, the URL of the film's code (null if it was never saved), the findings the host kept (important: true when starred), and every note the judges and scouts left on the film. Older entries may also have a demo.",
    properties: { teamId: id("team") },
    required: ["teamId"],
    run: (ctx, args) => ctx.runQuery(internal.agent.getEntry, args),
  },
  add_notes: {
    description: "Pin scout notes to moments of a film. headsUp: something the judge should watch out for. further: where this idea could go next. Use replyTo to build on a judge's note.",
    properties: {
      teamId: id("team"),
      notes: {
        type: "array",
        items: {
          type: "object",
          properties: {
            kind: { type: "string", enum: ["headsUp", "further"] },
            at: { type: "number", description: "Seconds into the film" },
            text: text("At most 40 words"),
            replyTo: id("note this one answers"),
          },
          required: ["kind", "at", "text"],
        },
      },
    },
    required: ["teamId", "notes"],
    run: (ctx, args) => ctx.runMutation(internal.agent.addNotes, args),
  },
};

type Caller = { userId?: Id<"users"> };

async function callerOf(ctx: ActionCtx, request: Request): Promise<Caller | null> {
  const token = /^Bearer (.+)$/i.exec(request.headers.get("Authorization") ?? "")?.[1];
  if (!token) return null;
  const hash = await hashOf(token);
  if (env.MCP_KEY && hash === (await hashOf(env.MCP_KEY))) return {};
  const access = await ctx.runQuery(internal.oauth.accessOf, { hash });
  return access && access.expiresAt > Date.now() ? { userId: access.userId } : null;
}

function askToSignIn(request: Request) {
  const problem = request.headers.has("Authorization") ? 'error="invalid_token", ' : "";
  const headers = env.PANEL_URL
    ? { "WWW-Authenticate": `Bearer ${problem}resource_metadata="${env.PANEL_URL}/.well-known/oauth-protected-resource/mcp"` }
    : undefined;
  return new Response("Unauthorized", { status: 401, headers });
}

async function callTool(ctx: ActionCtx, name: string, args: Args) {
  try {
    const result = (await TOOLS[name].run(ctx, args)) ?? { ok: true };
    return { content: [{ type: "text", text: JSON.stringify(result, null, 2) }] };
  } catch (error) {
    const message = error instanceof ConvexError ? String(error.data) : error instanceof Error ? error.message : "Failed";
    return { content: [{ type: "text", text: message }], isError: true };
  }
}

const isObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

export const explain = httpAction(async () =>
  new Response(`This is the address of an MCP server: add it to your agent. ${env.PANEL_URL ?? ""}/agent shows how.\n`, { status: 405, headers: { Allow: "POST" } }));

export const handle = httpAction(async (ctx, request) => {
  const caller = await callerOf(ctx, request);
  if (!caller) return askToSignIn(request);

  const message: unknown = await request.json().catch(() => null);
  if (!isObject(message) || typeof message.method !== "string") return new Response("Bad request", { status: 400 });
  if (message.id === undefined) return new Response(null, { status: 202 });

  const reply = (body: object) => Response.json({ jsonrpc: "2.0", id: message.id, ...body });
  const params = isObject(message.params) ? message.params : {};

  switch (message.method) {
    case "initialize":
      return reply({
        result: {
          protocolVersion: PROTOCOL_VERSION,
          capabilities: { tools: {} },
          serverInfo: { name: "hackathons", version: "1.0.0" },
          instructions: env.PANEL_URL ? `${INSTRUCTIONS}\nThe panel is at ${env.PANEL_URL}/<slug>.` : INSTRUCTIONS,
        },
      });
    case "ping":
      return reply({ result: {} });
    case "tools/list":
      return reply({
        result: {
          tools: Object.entries(TOOLS).map(([name, { description, properties = {}, required = [] }]) => ({
            name,
            description,
            inputSchema: { type: "object", properties, required },
          })),
        },
      });
    case "tools/call": {
      const { name, arguments: args = {} } = params;
      if (typeof name !== "string" || !Object.hasOwn(TOOLS, name) || !isObject(args))
        return reply({ error: { code: -32602, message: `Unknown tool or bad arguments: ${String(name)}` } });
      return reply({ result: await callTool(ctx, name, { ...args, userId: caller.userId }) });
    }
    default:
      return reply({ error: { code: -32601, message: `Unknown method: ${message.method}` } });
  }
});
