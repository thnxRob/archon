import { describe, expect, it } from 'vitest';
import { InputController, applyDeadzone, eightWay, type PadSnapshot } from '../src/input';

function pad(index: number, axes: number[] = [0, 0], pressed: number[] = []): PadSnapshot {
  return {
    index,
    id: `Pad ${index}`,
    mapping: 'standard',
    connected: true,
    axes,
    buttons: Array.from({ length: 16 }, (_, i) => ({
      pressed: pressed.includes(i),
      value: pressed.includes(i) ? 1 : 0,
    })),
  };
}

describe('sticks', () => {
  it('drops input inside the deadzone and keeps a full tilt', () => {
    expect(applyDeadzone(0.1, 0, 0.22)).toEqual({ x: 0, y: 0 });
    const full = applyDeadzone(1, 0, 0.22);
    expect(full.x).toBeCloseTo(1);
    expect(full.y).toBeCloseTo(0);
    const diag = eightWay(0.8, 0.8);
    expect(diag.x).toBeCloseTo(Math.SQRT1_2);
    expect(diag.y).toBeCloseTo(Math.SQRT1_2);
  });

  it('assigns the first pad to Light and keeps Dark put when Light unplugs', () => {
    const input = new InputController();
    input.poll([pad(0), pad(1)], new Set());
    expect(input.assigner.light).toBe(0);
    expect(input.assigner.dark).toBe(1);

    const lost = input.poll([pad(1)], new Set());
    expect(lost.lostLight).toBe(true);
    expect(input.assigner.light).toBeNull();
    expect(input.assigner.dark).toBe(1);

    input.poll([pad(1), pad(2)], new Set());
    expect(input.assigner.light).toBe(2);
    expect(input.assigner.dark).toBe(1);
  });

  it('reads a keyboard side and a stick, with a one-frame fire edge', () => {
    const input = new InputController();
    let frame = input.poll([], new Set(['KeyD', 'Space']));
    expect(frame.light.moveX).toBeGreaterThan(0.9);
    expect(frame.dark.moveX).toBe(0);
    expect(frame.light.firePressed).toBe(true);
    expect(frame.light.anyPressed).toBe(true);

    frame = input.poll([], new Set(['KeyD', 'Space']));
    expect(frame.light.firePressed).toBe(false);
    expect(frame.light.fireHeld).toBe(true);

    frame = input.poll([], new Set(['ArrowUp']));
    expect(frame.dark.moveY).toBeLessThan(-0.9);
    expect(frame.light.moveX).toBe(0);

    const armed = new InputController();
    armed.poll([pad(0)], new Set());
    frame = armed.poll([pad(0, [0, -1])], new Set(['KeyS']));
    expect(frame.light.moveY).toBeLessThan(-0.9);
    expect(frame.light.padConnected).toBe(true);
  });

  it('treats a face button rising edge as a join press', () => {
    const input = new InputController();
    input.poll([pad(0)], new Set());
    const down = input.poll([pad(0, [0, 0], [0])], new Set());
    expect(down.light.firePressed).toBe(true);
    expect(down.light.anyPressed).toBe(true);
    const held = input.poll([pad(0, [0, 0], [0])], new Set());
    expect(held.light.firePressed).toBe(false);
    expect(held.light.fireHeld).toBe(true);
  });
});
