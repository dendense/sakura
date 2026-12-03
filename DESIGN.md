---
name: Sakura ASCII
description: A big-text countdown to Sakura's birthday on 11 November that becomes the birthday card on the day, lettered over an ASCII sakura clip.
colors:
  sky-ground: "#a9cfdd"
  sumi-ink: "#1f2428"
  slate-ink: "#3a4349"
  blossom-light: "#f9d0dc"
  blossom-mid: "#ec96b0"
  blossom-deep: "#c05678"
  night-ground: "#000000"
  frost-ink: "#edf2f4"
  frost-ink-2: "#aab5ba"
typography:
  display:
    fontFamily: "Shippori Mincho B1, Hiragino Mincho ProN, Yu Mincho, serif"
    fontSize: "clamp(112px, 12.6vw, 212px)"
    fontWeight: 800
    lineHeight: 1
    letterSpacing: "-0.03em"
  headline:
    fontFamily: "Shippori Mincho B1, Hiragino Mincho ProN, Yu Mincho, serif"
    fontSize: "clamp(40px, 4.6vw, 78px)"
    fontWeight: 800
    lineHeight: 1.1
    letterSpacing: "-0.02em"
  date:
    fontFamily: "Jost, Zen Kaku Gothic New, sans-serif"
    fontSize: "clamp(84px, 9.4vw, 156px)"
    fontWeight: 800
    lineHeight: 0.78
    letterSpacing: "-0.03em"
    fontFeature: "tnum"
  counter:
    fontFamily: "JetBrains Mono, ui-monospace, SF Mono, Menlo, monospace"
    fontSize: "40px"
    fontWeight: 500
    lineHeight: 1
    letterSpacing: "-0.02em"
    fontFeature: "tnum"
  poem:
    fontFamily: "Shippori Mincho B1, Hiragino Mincho ProN, Yu Mincho, serif"
    fontSize: "clamp(16px, 1.25vw, 20px)"
    fontWeight: 500
    lineHeight: 1.7
    letterSpacing: "0.2em"
  wish:
    fontFamily: "Zen Kaku Gothic New, Hiragino Sans, Yu Gothic, sans-serif"
    fontSize: "15px"
    fontWeight: 700
    lineHeight: 2
    letterSpacing: "0.32em"
  vertical-kana:
    fontFamily: "Zen Kaku Gothic New, Hiragino Sans, Yu Gothic, sans-serif"
    fontSize: "13px"
    fontWeight: 700
    letterSpacing: "0.5em"
  label:
    fontFamily: "Jost, Zen Kaku Gothic New, sans-serif"
    fontSize: "11px"
    fontWeight: 700
    letterSpacing: "0.14em"
  glyph-field:
    fontFamily: "JetBrains Mono, ui-monospace, SF Mono, Menlo, monospace"
    fontSize: "clamp(9px, viewport-width / 140, 13px)"
    fontWeight: 500
    lineHeight: 1.2
rounded:
  none: "0px"
spacing:
  edge: "clamp(16px, 2.2vw, 32px)"
  stack: "14px"
  inline: "12px"
components:
  title-greeting:
    textColor: "{colors.sumi-ink}"
    typography: "{typography.headline}"
  title-name:
    textColor: "{colors.sumi-ink}"
    typography: "{typography.display}"
  vertical-kana:
    textColor: "{colors.sumi-ink}"
    typography: "{typography.vertical-kana}"
  date-outline:
    textColor: "transparent"
    typography: "{typography.date}"
  date-filled:
    textColor: "{colors.sumi-ink}"
    typography: "{typography.date}"
  poem:
    textColor: "{colors.sumi-ink}"
    typography: "{typography.poem}"
  wish:
    textColor: "{colors.sumi-ink}"
    typography: "{typography.wish}"
  counter-value:
    textColor: "{colors.sumi-ink}"
    typography: "{typography.counter}"
  counter-label:
    textColor: "{colors.sumi-ink}"
    typography: "{typography.label}"
---

# Design System: Sakura ASCII

## Overview

**Creative North Star: "The Lettered Garden"**

