# Hamchiz: pixel style guide

One pet, one species: a small round hamster that eats its way out of a block of cheese and grows with total XP.
Ham and cheese is the theme (the name, the crumb on the baby's head, the icon). Sibling of the 치즈냥이 in lang_master:
same canvas, outline and light. The learner likes small, round, cute stages and dislikes grown-up ones, so there is
no adult form, and every stage stays a dumpling with a big head, tiny paws and a tiny tail. Never sick, never sad.

What makes it Hamchiz (drawn anew, never traced):
ochre dumpling body, widest at the cheeks · small round ears on the slopes of the head, pink inside · an olive-brown
patch between the ears · two very big cream cheek puffs · dark bead eyes, low and wide apart · one buck tooth ·
cream belly, pink paws and feet.

| Stage | Name | Height | What shows the growth |
|---|---|---|---|
| 0 | 치즈 속 | 17 | block of cheese; bites 0-3 from the inside: whole, hole, nose, face |
| 1 | 아기 | 18 + cheese | a crumb of its cheese on the head, like an eggshell; eyes 2 × 3 |
| 2 | 어린이 | 22 | crumb gone, fuller cheeks even when empty; eyes 2 × 4 |
| 3 | 청소년 (last) | 25 | blueberry interview tie with cheese-yellow stripes |

## Rules

- Canvas 32 × 32, mirrored around **x = 15** (patch, light, shade, tie stripes and tail are not). Bottom outline on
  **row 30** at every stage, shadow on row 31.
- One closed 1 px outline `K` around the silhouette (tested). No other dark lines except eyes and mouth: paws and cheeks
  are drawn with shade (`q`, `c`), or they read as a second face at 48 px.
- Light from the top left: `o` on the left ear and temple, eye highlight `H` top left in **both** eyes, `S` down the right.
- Cheeks 0-3 are balls with a flat, tall side, a dent above and below. A pointed bulge looks like a flying saucer.
- Nothing pink or red below the mouth: at 48 px it becomes a tongue (a ham-pink neckerchief was tried and dropped).
- Faces only touch eyes and mouth and stay above `breath`. `happy` is `^ ^` and an open mouth with the tooth; `sleepy`
  has curved lids and a dot of a mouth; `oh` is surprise, not sadness; `chew` is for eating.
- `breath`: rows above it dip 1 px. The rows on both sides of it need the same outer edges in all cheek sizes (tested).
- Colours come from `palette` in `sprites.json`, also for snacks and the icon.

## Files

- `sprites.json`: all pixels, one row per line, edited by hand. `sprites.ts`: types, putting the picture together,
  SVG paths, `validateSprites`. `PixelPet.tsx` + `src/styles/pet.css`: component and motion.
- `python3 scripts/render-pet.py out.png [--real | --stage N | --food] [--bg dark]`: look at every change in light and
  dark and at 48 px.
- `node scripts/gen-icons.mjs`: the app icon (its own 24 × 24 drawing inside the script).

## `sprites.json`

```
palette, shadow
cheese: { frames: 4 × 32 rows, shadow }
stages["1"|"2"|"3"]: {
  body: 32 rows                    cheeks 0, normal face
  cheeks: 3 × { y, rows }          rows that replace the body's from y on
  faces: { blink, happy, oh, sleepy, chew: [[x, y, key], …] }
  breath, shadow
  hold: [x, y]                     top left of the snack in the paws
  letGo: [[x, y, key], …]          hides the resting paws meanwhile }
grip: [[x, y, key], …]             paws around the snack, relative to hold
food[id]: { icon: 16 × 16, mini: 9 × 7 }     tray · paws (same pixel size as Hamchiz)
```

A new snack needs an id in `foods.ts` and both pictures here. Bites are cut by code (`bittenMini`).

## Motion

Breathing, blinking and dozing are CSS. Eating, hatching and growing are lists of still pictures (`showOf` in
`PixelPet.tsx`) that change a few times, never per frame. With reduced motion one still picture stays for a moment,
then comes the result: no hop, no flash, no crumbs.
