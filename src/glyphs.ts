import { UNITS, type Side, type UnitId } from './config';

interface Pal {
  body: string;
  ink: string;
  deep: string;
  accent: string;
  trim: string;
  glow: string;
  eye: string;
}

export interface UnitPose {
  t: number;
  stride: number;
  move: number;
}

const IDLE: UnitPose = { t: 0, stride: 0, move: 0 };

type Glyph = (ctx: CanvasRenderingContext2D, pal: Pal, pose: UnitPose) => void;

function circ(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, fill: string | CanvasGradient): void {
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fillStyle = fill;
  ctx.fill();
}

function ell(ctx: CanvasRenderingContext2D, x: number, y: number, rx: number, ry: number, fill: string | CanvasGradient): void {
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
  ctx.fillStyle = fill;
  ctx.fill();
}

function poly(ctx: CanvasRenderingContext2D, pts: number[][], fill: string | CanvasGradient, stroke?: string): void {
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
    ctx.lineWidth = 2.4;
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

function volume(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, hi: string, lo: string): CanvasGradient {
  const g = ctx.createRadialGradient(x - r * 0.35, y - r * 0.4, r * 0.1, x, y, r);
  g.addColorStop(0, hi);
  g.addColorStop(1, lo);
  return g;
}

function glow(ctx: CanvasRenderingContext2D, color: string, blur: number, draw: () => void): void {
  ctx.save();
  ctx.shadowColor = color;
  ctx.shadowBlur = blur;
  draw();
  ctx.restore();
}

const GLYPHS: Record<UnitId, Glyph> = {
  knight: (ctx, pal, pose) => {
    const step = gait(pose) * (2 + pose.move * 4);
    const plume = wave(pose, 6) * 3;
    poly(ctx, [[-18, 6], [-12, 34], [14, 34], [20, 4], [4, -6]], volume(ctx, 0, 12, 28, pal.ink, pal.body), pal.trim);
    poly(ctx, [[-8, 10], [10, 10], [8, 28], [-6, 28]], pal.trim);
    circ(ctx, 2, -16, 13, volume(ctx, 2, -16, 13, pal.ink, pal.body));
    poly(ctx, [[2 + plume, -36], [-7, -16], [12, -16]], pal.accent);
    line(ctx, 12, -4, 42, -34 + step * 0.4, pal.trim, 3.5);
    line(ctx, 18, -10, 30, 2, pal.accent, 3);
    line(ctx, -6, 28, -8 - step, 42, pal.deep, 3.5);
    line(ctx, 8, 28, 10 + step, 42, pal.deep, 3.5);
  },
  archer: (ctx, pal, pose) => {
    const draw = (0.5 + 0.5 * gait(pose)) * pose.move * 6;
    ell(ctx, -2, 12, 12, 20, volume(ctx, -2, 8, 20, pal.ink, pal.body));
    circ(ctx, -2, -16, 11, pal.body);
    poly(ctx, [[-14, -18], [-2, -30], [10, -16], [6, -8], [-12, -8]], pal.trim);
    ctx.beginPath();
    ctx.strokeStyle = pal.trim;
    ctx.lineWidth = 3;
    ctx.arc(10, 0, 22, -1.15, 1.15);
    ctx.stroke();
    line(ctx, 8 - draw, 0, 44, 0, pal.accent, 2.5);
    poly(ctx, [[44, 0], [36, -4], [36, 4]], pal.accent);
    line(ctx, -4, 28, -7 - gait(pose) * 3, 40, pal.deep, 3);
    line(ctx, 4, 28, 7 + gait(pose) * 3, 40, pal.deep, 3);
  },
  valkyrie: (ctx, pal, pose) => {
    const flap = wave(pose, 9) * (8 + pose.move * 8);
    glow(ctx, pal.glow, 10, () => {
      poly(ctx, [[-4, -6], [-42, -16 - flap], [-30, 10 - flap * 0.25], [-8, 6]], pal.accent);
      poly(ctx, [[4, -6], [42, -18 - flap], [32, 12 - flap * 0.25], [8, 6]], pal.accent);
    });
    ell(ctx, 0, 10, 11, 20, volume(ctx, 0, 8, 20, pal.ink, pal.body));
    circ(ctx, 0, -16, 11, pal.ink);
    poly(ctx, [[-10, -18], [0, -30], [10, -18]], pal.trim);
    line(ctx, 8, -4, 38, -36, pal.trim, 3);
    circ(ctx, 38, -36, 3.5, pal.accent);
  },
  golem: (ctx, pal, pose) => {
    const rock = gait(pose) * (1.5 + pose.move * 3);
    const lift = Math.abs(gait(pose)) * pose.move * 4;
    ctx.save();
    ctx.rotate(rock * 0.03);
    poly(ctx, [[-30, -4], [-34, 36], [34, 36], [30, -4], [20, -14], [-20, -14]], '#d5d0c4', pal.trim);
    poly(ctx, [[-14, -14], [-8, -32], [10, -32], [16, -14]], '#f4f0e6', pal.deep);
    line(ctx, -10, 6, 0, 24, '#8a7a58', 2.5);
    line(ctx, 6, 8, 16, 28, '#8a7a58', 2.5);
    circ(ctx, 28, 6 - lift, 12, '#b7aa98');
    circ(ctx, 24, 2 - lift, 4, '#6e655c');
    circ(ctx, -6, -22, 2, '#3a342c');
    circ(ctx, 6, -22, 2, '#3a342c');
    ctx.restore();
  },
  unicorn: (ctx, pal, pose) => {
    const step = gait(pose) * (3 + pose.move * 5);
    const tail = wave(pose, 7) * 6;
    ell(ctx, -4, 8, 26, 14, volume(ctx, -6, 6, 26, '#fffaf0', pal.body));
    poly(ctx, [[12, 0], [30, -8], [24, 8]], pal.ink);
    circ(ctx, 28, -10, 8, pal.ink);
    glow(ctx, pal.glow, 8, () => line(ctx, 30, -16, 44, -40, pal.trim, 3));
    line(ctx, -22, 18, -28 - step, 36, pal.deep, 3.2);
    line(ctx, -8, 20, -6 + step, 38, pal.deep, 3.2);
    line(ctx, 6, 20, 10 - step, 38, pal.deep, 3.2);
    line(ctx, 16, 18, 20 + step, 36, pal.deep, 3.2);
    line(ctx, -28, 2, -42, 14 + tail, pal.trim, 3);
    circ(ctx, 31, -12, 1.6, pal.deep);
  },
  djinni: (ctx, pal, pose) => {
    const drift = wave(pose, 3.2) * 4;
    const puff = (pose.t * 18) % 16;
    glow(ctx, pal.glow, 12, () => {
      ell(ctx, drift, 18, 20, 11, 'rgba(126, 214, 230, 0.85)');
      circ(ctx, 0, 2 + drift * 0.3, 16, volume(ctx, 0, 0, 16, pal.ink, pal.accent));
    });
    circ(ctx, 0, -16, 11, pal.ink);
    circ(ctx, 6, -28 - puff * 0.35, 5, pal.trim);
    line(ctx, -18, 4, -36, -10 + drift, pal.accent, 3);
    line(ctx, 16, 2, 36, -12 - drift, pal.accent, 3);
    circ(ctx, -4, -17, 1.8, pal.deep);
    circ(ctx, 4, -17, 1.8, pal.deep);
  },
  phoenix: (ctx, pal, pose) => {
    const flap = wave(pose, 11) * (10 + pose.move * 8);
    const flicker = wave(pose, 16) * 4;
    glow(ctx, pal.glow, 14, () => {
      ctx.beginPath();
      ctx.arc(0, -4, 28, 0, Math.PI * 2);
      ctx.strokeStyle = pal.trim;
      ctx.lineWidth = 2;
      ctx.stroke();
      poly(ctx, [[0, 30], [-38, 6 - flap], [-16, -2], [0, 10]], '#ff9a2e');
      poly(ctx, [[0, 30], [40, 4 - flap], [18, -4], [0, 10]], '#ffbf55');
    });
    poly(ctx, [[0, 22], [-11, -6], [0, -28], [11, -6]], '#ffe08a');
    circ(ctx, 0, -8, 7, '#fff6d0');
    poly(ctx, [[-6, -18], [flicker, -42 - Math.abs(flicker)], [6, -18]], '#fff1b0');
  },
  wizard: (ctx, pal, pose) => {
    const sway = wave(pose, 2.4) * 3;
    const pulse = 5 + Math.abs(wave(pose, 5)) * 2.5;
    poly(ctx, [[-18, 38], [18, 38], [12, 2], [-12, 2]], volume(ctx, 0, 18, 28, pal.ink, pal.body), pal.trim);
    poly(ctx, [[sway, -46], [-18, -4], [18, -4]], '#6ea8e6');
    circ(ctx, 0, -6, 9, pal.ink);
    poly(ctx, [[-8, -2], [sway * 0.4, 18], [8, -2]], '#f7f1e4');
    line(ctx, 16, 6, 34, 36, pal.trim, 3.5);
    glow(ctx, '#8ec7ff', 10, () => circ(ctx, 34, 34, pulse, '#d7f0ff'));
  },
  goblin: (ctx, pal, pose) => {
    const step = gait(pose) * (2 + pose.move * 4);
    const ear = wave(pose, 8) * 2;
    ell(ctx, 0, 14, 14, 16, volume(ctx, 0, 12, 18, '#3d4a32', pal.body));
    circ(ctx, 0, -8, 12, pal.body);
    poly(ctx, [[-10, -10], [-22, -18 - ear], [-8, -2]], pal.body);
    poly(ctx, [[10, -10], [22, -18 + ear], [8, -2]], pal.body);
    glow(ctx, pal.eye, 6, () => {
      circ(ctx, -4, -10, 2.2, pal.eye);
      circ(ctx, 4, -10, 2.2, pal.eye);
    });
    line(ctx, 10, 8, 34, 30 - step, '#2a2118', 5);
    circ(ctx, 36, 32 - step, 6, '#1c1612');
    line(ctx, -6, 26, -8 - step, 38, pal.deep, 3);
    line(ctx, 6, 26, 8 + step, 38, pal.deep, 3);
  },
  manticore: (ctx, pal, pose) => {
    const flap = wave(pose, 8) * (5 + pose.move * 5);
    const tail = wave(pose, 6) * 5;
    poly(ctx, [[-8, 0], [-34, -20 - flap], [-12, 10]], '#3a2048');
    poly(ctx, [[2, -2], [6, -28 - flap], [20, 4]], '#4a2860');
    ell(ctx, -4, 12, 22, 13, volume(ctx, -4, 10, 22, '#5a3a48', pal.body));
    circ(ctx, 18, 2, 11, pal.body);
    glow(ctx, pal.eye, 6, () => circ(ctx, 22, 0, 2.2, pal.eye));
    ctx.beginPath();
    ctx.strokeStyle = pal.accent;
    ctx.lineWidth = 3;
    ctx.moveTo(-22, 8);
    ctx.quadraticCurveTo(-40, 18 + tail, -18, 30 + tail);
    ctx.stroke();
    circ(ctx, -16, 30 + tail, 3, pal.eye);
    line(ctx, -8, 22, -10 - gait(pose) * 3, 36, pal.deep, 3);
    line(ctx, 6, 22, 8 + gait(pose) * 3, 36, pal.deep, 3);
  },
  banshee: (ctx, pal, pose) => {
    const hem = wave(pose, 5) * 5;
    const drift = wave(pose, 2.6) * 3;
    ctx.save();
    ctx.translate(drift, 0);
    glow(ctx, pal.glow, 14, () => {
      ctx.beginPath();
      ctx.moveTo(-16, -8);
      ctx.quadraticCurveTo(-24, -38, 0, -34);
      ctx.quadraticCurveTo(22, -38, 16, -6);
      ctx.quadraticCurveTo(24, 18, 10, 34);
      ctx.lineTo(4, 22 + hem);
      ctx.lineTo(0, 38 - hem);
      ctx.lineTo(-6, 22 + hem);
      ctx.lineTo(-12, 36);
      ctx.quadraticCurveTo(-26, 16, -16, -8);
      ctx.closePath();
      ctx.fillStyle = pal.ink;
      ctx.globalAlpha = 0.9;
      ctx.fill();
      ctx.globalAlpha = 1;
    });
    glow(ctx, pal.eye, 8, () => {
      circ(ctx, -6, -12, 2.6, pal.eye);
      circ(ctx, 6, -12, 2.6, pal.eye);
    });
    ell(ctx, 0, -1, 5, 7 + Math.abs(hem) * 0.3, pal.deep);
    ctx.restore();
  },
  troll: (ctx, pal, pose) => {
    const rock = gait(pose) * (2 + pose.move * 3);
    const club = gait(pose) * pose.move * 6;
    ctx.save();
    ctx.rotate(rock * 0.035);
    poly(ctx, [[-26, 38], [22, 38], [28, 10], [8, -4], [-22, 6]], '#3d5a38', '#142016');
    circ(ctx, -4, -16, 15, '#5d7a4c');
    glow(ctx, pal.eye, 6, () => circ(ctx, 4, -18, 2.6, pal.eye));
    line(ctx, 12, 2, 46, 28 - club, '#c4a574', 8);
    circ(ctx, 48, 30 - club, 12, '#8a6840');
    ctx.restore();
  },
  basilisk: (ctx, pal, pose) => {
    const step = gait(pose) * (2 + pose.move * 4);
    const tail = wave(pose, 7) * 6;
    ell(ctx, -6, 12, 24, 11, volume(ctx, -6, 10, 24, '#3d5a38', pal.body));
    poly(ctx, [[8, 4], [36, 0], [30, 14], [10, 16]], '#2c4030');
    glow(ctx, pal.eye, 8, () => circ(ctx, 30, 4, 3.2, pal.eye));
    line(ctx, -26, 8, -42, 16 + tail, pal.deep, 4);
    line(ctx, -10, 20, -8 - step, 36, pal.deep, 3);
    line(ctx, 4, 20, 8 + step, 36, pal.deep, 3);
    poly(ctx, [[-4, 2], [2, -10], [8, 2]], pal.accent);
  },
  shapeshifter: (ctx, pal, pose) => {
    const morph = wave(pose, 3.4) * 6;
    const morph2 = wave(pose, 4.6) * 5;
    glow(ctx, pal.glow, 12, () => {
      ctx.beginPath();
      ctx.moveTo(-8, -28 + morph);
      ctx.bezierCurveTo(-38 - morph, -20, -36, 22, -8, 32 + morph2);
      ctx.bezierCurveTo(10, 42, 38 + morph2, 22, 30, 0);
      ctx.bezierCurveTo(42, -26 - morph, 8, -42, -8, -28 + morph);
      ctx.closePath();
      ctx.fillStyle = volume(ctx, 0, 0, 34, '#6a3d88', '#1a1024');
      ctx.fill();
    });
    glow(ctx, pal.eye, 7, () => {
      circ(ctx, -7, -4, 3, pal.eye);
      circ(ctx, 9, 2, 2.4, pal.eye);
    });
  },
  dragon: (ctx, pal, pose) => {
    const flap = wave(pose, 7) * (8 + pose.move * 7);
    const tail = wave(pose, 4) * 5;
    poly(ctx, [[-8, 6], [-40, -10 - flap], [-16, 12]], '#2a1838');
    poly(ctx, [[4, -2], [8, -32 - flap], [30, 6]], '#3a2050');
    ell(ctx, -2, 12, 20, 13, volume(ctx, -2, 10, 22, '#3a2848', '#120c18'));
    poly(ctx, [[10, 2], [42, -10], [38, 8], [14, 12]], '#241830');
    glow(ctx, pal.eye, 7, () => circ(ctx, 36, -4, 2.6, pal.eye));
    line(ctx, 34, -8, 26, -20, pal.accent, 2.5);
    line(ctx, 42, -6, 50, -16, pal.accent, 2.5);
    line(ctx, -16, 16, -36, 28 + tail, pal.deep, 4);
  },
  sorceress: (ctx, pal, pose) => {
    const sway = wave(pose, 2.8) * 3;
    const pulse = 4 + Math.abs(wave(pose, 5.5)) * 2.5;
    poly(ctx, [[-20, 38], [20, 38], [8 + sway, -2], [-10 + sway, -2]], volume(ctx, 0, 16, 28, '#3a2458', '#140c1c'), pal.accent);
    circ(ctx, sway * 0.4, -14, 10, '#e8d8f4');
    ctx.beginPath();
    ctx.strokeStyle = pal.accent;
    ctx.lineWidth = 3;
    ctx.arc(sway * 0.3, -18, 15, Math.PI * 1.05, Math.PI * 1.95);
    ctx.stroke();
    glow(ctx, pal.eye, 6, () => {
      circ(ctx, -3 + sway * 0.4, -15, 1.6, pal.eye);
      circ(ctx, 4 + sway * 0.4, -15, 1.6, pal.eye);
    });
    line(ctx, 14, 4, 28, 34, pal.deep, 3);
    glow(ctx, pal.glow, 10, () => circ(ctx, 28, 34, pulse, pal.accent));
  },
};

function palette(id: UnitId, side: Side): Pal {
  if (side === 'light') {
    return {
      body: '#e7d3a4',
      ink: '#fff8ea',
      deep: '#7a5424',
      accent: UNITS[id].accent,
      trim: '#d4af55',
      glow: '#ffe7a8',
      eye: '#5a3a18',
    };
  }
  return {
    body: '#2a2233',
    ink: '#d9cce8',
    deep: '#120c18',
    accent: UNITS[id].accent,
    trim: '#8d6ad4',
    glow: '#b48cff',
    eye: '#ff5a6e',
  };
}

export function drawUnit(
  ctx: CanvasRenderingContext2D,
  id: UnitId,
  side: Side,
  size: number,
  pose: UnitPose = IDLE,
): void {
  ctx.save();
  ctx.scale(size / 100, size / 100);
  ctx.lineJoin = 'round';
  GLYPHS[id](ctx, palette(id, side), pose);
  ctx.restore();
}
