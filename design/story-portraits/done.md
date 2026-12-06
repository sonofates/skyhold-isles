# Skyhold Isles story portraits

All 37 character IDs supplied in the brief are delivered. The heading requests 38, but the table contains 37; no unidentified 38th character was invented. The 38th portrait remains unspecified.

Built-in ImageGen only: one request per character, always attaching pell.png, tobb.png and mira.png. Sovereign also attached ref-sovereign.png. Agna, Gerd, Nessa, Ottilie and Solveig were each regenerated once after detecting residual corner alpha; their replacement files all have alpha=0 at all four corners.

All raw/<id>.png files are 1024 x 1024 RGBA PNGs. Native ImageGen outputs were resized with sips, preserving generated alpha. PNG chunks/CRC, full pixel decoding, dimensions, alpha presence and transparent exterior were checked. All four corners of every final PNG have alpha=0. Antialiased medallion edges preserve the generated alpha.

Visual review: each generated portrait reviewed; final files compared together at 160 px and 64 px. Odo was compared with the three references before continuing; the saved side-by-side is qa/odo-comparison.png. Four-stud frames are centered and visually complete.

## Per-character status

- odo: ok
- fen: ok
- quill: ok
- hale: ok
- tamsin: ok
- rook: ok
- moss: ok
- corwin: ok
- ilse: ok
- orla: ok
- juno: ok
- agna: redone 1 times
- dunn: ok
- ottilie: redone 1 times
- pip: ok
- corra: ok
- hob: ok
- sabine: ok
- ivar: ok
- marit: ok
- greta: ok
- hilde: ok
- solveig: redone 1 times
- tam: ok
- oskar: ok
- gerd: redone 1 times
- arlo: ok
- nessa: redone 1 times
- petra: ok
- ambrose: ok
- hollis: ok
- naya: ok
- zahir: ok
- idris: ok
- samira: ok
- herald: ok
- sovereign: ok

## Shared prompt

Every request used the following exact shared prefix, followed by ` Character: ` and the character-specific description recorded in qa/prompts.json.

```text
Use case: illustration-story. Make ONE 1024x1024 RGBA PNG story dialogue speaker portrait for Skyhold Isles, original hand-painted 2D tower defense. All three attached images pell.png, tobb.png, mira.png are STYLE REFERENCES: match their same warm storybook gouache painting, soft dark ink contours, rich gold/brass rounded medallion rim, four spherical gold studs at exactly top/bottom/left/right, flat deep painted teal interior, friendly expressive face, big clean shapes readable at 64px. Center the perfect circular medallion in the square; frame fills canvas edge to edge and complete round studs just touch the four canvas edges, never cropped. Outside the medallion is genuinely transparent alpha, not black/white/checkerboard. Head-and-shoulders bust in 3/4 view, all clothing/props stay inside the rim. No text, letters, logos or watermark. Original person, no real-person or existing franchise likeness.
```

References: pell.png, tobb.png, mira.png. transparent_background=true. Sovereign adds ref-sovereign.png as the fourth reference.

## QA files

- qa/prompts.json: shared prefix and every character description.
- qa/validation.json: per-file PNG/alpha/dimension results.
- qa/contact-sheet.png: all final portraits at 160 px, alphabetical by ID.
- qa/contact-sheet-64.png: all final portraits at 64 px, alphabetical by ID.
- qa/odo-comparison.png: Pell, Tobb, Mira, Odo from left to right.

## Retry prompt suffix

The five regeneration requests appended this exact suffix after the same shared prefix and character description, with all three style references attached:

```text
Strict transparency correction: every corner and all empty space outside the circular medallion must be alpha=0 exactly, with no stray colored pixels or low-opacity haze. Keep the entire four round studs visible and centered, touching but not cropped by the canvas.
```
