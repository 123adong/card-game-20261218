// Emberfall Duels — card pool, decks, opponents. Original content.
// Suits are the four Houses: Ember hearts, Tide spades, Thorn clubs, Gilt diamonds.
// Card tuple: [id, name, cost, atk, hp, suit, keywords, effect, icon, text]
// Spells use atk/hp = 0 and an effect code; minion effects are battlecries.

export const SUITS = {
  ember: { glyph: '♥', name: 'Ember', color: '#ff7a59', deep: '#7a1f14', glow: '#ffb199' },
  tide:  { glyph: '♠', name: 'Tide',  color: '#4db8ff', deep: '#123a5e', glow: '#a8dcff' },
  thorn: { glyph: '♣', name: 'Thorn', color: '#69d98c', deep: '#17452a', glow: '#b6f0c8' },
  gilt:  { glyph: '♦', name: 'Gilt',  color: '#ffd166', deep: '#6b4a08', glow: '#ffe9b0' },
};

const RAW = [
  // --- Ember: aggression, burn, rush ---
  ['cinder-imp','Cinder Imp',1,2,1,'ember','rush','','♞','Rush. Strikes the turn it lands.'],
  ['ash-squire','Ash Squire',1,1,3,'ember','guard','','♜','Guard. Enemies must strike it first.'],
  ['flame-juggler','Flame Juggler',2,3,2,'ember','','burn1','♟','Arrival: deal 1 damage to the enemy hero.'],
  ['ember-hound','Ember Hound',2,3,3,'ember','rush','','♞','Rush.'],
  ['coal-golem','Coal Golem',3,3,5,'ember','guard','','♜','Guard.'],
  ['pyre-dancer','Pyre Dancer',3,4,3,'ember','','burn2','♝','Arrival: deal 2 damage to the enemy hero.'],
  ['magma-brute','Magma Brute',5,6,6,'ember','','','♟','A walking furnace with opinions.'],
  ['phoenix-warden','Phoenix Warden',6,5,7,'ember','ward','','♛','Ward. Ignores the first damage it takes.'],
  ['spark-volley','Spark Volley',2,0,0,'ember','','dmg3','✦','Deal 3 damage to any minion or hero.'],
  ['wildfire','Wildfire',4,0,0,'ember','','aoe2','✹','Deal 2 damage to ALL enemy minions.'],
  // --- Tide: draw, freeze, control ---
  ['mist-sprite','Mist Sprite',1,1,2,'tide','','draw1','♟','Arrival: draw a card.'],
  ['tide-lookout','Tide Lookout',2,2,3,'tide','','draw1','♜','Arrival: draw a card.'],
  ['frost-warden','Frost Warden',3,2,6,'tide','guard','','♜','Guard. A wall of harbour ice.'],
  ['wave-rider','Wave Rider',3,4,3,'tide','rush','','♞','Rush.'],
  ['deep-oracle','Deep Oracle',4,3,5,'tide','','draw2','♝','Arrival: draw 2 cards.'],
  ['kraken-kin','Kraken Kin',7,8,8,'tide','','','♟','It remembers every drowned bell.'],
  ['glacier-giant','Glacier Giant',8,8,10,'tide','guard','','♜','Guard.'],
  ['frostbite','Frostbite',1,0,0,'tide','','freeze','❄','Freeze an enemy minion: it skips its next attack.'],
  ['undertow','Undertow',3,0,0,'tide','','dmg4','≋','Deal 4 damage to a minion.'],
  ['second-tide','Second Tide',3,0,0,'tide','','draw2s','≋','Draw 2 cards.'],
  // --- Thorn: growth, healing, drain ---
  ['sproutling','Sproutling',1,1,1,'thorn','','summon','♟','Arrival: summon a 1/1 Sprout.'],
  ['sprout','Sprout',1,1,1,'thorn','','','♟','Small, brave, photosynthetic.'],
  ['briar-wolf','Briar Wolf',2,3,2,'thorn','drain','','♞','Drain. Its damage heals your hero.'],
  ['moss-guardian','Moss Guardian',3,2,6,'thorn','guard drain','','♜','Guard. Drain.'],
  ['grove-mender','Grove Mender',3,2,4,'thorn','','heal4','♝','Arrival: restore 4 health to your hero.'],
  ['thornback','Thornback Boar',4,4,5,'thorn','','','♞','It charges first and apologises never.'],
  ['elder-treant','Elder Treant',6,5,9,'thorn','guard','','♜','Guard. Older than the table.'],
  ['wild-growth','Wild Growth',2,0,0,'thorn','','buff22','✿','Give a friendly minion +2/+2.'],
  ['renewal','Renewal',2,0,0,'thorn','','heal6','✿','Restore 6 health to your hero.'],
  // --- Gilt: value, ward, big finishers ---
  ['coin-sprite','Coin Sprite',1,2,1,'gilt','','','♟','It spends itself gladly.'],
  ['vault-sentinel','Vault Sentinel',2,2,4,'gilt','guard ward','','♜','Guard. Ward.'],
  ['gilded-duelist','Gilded Duelist',3,4,3,'gilt','ward','','♞','Ward.'],
  ['ledger-keeper','Ledger Keeper',3,2,4,'gilt','','draw1','♝','Arrival: draw a card. Every debt recorded.'],
  ['sun-paladin','Sun Paladin',5,5,6,'gilt','drain ward','','♛','Drain. Ward.'],
  ['crown-colossus','Crown Colossus',9,10,10,'gilt','','','♚','The vault itself, standing up.'],
  ['golden-verdict','Golden Verdict',5,0,0,'gilt','','dmg6','⚖','Deal 6 damage to any minion or hero.'],
  ['bright-rally','Bright Rally',3,0,0,'gilt','','buffall','☀','Give all friendly minions +1/+1.'],
  // --- Reward-only legends (draft pool after campaign wins) ---
  ['ashen-sovereign-card','Ashen Sovereign',8,9,9,'ember','rush ward','','♚','Rush. Ward. The last ember, crowned.'],
  ['tide-empress','Tide Empress',7,6,8,'tide','','draw2','♛','Arrival: draw 2 cards.'],
  ['heartwood-ancient','Heartwood Ancient',7,6,11,'thorn','guard drain','','♜','Guard. Drain.'],
  ['gilt-dragon','Gilt Dragon',8,9,8,'gilt','rush','','♞','Rush. It hoards victories.'],
];

