// Emberfall Duels — UI controller: renders the open table, handles mouse and
// keyboard, animates the AI turn step by step, campaign + reward draft,
// achievements in localStorage, and ?shot= staging for screenshots.

import { CARDS, SUITS, OPPONENTS, STARTER_DECK, REWARD_POOL, ACHIEVEMENTS, CARD_COUNT } from './data.js';
import { newGame, stagedBattle, canPlay, playCard, attack, heroPower, endTurn,
  aiTurn, targetKind, legalAttackTargets, makeRng } from './engine.js';
import { sfx, toggleMute, isMuted, toggleMusic, isMusicOn } from './audio.js';

const $ = (sel) => document.querySelector(sel);
const params = new URLSearchParams(location.search);
const shot = params.get('shot');
const seedParam = Number(params.get('seed') || 0);

const save = loadSave();
function loadSave() {
  try { return JSON.parse(localStorage.getItem('emberfall-duels') || '{}'); }
  catch { return {}; }
}
function persist() {
  try { localStorage.setItem('emberfall-duels', JSON.stringify(save)); } catch { /* offline file */ }
}
save.achievements = save.achievements || {};
save.wins = save.wins || 0;

let st = null;             // engine state
let mode = 'title';        // title | battle | reward | win | loss | help
let difficulty = 1;
let campaignDeck = null;   // grows with reward picks
let selectedHand = -1;     // hand index awaiting a target
let selectedAttacker = null;
let powerArmed = false;
let busy = false;          // AI turn animating
let lastPopUid = null;
let campaignClear = false;
let draft = null;          // Draft Arena state {picks, options}
let collectionFilter = 'all';

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

function cardHTML(cardId, opts = {}) {
  const c = CARDS[cardId], suit = SUITS[c.suit];
  const kw = c.kw.map((k) => k[0].toUpperCase() + k.slice(1)).join(' · ');
  const stats = c.type === 'minion'
    ? `<div class="stats"><span class="atk">⚔ ${opts.atk ?? c.atk}</span><span class="hp${opts.hurt ? ' hurt' : ''}">♥ ${opts.hp ?? c.hp}</span></div>`
    : '<div class="spell-tag">✦ Spell ✦</div>';
  return `<div class="art">${c.icon}</div>
    <div class="rarity-gem ${c.rarity}" title="${c.rarity}"></div>
    <div class="cost"><b>${c.cost}</b></div>
    <div class="cname">${esc(c.name)}</div>
    <div class="suit">${suit.glyph}</div>
    ${kw ? `<div class="kw">${kw}</div>` : ''}
    ${opts.ward ? '<div class="ward-badge" title="Ward">⛨</div>' : ''}
    <div class="ctext">${esc(c.text)}</div>${stats}
    ${opts.keyHint ? `<div class="key-hint">${opts.keyHint}</div>` : ''}`;
}
function cardStyle(cardId) {
  const s = SUITS[CARDS[cardId].suit];
  return `--color:${s.color};--deep:${s.deep};--glow:${s.glow};--edge:${s.color}`;
}
const rarityCls = (cardId) => ' rarity-' + CARDS[cardId].rarity;

function energyHTML(s) {
  let gems = '';
  for (let i = 0; i < s.maxEnergy; i++) gems += `<span class="gem${i < s.energy ? '' : ' spent'}"></span>`;
  return `<span class="energy" title="Energy">${gems} ${s.energy}/${s.maxEnergy}</span>`;
}

function heroRow(side) {
  const s = st[side], isEnemy = side === 'enemy';
  const name = isEnemy ? st.opp.name : 'You — the Ember Duelist';
  const sub = isEnemy ? `${st.opp.title} · power: ${st.opp.power}` : 'Hero power: Kindle (2) — deal 1 damage anywhere';
  const face = isEnemy ? st.opp.portrait : '♟';
  const targetable = isTargetableHero(side) ? ' targetable' : '';
  const powerBtn = !isEnemy
    ? `<button class="power-btn" id="hero-power" ${canUsePower() ? '' : 'disabled'}>✦ Kindle · 2 energy<br><small>deal 1 damage anywhere</small></button>`
    : '';
  return `<div class="hero-row">
    <div class="portrait${targetable}" data-hero="${side}" title="${esc(name)}">${face}</div>
    <div style="min-width:210px"><div class="hero-name">${esc(name)}</div>
      <div class="hero-sub">${esc(sub)}</div></div>
    <div class="life${s.hp <= 8 ? ' low' : ''}" data-life="${side}">♥ ${s.hp} / ${s.maxHp}</div>
    ${s.shield > 0 ? `<div class="shield-pill" data-shield="${side}" title="Shield absorbs damage before life">⛨ Shield ${s.shield}</div>` : ''}
    ${energyHTML(s)}
    <div class="counts">Deck <b>${s.deck.length}</b> · Hand <b>${s.hand.length}</b> · Discard <b>${s.discard.length}</b>${s.fatigue ? ` · Fatigue <b>${s.fatigue}</b>` : ''}</div>
    <div style="flex:1"></div>${powerBtn}
  </div>`;
}

