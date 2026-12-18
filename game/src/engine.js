// Emberfall Duels — pure rules engine + AI. No DOM here: the same module
// drives the browser UI and the headless AI-vs-AI simulation tests.
// Open-table rule: both hands are face-up; the AI plans around yours.
// v2 rules: hero Shield (absorbs damage before life), Resonance (chain
// same-House cards in a turn to refund 1 energy), Pierce (excess attack
// damage through to the hero) and Thorns (attackers take 1 back).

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
  return { name, hp, maxHp: hp, shield: 0, energy: 0, maxEnergy: 0, fatigue: 0,
    deck: shuffle([...deckIds], rng), hand: [], board: [], discard: [],
    powerUsed: false, lastSuit: null };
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
    playerResonances: 0, playerShieldGained: 0, playerPierceDamage: 0,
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

export const SHIELD_CAP = 12;
export function gainShield(st, side, amount) {
  const s = st[side];
  const gained = Math.max(0, Math.min(amount, SHIELD_CAP - s.shield));
  s.shield += gained;
  if (side === 'player') st.playerShieldGained += gained;
  if (gained > 0) log(st, `${s.name} gains ${gained} Shield (now ${s.shield}).`);
  return gained;
}
// Shield absorbs damage before life. Returns the life damage dealt.
export function damageHero(st, side, amount, source) {
  const s = st[side];
  const effectiveBefore = s.hp + s.shield;
  const absorbed = Math.min(s.shield, amount);
  if (absorbed > 0) {
    s.shield -= absorbed;
    log(st, `${s.name}'s Shield absorbs ${absorbed} (Shield ${s.shield} left).`);
  }
  const through = amount - absorbed;
  s.hp -= through;
  if (side === 'player') st.playerLowHp = Math.min(st.playerLowHp, s.hp);
  if (side === 'enemy') st.score += through * 10 + absorbed * 4;
  if (s.hp <= 0 && !st.over) {
    st.over = side === 'enemy' ? 'win' : 'loss';
    if (st.over === 'win') { st.exactLethal = effectiveBefore === amount; st.score += 500; }
    log(st, st.over === 'win' ? 'Victory! The table is yours.' : 'Defeat. Your embers go dark.');
  }
  return through;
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
  s.energy = s.maxEnergy; s.powerUsed = false; s.lastSuit = null;
  for (const m of s.board) { m.justPlayed = false; if (m.frozen) { m.frozen = false; m.ready = false; } else m.ready = true; }
  if (side === 'player') st.turn++;
  drawCard(st, side);
  log(st, `— ${s.name}'s turn ${side === 'player' ? st.turn : ''} · energy ${s.energy} —`);
}

