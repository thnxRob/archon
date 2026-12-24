import { describe, expect, it } from 'vitest';
import { createCombat, stepCombat, type CombatStick } from '../src/combat';
import { UNITS } from '../src/config';
import { SPRITE_SHEETS, sheetFrameIndex, sheetPlaybackRate, spriteSheet } from '../src/sheets';
import type { Piece } from '../src/board';

const idle: CombatStick = { moveX: 0, moveY: 0, fireHeld: false, firePressed: false };

function piece(partial: Partial<Piece> & Pick<Piece, 'id' | 'type' | 'side'>): Piece {
  return {
    x: 0,
    y: 0,
    hp: UNITS[partial.type].hp,
    ...partial,
  };
}

describe('sprite sheets', () => {
  it('describes the phoenix and golem loops', () => {
    expect(SPRITE_SHEETS.phoenix).toMatchObject({ src: 'phoenix-sheet', frames: 8, fps: 10, loopWhileIdle: true });
    expect(SPRITE_SHEETS.golem).toMatchObject({ src: 'golem-sheet', frames: 8, fps: 8, loopWhileIdle: false });
    expect(spriteSheet('knight')).toBeNull();
  });

  it('loops the phoenix while idle and rests the golem on frame 0', () => {
    const phoenix = SPRITE_SHEETS.phoenix!;
    const golem = SPRITE_SHEETS.golem!;
    expect(sheetFrameIndex(phoenix, 0, true)).toBe(0);
    expect(sheetFrameIndex(phoenix, 0.1, true)).toBe(1);
    expect(sheetFrameIndex(phoenix, 0.8, true)).toBe(0);
    expect(sheetFrameIndex(golem, 1.5, false)).toBe(0);
    expect(sheetFrameIndex(golem, 0.125, true)).toBe(1);
  });

  it('scales a stride gently with movement speed', () => {
    const golem = SPRITE_SHEETS.golem!;
    expect(sheetPlaybackRate(golem, UNITS.golem.arenaSpeed, UNITS.golem.arenaSpeed)).toBe(1);
    expect(sheetPlaybackRate(golem, UNITS.golem.arenaSpeed * 0.5, UNITS.golem.arenaSpeed)).toBeCloseTo(0.86);
    expect(sheetPlaybackRate(SPRITE_SHEETS.phoenix!, 0, UNITS.phoenix.arenaSpeed)).toBe(1);
  });

  it('advances the phoenix while aiming and settles the golem when it stops', () => {
    const phoenix = piece({ id: 'p', type: 'phoenix', side: 'light' });
    const golem = piece({ id: 'g', type: 'golem', side: 'dark' });
    const fight = createCombat(phoenix, golem, 0, 2, 2);
    const aim: CombatStick = { moveX: 1, moveY: 0, fireHeld: true, firePressed: false };
    const walk: CombatStick = { moveX: 1, moveY: 0, fireHeld: false, firePressed: false };
    for (let i = 0; i < 20; i++) stepCombat(fight, aim, walk, 1 / 60);
    expect(fight.fighters[0].sheetClock).toBeGreaterThan(0.2);
    expect(fight.fighters[1].sheetClock).toBeGreaterThan(0.1);
    for (let i = 0; i < 30; i++) stepCombat(fight, idle, idle, 1 / 60);
    expect(fight.fighters[0].sheetClock).toBeGreaterThan(0.5);
    expect(fight.fighters[1].sheetClock).toBe(0);
  });
});
