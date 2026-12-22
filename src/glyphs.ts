import { UNITS, type Side, type UnitId } from './config';

interface Pal {
  body: string;
  ink: string;
  deep: string;
  accent: string;
}

export interface UnitPose {
  /** Animation clock in seconds. */
  t: number;
  /** Gait phase. */
  stride: number;
  /** 0 idle, 1 moving. */
  move: number;
}

const IDLE: UnitPose = { t: 0, stride: 0, move: 0 };

type Glyph = (ctx: CanvasRenderingContext2D, pal: Pal, pose: UnitPose) => void;

function circ(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, fill: string): void {
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fillStyle = fill;
  ctx.fill();
}

function ell(ctx: CanvasRenderingContext2D, x: number, y: number, rx: number, ry: number, fill: string): void {
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
  ctx.fillStyle = fill;
  ctx.fill();
}

function poly(ctx: CanvasRenderingContext2D, pts: number[][], fill: string, stroke?: string): void {
  ctx.beginPath();
  const first = pts[0];
  if (!first) return;
  ctx.moveTo(first[0], first[1]);
  for (let i = 1; i < pts.length; i++) {
    const p = pts[i];
    if (p) ctx.lineTo(p[0], p[1]);
  }
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill();
  if (stroke) {
    ctx.strokeStyle = stroke;
    ctx.lineWidth = 3;
    ctx.stroke();
  }
}

function line(ctx: CanvasRenderingContext2D, x1: number, y1: number, x2: number, y2: number, color: string, w: number): void {
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.strokeStyle = color;
  ctx.lineWidth = w;
  ctx.lineCap = 'round';
  ctx.stroke();
}

function wave(pose: UnitPose, rate: number): number {
  return Math.sin(pose.t * rate);
}

function gait(pose: UnitPose): number {
  return Math.sin(pose.stride);
}

