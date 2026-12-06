# Skyhold Isles: 38 round story portraits (ImageGen only)

You are making speaker portraits for the storybook dialogue of Skyhold Isles, a hand-painted 2D
tower defense (original IP). Work ONLY inside `design/story-portraits/`. Do not touch any other file,
do not run git, npm or builds. Use your built-in ImageGen tool for every image (it is allowed and
local). NO Flow/Veo/Omni or any other paid service.

## Style: match the references exactly
`design/story-portraits/pell.png`, `tobb.png`, `mira.png` are existing portraits. Attach all three as
style references in EVERY ImageGen request. Every new portrait must look like it belongs in the
same set:
- Round brass/gold medallion frame with four round studs (top, bottom, left, right), the frame
  filling the square canvas edge to edge, studs just touching the edges.
- Inside: flat deep teal painted background (like the refs), a head-and-shoulders bust, 3/4 view,
  warm storybook painting, soft ink outline, gouache texture, friendly readable face, big clear
  shapes that still read at 64 px.
- OUTSIDE the frame: fully transparent background (PNG with alpha). No text, no letters, no logos.
- Square 1024×1024 output.
- Cast is diverse in age, skin tone and build, like the refs. Original designs, no likeness of any
  real person or existing game/film character.

## Characters (id → look). File name: `raw/<id>.png`
| id | who | look |
|---|---|---|
| odo | Odo the Miller, frontier mill | portly middle-aged man, flour-dusted apron, flat cap, kind round face, wheat sprig |
| fen | Granny Fen, beekeeper of 60 years | tiny elderly woman, wrinkled smiling face, straw hat with net pushed back, a bee on her shoulder |
| quill | Harbormaster Quill | thin older man, round spectacles, navy coat with brass buttons, quill pen behind ear |
| hale | Captain Hale, besieged highland keep | weary woman in her 40s, fur-lined steel gorget, snow in her dark hair, scar on chin |
| tamsin | Tamsin, harvest farmer | young freckled woman, red headscarf, straw in hair, sunburnt cheeks, determined |
| rook | Keeper Rook, lighthouse keeper | weathered bearded man, oilskin hat and coat, small brass lamp |
| moss | Sergeant Moss, sunken bastion | stocky soldier, dented helmet, green-tinged moss on the pauldron, big moustache |
| corwin | Lord Marshal Corwin, the capital | tall grey-bearded noble, gold-trimmed white and blue uniform, stern but tired |
| ilse | Ilse the Chart-Keeper | sharp-eyed woman in her 50s, half-moon glasses, rolled charts under arm, ink-stained fingers |
| orla | Keeper Orla, the orrery | very old woman, silver hair in a bun, star-patterned shawl, small blue pendulum bob pendant |
| juno | Juno the Lift-Tender | strong young woman, rolled sleeves, leather gloves, goggles on forehead, soot on cheek |
| agna | Sister Agna, bell cloister | middle-aged nun in grey-blue habit, small bronze bell on a cord, calm smile |
| dunn | Ferrymaster Dunn | grizzled old ferryman, red knit cap, white beard, rope coil on shoulder |
| ottilie | Ottilie the Glassblower | woman in her 30s, leather apron, hair tied up, blowpipe, glowing glass reflection on face |
| pip | Pip the Seed-Picker | small child (about 9), messy hair, basket strap, glowing seed in cupped hands |
| corra | Corra the Kitewright | wiry older woman, short grey hair, aviator scarf, arm in a sling, kite string spool |
| hob | Hob the Chandler | jolly bald man, beeswax-stained apron, candle in hand, rosy cheeks |
| sabine | Sabine the Wickweaver | grumpy-looking older woman, braided cord around neck, sharp eyebrows, knitted shawl |
| ivar | Pilot Ivar, frozen ship | lean young man, fur hood, frost on eyebrows, ship lantern |
| marit | Marit the Fisher | sturdy woman, thick mittens, fish-scale knit sweater, wind-red cheeks |
| greta | Greta the Brakewoman | broad-shouldered woman, sled brake lever over shoulder, wool hat, braids |
| hilde | Bridge-Keeper Hilde | tall woman, snow cloak, signal mirror on a strap, serious eyes |
| solveig | Solveig the Lens-Grinder | young woman, magnifying loupe over one eye, pale braid, grinding dust on fingers |
| tam | Tam the Sluice-Tender | teenage boy, oversized waders, wet hair, big wrench |
| oskar | Oskar the Bath-Keeper | round cheerful man, steam around him, towel over shoulder, red cheeks |
| gerd | Gerd the Bell-Founder | elderly woman smith, bronze-burnished leather apron, strong arms, soot, warm proud smile |
| arlo | Arlo the Bridge-Tender | young man, rope harness, wind-swept hair, nervous brave smile, dim twilight light |
| nessa | Nessa the Grove-Keeper | gentle woman, leaf-woven hood, cupping a small ember, face lit warmly |
| petra | Petra the Assayer | precise woman, tinted spectacles, small scale and crystal shard, high collar |
| ambrose | Ambrose the Astronomer | old man, long white beard, star-chart robe, brass telescope |
| hollis | Hollis the Chain-Warden | muscular woman, heavy chain over shoulder, cropped hair, iron bracers |
| naya | Captain Naya, desert caravan | confident woman, patched sand-coloured sail cloth scarf, sun-dark skin, gold earring, desert goggles |
| zahir | Zahir the Lens-Maker | middle-aged man, turban-style wrap, round golden lens held up, trimmed beard |
| idris | Idris the Well-Keeper | old thin man, white desert robe, water skin, deep laugh lines |
| samira | Samira of the Temple | serene young woman, mirrored sun-disc headpiece, white and gold robes |
| herald | The Ashen Herald, the villain | gaunt hooded figure of grey ash, glowing pale eyes, cracked ember-lit skin, faint smirk; frame background stays teal but darker |
| sovereign | The Eclipse Sovereign, final boss | use `ref-sovereign.png` as the design: its face/crown as a bust, black sun disc behind the head with a thin gold rim; menacing but not gory |

## Process
1. Make `raw/odo.png` first, compare it side by side with the refs (frame, studs, teal, outline,
   transparency). Adjust the prompt until it matches, then do the rest one by one.
2. If a result has no transparency or the frame is cut off / not centred, redo it.
3. Check every file opens and is 1024×1024 with alpha (python3 is available; PIL is NOT installed,
   use `sips -g hasAlpha -g pixelWidth <file>`).
4. When all 38 exist, write `design/story-portraits/done.md`: one line per id (ok / redone N times)
   and the shared prompt you used.
