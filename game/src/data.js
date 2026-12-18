// Emberfall Duels — card pool, decks, opponents. Original content.
// Suits are the four Houses: Ember hearts, Tide spades, Thorn clubs, Gilt diamonds.
// 72 cards, 18 per House. Card tuple:
// [id, name, cost, atk, hp, suit, keywords, effect, icon, text]
// Spells use atk/hp = 0 and an effect code; minion effects are battlecries.
// Keywords: rush, guard, ward, drain, pierce, thorns. Freeze is a spell effect.

export const SUITS = {
  ember: { glyph: '♥', name: 'Ember', color: '#ff7a59', deep: '#7a1f14', glow: '#ffb199' },
  tide:  { glyph: '♠', name: 'Tide',  color: '#4db8ff', deep: '#123a5e', glow: '#a8dcff' },
  thorn: { glyph: '♣', name: 'Thorn', color: '#69d98c', deep: '#17452a', glow: '#b6f0c8' },
  gilt:  { glyph: '♦', name: 'Gilt',  color: '#ffd166', deep: '#6b4a08', glow: '#ffe9b0' },
};

const RAW = [
  // --- Ember (18): aggression, burn, rush, pierce ---
  ['cinder-imp','Cinder Imp',1,2,1,'ember','rush','','♞','Rush. Strikes the turn it lands.'],
  ['ash-squire','Ash Squire',1,1,3,'ember','guard','','♜','Guard. Enemies must strike it first.'],
  ['flame-juggler','Flame Juggler',2,3,2,'ember','','burn1','♟','Arrival: deal 1 damage to the enemy hero.'],
  ['ember-hound','Ember Hound',2,3,3,'ember','rush','','♞','Rush.'],
  ['cinder-spikeback','Cinder Spikeback',2,2,3,'ember','thorns','','♞','Thorns. Attackers take 1 damage.'],
  ['coal-golem','Coal Golem',3,3,5,'ember','guard','','♜','Guard.'],
  ['pyre-dancer','Pyre Dancer',3,4,3,'ember','','burn2','♝','Arrival: deal 2 damage to the enemy hero.'],
  ['ember-lancer','Ember Lancer',3,4,3,'ember','pierce','','♞','Pierce. Excess attack damage hits the enemy hero.'],
  ['magma-brute','Magma Brute',5,6,6,'ember','','','♟','A walking furnace with opinions.'],
  ['ash-phoenix','Ash Phoenix',5,4,5,'ember','rush','burn2','♛','Rush. Arrival: deal 2 damage to the enemy hero.'],
  ['phoenix-warden','Phoenix Warden',6,5,7,'ember','ward','','♛','Ward. Ignores the first damage it takes.'],
  ['pyre-titan','Pyre Titan',7,7,7,'ember','pierce','','♚','Pierce. A siege engine with a heartbeat.'],
  ['spark-volley','Spark Volley',2,0,0,'ember','','dmg3','✦','Deal 3 damage to any minion or hero.'],
  ['kindleheart','Kindleheart',2,0,0,'ember','','shield4','✦','Gain 4 Shield. Shield absorbs damage before life.'],
  ['wildfire','Wildfire',4,0,0,'ember','','aoe2','✹','Deal 2 damage to ALL enemy minions.'],
  ['inferno-wave','Inferno Wave',5,0,0,'ember','','aoe3','✹','Deal 3 damage to ALL enemy minions.'],
  ['meteor','Meteor',6,0,0,'ember','','dmg8','☄','Deal 8 damage to any minion or hero.'],
  ['ashen-sovereign-card','Ashen Sovereign',8,9,9,'ember','rush ward','','♚','Rush. Ward. The last ember, crowned.'],
  // --- Tide (18): draw, freeze, control, shield ---
  ['mist-sprite','Mist Sprite',1,1,2,'tide','','draw1','♟','Arrival: draw a card.'],
  ['tide-lookout','Tide Lookout',2,2,3,'tide','','draw1','♜','Arrival: draw a card.'],
  ['mist-dancer','Mist Dancer',2,2,2,'tide','rush','draw1','♞','Rush. Arrival: draw a card.'],
  ['frost-warden','Frost Warden',3,2,6,'tide','guard','','♜','Guard. A wall of harbour ice.'],
  ['wave-rider','Wave Rider',3,4,3,'tide','rush','','♞','Rush.'],
  ['pearl-warden','Pearl Warden',3,2,5,'tide','guard','shield3','♜','Guard. Arrival: gain 3 Shield.'],
  ['deep-oracle','Deep Oracle',4,3,5,'tide','','draw2','♝','Arrival: draw 2 cards.'],
  ['storm-singer','Storm Singer',4,3,5,'tide','','burn2','♝','Arrival: lightning deals 2 damage to the enemy hero.'],
  ['riptide-lancer','Riptide Lancer',4,5,4,'tide','pierce','','♞','Pierce. The wave goes through, not around.'],
  ['oracle-of-pearls','Oracle of Pearls',5,3,5,'tide','','draw3','♛','Arrival: draw 3 cards.'],
  ['kraken-kin','Kraken Kin',7,8,8,'tide','','','♟','It remembers every drowned bell.'],
  ['glacier-giant','Glacier Giant',8,8,10,'tide','guard','','♜','Guard.'],
  ['abyss-leviathan','Abyss Leviathan',8,9,9,'tide','ward','','♚','Ward. Something vast, surfacing.'],
  ['frostbite','Frostbite',1,0,0,'tide','','freeze','❄','Freeze an enemy minion: it skips its next attack.'],
  ['undertow','Undertow',3,0,0,'tide','','dmg4m','≋','Deal 4 damage to a minion.'],
  ['second-tide','Second Tide',3,0,0,'tide','','draw2s','≋','Draw 2 cards.'],
  ['deep-freeze','Deep Freeze',4,0,0,'tide','','freezeall','❄','Freeze ALL enemy minions: they skip their next attack.'],
  ['tide-empress','Tide Empress',7,6,8,'tide','','draw2','♛','Arrival: draw 2 cards.'],
  // --- Thorn (18): growth, healing, drain, thorns ---
  ['sproutling','Sproutling',1,1,1,'thorn','','summon','♟','Arrival: summon a 1/1 Sprout.'],
  ['sprout','Sprout',1,1,1,'thorn','','','♟','Small, brave, photosynthetic.'],
  ['pollen-sprite','Pollen Sprite',1,1,1,'thorn','','shield2','♟','Arrival: gain 2 Shield.'],
  ['briar-wolf','Briar Wolf',2,3,2,'thorn','drain','','♞','Drain. Its damage heals your hero.'],
  ['moss-guardian','Moss Guardian',3,2,6,'thorn','guard drain','','♜','Guard. Drain.'],
  ['grove-mender','Grove Mender',3,2,4,'thorn','','heal4','♝','Arrival: restore 4 health to your hero.'],
  ['brambleback','Brambleback',3,2,5,'thorn','guard thorns','','♜','Guard. Thorns. Attackers take 1 damage.'],
  ['thornback','Thornback Boar',4,4,5,'thorn','','','♞','It charges first and apologises never.'],
  ['briar-lancer','Briar Lancer',4,4,4,'thorn','pierce thorns','','♞','Pierce. Thorns.'],
  ['grove-herald','Grove Herald',4,3,4,'thorn','','rally','♝','Arrival: give all your minions +1/+1.'],
  ['seedmother','Seedmother',5,4,6,'thorn','','summon2','♛','Arrival: summon two 1/1 Sprouts.'],
  ['elder-treant','Elder Treant',6,5,9,'thorn','guard','','♜','Guard. Older than the table.'],
  ['canopy-colossus','Canopy Colossus',7,7,10,'thorn','thorns','','♚','Thorns. The forest, standing up to fight.'],
  ['wild-growth','Wild Growth',2,0,0,'thorn','','buff22','✿','Give a friendly minion +2/+2.'],
  ['renewal','Renewal',2,0,0,'thorn','','heal6','✿','Restore 6 health to your hero.'],
  ['ancient-bloom','Ancient Bloom',3,0,0,'thorn','','shield5','✿','Gain 5 Shield.'],
  ['thorn-volley','Thorn Volley',3,0,0,'thorn','','dmg4','✿','Deal 4 damage to any minion or hero.'],
  ['heartwood-ancient','Heartwood Ancient',7,6,11,'thorn','guard drain','','♜','Guard. Drain.'],
  // --- Gilt (18): value, ward, shield, big finishers ---
  ['coin-sprite','Coin Sprite',1,2,1,'gilt','','','♟','It spends itself gladly.'],
  ['vault-sentinel','Vault Sentinel',2,2,4,'gilt','guard ward','','♜','Guard. Ward.'],
  ['coin-warden','Coin Warden',2,1,4,'gilt','guard','shield2','♜','Guard. Arrival: gain 2 Shield.'],
  ['gilded-duelist','Gilded Duelist',3,4,3,'gilt','ward','','♞','Ward.'],
  ['ledger-keeper','Ledger Keeper',3,2,4,'gilt','','draw1','♝','Arrival: draw a card. Every debt recorded.'],
  ['coin-golem','Coin Golem',3,3,4,'gilt','thorns','','♟','Thorns. Every coin is sharpened.'],
  ['gilt-lancer','Gilt Lancer',4,4,3,'gilt','pierce','','♞','Pierce. Gilded, and through the guard.'],
  ['vault-keeper','Vault Keeper',4,3,6,'gilt','','shield4','♝','Arrival: gain 4 Shield.'],
  ['dawn-herald','Dawn Herald',4,4,4,'gilt','','rally','♝','Arrival: give all your minions +1/+1.'],
  ['sun-paladin','Sun Paladin',5,5,6,'gilt','drain ward','','♛','Drain. Ward.'],
  ['grand-auditor','Grand Auditor',5,4,6,'gilt','','draw2','♛','Arrival: draw 2 cards. Every ember accounted for.'],
  ['sunforged-titan','Sunforged Titan',7,8,8,'gilt','guard ward','','♚','Guard. Ward.'],
  ['crown-colossus','Crown Colossus',9,10,10,'gilt','','','♚','The vault itself, standing up.'],
  ['verdict-arrow','Verdict Arrow',1,0,0,'gilt','','dmg2','⚖','Deal 2 damage to any minion or hero.'],
  ['aegis-of-dawn','Aegis of Dawn',2,0,0,'gilt','','shield6','☀','Gain 6 Shield.'],
  ['bright-rally','Bright Rally',3,0,0,'gilt','','buffall','☀','Give all friendly minions +1/+1.'],
  ['golden-verdict','Golden Verdict',5,0,0,'gilt','','dmg6','⚖','Deal 6 damage to any minion or hero.'],
  ['gilt-dragon','Gilt Dragon',8,9,8,'gilt','rush','','♞','Rush. It hoards victories.'],
];

