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

function sheet(src: string, fps: number, loopWhileIdle: boolean, drawScale?: number): SpriteSheetDef {
  return { src, frames: 8, frameWidth: 256, frameHeight: 256, fps, loopWhileIdle, drawScale };
}

export const SPRITE_SHEETS: Record<UnitId, SpriteSheetDef> = {
  phoenix: sheet('phoenix-sheet', 10, true, 1.16),
  valkyrie: sheet('valkyrie-sheet', 10, true),
  dragon: sheet('dragon-sheet', 8, true),
  manticore: sheet('manticore-sheet', 8, true),
  djinni: sheet('djinni-sheet', 6, true),
  banshee: sheet('banshee-sheet', 8, true),
  wizard: sheet('wizard-sheet', 8, true),
  sorceress: sheet('sorceress-sheet', 8, true),
  shapeshifter: sheet('shapeshifter-sheet', 6, true),
  golem: sheet('golem-sheet', 8, false),
  troll: sheet('troll-sheet', 8, false),
  knight: sheet('knight-sheet', 10, false),
  unicorn: sheet('unicorn-sheet', 10, false),
  archer: sheet('archer-sheet', 10, false),
  basilisk: sheet('basilisk-sheet', 8, false),
  goblin: sheet('goblin-sheet', 12, false),
};

export function spriteSheet(glyph: string): SpriteSheetDef | null {
  return SPRITE_SHEETS[glyph as UnitId] ?? null;
}

export function sheetSources(): string[] {
  return Object.values(SPRITE_SHEETS).map((entry) => entry.src);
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
