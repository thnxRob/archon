const FILES = [
  'tile-light',
  'tile-dark',
  'arena-bg',
  'phoenix',
  'knight',
  'golem',
  'dragon',
  'troll',
  'rock',
  'bush',
] as const;

export type PaintedAsset = (typeof FILES)[number];

const images = new Map<PaintedAsset, HTMLImageElement>();
let started = false;

function assetUrl(name: PaintedAsset): string {
  const base = import.meta.env.BASE_URL || './';
  return `${base}assets/${name}.png`;
}

/** Begin loading painted art. Safe to call more than once, and a no-op outside the browser. */
export function loadPaintedAssets(): void {
  if (started || typeof Image === 'undefined') return;
  started = true;
  for (const name of FILES) {
    const image = new Image();
    image.decoding = 'async';
    image.src = assetUrl(name);
    images.set(name, image);
  }
}

/** The decoded image, or null while it is missing, still loading, or failed. */
export function paintedImage(name: PaintedAsset): HTMLImageElement | null {
  const image = images.get(name);
  if (!image || !image.complete || image.naturalWidth === 0) return null;
  return image;
}

export function paintedAssetsReady(): boolean {
  if (typeof Image === 'undefined') return false;
  return FILES.every((name) => paintedImage(name) !== null);
}

export function spriteFor(glyph: string): HTMLImageElement | null {
  if (glyph === 'phoenix' || glyph === 'knight' || glyph === 'golem' || glyph === 'dragon' || glyph === 'troll') {
    return paintedImage(glyph);
  }
  return null;
}
