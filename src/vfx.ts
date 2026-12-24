import type { CombatState, Decal, Fighter, Impact, Projectile, Zone } from './combat';
import { zoneRadius } from './combat';

const MAX_PARTICLES = 220;

interface Particle {
  alive: boolean;
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  max: number;
  size: number;
  color: string;
  spin: number;
  gravity: number;
}

const pool: Particle[] = Array.from({ length: MAX_PARTICLES }, () => ({
  alive: false,
  x: 0,
  y: 0,
  vx: 0,
  vy: 0,
  life: 0,
  max: 1,
  size: 2,
  color: '#fff',
  spin: 0,
  gravity: 18,
}));

let lastTime = -1;

export function resetVfx(): void {
  for (const particle of pool) particle.alive = false;
  lastTime = -1;
}

function hash(n: number): number {
  const x = Math.sin(n * 127.1) * 43758.5453;
  return x - Math.floor(x);
}

export function spawnParticle(
  x: number,
  y: number,
  vx: number,
  vy: number,
  life: number,
  size: number,
  color: string,
  gravity = 18,
): void {
  const slot = pool.find((particle) => !particle.alive);
  if (!slot) return;
  slot.alive = true;
  slot.x = x;
  slot.y = y;
  slot.vx = vx;
  slot.vy = vy;
  slot.life = life;
  slot.max = life;
  slot.size = size;
  slot.color = color;
  slot.spin = hash(x * 0.17 + y * 0.31) * Math.PI * 2;
  slot.gravity = gravity;
}

export function stepVfx(time: number): number {
  const dt = lastTime < 0 ? 1 / 60 : Math.max(0, Math.min(0.05, time - lastTime));
  lastTime = time;
  for (const particle of pool) {
    if (!particle.alive) continue;
    particle.life -= dt;
    if (particle.life <= 0) {
      particle.alive = false;
      continue;
    }
    particle.x += particle.vx * dt;
    particle.y += particle.vy * dt;
    particle.vy += particle.gravity * dt;
    particle.spin += dt * 6;
  }
  return dt;
}

