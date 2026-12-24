/**
 * Tune the game here. Combat numbers follow the 1983 original:
 * lifespan, damage, recharge (jiffies at 60Hz), and projectile speed
 * ratios from the manual and from Kroah's disassembly. Square-color
 * bonuses follow the Atari measurements (7, 6, 4, 3, 1, 0).
 *
 * Arena movement is spread wider than the original 75% / 100% pair so a
 * Golem does not walk like a Unicorn. Fast and mid-fast icons are tuned
 * to feel agile; Golem and Troll stay slow. Change `arenaSpeed` to taste.
 */

export type Side = 'light' | 'dark';
export type MoveKind = 'ground' | 'fly' | 'teleport';
export type AttackKind = 'projectile' | 'melee' | 'radial';
export type ShotStyle =
  | 'sword'
  | 'club'
  | 'arrow'
  | 'spear'
  | 'bolt'
  | 'boulder'
  | 'fire'
  | 'lightning'
  | 'quill'
  | 'wind'
  | 'breath'
  | 'flame'
  | 'scream';

export interface AttackDef {
  kind: AttackKind;
  weapon: string;
  /** Damage per hit, or per radial tick. */
  damage: number;
  /** Seconds before the next attack can start. */
  interval: number;
  /** Projectile speed in pixels per second. Ignored by melee and radial attacks. */
  projectileSpeed: number;
  projectileRadius: number;
  /** Melee swing or radial cloud length, in seconds. */
  duration: number;
  /** How many times a radial attack deals `damage` across `duration`. */
  ticks: number;
  minRadius: number;
  maxRadius: number;
  /** Phoenix plants itself for the blast. */
  locksMovement: boolean;
  /** Phoenix cannot be hurt while the flame is up. */
  grantsInvulnerability: boolean;
  /**
   * Damage dealt to arena obstacles. 0 means the shot is stopped and the
   * obstacle keeps its hit points. Heavy throws (Golem and Troll boulders)
   * are the attacks that break rocks and bushes.
   */
  obstacleDamage: number;
  meleeRange: number;
  shot: ShotStyle;
}

export interface UnitDef {
  id: UnitId;
  name: string;
  side: Side;
  movement: MoveKind;
  /** Board range. Diagonal steps cost 1 for fly and teleport. */
  range: number;
  /** Board hit points, before the square-color bonus. */
  hp: number;
  /** Combat movement in pixels per second. */
  arenaSpeed: number;
  /** Drawn a bit larger or smaller. Hitbox stays the same. */
  drawScale: number;
  accent: string;
  attack: AttackDef;
}

export type UnitId =
  | 'knight'
  | 'archer'
  | 'valkyrie'
  | 'golem'
  | 'unicorn'
  | 'djinni'
  | 'phoenix'
  | 'wizard'
  | 'goblin'
  | 'manticore'
  | 'banshee'
  | 'troll'
  | 'basilisk'
  | 'shapeshifter'
  | 'dragon'
  | 'sorceress';

function atk(partial: Partial<AttackDef> & Pick<AttackDef, 'kind' | 'weapon' | 'damage' | 'interval'>): AttackDef {
  return {
    projectileSpeed: 0,
    projectileRadius: 0,
    duration: 0,
    ticks: 1,
    minRadius: 0,
    maxRadius: 0,
    locksMovement: false,
    grantsInvulnerability: false,
    obstacleDamage: 0,
    meleeRange: 0,
    shot: 'bolt',
    ...partial,
  };
}

/** Very-fast projectile (Unicorn / Basilisk) is the 100% mark. */
const SHOT = 520;

