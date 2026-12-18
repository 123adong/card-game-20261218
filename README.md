# Emberfall Duels

[![make.fun](https://make.fun/badge/best-card-game-20261218-0000.svg)](https://make.fun/bounty/best-card-game-20261218-0000)
[![Rank](https://make.fun/badge/best-card-game-20261218-0000/123adong/card-game-20261218/rank.svg)](https://make.fun/bounty/best-card-game-20261218-0000/leaderboard)
[![Reward](https://make.fun/badge/best-card-game-20261218-0000/123adong/card-game-20261218/reward.svg)](https://make.fun/bounty/best-card-game-20261218-0000)

An **open-table card battler**: both hands lie face-up on the felt, so every
duel is a puzzle of perfect information. You can see exactly what your rival
is holding — and their AI plans around your revealed hand right back.
Out-plan six rivals, chain Houses for Resonance, raise Shield, draft a
legend into your deck after each victory, and keep your embers burning.

## Play

Open `game/index.html` in a desktop browser (fully offline, no build step),
or run `node serve.ts` and open the printed address.

- **Mouse:** click a glowing card to play it, click a green-outlined minion
  then a target to attack, click Kindle for your hero power, End Turn when done.
- **Keyboard:** `1`–`9` play a card, `Space`/`Enter` end turn, `H` help,
  `M` mute, `R` restart duel, `Esc` cancel targeting.

## What's inside

- **72 original cards** (18 per House) across four Houses — ♥ Ember (rush,
  burn, pierce), ♠ Tide (draw, freeze, shield), ♣ Thorn (growth, healing,
  drain, thorns) and ♦ Gilt (ward, shield, heavy finishers) — each with a
  readable energy cost, ⚔ attack / ♥ health, suit, keyword line, rarity gem
  (common / rare / legend frames) and rules text on the card face.
- **A complete card-battler ruleset:** 24-card decks, energy that grows
  1→10, draw each turn, 9-card hand limit, 5-minion boards, summoning
  sickness vs **Rush**, **Guard** (taunt), **Ward** (damage shield),
  **Drain** (lifesteal), **Pierce** (excess attack damage crashes through
  to the hero), **Thorns** (attackers take 1), **Freeze**, hero **Shield**
  points that absorb damage before life, and **Resonance** — chain a card
  of the same House as your previous play this turn to refund 1 energy.
  Plus battlecries (burn, draw, heal, summon, rally, shield), targeted and
  area spells, buffs, hero powers on both sides, fatigue, score, a lethal
  indicator, first-duel coach hints, and a full duel log.
- **6-rival campaign:** Pippa Candle-Thief (♥28, Pilfer), Captain Vex
  (♥32, Broadside), Mother Bramble (♥30, Mend), Auditor Aurelia (♥30,
  Aegis), Seraphine Stormcaller (♥38, Stormcall) and the Ashen Sovereign
  (♥38, Cinderfall), each with a themed 24-card deck, its own hero power
  and escalating AI skill. After each win you draft **1 of 3** powerful
  cards (from an 18-card reward pool) into your deck for the next chapter.
- **Four modes:** Campaign, **Quick Duel** against any rival, **Draft
  Arena** (12 picks of 1-of-3 build a 24-card deck, then duel a rival) and
  a **Collection** gallery of all 72 cards filterable by House — plus
  3 difficulties (Gentle / Standard / Ruthless) on the title screen.
- **AI that reads the open table:** it sequences plays by value (including
  Resonance chains), holds area removal until your board is wide, saves
  burn for lethal through Shield or big threats, takes favourable trades
  (minding Thorns), sends Pierce through small Guards, respects Guard, and
  goes for exact lethal. Animated step by step so you watch its face-up
  hand shrink.
- **Extras:** title / help / collection / draft / reward / victory / defeat
  screens, damage floaters and turn banners, hover-lift cards, synthesized
  WebAudio sound and an ambient music loop (both mutable), 10 unlockable
  honours and career wins in localStorage.

All art is CSS gradients and Unicode glyphs drawn from code; all sound is
oscillator synthesis. No libraries, no network requests, no external assets.

## Layout

- `game/` — the static game (`index.html` + `src/` ES modules: `data.js`
  card pool/decks/rivals, `engine.js` pure rules + AI, `audio.js` synth,
  `main.js` UI controller).
- `main.ts` — copies `game/` + `screenshots/` to `/output` (or
  `MAKEFUN_OUTPUT_DIR`) and writes `dossier.json` via `vendor/makefun-game.ts`.
- `serve.ts` — tiny local static server for `game/`.
- `screenshots/` — four real renders (`?shot=battle|title|win|loss` staging):
  the mid-duel table with both face-up hands, the title screen, and the
  victory and defeat screens.
