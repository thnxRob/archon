import {
  POWER_POINTS,
  STARTING_PLACEMENT,
  UNITS,
  colorBonus,
  isPowerPoint,
  squareKind,
  type Side,
  type SquareKind,
  type UnitId,
} from './config';
import { RULES } from './config';

export interface Piece {
  id: string;
  type: UnitId;
  side: Side;
  x: number;
  y: number;
  hp: number;
}

export interface Luminance {
  /** 0 white … 5 black. Cycling squares use this. Fixed squares do not. */
  level: number;
  /** +1 darkens, -1 lightens. The cycle bounces at the ends. */
  direction: 1 | -1;
}

export interface BoardState {
  pieces: Piece[];
  luminance: Luminance;
  turn: Side;
  rounds: number;
  winner: Side | 'draw' | null;
  winReason: 'power' | 'elimination' | 'mutual' | null;
}

export interface FightOutcome {
  attackerAlive: boolean;
  defenderAlive: boolean;
  attackerArenaHp: number;
  defenderArenaHp: number;
  /** Who keeps the contested square. `defender` on a timeout tie. */
  taker: 'attacker' | 'defender' | 'none';
}

const ORTHO: [number, number][] = [
  [1, 0],
  [-1, 0],
  [0, 1],
  [0, -1],
];

export function createBoard(): BoardState {
  const counts: Partial<Record<UnitId, number>> = {};
  const pieces: Piece[] = STARTING_PLACEMENT.map((place) => {
    const n = (counts[place.type] ?? 0) + 1;
    counts[place.type] = n;
    return {
      id: `${place.type}-${n}`,
      type: place.type,
      side: place.side,
      x: place.x,
      y: place.y,
      hp: UNITS[place.type].hp,
    };
  });
  return {
    pieces,
    luminance: { level: 3, direction: 1 },
    turn: 'light',
    rounds: 1,
    winner: null,
    winReason: null,
  };
}

export function pieceAt(state: BoardState, x: number, y: number): Piece | undefined {
  return state.pieces.find((p) => p.x === x && p.y === y);
}

export function pieceById(state: BoardState, id: string): Piece | undefined {
  return state.pieces.find((p) => p.id === id);
}

export function squareLuminance(x: number, y: number, cycleLevel: number): number {
  const kind: SquareKind = squareKind(x, y);
  if (kind === 'light') return 0;
  if (kind === 'dark') return 5;
  return cycleLevel;
}

export function bonusAt(side: Side, x: number, y: number, cycleLevel: number): number {
  return colorBonus(side, squareLuminance(x, y, cycleLevel));
}

export function advanceLuminance(lum: Luminance): void {
  if (lum.direction === 1 && lum.level >= 5) lum.direction = -1;
  else if (lum.direction === -1 && lum.level <= 0) lum.direction = 1;
  lum.level = Math.max(0, Math.min(5, lum.level + lum.direction));
}

export function legalMoves(state: BoardState, pieceId: string): { x: number; y: number }[] {
  const piece = pieceById(state, pieceId);
  if (!piece || piece.side !== state.turn || state.winner) return [];
  const def = UNITS[piece.type];
  if (def.movement === 'ground') return groundMoves(state, piece, def.range);
  return airMoves(state, piece, def.range);
}

function groundMoves(state: BoardState, piece: Piece, range: number): { x: number; y: number }[] {
  const results: { x: number; y: number }[] = [];
  const seen = new Set<string>([`${piece.x},${piece.y}`]);
  const queue: { x: number; y: number; d: number }[] = [{ x: piece.x, y: piece.y, d: 0 }];
  while (queue.length > 0) {
    const cur = queue.shift();
    if (!cur || cur.d === range) continue;
    for (const [dx, dy] of ORTHO) {
      const x = cur.x + dx;
      const y = cur.y + dy;
      if (x < 0 || y < 0 || x > 8 || y > 8) continue;
      const key = `${x},${y}`;
      if (seen.has(key)) continue;
      const occ = pieceAt(state, x, y);
      if (occ && occ.side === piece.side) continue;
      seen.add(key);
      results.push({ x, y });
      if (!occ) queue.push({ x, y, d: cur.d + 1 });
    }
  }
  return results;
}

