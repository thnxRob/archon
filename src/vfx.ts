import type { CombatState, Decal, Fighter, Impact, Projectile, Zone } from './combat';
import { zoneRadius } from './combat';

const MAX_PARTICLES = 180;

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
}));

let lastTime = -1;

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
    particle.vy += 12 * dt;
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
    ctx.arc(particle.x, particle.y, particle.size * (0.6 + fade), 0, Math.PI * 2);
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
  const gradient = ctx.createRadialGradient(x, y, 0, x, y, radius);
  gradient.addColorStop(0, inner);
  gradient.addColorStop(1, outer);
  ctx.fillStyle = gradient;
  ctx.beginPath();
  ctx.arc(x, y, radius, 0, Math.PI * 2);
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
  const steps = Math.max(4, Math.min(14, Math.floor(len / 18)));
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(x0, y0);
  for (let i = 1; i < steps; i++) {
    const t = i / steps;
    const wobble = (hash(seed + i * 3.1) - 0.5) * 16;
    ctx.lineTo(x0 + dx * t + nx * wobble, y0 + dy * t + ny * wobble);
    if (branches && i % 3 === 0) {
      const bx = x0 + dx * t + nx * wobble;
      const by = y0 + dy * t + ny * wobble;
      const reach = 10 + hash(seed + i) * 16;
      ctx.moveTo(bx, by);
      ctx.lineTo(bx + nx * reach, by + ny * reach);
      ctx.moveTo(bx, by);
    }
  }
  ctx.lineTo(x1, y1);
  ctx.stroke();
}

function palette(mimic: boolean, light: boolean): { core: string; mid: string; edge: string } {
  if (mimic) return { core: '#f0d8ff', mid: '#8a4ad0', edge: 'rgba(40, 10, 50, 0)' };
  if (light) return { core: '#fff8e4', mid: '#ffd27a', edge: 'rgba(255, 210, 120, 0)' };
  return { core: '#ffe0f4', mid: '#c45cff', edge: 'rgba(80, 10, 40, 0)' };
}

export function drawCharge(ctx: CanvasRenderingContext2D, fighter: Fighter, time: number): void {
  const glyph = fighter.glyph;
  const x = fighter.x + Math.cos(fighter.facing) * 22;
  const y = fighter.y + Math.sin(fighter.facing) * 16;
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  if (glyph === 'wizard' || (fighter.mimic && fighter.attack.shot === 'fire')) {
    const colors = palette(fighter.mimic, true);
    glow(ctx, x, y, 16 + Math.sin(time * 10) * 2, colors.core, colors.edge);
    for (let i = 0; i < 5; i++) {
      const a = time * 6 + (i * Math.PI * 2) / 5;
      glow(ctx, x + Math.cos(a) * 10, y + Math.sin(a) * 10, 4, colors.mid, colors.edge);
    }
  } else if (glyph === 'unicorn') {
    glow(ctx, x, y, 14, '#ffffff', 'rgba(255, 230, 140, 0)');
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.8)';
    ctx.beginPath();
    ctx.arc(x, y, 9, time * 8, time * 8 + 4);
    ctx.stroke();
  } else if (glyph === 'sorceress' || fighter.attack.shot === 'lightning') {
    jagged(ctx, fighter.x, fighter.y - 8, x, y, time * 20, fighter.mimic ? '#d7b0ff' : '#f4e8ff', 1.6, true);
    glow(ctx, x, y, 12, 'rgba(230, 210, 255, 0.9)', 'rgba(120, 40, 180, 0)');
  } else if (glyph === 'basilisk') {
    glow(ctx, fighter.x + 8, fighter.y - 10, 10, 'rgba(180, 255, 90, 0.9)', 'rgba(40, 80, 10, 0)');
    glow(ctx, fighter.x - 4, fighter.y - 10, 10, 'rgba(180, 255, 90, 0.9)', 'rgba(40, 80, 10, 0)');
  } else if (glyph === 'phoenix') {
    glow(ctx, fighter.x, fighter.y, 36, 'rgba(255, 230, 160, 0.55)', 'rgba(255, 120, 20, 0)');
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2 + time;
      spawnParticle(fighter.x, fighter.y, Math.cos(a) * 20, Math.sin(a) * 12 - 30, 0.4, 2.2, 'rgba(255, 190, 70, 0.9)');
    }
  }
  ctx.restore();
}