function isTargetableHero(side) {
  if (busy || mode !== 'battle' || st.over) return false;
  if (selectedAttacker !== null) return side === 'enemy' &&
    legalAttackTargets(st, 'player').some((t) => t.kind === 'hero');
  if (powerArmed) return side === 'enemy';
  if (selectedHand >= 0) {
    const tk = targetKind(st.player.hand[selectedHand]);
    return tk === 'any' && side === 'enemy';
  }
  return false;
}
function isTargetableMinion(side, m) {
  if (busy || mode !== 'battle' || st.over) return false;
  if (selectedAttacker !== null) return side === 'enemy' &&
    legalAttackTargets(st, 'player').some((t) => t.kind === 'minion' && t.uid === m.uid);
  if (powerArmed) return true;
  if (selectedHand >= 0) {
    const tk = targetKind(st.player.hand[selectedHand]);
    if (tk === 'any' || tk === 'enemyMinion') return side === 'enemy';
    if (tk === 'ownMinion') return side === 'player';
  }
  return false;
}
const canUsePower = () => mode === 'battle' && !busy && !st.over &&
  st.active === 'player' && !st.player.powerUsed && st.player.energy >= 2;

function minionHTML(side, m) {
  const ready = side === 'player' && m.ready && m.atk > 0 && !busy && st.active === 'player' && !st.over;
  const cls = ['card', 'minion', 'rarity-' + CARDS[m.cardId].rarity,
    ready ? 'ready' : '', selectedAttacker === m.uid ? 'attacker' : '',
    isTargetableMinion(side, m) ? 'targetable' : '',
    m.frozen ? 'frozen' : '', m.justPlayed && !m.kw.includes('rush') ? 'sick' : '',
    m.uid === lastPopUid ? 'pop' : ''].join(' ');
  return `<button class="${cls}" style="${cardStyle(m.cardId)}" data-minion="${side}:${m.uid}"
    title="${esc(m.name)} — ${esc(CARDS[m.cardId].text)}">${cardHTML(m.cardId,
    { atk: m.atk, hp: m.hp, hurt: m.hp < m.maxHp, ward: m.ward })}</button>`;
}

function handHTML(side) {
  const s = st[side];
  if (!s.hand.length) return '<div class="lane-hint">— empty hand —</div>';
  return s.hand.map((id, i) => {
    if (side === 'enemy') {
      return `<div class="card small${rarityCls(id)}" style="${cardStyle(id)}" title="${esc(CARDS[id].name)}">${cardHTML(id)}</div>`;
    }
    const playable = !busy && st.active === 'player' && !st.over && canPlay(st, 'player', i);
    const resonant = st.player.lastSuit === CARDS[id].suit;
    const cls = ['card', 'rarity-' + CARDS[id].rarity, playable ? 'playable' : 'unplayable',
      resonant && playable ? 'resonant' : '',
      selectedHand === i ? 'selected' : ''].join(' ');
    return `<button class="${cls}" style="${cardStyle(id)}" data-hand="${i}"
      title="${esc(CARDS[id].name)} — ${esc(CARDS[id].text)}">${cardHTML(id, { keyHint: i + 1 })}</button>`;
  }).join('');
}

// Lethal on board: ready attack (no Guard in the way) covers life + Shield.
function lethalOnBoard() {
  if (!st || st.over || busy || st.active !== 'player') return 0;
  if (st.enemy.board.some((m) => m.kw.includes('guard'))) return 0;
  const readyAtk = st.player.board.filter((m) => m.ready && m.atk > 0)
    .reduce((v, m) => v + m.atk, 0);
  return readyAtk >= st.enemy.hp + st.enemy.shield ? readyAtk : 0;
}