// Which targets does a hand card need? null = no target, else a filter name.
// Effect codes carry their number: dmgN (any), dmgNm (minion only), aoeN,
// burnN, drawN, healN, shieldN, buffNN.
export function targetKind(cardId) {
  const fx = CARDS[cardId].fx;
  if (/^dmg\d+$/.test(fx)) return 'any';
  if (/^dmg\d+m$/.test(fx) || fx === 'freeze') return 'enemyMinion';
  if (fx === 'buff22' || fx === 'buff33') return 'ownMinion';
  return null;
}
const fxNum = (fx, prefix) => Number(fx.slice(prefix.length)) || 0;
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
  // Resonance: chaining a card of the same House as the previous card you
  // played this turn refunds 1 energy (and scores for the player).
  if (s.lastSuit === c.suit) {
    s.energy += 1;
    if (side === 'player') { st.score += 25; st.playerResonances++; }
    log(st, `Resonance! ${c.name} echoes the last ${c.suit} card — 1 energy refunded.`);
    events.push({ type: 'resonance', side, cardId: id });
  }
  s.lastSuit = c.suit;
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
  const foeSide = other(side), fx = c.fx;
  if (fx.startsWith('burn')) {
    const n = fxNum(fx, 'burn');
    damageHero(st, foeSide, n); events.push({ type: 'heroHit', side: foeSide, amount: n });
  } else if (fx.startsWith('draw')) {
    for (let i = 0; i < fxNum(fx, 'draw'); i++) drawCard(st, side);
  } else if (fx.startsWith('heal')) {
    healHero(st, side, fxNum(fx, 'heal'));
  } else if (fx.startsWith('shield')) {
    if (gainShield(st, side, fxNum(fx, 'shield'))) events.push({ type: 'shield', side });
  } else if (fx === 'summon' || fx === 'summon2') {
    const n = fx === 'summon2' ? 2 : 1;
    for (let i = 0; i < n && st[side].board.length < 5; i++) {
      const m = newMinion('sprout'); st[side].board.push(m);
      events.push({ type: 'summon', side, uid: m.uid });
    }
  } else if (fx === 'rally') {
    for (const m of st[side].board) { m.atk++; m.hp++; m.maxHp++; }
    log(st, `${c.name} rallies the board: all friendly minions +1/+1.`);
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
  const fx = c.fx;
  if (/^dmg\d+m?$/.test(fx)) hitTarget(parseInt(fx.slice(3), 10));
  else if (fx.startsWith('aoe')) {
    const n = fxNum(fx, 'aoe');
    for (const m of [...foe.board]) damageMinion(st, foeSide, m, n);
    events.push({ type: 'aoe', side: foeSide, amount: n });
  } else if (fx === 'freeze') {
    const m = foe.board.find((x) => target && x.uid === target.uid);
    if (m) { m.frozen = true; m.ready = false; log(st, `${m.name} is frozen solid.`); }
  } else if (fx === 'freezeall') {
    for (const m of foe.board) { m.frozen = true; m.ready = false; }
    log(st, `Deep Freeze locks the whole enemy board.`);
    events.push({ type: 'aoe', side: foeSide, amount: 0 });
  } else if (fx.startsWith('draw')) { // drawNs spell form
    for (let i = 0; i < parseInt(fx.slice(4), 10); i++) drawCard(st, side);
  } else if (fx === 'buff22' || fx === 'buff33') {
    const n = fx === 'buff33' ? 3 : 2;
    const m = st[side].board.find((x) => target && x.uid === target.uid);
    if (m) { m.atk += n; m.hp += n; m.maxHp += n; log(st, `${m.name} grows to ${m.atk}/${m.hp}.`); }
  } else if (fx === 'buffall') {
    for (const m of st[side].board) { m.atk++; m.hp++; m.maxHp++; }
  } else if (fx.startsWith('heal')) {
    healHero(st, side, fxNum(fx, 'heal'));
  } else if (fx.startsWith('shield')) {
    if (gainShield(st, side, fxNum(fx, 'shield'))) events.push({ type: 'shield', side });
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
    const defHpBefore = def.hp, defWard = def.ward;
    const dealt = damageMinion(st, foeSide, def, atk.atk);
    if (atk.kw.includes('drain') && dealt) healHero(st, side, dealt);
    events.push({ type: 'minionHit', side: foeSide, uid: def.uid, amount: atk.atk });
    // Pierce: excess damage past a destroyed defender hits the enemy hero
    // (a Ward that absorbed the whole blow leaves no excess).
    if (atk.kw.includes('pierce') && !defWard && atk.atk > defHpBefore) {
      const excess = atk.atk - defHpBefore;
      log(st, `Pierce! ${excess} excess damage crashes through to ${foe.name}.`);
      damageHero(st, foeSide, excess);
      if (side === 'player') st.playerPierceDamage += excess;
      events.push({ type: 'pierce', side: foeSide, amount: excess });
      events.push({ type: 'heroHit', side: foeSide, amount: excess });
    }
    if (def.atk > 0 && !st.over) damageMinion(st, side, atk, def.atk);
    // Thorns: the defender's spikes bite the attacker for 1, dead or alive.
    if (def.kw.includes('thorns') && s.board.includes(atk) && !st.over) {
      log(st, `${def.name}'s Thorns prick ${atk.name} for 1.`);
      damageMinion(st, side, atk, 1);
      events.push({ type: 'thorns', side, uid: atk.uid, amount: 1 });
    }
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
  } else switch (st.opp.powerId) {
    case 'pilfer':
      log(st, 'Pippa Pilfers: 1 damage to you.'); damageHero(st, 'player', 1);
      events.push({ type: 'heroHit', side: 'player', amount: 1 }); break;
    case 'broadside': {
      const board = st.player.board;
      if (board.length) { const m = board[Math.floor(st.rng() * board.length)];
        log(st, `Vex fires a Broadside at ${m.name}.`); damageMinion(st, 'player', m, 2);
        events.push({ type: 'minionHit', side: 'player', uid: m.uid, amount: 2 }); }
      else { log(st, 'Vex fires a Broadside at you.'); damageHero(st, 'player', 2);
        events.push({ type: 'heroHit', side: 'player', amount: 2 }); }
      break; }
    case 'mend':
      if (s.hp < s.maxHp) { log(st, 'Mother Bramble Mends: restore 2 health.'); healHero(st, side, 2); }
      else { log(st, 'Mother Bramble Mends into bark: gain 2 Shield.'); gainShield(st, side, 2);
        events.push({ type: 'shield', side }); }
      break;
    case 'aegis':
      log(st, 'Auditor Aurelia raises her Aegis: gain 2 Shield.');
      gainShield(st, side, 2); events.push({ type: 'shield', side }); break;
    case 'storm':
      if (st.player.board.length) {
        log(st, 'Seraphine calls the Storm: 1 damage to all your minions and you.');
        for (const m of [...st.player.board]) damageMinion(st, 'player', m, 1);
        damageHero(st, 'player', 1);
        events.push({ type: 'aoe', side: 'player', amount: 1 });
      } else { log(st, 'Seraphine calls the Storm down on you: 2 damage.');
        damageHero(st, 'player', 2); events.push({ type: 'heroHit', side: 'player', amount: 2 }); }
      break;
    default: // cinderfall
      log(st, 'Cinderfall: 2 damage to you.'); damageHero(st, 'player', 2);
      events.push({ type: 'heroHit', side: 'player', amount: 2 });
  }
  checkEnd(st);
  return { ok: true, events };
}

