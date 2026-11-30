# UI pass 3 — Hermes-only QA

Run from `skyhold-wt-ui` through `.hrun`; never run these commands locally on the owner's Mac.
Use one invocation at a time. The browser runner opens one Chromium/page on preview port 4481,
checks real WebGL support before starting the game, and writes JPG/JSON evidence into `docs/pass3`.

```sh
./.hrun 'timeout 1500 npm run build'
./.hrun 'timeout 1500 python3 qa/withPreview.py --port=4481 node qa/pass3/ui-browser.mjs --from=0 --to=20'
./.hrun 'timeout 1500 python3 qa/pass3/ui-gates.py'
./.hrun 'timeout 1500 python3 qa/pass3/ui-summary.py'
```

The matrix is 29 states at each of 20 configurations: five viewports × EN/TR × 100/130%.
`--from=N --to=M` resumes with the previous configurations from `ui-matrix.json`; subsequent
configurations are deliberately replaced. For an interrupted matrix, resume at the first incomplete
configuration. `ui-phone-matrix.js` replaces just title/map/hero states in the eight phone configurations.

Focused steps use `--from=0 --to=0 --steps=<comma-separated paths> --report=<name>`.
Reports are saved as `docs/pass3/ui-<name>.json`. Important ordered groups:

- Desktop interactions: `ui-flow-start.js,ui-battle-actions.js,ui-nav-flow.js,ui-next-isle.js`.
- Phone interactions: `ui-phone-start.js,ui-battle-actions.js`.
- Menus and story: `ui-extra-nav.js,ui-title-modes.js,ui-back.js,ui-codex-settings.js`.
- HUD/previous fixes: `ui-levelup.js,ui-top-captions.js,ui-resize.js,ui-prior-fixes.js,ui-scroll-checks.js`.
- Responsive additions: `ui-brief-copy.js,ui-phone-title.js,ui-hero-header.js,ui-map-badges.js`.
- Story/tablet additions: `ui-ending-phone.js,ui-tablet-layout.js`.
- Unavailable graphics and purchases: `ui-no-webgl.js,ui-final-fixes.js`.

Prefix each step with `qa/pass3/`. Each group starts from its own fixture, except battle actions and
navigation which intentionally reuse the immediately preceding battle. Saved progression, gold and
forced endings prepare deterministic UI states; actual player input drives the interactions/assertions.

`--observe=1` on the title/header/map-badge/story/tablet probes records a before build without acceptance assertions.
Do not use it as a passing check. The final report separates browser emulation from physical-device
acceptance. SwiftShader screenshot stalls are retained in the logs and are not hardware FPS evidence.