export const UNITS: Record<UnitId, UnitDef> = {
  knight: {
    id: 'knight',
    name: 'Knight',
    side: 'light',
    movement: 'ground',
    range: 3,
    hp: 5,
    arenaSpeed: 278,
    drawScale: 0.92,
    accent: '#f4f7fb',
    attack: atk({
      kind: 'melee',
      weapon: 'Sword',
      damage: 5,
      interval: 40 / 60,
      duration: 15 / 60,
      meleeRange: 72,
      shot: 'sword',
    }),
  },
  archer: {
    id: 'archer',
    name: 'Archer',
    side: 'light',
    movement: 'ground',
    range: 3,
    hp: 5,
    arenaSpeed: 220,
    drawScale: 0.94,
    accent: '#c5e4ff',
    attack: atk({
      kind: 'projectile',
      weapon: 'Arrow',
      damage: 5,
      interval: 80 / 60,
      projectileSpeed: SHOT * 0.7,
      projectileRadius: 4,
      shot: 'arrow',
    }),
  },
  valkyrie: {
    id: 'valkyrie',
    name: 'Valkyrie',
    side: 'light',
    movement: 'fly',
    range: 3,
    hp: 8,
    arenaSpeed: 330,
    drawScale: 1,
    accent: '#9fd4ff',
    attack: atk({
      kind: 'projectile',
      weapon: 'Magic spear',
      damage: 7,
      interval: 80 / 60,
      projectileSpeed: SHOT * 0.5,
      projectileRadius: 4,
      shot: 'spear',
    }),
  },
  golem: {
    id: 'golem',
    name: 'Golem',
    side: 'light',
    movement: 'ground',
    range: 3,
    hp: 15,
    arenaSpeed: 82,
    drawScale: 1.24,
    accent: '#c5ccd4',
    attack: atk({
      kind: 'projectile',
      weapon: 'Boulder',
      damage: 10,
      interval: 100 / 60,
      projectileSpeed: SHOT * 0.5,
      projectileRadius: 14,
      obstacleDamage: 24,
      shot: 'boulder',
    }),
  },
  unicorn: {
    id: 'unicorn',
    name: 'Unicorn',
    side: 'light',
    movement: 'ground',
    range: 4,
    hp: 9,
    arenaSpeed: 360,
    drawScale: 1.02,
    accent: '#fff6d8',
    attack: atk({
      kind: 'projectile',
      weapon: 'Energy bolt',
      damage: 7,
      interval: 60 / 60,
      projectileSpeed: SHOT,
      projectileRadius: 5,
      shot: 'bolt',
    }),
  },
  djinni: {
    id: 'djinni',
    name: 'Djinni',
    side: 'light',
    movement: 'fly',
    range: 4,
    hp: 15,
    arenaSpeed: 268,
    drawScale: 1.05,
    accent: '#7ee7ff',
    attack: atk({
      kind: 'projectile',
      weapon: 'Whirlwind',
      damage: 6,
      interval: 90 / 60,
      projectileSpeed: SHOT * 0.8,
      projectileRadius: 11,
      shot: 'wind',
    }),
  },
  phoenix: {
    id: 'phoenix',
    name: 'Phoenix',
    side: 'light',
    movement: 'fly',
    range: 5,
    hp: 12,
    arenaSpeed: 322,
    drawScale: 1.06,
    accent: '#ff7a18',
    attack: atk({
      kind: 'radial',
      weapon: 'Fiery explosion',
      damage: 2,
      interval: 100 / 60,
      duration: 50 / 60,
      ticks: 5,
      minRadius: 50,
      maxRadius: 170,
      locksMovement: true,
      grantsInvulnerability: true,
      shot: 'flame',
    }),
  },
  wizard: {
    id: 'wizard',
    name: 'Wizard',
    side: 'light',
    movement: 'teleport',
    range: 3,
    hp: 10,
    arenaSpeed: 188,
    drawScale: 1,
    accent: '#8ec7ff',
    attack: atk({
      kind: 'projectile',
      weapon: 'Fireball',
      damage: 10,
      interval: 80 / 60,
      projectileSpeed: SHOT * 0.8,
      projectileRadius: 11,
      shot: 'fire',
    }),
  },
  goblin: {
    id: 'goblin',
    name: 'Goblin',
    side: 'dark',
    movement: 'ground',
    range: 3,
    hp: 5,
    arenaSpeed: 278,
    drawScale: 0.84,
    accent: '#b6e38a',
    attack: atk({
      kind: 'melee',
      weapon: 'Club',
      damage: 5,
      interval: 40 / 60,
      duration: 15 / 60,
      meleeRange: 72,
      shot: 'club',
    }),
  },
  manticore: {
    id: 'manticore',
    name: 'Manticore',
    side: 'dark',
    movement: 'ground',
    range: 3,
    hp: 8,
    arenaSpeed: 214,
    drawScale: 1.02,
    accent: '#e0a15a',
    attack: atk({
      kind: 'projectile',
      weapon: 'Tail quills',
      damage: 4,
      interval: 80 / 60,
      projectileSpeed: SHOT * 0.5,
      projectileRadius: 10,
      shot: 'quill',
    }),
  },
  banshee: {
    id: 'banshee',
    name: 'Banshee',
    side: 'dark',
    movement: 'fly',
    range: 3,
    hp: 8,
    arenaSpeed: 292,
    drawScale: 1,
    accent: '#e7ffe8',
    attack: atk({
      kind: 'radial',
      weapon: 'Scream',
      damage: 1,
      interval: 100 / 60,
      duration: 40 / 60,
      ticks: 8,
      minRadius: 44,
      maxRadius: 156,
      locksMovement: false,
      grantsInvulnerability: false,
      shot: 'scream',
    }),
  },
  troll: {
    id: 'troll',
    name: 'Troll',
    side: 'dark',
    movement: 'ground',
    range: 3,
    hp: 14,
    arenaSpeed: 82,
    drawScale: 1.22,
    accent: '#8fbf7a',
    attack: atk({
      kind: 'projectile',
      weapon: 'Boulder',
      damage: 10,
      interval: 100 / 60,
      projectileSpeed: SHOT * 0.5,
      projectileRadius: 14,
      obstacleDamage: 24,
      shot: 'boulder',
    }),
  },
  basilisk: {
    id: 'basilisk',
    name: 'Basilisk',
    side: 'dark',
    movement: 'ground',
    range: 3,
    hp: 6,
    arenaSpeed: 208,
    drawScale: 1,
    accent: '#7dff6a',
    attack: atk({
      kind: 'projectile',
      weapon: 'Eye beam',
      damage: 9,
      interval: 60 / 60,
      projectileSpeed: SHOT,
      projectileRadius: 8,
      shot: 'bolt',
    }),
  },
  shapeshifter: {
    id: 'shapeshifter',
    name: 'Shapeshifter',
    side: 'dark',
    movement: 'fly',
    range: 5,
    hp: 10,
    arenaSpeed: 300,
    drawScale: 1,
    accent: '#e08cff',
    attack: atk({
      kind: 'projectile',
      weapon: 'Mimic',
      damage: 0,
      interval: 1,
      shot: 'bolt',
    }),
  },
  dragon: {
    id: 'dragon',
    name: 'Dragon',
    side: 'dark',
    movement: 'fly',
    range: 4,
    hp: 17,
    arenaSpeed: 252,
    drawScale: 1.28,
    accent: '#ff5a3c',
    attack: atk({
      kind: 'projectile',
      weapon: 'Fiery breath',
      damage: 11,
      interval: 120 / 60,
      projectileSpeed: SHOT * 0.7,
      projectileRadius: 13,
      shot: 'breath',
    }),
  },
  sorceress: {
    id: 'sorceress',
    name: 'Sorceress',
    side: 'dark',
    movement: 'teleport',
    range: 3,
    hp: 10,
    arenaSpeed: 196,
    drawScale: 1,
    accent: '#ff8ad4',
    attack: atk({
      kind: 'projectile',
      weapon: 'Lightning',
      damage: 8,
      interval: 80 / 60,
      projectileSpeed: SHOT * 0.9,
      projectileRadius: 5,
      shot: 'lightning',
    }),
  },
};

