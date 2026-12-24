import { sheetSources } from './sheets';

const FILES = [
  'tile-light',
  'tile-dark',
  'arena-bg',
  'phoenix',
  'knight',
  'golem',
  'dragon',
  'troll',
  'wizard',
  'unicorn',
  'djinni',
  'valkyrie',
  'archer',
  'sorceress',
  'shapeshifter',
  'manticore',
  'banshee',
  'basilisk',
  'goblin',
  'rock',
  'bush',
] as const;

const SPRITES = new Set<string>([
  'phoenix',
  'knight',
  'golem',
  'dragon',
  'troll',
  'wizard',
  'unicorn',
  'djinni',
  'valkyrie',
  'archer',
  'sorceress',
  'shapeshifter',
  'manticore',
  'banshee',
  'basilisk',
  'goblin',
]);

export type PaintedAsset = (typeof FILES)[number];

const images = new Map<PaintedAsset, HTMLImageElement>();
const sheets = new Map<string, HTMLImageElement>();
let started = false;

function assetUrl(name: string): string {
  const base = import.meta.env.BASE_URL || './';
  return `${base}assets/${name}.png`;
}

function loadImage(name: string): HTMLImageElement {
  const image = new Image();
  image.decoding = 'async';
  image.src = assetUrl(name);
  return image;
}

function decoded(image: HTMLImageElement | undefined): HTMLImageElement | null {
  if (!image || !image.complete || image.naturalWidth === 0) return null;
  return image;
}

/** Begin loading painted art. Safe to call more than once, and a no-op outside the browser. */
export function loadPaintedAssets(): void {
  if (started || typeof Image === 'undefined') return;
  started = true;
  for (const name of FILES) images.set(name, loadImage(name));
  for (const name of sheetSources()) sheets.set(name, loadImage(name));
}

/** The decoded image, or null while it is missing, still loading, or failed. */
export function paintedImage(name: PaintedAsset): HTMLImageElement | null {
  return decoded(images.get(name));
}

/** The decoded sprite sheet, or null while it is missing, still loading, or failed. */
export function sheetImage(src: string): HTMLImageElement | null {
  return decoded(sheets.get(src));
}

export function paintedAssetsReady(): boolean {
  if (typeof Image === 'undefined') return false;
  return FILES.every((name) => paintedImage(name) !== null) && sheetSources().every((name) => sheetImage(name) !== null);
}

export function spriteFor(glyph: string): HTMLImageElement | null {
  if (!SPRITES.has(glyph)) return null;
  return paintedImage(glyph as PaintedAsset);
}