export function drawShot(ctx: CanvasRenderingContext2D, shot: Projectile, owner: Fighter, time: number): void {
  const mimic = owner.mimic;
  const angle = Math.atan2(shot.vy, shot.vx);
  ctx.save();
  ctx.translate(shot.x, shot.y);
  ctx.rotate(angle);
  ctx.globalCompositeOperation = 'lighter';
  const glyph = owner.glyph;

  if (glyph === 'wizard' || shot.shot === 'fire') {
    const colors = palette(mimic, true);
    glow(ctx, 0, 0, shot.radius + 10, colors.core, colors.edge);
    glow(ctx, 0, 0, shot.radius + 4, colors.mid, colors.edge);
    for (let i = 0; i < 3; i++) {
      const a = time * 14 + i * 2.1;
      spawnParticle(shot.x, shot.y, Math.cos(a) * 18 - shot.vx * 0.05, Math.sin(a) * 18, 0.28, 2, colors.mid);
    }
  } else if (glyph === 'unicorn') {
    glow(ctx, 0, 0, 16, '#ffffff', 'rgba(180, 220, 255, 0)');
    ctx.strokeStyle = '#fff';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(-18, 0);
    ctx.lineTo(16, 0);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(255, 120, 180, 0.7)';
    ctx.beginPath();
    ctx.moveTo(-16, -3);
    ctx.lineTo(12, -3);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(120, 220, 255, 0.7)';
    ctx.beginPath();
    ctx.moveTo(-16, 3);
    ctx.lineTo(12, 3);
    ctx.stroke();
  } else if (glyph === 'djinni' || shot.shot === 'wind') {
    ctx.strokeStyle = mimic ? 'rgba(190, 150, 255, 0.9)' : 'rgba(210, 235, 255, 0.95)';
    ctx.lineWidth = 2;
    for (let i = 0; i < 3; i++) {
      ctx.beginPath();
      ctx.arc(0, 0, 6 + i * 4, time * 10 + i, time * 10 + i + 3.4);
      ctx.stroke();
    }
    spawnParticle(shot.x, shot.y, -shot.vx * 0.08, -8, 0.35, 2.4, 'rgba(200, 220, 230, 0.8)');
  } else if (shot.shot === 'boulder') {
    ctx.globalCompositeOperation = 'source-over';
    const moss = glyph === 'troll';
    const rock = ctx.createRadialGradient(-3, -4, 2, 0, 0, shot.radius + 2);
    rock.addColorStop(0, moss ? '#8aa06a' : '#efe4cf');
    rock.addColorStop(1, moss ? '#3d4a32' : '#6a5a48');
    ctx.fillStyle = rock;
    ctx.beginPath();
    ctx.arc(0, 0, shot.radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = moss ? '#24301c' : '#d4b06a';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.globalCompositeOperation = 'lighter';
    if (!moss) glow(ctx, 0, 0, shot.radius + 6, 'rgba(255, 220, 140, 0.35)', 'rgba(255, 180, 60, 0)');
    spawnParticle(shot.x, shot.y + 6, -shot.vx * 0.04, 10, 0.3, 2.5, moss ? 'rgba(90, 70, 40, 0.7)' : 'rgba(180, 160, 130, 0.7)');
  } else if (glyph === 'valkyrie' || shot.shot === 'spear') {
    glow(ctx, 4, 0, 14, '#fff6d0', 'rgba(255, 200, 80, 0)');
    ctx.strokeStyle = '#ffe7a0';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(-16, 0);
    ctx.lineTo(14, 0);
    ctx.stroke();
    ctx.fillStyle = '#fff8dc';
    ctx.beginPath();
    ctx.moveTo(18, 0);
    ctx.lineTo(8, -4);
    ctx.lineTo(8, 4);
    ctx.fill();
  } else if (glyph === 'archer' || shot.shot === 'arrow') {
    ctx.strokeStyle = 'rgba(255, 250, 230, 0.55)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-22, 0);
    ctx.lineTo(8, 0);
    ctx.stroke();
    ctx.strokeStyle = '#fff';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-10, 0);
    ctx.lineTo(10, 0);
    ctx.stroke();
  } else if (glyph === 'sorceress' || shot.shot === 'lightning') {
    jagged(ctx, -16, 0, 16, 0, time * 30 + shot.x, mimic ? '#e0c4ff' : '#f7f1ff', 2.2, true);
    glow(ctx, 0, 0, 12, 'rgba(230, 210, 255, 0.8)', 'rgba(140, 60, 220, 0)');
  } else if (glyph === 'dragon' || shot.shot === 'breath') {
    glow(ctx, -8, 0, 22, 'rgba(255, 80, 40, 0.55)', 'rgba(20, 0, 0, 0)');
    glow(ctx, 6, 0, 14, 'rgba(80, 10, 10, 0.8)', 'rgba(0, 0, 0, 0)');
    spawnParticle(shot.x, shot.y, -20, -16, 0.4, 3, 'rgba(255, 90, 30, 0.8)');
  } else if (glyph === 'basilisk') {
    ctx.strokeStyle = 'rgba(170, 255, 80, 0.95)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(-18, -4);
    ctx.lineTo(16, -4);
    ctx.moveTo(-18, 4);
    ctx.lineTo(16, 4);
    ctx.stroke();
    glow(ctx, 8, 0, 12, 'rgba(190, 255, 110, 0.7)', 'rgba(40, 90, 10, 0)');
  } else if (glyph === 'manticore' || shot.shot === 'quill') {
    for (const dy of [-7, -3, 1, 5]) {
      ctx.strokeStyle = mimic ? '#d7b0ff' : '#f0c8ff';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(-10, dy);
      ctx.lineTo(12, dy * 0.4);
      ctx.stroke();
    }
  } else {
    const colors = palette(mimic, owner.side === 'light');
    glow(ctx, 0, 0, Math.max(8, shot.radius + 4), colors.core, colors.edge);
  }
  ctx.restore();
}