function airMoves(state: BoardState, piece: Piece, range: number): { x: number; y: number }[] {
  const results: { x: number; y: number }[] = [];
  for (let y = 0; y < 9; y++) {
    for (let x = 0; x < 9; x++) {
      if (x === piece.x && y === piece.y) continue;
      const dist = Math.max(Math.abs(x - piece.x), Math.abs(y - piece.y));
      if (dist > range) continue;
      const occ = pieceAt(state, x, y);
      if (occ && occ.side === piece.side) continue;
      results.push({ x, y });
    }
  }
  return results;
}

/** Empty destinations are occupied immediately. An enemy square starts a fight instead. */
export function tryMove(state: BoardState, pieceId: string, x: number, y: number): { ok: boolean; defenderId?: string } {
  const moves = legalMoves(state, pieceId);
  if (!moves.some((m) => m.x === x && m.y === y)) return { ok: false };
  const occ = pieceAt(state, x, y);
  if (occ) return { ok: true, defenderId: occ.id };
  const piece = pieceById(state, pieceId);
  if (!piece) return { ok: false };
  piece.x = x;
  piece.y = y;
  return { ok: true };
}

export function applyFight(
  state: BoardState,
  attackerId: string,
  defenderId: string,
  from: { x: number; y: number },
  to: { x: number; y: number },
  outcome: FightOutcome,
): void {
  const attacker = pieceById(state, attackerId);
  const defender = pieceById(state, defenderId);
  if (!attacker || !defender) return;
  const keep = new Set<string>();

  if (outcome.attackerAlive) {
    persist(attacker, outcome.attackerArenaHp);
    if (outcome.taker === 'attacker') {
      attacker.x = to.x;
      attacker.y = to.y;
    } else {
      attacker.x = from.x;
      attacker.y = from.y;
    }
    keep.add(attacker.id);
  }
  if (outcome.defenderAlive && outcome.taker !== 'attacker') {
    persist(defender, outcome.defenderArenaHp);
    defender.x = to.x;
    defender.y = to.y;
    keep.add(defender.id);
  }

  state.pieces = state.pieces.filter((p) => {
    if (p.id === attackerId) return keep.has(attackerId);
    if (p.id === defenderId) return keep.has(defenderId);
    return true;
  });
}

function persist(piece: Piece, arenaHp: number): void {
  if (piece.type === 'shapeshifter') {
    piece.hp = UNITS.shapeshifter.hp;
    return;
  }
  piece.hp = Math.max(1, Math.min(piece.hp, arenaHp));
}

export function powerPointsHeld(state: BoardState, side: Side): number {
  let n = 0;
  for (const pp of POWER_POINTS) {
    const piece = pieceAt(state, pp.x, pp.y);
    if (piece?.side === side) n += 1;
  }
  return n;
}

export function checkVictory(state: BoardState): void {
  if (state.winner) return;
  const light = state.pieces.filter((p) => p.side === 'light').length;
  const dark = state.pieces.filter((p) => p.side === 'dark').length;
  if (light === 0 && dark === 0) {
    state.winner = 'draw';
    state.winReason = 'mutual';
    return;
  }
  if (light === 0) {
    state.winner = 'dark';
    state.winReason = 'elimination';
    return;
  }
  if (dark === 0) {
    state.winner = 'light';
    state.winReason = 'elimination';
    return;
  }
  if (powerPointsHeld(state, 'light') === POWER_POINTS.length) {
    state.winner = 'light';
    state.winReason = 'power';
    return;
  }
  if (powerPointsHeld(state, 'dark') === POWER_POINTS.length) {
    state.winner = 'dark';
    state.winReason = 'power';
  }
}

/** Heal, pass the turn, and after Dark's move advance the luminance cycle. */
export function completeTurn(state: BoardState): void {
  if (state.winner) return;
  const side = state.turn;
  for (const piece of state.pieces) {
    if (piece.side !== side || !isPowerPoint(piece.x, piece.y)) continue;
    piece.hp = Math.min(UNITS[piece.type].hp, piece.hp + RULES.powerPointHeal);
  }
  if (side === 'dark') {
    for (const piece of state.pieces) {
      piece.hp = Math.min(UNITS[piece.type].hp, piece.hp + RULES.timeHeal);
    }
    advanceLuminance(state.luminance);
    state.rounds += 1;
  }
  state.turn = side === 'light' ? 'dark' : 'light';
  checkVictory(state);
}
