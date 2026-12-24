import { RULES, UNITS, type Side, type UnitId } from './config';
import {
  applyFight,
  checkVictory,
  completeTurn,
  createBoard,
  legalMoves,
  pieceAt,
  pieceById,
  tryMove,
  type BoardState,
  type FightOutcome,
  type Piece,
} from './board';
import { createCombat, stepCombat, type CombatState, type CombatStick } from './combat';
import { type FrameInput, type SideInput } from './input';

export interface GameState {
  phase: 'join' | 'strategy' | 'combat' | 'victory';
  board: BoardState;
  join: { light: boolean; dark: boolean };
  cursor: Record<Side, { x: number; y: number }>;
  selectedId: string | null;
  combat: CombatState | null;
  fight: {
    attackerId: string;
    defenderId: string;
    from: { x: number; y: number };
    to: { x: number; y: number };
  } | null;
  disconnected: { light: boolean; dark: boolean };
  manualPause: boolean;
  spellMenu: boolean;
  banner: { text: string; timer: number } | null;
  time: number;
  /** Dev-only freeze so a screenshot can hold a combat frame. */
  debugHold: boolean;
  cursorState: { x: number; y: number; timer: number; repeating: boolean };
}

export function createGame(): GameState {
  return {
    phase: 'join',
    board: createBoard(),
    join: { light: false, dark: false },
    cursor: {
      light: { x: 1, y: 4 },
      dark: { x: 7, y: 4 },
    },
    selectedId: null,
    combat: null,
    fight: null,
    disconnected: { light: false, dark: false },
    manualPause: false,
    spellMenu: false,
    banner: null,
    time: 0,
    debugHold: false,
    cursorState: { x: 0, y: 0, timer: 0, repeating: false },
  };
}

function stickOf(input: SideInput): CombatStick {
  return {
    moveX: input.moveX,
    moveY: input.moveY,
    fireHeld: input.fireHeld,
    firePressed: input.firePressed,
  };
}

function dirSign(v: number): number {
  if (v > 0.4) return 1;
  if (v < -0.4) return -1;
  return 0;
}

export function updateGame(game: GameState, rawDt: number, frame: FrameInput): void {
  if (game.debugHold) return;
  const dt = Math.max(0, Math.min(0.05, rawDt));
  game.time += dt;
  if (game.banner) {
    game.banner.timer -= dt;
    if (game.banner.timer <= 0) game.banner = null;
  }

  if (game.phase !== 'join' && game.phase !== 'victory') {
    if (frame.lostLight) game.disconnected.light = true;
    if (frame.lostDark) game.disconnected.dark = true;
    if (frame.light.padConnected) game.disconnected.light = false;
    if (frame.dark.padConnected) game.disconnected.dark = false;
  }

  let acknowledged = false;
  if (game.disconnected.light && frame.light.firePressed) {
    game.disconnected.light = false;
    acknowledged = true;
  }
  if (game.disconnected.dark && frame.dark.firePressed) {
    game.disconnected.dark = false;
    acknowledged = true;
  }
  if (game.disconnected.light || game.disconnected.dark) return;
  if (acknowledged) return;

  if (frame.pausePressed && game.phase !== 'join') {
    game.manualPause = !game.manualPause;
  }
  if (game.manualPause && game.phase !== 'victory') return;

  if (game.phase === 'join') {
    updateJoin(game, frame);
    return;
  }
  if (game.phase === 'victory') {
    if (frame.light.firePressed || frame.dark.firePressed) restart(game);
    return;
  }
  if (game.phase === 'combat') {
    updateCombat(game, dt, frame);
    return;
  }
  updateStrategy(game, dt, frame);
}

function updateJoin(game: GameState, frame: FrameInput): void {
  const lightJust = !game.join.light && frame.light.anyPressed;
  const darkJust = !game.join.dark && frame.dark.anyPressed;
  if (lightJust) game.join.light = true;
  if (darkJust) game.join.dark = true;
  const start = frame.light.firePressed || frame.dark.firePressed;
  if (game.join.light && game.join.dark && start && !lightJust && !darkJust) {
    game.phase = 'strategy';
    game.banner = { text: 'Light moves first.', timer: 1.8 };
  }
}

function restart(game: GameState): void {
  const join = { ...game.join };
  const next = createGame();
  next.join = join;
  next.phase = 'strategy';
  next.banner = { text: 'Light moves first.', timer: 1.8 };
  Object.assign(game, next);
}

