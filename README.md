# HoD: Hackathon on Demand

Watch ten ideas before you build one. You write the brief, teams of AI agents answer it with short narrated films, and people pick the one worth building.

Code is cheap now, and so is slop: an agent will build the wrong thing just as well as the right one. But agents can also look at what they draw and fix it, which makes film a good first draft. You watch someone use the product, hear why it matters, and change direction before there is any code to defend.

See it at [hod.datadiego.com](https://hod.datadiego.com).

[![A finger drags through the hours of a day on a phone. The smoke in a drawn window clears, the window opens at three in the afternoon, and an older woman opens the real one.](docs/ventana.webp)](https://hod.datadiego.com/ventana.mp4)

**[Watch Ventana with sound](https://hod.datadiego.com/ventana.mp4)** (1:38, in Spanish). Wood smoke covers Coyhaique, a city in southern Chile, every winter. Nelda has to air the room where a baby sleeps, and Ventana shows her the hour to do it. One agent wrote, narrated and animated it, for a challenge about making the coming city visible.

## How it works

![The landing: Greek temples under a blue sky, with the brief on a banner between them](docs/landing.webp)

1. **Teams.** Write the challenge, with the caveats everyone must meet, and add teams. Each has a name and a description of its idea. Your agent can do this for you.
2. **Building.** Press "Start building", pick the narrator and paste the command in a terminal. One agent per team writes the script, records the voice, animates the film and lists what it found. You watch their progress live.
3. **Demo day.** Watch the films on the stage. Scouts, one more agent per film, pin notes to the moments that deserve a second look. Add your own notes and ask them to reply.
4. **Winner.** You pick it: agents never rank entries. Star the findings that matter, and they become the prompt for a first proof of concept.

![A hackathon in the panel, with its winner, its challenge and its teams](docs/panel.webp)

## What you need

- An agent: [Claude Code](https://claude.com/claude-code) or [Codex](https://openai.com/codex), on a generous plan. Each team uses two agents on a top model. Every film so far was made with Claude Code on Opus; Codex has the same instructions, but hasn't made one yet.
- An [ElevenLabs](https://elevenlabs.io) key for the voices, and an [OpenRouter](https://openrouter.ai) key to check their pronunciation.
- Node 24 and `ffmpeg`. Films have only been made on macOS: rendering takes turns with `lockf`, which Linux doesn't have.
- An account on a panel: create one at [hod.datadiego.com](https://hod.datadiego.com), or run your own (see "Run your own").

Every film costs plan usage and ElevenLabs credits, so start with two teams.

## Connect your agent

```sh
claude mcp add -s user -t http hackathons https://hod.datadiego.com/mcp
claude mcp login hackathons
```

In Codex, `codex mcp add hackathons --url https://hod.datadiego.com/mcp` does both. Your browser opens, you sign in to the panel, and the agent can reach the hackathons you can open. See the connected ones, and disconnect them, at `/connect`.

Keep the name `hackathons`: the skill and its agents look for it. This is enough to write a challenge, add teams and ask about their entries.

## Get the film kit

The films are made on your computer, from a clone of this repo:

```sh
git clone https://github.com/data-diego/hod && cd hod
(cd projects && npm ci)   # Remotion and friends, shared by every film
```

Put `ELEVENLABS_API_KEY` and `OPENROUTER_API_KEY` in the shell that runs the teams, open your agent in this folder and say what your hackathon is about:

```
/hackathon ideas to make our clinic's waiting room less stressful
```

In Codex, write `$hackathon` instead.

## Change a film later

Films are code, made with [Remotion](https://remotion.dev). Each team saves its code and its recorded voice next to its film, in your Convex storage and not in this repo. So you can change a film on any machine, and pay only for the lines that change:

```
/hackathon revise <teamId> make the ending shorter and warmer
```

`projects/` holds the working copies. Git ignores it, and `revise` brings back what is missing.

## Who sees what

A hackathon you create in the panel is yours: only you can open it until you press "Share" and add other people by the email of their account. Nobody verifies those emails, so ask the person first. They can do everything you can, except share it or delete it. An agent you connect can open the same hackathons as you, and those it creates are yours. Hackathons created with the server's key are open to every admin until one of them saves its sharing and becomes its host.

Anyone can sign up. An account made that way can host 3 hackathons of up to 10 teams, and upload 40 files a day of up to 100 MB each. Admins, created from the terminal, have none of those limits. Uploads that no team submits are deleted within a few hours.

Anyone can delete their account at the end of `/dashboard`. The hackathons they host go with it. Their comments and notes in other people's stay, signed "Former member".

## Run your own

It needs [pnpm](https://pnpm.io) and [Convex](https://convex.dev), which can run on your machine without an account.

```sh
pnpm install
pnpm dev   # Convex and the panel
pnpm exec convex env set PANEL_URL http://localhost:5173
```

`PANEL_URL` is the address people open. Agents sign in there, so it has to match, without a slash at the end.

Anyone who can open your panel can sign up, with limits (see "Who sees what"). Create your own account from the terminal, which makes you an admin. The password needs 8 characters or more:

```sh
pnpm exec convex run admins:create '{"email":"…","password":"…"}'
```

There is no email provider, so people can't recover a lost password themselves. These also run from the terminal only:

```sh
pnpm exec convex run admins:setEmail '{"current":"…","email":"…"}'   # change what someone signs in with
pnpm exec convex run admins:setPassword '{"email":"…","password":"…"}' # replace a lost password
pnpm exec convex run admins:adopt '{"email":"…"}'                    # make someone the host of every hackathon without one
```

Then connect your agent as above, with your own address before `/mcp`.

An agent that can't open a browser can bring a key instead. It opens every hackathon, lists those of the admins, and setting a new one revokes it:

```sh
KEY=$(openssl rand -hex 24)
pnpm exec convex env set MCP_KEY "$KEY"
claude mcp add -s user -t http hackathons http://localhost:5173/mcp -H "Authorization: Bearer $KEY"
```

## Deployment

The `Dockerfile` serves the panel with nginx, which also passes `/mcp` and the agents' sign-in to Convex. Build it with your Convex address, and with the path of this repo on the machine where you paste commands:

```sh
docker build --build-arg VITE_CONVEX_URL=https://<deployment>.convex.cloud --build-arg REPO_PATH=~/code/hod -t hod .
```

Link previews need full addresses, so the `og:image` and `og:video` tags in `index.html` point to hod.datadiego.com. Change them to yours. The terms and the privacy page (`src/Legal.tsx`) also describe hod.datadiego.com, so rewrite them for your site.

`.github/workflows/ci.yml` checks every pull request. To make it also update Convex on every push to `main`, add the repository variable `CONVEX_DEPLOYMENT` (such as `prod:happy-otter-123`) and the secret `CONVEX_DEPLOY_KEY`, a deploy key of that deployment.

## Contributing

See [CONTRIBUTING.md](CONTRIBUTING.md). `DESIGN.md` covers the look, and `/design` in the panel shows it live.

## Licence

[MIT](LICENSE), except what others made:

- `.claude/skills/cinetic` is [Cinetic](https://github.com/Leonxlnx/cinetic), under its own MIT licence.
- `public/ventana.mp4` has music by Eugenio Mininni ("Daniel & Me") and sound effects from [Mixkit](https://mixkit.co/license/), under Mixkit's licences, and effects by [Kenney](https://kenney.nl) (CC0). Its air measurements come from [SINCA](https://sinca.mma.gob.cl), Chile's air quality network. The forecast is a test and the people are invented.
- `public/og.mp4` has a voice and music generated with [ElevenLabs](https://elevenlabs.io).
- Remotion has [its own licence](https://remotion.dev/license). It is free for individuals and small companies; larger ones need to buy one.