export const CARDS = {};
for (const [id, name, cost, atk, hp, suit, kw, fx, icon, text] of RAW) {
  const keywords = kw ? kw.split(' ') : [];
  // Rarity: legends are the huge finishers, rares carry keywords or strong
  // effects at mid cost, the rest are commons. Drives card-frame styling.
  const rarity = cost >= 7 ? 'legend'
    : (cost >= 4 || keywords.length >= 2 || ['draw2','draw3','aoe2','aoe3','dmg6','freezeall','summon2'].includes(fx)) ? 'rare'
    : 'common';
  CARDS[id] = { id, name, cost, atk, hp, suit, kw: keywords, fx, icon, text, rarity,
    type: (atk === 0 && hp === 0) ? 'spell' : 'minion' };
}
export const CARD_COUNT = Object.keys(CARDS).length;
export const REWARD_POOL = ['ashen-sovereign-card', 'tide-empress', 'heartwood-ancient',
  'gilt-dragon', 'crown-colossus', 'kraken-kin', 'phoenix-warden', 'sun-paladin',
  'golden-verdict', 'wildfire', 'elder-treant', 'deep-oracle', 'pyre-titan',
  'abyss-leviathan', 'canopy-colossus', 'sunforged-titan', 'meteor', 'deep-freeze'];