export function drawZoneFx(ctx: CanvasRenderingContext2D, zone: Zone, owner: Fighter, time: number): void {
  const radius = zoneRadius(zone);
  const mimic = owner.mimic;
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  if (zone.shot === 'flame') {
    const fade = Math.max(0, 1 - zone.age / zone.duration);
    glow(ctx, zone.x, zone.y + 18, radius * 0.9, `rgba(255, 140, 40, ${0.28 * fade})`, 'rgba(80, 10, 0, 0)');
    glow(ctx, zone.x, zone.y, Math.max(18, radius * 0.28), `rgba(255, 255, 240, ${0.85 * fade})`, 'rgba(255, 180, 40, 0)');
    ctx.strokeStyle = mimic ? `rgba(180, 80, 220, ${0.8 * fade})` : `rgba(255, 190, 70, ${0.9 * fade})`;
    ctx.lineWidth = 10;
    ctx.beginPath();
    ctx.arc(zone.x, zone.y, radius * 0.82, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = `rgba(180, 30, 20, ${0.7 * fade})`;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(zone.x, zone.y, radius, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = `rgba(255, 230, 180, ${0.55 * fade})`;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(zone.x, zone.y, radius + 16, 0, Math.PI * 2);
    ctx.stroke();
    for (let i = 0; i < 8; i++) {
      const a = time * 3 + (i * Math.PI) / 4;
      const r = radius * (0.45 + (i % 3) * 0.15);
      spawnParticle(zone.x + Math.cos(a) * r, zone.y + Math.sin(a) * r, Math.cos(a) * 30, -20, 0.35, 2.4, 'rgba(255, 170, 60, 0.9)');
    }
  } else {
    const fade = Math.max(0, 1 - zone.age / zone.duration);
    for (let i = 0; i < 3; i++) {
      const ring = radius * (0.45 + i * 0.22);
      ctx.strokeStyle = mimic ? `rgba(190, 140, 255, ${0.7 * fade})` : `rgba(190, 255, 230, ${0.75 * fade})`;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(zone.x, zone.y, ring, 0, Math.PI * 2);
      ctx.stroke();
    }
    glow(ctx, zone.x, zone.y, radius * 0.7, `rgba(180, 255, 230, ${0.16 * fade})`, 'rgba(40, 80, 70, 0)');
    spawnParticle(zone.x + Math.cos(time * 4) * radius * 0.6, zone.y, 0, -24, 0.5, 3, 'rgba(200, 255, 240, 0.7)');
  }
  ctx.restore();
}

export function drawPhoenixForm(ctx: CanvasRenderingContext2D, fighter: Fighter, zone: Zone, time: number): void {
  const fade = Math.max(0, 1 - zone.age / Math.max(0.001, zone.duration));
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  glow(ctx, fighter.x, fighter.y, 54, `rgba(255, 255, 245, ${0.95 * fade})`, 'rgba(255, 140, 30, 0)');
  glow(ctx, fighter.x, fighter.y, 28, `rgba(255, 250, 220, ${fade})`, 'rgba(255, 200, 80, 0)');
  for (let i = 0; i < 7; i++) {
    const a = time * 8 + i;
    spawnParticle(fighter.x, fighter.y, Math.cos(a) * 40, Math.sin(a) * 24 - 20, 0.3, 2.5, 'rgba(255, 210, 90, 0.95)');
  }
  ctx.restore();
}

export function drawMelee(ctx: CanvasRenderingContext2D, fighter: Fighter): void {
  if (fighter.swing <= 0) return;
  const t = Math.min(1, fighter.swing / Math.max(0.05, fighter.attack.duration || 0.2));
  ctx.save();
  ctx.translate(fighter.x, fighter.y);
  ctx.rotate(fighter.facing);
  ctx.globalCompositeOperation = 'lighter';
  if (fighter.glyph === 'goblin' || fighter.attack.shot === 'club') {
    ctx.strokeStyle = `rgba(120, 140, 60, ${0.8 * t})`;
    ctx.lineWidth = 8;
    ctx.beginPath();
    ctx.arc(0, 0, 46, -0.9, 0.7);
    ctx.stroke();
    glow(ctx, 36, 8, 18, 'rgba(90, 70, 40, 0.45)', 'rgba(40, 30, 10, 0)');
  } else {
    ctx.strokeStyle = fighter.mimic ? `rgba(210, 160, 255, ${0.9 * t})` : `rgba(255, 236, 190, ${0.95 * t})`;
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.arc(0, 0, 54, -0.85, 0.55);
    ctx.stroke();
    ctx.strokeStyle = `rgba(255, 255, 255, ${0.45 * t})`;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, 0, 60, -0.7, 0.4);
    ctx.stroke();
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
    glow(ctx, 0, 0, 28 * fade + 8, '#fff8e0', 'rgba(255, 160, 40, 0)');
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2 + time;
      ctx.strokeStyle = `rgba(255, 230, 160, ${fade})`;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(Math.cos(a) * 22 * fade, Math.sin(a) * 22 * fade);
      ctx.stroke();
    }
  } else if (glyph === 'unicorn') {
    for (let i = 0; i < 7; i++) {
      const a = (i / 7) * Math.PI * 2;
      ctx.strokeStyle = `hsla(${i * 50}, 90%, 75%, ${fade})`;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(Math.cos(a) * 20, Math.sin(a) * 20);
      ctx.stroke();
    }
  } else if (glyph === 'djinni' || impact.shot === 'wind') {
    ctx.strokeStyle = `rgba(210, 235, 255, ${fade})`;
    ctx.beginPath();
    ctx.arc(0, 0, 16 + (1 - fade) * 18, 0, Math.PI * 2);
    ctx.stroke();
  } else if (glyph === 'golem' || glyph === 'troll') {
    ctx.globalCompositeOperation = 'source-over';
    ctx.fillStyle = `rgba(90, 74, 56, ${0.8 * fade})`;
    for (let i = 0; i < 5; i++) {
      const a = impact.angle + i;
      ctx.fillRect(Math.cos(a) * 12 * (1 - fade), Math.sin(a) * 10 * (1 - fade), 4, 3);
    }
  } else if (glyph === 'sorceress' || impact.shot === 'lightning') {
    glow(ctx, 0, 0, 26, `rgba(240, 230, 255, ${fade})`, 'rgba(120, 40, 200, 0)');
    jagged(ctx, -12, 0, 12, 0, time * 40, '#fff', 1.5, false);
  } else if (glyph === 'basilisk') {
    glow(ctx, 0, 0, 20, `rgba(180, 255, 90, ${fade})`, 'rgba(30, 70, 10, 0)');
  } else if (glyph === 'manticore' || impact.shot === 'quill') {
    glow(ctx, 0, 0, 16, `rgba(160, 70, 180, ${0.7 * fade})`, 'rgba(40, 10, 40, 0)');
  } else if (glyph === 'knight' || impact.shot === 'sword') {
    glow(ctx, 0, 0, 16, `rgba(255, 245, 210, ${fade})`, 'rgba(255, 200, 80, 0)');
  } else if (glyph === 'goblin' || impact.shot === 'club') {
    glow(ctx, 0, 0, 22, `rgba(140, 150, 70, ${0.6 * fade})`, 'rgba(40, 30, 10, 0)');
  } else {
    glow(ctx, 0, 0, 14, `rgba(255, 250, 230, ${fade})`, 'rgba(255, 220, 140, 0)');
  }
  ctx.restore();
}