The landscape is the typography. The page's one clip, Sakura.mp4, is sampled to one pixel per character cell and re-lettered on a full-bleed canvas with a 70-character ramp, sparse to dense: `` .'`^",:;Il!i><~+_-?][}{1)(|\/tfjrxnuvczXYUJCLQ0OZmwqpdbkhao*#MW&8%B@$``. Every glyph keeps its source pixel's colour, so the garden reads sky, sage and blossom, and the clip keeps its own palette. The page is one viewport and never scrolls. Over the field sits a birthday card for Sakura, who is celebrated every 11 November: a heavy mincho greeting "Happy Birthday," over a giant さくら, a vertical kana column beside it, a giant 11.11 in Jost, a tracked one-line wish and a mono day counter. There is no furniture: no buttons, toggles or source picker.

Density is the whole drama. The canopy is a dense, bright mass; sky and lawn stay sparse punctuation; the copy sits in clean pockets the field leaves open for it. The motion grammar is continuous slow wind noise, a re-roll shimmer in dense cells and falling petals. On an ordinary day the garden is in full bloom with a light fall; on 11 November itself the date fills solid, the counter reads Today and petals shower across the whole sky. The cursor is the wind.

The world refuses the standard hero-over-background-video and any neon "matrix" ASCII: no gradients on UI, no glow, no cards, no green-on-black.

**Key Characteristics:**
- Full-bleed ASCII glyph field as the hero; UI floats over it with no containers.
- Per-glyph source colour; pink lives only in blossoms and petals.
- Heavy mincho display, Jost numerals, Japanese gothic for the wish and kana, small bold Latin labels, mono for the counter.
- One page state per day: an ordinary-day count, and the day itself, which fills the date and brings the shower.
- Two grounds: pale sky by default, pure black when a dark video takes over.

## Colors

A pale, cool sky with charcoal ink; the only warmth is the blossom family, and it lives in the field, never in the UI.

### Primary
- **Sky Ground** (sky-ground): The page ground and the canvas background (`PAL.bg`). Every empty cell is this colour. Also the `theme-color` on the sky ground, and the colour of every text shadow.
- **Sumi Ink** (sumi-ink): All copy, the 11.11 fill and its outline stroke, and the darkest end of the glyph tint (`PAL.ink`).

### Secondary
- **Blossom Light** (blossom-light): Lit canopy cells, lifted toward white so the mass separates from the sky (`PAL.pinkLight`).
- **Blossom Mid** (blossom-mid): The canopy body, large ground petals and small falling petals (`PAL.pinkMid`).
- **Blossom Deep** (blossom-deep): Shaded canopy cells and large falling petals (`PAL.pinkDeep`).

### Neutral

### Dark ground (set by `body[data-ground="dark"]`)
- **Night Ground** (night-ground) replaces Sky Ground; **Frost Ink** (frost-ink) replaces Sumi Ink; **Frost Ink 2** (frost-ink-2) replaces Slate Ink. `theme-color` flips to black with it.

### Named Rules
**The Blossom Only Rule.** Pink appears only in blossom cells and petals. No UI element, label, rule or state uses pink, the birthday state included.

**The Source Colour Rule.** A glyph's colour is its source pixel's colour, lifted toward white when brighter than the ground's pivot and pulled toward ink when darker. Never recolour the field to a single UI hue.

**The Dark Ground Rule.** When at least 55% of cells in a video frame have luminance under 0.15, the ground turns black; it turns back only when that share falls under 42%. On the dark ground, cells under 0.15 get no glyph at all: black stays plain black and only the lit subject is lettered. The first reading of a new video snaps with no fade, so a black clip never flashes sky blue; later flips ease over 0.8s.

## Typography

**Display Font:** Shippori Mincho B1 800 (with Hiragino Mincho ProN, Yu Mincho, serif)
**Numeral / Label Font:** Jost 700/800 (with Zen Kaku Gothic New)
**Body Font:** Zen Kaku Gothic New 700 (with Hiragino Sans, Yu Gothic, sans-serif)
**Mono Font:** JetBrains Mono 500 (with ui-monospace, SF Mono, Menlo)

**Character:** A birthday card set like a cinematic handout: one heavy brush-weight mincho name against a giant geometric date, small widely tracked gothic and Latin capitals, and mono kept for the one thing that is counted.

### Hierarchy
- **Display** (800, clamp(112px, 12.6vw, 212px), 1): さくら only, the second line of the h1, pulled in by -0.06em. On phones min(30vw, 17dvh).
- **Headline** (800, clamp(40px, 4.6vw, 78px), 1.1, -0.02em): "Happy Birthday," the first line of the h1, in the same mincho. On phones min(10.4vw, 6dvh).
- **Date** (Jost 800, clamp(84px, 9.4vw, 156px), 0.78, -0.03em, tabular figures): The 11.11 block. On phones min(22vw, 12dvh).
- **Counter** (JetBrains Mono 500, 40px, 1, -0.02em, tabular figures): The day count, or "Today" on the day. 30px on phones.
- **Poem** (Shippori Mincho B1 500, 16–20px, line-height 1.7, 0.2em tracking): the tanka under the date, upper verse on one line, lower verse hung in by 3em. 16px max at 0.12em on phones, hung in by 2em.
- **Wish** (Zen Kaku Gothic New 700, 15px, line-height 2, 0.32em tracking): 生まれてきてくれて、ありがとう。 in two lines. 13px at 0.24em on phones.
- **Vertical Kana** (700, 13px, 0.5em, vertical-rl): おたんじょうび　おめでとう beside the title. 11px at 0.4em on phones.
- **Label** (Jost 700, 11px, 0.14em, uppercase): The counter label.
- **Glyph field** (JetBrains Mono 500): cell size is the viewport width / 140, clamped 9-13px, rows at 1.2x.

### Named Rules
**The Eleven Pixel Floor.** Readable small text is never under 11px: the counter label and the phone kana column sit at 11px or above.

**The Mono Means Measured Rule.** JetBrains Mono sets the counter (the number of days, or the word Today in that same slot), and the glyph field itself; it never sets prose.

## Layout

One fixed viewport (`100dvh`, overflow hidden), no scroll. The canvas is fixed full-bleed; UI is a fixed layer of absolutely placed elements anchored to the Edge inset (clamp(16px, 2.2vw, 32px)).

**Desktop:** No furniture: the top-left stays open. The h1 right of centre at 49% / 27%, its two lines left-aligned; the vertical kana column 46px left of it at 29%. The 11.11 left-centre at 11% / 52%, the tanka on the same left edge 40px below it. The wish right-aligned at 10% from the right, 75% down. The counter right-aligned in the bottom-right corner at the Edge inset, label under the number with a 4px gap.

**Below 760px:** the title moves to the top-left (Edge, Edge + 40px) with the kana column down the right edge beside it; 11.11 sits at the left edge at 51% with the tanka 24px below it; the wish moves to the bottom-left at the Edge inset, left-aligned, and the counter sits right-aligned just above that row (Edge + 68px), since Today and its label run wider than a day count.

### Named Rules
**The Shadow Only Rule.** No copy clears or thins the field behind it: the glyph field runs under every line of text, and each line casts a ground-colour text-shadow instead (eight crisp offsets for the edge plus two soft blurs). The edge is 3px by default, 4px on the poem and the date, 3px on "Happy Birthday," and 5px on さくら. The hollow 11 is filled with the ground and keeps its 2px ink outline. On a dark ground the shadow turns black with the ground. Trade-off: small copy over the densest white blossom frames stays visible but busy.

**The Quiet Mask Rule (retired).** The mask code remains in app.js, but no element carries `data-quiet` any more, so the field is never cut and petals letter anywhere.

## Elevation & Depth

Flat. There are no surfaces, cards or drop shadows; the only shadow is the ground-colour text shadow of the Shadow Only Rule, which reads as the ground pushing the field back from the letters, never as a glow. Depth comes from glyph density (dense, bright canopy in front of sparse sky and lawn) and from the thin-film sheen on lit blossom cells.

### Named Rules
**The Lit Canopy Sheen Rule.** The thin-film sheen (a drifting pink-blue-violet film at 0.38 strength) touches only lit blossom cells. Clouds, sky, lawn and copy never shimmer with it.

## Shapes

Square everywhere: no radius, no pill, no rounded element. The only outline is the 2px ink stroke on the hollow first 11 of the date (1.5px on phones).

## Components

### Two states (`body[data-day]`)
- **count** (every day but 11 November): only the Countdown shows over the field. Title, kana, date, poem, wish and day counter are hidden. No petals fall over the clip.
- **today** (11 November, local time): the Countdown hides and the birthday card shows (everything below), with the petal shower over the clip.

### Countdown
- **Number:** whole days left after today, Jost 800 at min(36vw, 58dvh) (min(50vw, 34dvh) on phones), line-height 0.78, tabular figures, 7px shadow edge. Left 8%, vertically centred.
- **Subline:** "days" (or "day" at 1) in Label type, then the rest of today as hh:mm:ss in JetBrains Mono 500 at clamp(28px, 3vw, 48px), then "until 11.11" in Label type. Wraps on phones.
- **Clock:** ticks every second from the local clock. `?date=YYYY-MM-DD` previews a day at the current time of day.

### Title
One h1 in two lines, left-aligned and set in mincho 800: "Happy Birthday," in Headline over さくら in Display. A vertical kana column (おたんじょうび　おめでとう, Vertical Kana type) stands beside it as a soft quiet element.

### Date
- **Form:** 11.11 in Date type, the dot spaced 0.04em either side.
- **Ordinary day:** the first 11 is hollow (transparent fill, 2px ink stroke; 1.5px on phones), the second is solid ink.
- **The day** (`body[data-day="today"]`): both halves fill solid ink.

### Poem
An original tanka, 霜月に　咲くはずのない　花が咲く／きみが生まれた　ただそれだけで ("In November, a flower that should not bloom is blooming, only because you were born"). It is the page's reason for a garden in full bloom in November. Set in Poem type under the date as two verses, the lower one hung in. No translation on the page.

### Wish
生まれてきてくれて、ありがとう。 set in Wish type as two lines, right-aligned on desktop and left-aligned on phones. No ornament.

### Day counter
- **Value:** Counter type, right-aligned, over a Label caption.
- **Ordinary day:** the number of days until the next 11 November, label "days until 11.11" ("day" at 1).
- **The day:** the value reads Today and the label "11 November · every year".
- **Clock:** the count is computed in local time at boot and re-checked every minute, so the page crosses midnight into and out of the day on its own. `?date=YYYY-MM-DD` previews another day.

### Glyph field (signature)
- **Day states:** an ordinary day runs bloom 1 with a light fall (14); 11 November runs bloom 1 with a heavy fall (96). Bloom and fall ease toward the new state; under reduced motion they jump and the field re-warms.
- **Birthday shower:** once the fall passes 40 (11 November), in the garden and over a video alike, 45% of new petals enter across the whole sky instead of only from the tree crowns.
- **Re-roll shimmer:** dense cells re-roll their glyph within a jitter band that grows with density; flat areas get a fixed per-cell grain so they never band into rows of one glyph.
- **Petals:** all year in the garden; over a video only during the 11 November shower; lettered straight into the grid (`* % & 8` large; apostrophe, backtick, comma and period small).
- **Frame cap:** the loop renders at most ~30 fps and pauses when the tab is hidden.
- **Reduced motion:** with `prefers-reduced-motion`, motion is off (there is no on-page toggle), the field and video hold a still frame, and CSS transitions are dropped.
- **The clip:** `media/sakura.mp4`, the user's Sakura.mp4 (2560×1440, 30 s) re-encoded to 1280×720 H.264 without audio, muted and looping. The procedural garden holds the field until the first frame decodes and stays as the fallback if the clip cannot play. There is no source picker, upload or drop target.

## Do's and Don'ts

### Do:
- **Do** let the field run under all copy and keep it readable with the ground-colour text shadow only.
- **Do** keep the lawn and sky sparse: only cells that differ clearly from the ground pivot get a glyph, so they read as light punctuation.
- **Do** keep every glyph its source colour, and keep blossom the only pink.
- **Do** mark the day through the date and the field: fill both halves of 11.11, read Today, and let the petals shower across the sky.
- **Do** switch to the black ground for mostly dark video (55% on, 42% off) and leave dark cells empty there.
- **Do** keep readable small text at 11px or larger.
- **Do** cap the loop near 30 fps and honour reduced motion.

### Don't:
- **Don't** clear, thin or box the field behind copy.
- **Don't** put the thin-film sheen anywhere but lit canopy cells; never on clouds.
- **Don't** fill the lawn with dense glyphs.
- **Don't** use pink outside blossoms and petals, including on the birthday itself.
- **Don't** add cards, panels, gradients, chromatic glows or drop shadows to the UI layer.
- **Don't** fade the ground on a new video's first reading.
