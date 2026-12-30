# HoD: Hackathon on Demand

The MCP server is still named `hackathons`: the agents and people's MCP settings depend on it.

A panel where people host hackathons. Each agent team turns its description into a narrated film, within the caveats of the challenge, and lists its findings. The film is the entry: teams don't build the product.

- **Ignore `projects/` when you create something.** It holds past teams' work, on this machine only: git ignores it, and `save_source` keeps each film's code with its entry in Convex. Don't read it for ideas, copy from it or match its style, or new entries converge on old ones. Work only in the folder you were given.
- Teams never create repos or run git. A winner gets its own repo after the people decide.
- Agents don't rank entries or name a winner.
- Never run `convex deploy`; only `.github/workflows/ci.yml` does, on a push to `main`.

## Layout

- `convex/`: backend. `model.ts` holds the rules; `events.ts`, `notes.ts`, `comments.ts` and `findings.ts` serve the panel (signed-in people; those who signed up themselves have limits, admins created with `admins:create` don't), `agent.ts` and `mcp.ts` serve agents, which sign in through `oauth.ts` as one person or bring the server's key.
- `nginx.conf`: passes `/mcp`, `/token`, `/register` and the OAuth discovery files to Convex, so agents only know the panel's address. `vite.config.ts` does the same in development. A new path of the site goes in `convex/slug.ts`, so no hackathon takes it.
- `src/`: the landing and the panel, React and plain CSS. Read `DESIGN.md` before you change how they look.
- `og/`: the link preview, which isn't part of the site. `node og/render.mjs <chrome-headless-shell>` plays the landing's story and writes `public/og.jpg` and `public/og.mp4`. Run it again when the headline or the story changes.
- `.claude/skills/hackathon`: how an event runs, `narrate.mjs`, the ElevenLabs voice, `hear.mjs`, which checks its pronunciation, and `source.mjs`, which saves and restores a film's code. `.claude/agents`: the team and scout roles. `.agents/skills` links to the skills for Codex.
- `.claude/skills/cinetic`: vendored from github.com/Leonxlnx/cinetic at 3f7836b (MIT). Don't edit it; replace the folder to update.
- `projects/<eventId>/<teamId>/`: one team's work. `projects/node_modules` is shared by every film.

## Checks

`pnpm typecheck` and `pnpm test`.

<!-- BEGIN:convex-agent-rules -->

## This is NOT the Convex you know

<!-- prettier-ignore -->
This version of Convex may differ from your training data: APIs, conventions and
recommended components may all have changed. Before writing any Convex code,
read `node_modules/convex/docs/what-to-use-when.md` first, then the relevant
guide in `node_modules/convex/docs/`. They match the installed version.

<!-- prettier-ignore -->
If your user has no Convex account, `npx convex dev` runs a backend on this
machine only. To put the app online without an account, follow
`node_modules/convex/docs/auth.md`.

`npx convex dev` adds this block back if it's removed, so commit it with your
work.

<!-- To turn this off, run npx convex ai-files disable. -->
<!-- END:convex-agent-rules -->
