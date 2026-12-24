/// <reference types="vite/client" />
import { loadPaintedAssets, paintedAssetsReady } from './assets';
import type { UnitId } from './config';
import { debugFire } from './combat';
import { resetVfx } from './vfx';
import { createGame, loadMatchup, loadShowcaseCombat, updateGame } from './game';
import { InputController, type PadSnapshot } from './input';
import { VIEW_H, VIEW_W, render } from './render';

const canvasEl = document.querySelector('#game');
if (!(canvasEl instanceof HTMLCanvasElement)) throw new Error('Missing game canvas');
const canvas: HTMLCanvasElement = canvasEl;
const context = canvas.getContext('2d');
if (!context) throw new Error('Canvas is unavailable');
const ctx: CanvasRenderingContext2D = context;

const keys = new Set<string>();
const queued = new Set<string>();
const input = new InputController();
const game = createGame();
loadPaintedAssets();

const BLOCKED = new Set(['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Enter', 'Backspace']);

window.addEventListener('keydown', (event) => {
  if (BLOCKED.has(event.code)) event.preventDefault();
  if (event.repeat) return;
  keys.add(event.code);
  queued.add(event.code);
});
window.addEventListener('keyup', (event) => {
  keys.delete(event.code);
});
window.addEventListener('gamepadconnected', () => canvas.focus());
window.addEventListener('gamepaddisconnected', () => undefined);
canvas.addEventListener('pointerdown', () => canvas.focus());
canvas.focus();

function readPads(): PadSnapshot[] {
  const list = navigator.getGamepads?.() ?? [];
  const pads: PadSnapshot[] = [];
  for (const pad of list) {
    if (!pad || !pad.connected) continue;
    pads.push({
      index: pad.index,
      id: pad.id,
      mapping: pad.mapping,
      connected: pad.connected,
      axes: Array.from(pad.axes),
      buttons: pad.buttons.map((button) => ({ pressed: button.pressed, value: button.value })),
    });
  }
  return pads;
}

function resize(): void {
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  canvas.width = Math.max(1, Math.floor(window.innerWidth * dpr));
  canvas.height = Math.max(1, Math.floor(window.innerHeight * dpr));
}
window.addEventListener('resize', resize);
resize();

let last = performance.now();
function frame(now: number): void {
  const dt = (now - last) / 1000;
  last = now;
  const pressed = new Set(keys);
  for (const code of queued) pressed.add(code);
  queued.clear();
  const sample = input.poll(readPads(), pressed);
  updateGame(game, dt, sample);

  const dpr = Math.min(2, window.devicePixelRatio || 1);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  const width = canvas.width / dpr;
  const height = canvas.height / dpr;
  ctx.fillStyle = '#0c0810';
  ctx.fillRect(0, 0, width, height);
  const scale = Math.min(width / VIEW_W, height / VIEW_H);
  ctx.save();
  ctx.translate((width - VIEW_W * scale) / 2, (height - VIEW_H * scale) / 2);
  ctx.scale(scale, scale);
  render(ctx, game, sample);
  ctx.restore();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

if (import.meta.env.DEV) {
  Object.assign(window, {
    __archon: {
      game,
      loadShowcaseCombat: () => loadShowcaseCombat(game),
      loadMatchup: (lightType: UnitId, darkType: UnitId) => {
        resetVfx();
        loadMatchup(game, lightType, darkType);
      },
      fireAttack: (side: 'light' | 'dark') => {
        if (game.combat) debugFire(game.combat, side === 'light' ? 0 : 1);
      },
      paintedAssetsReady,
    },
  });
}
