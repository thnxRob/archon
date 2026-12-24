import { describe, expect, it } from 'vitest';
import { createGame, updateGame, type GameState } from '../src/game';
import { idleSide, InputController, type FrameInput, type SideInput } from '../src/input';

function settleTravel(game: GameState, input: InputController): void {
  for (let i = 0; i < 90 && game.travel; i++) {
    updateGame(game, 1 / 60, input.poll([], new Set()));
  }
}

function frame(light: Partial<SideInput> = {}, dark: Partial<SideInput> = {}, extra: Partial<FrameInput> = {}): FrameInput {
  return {
    light: { ...idleSide(), ...light },
    dark: { ...idleSide(), ...dark },
    lostLight: false,
    lostDark: false,
    pausePressed: false,
    ...extra,
  };
}

describe('a full turn into a fight', () => {
  it('joins on the keyboard, marches a knight onto the center, and resolves the goblin that takes it', () => {
    const input = new InputController();
    const game = createGame();
    const tap = (codes: string[]) => {
      updateGame(game, 1 / 60, input.poll([], new Set(codes)));
      updateGame(game, 1 / 60, input.poll([], new Set()));
    };

    tap(['KeyW']);
    tap(['ArrowUp']);
    expect(game.phase).toBe('join');
    tap(['Space']);
    expect(game.phase).toBe('strategy');
    expect(game.board.turn).toBe('light');

    tap(['Space']);
    expect(game.selectedId).toBeTruthy();
    tap(['KeyD']);
    tap(['KeyD']);
    tap(['KeyD']);
    expect(game.cursor.light).toEqual({ x: 4, y: 4 });
    tap(['Space']);
    expect(game.travel?.pieceId).toBeTruthy();
    expect(game.board.pieces.find((p) => p.x === 1 && p.y === 4)?.type).toBe('knight');
    settleTravel(game, input);
    expect(game.travel).toBeNull();
    expect(game.board.turn).toBe('dark');
    expect(game.board.pieces.find((p) => p.x === 4 && p.y === 4)?.type).toBe('knight');
    expect(game.board.luminance.level).toBe(3);

    tap(['Enter']);
    tap(['ArrowLeft']);
    tap(['ArrowLeft']);
    tap(['ArrowLeft']);
    expect(game.cursor.dark).toEqual({ x: 4, y: 4 });
    tap(['Enter']);
    expect(game.phase).toBe('strategy');
    expect(game.travel?.to).toEqual({ x: 4, y: 4 });
    settleTravel(game, input);
    expect(game.phase).toBe('combat');
    expect(game.combat?.fighters[0].name).toBe('Goblin');
    expect(game.combat?.fighters[1].name).toBe('Knight');

    for (let i = 0; i < 700 && game.phase === 'combat' && game.combat; i++) {
      const dx = game.combat.fighters[1].x - game.combat.fighters[0].x;
      const dy = game.combat.fighters[1].y - game.combat.fighters[0].y;
      const dist = Math.hypot(dx, dy);
      const close = dist <= 68;
      const press = close && i % 50 === 0;
      const stepX = close ? 0 : Math.sign(dx);
      const stepY = Math.abs(dy) > 8 && !close ? Math.sign(dy) : 0;
      updateGame(
        game,
        1 / 60,
        frame(
          { moveX: stepX === 0 && stepY === 0 ? 0 : -stepX, moveY: -stepY, fireHeld: press, firePressed: press },
          { moveX: stepX, moveY: stepY, fireHeld: press, firePressed: press },
        ),
      );
    }

    expect(game.combat).toBeNull();
    expect(['strategy', 'victory']).toContain(game.phase);
    expect(game.board.pieces.length).toBeLessThan(36);
    expect(game.board.pieces.filter((p) => p.x === 4 && p.y === 4).length).toBeLessThanOrEqual(1);
  });

  it('pauses when a joined pad drops and resumes on the keyboard key', () => {
    const input = new InputController();
    const game = createGame();
    const pads = [
      {
        index: 0,
        id: 'Light Pad',
        mapping: 'standard',
        connected: true,
        axes: [0, 0],
        buttons: Array.from({ length: 16 }, () => ({ pressed: false, value: 0 })),
      },
    ];
    updateGame(game, 1 / 60, input.poll(pads, new Set(['ArrowUp'])));
    updateGame(game, 1 / 60, input.poll(pads, new Set()));
    const pressed = pads.map((pad) => ({
      ...pad,
      buttons: pad.buttons.map((button, index) => (index === 0 ? { pressed: true, value: 1 } : button)),
    }));
    updateGame(game, 1 / 60, input.poll(pressed, new Set()));
    updateGame(game, 1 / 60, input.poll(pads, new Set()));
    updateGame(game, 1 / 60, input.poll(pressed, new Set(['Enter'])));
    updateGame(game, 1 / 60, input.poll(pads, new Set()));
    expect(game.phase).toBe('strategy');

    const dropped = input.poll([], new Set());
    updateGame(game, 1 / 60, dropped);
    expect(game.disconnected.light).toBe(true);
    expect(game.phase).toBe('strategy');

    updateGame(game, 1 / 60, input.poll([], new Set(['KeyD'])));
    expect(game.cursor.light.x).toBe(1);

    updateGame(game, 1 / 60, input.poll([], new Set(['Space'])));
    updateGame(game, 1 / 60, input.poll([], new Set()));
    expect(game.disconnected.light).toBe(false);
    updateGame(game, 1 / 60, input.poll([], new Set(['Space'])));
    updateGame(game, 1 / 60, input.poll([], new Set()));
    expect(game.selectedId).toBeTruthy();
  });
});
