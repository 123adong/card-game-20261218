// Emberfall Duels — pure rules engine + AI. No DOM here: the same module
// drives the browser UI and the headless AI-vs-AI simulation tests.
// Open-table rule: both hands are face-up; the AI plans around yours.

import { CARDS, OPPONENTS, STARTER_DECK } from './data.js';

export function makeRng(seed) {
  let s = (seed >>> 0) || 1;
  return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
}
const shuffle = (a, rng) => { for (let i = a.length - 1; i > 0; i--) {
  const j = Math.floor(rng() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };

let uid = 1;
export function newMinion(cardId) {
  const c = CARDS[cardId];
  return { uid: uid++, cardId, name: c.name, atk: c.atk, hp: c.hp, maxHp: c.hp,
    suit: c.suit, kw: [...c.kw], icon: c.icon, ready: c.kw.includes('rush'),
    frozen: false, ward: c.kw.includes('ward'), justPlayed: true };
}

function newSide(name, hp, deckIds, rng) {
  return { name, hp, maxHp: hp, energy: 0, maxEnergy: 0, fatigue: 0,
    deck: shuffle([...deckIds], rng), hand: [], board: [], discard: [],
    powerUsed: false };
}

export function newGame(opts = {}) {
  const rng = makeRng(opts.seed ?? Math.floor(Math.random() * 1e9));
  const opp = OPPONENTS[opts.chapter ?? 0];
  const diff = opts.difficulty ?? 1; // 0 gentle, 1 standard, 2 ruthless
  const playerDeck = opts.playerDeck ? [...opts.playerDeck] : [...STARTER_DECK];
  const st = {
    rng, chapter: opts.chapter ?? 0, difficulty: diff, opp,
    turn: 0, active: 'player', over: null, score: 0, killsThisTurn: 0,
    playerLowHp: 99, exactLethal: false, log: [],
    player: newSide('You', 30, playerDeck, rng),
    enemy: newSide(opp.name, opp.hp + (diff === 2 ? 6 : diff === 0 ? -4 : 0), opp.deck, rng),
  };
  for (let i = 0; i < 4; i++) drawCard(st, 'player', true);
  for (let i = 0; i < 4; i++) drawCard(st, 'enemy', true);
  startTurn(st, 'player');
  return st;
}

export const other = (side) => (side === 'player' ? 'enemy' : 'player');
export function log(st, msg) { st.log.push(msg); if (st.log.length > 60) st.log.shift(); }

export function drawCard(st, side, silent) {
  const s = st[side];
  if (s.deck.length === 0) {
    s.fatigue++; damageHero(st, side, s.fatigue, 'fatigue');
    if (!silent) log(st, `${s.name} has no cards left — fatigue ${s.fatigue}!`);
    return null;
  }
  const id = s.deck.pop();
  if (s.hand.length >= 9) { s.discard.push(id); log(st, `${s.name}'s hand is full — ${CARDS[id].name} burns.`); return null; }
  s.hand.push(id);
  return id;
}

export function damageHero(st, side, amount, source) {
  const s = st[side];
  const before = s.hp;
  s.hp -= amount;
  if (side === 'player') st.playerLowHp = Math.min(st.playerLowHp, s.hp);
  if (side === 'enemy') st.score += amount * 10;
  if (s.hp <= 0 && !st.over) {
    st.over = side === 'enemy' ? 'win' : 'loss';
    if (st.over === 'win') { st.exactLethal = before === amount; st.score += 500; }
    log(st, st.over === 'win' ? 'Victory! The table is yours.' : 'Defeat. Your embers go dark.');
  }
  return amount;
}
export function healHero(st, side, amount) {
  const s = st[side];
  const healed = Math.min(amount, s.maxHp - s.hp);
  s.hp += healed; return healed;
}

function damageMinion(st, ownerSide, m, amount) {
  if (amount <= 0) return 0;
  if (m.ward) { m.ward = false; log(st, `${m.name}'s Ward absorbs the blow.`); return 0; }
  m.hp -= amount;
  if (m.hp <= 0) killMinion(st, ownerSide, m);
  return amount;
}
function killMinion(st, ownerSide, m) {
  const s = st[ownerSide];
  s.board = s.board.filter((x) => x !== m);
  s.discard.push(m.cardId);
  log(st, `${m.name} is destroyed.`);
  if (ownerSide === 'enemy' && st.active === 'player') { st.killsThisTurn++; st.score += 40; }
}

export function startTurn(st, side) {
  st.active = side; st.killsThisTurn = 0;
  const s = st[side];
  s.maxEnergy = Math.min(10, s.maxEnergy + 1);
  s.energy = s.maxEnergy; s.powerUsed = false;
  for (const m of s.board) { m.justPlayed = false; if (m.frozen) { m.frozen = false; m.ready = false; } else m.ready = true; }
  if (side === 'player') st.turn++;
  drawCard(st, side);
  log(st, `— ${s.name}'s turn ${side === 'player' ? st.turn : ''} · energy ${s.energy} —`);
}

// Which targets does a hand card need? null = no target, else a filter name.
export function targetKind(cardId) {
  const fx = CARDS[cardId].fx;
  if (fx === 'dmg3' || fx === 'dmg6') return 'any';
  if (fx === 'dmg4' || fx === 'freeze') return 'enemyMinion';
  if (fx === 'buff22') return 'ownMinion';
  return null;
}
export function canPlay(st, side, handIdx) {
  const s = st[side], id = s.hand[handIdx];
  if (!id || st.over) return false;
  const c = CARDS[id];
  if (c.cost > s.energy) return false;
  if (c.type === 'minion' && s.board.length >= 5) return false;
  const tk = targetKind(id);
  if (tk === 'enemyMinion' && st[other(side)].board.length === 0) return false;
  if (tk === 'ownMinion' && s.board.length === 0) return false;
  return true;
}

// target: {kind:'hero',side} | {kind:'minion',side,uid} | null
export function playCard(st, side, handIdx, target) {
  if (!canPlay(st, side, handIdx)) return { ok: false, why: 'cannot play' };
  const s = st[side], foe = st[other(side)];
  const id = s.hand[handIdx], c = CARDS[id];
  s.hand.splice(handIdx, 1); s.energy -= c.cost;
  log(st, `${s.name} plays ${c.name} (${c.cost}).`);
  const events = [{ type: 'play', side, cardId: id }];
  if (c.type === 'minion') {
    const m = newMinion(id); s.board.push(m);
    events.push({ type: 'summon', side, uid: m.uid });
    applyBattlecry(st, side, c, events);
  } else {
    s.discard.push(id);
    applySpell(st, side, c, target, events);
  }
  checkEnd(st);
  return { ok: true, events };
}

function applyBattlecry(st, side, c, events) {
  const foeSide = other(side);
  switch (c.fx) {
    case 'burn1': damageHero(st, foeSide, 1); events.push({ type: 'heroHit', side: foeSide, amount: 1 }); break;
    case 'burn2': damageHero(st, foeSide, 2); events.push({ type: 'heroHit', side: foeSide, amount: 2 }); break;
    case 'draw1': drawCard(st, side); break;
    case 'draw2': drawCard(st, side); drawCard(st, side); break;
    case 'heal4': healHero(st, side, 4); break;
    case 'summon': if (st[side].board.length < 5) st[side].board.push(newMinion('sprout')); break;
  }
}

function applySpell(st, side, c, target, events) {
  const foeSide = other(side), foe = st[foeSide];
  const hitTarget = (amount) => {
    if (!target) return;
    if (target.kind === 'hero') { damageHero(st, target.side, amount); events.push({ type: 'heroHit', side: target.side, amount }); }
    else { const m = st[target.side].board.find((x) => x.uid === target.uid);
      if (m) { damageMinion(st, target.side, m, amount); events.push({ type: 'minionHit', side: target.side, uid: m.uid, amount }); } }
  };
  switch (c.fx) {
    case 'dmg3': hitTarget(3); break;
    case 'dmg6': hitTarget(6); break;
    case 'dmg4': hitTarget(4); break;
    case 'freeze': { const m = foe.board.find((x) => target && x.uid === target.uid);
      if (m) { m.frozen = true; m.ready = false; log(st, `${m.name} is frozen solid.`); } break; }
    case 'aoe2': for (const m of [...foe.board]) damageMinion(st, foeSide, m, 2);
      events.push({ type: 'aoe', side: foeSide, amount: 2 }); break;
    case 'draw2s': drawCard(st, side); drawCard(st, side); break;
    case 'buff22': { const m = st[side].board.find((x) => target && x.uid === target.uid);
      if (m) { m.atk += 2; m.hp += 2; m.maxHp += 2; log(st, `${m.name} grows to ${m.atk}/${m.hp}.`); } break; }
    case 'buffall': for (const m of st[side].board) { m.atk++; m.hp++; m.maxHp++; } break;
    case 'heal6': healHero(st, side, 6); break;
  }
}

export function legalAttackTargets(st, side) {
  const foe = st[other(side)];
  const guards = foe.board.filter((m) => m.kw.includes('guard'));
  if (guards.length) return guards.map((m) => ({ kind: 'minion', side: other(side), uid: m.uid }));
  return [...foe.board.map((m) => ({ kind: 'minion', side: other(side), uid: m.uid })),
    { kind: 'hero', side: other(side) }];
}

export function attack(st, side, attackerUid, target) {
  const s = st[side], foeSide = other(side), foe = st[foeSide];
  const atk = s.board.find((m) => m.uid === attackerUid);
  if (!atk || !atk.ready || atk.atk <= 0 || st.over) return { ok: false };
  const legal = legalAttackTargets(st, side);
  const okTarget = legal.some((t) => t.kind === target.kind &&
    (t.kind === 'hero' || t.uid === target.uid));
  if (!okTarget) return { ok: false, why: 'guard' };
  atk.ready = false;
  const events = [{ type: 'attack', side, uid: atk.uid }];
  if (target.kind === 'hero') {
    damageHero(st, foeSide, atk.atk);
    log(st, `${atk.name} strikes ${foe.name} for ${atk.atk}.`);
    events.push({ type: 'heroHit', side: foeSide, amount: atk.atk });
    if (atk.kw.includes('drain')) healHero(st, side, atk.atk);
  } else {
    const def = foe.board.find((m) => m.uid === target.uid);
    if (!def) return { ok: false };
    log(st, `${atk.name} (${atk.atk}/${atk.hp}) attacks ${def.name} (${def.atk}/${def.hp}).`);
    const dealt = damageMinion(st, foeSide, def, atk.atk);
    if (atk.kw.includes('drain') && dealt) healHero(st, side, dealt);
    if (def.atk > 0) damageMinion(st, side, atk, def.atk);
    events.push({ type: 'minionHit', side: foeSide, uid: def.uid, amount: atk.atk });
  }
  checkEnd(st);
  return { ok: true, events };
}

export function heroPower(st, side, target) {
  const s = st[side];
  if (s.powerUsed || s.energy < 2 || st.over) return { ok: false };
  s.energy -= 2; s.powerUsed = true;
  const foeSide = other(side), events = [{ type: 'power', side }];
  if (side === 'player') { // Kindle: 1 damage anywhere
    log(st, 'You Kindle: 1 damage.');
    if (target && target.kind === 'minion') {
      const m = st[target.side].board.find((x) => x.uid === target.uid);
      if (m) damageMinion(st, target.side, m, 1);
    } else damageHero(st, foeSide, 1);
  } else if (st.chapter === 0) { log(st, 'Pippa Pilfers: 1 damage to you.'); damageHero(st, 'player', 1); }
  else if (st.chapter === 1) {
    const board = st.player.board;
    if (board.length) { const m = board[Math.floor(st.rng() * board.length)];
      log(st, `Vex fires a Broadside at ${m.name}.`); damageMinion(st, 'player', m, 2); }
    else { log(st, 'Vex fires a Broadside at you.'); damageHero(st, 'player', 2); }
  } else { log(st, 'Cinderfall: 2 damage to you.'); damageHero(st, 'player', 2); }
  checkEnd(st);
  return { ok: true, events };
}

function checkEnd(st) {
  if (!st.over && st.enemy.hp <= 0) st.over = 'win';
  if (!st.over && st.player.hp <= 0) st.over = 'loss';
}

// ---------- AI ----------
const boardValue = (s) => s.board.reduce((v, m) => v + m.atk * 1.4 + m.hp, 0);
function cardValue(c) {
  if (c.type === 'minion') return c.atk * 1.4 + c.hp + (c.kw.length * 1.2) +
    ({ draw1: 2, draw2: 4, burn2: 2.5, burn1: 1.2, heal4: 2, summon: 2 }[c.fx] || 0);
  return { dmg3: 4, dmg6: 7, dmg4: 5, aoe2: 5, draw2s: 4, buff22: 4, buffall: 4, heal6: 3, freeze: 2.5 }[c.fx] || 2;
}

function aiPickTarget(st, side, cardId) {
  const foe = st[other(side)], me = st[side], fx = CARDS[cardId].fx;
  const biggest = [...foe.board].sort((a, b) => (b.atk + b.hp) - (a.atk + a.hp))[0];
  if (fx === 'dmg3' || fx === 'dmg6') {
    const dmg = fx === 'dmg3' ? 3 : 6;
    if (foe.hp <= dmg) return { kind: 'hero', side: other(side) };
    const killable = foe.board.filter((m) => !m.ward && m.hp <= dmg)
      .sort((a, b) => b.atk - a.atk)[0];
    if (killable && killable.atk >= 3) return { kind: 'minion', side: other(side), uid: killable.uid };
    if (biggest && biggest.atk >= 5) return { kind: 'minion', side: other(side), uid: biggest.uid };
    return { kind: 'hero', side: other(side) };
  }
  if (fx === 'dmg4') { const k = foe.board.filter((m) => m.hp <= 4).sort((a, b) => b.atk - a.atk)[0] || biggest;
    return k ? { kind: 'minion', side: other(side), uid: k.uid } : null; }
  if (fx === 'freeze') return biggest ? { kind: 'minion', side: other(side), uid: biggest.uid } : null;
  if (fx === 'buff22') { const m = [...me.board].sort((a, b) => b.hp - a.hp)[0];
    return m ? { kind: 'minion', side, uid: m.uid } : null; }
  return null;
}

// Generator: yields after each AI action so the UI can animate step by step.
export function* aiTurn(st, side = 'enemy') {
  const me = st[side], foe = st[other(side)];
  const skill = side === 'enemy'
    ? Math.min(1, st.opp.skill + (st.difficulty - 1) * 0.25) : 0.85;
  // Play cards: best value-per-energy first, sometimes sloppy at low skill.
  let guard = 0;
  while (!st.over && guard++ < 12) {
    const options = me.hand.map((id, i) => ({ id, i, c: CARDS[id] }))
      .filter((o) => canPlay(st, side, o.i));
    if (!options.length) break;
    options.sort((a, b) => cardValue(b.c) / (b.c.cost + 0.5) - cardValue(a.c) / (a.c.cost + 0.5));
    let pick = options[0];
    if (st.rng() > skill && options.length > 1) pick = options[Math.floor(st.rng() * options.length)];
    // Hold removal if nothing worth hitting (skilled play only).
    if (skill > 0.7 && (pick.c.fx === 'aoe2') && foe.board.length < 2) break;
    const target = targetKind(pick.id) ? aiPickTarget(st, side, pick.id) : null;
    if (targetKind(pick.id) && !target) break;
    const idx = me.hand.indexOf(pick.id);
    const r = playCard(st, side, idx, target);
    if (!r.ok) break;
    yield { kind: 'play', cardId: pick.id, events: r.events };
  }
  // Hero power.
  if (!st.over && me.energy >= 2 && !me.powerUsed && st.rng() < skill + 0.3) {
    const r = heroPower(st, side, { kind: 'hero', side: other(side) });
    if (r.ok) yield { kind: 'power', events: r.events };
  }
  // Attacks: lethal > favourable trade > face, respecting Guard.
  guard = 0;
  while (!st.over && guard++ < 10) {
    const ready = me.board.filter((m) => m.ready && m.atk > 0);
    if (!ready.length) break;
    const totalAtk = ready.reduce((v, m) => v + m.atk, 0);
    const guards = foe.board.filter((m) => m.kw.includes('guard'));
    const attacker = ready.sort((a, b) => b.atk - a.atk)[0];
    let target;
    if (!guards.length && totalAtk >= foe.hp) target = { kind: 'hero', side: other(side) };
    else if (guards.length) target = { kind: 'minion', side: other(side), uid: guards.sort((a, b) => a.hp - b.hp)[0].uid };
    else {
      const trade = foe.board.filter((m) => !m.ward && m.hp <= attacker.atk && m.atk >= 3 && attacker.hp > m.atk)
        .sort((a, b) => b.atk - a.atk)[0];
      const mustKill = foe.board.filter((m) => m.atk >= 6).sort((a, b) => b.atk - a.atk)[0];
      if (trade && st.rng() < skill + 0.2) target = { kind: 'minion', side: other(side), uid: trade.uid };
      else if (mustKill && skill > 0.6) target = { kind: 'minion', side: other(side), uid: mustKill.uid };
      else target = { kind: 'hero', side: other(side) };
    }
    const r = attack(st, side, attacker.uid, target);
    if (!r.ok) break;
    yield { kind: 'attack', events: r.events };
  }
}

export function endTurn(st, side) {
  if (st.over) return;
  startTurn(st, other(side));
}

// Staged mid-game state for the battle screenshot (deterministic).
export function stagedBattle() {
  const st = newGame({ seed: 7, chapter: 1 });
  st.turn = 6;
  st.player.hp = 22; st.enemy.hp = 19;
  st.player.maxEnergy = 6; st.player.energy = 4;
  st.enemy.maxEnergy = 6; st.enemy.energy = 6;
  st.player.hand = ['spark-volley', 'sun-paladin', 'wave-rider', 'wild-growth', 'cinder-imp'];
  st.enemy.hand = ['undertow', 'pyre-dancer', 'frost-warden', 'second-tide'];
  st.player.board = ['coal-golem', 'gilded-duelist', 'briar-wolf'].map((id) => {
    const m = newMinion(id); m.justPlayed = false; m.ready = true; return m; });
  st.player.board[2].hp = 1;
  st.enemy.board = ['frost-warden', 'ember-hound', 'tide-lookout'].map((id) => {
    const m = newMinion(id); m.justPlayed = false; m.ready = false; return m; });
  st.enemy.board[0].hp = 4;
  st.score = 340;
  st.log = ['— Your turn 6 · energy 6 —', 'Captain Vex plays Ember Hound (2).',
    'Briar Wolf strikes Captain Vex for 3.', 'Your move: 4 energy left.'];
  st.active = 'player';
  return st;
}