function render() {
  renderTopbar();
  if (!st) { $('#felt').innerHTML = ''; return; }
  const enemyBoard = st.enemy.board.length
    ? st.enemy.board.map((m) => minionHTML('enemy', m)).join('')
    : '<div class="lane-hint">— no minions on this side of the table —</div>';
  const playerBoard = st.player.board.length
    ? st.player.board.map((m) => minionHTML('player', m)).join('')
    : '<div class="lane-hint">Play a minion from your hand to claim this lane</div>';
  const turnText = st.over ? (st.over === 'win' ? 'Victory' : 'Defeat')
    : busy ? `${st.opp.name} is playing…` : `Your turn ${st.turn} · score ${st.score}`;
  $('#felt').innerHTML = `
    ${heroRow('enemy')}
    <div class="hand-label">Opponent's hand — face-up (open-table rule) · ${st.enemy.hand.length} cards</div>
    <div class="hand enemy">${handHTML('enemy')}</div>
    <div class="board">${enemyBoard}</div>
    <div id="midline"><div class="rule"></div><div id="turn-banner">${turnText}</div>
      ${lethalOnBoard() ? `<div class="lethal-pill">⚔ LETHAL on board (${lethalOnBoard()} ready attack vs ♥${st.enemy.hp}${st.enemy.shield ? ` + ⛨${st.enemy.shield}` : ''})</div>` : ''}
      <button class="gold-btn" id="end-turn" ${busy || st.over || st.active !== 'player' ? 'disabled' : ''}>End Turn ⏎</button>
      <div class="rule"></div></div>
    <div class="board">${playerBoard}</div>
    <div class="hand-label">Your hand · ${st.player.hand.length} cards — click a glowing card, or press 1–9</div>
    <div class="hand">${handHTML('player')}</div>
    ${heroRow('player')}`;
  $('#log').innerHTML = st.log.slice(-28).map((l) =>
    `<div class="${l.startsWith('—') ? 'turn-line' : ''}">${esc(l)}</div>`).join('');
  $('#log').scrollTop = $('#log').scrollHeight;
  $('#hint').textContent = hintText();
  renderAchievements();
  bindTable();
}

function hintText() {
  if (!st || mode !== 'battle') return '';
  if (st.over) return st.over === 'win' ? 'The duel is won.' : 'The duel is lost — R to retry.';
  if (busy) return `${st.opp.name} is taking their turn — watch their hand shrink.`;
  if (selectedAttacker !== null) return 'Choose a target: red-outlined minions, or the enemy portrait. Esc cancels.';
  if (powerArmed) return 'Kindle armed: click any minion or the enemy portrait for 1 damage.';
  if (selectedHand >= 0) return `Choose a target for ${CARDS[st.player.hand[selectedHand]].name}. Esc cancels.`;
  if (lethalOnBoard()) return '⚔ Lethal on board! Send every ready minion at the enemy portrait.';
  const ready = st.player.board.filter((m) => m.ready && m.atk > 0).length;
  const playable = st.player.hand.filter((_, i) => canPlay(st, 'player', i)).length;
  // First-duel coach: one concrete step at a time until the first win.
  if (!save.wins && st.turn <= 2) {
    if (playable) return `Coach: click a glowing card to play it. Chain two cards of the same House in one turn for Resonance (+1 energy back).`;
    if (ready) return 'Coach: click a green-outlined minion, then the enemy portrait to attack.';
    return 'Coach: press Space to end your turn — energy refills and grows each turn.';
  }
  const chain = st.player.lastSuit && st.player.hand.some((id, i) =>
    CARDS[id].suit === st.player.lastSuit && canPlay(st, 'player', i));
  if (chain) return `Resonance ready: play another ${SUITS[st.player.lastSuit].glyph} ${SUITS[st.player.lastSuit].name} card (violet outline) to refund 1 energy.`;
  if (ready) return `${ready} minion${ready > 1 ? 's' : ''} ready to attack (green outline) — click one, then a target. Pierce crashes excess damage through to the hero.`;
  if (playable) return `${playable} card${playable > 1 ? 's' : ''} playable with ${st.player.energy} energy. Guard minions must be attacked first; Thorns bite attackers for 1.`;
  return 'Nothing left to play — End Turn (Space) and let them come.';
}

function renderTopbar() {
  $('#topbar').innerHTML = `
    <div class="logo">EMBER<span>FALL</span> DUELS</div>
    <span class="pill">Chapter <b>${st ? st.chapter + 1 : '–'} / ${OPPONENTS.length}</b></span>
    <span class="pill">Score <b>${st ? st.score : 0}</b></span>
    <span class="pill">Life <b>${st ? st.player.hp : 30}</b>${st && st.player.shield ? ` ⛨${st.player.shield}` : ''} vs <b>${st ? st.enemy.hp : '–'}</b>${st && st.enemy.shield ? ` ⛨${st.enemy.shield}` : ''}</span>
    <span class="pill">Wins <b>${save.wins}</b></span>
    <div class="spacer"></div>
    <button id="btn-help">? Help (H)</button>
    <button id="btn-music">${isMusicOn() ? '🎵 Music on' : '🎵 Music off'}</button>
    <button id="btn-mute">${isMuted() ? '🔇 Sound off (M)' : '🔊 Sound on (M)'}</button>
    <button id="btn-restart">↻ Restart (R)</button>
    <button id="btn-title">Title</button>`;
  $('#btn-help').onclick = () => showHelp();
  $('#btn-music').onclick = () => { toggleMusic(); renderTopbar(); };
  $('#btn-mute').onclick = () => { toggleMute(); renderTopbar(); };
  $('#btn-restart').onclick = () => restartDuel();
  $('#btn-title').onclick = () => showTitle();
}

