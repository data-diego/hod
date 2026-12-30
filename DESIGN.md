# Design system

Engraved stone under a clear sky: a Greek theatre that shows films. See every component at `/design` (`src/DesignSystem.tsx`), which works signed out.

It covers the panel and the landing. The films don't follow it: each team picks its own look.

## Tokens (`src/tokens.css`)

- **Roles first**: `--ground`, `--tile`, `--ink`, `--soft`, `--line`, `--accent`, `--heads-up`, `--further`. They change with the theme.
- **Pigments** (`--sky`, `--sky-deep`, `--night`, `--sand`, `--stone`, `--basalt`) are fixed. Use them on artwork, and on flat fields that look the same in both themes.
- **Teams** get their colour from `teamColor(index)`, and keep it on every page. Text on it is `--on-team`.
- Sizes: `--step-1` to `--step-6`. Corners: `--r-control`, `--r-field`, `--r-media`, `--r-card`. Shadows: `--lift` for cards, `--float` for what sits above the page.

## Rules

- Newsreader, light and tight, for titles and names. Geist for text and controls. Sentence case everywhere.
- A page opens with `.masthead.sky`: its title, then its actions. The stage doesn't, because the film is the picture there.
- White text goes on `.sky`, which darkens the top of the image so small text stays readable. Don't put text straight on the clouds.
- Main buttons are ink on sand. On the sky use `.light` for the main one and `.glass` for the rest.
- The landing is light in both themes. The stage is dark in both. The rest follows the viewer.
- Motion only confirms or sets the scene, and stops under `prefers-reduced-motion`. The one exception is the story on the landing (`src/story/`), where it carries the message: the tiles of one brief, a hanging cloth, become ten films, nine fall, and all of them build a temple around the last one. The brief builds itself from its hem to its rod when the page opens. Under `prefers-reduced-motion` it hangs there from the start, and the story jumps from act to act. The loader (`src/Loading.tsx`) tells the same story small, and stands still as a temple.

## Artwork (`src/art/`)

Hand-coloured steel engravings in ochre, cream and azure, lit from the upper right. Say that in the prompt for a new one, and ask for no lettering. Save it as WebP, 2048 px wide at most.

The brief (`brief.webp`) is a blank cloth. `drawBrief` in `src/story/films.ts` writes the text on it, so change the words there, not in the image.