function checkEnd(st) {
  if (!st.over && st.enemy.hp <= 0) st.over = 'win';
  if (!st.over && st.player.hp <= 0) st.over = 'loss';
}

// ---------- AI ----------
const boardValue = (s) => s.board.reduce((v, m) => v + m.atk * 1.4 + m.hp, 0);
const KW_VALUE = { rush: 1.4, guard: 1.2, ward: 1.6, drain: 1.2, pierce: 1.5, thorns: 1.1 };
function fxValue(fx) {
  if (!fx) return 0;
  if (fx.startsWith('draw')) return parseInt(fx.slice(4), 10) * 2;
  if (fx.startsWith('burn')) return fxNum(fx, 'burn') * 1.25;
  if (fx.startsWith('shield')) return fxNum(fx, 'shield') * 0.8;
  if (fx.startsWith('heal')) return fxNum(fx, 'heal') * 0.5;
  if (fx.startsWith('aoe')) return 2.5 + fxNum(fx, 'aoe') * 1.6;
  if (/^dmg\d+m?$/.test(fx)) return 1.5 + parseInt(fx.slice(3), 10) * 0.95;
  return { summon: 2, summon2: 4, rally: 3.5, buff22: 4, buff33: 6, buffall: 4,
    freeze: 2.5, freezeall: 5 }[fx] || 2;
}
function cardValue(c, st, side) {
  let v = c.type === 'minion'
    ? c.atk * 1.4 + c.hp + c.kw.reduce((s, k) => s + (KW_VALUE[k] || 1), 0) + fxValue(c.fx)
    : fxValue(c.fx);
  // Resonance: a same-House chain refunds energy, so it plays above rate.
  if (st && side && st[side].lastSuit === c.suit) v += 2.2;
  // Shield is worth less when already near the cap; healing less at full.
  if (st && side && c.fx.startsWith('shield') && st[side].shield >= 8) v -= 2;
  if (st && side && c.fx.startsWith('heal') && st[side].hp >= st[side].maxHp - 2) v -= 2;
  return v;
}

