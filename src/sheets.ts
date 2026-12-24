import type { UnitId } from './config';

/**
 * Animated sprite sheets. To add another unit, drop `<name>-sheet.png` into
 * `public/assets/` and add one entry here. Units without an entry keep their
 * static painted sprite.
 */
export interface SpriteSheetDef {
  /** File stem under `assets/`, loaded as `./assets/<src>.png`. */
  src: string;
  frames: number;
  frameWidth: number;
  frameHeight: number;
  fps: number;
  /** When true, the loop keeps playing even if the unit is standing still. */
  loopWhileIdle: boolean;
  /** Optional multiplier so a sheet can match the old painted sprite size. */
  drawScale?: number;
}

export const SPRITE_SHEETS: Partial<Record<UnitId, SpriteSheetDef>> = {
  phoenix: {
    src: 'phoenix-sheet',
    frames: 8,
    frameWidth: 256,
    frameHeight: 256,
    fps: 10,
    loopWhileIdle: true,
    drawScale: 1.16,
  },
  golem: {
    src: 'golem-sheet',
    frames: 8,
    frameWidth: 256,
    frameHeight: 256,
    fps: 8,
    loopWhileIdle: false,
  },
};

export function spriteSheet(glyph: string): SpriteSheetDef | null {
  return SPRITE_SHEETS[glyph as UnitId] ?? null;
}

export function sheetSources(): string[] {
  return Object.values(SPRITE_SHEETS).map((sheet) => sheet.src);
}

/**
 * Frame to draw. Idle units with `loopWhileIdle: false` rest on frame 0.
 * `clock` is seconds of playback time for that unit.
 */
export function sheetFrameIndex(def: SpriteSheetDef, clock: number, playing: boolean): number {
  if (!playing || def.frames <= 0 || def.fps <= 0) return 0;
  const frame = Math.floor(clock * def.fps) % def.frames;
  return frame < 0 ? 0 : frame;
}

/** Playback rate for a moving stride. Idle loopers always run at 1. */
export function sheetPlaybackRate(def: SpriteSheetDef, pace: number, speed: number): number {
  if (def.loopWhileIdle) return 1;
  const ratio = speed > 0 ? Math.max(0, Math.min(1, pace / speed)) : 0;
  return 0.72 + 0.28 * ratio;
}