export function drawParticles(ctx: CanvasRenderingContext2D): void {
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (const particle of pool) {
    if (!particle.alive) continue;
    const fade = Math.max(0, particle.life / particle.max);
    ctx.globalAlpha = fade;
    ctx.fillStyle = particle.color;
    ctx.beginPath();
    ctx.arc(particle.x, particle.y, particle.size * (0.55 + fade * 0.7), 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

export function glow(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  radius: number,
  inner: string,
  outer: string,
): void {
  const gradient = ctx.createRadialGradient(x, y, 0, x, y, Math.max(1, radius));
  gradient.addColorStop(0, inner);
  gradient.addColorStop(1, outer);
  ctx.fillStyle = gradient;
  ctx.beginPath();
  ctx.arc(x, y, Math.max(1, radius), 0, Math.PI * 2);
  ctx.fill();
}

export function jagged(
  ctx: CanvasRenderingContext2D,
  x0: number,
  y0: number,
  x1: number,
  y1: number,
  seed: number,
  color: string,
  width: number,
  branches: boolean,
): void {
  const dx = x1 - x0;
  const dy = y1 - y0;
  const len = Math.hypot(dx, dy) || 1;
  const nx = -dy / len;
  const ny = dx / len;
  const steps = Math.max(8, Math.min(22, Math.floor(len / 12)));
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(x0, y0);
  for (let i = 1; i < steps; i++) {
    const t = i / steps;
    const wobble = (hash(seed + i * 3.1) - 0.5) * Math.min(36, 14 + len * 0.06);
    const px = x0 + dx * t + nx * wobble;
    const py = y0 + dy * t + ny * wobble;
    ctx.lineTo(px, py);
    if (branches && i % 4 === 0) {
      const reach = 10 + hash(seed + i) * 14;
      const side = hash(seed + i * 1.7) > 0.5 ? 1 : -1;
      const kink = (hash(seed + i * 2.3) - 0.5) * 10;
      ctx.moveTo(px, py);
      ctx.lineTo(px + nx * reach * side + (dx / len) * 8, py + ny * reach * side + (dy / len) * 8);
      ctx.lineTo(
        px + nx * (reach + 8) * side + (dx / len) * 14 + kink,
        py + ny * (reach + 8) * side + (dy / len) * 14 - kink,
      );
      ctx.moveTo(px, py);
    }
  }
  ctx.lineTo(x1, y1);
  ctx.stroke();
}

export function drawCharge(ctx: CanvasRenderingContext2D, fighter: Fighter, time: number): void {
  const glyph = fighter.glyph;
  const x = fighter.x + Math.cos(fighter.facing) * 28;
  const y = fighter.y + Math.sin(fighter.facing) * 18 - 6;
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  if (glyph === 'wizard' || (fighter.mimic && fighter.attack.shot === 'fire')) {
    const core = fighter.mimic ? '#f3ddff' : '#fff8e4';
    const mid = fighter.mimic ? '#9a58e0' : '#ffd27a';
    glow(ctx, x, y, 30 + Math.sin(time * 10) * 4, core, fighter.mimic ? 'rgba(80, 20, 120, 0)' : 'rgba(255, 210, 120, 0)');
    glow(ctx, x, y, 14, '#ffffff', mid);
    for (let i = 0; i < 8; i++) {
      const a = time * 7 + (i * Math.PI * 2) / 8;
      glow(ctx, x + Math.cos(a) * 16, y + Math.sin(a) * 16, 6, mid, 'rgba(255, 180, 60, 0)');
    }
  } else if (glyph === 'unicorn') {
    glow(ctx, x, y, 24, '#ffffff', 'rgba(255, 230, 140, 0)');
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.9)';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.arc(x, y, 13, time * 9, time * 9 + 4.2);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(255, 140, 200, 0.75)';
    ctx.beginPath();
    ctx.arc(x, y, 18, -time * 7, -time * 7 + 3.2);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(120, 210, 255, 0.7)';
    ctx.beginPath();
    ctx.arc(x, y, 22, time * 5, time * 5 + 2.6);
    ctx.stroke();
  } else if (glyph === 'sorceress' || fighter.attack.shot === 'lightning') {
    jagged(ctx, fighter.x, fighter.y - 10, x, y, time * 28, fighter.mimic ? '#e4ccff' : '#f7f0ff', 2.4, true);
    glow(ctx, x, y, 20, 'rgba(240, 220, 255, 0.95)', 'rgba(120, 40, 180, 0)');
  } else if (glyph === 'basilisk') {
    glow(ctx, fighter.x + 10, fighter.y - 12, 18, 'rgba(190, 255, 90, 0.95)', 'rgba(40, 80, 10, 0)');
    glow(ctx, fighter.x - 6, fighter.y - 12, 18, 'rgba(190, 255, 90, 0.95)', 'rgba(40, 80, 10, 0)');
  } else if (glyph === 'phoenix') {
    const flare = 0.85 + Math.sin(time * 14) * 0.15;
    glow(ctx, fighter.x, fighter.y - 6, 108 * flare, 'rgba(255, 230, 160, 0.78)', 'rgba(255, 120, 20, 0)');
    glow(ctx, fighter.x, fighter.y - 6, 42, 'rgba(255, 250, 230, 0.95)', 'rgba(255, 180, 60, 0)');
    const wing = Math.sin(time * 12);
    for (const side of [-1, 1]) {
      for (let i = 0; i < 8; i++) {
        const f = i / 7;
        glow(
          ctx,
          fighter.x + side * (16 + f * 62),
          fighter.y - 10 - f * (30 + 10 * wing) + f * f * 16,
          12 - f * 5,
          'rgba(255, 246, 214, 0.55)',
          'rgba(255, 160, 40, 0)',
        );
      }
    }
    spawnParticle(fighter.x, fighter.y, (hash(time * 9) - 0.5) * 40, -70, 0.55, 2.8, 'rgba(255, 196, 80, 0.95)', -10);
    spawnParticle(fighter.x + 8, fighter.y, (hash(time * 13) - 0.5) * 36, -58, 0.48, 2.2, 'rgba(255, 230, 150, 0.95)', -8);
  }
  ctx.restore();
}

function trail(ctx: CanvasRenderingContext2D, length: number, width: number, color: string): void {
  const gradient = ctx.createLinearGradient(-length, 0, 8, 0);
  gradient.addColorStop(0, 'rgba(255,255,255,0)');
  gradient.addColorStop(1, color);
  ctx.strokeStyle = gradient;
  ctx.lineWidth = width;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-length, 0);
  ctx.lineTo(6, 0);
  ctx.stroke();
}

function rockPath(ctx: CanvasRenderingContext2D, verts: { x: number; y: number }[]): void {
  ctx.beginPath();
  ctx.moveTo(verts[0].x, verts[0].y);
  for (let i = 1; i < verts.length; i++) ctx.lineTo(verts[i].x, verts[i].y);
  ctx.closePath();
}

function drawBoulder(ctx: CanvasRenderingContext2D, shot: Projectile, moss: boolean, time: number): void {
  const radius = Math.max(moss ? 48 : 42, shot.radius + (moss ? 34 : 28));
  const arc = Math.sin(Math.min(1, (3.2 - shot.life) / 1.4) * Math.PI) * (moss ? 52 : 22);
  const sides = 11;
  const seed = moss ? 2.4 : 8.1;
  ctx.save();
  ctx.globalCompositeOperation = 'source-over';
  ctx.fillStyle = moss ? 'rgba(22, 16, 10, 0.62)' : 'rgba(18, 14, 10, 0.55)';
  ctx.beginPath();
  ctx.ellipse(0, 26, radius * 1.28, radius * 0.4, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.translate(0, -arc);
  ctx.rotate(time * (moss ? 1.6 : 2.4));
  const verts: { x: number; y: number }[] = [];
  for (let i = 0; i < sides; i++) {
    const a = (i / sides) * Math.PI * 2 - 0.42;
    const jag = hash(i * 5.3 + seed);
    const r = radius * (0.62 + jag * 0.5);
    verts.push({
      x: Math.cos(a) * r * (0.88 + hash(i * 1.9 + seed) * 0.22),
      y: Math.sin(a) * r * (0.7 + hash(i * 2.7 + seed) * 0.28),
    });
  }
  rockPath(ctx, verts);
  ctx.fillStyle = moss ? '#2c281c' : '#3a3228';
  ctx.fill();
  ctx.save();
  rockPath(ctx, verts);
  ctx.clip();
  const shade = ctx.createRadialGradient(-radius * 0.32, -radius * 0.38, radius * 0.06, radius * 0.08, radius * 0.12, radius * 1.2);
  if (moss) {
    shade.addColorStop(0, '#8d7a52');
    shade.addColorStop(0.42, '#5a4c32');
    shade.addColorStop(1, '#1a140e');
  } else {
    shade.addColorStop(0, '#c8b089');
    shade.addColorStop(0.4, '#6e5a40');
    shade.addColorStop(1, '#1c1610');
  }
  ctx.fillStyle = shade;
  ctx.fillRect(-radius * 1.4, -radius * 1.4, radius * 2.8, radius * 2.8);
  ctx.fillStyle = moss ? 'rgba(28, 22, 14, 0.34)' : 'rgba(20, 14, 10, 0.28)';
  ctx.beginPath();
  ctx.moveTo(-radius * 0.1, -radius * 0.55);
  ctx.lineTo(radius * 0.62, -radius * 0.08);
  ctx.lineTo(radius * 0.18, radius * 0.52);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = moss ? 'rgba(210, 190, 140, 0.22)' : 'rgba(255, 236, 200, 0.2)';
  ctx.beginPath();
  ctx.moveTo(-radius * 0.55, -radius * 0.12);
  ctx.lineTo(-radius * 0.08, -radius * 0.48);
  ctx.lineTo(radius * 0.12, -radius * 0.08);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
  rockPath(ctx, verts);
  ctx.strokeStyle = moss ? '#16120c' : '#1a140e';
  ctx.lineWidth = 2.8;
  ctx.stroke();
  ctx.strokeStyle = moss ? 'rgba(36, 28, 18, 0.95)' : 'rgba(42, 30, 20, 0.92)';
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.moveTo(-radius * 0.5, -radius * 0.04);
  ctx.quadraticCurveTo(-radius * 0.06, radius * 0.28, radius * 0.38, -radius * 0.08);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(radius * 0.02, -radius * 0.46);
  ctx.quadraticCurveTo(radius * 0.22, -radius * 0.02, radius * 0.08, radius * 0.34);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(-radius * 0.22, radius * 0.08);
  ctx.lineTo(-radius * 0.04, radius * 0.36);
  ctx.stroke();
  if (moss) {
    ctx.fillStyle = 'rgba(78, 104, 36, 0.92)';
    ctx.beginPath();
    ctx.ellipse(-radius * 0.28, -radius * 0.22, 11, 5.4, -0.55, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(52, 74, 26, 0.9)';
    ctx.beginPath();
    ctx.ellipse(radius * 0.22, radius * 0.18, 9, 4.4, 0.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(64, 86, 30, 0.78)';
    ctx.beginPath();
    ctx.ellipse(-radius * 0.04, radius * 0.3, 7, 3.4, 0.15, 0, Math.PI * 2);
    ctx.fill();
  } else {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.strokeStyle = 'rgba(255, 220, 130, 0.98)';
    ctx.lineWidth = 2.8;
    ctx.beginPath();
    ctx.moveTo(-radius * 0.34, -radius * 0.18);
    ctx.lineTo(-radius * 0.12, 0.02 * radius);
    ctx.lineTo(-radius * 0.28, radius * 0.22);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(radius * 0.06, -radius * 0.3);
    ctx.lineTo(radius * 0.26, -radius * 0.02);
    ctx.lineTo(radius * 0.08, radius * 0.24);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(-radius * 0.08, radius * 0.28);
    ctx.lineTo(radius * 0.16, radius * 0.08);
    ctx.stroke();
    glow(ctx, 0, 0, radius * 0.72, 'rgba(255, 214, 120, 0.28)', 'rgba(255, 160, 40, 0)');
    ctx.restore();
  }
  ctx.restore();
  ctx.globalCompositeOperation = 'source-over';
  spawnParticle(
    shot.x,
    shot.y + 12,
    -shot.vx * 0.08,
    22,
    0.46,
    moss ? 5.4 : 4.2,
    moss ? 'rgba(90, 70, 40, 0.92)' : 'rgba(170, 150, 120, 0.92)',
    46,
  );
  spawnParticle(shot.x - 8, shot.y + 10, -22, 18, 0.38, moss ? 4.4 : 3.4, moss ? 'rgba(70, 58, 32, 0.9)' : 'rgba(150, 132, 104, 0.88)', 42);
  if (moss) {
    spawnParticle(shot.x + 6, shot.y + 14, 16, 20, 0.34, 3.8, 'rgba(50, 62, 28, 0.88)', 44);
    spawnParticle(shot.x - 2, shot.y + 6, -10, 28, 0.3, 3.2, 'rgba(86, 68, 36, 0.86)', 50);
  }
}

export function drawShot(ctx: CanvasRenderingContext2D, shot: Projectile, owner: Fighter, time: number): void {
  const mimic = owner.mimic;
  const angle = Math.atan2(shot.vy, shot.vx);
  const glyph = owner.glyph;
  ctx.save();
  ctx.translate(shot.x, shot.y);
  ctx.rotate(angle);
  ctx.globalCompositeOperation = 'lighter';

  if (glyph === 'wizard' || shot.shot === 'fire') {
    const core = mimic ? '#f0d4ff' : '#fff8e0';
    const mid = mimic ? '#7a28b8' : '#ffb347';
    const rim = mimic ? '#1a0618' : '#ff6a18';
    trail(ctx, 78, 16, mimic ? 'rgba(72, 16, 96, 0.88)' : 'rgba(255, 180, 70, 0.72)');
    glow(ctx, 0, 0, shot.radius + 34, core, mimic ? 'rgba(40, 8, 48, 0)' : 'rgba(255, 140, 40, 0)');
    glow(ctx, 0, 0, shot.radius + 16, mid, 'rgba(255, 80, 20, 0)');
    glow(ctx, 0, 0, shot.radius * 0.85, '#ffffff', rim);
    for (let i = 0; i < 6; i++) {
      const a = time * 16 + i * 1.15;
      const spiral = 10 + (i % 3) * 4;
      spawnParticle(
        shot.x + Math.cos(a) * spiral,
        shot.y + Math.sin(a) * spiral,
        Math.cos(a) * 30 - shot.vx * 0.08,
        Math.sin(a) * 30,
        0.38,
        2.8,
        mid,
        -4,
      );
    }
  } else if (glyph === 'unicorn') {
    trail(ctx, 132, 12, 'rgba(255, 255, 255, 0.92)');
    ctx.lineCap = 'round';
    ctx.strokeStyle = 'rgba(255, 70, 160, 0.95)';
    ctx.lineWidth = 11;
    ctx.beginPath();
    ctx.moveTo(-108, -8);
    ctx.lineTo(38, -5);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(70, 210, 255, 0.95)';
    ctx.beginPath();
    ctx.moveTo(-108, 8);
    ctx.lineTo(38, 5);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(255, 220, 80, 0.95)';
    ctx.lineWidth = 4.4;
    ctx.beginPath();
    ctx.moveTo(-96, -1.6);
    ctx.lineTo(40, -0.6);
    ctx.stroke();
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(-84, 0);
    ctx.lineTo(48, 0);
    ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.moveTo(58, 0);
    ctx.lineTo(38, -7);
    ctx.lineTo(38, 7);
    ctx.closePath();
    ctx.fill();
    glow(ctx, 40, 0, 22, '#ffffff', 'rgba(180, 220, 255, 0)');
  } else if (glyph === 'djinni' || shot.shot === 'wind') {
    const silver = mimic ? 'rgba(214, 176, 255, 0.95)' : 'rgba(214, 236, 255, 0.96)';
    const wash = mimic ? 'rgba(150, 110, 220, 0.55)' : 'rgba(120, 186, 230, 0.62)';
    ctx.globalCompositeOperation = 'source-over';
    const funnel = ctx.createLinearGradient(-86, 0, 28, 0);
    funnel.addColorStop(0, mimic ? 'rgba(48, 24, 78, 0.15)' : 'rgba(70, 110, 150, 0.12)');
    funnel.addColorStop(0.45, mimic ? 'rgba(92, 58, 150, 0.55)' : 'rgba(150, 196, 230, 0.62)');
    funnel.addColorStop(1, mimic ? 'rgba(220, 190, 255, 0.82)' : 'rgba(226, 242, 255, 0.88)');
    ctx.fillStyle = funnel;
    ctx.beginPath();
    ctx.moveTo(-88, 0);
    ctx.quadraticCurveTo(-36, -34, 18, -20);
    ctx.quadraticCurveTo(36, 0, 18, 20);
    ctx.quadraticCurveTo(-36, 34, -88, 0);
    ctx.fill();
    ctx.globalCompositeOperation = 'lighter';
    glow(ctx, 8, 0, 52, wash, 'rgba(40, 80, 130, 0)');
    ctx.lineCap = 'round';
    for (let i = 0; i < 9; i++) {
      const spin = time * 14 + i * 0.7;
      const back = 22 - i * 12;
      const wide = 22 - i * 1.6;
      ctx.strokeStyle = silver;
      ctx.globalAlpha = 0.98 - i * 0.05;
      ctx.lineWidth = 3.6;
      ctx.beginPath();
      ctx.ellipse(back, Math.sin(spin) * 3.2, Math.max(5, wide * 0.42), Math.max(7, wide), spin * 0.4, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
    ctx.fillStyle = mimic ? 'rgba(236, 220, 255, 0.95)' : 'rgba(244, 250, 255, 0.96)';
    ctx.beginPath();
    ctx.ellipse(24, 0, 14, 9, 0, 0, Math.PI * 2);
    ctx.fill();
    spawnParticle(shot.x, shot.y, -shot.vx * 0.12, -28, 0.44, 3.4, silver, 6);
    spawnParticle(shot.x - 12, shot.y + 8, -34, 18, 0.36, 3.2, 'rgba(196, 184, 150, 0.92)', 34);
    spawnParticle(shot.x - 6, shot.y - 8, -22, -14, 0.3, 2.6, 'rgba(168, 156, 124, 0.88)', 24);
    spawnParticle(shot.x - 18, shot.y + 2, -40, 8, 0.32, 2.8, 'rgba(150, 138, 108, 0.86)', 28);
  } else if (shot.shot === 'boulder') {
    drawBoulder(ctx, shot, glyph === 'troll', time);
  } else if (glyph === 'valkyrie' || shot.shot === 'spear') {
    trail(ctx, 124, 14, mimic ? 'rgba(190, 130, 255, 0.78)' : 'rgba(255, 214, 120, 0.86)');
    ctx.strokeStyle = mimic ? 'rgba(230, 190, 255, 0.92)' : 'rgba(255, 232, 160, 0.95)';
    ctx.lineWidth = 4.2;
    ctx.beginPath();
    ctx.moveTo(-108, Math.sin(time * 14) * 14);
    ctx.quadraticCurveTo(-42, -24, 12, 0);
    ctx.stroke();
    ctx.strokeStyle = mimic ? 'rgba(180, 120, 240, 0.7)' : 'rgba(255, 196, 80, 0.72)';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(-100, Math.sin(time * 14 + 1.2) * 10);
    ctx.quadraticCurveTo(-40, 18, 8, 2);
    ctx.stroke();
    ctx.globalCompositeOperation = 'source-over';
    ctx.strokeStyle = mimic ? '#cbb6ff' : '#c4922e';
    ctx.lineWidth = 7.2;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-64, 0);
    ctx.lineTo(30, 0);
    ctx.stroke();
    ctx.strokeStyle = mimic ? '#f4ecff' : '#ffe7a8';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(-62, -1.6);
    ctx.lineTo(28, -1.6);
    ctx.stroke();
    ctx.fillStyle = mimic ? '#f3e8ff' : '#fff6d4';
    ctx.beginPath();
    ctx.moveTo(60, 0);
    ctx.lineTo(26, -13);
    ctx.lineTo(32, 0);
    ctx.lineTo(26, 13);
    ctx.closePath();
    ctx.fill();
    ctx.globalCompositeOperation = 'lighter';
    glow(ctx, 38, 0, 20, '#fff8e4', 'rgba(255, 200, 80, 0)');
  } else if (glyph === 'archer' || shot.shot === 'arrow') {
    trail(ctx, 128, 7, 'rgba(255, 250, 230, 0.95)');
    ctx.globalCompositeOperation = 'source-over';
    ctx.strokeStyle = '#d8c49a';
    ctx.lineWidth = 3.4;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-42, 0);
    ctx.lineTo(22, 0);
    ctx.stroke();
    ctx.fillStyle = '#f4efe4';
    ctx.beginPath();
    ctx.moveTo(-42, 0);
    ctx.lineTo(-34, -6);
    ctx.lineTo(-30, 0);
    ctx.lineTo(-34, 6);
    ctx.closePath();
    ctx.fill();
    ctx.globalCompositeOperation = 'lighter';
    ctx.strokeStyle = '#fffef6';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(-40, -1.2);
    ctx.lineTo(20, -1.2);
    ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.moveTo(40, 0);
    ctx.lineTo(20, -7);
    ctx.lineTo(20, 7);
    ctx.closePath();
    ctx.fill();
    glow(ctx, 28, 0, 18, '#ffffff', 'rgba(255, 230, 160, 0)');
  } else if (glyph === 'sorceress' || shot.shot === 'lightning') {
    glow(ctx, 0, 0, 22, 'rgba(245, 235, 255, 0.95)', 'rgba(140, 60, 220, 0)');
    jagged(ctx, -18, 0, 16, 0, time * 36 + shot.x, mimic ? '#e8d4ff' : '#ffffff', 2.4, true);
  } else if (glyph === 'dragon' || shot.shot === 'breath') {
    ctx.globalCompositeOperation = 'source-over';
    ctx.fillStyle = 'rgba(10, 2, 2, 0.72)';
    ctx.beginPath();
    ctx.moveTo(-118, -6);
    for (let i = 0; i <= 8; i++) {
      const f = i / 8;
      const x = -118 + f * 156;
      const y = -8 - f * 28 + Math.sin(time * 16 + i * 1.7) * (4 + f * 8);
      ctx.lineTo(x, y);
    }
    ctx.lineTo(48, 0);
    for (let i = 8; i >= 0; i--) {
      const f = i / 8;
      const x = -118 + f * 156;
      const y = 8 + f * 28 + Math.sin(time * 14 + i * 1.3 + 2) * (4 + f * 8);
      ctx.lineTo(x, y);
    }
    ctx.closePath();
    ctx.fill();
    ctx.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 7; i++) {
      const f = i / 6;
      const x = -96 + f * 128;
      const wobble = Math.sin(time * 18 + i * 1.9) * (3 + f * 7);
      glow(ctx, x, wobble, 16 + f * 18, `rgba(${90 + f * 90}, ${8 + f * 18}, 6, ${0.55 + f * 0.25})`, 'rgba(20, 0, 0, 0)');
      glow(ctx, x + 6, wobble * 0.4, 8 + f * 8, `rgba(255, ${70 + f * 50}, 24, ${0.35 + f * 0.2})`, 'rgba(40, 4, 0, 0)');
    }
    glow(ctx, 22, 0, 28, 'rgba(190, 28, 12, 0.72)', 'rgba(20, 0, 0, 0)');
    ctx.globalAlpha = 0.32;
    glow(ctx, 4, Math.sin(time * 18) * 7, 34, 'rgba(255, 110, 36, 0.5)', 'rgba(60, 8, 0, 0)');
    ctx.globalAlpha = 1;
    spawnParticle(shot.x, shot.y, -38, -28, 0.5, 4.0, 'rgba(180, 28, 12, 0.95)', -6);
    spawnParticle(shot.x - 14, shot.y, -24, 12, 0.44, 5.2, 'rgba(16, 6, 6, 0.78)', -2);
    spawnParticle(shot.x - 6, shot.y + 4, -18, -16, 0.36, 3.2, 'rgba(255, 92, 28, 0.8)', -4);
    spawnParticle(shot.x - 22, shot.y - 8, -30, -10, 0.4, 4.6, 'rgba(28, 6, 4, 0.8)', -3);
  } else if (glyph === 'basilisk') {
    glow(ctx, 14, 0, 22, 'rgba(200, 255, 120, 0.95)', 'rgba(40, 90, 10, 0)');
    ctx.strokeStyle = 'rgba(180, 255, 90, 0.95)';
    ctx.lineWidth = 5.5;
    ctx.beginPath();
    ctx.moveTo(-12, -7);
    ctx.lineTo(26, -7);
    ctx.moveTo(-12, 7);
    ctx.lineTo(26, 7);
    ctx.stroke();
  } else if (glyph === 'manticore' || shot.shot === 'quill') {
    ctx.globalCompositeOperation = 'source-over';
    for (const dy of [-28, -14, 0, 14, 28]) {
      ctx.strokeStyle = mimic ? '#14061c' : '#0c0408';
      ctx.lineWidth = 6.2;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(-40, dy);
      ctx.lineTo(32, dy * 0.2);
      ctx.stroke();
      ctx.fillStyle = mimic ? '#24102e' : '#180810';
      ctx.beginPath();
      ctx.moveTo(40, dy * 0.16);
      ctx.lineTo(24, dy * 0.2 - 4);
      ctx.lineTo(24, dy * 0.2 + 4);
      ctx.fill();
    }
    ctx.globalCompositeOperation = 'lighter';
    for (const dy of [-28, -14, 0, 14, 28]) {
      ctx.strokeStyle = mimic ? 'rgba(186, 104, 236, 0.95)' : 'rgba(220, 52, 118, 0.95)';
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.moveTo(-34, dy);
      ctx.lineTo(32, dy * 0.2);
      ctx.stroke();
    }
    glow(ctx, 16, 0, 26, 'rgba(190, 42, 118, 0.62)', 'rgba(40, 0, 20, 0)');
  } else {
    glow(ctx, 0, 0, Math.max(14, shot.radius + 10), '#fff8e4', 'rgba(255, 210, 120, 0)');
  }

  if (mimic) {
    ctx.globalCompositeOperation = 'source-over';
    glow(ctx, 0, 0, 28, 'rgba(48, 8, 62, 0.55)', 'rgba(16, 0, 18, 0)');
    ctx.globalCompositeOperation = 'lighter';
    glow(ctx, 0, 0, 20, 'rgba(168, 72, 220, 0.5)', 'rgba(40, 0, 50, 0)');
  }
  ctx.restore();
}

const FIRE_SCALE = 2;
const FIRE_W = 170;
const FIRE_H = 150;
const FIRE_LW = FIRE_W * FIRE_SCALE;
const FIRE_LH = FIRE_H * FIRE_SCALE;
let fireCanvas: HTMLCanvasElement | null = null;
let fireCtx: CanvasRenderingContext2D | null = null;
let fireImage: ImageData | null = null;

function fadeCurve(t: number): number {
  return t * t * (3 - 2 * t);
}

function hash2(ix: number, iy: number): number {
  return hash(ix * 19.19 + iy * 47.13);
}

const NOISE_SIZE = 256;
const NOISE_MASK = NOISE_SIZE - 1;
let noiseLut: Float32Array | null = null;

function ensureNoise(): Float32Array {
  if (!noiseLut) {
    noiseLut = new Float32Array(NOISE_SIZE * NOISE_SIZE);
    for (let y = 0; y < NOISE_SIZE; y++) {
      for (let x = 0; x < NOISE_SIZE; x++) noiseLut[y * NOISE_SIZE + x] = hash2(x, y);
    }
  }
  return noiseLut;
}

function noise2(x: number, y: number): number {
  const lut = ensureNoise();
  const x0 = Math.floor(x);
  const y0 = Math.floor(y);
  const fx = fadeCurve(x - x0);
  const fy = fadeCurve(y - y0);
  const ix0 = x0 & NOISE_MASK;
  const iy0 = y0 & NOISE_MASK;
  const ix1 = (ix0 + 1) & NOISE_MASK;
  const iy1 = (iy0 + 1) & NOISE_MASK;
  const a = lut[iy0 * NOISE_SIZE + ix0];
  const b = lut[iy0 * NOISE_SIZE + ix1];
  const c = lut[iy1 * NOISE_SIZE + ix0];
  const d = lut[iy1 * NOISE_SIZE + ix1];
  const top = a + (b - a) * fx;
  const bot = c + (d - c) * fx;
  return top + (bot - top) * fy;
}

function fbm(x: number, y: number): number {
  return noise2(x, y) * 0.55 + noise2(x * 2.07 + 13.2, y * 2.07 + 7.4) * 0.3 + noise2(x * 4.15 + 29.1, y * 4.15 + 3.6) * 0.15;
}

function fbmWarp(x: number, y: number): number {
  return noise2(x, y) * 0.65 + noise2(x * 2.07 + 13.2, y * 2.07 + 7.4) * 0.35;
}

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = Math.max(0, Math.min(1, (x - edge0) / Math.max(0.0001, edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

function fireRamp(v: number, mimic: boolean): [number, number, number] {
  const t = Math.max(0, Math.min(1, v));
  if (mimic) {
    if (t < 0.28) return [36 + t * 220, 6 + t * 18, 52 + t * 140];
    if (t < 0.62) return [98 + (t - 0.28) * 280, 12 + (t - 0.28) * 70, 96 + (t - 0.28) * 220];
    if (t < 0.86) return [194 + (t - 0.62) * 180, 36 + (t - 0.62) * 280, 172 + (t - 0.62) * 180];
    return [238 + (t - 0.86) * 120, 104 + (t - 0.86) * 900, 216 + (t - 0.86) * 260];
  }
  if (t < 0.14) return [18 + t * 520, 1 + t * 16, 0];
  if (t < 0.32) return [92 + (t - 0.14) * 620, 4 + (t - 0.14) * 90, 0];
  if (t < 0.5) return [204 + (t - 0.32) * 220, 20 + (t - 0.32) * 280, 2 + (t - 0.32) * 10];
  if (t < 0.68) return [244, 70 + (t - 0.5) * 420, 4 + (t - 0.5) * 40];
  if (t < 0.84) return [255, 146 + (t - 0.68) * 420, 12 + (t - 0.68) * 180];
  if (t < 0.94) return [255, 214 + (t - 0.84) * 280, 42 + (t - 0.84) * 520];
  return [255, 242 + (t - 0.94) * 180, 96 + (t - 0.94) * 1800];
}

function ensureFire(): CanvasRenderingContext2D | null {
  if (typeof document === 'undefined') return null;
  if (!fireCanvas) {
    fireCanvas = document.createElement('canvas');
    fireCanvas.width = FIRE_W;
    fireCanvas.height = FIRE_H;
    fireCtx = fireCanvas.getContext('2d');
    if (fireCtx) fireImage = fireCtx.createImageData(FIRE_W, FIRE_H);
  }
  return fireCtx;
}

function paintFireField(radius: number, time: number, life: number, mimic: boolean, ball: boolean): void {
  if (!fireImage) return;
  const data = fireImage.data;
  const cx = FIRE_LW * 0.5;
  const cy = FIRE_LH * 0.52;
  const fade = ball ? 1 : Math.max(0, 1 - Math.max(0, life - 0.64) / 0.36);
  const fillLife = ball ? 1 : Math.max(0, 1 - smoothstep(0.28, 0.86, life));
  const grow = ball ? 1 : Math.min(1, Math.max(0, (life - 0.16) / 0.5));
  const wall = ball ? 0 : 30 + 16 * grow;
  const tongueLen = ball ? 0 : 20 + 16 * grow;
  const reach = radius + (ball ? 58 : 62);
  data.fill(0);
  const x0 = Math.max(0, Math.floor((cx - reach - 2) / FIRE_SCALE));
  const x1 = Math.min(FIRE_W - 1, Math.ceil((cx + reach + 2) / FIRE_SCALE));
  const y0 = Math.max(0, Math.floor((cy - reach * 0.9 - 2) / FIRE_SCALE));
  const y1 = Math.min(FIRE_H - 1, Math.ceil((cy + reach * 0.9 + 2) / FIRE_SCALE));
  for (let y = y0; y <= y1; y++) {
    for (let x = x0; x <= x1; x++) {
      const px = x * FIRE_SCALE;
      const py = y * FIRE_SCALE;
      const dx = px - cx;
      const dy = (py - cy) / 0.9;
      const d = Math.hypot(dx, dy) + 0.001;
      const i = (y * FIRE_W + x) * 4;
      if (d > reach) {
        data[i + 3] = 0;
        continue;
      }
      const rx = dx / d;
      const ry = dy / d;
      const flow = time * (ball ? 28 : 20);
      const wx = fbmWarp(px * 0.042 + time * 0.35, py * 0.042 - flow * 0.09);
      const wy = fbmWarp(px * 0.042 + 18 - time * 0.28, py * 0.042 + 9 - flow * 0.08);
      const warp = ball ? 18 : 34;
      const sx = px + (wx - 0.5) * warp;
      const sy = py + (wy - 0.5) * warp;
      const n = fbm(sx * 0.078 - rx * flow * 0.09, sy * 0.074 - ry * flow * 0.09 - flow * 0.14);
      const n2 = fbm(sx * 0.16 + 11, sy * 0.15 - flow * 0.18 + 8);
      const n3 = fbm(sx * 0.3 - 7, sy * 0.27 - flow * 0.24 + 3);
      const signed = n * 2 - 1;
      const ridge = 1 - Math.abs(n2 * 2 - 1);
      const ridge2 = 1 - Math.abs(n3 * 2 - 1);
      const up = Math.max(0, -dy / d);
      if (ball) {
        const edgeR = radius * (0.9 + signed * 0.16) + up * (26 + n * 34) + (ridge - 0.5) * 10;
        const body = Math.max(0, 1 - d / Math.max(8, edgeR));
        const core = Math.max(0, 1 - d / (radius * 0.38));
        const inten = Math.min(1.28, body ** 0.5 * (0.78 + 0.34 * n) + core ** 1.15 * 0.95);
        const outside = d - edgeR;
        const fringe = outside > -3 && outside < 22 ? Math.exp(-((outside / 9.2) ** 2)) * 0.82 : 0;
        if (inten < 0.035 && fringe < 0.045) {
          data[i + 3] = 0;
          continue;
        }
        if (inten < 0.035) {
          data[i] = mimic ? 92 : 176;
          data[i + 1] = mimic ? 18 : 22;
          data[i + 2] = mimic ? 110 : 8;
          data[i + 3] = Math.round(Math.min(0.86, fringe) * 255);
          continue;
        }
        const [r, g, b] = fireRamp(Math.min(1, inten ** 0.82), mimic);
        data[i] = Math.max(0, Math.min(255, r));
        data[i + 1] = Math.max(0, Math.min(255, g));
        data[i + 2] = Math.max(0, Math.min(255, b));
        data[i + 3] = Math.round(Math.min(1, smoothstep(0.035, 0.2, inten)) * 255);
        continue;
      }
      const edgeDisp =
        signed * tongueLen * 0.62 + (ridge - 0.52) * tongueLen * 0.78 + up * tongueLen * 0.32 * Math.max(0, ridge);
      const front = radius + edgeDisp;
      const back = radius - wall + signed * wall * 0.42 - (ridge2 - 0.5) * wall * 0.28;
      const din = front - d;
      const wallProf = smoothstep(-5, 9, din) * (1 - smoothstep(wall * 0.48, wall * 1.12, Math.max(0, din)));
      const filament = Math.max(0.28, Math.min(1.2, 0.52 + 0.34 * n3 + 0.28 * n2));
      const depth = Math.max(0, Math.min(1, din / Math.max(8, wall * 0.9)));
      const ring = wallProf * filament ** 1.15 * (0.52 + 0.5 * depth) * (0.78 + 0.28 * ridge2);
      const lip = Math.exp(-(((din - wall * 0.52) / Math.max(5, wall * 0.2)) ** 2)) * wallProf;
      const inside = 1 - smoothstep(back - 22, back + 12, d);
      const holes = Math.max(0.12, Math.min(1, 0.28 + signed * 0.55 + n2 * 0.42 + ridge * 0.18));
      const fill = inside * holes ** 1.15 * (0.42 + 0.5 * (1 - d / Math.max(radius, 1))) * (0.22 + 0.78 * fillLife);
      const core = Math.max(0, 1 - d / (radius * (0.26 + fillLife * 0.16))) ** 1.25 * (0.35 + 0.65 * fillLife);
      const inten = Math.max(0, Math.min(1.22, ring * 0.92 + lip * 0.18 + fill * 0.78 + core * 1.18)) * fade;
      const outside = d - front;
      const fringe = outside > -5 && outside < 24 ? Math.exp(-((outside / 10.4) ** 2)) * fade * (0.58 + 0.4 * ridge) : 0;
      if (inten < 0.028 && fringe < 0.04) {
        data[i + 3] = 0;
        continue;
      }
      if (inten < 0.028) {
        data[i] = mimic ? 118 : 188;
        data[i + 1] = mimic ? 20 : 24;
        data[i + 2] = mimic ? 128 : 6;
        data[i + 3] = Math.round(Math.min(0.9, fringe) * 255);
        continue;
      }
      const [r, g, b] = fireRamp(Math.min(1, inten ** 0.96), mimic);
      data[i] = Math.max(0, Math.min(255, r));
      data[i + 1] = Math.max(0, Math.min(255, g));
      data[i + 2] = Math.max(0, Math.min(255, b));
      data[i + 3] = Math.round(Math.min(1, smoothstep(0.028, 0.18, inten) * 0.96) * 255);
    }
  }
}

function drawFireField(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  worldRadius: number,
  time: number,
  life: number,
  mimic: boolean,
  ball: boolean,
): void {
  const g = ensureFire();
  if (!g || !fireCanvas || !fireImage) {
    glow(ctx, x, y, worldRadius, 'rgba(255, 180, 60, 0.7)', 'rgba(180, 30, 0, 0)');
    return;
  }
  const frontPx = ball ? 70 : 92;
  paintFireField(frontPx, time, life, mimic, ball);
  g.putImageData(fireImage, 0, 0);
  const drawW = ball ? Math.max(286, worldRadius * 3.35) : Math.max(196, worldRadius * (FIRE_LW / frontPx));
  const drawH = drawW * (FIRE_LH / FIRE_LW);
  ctx.save();
  ctx.globalCompositeOperation = 'source-over';
  ctx.imageSmoothingEnabled = true;
  ctx.drawImage(fireCanvas, x - drawW / 2, y - drawH / 2, drawW, drawH);
  ctx.restore();
}

function drawPhoenixNova(ctx: CanvasRenderingContext2D, zone: Zone, mimic: boolean, time: number): void {
  const radius = zoneRadius(zone);
  const life = zone.age / Math.max(0.001, zone.duration);
  const fade = Math.max(0, 1 - Math.max(0, life - 0.68) / 0.32);
  const grow = Math.min(1, life);
  const fillLife = Math.max(0, 1 - life / 0.78);
  const nova = smoothstep(0.2, 0.34, life) * fade;
  const outer = radius;

  ctx.save();
  ctx.translate(zone.x, zone.y + 36);
  ctx.scale(1, 0.42);
  ctx.globalCompositeOperation = 'source-over';
  glow(ctx, 0, 0, Math.max(40, outer * 1.12), `rgba(36, 8, 2, ${0.62 * nova})`, 'rgba(10, 3, 0, 0)');
  ctx.globalCompositeOperation = 'lighter';
  glow(ctx, 0, 0, Math.max(32, outer * 0.98), `rgba(255, 92, 16, ${0.5 * nova})`, 'rgba(40, 8, 0, 0)');
  glow(ctx, 0, 0, Math.max(22, outer * 0.42), `rgba(255, 196, 72, ${0.34 * fade})`, 'rgba(80, 20, 0, 0)');
  ctx.restore();

  if (nova > 0.03) {
    ctx.save();
    ctx.globalAlpha = Math.min(1, nova);
    drawFireField(ctx, zone.x, zone.y, outer, time, life, mimic, false);
    ctx.restore();
  }

  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  glow(
    ctx,
    zone.x,
    zone.y,
    Math.max(22, 46 * (0.45 + fillLife * 0.55)),
    mimic ? `rgba(245, 220, 255, ${0.7 * fade})` : `rgba(255, 248, 220, ${0.78 * fade})`,
    'rgba(255, 140, 28, 0)',
  );

  const shock = outer + 22 + grow * 8;
  ctx.strokeStyle = mimic
    ? `rgba(230, 190, 255, ${0.42 * fade * nova})`
    : `rgba(255, 236, 196, ${0.62 * fade * Math.max(0.35, nova)})`;
  ctx.lineWidth = 3.6;
  ctx.beginPath();
  for (let i = 0; i <= 56; i++) {
    const a = (i / 56) * Math.PI * 2;
    const r = shock * (1 + (hash(i * 2.2 + time * 1.4) - 0.5) * 0.04);
    const px = zone.x + Math.cos(a) * r;
    const py = zone.y + Math.sin(a) * r * 0.92;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.stroke();
  ctx.restore();

  for (let i = 0; i < 10; i++) {
    const a = hash(time * 9 + i * 3.7) * Math.PI * 2;
    const r = outer * (0.18 + hash(time * 5 + i * 2.1) * 0.78);
    spawnParticle(
      zone.x + Math.cos(a) * r,
      zone.y + Math.sin(a) * r * 0.88,
      Math.cos(a + 1.2) * 58,
      -48 - hash(i + time) * 34,
      0.55,
      2.8,
      mimic ? 'rgba(210, 140, 255, 0.95)' : i % 3 === 0 ? 'rgba(255, 236, 170, 0.95)' : 'rgba(255, 168, 54, 0.95)',
      -16,
    );
  }
}

function drawBansheeRings(ctx: CanvasRenderingContext2D, zone: Zone, mimic: boolean, time: number): void {
  const radius = zoneRadius(zone);
  const fade = Math.max(0, 1 - zone.age / Math.max(0.001, zone.duration));
  ctx.globalCompositeOperation = 'source-over';
  glow(ctx, zone.x, zone.y, radius * 0.92, `rgba(28, 78, 62, ${0.28 * fade})`, 'rgba(8, 20, 16, 0)');
  ctx.globalCompositeOperation = 'lighter';
  glow(ctx, zone.x, zone.y, radius * 0.88, `rgba(90, 220, 180, ${0.34 * fade})`, 'rgba(12, 40, 32, 0)');
  for (let i = 0; i < 6; i++) {
    const ring = radius * (0.28 + i * 0.14);
    ctx.strokeStyle = mimic ? `rgba(176, 120, 230, ${0.88 * fade})` : `rgba(132, 236, 204, ${0.95 * fade})`;
    ctx.lineWidth = 5 - i * 0.35;
    ctx.beginPath();
    ctx.ellipse(zone.x, zone.y, ring, ring * 0.92, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = mimic ? `rgba(220, 180, 255, ${0.4 * fade})` : `rgba(196, 255, 230, ${0.45 * fade})`;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.ellipse(zone.x, zone.y, ring, ring * 0.92, 0, 0, Math.PI * 2);
    ctx.stroke();
  }
  for (let i = 0; i < 8; i++) {
    const a = time * 2.2 + i * 0.9;
    const r = radius * (0.38 + (i % 3) * 0.16);
    ctx.fillStyle = `rgba(156, 236, 206, ${0.55 * fade})`;
    ctx.beginPath();
    ctx.ellipse(zone.x + Math.cos(a) * r, zone.y + Math.sin(a) * r * 0.8, 14, 26, a, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = `rgba(220, 255, 240, ${0.38 * fade})`;
    ctx.beginPath();
    ctx.ellipse(zone.x + Math.cos(a) * r, zone.y + Math.sin(a) * r * 0.8 - 12, 8, 14, a, 0, Math.PI * 2);
    ctx.fill();
  }
  spawnParticle(zone.x + Math.cos(time * 4) * radius * 0.55, zone.y, 0, -30, 0.55, 3.4, 'rgba(160, 240, 210, 0.85)', -6);
}

export function drawZoneFx(ctx: CanvasRenderingContext2D, zone: Zone, owner: Fighter, time: number): void {
  ctx.save();
  if (zone.shot === 'flame') drawPhoenixNova(ctx, zone, owner.mimic, time);
  else drawBansheeRings(ctx, zone, owner.mimic, time);
  ctx.restore();
}

export function phoenixHidesSprite(zone: Zone): boolean {
  const life = zone.age / Math.max(0.001, zone.duration);
  return life > 0.06 && life < 0.76;
}

export function drawPhoenixForm(ctx: CanvasRenderingContext2D, fighter: Fighter, zone: Zone, time: number): void {
  const life = zone.age / Math.max(0.001, zone.duration);
  const wind = Math.max(0, 1 - life / 0.14);
  const ball = smoothstep(0.04, 0.1, life) * (1 - smoothstep(0.52, 0.72, life));
  const pulse = 1 + Math.sin(time * 18) * 0.05;
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  if (wind > 0.05) {
    glow(ctx, 0, -6, 90 * wind, `rgba(255, 230, 160, ${0.7 * wind})`, 'rgba(255, 120, 20, 0)');
    const wing = Math.sin(time * 12);
    for (const side of [-1, 1]) {
      for (let i = 0; i < 9; i++) {
        const f = i / 8;
        glow(
          ctx,
          side * (18 + f * 70),
          -10 - f * (36 + 12 * wing) + f * f * 18,
          13 - f * 5,
          `rgba(255, 245, 210, ${0.55 * wind})`,
          'rgba(255, 160, 40, 0)',
        );
      }
    }
  }
  if (ball > 0.04) {
    ctx.globalCompositeOperation = 'source-over';
    glow(ctx, 0, 4, 118 * pulse, `rgba(255, 92, 16, ${0.55 * ball})`, 'rgba(80, 12, 0, 0)');
    ctx.globalAlpha = ball;
    if (life < 0.4) drawFireField(ctx, 0, -6, 92 * pulse, time, life, fighter.mimic, true);
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = 'lighter';
    glow(ctx, 0, -4, 36 * pulse, `rgba(255, 252, 236, ${0.72 * ball})`, 'rgba(255, 180, 50, 0)');
    glow(ctx, 0, -3, 14 * pulse, `rgba(255, 255, 255, ${0.88 * ball})`, 'rgba(255, 220, 120, 0)');
    const wing = Math.sin(time * 12);
    for (const side of [-1, 1]) {
      for (let i = 0; i < 7; i++) {
        const f = i / 6;
        glow(
          ctx,
          side * (22 + f * 58),
          -8 - f * (28 + 10 * wing) + f * f * 16,
          11 - f * 4,
          `rgba(255, 244, 214, ${0.28 * ball})`,
          'rgba(255, 150, 40, 0)',
        );
      }
    }
  }
  for (let i = 0; i < 3; i++) {
    const a = time * 9 + i * 1.4;
    spawnParticle(fighter.x, fighter.y, Math.cos(a) * 48, Math.sin(a) * 22 - 36, 0.38, 2.8, 'rgba(255, 210, 90, 0.95)', -8);
  }
  ctx.restore();
}

export function drawMelee(ctx: CanvasRenderingContext2D, fighter: Fighter): void {
  if (fighter.swing <= 0) return;
  const duration = Math.max(0.05, fighter.attack.duration || 0.2);
  const t = Math.min(1, fighter.swing / duration);
  const sweep = (1 - t) * 1.7;
  ctx.save();
  ctx.translate(fighter.x, fighter.y);
  ctx.rotate(fighter.facing);
  if (fighter.glyph === 'goblin' || fighter.attack.shot === 'club') {
    ctx.globalCompositeOperation = 'source-over';
    ctx.save();
    ctx.scale(1, 0.42);
    ctx.strokeStyle = `rgba(92, 78, 28, ${0.9 * t})`;
    ctx.lineWidth = 14;
    ctx.beginPath();
    ctx.arc(36, 42, 28 + (1 - t) * 34, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = `rgba(70, 86, 32, ${0.7 * t})`;
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.arc(36, 42, 16 + (1 - t) * 22, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
    ctx.save();
    ctx.rotate(-1.55 + sweep);
    ctx.fillStyle = 'rgba(62, 42, 22, 0.98)';
    ctx.beginPath();
    ctx.moveTo(10, -5);
    ctx.lineTo(68, -7);
    ctx.lineTo(70, 7);
    ctx.lineTo(10, 6);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = 'rgba(92, 68, 34, 0.98)';
    ctx.beginPath();
    ctx.moveTo(64, -14);
    ctx.lineTo(98, -18);
    ctx.lineTo(112, -8);
    ctx.lineTo(110, 12);
    ctx.lineTo(94, 18);
    ctx.lineTo(64, 13);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = 'rgba(28, 20, 10, 0.95)';
    ctx.lineWidth = 2.4;
    ctx.stroke();
    ctx.fillStyle = 'rgba(48, 36, 18, 0.8)';
    ctx.beginPath();
    ctx.ellipse(86, -6, 7, 3.4, -0.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(70, 52, 26, 0.85)';
    ctx.beginPath();
    ctx.arc(98, 6, 4.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    ctx.globalCompositeOperation = 'lighter';
    ctx.strokeStyle = `rgba(98, 108, 38, ${0.72 * t})`;
    ctx.lineWidth = 12;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.arc(10, -6, 62, -1.7 + sweep, -0.15 + sweep);
    ctx.stroke();
    spawnParticle(fighter.x + 42, fighter.y + 18, 30, -18, 0.34, 4.4, 'rgba(110, 92, 52, 0.92)', 36);
    spawnParticle(fighter.x + 28, fighter.y + 22, -18, -10, 0.3, 3.6, 'rgba(86, 74, 42, 0.88)', 30);
    spawnParticle(fighter.x + 50, fighter.y + 16, 18, 8, 0.26, 3.2, 'rgba(72, 64, 36, 0.84)', 28);
  } else {
    ctx.globalCompositeOperation = 'lighter';
    for (let blur = 0; blur < 4; blur++) {
      const lag = blur * 0.18;
      ctx.strokeStyle = fighter.mimic
        ? `rgba(210, 160, 255, ${(0.18 + 0.16 * (3 - blur)) * t})`
        : `rgba(255, 232, 176, ${(0.2 + 0.18 * (3 - blur)) * t})`;
      ctx.lineWidth = 16 - blur * 2.4;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.arc(0, 0, 86 - blur * 3, -1.55 + sweep * 0.42 - lag, 0.42 + sweep * 0.12 - lag);
      ctx.stroke();
    }
    ctx.save();
    ctx.rotate(-1.05 + sweep);
    ctx.globalCompositeOperation = 'source-over';
    ctx.strokeStyle = fighter.mimic ? '#efe0ff' : '#f4f0e4';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(18, 0);
    ctx.lineTo(78, 0);
    ctx.stroke();
    ctx.fillStyle = fighter.mimic ? '#d8b8ff' : '#ffe7a8';
    ctx.beginPath();
    ctx.moveTo(86, 0);
    ctx.lineTo(70, -7);
    ctx.lineTo(70, 7);
    ctx.fill();
    ctx.restore();
    ctx.globalCompositeOperation = 'lighter';
    ctx.strokeStyle = `rgba(255, 255, 255, ${0.95 * t})`;
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    ctx.arc(0, 0, 90, -1.2 + sweep * 0.3, 0.38);
    ctx.stroke();
    glow(ctx, 68, 0, 26, `rgba(255, 250, 230, ${0.88 * t})`, 'rgba(255, 200, 80, 0)');
    spawnParticle(fighter.x + Math.cos(fighter.facing) * 62, fighter.y + Math.sin(fighter.facing) * 62, 22, -18, 0.22, 2.4, '#fff6d0', 8);
  }
  ctx.restore();
}

export function drawImpact(ctx: CanvasRenderingContext2D, impact: Impact, time: number): void {
  const fade = Math.max(0, impact.life / impact.max);
  ctx.save();
  ctx.translate(impact.x, impact.y);
  ctx.globalCompositeOperation = 'lighter';
  const glyph = impact.glyph;
  if (glyph === 'wizard' || impact.shot === 'fire') {
    glow(ctx, 0, 0, 52 * fade + 16, impact.mimic ? '#f0dcff' : '#fff8e0', 'rgba(255, 140, 40, 0)');
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2 + time;
      ctx.strokeStyle = impact.mimic ? `rgba(210, 160, 255, ${fade})` : `rgba(255, 230, 160, ${fade})`;
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(Math.cos(a) * 42 * fade, Math.sin(a) * 42 * fade);
      ctx.stroke();
    }
  } else if (glyph === 'unicorn') {
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      ctx.strokeStyle = `hsla(${i * 45}, 90%, 72%, ${fade})`;
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(Math.cos(a) * 30, Math.sin(a) * 30);
      ctx.stroke();
    }
    glow(ctx, 0, 0, 20, `rgba(255, 255, 255, ${fade})`, 'rgba(180, 220, 255, 0)');
  } else if (glyph === 'djinni' || impact.shot === 'wind') {
    ctx.strokeStyle = `rgba(220, 240, 255, ${fade})`;
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    ctx.arc(0, 0, 20 + (1 - fade) * 30, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(0, 0, 12 + (1 - fade) * 18, time * 8, time * 8 + 4);
    ctx.stroke();
  } else if (glyph === 'golem' || glyph === 'troll') {
    ctx.globalCompositeOperation = 'source-over';
    ctx.fillStyle = glyph === 'troll' ? `rgba(70, 78, 42, ${0.9 * fade})` : `rgba(90, 74, 56, ${0.92 * fade})`;
    for (let i = 0; i < 8; i++) {
      const a = impact.angle + i * 0.85;
      ctx.fillRect(Math.cos(a) * 18 * (1 - fade), Math.sin(a) * 14 * (1 - fade), 7, 5);
    }
  } else if (glyph === 'sorceress' || impact.shot === 'lightning') {
    glow(ctx, 0, 0, 36, `rgba(245, 235, 255, ${fade})`, 'rgba(120, 40, 200, 0)');
    jagged(ctx, -20, -8, 20, 10, time * 50, '#fff', 2.2, true);
  } else if (glyph === 'basilisk') {
    glow(ctx, 0, 0, 28, `rgba(180, 255, 90, ${fade})`, 'rgba(30, 70, 10, 0)');
    jagged(ctx, -16, 0, 16, 0, time * 40, 'rgba(190, 255, 110, 0.95)', 1.8, false);
  } else if (glyph === 'manticore' || impact.shot === 'quill') {
    glow(ctx, 0, 0, 22, `rgba(150, 50, 140, ${0.8 * fade})`, 'rgba(40, 10, 40, 0)');
    glow(ctx, 6, -4, 14, `rgba(80, 140, 50, ${0.5 * fade})`, 'rgba(20, 40, 10, 0)');
  } else if (glyph === 'knight' || impact.shot === 'sword') {
    glow(ctx, 0, 0, 34, `rgba(255, 245, 210, ${fade})`, 'rgba(255, 200, 80, 0)');
    for (let i = 0; i < 8; i++) {
      const a = impact.angle + (i - 3.5) * 0.32;
      ctx.strokeStyle = `rgba(255, 240, 190, ${fade})`;
      ctx.lineWidth = 2.0;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(Math.cos(a) * 30 * fade, Math.sin(a) * 30 * fade);
      ctx.stroke();
    }
  } else if (glyph === 'valkyrie' || impact.shot === 'spear') {
    glow(ctx, 0, 0, 26, `rgba(255, 240, 190, ${fade})`, 'rgba(255, 190, 60, 0)');
    ctx.strokeStyle = `rgba(255, 220, 140, ${0.75 * fade})`;
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.arc(-20, 0, 26, -0.9, 0.9);
    ctx.stroke();
  } else if (glyph === 'goblin' || impact.shot === 'club') {
    glow(ctx, 0, 0, 42, `rgba(150, 160, 70, ${0.8 * fade})`, 'rgba(40, 30, 10, 0)');
    ctx.save();
    ctx.scale(1, 0.42);
    ctx.strokeStyle = `rgba(120, 110, 46, ${0.85 * fade})`;
    ctx.lineWidth = 8;
    ctx.beginPath();
    ctx.arc(0, 18, 28 + (1 - fade) * 22, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  } else if (glyph === 'dragon' || impact.shot === 'breath') {
    glow(ctx, 0, 0, 34, `rgba(255, 80, 30, ${0.75 * fade})`, 'rgba(20, 0, 0, 0)');
  } else {
    glow(ctx, 0, 0, 20, `rgba(255, 250, 230, ${fade})`, 'rgba(255, 220, 140, 0)');
  }
  ctx.restore();
}

export function drawDecal(ctx: CanvasRenderingContext2D, decal: Decal): void {
  const fade = Math.max(0, decal.life / decal.max);
  ctx.save();
  ctx.translate(decal.x, decal.y);
  ctx.scale(1, 0.45);
  if (decal.kind === 'scorch' || decal.kind === 'burn') {
    glow(ctx, 0, 0, decal.radius * 1.4, `rgba(30, 12, 6, ${0.75 * fade})`, 'rgba(20, 8, 4, 0)');
    if (decal.kind === 'burn') glow(ctx, 0, 0, decal.radius * 0.75, `rgba(180, 40, 10, ${0.45 * fade})`, 'rgba(40, 0, 0, 0)');
  } else if (decal.kind === 'crack' || decal.kind === 'crater') {
    ctx.fillStyle = `rgba(24, 16, 12, ${0.4 * fade})`;
    ctx.beginPath();
    ctx.arc(0, 0, decal.radius * 0.85, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = `rgba(20, 14, 10, ${0.85 * fade})`;
    ctx.lineWidth = decal.kind === 'crater' ? 5.5 : 2.8;
    ctx.beginPath();
    ctx.arc(0, 0, decal.radius * 0.72, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(-decal.radius * 0.55, 0);
    ctx.lineTo(decal.radius * 0.15, 6);
    ctx.lineTo(decal.radius * 0.5, -4);
    ctx.stroke();
  } else {
    ctx.strokeStyle = `rgba(90, 100, 40, ${0.75 * fade})`;
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.arc(0, 0, decal.radius * (0.6 + 0.4 * fade), 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.restore();
}

export function drawLightningBeam(
  ctx: CanvasRenderingContext2D,
  from: Fighter,
  shot: Projectile,
  time: number,
): void {
  const x0 = from.x + Math.cos(from.facing) * 22;
  const y0 = from.y + Math.sin(from.facing) * 10 - 8;
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  jagged(ctx, x0, y0, shot.x, shot.y, time * 30 + from.x, 'rgba(132, 62, 230, 0.72)', 14, false);
  jagged(ctx, x0, y0, shot.x, shot.y, time * 30 + from.x + 4, 'rgba(196, 140, 255, 0.9)', 6.5, true);
  jagged(ctx, x0, y0, shot.x, shot.y, time * 30 + from.x, from.mimic ? '#ead8ff' : '#f7f2ff', 3.4, true);
  jagged(ctx, x0, y0, shot.x, shot.y, time * 30 + 11, 'rgba(255, 255, 255, 0.95)', 1.6, false);
  glow(ctx, x0, y0, 18, 'rgba(236, 214, 255, 0.9)', 'rgba(120, 40, 200, 0)');
  glow(ctx, shot.x, shot.y, 26, 'rgba(245, 235, 255, 0.95)', 'rgba(120, 40, 200, 0)');
  ctx.restore();
}

export function drawEyeBeams(
  ctx: CanvasRenderingContext2D,
  from: Fighter,
  shot: Projectile,
  time: number,
): void {
  const angle = Math.atan2(shot.vy, shot.vx);
  const nx = Math.cos(angle + Math.PI / 2);
  const ny = Math.sin(angle + Math.PI / 2);
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  glow(ctx, from.x + 8, from.y - 10, 16, 'rgba(190, 255, 100, 0.85)', 'rgba(40, 80, 10, 0)');
  glow(ctx, from.x - 4, from.y - 10, 16, 'rgba(190, 255, 100, 0.85)', 'rgba(40, 80, 10, 0)');
  for (const side of [-1, 1]) {
    const wobble = Math.sin(time * 20 + side) * 1.6;
    ctx.strokeStyle = 'rgba(120, 220, 50, 0.4)';
    ctx.lineWidth = 9;
    ctx.beginPath();
    ctx.moveTo(from.x + nx * 7 * side, from.y - 8 + ny * 7 * side);
    ctx.lineTo(shot.x + nx * 5 * side, shot.y + ny * 5 * side + wobble);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(210, 255, 120, 0.95)';
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.moveTo(from.x + nx * 7 * side, from.y - 8 + ny * 7 * side);
    ctx.lineTo(shot.x + nx * 5 * side, shot.y + ny * 5 * side);
    ctx.stroke();
  }
  ctx.restore();
}

export function drawMorphRipple(ctx: CanvasRenderingContext2D, fighter: Fighter, time: number): void {
  if (!fighter.mimic || time > 0.9) return;
  const fade = Math.max(0, 1 - time / 0.9);
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (let i = 0; i < 3; i++) {
    const ring = 20 + time * 76 + i * 12;
    ctx.strokeStyle = `rgba(180, 90, 230, ${0.6 * fade})`;
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.ellipse(fighter.x, fighter.y, ring, ring * 0.7, 0, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.restore();
}

export function foeInZone(combat: CombatState, fighter: Fighter): boolean {
  return combat.zones.some((zone) => {
    if (zone.shot !== 'scream') return false;
    const owner = combat.fighters[zone.owner];
    if (owner === fighter) return false;
    return Math.hypot(fighter.x - zone.x, fighter.y - zone.y) <= zoneRadius(zone) + fighter.radius;
  });
}
