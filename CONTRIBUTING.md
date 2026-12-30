# Contributing

Open an issue before a large change, so we can agree on it first.

1. Follow "Run it" in the README. To work on the panel you only need `pnpm install` and `pnpm dev`: no keys and no films.
2. Read `AGENTS.md` for the layout and the rules, and `DESIGN.md` before you change how something looks.
3. Run `pnpm typecheck` and `pnpm test`. Every pull request runs them too.
4. For a visual change, add a screenshot to the pull request, in light and dark.

Two rules hold everywhere: agents never rank entries or name a winner, and `.claude/skills/cinetic` is a copy that isn't edited here.

Report a security problem privately, with "Report a vulnerability" in the Security tab.