function aiPickTarget(st, side, cardId) {
  const foe = st[other(side)], me = st[side], fx = CARDS[cardId].fx;
  const biggest = [...foe.board].sort((a, b) => (b.atk + b.hp) - (a.atk + a.hp))[0];
  if (/^dmg\d+$/.test(fx)) { // any target: lethal (through Shield) > kill > face
    const dmg = parseInt(fx.slice(3), 10);
    if (foe.hp + foe.shield <= dmg) return { kind: 'hero', side: other(side) };
    const killable = foe.board.filter((m) => !m.ward && m.hp <= dmg)
      .sort((a, b) => b.atk - a.atk)[0];
    if (killable && killable.atk >= 3) return { kind: 'minion', side: other(side), uid: killable.uid };
    if (biggest && biggest.atk >= 5 && dmg >= 4) return { kind: 'minion', side: other(side), uid: biggest.uid };
    return { kind: 'hero', side: other(side) };
  }
  if (/^dmg\d+m$/.test(fx)) {
    const dmg = parseInt(fx.slice(3), 10);
    const k = foe.board.filter((m) => !m.ward && m.hp <= dmg).sort((a, b) => b.atk - a.atk)[0] || biggest;
    return k ? { kind: 'minion', side: other(side), uid: k.uid } : null;
  }
  if (fx === 'freeze') return biggest ? { kind: 'minion', side: other(side), uid: biggest.uid } : null;
  if (fx === 'buff22' || fx === 'buff33') {
    // Buff a Pierce/Thorns/Drain body first — the keywords multiply value.
    const m = [...me.board].sort((a, b) =>
      (b.hp + (b.kw.length * 2)) - (a.hp + (a.kw.length * 2)))[0];
    return m ? { kind: 'minion', side, uid: m.uid } : null;
  }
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
    options.sort((a, b) => cardValue(b.c, st, side) / (b.c.cost + 0.5) -
      cardValue(a.c, st, side) / (a.c.cost + 0.5));
    let pick = options[0];
    if (st.rng() > skill && options.length > 1) pick = options[Math.floor(st.rng() * options.length)];
    // Hold removal if nothing worth hitting (skilled play only).
    if (skill > 0.7 && pick.c.fx.startsWith('aoe') && foe.board.length < 2) break;
    if (skill > 0.7 && pick.c.fx === 'freezeall' && foe.board.length < 2) break;
    // Don't waste Shield at the cap or big heals at full health.
    if (skill > 0.7 && pick.c.fx.startsWith('shield') && me.shield >= SHIELD_CAP - 1) break;
    if (skill > 0.7 && pick.c.fx.startsWith('heal') && me.hp >= me.maxHp) break;
    const target = targetKind(pick.id) ? aiPickTarget(st, side, pick.id) : null;
    if (targetKind(pick.id) && !target) break;
    const idx = me.hand.indexOf(pick.id);
    const r = playCard(st, side, idx, target);
    if (!r.ok) break;
    yield { kind: 'play', cardId: pick.id, events: r.events };
  }
  // Hero power (skip a capped Aegis / pointless Mend).
  const powerWorth = !(side === 'enemy' && st.opp.powerId === 'aegis' && me.shield >= SHIELD_CAP - 1);
  if (!st.over && powerWorth && me.energy >= 2 && !me.powerUsed && st.rng() < skill + 0.3) {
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
    let attacker = ready.sort((a, b) => b.atk - a.atk)[0];
    let target;
    // Lethal counts Shield; Pierce attackers happily crash through small
    // Guards and still reach the hero.
    if (!guards.length && totalAtk >= foe.hp + foe.shield) target = { kind: 'hero', side: other(side) };
    else if (guards.length) {
      const piercer = ready.find((m) => m.kw.includes('pierce'));
      if (piercer) attacker = piercer;
      const smallGuard = guards.filter((m) => !m.ward).sort((a, b) => a.hp - b.hp)[0];
      target = { kind: 'minion', side: other(side),
        uid: (piercer && smallGuard ? smallGuard : guards.sort((a, b) => a.hp - b.hp)[0]).uid };
    } else {
      const trade = foe.board.filter((m) => !m.ward && m.hp <= attacker.atk && m.atk >= 3 &&
        attacker.hp > m.atk + (m.kw.includes('thorns') ? 1 : 0))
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

// Staged mid-game state for the battle screenshot (deterministic): shows
// Shield on both heroes, Pierce/Thorns bodies, new cards in both hands.
export function stagedBattle() {
  const st = newGame({ seed: 7, chapter: 2 }); // Mother Bramble
  st.turn = 6;
  st.player.hp = 22; st.player.shield = 4;
  st.enemy.hp = 19; st.enemy.shield = 3;
  st.player.maxEnergy = 6; st.player.energy = 4;
  st.enemy.maxEnergy = 6; st.enemy.energy = 6;
  st.player.lastSuit = 'ember';
  st.playerResonances = 2; st.playerShieldGained = 6;
  st.player.hand = ['ember-lancer', 'aegis-of-dawn', 'riptide-lancer', 'thorn-volley', 'cinder-imp'];
  st.enemy.hand = ['briar-lancer', 'ancient-bloom', 'seedmother', 'wild-growth'];
  st.player.board = ['ember-lancer', 'brambleback', 'gilded-duelist'].map((id) => {
    const m = newMinion(id); m.justPlayed = false; m.ready = true; return m; });
  st.enemy.board = ['brambleback', 'briar-wolf', 'grove-mender'].map((id) => {
    const m = newMinion(id); m.justPlayed = false; m.ready = false; return m; });
  st.enemy.board[0].hp = 3;
  st.score = 465;
  st.log = ['— Your turn 6 · energy 6 —',
    'You play Flame Juggler (2).',
    'Resonance! Cinder Imp echoes the last ember card — 1 energy refunded.',
    'Mother Bramble gains 3 Shield (now 3).',
    'Your move: chain another ♥ Ember card for Resonance.'];
  st.active = 'player';
  return st;
}
