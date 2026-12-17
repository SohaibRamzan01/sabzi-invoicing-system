# Design

Approved direction (owner approved the plan on 2026-12-17). Mode: Operate.

- **Look:** flat and clean. One surface level on a warm off-white ground, hairline borders, no gradients, glows, glass or emoji icons. Shadow only on overlays.
- **Colour roles** (tokens in `src/index.css`): forest green `brand` = identity, navigation, selection. Turmeric `accent` = the one main action on a screen. `danger` = money owed late and destructive actions only. `warn` = due soon / stale rate. `success` = paid / synced.
- **Type:** Plus Jakarta Sans for English and every number; Noto Nastaliq Urdu for Urdu text with tall line-height. Totals are the largest thing on a screen. Numbers are tabular. No text below 12 px.
- **Layout:** phone: top bar + bottom navigation (max 5), sticky action bar for totals. Desktop from 1024 px: sidebar. Lists are rows with dividers inside one panel, not stacks of cards.
- **Components:** `src/components/ui`. 44 px controls, 10 px radius, visible focus ring. Sheets slide from the bottom on phones and centre on desktop. Prefer inline editing over sheets.
- **Direction:** logical utilities only (`ps-`, `me-`, `start-`, `text-start`), never left/right.
- **Motion:** 150-220 ms, state changes only, off under reduced motion.
