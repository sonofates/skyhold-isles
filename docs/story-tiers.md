# Story tiers: full story on Steam, short story on web and mobile

Owner decision 2026-12-06: Steam (desktop) gets the heavy story, mobile a simpler one. One codebase,
and the islands, waves and balance are identical in both. Only the story cards between islands differ.

## How it works

| | Web (`npm run build`) | Mobile (`npm run mobile:sync`, same build) | Desktop / Steam (`npm run build:desktop`) |
|---|---|---|---|
| Story | short | short | full (short where an island has no full entry yet) |
| Full-story code | not in the bundle (dead code) | not in the bundle | lazy chunk `src/story/full/` |
| Full-story art `public/art2d/story-full/` | stripped from `dist` | stripped | shipped |
| Settings → General "Story: Full / Short" | hidden | hidden | shown |

- `src/story/storyTier.ts`: `FULL_STORY_BUILD` comes from the `__STORY_FULL__` define. vite.config.ts
  sets it to true only for `vite build --mode desktop`, and vitest.config.ts sets it to false. The tier
  is `short` without the full build. With it, the tier is the player's pick (own storage key
  `skyhold_isles_story_v1`, `auto` = full) or the QA override `?storytier=short|full`.
- `src/story/full/index.ts`: the full story data. Each beat carries its EN/TR text inline, so the shared
  dictionaries (`en.ts` / `tr.ts`) that ship everywhere never carry it. Speakers are cast ids. A part
  has at most 8 beats (`FULL_MAX_BEATS`).
- `src/story/resolveStory.ts`: `resolveStoryBeats()` returns the full scene when the tier is full and
  the island part has one, otherwise the short `storyBeats()`. Only the storybook card
  (`inGame.ts playStoryOnce`) uses it. Thumbnails and chapter title art stay on the short beats.
- `storyPanels.ts`: a card with more than 3 beats turns one page at a time (`pu-story-paged`). Only the
  current beat shows, laid out like the single-beat book spread, with a "3 / 8" page counter. Short
  cards (1-3 beats) are unchanged.
- The tier is presentation only. It never enters `RunModifiers`, replays, saves or hashes, so the sims,
  determinism and old saves are untouched.

## Writing the full story

The registry started empty; the prologue, chapters 1-6, the interludes and the epilogue are written. The storyline (cast, chapter arcs, tone) is the owner's call. Add islands
to `FULL_STORY.islands` (see the comment in `src/story/full/index.ts`) and cast members to
`FULL_STORY.cast`. Put paintings under `public/art2d/story-full/`. Story-only speakers have round
portraits in `public/art2d/story-full/portraits/<id>.webp` (512 px, Codex ImageGen, 2026-12-07; brief
and prompts in `design/story-portraits/`), so they ship only in the desktop build. `tests/story/storyTiers.test.ts`
checks every entry: campaign island, both languages, known speaker, art path, beat cap.

## Known limits / open

- **Web tier**: short by default (the owner did not choose; the recommendation was to keep the full
  story as a reason to buy on Steam). To give the web build the full story, build it with
  `--mode desktop` or change the define.
- **Already-seen islands**: "seen" is stored per island and part, not per tier. An island seen in
  short does not replay automatically in full after a switch.
- **The ending and chapter interludes** are tiered (2026-12-07). `FULL_STORY.ending` (8 beats) replaces
  the short ending beats in `ending2d.ts` (`resolveEndingBeats`). `FULL_STORY.interludes[chapterId]`
  plays after the chapter title card (`chapterCards.ts playChapterInterlude`), so it inherits the
  title card's seen-once rule; short tier shows no interlude. Beats without art get the chapter's /
  ending's paintings spread across them (`spreadArt`). QA: `?chapter=N&screen=chaptertitle` → click
  `chapter2d-go` (testid `interlude2d`), `?screen=ending` (testid `ending2d`).
- The mobile build is the same `npm run build` as web. If mobile should ever differ from web, give it
  its own mode the same way.