function renderAchievements() {
  $('#achievements').innerHTML = ACHIEVEMENTS.map(([id, name]) =>
    `<div class="${save.achievements[id] ? 'got' : ''}">${save.achievements[id] ? '★' : '☆'} ${name}</div>`).join('');
}
function unlock(id) {
  if (save.achievements[id]) return;
  save.achievements[id] = true; persist();
  const name = ACHIEVEMENTS.find((a) => a[0] === id)[1];
  const toast = $('#toast');
  toast.textContent = `★ Honour unlocked: ${name}`;
  toast.style.display = 'block';
  setTimeout(() => { toast.style.display = 'none'; }, 3200);
}

function banner(text) {
  const b = $('#banner');
  b.textContent = text; b.style.opacity = '1';
  setTimeout(() => { b.style.opacity = '0'; }, 1100);
}
function floater(anchorSel, text, color) {
  const el = document.querySelector(anchorSel);
  if (!el) return;
  const r = el.getBoundingClientRect(), app = $('#app').getBoundingClientRect();
  const f = document.createElement('div');
  f.className = 'floater'; f.textContent = text; f.style.color = color;
  f.style.left = (r.left - app.left + r.width / 2 - 16) + 'px';
  f.style.top = (r.top - app.top - 6) + 'px';
  $('#app').appendChild(f);
  setTimeout(() => f.remove(), 1050);
  el.classList.add('shake');
  setTimeout(() => el.classList.remove('shake'), 340);
}
function playEvents(events) {
  for (const e of events || []) {
    if (e.type === 'heroHit') { floater(`[data-life="${e.side}"]`, `-${e.amount}`, '#ff7a66'); sfx.heroHit(); }
    if (e.type === 'minionHit') { floater(`[data-minion="${e.side}:${e.uid}"]`, `-${e.amount}`, '#ffb199'); sfx.hit(); }
    if (e.type === 'summon') { lastPopUid = e.uid; sfx.summon(); }
    if (e.type === 'aoe') sfx.hit();
    if (e.type === 'resonance') { floater(`[data-life="${e.side}"]`, 'Resonance +1⚡', '#c9a7ff'); sfx.resonance(); }
    if (e.type === 'shield') { floater(`[data-life="${e.side}"]`, '⛨ Shield', '#a8dcff'); sfx.shield(); }
    if (e.type === 'pierce') { floater(`[data-life="${e.side}"]`, `Pierce -${e.amount}`, '#ffd166'); sfx.pierce(); }
    if (e.type === 'thorns') { floater(`[data-minion="${e.side}:${e.uid}"]`, 'Thorns -1', '#69d98c'); sfx.thorns(); }
  }
}
function checkHonours() {
  if (!st) return;
  if (st.player.board.length >= 5) unlock('big-board');
  if (st.killsThisTurn >= 3) unlock('board-clear');
  if (st.playerResonances >= 3) unlock('resonant');
  if (st.playerShieldGained >= 10) unlock('shieldwall');
  if (st.playerPierceDamage > 0) unlock('piercing');
}

// ---------- player actions ----------
function tryPlayHand(i) {
  if (busy || mode !== 'battle' || st.over || st.active !== 'player') return;
  if (!canPlay(st, 'player', i)) { sfx.error(); return; }
  const tk = targetKind(st.player.hand[i]);
  if (tk) { selectedHand = i; selectedAttacker = null; powerArmed = false; sfx.select(); render(); return; }
  doPlay(i, null);
}
function doPlay(i, target) {
  const r = playCard(st, 'player', i, target);
  selectedHand = -1;
  if (!r.ok) { sfx.error(); render(); return; }
  sfx.play(); playEvents(r.events);
  checkHonours();
  render(); afterAction();
}
function tryAttackTarget(target) {
  const r = attack(st, 'player', selectedAttacker, target);
  selectedAttacker = null;
  if (!r.ok) { sfx.error(); render(); return; }
  playEvents(r.events);
  checkHonours();
  render(); afterAction();
}
function afterAction() {
  if (st.over) setTimeout(() => endDuel(), 900);
}

