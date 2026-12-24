import { describe, expect, it } from 'vitest';
import { BOARD_ROWS, POWER_POINTS, UNITS, isPowerPoint, squareKind } from '../src/config';
import {
  applyFight,
  checkVictory,
  completeTurn,
  createBoard,
  legalMoves,
  tryMove,
  type BoardState,
  type Piece,
} from '../src/board';

function bare(pieces: Piece[], turn: BoardState['turn'] = 'light'): BoardState {
  return {
    pieces,
    luminance: { level: 3, direction: 1 },
    turn,
    rounds: 1,
    winner: null,
    winReason: null,
  };
}

describe('board', () => {
  it('opens with the original armies and the manual square map', () => {
    const board = createBoard();
    expect(board.pieces.filter((p) => p.side === 'light')).toHaveLength(18);
    expect(board.pieces.filter((p) => p.side === 'dark')).toHaveLength(18);
    expect(new Set(board.pieces.map((p) => p.id)).size).toBe(36);
    expect(board.pieces.find((p) => p.x === 0 && p.y === 4)?.type).toBe('wizard');
    expect(board.pieces.find((p) => p.x === 8 && p.y === 4)?.type).toBe('sorceress');
    expect(board.pieces.filter((p) => p.type === 'knight')).toHaveLength(7);
    expect(board.pieces.filter((p) => p.type === 'goblin')).toHaveLength(7);
    expect(board.luminance).toEqual({ level: 3, direction: 1 });

    let light = 0;
    let dark = 0;
    let cycle = 0;
    for (let y = 0; y < 9; y++) {
      expect(BOARD_ROWS[y]).toHaveLength(9);
      for (let x = 0; x < 9; x++) {
        const kind = squareKind(x, y);
        if (kind === 'light') light += 1;
        else if (kind === 'dark') dark += 1;
        else cycle += 1;
      }
    }
    expect(light).toBe(25);
    expect(dark).toBe(25);
    expect(cycle).toBe(31);
    expect(squareKind(0, 4)).toBe('light');
    expect(squareKind(8, 4)).toBe('dark');
    expect(POWER_POINTS).toHaveLength(5);
    for (const point of POWER_POINTS) expect(isPowerPoint(point.x, point.y)).toBe(true);
  });

  it('walks around pieces and lets flyers pass and move diagonally', () => {
    const blocked = bare([
      { id: 'a', type: 'knight', side: 'light', x: 4, y: 4, hp: 5 },
      { id: 'f', type: 'archer', side: 'light', x: 5, y: 4, hp: 5 },
      { id: 'e', type: 'goblin', side: 'dark', x: 6, y: 4, hp: 5 },
    ]);
    const knightMoves = legalMoves(blocked, 'a');
    expect(knightMoves.some((m) => m.x === 6 && m.y === 4)).toBe(false);
    expect(knightMoves.some((m) => m.x === 5 && m.y === 4)).toBe(false);
    expect(knightMoves.some((m) => m.x === 4 && m.y === 7)).toBe(true);

    const open = createBoard();
    const centerKnight = open.pieces.find((p) => p.x === 1 && p.y === 4);
    expect(centerKnight?.type).toBe('knight');
    const opening = legalMoves(open, centerKnight?.id ?? '');
    expect(opening.some((m) => m.x === 4 && m.y === 4)).toBe(true);
    expect(opening.some((m) => m.x === 5 && m.y === 4)).toBe(false);

    const sky = bare([
      { id: 'v', type: 'valkyrie', side: 'light', x: 4, y: 4, hp: 8 },
      { id: 'f', type: 'knight', side: 'light', x: 5, y: 4, hp: 5 },
      { id: 'w', type: 'wizard', side: 'light', x: 0, y: 0, hp: 10 },
    ]);
    const flown = legalMoves(sky, 'v');
    expect(flown.some((m) => m.x === 7 && m.y === 7)).toBe(true);
    expect(flown.some((m) => m.x === 8 && m.y === 8)).toBe(false);
    expect(flown.some((m) => m.x === 7 && m.y === 4)).toBe(true);
    expect(flown.some((m) => m.x === 5 && m.y === 4)).toBe(false);

    sky.pieces = sky.pieces.filter((p) => p.id === 'w');
    sky.turn = 'light';
    const tele = legalMoves(sky, 'w');
    expect(tele.some((m) => m.x === 2 && m.y === 2)).toBe(true);
    expect(tele.some((m) => m.x === 4 && m.y === 0)).toBe(false);
  });

  it('does not relocate an attacker until the fight is resolved', () => {
    const board = createBoard();
    const knight = board.pieces.find((p) => p.x === 1 && p.y === 4);
    const goblin = board.pieces.find((p) => p.type === 'goblin');
    expect(knight && goblin).toBeTruthy();
    if (!knight || !goblin) return;
    goblin.x = 2;
    goblin.y = 4;
    const result = tryMove(board, knight.id, 2, 4);
    expect(result).toEqual({ ok: true, defenderId: goblin.id });
    expect(knight.x).toBe(1);
  });

  it('heals on power points, then heals everyone and advances luminance after a full round', () => {
    const board = createBoard();
    const wizard = board.pieces.find((p) => p.type === 'wizard');
    const sorceress = board.pieces.find((p) => p.type === 'sorceress');
    const goblin = board.pieces.find((p) => p.x === 7 && p.y === 4);
    expect(wizard && sorceress && goblin).toBeTruthy();
    if (!wizard || !sorceress || !goblin) return;
    wizard.hp = 4;
    sorceress.hp = 6;
    goblin.hp = 3;

    completeTurn(board);
    expect(wizard.hp).toBe(5);
    expect(sorceress.hp).toBe(6);
    expect(board.luminance.level).toBe(3);
    expect(board.turn).toBe('dark');

    completeTurn(board);
    expect(sorceress.hp).toBe(8);
    expect(wizard.hp).toBe(6);
    expect(goblin.hp).toBe(4);
    expect(board.luminance.level).toBe(4);
    expect(board.turn).toBe('light');

    completeTurn(board);
    completeTurn(board);
    completeTurn(board);
    completeTurn(board);
    expect(board.luminance.level).toBe(4);
    expect(board.luminance.direction).toBe(-1);
  });

  it('keeps only the wound that exceeds the square bonus, and a shapeshifter never keeps one', () => {
    const board = bare([
      { id: 'k', type: 'knight', side: 'light', x: 1, y: 1, hp: 5 },
      { id: 'g', type: 'goblin', side: 'dark', x: 2, y: 1, hp: 5 },
    ]);
    applyFight(board, 'k', 'g', { x: 1, y: 1 }, { x: 2, y: 1 }, {
      attackerAlive: true,
      defenderAlive: false,
      attackerArenaHp: 8,
      defenderArenaHp: 0,
      taker: 'attacker',
    });
    expect(board.pieces.map((p) => p.id)).toEqual(['k']);
    expect(board.pieces[0]?.hp).toBe(5);
    expect(board.pieces[0]?.x).toBe(2);

    const wounded = bare([
      { id: 'k', type: 'knight', side: 'light', x: 0, y: 0, hp: 5 },
      { id: 'g', type: 'goblin', side: 'dark', x: 1, y: 0, hp: 5 },
    ]);
    applyFight(wounded, 'k', 'g', { x: 0, y: 0 }, { x: 1, y: 0 }, {
      attackerAlive: true,
      defenderAlive: true,
      attackerArenaHp: 3,
      defenderArenaHp: 4,
      taker: 'defender',
    });
    expect(wounded.pieces.find((p) => p.id === 'k')).toMatchObject({ hp: 3, x: 0, y: 0 });
    expect(wounded.pieces.find((p) => p.id === 'g')).toMatchObject({ hp: 4, x: 1, y: 0 });

    const mirror = bare([
      { id: 's', type: 'shapeshifter', side: 'dark', x: 3, y: 3, hp: 10 },
      { id: 'k', type: 'knight', side: 'light', x: 4, y: 3, hp: 5 },
    ]);
    applyFight(mirror, 's', 'k', { x: 3, y: 3 }, { x: 4, y: 3 }, {
      attackerAlive: true,
      defenderAlive: false,
      attackerArenaHp: 2,
      defenderArenaHp: 0,
      taker: 'attacker',
    });
    expect(mirror.pieces.find((p) => p.id === 's')?.hp).toBe(UNITS.shapeshifter.hp);
  });

  it('wins by holding every power point or by wiping the enemy out', () => {
    const wiped = createBoard();
    wiped.pieces = wiped.pieces.filter((p) => p.side === 'light');
    checkVictory(wiped);
    expect(wiped.winner).toBe('light');
    expect(wiped.winReason).toBe('elimination');

    const held = createBoard();
    held.pieces = held.pieces.filter((p) => !POWER_POINTS.some((point) => point.x === p.x && point.y === p.y));
    POWER_POINTS.forEach((point, index) => {
      held.pieces.push({ id: `cap-${index}`, type: 'knight', side: 'light', x: point.x, y: point.y, hp: 5 });
    });
    checkVictory(held);
    expect(held.winner).toBe('light');
    expect(held.winReason).toBe('power');
  });
});