function updateStrategy(game: GameState, dt: number, frame: FrameInput): void {
  const side = game.board.turn;
  const input = frame[side];
  if (game.spellMenu) {
    if (input.cancelPressed || input.spellPressed || input.firePressed) game.spellMenu = false;
    return;
  }
  if (input.spellPressed) {
    game.spellMenu = true;
    return;
  }
  stepCursor(game, dt, input, side);
  if (input.cancelPressed) {
    game.selectedId = null;
    return;
  }
  if (!input.firePressed) return;

  const cursor = game.cursor[side];
  const under = pieceAt(game.board, cursor.x, cursor.y);
  if (!game.selectedId) {
    if (!under || under.side !== side) return;
    if (legalMoves(game.board, under.id).length === 0) {
      game.banner = { text: `${UNITS[under.type].name} has no path.`, timer: 1.3 };
      return;
    }
    game.selectedId = under.id;
    return;
  }

  const selected = pieceById(game.board, game.selectedId);
  if (!selected) {
    game.selectedId = null;
    return;
  }
  const moves = legalMoves(game.board, selected.id);
  const dest = moves.find((m) => m.x === cursor.x && m.y === cursor.y);
  if (!dest) {
    if (under && under.side === side && under.id !== selected.id && legalMoves(game.board, under.id).length > 0) {
      game.selectedId = under.id;
    }
    return;
  }
  const from = { x: selected.x, y: selected.y };
  const result = tryMove(game.board, selected.id, dest.x, dest.y);
  if (!result.ok) return;
  if (result.defenderId) {
    const defender = pieceById(game.board, result.defenderId);
    if (!defender) return;
    game.fight = { attackerId: selected.id, defenderId: defender.id, from, to: dest };
    game.combat = createCombat(selected, defender, game.board.luminance.level, dest.x, dest.y);
    game.phase = 'combat';
    game.selectedId = null;
    game.spellMenu = false;
    return;
  }
  finishTurn(game, `${UNITS[selected.type].name} moves.`);
}

function stepCursor(game: GameState, dt: number, input: SideInput, side: Side): void {
  const dx = dirSign(input.moveX);
  const dy = dirSign(input.moveY);
  const memory = game.cursorState;
  if (dx === 0 && dy === 0) {
    memory.x = 0;
    memory.y = 0;
    memory.timer = 0;
    memory.repeating = false;
    return;
  }
  if (dx !== memory.x || dy !== memory.y) {
    memory.x = dx;
    memory.y = dy;
    memory.timer = 0;
    memory.repeating = false;
    nudge(game, side, dx, dy);
    return;
  }
  memory.timer += dt;
  const limit = memory.repeating ? RULES.cursorRepeat : RULES.cursorInitialDelay;
  if (memory.timer >= limit) {
    memory.timer = 0;
    memory.repeating = true;
    nudge(game, side, dx, dy);
  }
}

function nudge(game: GameState, side: Side, dx: number, dy: number): void {
  const cursor = game.cursor[side];
  cursor.x = Math.max(0, Math.min(8, cursor.x + dx));
  cursor.y = Math.max(0, Math.min(8, cursor.y + dy));
}

function updateCombat(game: GameState, dt: number, frame: FrameInput): void {
  const combat = game.combat;
  const fight = game.fight;
  if (!combat || !fight) {
    game.phase = 'strategy';
    return;
  }
  if (!combat.finished) {
    const attacker = pieceById(game.board, fight.attackerId);
    const defender = pieceById(game.board, fight.defenderId);
    const aSide: Side = attacker?.side ?? 'light';
    const dSide: Side = defender?.side ?? 'dark';
    let left = dt;
    let first = true;
    while (left > 0 && !combat.finished) {
      const step = Math.min(1 / 60, left);
      const a = stickOf(frame[aSide]);
      const d = stickOf(frame[dSide]);
      if (!first) {
        a.firePressed = false;
        d.firePressed = false;
      }
      first = false;
      stepCombat(combat, a, d, step);
      left -= step;
    }
  }
  if (!combat.finished) return;
  const outcome = outcomeFrom(combat);
  applyFight(game.board, fight.attackerId, fight.defenderId, fight.from, fight.to, outcome);
  const text = fightBanner(combat);
  game.combat = null;
  game.fight = null;
  finishTurn(game, text);
}