export function drawDecal(ctx: CanvasRenderingContext2D, decal: Decal): void {
  const fade = Math.max(0, decal.life / decal.max);
  ctx.save();
  ctx.translate(decal.x, decal.y);
  ctx.scale(1, 0.45);
  if (decal.kind === 'scorch' || decal.kind === 'burn') {
    glow(ctx, 0, 0, decal.radius, `rgba(40, 16, 8, ${0.55 * fade})`, 'rgba(20, 8, 4, 0)');
    if (decal.kind === 'burn') glow(ctx, 0, 0, decal.radius * 0.6, `rgba(180, 40, 10, ${0.35 * fade})`, 'rgba(40, 0, 0, 0)');
  } else if (decal.kind === 'crack' || decal.kind === 'crater') {
    ctx.strokeStyle = `rgba(30, 22, 16, ${0.7 * fade})`;
    ctx.lineWidth = decal.kind === 'crater' ? 4 : 2;
    ctx.beginPath();
    ctx.arc(0, 0, decal.radius * 0.7, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(-decal.radius * 0.5, 0);
    ctx.lineTo(decal.radius * 0.4, 4);
    ctx.stroke();
  } else {
    ctx.strokeStyle = `rgba(90, 100, 40, ${0.55 * fade})`;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(0, 0, decal.radius * fade, 0, Math.PI * 2);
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
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  jagged(ctx, from.x, from.y, shot.x, shot.y, time * 24 + from.x, from.mimic ? '#e4ccff' : '#f4eeff', 2, true);
  jagged(ctx, from.x, from.y, shot.x, shot.y, time * 24 + 9, 'rgba(180, 120, 255, 0.55)', 5, false);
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