export interface Placement {
  type: UnitId;
  side: Side;
  x: number;
  y: number;
}

/** Left edge is the Light back rank. Screen top is rank 0. Symmetric with the manual. */
const LIGHT_BACK: UnitId[] = ['valkyrie', 'golem', 'unicorn', 'djinni', 'wizard', 'phoenix', 'unicorn', 'golem', 'valkyrie'];
const LIGHT_FRONT: UnitId[] = ['archer', 'knight', 'knight', 'knight', 'knight', 'knight', 'knight', 'knight', 'archer'];
const DARK_FRONT: UnitId[] = ['manticore', 'goblin', 'goblin', 'goblin', 'goblin', 'goblin', 'goblin', 'goblin', 'manticore'];
const DARK_BACK: UnitId[] = ['banshee', 'troll', 'basilisk', 'shapeshifter', 'sorceress', 'dragon', 'basilisk', 'troll', 'banshee'];

function column(types: UnitId[], x: number, side: Side): Placement[] {
  return types.map((type, y) => ({ type, side, x, y }));
}

export const STARTING_PLACEMENT: Placement[] = [
  ...column(LIGHT_BACK, 0, 'light'),
  ...column(LIGHT_FRONT, 1, 'light'),
  ...column(DARK_FRONT, 7, 'dark'),
  ...column(DARK_BACK, 8, 'dark'),
];

/**
 * L = always light, D = always dark, C = luminance square.
 * 25 light, 25 dark, 31 cycling, matching the manual's map.
 * Power points sit on (4,0), (0,4), (4,4), (8,4), (4,8).
 */
export const BOARD_ROWS = [
  'DLDCCCLDL',
  'LDCLCDCLD',
  'DCLDCLDCL',
  'CLDLCDLDC',
  'LCCCCCCCD',
  'CLDLCDLDC',
  'DCLDCLDCL',
  'LDCLCDCLD',
  'DLDCCCLDL',
] as const;

export type SquareKind = 'light' | 'dark' | 'cycle';

export function squareKind(x: number, y: number): SquareKind {
  const ch = BOARD_ROWS[y]?.[x];
  if (ch === 'L') return 'light';
  if (ch === 'D') return 'dark';
  return 'cycle';
}