function deck(spec) { // "id xN, id xN" -> array of ids
  const out = [];
  for (const part of spec.split(',')) {
    const [id, n] = part.trim().split(/\s+x/);
    for (let i = 0; i < Number(n || 1); i++) out.push(id.trim());
  }
  return out;
}

// Player starter deck: 24 cards, all four Houses, showing off Pierce,
// Thorns and Shield. Chain same-House cards in a turn for Resonance.
export const STARTER_DECK = deck(
  'cinder-imp x2, ash-squire x1, flame-juggler x2, ember-lancer x1,' +
  'cinder-spikeback x1, mist-sprite x2, tide-lookout x1, pearl-warden x1,' +
  'wave-rider x1, sproutling x2, brambleback x1, briar-wolf x1,' +
  'pollen-sprite x1, coin-sprite x1, vault-sentinel x1, coin-warden x1,' +
  'gilded-duelist x1, spark-volley x1, kindleheart x1, ember-hound x1');

// Six campaign rivals. powerId keys the hero-power rules in engine.js.
export const OPPONENTS = [
  { id: 'pippa', name: 'Pippa Candle-Thief', title: 'Chapter I — The Wax Market',
    portrait: '🕯', suit: 'gilt', hp: 28, skill: 0.6, powerId: 'pilfer',
    power: 'Pilfer: deal 1 damage to your hero',
    taunt: 'Nice hand. Shame if someone read it. Oh wait — open table!',
    deck: deck('coin-sprite x3, cinder-imp x2, ash-squire x2, sproutling x2,' +
      'flame-juggler x2, briar-wolf x2, tide-lookout x2, vault-sentinel x2,' +
      'coin-warden x1, gilded-duelist x2, coal-golem x1, spark-volley x1,' +
      'verdict-arrow x1, pyre-dancer x1') },
  { id: 'vex', name: 'Captain Vex', title: 'Chapter II — The Drowned Fleet',
    portrait: '⚓', suit: 'tide', hp: 32, skill: 0.75, powerId: 'broadside',
    power: 'Broadside: deal 2 damage to a random minion of yours',
    taunt: 'The tide reads every hand on this table, duelist.',
    deck: deck('mist-sprite x2, mist-dancer x2, tide-lookout x2, wave-rider x2,' +
      'frost-warden x2, pearl-warden x1, storm-singer x1, riptide-lancer x1,' +
      'ember-hound x2, pyre-dancer x1, frostbite x1, undertow x2, deep-oracle x1,' +
      'coal-golem x1, magma-brute x1, kraken-kin x1, golden-verdict x1') },
  { id: 'bramble', name: 'Mother Bramble', title: 'Chapter III — The Thornwood Court',
    portrait: '🌿', suit: 'thorn', hp: 30, skill: 0.85, powerId: 'mend',
    power: 'Mend: restore 2 health (or gain 2 Shield at full health)',
    taunt: 'Strike my children, dear. The thorns strike back.',
    deck: deck('sproutling x3, pollen-sprite x2, brambleback x2, briar-wolf x2,' +
      'moss-guardian x2, grove-mender x2, thornback x2, briar-lancer x2,' +
      'seedmother x1, elder-treant x1, canopy-colossus x1, wild-growth x2,' +
      'renewal x1, ancient-bloom x1') },
  { id: 'aurelia', name: 'Auditor Aurelia', title: 'Chapter IV — The Gilt Vault',
    portrait: '⚖', suit: 'gilt', hp: 30, skill: 0.9, powerId: 'aegis',
    power: 'Aegis: gain 2 Shield',
    taunt: 'Every card you play is entered in the ledger. So is every loss.',
    deck: deck('coin-sprite x2, coin-warden x2, vault-sentinel x2, ledger-keeper x2,' +
      'gilt-lancer x2, coin-golem x2, vault-keeper x2, gilded-duelist x1,' +
      'dawn-herald x2, grand-auditor x1, sun-paladin x1, aegis-of-dawn x1, coin-sprite x1,' +
      'bright-rally x1, golden-verdict x1, sunforged-titan x1') },
  { id: 'seraphine', name: 'Seraphine Stormcaller', title: 'Chapter V — The Ember Choir',
    portrait: '⚡', suit: 'tide', hp: 38, skill: 0.95, powerId: 'storm',
    power: 'Stormcall: deal 1 damage to all your minions and your hero',
    taunt: 'I have read your hand. The storm has already answered it.',
    deck: deck('mist-dancer x2, storm-singer x2, riptide-lancer x2, wave-rider x2,' +
      'pyre-dancer x2, ember-lancer x2, ash-phoenix x1, frostbite x1,' +
      'deep-freeze x1, inferno-wave x1, meteor x1, spark-volley x2,' +
      'undertow x1, oracle-of-pearls x1, ember-hound x1, tide-empress x1, magma-brute x1') },
  { id: 'sovereign', name: 'The Ashen Sovereign', title: 'Chapter VI — The Last Ember',
    portrait: '♚', suit: 'ember', hp: 38, skill: 1.0, powerId: 'cinderfall',
    power: 'Cinderfall: deal 2 damage to your hero',
    taunt: 'Every card you hold, I have already burned once.',
    deck: deck('cinder-imp x2, flame-juggler x2, ember-hound x2, ember-lancer x2,' +
      'pyre-dancer x2, coal-golem x2, magma-brute x2, ash-phoenix x1,' +
      'phoenix-warden x1, pyre-titan x1, spark-volley x2, inferno-wave x1,' +
      'wildfire x1, meteor x1, ashen-sovereign-card x1, elder-treant x1') },
];

export const ACHIEVEMENTS = [
  ['first-win', 'First Ember', 'Win any duel'],
  ['campaign', 'Table Champion', 'Defeat all six campaign rivals'],
  ['exact-lethal', 'Exact Change', 'Win with exactly lethal damage'],
  ['board-clear', 'Clean Table', 'Destroy 3+ enemy minions in one turn'],
  ['big-board', 'Full House', 'Control 5 minions at once'],
  ['comeback', 'Last Spark', 'Win after dropping to 5 health or less'],
  ['resonant', 'Resonant', 'Trigger Resonance 3 times in one duel'],
  ['shieldwall', 'Shieldwall', 'Gain 10 Shield in one duel'],
  ['piercing', 'Through the Guard', 'Deal Pierce damage to the enemy hero'],
  ['arena', 'Arena Drafter', 'Win a Draft Arena duel'],
];