const GLYPHS: Record<UnitId, Glyph> = {
  knight: (ctx, pal, pose) => {
    const step = gait(pose) * (2 + pose.move * 4);
    const plume = wave(pose, 6) * 3;
    poly(ctx, [[-16, 8], [-10, 36], [12, 36], [18, 6], [6, -4]], pal.body, pal.deep);
    circ(ctx, 2, -16, 14, pal.body);
    poly(ctx, [[2 + plume, -34], [-8, -16], [12, -16]], pal.accent);
    line(ctx, 10, -2, 40, -32 + step, pal.ink, 4);
    line(ctx, 16, -8, 28, 4, pal.accent, 3);
    line(ctx, -6, 28, -8 - step, 40, pal.deep, 3);
    line(ctx, 8, 28, 10 + step, 40, pal.deep, 3);
  },
  archer: (ctx, pal, pose) => {
    const draw = (0.5 + 0.5 * gait(pose)) * pose.move * 6;
    ell(ctx, -2, 10, 12, 20, pal.body);
    circ(ctx, -2, -16, 11, pal.body);
    ctx.beginPath();
    ctx.strokeStyle = pal.deep;
    ctx.lineWidth = 3;
    ctx.arc(8, 0, 22, -1.2, 1.2);
    ctx.stroke();
    line(ctx, 8 - draw, 0, 42, 0, pal.accent, 3);
    poly(ctx, [[42, 0], [34, -4], [34, 4]], pal.accent);
    line(ctx, -4, 26, -6 - gait(pose) * 3, 38, pal.deep, 3);
    line(ctx, 4, 26, 6 + gait(pose) * 3, 38, pal.deep, 3);
  },
  valkyrie: (ctx, pal, pose) => {
    const flap = wave(pose, 9) * (8 + pose.move * 8);
    poly(ctx, [[-4, -8], [-40, -18 - flap], [-28, 8 - flap * 0.3], [-8, 6]], pal.accent);
    poly(ctx, [[4, -8], [40, -20 - flap], [30, 10 - flap * 0.3], [8, 6]], pal.accent);
    ell(ctx, 0, 8, 11, 20, pal.body);
    circ(ctx, 0, -16, 11, pal.body);
    line(ctx, 6, -6, 36, -34, pal.ink, 3);
    circ(ctx, 36, -34, 3, pal.accent);
  },
  golem: (ctx, pal, pose) => {
    const rock = gait(pose) * (1.5 + pose.move * 3);
    const lift = Math.abs(gait(pose)) * pose.move * 4;
    ctx.save();
    ctx.rotate(rock * 0.03);
    poly(ctx, [[-30, -2], [-34, 36], [34, 36], [30, -2], [18, -18], [-18, -18]], '#b7c0c8', pal.deep);
    poly(ctx, [[-16, -18], [-10, -34], [10, -34], [16, -18]], '#d5dbe2');
    line(ctx, -10, 2, 4, 22, '#5c656e', 3);
    line(ctx, 2, 6, 16, 28, '#5c656e', 3);
    circ(ctx, 26, 8 - lift, 11, '#8d847c');
    circ(ctx, 22, 4 - lift, 4, '#6e675f');
    ctx.restore();
  },
  unicorn: (ctx, pal, pose) => {
    const step = gait(pose) * (3 + pose.move * 5);
    const tail = wave(pose, 7) * 6;
    ell(ctx, -4, 8, 24, 14, pal.body);
    poly(ctx, [[14, 2], [28, -6], [22, 8]], pal.body);
    circ(ctx, 26, -8, 8, pal.body);
    line(ctx, 28, -14, 40, -36, pal.accent, 3);
    line(ctx, -22, 18, -28 - step, 34, pal.deep, 3);
    line(ctx, -8, 20, -6 + step, 36, pal.deep, 3);
    line(ctx, 6, 20, 10 - step, 36, pal.deep, 3);
    line(ctx, 16, 18, 18 + step, 34, pal.deep, 3);
    line(ctx, -28, 4, -40, 16 + tail, pal.ink, 3);
  },
  djinni: (ctx, pal, pose) => {
    const drift = wave(pose, 3.2) * 4;
    const puff = (pose.t * 18) % 16;
    ell(ctx, drift, 16, 18, 10, pal.accent);
    circ(ctx, 0, 2 + drift * 0.3, 16, pal.body);
    circ(ctx, 0, -16, 11, pal.ink);
    circ(ctx, 6, -28 - puff * 0.4, 6, pal.accent);
    line(ctx, -20, 6, -34, -8 + drift, pal.accent, 3);
    line(ctx, 18, 4, 34, -10 - drift, pal.accent, 3);
  },
  phoenix: (ctx, pal, pose) => {
    const flap = wave(pose, 11) * (10 + pose.move * 8);
    const flicker = wave(pose, 16) * 4;
    poly(ctx, [[0, 28], [-34, 4 - flap], [-16, -4], [0, 8]], pal.accent);
    poly(ctx, [[0, 28], [36, 2 - flap], [18, -6], [0, 8]], pal.accent);
    poly(ctx, [[0, 20], [-10, -8], [0, -30], [10, -8]], '#ffb347');
    circ(ctx, 0, -8, 8, pal.ink);
    poly(ctx, [[-6, -18], [flicker, -40 - Math.abs(flicker)], [6, -18]], '#ffe08a');
  },
  wizard: (ctx, pal, pose) => {
    const sway = wave(pose, 2.4) * 3;
    const pulse = 5 + Math.abs(wave(pose, 5)) * 2;
    poly(ctx, [[-18, 38], [18, 38], [12, 2], [-12, 2]], pal.body, pal.deep);
    poly(ctx, [[sway, -46], [-18, -6], [18, -6]], '#7eb6ff');
    circ(ctx, 0, -6, 9, pal.ink);
    poly(ctx, [[-8, -2], [sway * 0.4, 16], [8, -2]], '#f4f0e8');
    line(ctx, 16, 6, 34, 36, '#6b4a2a', 4);
    circ(ctx, 34, 34, pulse, '#8ec7ff');
  },
  goblin: (ctx, pal, pose) => {
    const step = gait(pose) * (2 + pose.move * 4);
    const ear = wave(pose, 8) * 2;
    ell(ctx, 0, 12, 14, 16, pal.body);
    circ(ctx, 0, -10, 12, pal.accent);
    circ(ctx, -16, -12 - ear, 6, pal.accent);
    circ(ctx, 16, -12 + ear, 6, pal.accent);
    circ(ctx, -4, -12, 2, pal.deep);
    circ(ctx, 4, -12, 2, pal.deep);
    line(ctx, 10, 8, 32, 28 - step, '#6b4a2a', 5);
    circ(ctx, 34, 30 - step, 6, '#6b4a2a');
    line(ctx, -6, 24, -8 - step, 36, pal.deep, 3);
    line(ctx, 6, 24, 8 + step, 36, pal.deep, 3);
  },
  manticore: (ctx, pal, pose) => {
    const flap = wave(pose, 8) * (5 + pose.move * 5);
    const tail = wave(pose, 6) * 5;
    ell(ctx, -4, 10, 20, 12, pal.body);
    circ(ctx, 16, 2, 10, pal.body);
    poly(ctx, [[-8, 0], [-30, -22 - flap], [-10, 8]], pal.accent);
    poly(ctx, [[2, -2], [8, -26 - flap], [18, 4]], pal.accent);
    ctx.beginPath();
    ctx.strokeStyle = pal.deep;
    ctx.lineWidth = 3;
    ctx.moveTo(-20, 8);
    ctx.quadraticCurveTo(-36, 20 + tail, -18, 28 + tail);
    ctx.stroke();
    circ(ctx, -16, 28 + tail, 3, pal.accent);
    circ(ctx, -22, 22 + tail, 2.5, pal.accent);
    line(ctx, -8, 20, -10 - gait(pose) * 3, 34, pal.deep, 3);
    line(ctx, 6, 20, 8 + gait(pose) * 3, 34, pal.deep, 3);
  },
  banshee: (ctx, pal, pose) => {
    const hem = wave(pose, 5) * 5;
    const drift = wave(pose, 2.6) * 3;
    ctx.save();
    ctx.translate(drift, 0);
    ctx.beginPath();
    ctx.moveTo(-16, -8);
    ctx.quadraticCurveTo(-22, -36, 0, -32);
    ctx.quadraticCurveTo(20, -36, 16, -6);
    ctx.quadraticCurveTo(22, 20, 10, 34);
    ctx.lineTo(4, 22 + hem);
    ctx.lineTo(0, 36 - hem);
    ctx.lineTo(-6, 22 + hem);
    ctx.lineTo(-12, 34);
    ctx.quadraticCurveTo(-24, 18, -16, -8);
    ctx.closePath();
    ctx.fillStyle = pal.ink;
    ctx.globalAlpha = 0.92;
    ctx.fill();
    ctx.globalAlpha = 1;
    circ(ctx, -6, -12, 3, pal.deep);
    circ(ctx, 6, -12, 3, pal.deep);
    ell(ctx, 0, -2, 5, 7 + Math.abs(hem) * 0.3, pal.accent);
    ctx.restore();
  },
  troll: (ctx, pal, pose) => {
    const rock = gait(pose) * (2 + pose.move * 3);
    const club = gait(pose) * pose.move * 6;
    ctx.save();
    ctx.rotate(rock * 0.035);
    poly(ctx, [[-26, 38], [24, 38], [30, 8], [10, -6], [-22, 2]], pal.accent, pal.deep);
    circ(ctx, -4, -20, 16, pal.body);
    circ(ctx, 6, -26, 5, pal.ink);
    line(ctx, 8, 4, 42, 32 - club, '#4a3424', 9);
    circ(ctx, 44, 34 - club, 10, '#4a3424');
    line(ctx, -18, 12, -6, 26, pal.deep, 3);
    ctx.restore();
  },
  basilisk: (ctx, pal, pose) => {
    const step = gait(pose) * (2 + pose.move * 4);
    const tail = wave(pose, 7) * 6;
    const glow = 2 + Math.abs(wave(pose, 4));
    ell(ctx, -6, 12, 22, 10, pal.accent);
    poly(ctx, [[10, 6], [34, 2], [28, 14], [12, 16]], pal.body);
    circ(ctx, 30, 4, 4, '#111');
    circ(ctx, 31, 4, glow, pal.accent);
    line(ctx, -24, 8, -40, 18 + tail, pal.deep, 4);
    line(ctx, -10, 20, -8 - step, 34, pal.deep, 3);
    line(ctx, 2, 20, 6 + step, 34, pal.deep, 3);
  },
  shapeshifter: (ctx, pal, pose) => {
    const morph = wave(pose, 3.4) * 6;
    const morph2 = wave(pose, 4.6) * 5;
    ctx.beginPath();
    ctx.moveTo(-8, -28 + morph);
    ctx.bezierCurveTo(-36 - morph, -20, -34, 20, -8, 30 + morph2);
    ctx.bezierCurveTo(8, 40, 36 + morph2, 22, 28, 0);
    ctx.bezierCurveTo(40, -24 - morph, 8, -40, -8, -28 + morph);
    ctx.closePath();
    ctx.fillStyle = pal.accent;
    ctx.fill();
    ctx.strokeStyle = pal.ink;
    ctx.lineWidth = 2;
    ctx.stroke();
    circ(ctx, -6, -4, 4, pal.ink);
    circ(ctx, 10, 2, 3, pal.deep);
    ctx.beginPath();
    ctx.strokeStyle = pal.ink;
    ctx.lineWidth = 2;
    ctx.arc(0, 8, 10, 0.4, 2.4);
    ctx.stroke();
  },
  dragon: (ctx, pal, pose) => {
    const flap = wave(pose, 7) * (8 + pose.move * 7);
    const tail = wave(pose, 4) * 5;
    poly(ctx, [[-10, 8], [-36, -8 - flap], [-18, 10]], pal.accent);
    poly(ctx, [[6, 0], [10, -28 - flap], [28, 6]], pal.accent);
    ell(ctx, -2, 12, 18, 12, pal.body);
    poly(ctx, [[12, 4], [40, -8], [36, 8], [16, 12]], pal.accent);
    circ(ctx, 36, -2, 4, pal.deep);
    line(ctx, 34, -6, 28, -18, pal.deep, 3);
    line(ctx, 40, -4, 48, -12, pal.deep, 3);
    line(ctx, -16, 16, -34, 28 + tail, pal.deep, 4);
  },
  sorceress: (ctx, pal, pose) => {
    const sway = wave(pose, 2.8) * 3;
    const pulse = 4 + Math.abs(wave(pose, 5.5)) * 2.5;
    poly(ctx, [[-18, 38], [18, 38], [8 + sway, -2], [-8 + sway, -2]], pal.body, pal.deep);
    circ(ctx, sway * 0.4, -14, 10, pal.ink);
    ctx.beginPath();
    ctx.strokeStyle = pal.accent;
    ctx.lineWidth = 3;
    ctx.arc(sway * 0.3, -18, 14, Math.PI * 1.05, Math.PI * 1.95);
    ctx.stroke();
    line(ctx, 12, 4, 26, 34, pal.deep, 3);
    circ(ctx, 26, 34, pulse, pal.accent);
  },
};

export function drawUnit(
  ctx: CanvasRenderingContext2D,
  id: UnitId,
  side: Side,
  size: number,
  pose: UnitPose = IDLE,
): void {
  const pal: Pal =
    side === 'light'
      ? { body: '#f4e2b0', ink: '#fffaf0', deep: '#8a5520', accent: UNITS[id].accent }
      : { body: '#d4c4ff', ink: '#f6f1ff', deep: '#3e2870', accent: UNITS[id].accent };
  ctx.save();
  ctx.scale(size / 100, size / 100);
  ctx.lineJoin = 'round';
  GLYPHS[id](ctx, pal, pose);
  ctx.restore();
}
