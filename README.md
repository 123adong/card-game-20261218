# Emberfall Duels

[![make.fun](https://make.fun/badge/best-card-game-20261218-0000.svg)](https://make.fun/bounty/best-card-game-20261218-0000)
[![Rank](https://make.fun/badge/best-card-game-20261218-0000/123adong/card-game-20261218/rank.svg)](https://make.fun/bounty/best-card-game-20261218-0000/leaderboard)
[![Reward](https://make.fun/badge/best-card-game-20261218-0000/123adong/card-game-20261218/reward.svg)](https://make.fun/bounty/best-card-game-20261218-0000)

An **open-table card battler**: both hands lie face-up on the felt, so every
duel is a puzzle of perfect information. You can see exactly what Pippa
Candle-Thief, Captain Vex and the Ashen Sovereign are holding — and their AI
plans around your revealed hand right back. Out-plan three rivals, draft a
legend into your deck after each victory, and keep your embers burning.

## Play

Open `game/index.html` in a desktop browser (fully offline, no build step),
or run `node serve.ts` and open the printed address.

- **Mouse:** click a glowing card to play it, click a green-outlined minion
  then a target to attack, click Kindle for your hero power, End Turn when done.
- **Keyboard:** `1`–`9` play a card, `Space`/`Enter` end turn, `H` help,
  `M` mute, `R` restart duel, `Esc` cancel targeting.

## What's inside

- **41 original cards** across four Houses — ♥ Ember (rush and burn),
  ♠ Tide (draw and freeze), ♣ Thorn (growth, healing, drain) and
  ♦ Gilt (ward and heavy finishers) — each with a readable energy cost,
  ⚔ attack / ♥ health, suit, keyword line and rules text on the card face.
- **A complete card-battler ruleset:** 24-card decks, energy that grows
  1→10, draw each turn, 9-card hand limit, 5-minion boards, summoning
  sickness vs **Rush**, **Guard** (taunt), **Ward** (damage shield),
  **Drain** (lifesteal), **Freeze**, battlecries (burn, draw, heal, summon),
  targeted and area spells, buffs, hero powers on both sides, fatigue when
  a deck runs out, score, and a full duel log.
- **3-rival campaign:** Pippa Candle-Thief (♥28, Pilfer), Captain Vex
  (♥30, Broadside) and the Ashen Sovereign (♥36, Cinderfall), each with a
  themed 24-card deck and escalating AI skill. After each win you draft
  **1 of 3** powerful cards (from a 12-card reward pool with 4 legends)
  into your deck for the next chapter. Quick Duel mode and 3 difficulties
  (Gentle / Standard / Ruthless) are on the title screen.
- **AI that reads the open table:** it sequences plays by value, holds area
  removal until your board is wide, saves burn for lethal or big threats,
  takes favourable trades, respects Guard, and goes for exact lethal.
  Animated step by step so you watch its face-up hand shrink.
- **Extras:** title / help / reward-draft / victory / defeat screens,
  damage floaters and turn banners, hover-lift cards, synthesized WebAudio
  sound (mutable), 6 unlockable honours and career wins in localStorage.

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