export const POWER_POINTS: { x: number; y: number }[] = [
  { x: 4, y: 0 },
  { x: 0, y: 4 },
  { x: 4, y: 4 },
  { x: 8, y: 4 },
  { x: 4, y: 8 },
];

export function isPowerPoint(x: number, y: number): boolean {
  return POWER_POINTS.some((p) => p.x === x && p.y === y);
}

/** Index 0 is white (best for Light). Index 5 is black (best for Dark). */
export const LUMINANCE_NAMES = ['White', 'Light', 'Pale', 'Dim', 'Dark', 'Black'] as const;

export const LIGHT_BONUS = [7, 6, 4, 3, 1, 0];
export const DARK_BONUS = [0, 1, 3, 4, 6, 7];

export function colorBonus(side: Side, level: number): number {
  const table = side === 'light' ? LIGHT_BONUS : DARK_BONUS;
  return table[Math.max(0, Math.min(5, level))] ?? 0;
}

export const RULES = {
  /** Radial stick deflection below this is ignored, then the rest is rescaled to full. */
  deadzone: 0.22,
  /** Every wounded icon, once both sides have taken a turn. */
  timeHeal: 1,
  /** Your icons on a power point, at the end of your turn. Stacks with timeHeal. */
  powerPointHeal: 1,
  /** When the clock runs out, the fuller life bar wins. A tie leaves the defender on the square. */
  combatTimeLimit: 45,
  cursorInitialDelay: 0.2,
  cursorRepeat: 0.12,
  combatResolveDelay: 0.7,
};

export const OBSTACLE_HP = {
  rock: 48,
  bush: 20,
};

export interface ObstacleSpawn {
  /** Center of the obstacle, 0..1 across the arena. */
  x: number;
  y: number;
  w: number;
  h: number;
  kind: 'rock' | 'bush';
}

/** Open lanes through the middle so a fight on a power point is not a maze. */
export const POWER_LAYOUTS: ObstacleSpawn[][] = [
  [
    { x: 0.3, y: 0.22, w: 52, h: 40, kind: 'bush' },
    { x: 0.72, y: 0.2, w: 46, h: 36, kind: 'bush' },
    { x: 0.68, y: 0.8, w: 64, h: 46, kind: 'rock' },
  ],
];

export const ARENA_LAYOUTS: ObstacleSpawn[][] = [
  [
    { x: 0.36, y: 0.5, w: 70, h: 52, kind: 'rock' },
    { x: 0.58, y: 0.28, w: 48, h: 36, kind: 'bush' },
    { x: 0.62, y: 0.7, w: 60, h: 46, kind: 'rock' },
    { x: 0.28, y: 0.74, w: 44, h: 34, kind: 'bush' },
    { x: 0.48, y: 0.18, w: 40, h: 32, kind: 'bush' },
  ],
  [
    { x: 0.34, y: 0.36, w: 66, h: 48, kind: 'rock' },
    { x: 0.36, y: 0.62, w: 50, h: 38, kind: 'bush' },
    { x: 0.55, y: 0.48, w: 58, h: 44, kind: 'rock' },
    { x: 0.7, y: 0.3, w: 42, h: 34, kind: 'bush' },
    { x: 0.68, y: 0.72, w: 64, h: 42, kind: 'rock' },
  ],
  [
    { x: 0.42, y: 0.5, w: 54, h: 40, kind: 'bush' },
    { x: 0.3, y: 0.32, w: 62, h: 48, kind: 'rock' },
    { x: 0.66, y: 0.38, w: 70, h: 50, kind: 'rock' },
    { x: 0.6, y: 0.68, w: 46, h: 34, kind: 'bush' },
    { x: 0.32, y: 0.72, w: 48, h: 36, kind: 'bush' },
  ],
];

export const SPELLS: { name: string; summary: string }[] = [
  { name: 'Teleport', summary: 'Send one of your icons to any square that is not a power point.' },
  { name: 'Heal', summary: 'Restore one wounded icon to full health.' },
  { name: 'Shift Time', summary: 'Reverse the luminance cycle.' },
  { name: 'Exchange', summary: 'Swap two icons on the board.' },
  { name: 'Summon Elemental', summary: 'Call earth, air, fire, or water to fight one enemy, then vanish.' },
  { name: 'Revive', summary: 'Return a slain icon to an empty square beside your mage.' },
  { name: 'Imprison', summary: 'Pin an enemy icon until the cycle reaches your enemy\'s darkest hour.' },
  { name: 'Cease Conjuring', summary: 'Close this menu and take a normal move.' },
];