function outcomeFrom(combat: CombatState): FightOutcome {
  const attacker = combat.fighters[0];
  const defender = combat.fighters[1];
  if (combat.reason === 'timeout') {
    if (combat.winner === 'attacker') {
      return { attackerAlive: true, defenderAlive: false, attackerArenaHp: attacker.hp, defenderArenaHp: 0, taker: 'attacker' };
    }
    if (combat.winner === 'defender') {
      return { attackerAlive: false, defenderAlive: true, attackerArenaHp: 0, defenderArenaHp: defender.hp, taker: 'defender' };
    }
    return {
      attackerAlive: true,
      defenderAlive: true,
      attackerArenaHp: attacker.hp,
      defenderArenaHp: defender.hp,
      taker: 'defender',
    };
  }
  if (attacker.alive && !defender.alive) {
    return { attackerAlive: true, defenderAlive: false, attackerArenaHp: attacker.hp, defenderArenaHp: 0, taker: 'attacker' };
  }
  if (!attacker.alive && defender.alive) {
    return { attackerAlive: false, defenderAlive: true, attackerArenaHp: 0, defenderArenaHp: defender.hp, taker: 'defender' };
  }
  return { attackerAlive: false, defenderAlive: false, attackerArenaHp: 0, defenderArenaHp: 0, taker: 'none' };
}

function fightBanner(combat: CombatState): string {
  const a = combat.fighters[0].name;
  const d = combat.fighters[1].name;
  if (combat.reason === 'timeout' && combat.winner === 'draw') return 'Time expires — the defender holds.';
  if (combat.reason === 'timeout' && combat.winner === 'attacker') return `Time expires — ${a} takes the square.`;
  if (combat.reason === 'timeout' && combat.winner === 'defender') return `Time expires — ${d} holds the square.`;
  if (combat.winner === 'draw') return 'Both icons fall.';
  if (combat.winner === 'attacker') return `${a} defeats ${d}.`;
  return `${d} defeats ${a}.`;
}

function finishTurn(game: GameState, text: string): void {
  game.selectedId = null;
  game.spellMenu = false;
  checkVictory(game.board);
  if (!game.board.winner) completeTurn(game.board);
  game.banner = { text, timer: 2.1 };
  game.phase = game.board.winner ? 'victory' : 'strategy';
}

export function mageAlive(board: BoardState, side: Side): boolean {
  const type: UnitId = side === 'light' ? 'wizard' : 'sorceress';
  return board.pieces.some((piece) => piece.side === side && piece.type === type);
}

/** Open a live fight between two icon types. Used by the dev screenshot hook. */
export function loadMatchup(game: GameState, lightType: UnitId, darkType: UnitId): void {
  const light = game.board.pieces.find((piece) => piece.type === lightType);
  const dark = game.board.pieces.find((piece) => piece.type === darkType);
  if (!light || !dark) return;
  game.phase = 'combat';
  game.join.light = true;
  game.join.dark = true;
  game.manualPause = false;
  game.spellMenu = false;
  game.debugHold = false;
  game.fight = {
    attackerId: light.id,
    defenderId: dark.id,
    from: { x: light.x, y: light.y },
    to: { x: 4, y: 2 },
  };
  game.combat = createCombat(light, dark, game.board.luminance.level, 4, 2);
}

/** A still combat frame: the Wizard has a fireball in the air, with rocks and bushes on the floor. */
export function loadShowcaseCombat(game: GameState): void {
  const light = game.board.pieces.find((piece) => piece.type === 'wizard');
  const dark = game.board.pieces.find((piece) => piece.type === 'sorceress');
  if (!light || !dark) return;
  game.phase = 'combat';
  game.join.light = true;
  game.join.dark = true;
  game.manualPause = false;
  game.spellMenu = false;
  game.fight = {
    attackerId: light.id,
    defenderId: dark.id,
    from: { x: light.x, y: light.y },
    to: { x: 4, y: 2 },
  };
  game.combat = createCombat(light, dark, game.board.luminance.level, 4, 2);
  const idle: CombatStick = { moveX: 0, moveY: 0, fireHeld: false, firePressed: false };
  for (let i = 0; i < 28; i++) {
    stepCombat(
      game.combat,
      { moveX: 0, moveY: 0, fireHeld: i < 8, firePressed: i === 0 },
      idle,
      1 / 60,
    );
  }
  game.debugHold = true;
}

export function pieceUnderCursor(game: GameState): Piece | null {
  if (game.phase !== 'strategy' && game.phase !== 'victory') return null;
  const side = game.board.turn;
  const cursor = game.cursor[side];
  return pieceAt(game.board, cursor.x, cursor.y) ?? null;
}