export const CARDS = {};
for (const [id, name, cost, atk, hp, suit, kw, fx, icon, text] of RAW) {
  CARDS[id] = { id, name, cost, atk, hp, suit, kw: kw ? kw.split(' ') : [], fx, icon, text,
    type: (atk === 0 && hp === 0) ? 'spell' : 'minion' };
}
export const CARD_COUNT = Object.keys(CARDS).length;
export const REWARD_POOL = ['ashen-sovereign-card', 'tide-empress', 'heartwood-ancient',
  'gilt-dragon', 'crown-colossus', 'kraken-kin', 'phoenix-warden', 'sun-paladin',
  'golden-verdict', 'wildfire', 'elder-treant', 'deep-oracle'];

function deck(spec) { // "id xN, id xN" -> array of ids
  const out = [];
  for (const part of spec.split(',')) {
    const [id, n] = part.trim().split(/\s+x/);
    for (let i = 0; i < Number(n || 1); i++) out.push(id.trim());
  }
  return out;
}

// Player starter deck: 24 cards, all four Houses.
export const STARTER_DECK = deck(
  'cinder-imp x2, ash-squire x2, flame-juggler x2, ember-hound x1, coal-golem x1,' +
  'mist-sprite x2, tide-lookout x2, frost-warden x1, wave-rider x1,' +
  'sproutling x2, briar-wolf x1, moss-guardian x1, grove-mender x1,' +
  'coin-sprite x1, vault-sentinel x1, gilded-duelist x1, ledger-keeper x1,' +
  'spark-volley x1');

export const OPPONENTS = [
  { id: 'pippa', name: 'Pippa Candle-Thief', title: 'Chapter I — The Wax Market',
    portrait: '🕯', suit: 'gilt', hp: 28, skill: 0.6,
    power: 'Pilfer: deal 1 damage to your hero',
    taunt: 'Nice hand. Shame if someone read it. Oh wait — open table!',
    deck: deck('coin-sprite x3, cinder-imp x2, ash-squire x2, sproutling x2,' +
      'flame-juggler x2, briar-wolf x2, tide-lookout x2, vault-sentinel x2,' +
      'gilded-duelist x2, coal-golem x1, spark-volley x2, grove-mender x1, pyre-dancer x1') },
  { id: 'vex', name: 'Captain Vex', title: 'Chapter II — The Drowned Fleet',
    portrait: '⚓', suit: 'tide', hp: 30, skill: 0.8,
    power: 'Broadside: deal 2 damage to a random minion of yours',
    taunt: 'The tide reads every hand on this table, duelist.',
    deck: deck('mist-sprite x2, tide-lookout x2, wave-rider x2, frost-warden x2,' +
      'ember-hound x2, pyre-dancer x2, frostbite x1, undertow x2, deep-oracle x1,' +
      'coal-golem x1, magma-brute x1, kraken-kin x2, glacier-giant x1,' +
      'sun-paladin x1, golden-verdict x1, wildfire x1') },
  { id: 'sovereign', name: 'The Ashen Sovereign', title: 'Chapter III — The Last Ember',
    portrait: '♚', suit: 'ember', hp: 36, skill: 1.0,
    power: 'Cinderfall: deal 2 damage to your hero',
    taunt: 'Every card you hold, I have already burned once.',
    deck: deck('cinder-imp x2, flame-juggler x2, ember-hound x2, pyre-dancer x2,' +
      'coal-golem x2, magma-brute x2, phoenix-warden x2, sun-paladin x1,' +
      'spark-volley x2, wildfire x2, golden-verdict x1, ashen-sovereign-card x1,' +
      'gilded-duelist x1, deep-oracle x1, elder-treant x1') },
];

export const ACHIEVEMENTS = [
  ['first-win', 'First Ember', 'Win any duel'],
  ['campaign', 'Table Champion', 'Defeat all three campaign rivals'],
  ['exact-lethal', 'Exact Change', 'Win with exactly lethal damage'],
  ['board-clear', 'Clean Table', 'Destroy 3+ enemy minions in one turn'],
  ['big-board', 'Full House', 'Control 5 minions at once'],
  ['comeback', 'Last Spark', 'Win after dropping to 5 health or less'],
];
