// BANNERLINE data: hero classes, raider types, and the 3 campaign maps.
// Terrain codes: . plain, F forest (cover), H hill, W wall, R river, B bridge, 1/2/3 banners.
export const COLS = 10;
export const ROWS = 7;

export const HERO_CLASSES = {
  knight: { label: 'KNIGHT', hp: 24, move: 3, range: 1, dmg: 7, hit: 92, color: '#2e7fe8', dark: '#174a8f',
    ability: 'SHIELD WALL: allies next to you take -2 damage' },
  lancer: { label: 'LANCER', hp: 18, move: 4, range: 1, dmg: 6, hit: 90, color: '#19b8a6', dark: '#0b6e63',
    ability: 'CHARGE: +3 damage after moving 3+ tiles' },
  archer: { label: 'ARCHER', hp: 15, move: 3, range: 3, dmg: 6, hit: 88, color: '#43c94f', dark: '#1f7a2b',
    ability: 'LONGSHOT: range 3, +1 damage from a hill' },
  mage:   { label: 'MAGE',   hp: 14, move: 3, range: 2, dmg: 8, hit: 85, color: '#9b59e8', dark: '#5d2a99',
    ability: 'BLAST: splash 3 damage to raiders beside target' },
  cleric: { label: 'CLERIC', hp: 16, move: 3, range: 2, dmg: 4, hit: 90, color: '#f2c230', dark: '#9c7410',
    ability: 'MEND: click a hurt ally to heal 7 HP' },
};

export const RAIDER_TYPES = {
  brute:  { label: 'BRUTE',  hp: 16, move: 2, range: 1, dmg: 6, hit: 85, color: '#e8452e', dark: '#8f2113', gold: 30 },
  stinger:{ label: 'STINGER',hp: 11, move: 4, range: 1, dmg: 4, hit: 92, color: '#f2762e', dark: '#96420f', gold: 25 },
  bowman: { label: 'BOWMAN', hp: 12, move: 3, range: 3, dmg: 4, hit: 86, color: '#d63a7a', dark: '#7d1c45', gold: 25 },
  shaman: { label: 'SHAMAN', hp: 13, move: 3, range: 2, dmg: 5, hit: 84, color: '#b03060', dark: '#641a36', gold: 40 },
};

export const HERO_SQUAD = [
  { cls: 'knight', name: 'BRUNO' },
  { cls: 'lancer', name: 'PIA' },
  { cls: 'archer', name: 'WREN' },
  { cls: 'mage',   name: 'ORO' },
  { cls: 'cleric', name: 'MIRA' },
];

// Each map: terrain rows, hero starts, raider placements (type, col, row).
export const MAPS = [
  {
    name: 'MAP 1 · GREEN FORD',
    terrain: [
      '..F....F..',
      '.H..RR..H.',
      '....RR....',
      '..F.BB.2..',
      '....RR....',
      '.1..RR..3.',
      '..F....F..',
    ],
    heroes: [[0, 1], [0, 3], [0, 5], [1, 2], [1, 4]],
    raiders: [
      ['brute', 8, 2], ['stinger', 7, 4], ['bowman', 9, 1], ['stinger', 8, 5],
      ['brute', 9, 4], ['bowman', 7, 1], ['stinger', 6, 3], ['shaman', 9, 6],
    ],
  },
  {
    name: 'MAP 2 · THREE FLAGS',
    terrain: [
      '.F..H...F.',
      '...WW.....',
      '.H..1..H..',
      '..F...F...',
      '....2.....',
      '.W..FF..W.',
      '..3....H..',
    ],
    heroes: [[0, 0], [0, 2], [0, 4], [1, 3], [0, 6]],
    raiders: [
      ['brute', 8, 1], ['brute', 9, 3], ['stinger', 7, 2], ['stinger', 7, 5],
      ['bowman', 9, 0], ['bowman', 9, 6], ['shaman', 8, 4], ['stinger', 6, 6],
      ['brute', 6, 0], ['bowman', 5, 3],
    ],
  },
  {
    name: 'MAP 3 · RAIDER COURT',
    terrain: [
      '..W....W..',
      '.F..HH..F.',
      '....1.....',
      '.H.RRRR.H.',
      '....BB....',
      '..2....3..',
      '.F..WW..F.',
    ],
    heroes: [[0, 1], [0, 3], [0, 5], [1, 2], [1, 4]],
    raiders: [
      ['brute', 8, 0], ['brute', 9, 2], ['brute', 8, 5], ['stinger', 7, 1],
      ['stinger', 7, 4], ['stinger', 6, 6], ['bowman', 9, 0], ['bowman', 9, 6],
      ['shaman', 9, 3], ['shaman', 8, 3], ['bowman', 6, 2], ['stinger', 9, 5],
    ],
  },
];

export const DRAFTS = [
  { id: 'blades', label: '+1 DAMAGE', desc: 'Every hero hits 1 harder.' },
  { id: 'boots', label: '+1 MOVE', desc: 'Every hero moves 1 farther.' },
  { id: 'plate', label: '+4 MAX HP', desc: 'Every hero gains 4 HP.' },
  { id: 'banner', label: 'BANNER +3', desc: 'Banners give +3, not +2.' },
  { id: 'aim', label: '+6% HIT', desc: 'Every attack is 6% surer.' },
  { id: 'purse', label: '+120 GOLD', desc: 'Bounties pay double.' },
];

export const TERRAIN_INFO = {
  '.': { label: 'PLAIN', note: 'no effect' },
  F: { label: 'FOREST', note: 'cover: attackers -20% hit' },
  H: { label: 'HILL', note: '+1 damage, archers +1 range' },
  W: { label: 'WALL', note: 'blocks movement' },
  R: { label: 'RIVER', note: 'impassable, use the bridge' },
  B: { label: 'BRIDGE', note: 'cross the river here' },
  1: { label: 'BANNER A', note: 'stand here to capture: +2 squad DMG' },
  2: { label: 'BANNER B', note: 'stand here to capture: +2 squad DMG' },
  3: { label: 'BANNER C', note: 'stand here to capture: +2 squad DMG' },
};
