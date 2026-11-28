# UI 4K: before / after

| screen | size | layout before = after | DOM-layer px differing | full-shot mean diff |
|---|---|---|---|---|
| title | 1366x768 | identical (29 boxes) | 231830 | 0.23 |
| title | 1920x1080 | identical (29 boxes) | 429971 | 0.23 |
| title | 2560x1440 | CHANGED (--s 22.094 -> 22.656) | 1020462 | 3.54 |
| title | 3840x2160 | CHANGED (--s 22.094 -> 33.984) | 2290893 | 4.99 |
| title | 932x430 | identical (25 boxes) | 75165 | 0.33 |
| map | 1366x768 | identical (211 boxes) | 0 | 1.38 |
| map | 1920x1080 | identical (211 boxes) | 5777 | 0.31 |
| map | 2560x1440 | CHANGED (--s 22.094 -> 22.656) | 1242816 | 18.03 |
| map | 3840x2160 | CHANGED (--s 22.094 -> 33.984) | 2531760 | 19.04 |
| map | 932x430 | identical (211 boxes) | 0 | 0.21 |
| brief | 1366x768 | identical (299 boxes) | 3829 | 0.11 |
| brief | 1920x1080 | identical (299 boxes) | 3528 | 0.27 |
| brief | 2560x1440 | CHANGED (--s 22.094 -> 22.656) | 1728586 | 12.86 |
| brief | 3840x2160 | CHANGED (--s 22.094 -> 33.984) | 4317719 | 33.66 |
| brief | 932x430 | identical (298 boxes) | 277 | 0.04 |
| battle | 1366x768 | identical (84 boxes) | 0 | 0.19 |
| battle | 1920x1080 | identical (84 boxes) | 0 | 0.11 |
| battle | 2560x1440 | CHANGED (--s 22.094 -> 22.656) | 217479 | 2.65 |
| battle | 3840x2160 | CHANGED (--s 22.094 -> 33.984) | 628678 | 28.45 |
| battle | 932x430 | identical (76 boxes) | 0 | 0.04 |
| pause | 1366x768 | identical (102 boxes) | 0 | 0.10 |
| pause | 1920x1080 | identical (102 boxes) | 0 | 0.91 |
| pause | 2560x1440 | CHANGED (--s 22.094 -> 22.656) | 269751 | 3.35 |
| pause | 3840x2160 | CHANGED (--s 22.094 -> 33.984) | 783990 | 23.53 |
| pause | 932x430 | identical (90 boxes) | 0 | 0.06 |
| settings | 1366x768 | identical (264 boxes) | 0 | 0.07 |
| settings | 1920x1080 | identical (264 boxes) | 2766 | 0.23 |
| settings | 2560x1440 | CHANGED (--s 22.094 -> 22.656) | 2105675 | 16.24 |
| settings | 3840x2160 | CHANGED (--s 22.094 -> 33.984) | 6184646 | 53.96 |
| settings | 932x430 | identical (269 boxes) | 0 | 0.03 |
| end | 1366x768 | identical (1 boxes) | 0 | 0.00 |
| end | 1920x1080 | identical (1 boxes) | 0 | 0.00 |
| end | 2560x1440 | CHANGED (--s 22.094 -> 22.656) | 0 | 4.05 |
| end | 3840x2160 | CHANGED (--s 22.094 -> 33.984) | 0 | 8.10 |
| end | 932x430 | identical (1 boxes) | 0 | 0.00 |

## Proportionality (after)

| screen | 2560x1440 vs 1080p x 4/3 | 3840x2160 vs 1080p x 2 |
|---|---|---|
| title | --s 22.66 = 1.333x; 29 boxes matched (0 skipped), 0 off | --s 33.98 = 1.999x; 29 boxes matched (0 skipped), 1 off: div.pu-title-tagline.pu-letter.h 188 (want 196) |
| map | --s 22.66 = 1.333x; 211 boxes matched (0 skipped), 0 off | --s 33.98 = 1.999x; 211 boxes matched (0 skipped), 0 off |
| brief | --s 22.66 = 1.333x; 299 boxes matched (0 skipped), 0 off | --s 33.98 = 1.999x; 299 boxes matched (0 skipped), 0 off |
| battle | --s 22.66 = 1.333x; 84 boxes matched (0 skipped), 4 off: div#wave2d-card.pu.pu-wave-card.w 260 (want 385); div.pu-wave-head.pu-ink.w 205 (want 331); div.pu-wave-chips.w 205 (want 331); div.pu-wave-foot.pu-ink-soft.w 205 (want 331) | --s 33.98 = 1.999x; 84 boxes matched (0 skipped), 8 off: div#hud2d-diff.pu.pu-diff-badge.w 171 (want 164); span.w 96 (want 92); div#wave2d-card.pu.pu-wave-card.w 390 (want 577); div.pu-wave-head.pu-ink.w 309 (want 496); div.pu-wave-chips.w 309 (want 496); div.pu-wave-chips.h 72 (want 76) |
| pause | --s 22.66 = 1.333x; 102 boxes matched (0 skipped), 4 off: div#wave2d-card.pu.pu-wave-card.w 260 (want 385); div.pu-wave-head.pu-ink.w 205 (want 331); div.pu-wave-chips.w 205 (want 331); div.pu-wave-foot.pu-ink-soft.w 205 (want 331) | --s 33.98 = 1.999x; 102 boxes matched (0 skipped), 8 off: span.w 96 (want 92); div#hud2d-diff.pu.pu-diff-badge.w 171 (want 164); div#wave2d-card.pu.pu-wave-card.w 390 (want 577); div.pu-wave-head.pu-ink.w 309 (want 496); div.pu-wave-chips.w 309 (want 496); div.pu-wave-chips.h 72 (want 76) |
| settings | --s 22.66 = 1.333x; 264 boxes matched (0 skipped), 0 off | --s 33.98 = 1.999x; 264 boxes matched (0 skipped), 0 off |
| end | --s 22.66 = 1.333x; 1 boxes matched (0 skipped), 0 off | --s 33.98 = 1.999x; 1 boxes matched (0 skipped), 0 off |