function bindTable() {
  document.querySelectorAll('[data-hand]').forEach((el) => {
    el.onclick = () => tryPlayHand(Number(el.dataset.hand));
  });
  document.querySelectorAll('[data-minion]').forEach((el) => {
    el.onclick = () => {
      const [side, uidStr] = el.dataset.minion.split(':');
      const uid = Number(uidStr);
      if (busy || st.over) return;
      if (selectedAttacker !== null && side === 'enemy') return tryAttackTarget({ kind: 'minion', side, uid });
      if (powerArmed) {
        powerArmed = false;
        const r = heroPower(st, 'player', { kind: 'minion', side, uid });
        if (r.ok) { sfx.play(); } render(); return afterAction();
      }
      if (selectedHand >= 0) return doPlay(selectedHand, { kind: 'minion', side, uid });
      if (side === 'player') {
        const m = st.player.board.find((x) => x.uid === uid);
        if (m && m.ready && m.atk > 0 && st.active === 'player') {
          selectedAttacker = selectedAttacker === uid ? null : uid;
          selectedHand = -1; sfx.select(); render();
        }
      }
    };
  });
  document.querySelectorAll('[data-hero]').forEach((el) => {
    el.onclick = () => {
      const side = el.dataset.hero;
      if (busy || st.over || side !== 'enemy') return;
      if (selectedAttacker !== null) return tryAttackTarget({ kind: 'hero', side });
      if (powerArmed) {
        powerArmed = false;
        const r = heroPower(st, 'player', { kind: 'hero', side });
        if (r.ok) playEvents(r.events);
        render(); return afterAction();
      }
      if (selectedHand >= 0) return doPlay(selectedHand, { kind: 'hero', side });
    };
  });
  const endBtn = $('#end-turn');
  if (endBtn) endBtn.onclick = () => playerEndTurn();
  const powerBtn = $('#hero-power');
  if (powerBtn) powerBtn.onclick = () => {
    if (!canUsePower()) return;
    powerArmed = !powerArmed; selectedHand = -1; selectedAttacker = null;
    sfx.select(); render();
  };
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function playerEndTurn() {
  if (busy || mode !== 'battle' || st.over || st.active !== 'player') return;
  selectedHand = -1; selectedAttacker = null; powerArmed = false;
  busy = true;
  endTurn(st, 'player'); // -> enemy turn starts, draws
  banner(`${st.opp.name}'s Turn`);
  sfx.turn(); render();
  await sleep(750);
  for (const step of aiTurn(st, 'enemy')) {
    if (step.kind === 'play') sfx.play();
    playEvents(step.events);
    render();
    await sleep(720);
    if (st.over) break;
  }
  if (st.over) { busy = false; render(); return endDuel(); }
  endTurn(st, 'enemy'); // -> player turn
  busy = false;
  banner('Your Turn');
  sfx.turn(); sfx.draw();
  render();
}

// ---------- screens ----------
function screen(html) { $('#screen').innerHTML = html ? `<div class="overlay">${html}</div>` : ''; }

function chapterCards(clickable) {
  return OPPONENTS.map((o, i) => `
    <${clickable ? 'button' : 'div'} class="chapter-card${save['chapter' + i] ? ' done' : ''}"${clickable ? ` data-rival="${i}"` : ''}>
      <div class="face">${o.portrait}</div><h4>${esc(o.name)}</h4>
      <p>${esc(o.title)}<br>♥ ${o.hp} life · ${o.deck.length}-card deck<br>${esc(o.power)}</p>
    </${clickable ? 'button' : 'div'}>`).join('');
}

function showTitle() {
  mode = 'title'; st = null; campaignDeck = null; campaignClear = false; draft = null;
  render();
  screen(`
    <div class="suits-row"><span style="color:#ff7a59">♥</span><span style="color:#4db8ff">♠</span><span style="color:#69d98c">♣</span><span style="color:#ffd166">♦</span></div>
    <h1>EMBER<span>FALL</span> DUELS</h1>
    <div class="tagline">An open-table card battler: both hands lie face-up, so every duel
      is a puzzle of perfect information. Out-plan <b>6 rivals</b>, chain Houses for
      <b>Resonance</b>, raise <b>Shield</b>, and draft a legend after each victory.</div>
    <div class="chapter-cards">${chapterCards(false)}</div>
    <div class="menu">
      <button class="gold-btn" id="start-campaign" style="font-size:20px;padding:12px 42px">⚔ Begin the Campaign</button>
      <div class="row">
        <button class="ghost-btn" id="quick-duel">Quick Duel — pick a rival</button>
        <button class="ghost-btn" id="draft-arena">🏟 Draft Arena (12 picks)</button>
        <button class="ghost-btn" id="collection">🂡 Collection (${CARD_COUNT} cards)</button>
        <button class="ghost-btn" id="title-help">How to Play (H)</button>
      </div>
      <div class="diff-row">Difficulty
        ${['Gentle', 'Standard', 'Ruthless'].map((d, i) =>
          `<button data-diff="${i}" class="${difficulty === i ? 'on' : ''}">${d}</button>`).join('')}
      </div>
      <div style="font-size:13px;color:#a7936a">${CARD_COUNT} original cards · 4 Houses (♥ Ember ♠ Tide ♣ Thorn ♦ Gilt) · 6 rivals · Campaign / Quick Duel / Draft Arena / Collection · ${save.wins} career wins · works fully offline</div>
    </div>`);
  $('#start-campaign').onclick = () => { campaignDeck = [...STARTER_DECK]; startDuel(0); };
  $('#quick-duel').onclick = () => showRivalSelect('quick');
  $('#draft-arena').onclick = () => startDraft();
  $('#collection').onclick = () => showCollection();
  $('#title-help').onclick = () => showHelp(true);
  document.querySelectorAll('[data-diff]').forEach((b) => {
    b.onclick = () => { difficulty = Number(b.dataset.diff); showTitle(); };
  });
  ready('title');
}

function showRivalSelect(kind) {
  mode = kind === 'arena' ? 'arena-rival' : 'quick-rival';
  screen(`
    <h2>${kind === 'arena' ? '🏟 Draft complete — choose your rival' : '⚔ Quick Duel — choose your rival'}</h2>
    <div class="tagline">${kind === 'arena'
      ? `Your drafted deck (${campaignDeck.length} cards) is ready. Who sits across the open table?`
      : 'Jump straight into a duel against any of the six rivals.'}</div>
    <div class="chapter-cards">${chapterCards(true)}</div>
    <div class="menu"><button class="ghost-btn" id="rival-back">Back to Title</button></div>`);
  document.querySelectorAll('[data-rival]').forEach((b) => {
    b.onclick = () => {
      if (kind !== 'arena') campaignDeck = [...STARTER_DECK];
      startDuel(Number(b.dataset.rival), kind === 'quick', kind === 'arena');
    };
  });
  $('#rival-back').onclick = () => showTitle();
  ready('rival-select');
}

function showCollection() {
  mode = 'collection';
  const houses = ['all', 'ember', 'tide', 'thorn', 'gilt'];
  const shown = Object.values(CARDS)
    .filter((c) => collectionFilter === 'all' || c.suit === collectionFilter)
    .sort((a, b) => a.suit.localeCompare(b.suit) || a.cost - b.cost || a.name.localeCompare(b.name));
  screen(`
    <h2>🂡 Collection — ${CARD_COUNT} cards</h2>
    <div class="diff-row" style="margin-top:10px">
      ${houses.map((h) => `<button data-house="${h}" class="${collectionFilter === h ? 'on' : ''}">${
        h === 'all' ? `All ${CARD_COUNT}` : `${SUITS[h].glyph} ${SUITS[h].name} (18)`}</button>`).join('')}
    </div>
    <div class="collection-grid">${shown.map((c) =>
      `<div class="card${rarityCls(c.id)}" style="${cardStyle(c.id)}" title="${esc(c.name)} — ${esc(c.rarity)}">${cardHTML(c.id)}</div>`).join('')}
    </div>
    <div style="font-size:13px;color:#a7936a">Frame gems: <span style="color:#cfd6e4">●</span> common · <span style="color:#57c4ff">◆</span> rare · <span style="color:#ffd166">★</span> legend</div>
    <div class="menu"><button class="gold-btn" id="collection-back">Back to Title</button></div>`);
  document.querySelectorAll('[data-house]').forEach((b) => {
    b.onclick = () => { collectionFilter = b.dataset.house; showCollection(); };
  });
  $('#collection-back').onclick = () => showTitle();
  ready('collection');
}

// Draft Arena: 12 picks of 1-of-3, each pick enters the deck twice (24 cards).
function startDraft() {
  const rng = makeRng(seedParam || Math.floor(Math.random() * 1e9));
  draft = { picks: [], rng };
  nextDraftPick();
}
function nextDraftPick() {
  mode = 'draft';
  const pool = Object.keys(CARDS).filter((id) => id !== 'sprout');
  const options = [];
  while (options.length < 3) {
    const id = pool[Math.floor(draft.rng() * pool.length)];
    if (!options.includes(id)) options.push(id);
  }
  const curve = draft.picks.map((id) => CARDS[id].cost).sort((a, b) => a - b).join(' · ') || '—';
  screen(`
    <h2>🏟 Draft Arena — pick ${draft.picks.length + 1} of 12</h2>
    <div class="tagline">Choose 1 of 3. Each pick enters your deck twice, for a 24-card deck.
      Chain same-House cards in a turn for Resonance, so Houses matter.</div>
    <div class="reward-row">${options.map((id) =>
      `<button class="card${rarityCls(id)}" style="${cardStyle(id)}" data-draft="${id}">${cardHTML(id)}</button>`).join('')}
    </div>
    <div class="stat-line">Drafted costs so far: <b>${curve}</b> · Houses: ${
      ['ember', 'tide', 'thorn', 'gilt'].map((h) =>
        `${SUITS[h].glyph} ${draft.picks.filter((id) => CARDS[id].suit === h).length}`).join(' · ')}</div>
    <div class="menu"><button class="ghost-btn" id="draft-quit">Abandon Draft</button></div>`);
  document.querySelectorAll('[data-draft]').forEach((el) => {
    el.onclick = () => {
      draft.picks.push(el.dataset.draft);
      sfx.reward();
      if (draft.picks.length >= 12) {
        campaignDeck = draft.picks.flatMap((id) => [id, id]);
        draft = null;
        showRivalSelect('arena');
      } else nextDraftPick();
    };
  });
  $('#draft-quit').onclick = () => showTitle();
  ready('draft');
}

function showHelp(fromTitle) {
  const prev = mode; mode = 'help';
  screen(`
    <h2>How to Play</h2>
    <table class="help-grid">
      <tr><td><b>Goal</b></td><td>Reduce the rival's ♥ life to 0 before yours runs out. Both hands are face-up — plan around what they hold.</td></tr>
      <tr><td><b>Energy</b></td><td>You gain +1 max energy each turn (up to 10) and refill. Card cost is the blue diamond, top-left.</td></tr>
      <tr><td><b>Play</b></td><td>Click a glowing card (or press <b>1–9</b>). Spells that need a target highlight legal targets in red.</td></tr>
      <tr><td><b>Attack</b></td><td>Minions wake the turn after they arrive (unless <b>Rush</b>). Click a green-outlined minion, then a target. <b>Guard</b> minions must be attacked first. Attackers take the defender's ⚔ back.</td></tr>
      <tr><td><b>Keywords</b></td><td><b>Ward</b> ignores first damage · <b>Drain</b> heals your hero · <b>Pierce</b> excess attack damage hits the hero · <b>Thorns</b> attackers take 1 · <b>Frozen</b> skips an attack · board holds 5 minions per side.</td></tr>
      <tr><td><b>Resonance</b></td><td>Play a card of the same House (♥♠♣♦) as the previous card you played this turn: refund 1 energy and score. Violet-outlined cards will resonate.</td></tr>
      <tr><td><b>Shield</b></td><td>⛨ Shield points absorb damage before life, up to 12. Lethal must chew through Shield first — the table calls out lethal on board.</td></tr>
      <tr><td><b>Kindle</b></td><td>Your hero power: 2 energy, deal 1 damage anywhere, once per turn.</td></tr>
      <tr><td><b>Modes</b></td><td><b>Campaign:</b> six rivals, Pippa to the Ashen Sovereign, drafting 1 of 3 after each win. <b>Quick Duel:</b> any rival now. <b>Draft Arena:</b> 12 picks of 1-of-3 build your deck. <b>Collection:</b> browse all ${CARD_COUNT} cards.</td></tr>
      <tr><td><b>Keys</b></td><td><b>1–9</b> play card · <b>Space/Enter</b> end turn · <b>H</b> help · <b>M</b> mute · <b>R</b> restart duel · <b>Esc</b> cancel</td></tr>
    </table>
    <div class="menu"><button class="gold-btn" id="help-close">Back to the Table</button></div>`);
  $('#help-close').onclick = () => {
    if (fromTitle || prev === 'title') showTitle();
    else { mode = 'battle'; screen(''); render(); }
  };
}

function startDuel(chapter, quick = false, arena = false) {
  mode = 'battle'; busy = false;
  selectedHand = -1; selectedAttacker = null; powerArmed = false;
  st = newGame({ chapter, difficulty, playerDeck: campaignDeck || STARTER_DECK,
    seed: seedParam || undefined });
  st.quick = quick; st.arena = arena;
  screen('');
  banner(st.opp.title.split('—')[0].trim());
  sfx.turn();
  render();
  ready('battle');
}
function restartDuel() {
  if (!st) return showTitle();
  startDuel(st.chapter, st.quick, st.arena);
}

function endDuel() {
  const won = st.over === 'win';
  mode = won ? 'win' : 'loss';
  if (won) {
    save.wins++; save['chapter' + st.chapter] = true;
    unlock('first-win');
    if (st.exactLethal) unlock('exact-lethal');
    if (st.playerLowHp <= 5) unlock('comeback');
    if (st.arena) unlock('arena');
    checkHonours();
    sfx.win();
  } else sfx.lose();
  persist();
  render();
  if (shot === 'win' || shot === 'loss') return showEndScreen(won);
  if (won && !st.quick && !st.arena && st.chapter < OPPONENTS.length - 1) return showReward();
  if (won && !st.quick && !st.arena && st.chapter === OPPONENTS.length - 1) {
    campaignClear = true; unlock('campaign');
  }
  showEndScreen(won);
}

function showReward() {
  mode = 'reward';
  const rng = makeRng((seedParam || Date.now()) + st.chapter * 977);
  const pool = [...REWARD_POOL];
  const picks = [];
  while (picks.length < 3) picks.push(pool.splice(Math.floor(rng() * pool.length), 1)[0]);
  sfx.reward();
  screen(`
    <h2>⚔ ${esc(st.opp.name)} Defeated!</h2>
    <div class="tagline">Score ${st.score} · your life ${st.player.hp}/${st.player.maxHp} · ${st.turn} turns.
      Choose one card to add to your deck for the next chapter:</div>
    <div class="reward-row">${picks.map((id) =>
      `<button class="card${rarityCls(id)}" style="${cardStyle(id)}" data-reward="${id}">${cardHTML(id)}</button>`).join('')}
    </div>
    <div class="stat-line">Next: <b>${esc(OPPONENTS[st.chapter + 1].name)}</b> — ${esc(OPPONENTS[st.chapter + 1].title)}</div>`);
  document.querySelectorAll('[data-reward]').forEach((el) => {
    el.onclick = () => {
      campaignDeck = [...(campaignDeck || STARTER_DECK), el.dataset.reward];
      startDuel(st.chapter + 1);
    };
  });
  ready('reward');
}

function showEndScreen(won) {
  mode = won ? 'win' : 'loss';
  const nextChapter = won && !st.quick && !st.arena && st.chapter < OPPONENTS.length - 1;
  screen(`
    <div class="suits-row">${won ? '♥ ♠ ♣ ♦' : '♠ ♥ ♦ ♣'}</div>
    <h2>${won ? (campaignClear ? '♚ Table Champion!' : 'Victory!') : 'Defeat'}</h2>
    <div class="tagline">${won
      ? (campaignClear
        ? 'The Ashen Sovereign\'s last ember gutters out. The open table is yours, champion.'
        : `“${esc(st.opp.taunt)}” — not today. ${esc(st.opp.name)} concedes the table.`)
      : `${esc(st.opp.name)} sweeps the embers from the table. Study their face-up hand and run it back.`}</div>
    <div class="stat-line">Final life — You <b>♥ ${Math.max(0, st.player.hp)}</b> vs ${esc(st.opp.name)} <b>♥ ${Math.max(0, st.enemy.hp)}</b>
      · Score <b>${st.score}</b> · Turns <b>${st.turn}</b> · Career wins <b>${save.wins}</b></div>
    <div class="menu">
      ${nextChapter ? '<button class="gold-btn" id="end-next">Claim Reward &amp; Continue →</button>' : ''}
      <div class="row">
        <button class="${nextChapter ? 'ghost-btn' : 'gold-btn'}" id="end-retry">${won ? 'Rematch' : 'Retry Duel'} (R)</button>
        <button class="ghost-btn" id="end-title">Back to Title</button>
      </div>
    </div>`);
  if (nextChapter) $('#end-next').onclick = () => showReward();
  $('#end-retry').onclick = () => restartDuel();
  $('#end-title').onclick = () => showTitle();
  ready(won ? 'win' : 'loss');
}

// ---------- keyboard ----------
document.addEventListener('keydown', (e) => {
  const k = e.key.toLowerCase();
  if (k === 'm') { toggleMute(); renderTopbar(); return; }
  if (k === 'h') { if (mode === 'help') { screen(''); mode = st ? 'battle' : 'title'; if (!st) showTitle(); else render(); } else showHelp(mode === 'title'); return; }
  if (k === 'escape') { selectedHand = -1; selectedAttacker = null; powerArmed = false; if (mode === 'battle') render(); return; }
  if (k === 'r' && st) { restartDuel(); return; }
  if (mode !== 'battle' || busy) return;
  if (k >= '1' && k <= '9') tryPlayHand(Number(k) - 1);
  if (k === ' ' || k === 'enter') { e.preventDefault(); playerEndTurn(); }
});

function ready(name) {
  $('#status').textContent = 'READY ' + name;
  console.log('READY ' + name);
}

// ---------- boot / screenshot staging ----------
if (shot === 'battle') {
  mode = 'battle'; st = stagedBattle(); campaignDeck = [...STARTER_DECK];
  screen(''); render(); ready('battle');
} else if (shot === 'win' || shot === 'loss') {
  mode = 'battle'; campaignDeck = [...STARTER_DECK];
  st = stagedBattle();
  if (shot === 'win') { st.enemy.hp = 0; st.player.hp = 14; st.over = 'win'; st.score = 1240; st.turn = 9; }
  else { st.player.hp = 0; st.enemy.hp = 11; st.over = 'loss'; st.score = 460; st.turn = 8; }
  render(); showEndScreen(shot === 'win');
} else if (shot === 'collection') {
  showTitle(); showCollection();
} else if (shot === 'draft') {
  showTitle(); startDraft();
} else {
  showTitle();
}
