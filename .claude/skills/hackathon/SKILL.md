---
name: hackathon
argument-hint: "[run <eventId> | scout <teamId> | revise <teamId> <change> | poc <teamId> | <what the hackathon is about>]"
description: >-
  Host a virtual hackathon with the hackathons MCP: write the challenge, sign up
  teams, send in one agent per team to make a narrated film of its idea and list
  its findings, have scouts annotate the films beside the judges, change a film
  that was already submitted, and turn the starred findings into a PoC prompt. Use when the user says "hackathon", "host a
  hackathon", "add teams", "start building", "send in the teams", "run the
  event", "ask the scouts", "change the film", "write the PoC prompt", or asks how an entry would
  really work.
---

# Hackathon

You organise; the user hosts and is the judge. Never rank entries or suggest a winner, and give your view only if they ask after picking.

Request: $ARGUMENTS

## A new hackathon

1. Ask, in one round, only what you can't find: the problem, who has it, the caveats every team must meet, what was already ruled out. For an existing product, put the relevant facts and sample data in the challenge.
2. Write the challenge in markdown, in the language of its users. Give the caveats their own section, worded so anyone can check whether a film meets them.
3. Propose teams, as many as the user wants (four if they don't say). Each has a short memorable name and a description of two or three sentences: what the product is, for whom, and what makes it different. Plan them together, since agents left to think alone return the same idea, and replace near-duplicates.
4. The user keeps, edits or adds teams. Then `create_event` or `add_teams`, and give them the link to the panel: `<panel>/<slug>`, with the `slug` from `create_event` or `get_event`. The MCP's instructions say where the panel is; if they don't, it is the address `pnpm dev` prints. If the `hackathons` tools are missing or ask to sign in, `<panel>/agent` shows how to connect.

Say so instead of hosting when one direction is clearly right, or when the hard part wouldn't show in a film (a migration, load, accuracy): that needs a spike.

## run <eventId>

Read the event with `get_event`. Run the teams that have no entry, or the ones the user named. Say how many agents that is (two per team) before you start.

Check that both keys are there with `[ -n "$ELEVENLABS_API_KEY" ]` and `[ -n "$OPENROUTER_API_KEY" ]`, without printing them. If one is missing, stop and say so: every film is narrated, and its pronunciation is checked.

Call the Workflow tool with `scriptPath` set to the absolute path of `.claude/skills/hackathon/run.workflow.js` and `args`: `{root: <repo root>, eventId, challenge: <the brief>, voice: <voice from get_event>, teams: [{teamId, name, description}]}`. The user asking for the run is the go-ahead.

Without a Workflow tool, as in Codex, do what that file does yourself: for each team, start a subagent, or work through them one at a time. Give it the prompt from `build` in that file, with `.claude/agents/hackathon-team.md` as its instructions, and when it has submitted, one more with `.claude/agents/hackathon-scout.md`. Where they say to load a skill, read `.claude/skills/<name>/SKILL.md`.

When it ends, list which films are ready and which teams failed, with the reason. For each failed team, `post_progress` with a short reason and `stopped: true`, so the host can start it again.

## scout <teamId>

Start one `hackathon-scout` agent with the team's id. It answers the judges' new notes and adds its own.

## revise <teamId> <change>

Change a film that was already submitted. Its code is saved with the entry, so this works on any machine.

1. Read the entry with `get_entry`, and the voice and the challenge with `get_event`. The folder is `projects/<eventId>/<teamId>`.
2. If the folder is missing, bring the code back with `node .claude/skills/hackathon/source.mjs restore <folder> <sourceUrl>`. If it exists, ask which one to use when it might be older than the entry. If there is no `sourceUrl` and no folder, say so: the film can only be made again.
3. If `film/package.json` lists packages that `projects/node_modules` lacks, run `npm install` in the film folder.
4. Start one `hackathon-team` agent. Give it what `run.workflow.js` gives a team (folder, repo root, teamId, language, narration command, description, challenge), the change in the user's words, and the judges' notes that bear on it. Tell it to change only what that needs, narrate again only the lines that change, and submit with the current findings unless the change makes one untrue.
5. Say what changed. The new film replaces the old one, and notes keep their second, so name the ones that no longer match the picture.

## Questions about an entry

Use `get_entry`. `buildNotes` says how each caveat is met, how it would be built for real and what the film makes look easy. If they don't settle it, read that entry's folder in `projects/<eventId>/<teamId>/`, restored from `sourceUrl` as in `revise` if it isn't there.

## poc <teamId>

Turn an entry into a prompt that a coding agent can start a proof of concept from. Read it with `get_entry`, and the challenge and the reason it won, if it did, with `get_event`. The starred findings (`important: true`) decide what goes in, and so do the judges' own notes and the `comments` in `get_event`, on this team or the whole event. The rest is background: don't add from it on your own. If nothing is starred, ask which findings matter.

Work in the chat: no files. Give the whole prompt in one fenced code block, in the language of the challenge, and give it whole again after every change. Then let the user steer. When they cut something, it stays cut.

The prompt is short enough to read in a minute, and starts small so the product can grow:

1. One sentence: build a PoC of what, and what it does.
2. Context: why this is worth having, and who it's for.
3. The flow, as simple as possible: four to six numbered steps, told as what a person does and sees.
4. The one part that carries the product, with the detail it deserves. Where the look or the interaction is still open, ask the agent to search for inspiration and show a grid of working variants with sample data to choose from. Where another product already solved something, name it and ask the agent to look up how it works.
5. Rules: only those a starred finding makes necessary. AI goes through OpenRouter.
6. Later: what it should grow into, not to build yet, but which the design shouldn't prevent.

Leave out what the agent can see for itself (the stack, the repo, its conventions), lists of what is out of scope, research plans and estimates. A step you had to invent goes in the message, not in the prompt, as a question.

## After the winner

Start it in a new repo, or as a ticket in an existing one, with the PoC prompt. The film is a visual reference: don't copy its code.
