import {
  ARENA_LAYOUTS,
  OBSTACLE_HP,
  POWER_LAYOUTS,
  RULES,
  UNITS,
  isPowerPoint,
  type AttackDef,
  type ShotStyle,
  type Side,
  type UnitId,
} from './config';
import { bonusAt, type Piece } from './board';
import { sheetPlaybackRate, spriteSheet } from './sheets';

export const ARENA = { x: 86, y: 78, w: 1108, h: 560 };
const FIGHTER_RADIUS = 18;

export interface Fighter {
  pieceId: string;
  name: string;
  glyph: UnitId;
  side: Side;
  x: number;
  y: number;
  facing: number;
  hp: number;
  maxHp: number;
  speed: number;
  radius: number;
  attack: AttackDef;
  cooldown: number;
  swing: number;
  hitFlash: number;
  alive: boolean;
  bonus: number;
  drawScale: number;
  /** True when this fighter is the Shapeshifter wearing another icon's form. */
  mimic: boolean;
  vx: number;
  vy: number;
  /** Seconds of animation time, advanced while the fight is live. */
  anim: number;
  /** Gait phase. Advances faster while the icon is moving. */
  stride: number;
  /** 0 idle, 1 fully moving. Smoothed so poses ease in and out. */
  moveBlend: number;
  stepMark: number;
  /** Seconds of sprite-sheet playback. Stride sheets reset to 0 when the unit stops. */
  sheetClock: number;
}

export interface Obstacle {
  x: number;
  y: number;
  w: number;
  h: number;
  hp: number;
  maxHp: number;
  kind: 'rock' | 'bush';
}

export interface Projectile {
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  damage: number;
  obstacleDamage: number;
  owner: 0 | 1;
  shot: ShotStyle;
  life: number;
}

export interface Zone {
  owner: 0 | 1;
  x: number;
  y: number;
  age: number;
  duration: number;
  minR: number;
  maxR: number;
  tickEvery: number;
  nextTick: number;
  tickDamage: number;
  ticksLeft: number;
  follow: boolean;
  lock: boolean;
  invuln: boolean;
  shot: ShotStyle;
}

export interface Floater {
  x: number;
  y: number;
  text: string;
  life: number;
  max: number;
}

export interface Fx {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  max: number;
  size: number;
  color: string;
}

export type DecalKind = 'scorch' | 'crack' | 'crater' | 'burn' | 'shock';

/** Short-lived floor mark. Visual only; it does not affect movement or damage. */
export interface Decal {
  x: number;
  y: number;
  kind: DecalKind;
  life: number;
  max: number;
  radius: number;
  mimic: boolean;
}

/** A just-landed hit, kept long enough to draw the burst. Visual only. */
export interface Impact {
  x: number;
  y: number;
  angle: number;
  shot: ShotStyle;
  glyph: UnitId;
  mimic: boolean;
  life: number;
  max: number;
}

export interface CombatState {
  fighters: [Fighter, Fighter];
  obstacles: Obstacle[];
  projectiles: Projectile[];
  zones: Zone[];
  floaters: Floater[];
  fx: Fx[];
  decals: Decal[];
  impacts: Impact[];
  time: number;
  timeLimit: number;
  frozen: boolean;
  ending: number;
  finished: boolean;
  winner: 'attacker' | 'defender' | 'draw' | null;
  reason: 'ko' | 'timeout' | null;
  shake: number;
  groundLevel: number;
  power: boolean;
}

export interface CombatStick {
  moveX: number;
  moveY: number;
  fireHeld: boolean;
  firePressed: boolean;
}

export function zoneRadius(zone: Zone): number {
  const t = Math.min(1, zone.age / Math.max(0.001, zone.duration));
  return zone.minR + (zone.maxR - zone.minR) * t;
}

export function createCombat(attacker: Piece, defender: Piece, cycleLevel: number, sx: number, sy: number): CombatState {
  const midY = ARENA.y + ARENA.h / 2;
  const left = ARENA.x + 108;
  const right = ARENA.x + ARENA.w - 108;
  const power = isPowerPoint(sx, sy);
  const layouts = power ? POWER_LAYOUTS : ARENA_LAYOUTS;
  const layout = layouts[(Math.abs(sx * 3 + sy * 5) >>> 0) % layouts.length] ?? layouts[0];
  const obstacles: Obstacle[] = [];
  for (const spawn of layout) {
    const w = spawn.w;
    const h = spawn.h;
    const x = ARENA.x + spawn.x * ARENA.w - w / 2;
    const y = ARENA.y + spawn.y * ARENA.h - h / 2;
    const hp = OBSTACLE_HP[spawn.kind];
    const obstacle = { x, y, w, h, hp, maxHp: hp, kind: spawn.kind };
    const hitsSpawn =
      circleHitsRect(left, midY, 70, obstacle.x, obstacle.y, obstacle.w, obstacle.h) ||
      circleHitsRect(right, midY, 70, obstacle.x, obstacle.y, obstacle.w, obstacle.h);
    if (!hitsSpawn) obstacles.push(obstacle);
  }

  return {
    fighters: [
      makeFighter(attacker, defender, cycleLevel, sx, sy, left, midY, 0),
      makeFighter(defender, attacker, cycleLevel, sx, sy, right, midY, Math.PI),
    ],
    obstacles,
    projectiles: [],
    zones: [],
    floaters: [],
    fx: [],
    decals: [],
    impacts: [],
    time: 0,
    timeLimit: RULES.combatTimeLimit,
    frozen: false,
    ending: 0,
    finished: false,
    winner: null,
    reason: null,
    shake: 0,
    groundLevel: groundLevel(sx, sy, cycleLevel),
    power,
  };
}

function groundLevel(sx: number, sy: number, cycleLevel: number): number {
  return bonusLevel(sx, sy, cycleLevel);
}

function bonusLevel(sx: number, sy: number, cycleLevel: number): number {
  const light = bonusAt('light', sx, sy, cycleLevel);
  const index = [7, 6, 4, 3, 1, 0].indexOf(light);
  return index === -1 ? cycleLevel : index;
}

function makeFighter(
  piece: Piece,
  opponent: Piece,
  cycleLevel: number,
  sx: number,
  sy: number,
  x: number,
  y: number,
  facing: number,
): Fighter {
  const mirror = piece.type === 'shapeshifter';
  const src = UNITS[mirror ? opponent.type : piece.type];
  const bonus = bonusAt(piece.side, sx, sy, cycleLevel);
  const current = mirror ? src.hp : piece.hp;
  const arenaMax = current + bonus;
  return {
    pieceId: piece.id,
    name: mirror ? `Shapeshifter (${src.name})` : src.name,
    glyph: mirror ? opponent.type : piece.type,
    side: piece.side,
    x,
    y,
    facing,
    hp: arenaMax,
    maxHp: arenaMax,
    speed: src.arenaSpeed,
    radius: FIGHTER_RADIUS,
    attack: src.attack,
    cooldown: 0,
    swing: 0,
    hitFlash: 0,
    alive: true,
    bonus,
    drawScale: mirror ? src.drawScale : UNITS[piece.type].drawScale,
    mimic: mirror,
    vx: 0,
    vy: 0,
    anim: 0,
    stride: 0,
    moveBlend: 0,
    stepMark: 0,
    sheetClock: 0,
  };
}

function accelTau(speed: number): number {
  if (speed < 120) return 0.34;
  if (speed < 240) return 0.13;
  return 0.07;
}

function turnRate(speed: number): number {
  if (speed < 120) return 7;
  if (speed < 240) return 12;
  return 16;
}

function turnToward(facing: number, target: number, maxDelta: number): number {
  const delta = angDiff(target, facing);
  if (Math.abs(delta) <= maxDelta) return target;
  return facing + Math.sign(delta) * maxDelta;
}

function approach(current: number, target: number, dt: number, tau: number): number {
  const k = 1 - Math.exp(-dt / Math.max(0.001, tau));
  return current + (target - current) * k;
}

function angDiff(a: number, b: number): number {
  let d = a - b;
  while (d > Math.PI) d -= Math.PI * 2;
  while (d < -Math.PI) d += Math.PI * 2;
  return d;
}

function aimAngle(x: number, y: number): number | null {
  if (Math.hypot(x, y) < 0.2) return null;
  const step = Math.PI / 4;
  return Math.round(Math.atan2(y, x) / step) * step;
}

function circleHitsRect(cx: number, cy: number, r: number, rx: number, ry: number, rw: number, rh: number): boolean {
  const nx = Math.max(rx, Math.min(cx, rx + rw));
  const ny = Math.max(ry, Math.min(cy, ry + rh));
  const dx = cx - nx;
  const dy = cy - ny;
  return dx * dx + dy * dy <= r * r;
}

function blocked(state: CombatState, x: number, y: number, radius: number): boolean {
  if (x - radius < ARENA.x || y - radius < ARENA.y) return true;
  if (x + radius > ARENA.x + ARENA.w || y + radius > ARENA.y + ARENA.h) return true;
  for (const obstacle of state.obstacles) {
    if (obstacle.hp <= 0) continue;
    if (circleHitsRect(x, y, radius, obstacle.x, obstacle.y, obstacle.w, obstacle.h)) return true;
  }
  return false;
}

function moveFighter(state: CombatState, fighter: Fighter, dx: number, dy: number): void {
  if (!blocked(state, fighter.x + dx, fighter.y, fighter.radius)) fighter.x += dx;
  else fighter.vx = 0;
  if (!blocked(state, fighter.x, fighter.y + dy, fighter.radius)) fighter.y += dy;
  else fighter.vy = 0;
}

function advanceSheet(fighter: Fighter, fireHeld: boolean, dt: number): void {
  const sheet = spriteSheet(fighter.glyph);
  if (!sheet) return;
  const pace = Math.hypot(fighter.vx, fighter.vy);
  const walking = !fireHeld && pace > 16;
  if (sheet.loopWhileIdle || walking) {
    fighter.sheetClock += dt * sheetPlaybackRate(sheet, pace, fighter.speed);
  } else {
    fighter.sheetClock = 0;
  }
}

function flyer(glyph: UnitId): boolean {
  return (
    glyph === 'phoenix' ||
    glyph === 'dragon' ||
    glyph === 'valkyrie' ||
    glyph === 'djinni' ||
    glyph === 'banshee' ||
    glyph === 'manticore'
  );
}

function heavy(glyph: UnitId): boolean {
  return glyph === 'golem' || glyph === 'troll';
}

function spawnFx(state: CombatState, fighter: Fighter): void {
  const speed = Math.hypot(fighter.vx, fighter.vy);
  if (speed < 24) return;
  if (flyer(fighter.glyph) && state.fx.length < 90) {
    const back = Math.atan2(fighter.vy, fighter.vx) + Math.PI;
    state.fx.push({
      x: fighter.x + Math.cos(back) * 16,
      y: fighter.y + Math.sin(back) * 10,
      vx: Math.cos(back) * 18,
      vy: Math.sin(back) * 12 - 8,
      life: 0.38,
      max: 0.38,
      size: fighter.glyph === 'phoenix' || fighter.glyph === 'dragon' ? 7 : 5,
      color:
        fighter.glyph === 'phoenix' || fighter.glyph === 'dragon'
          ? 'rgba(255, 150, 60, 0.7)'
          : fighter.side === 'dark'
            ? 'rgba(176, 120, 230, 0.6)'
            : 'rgba(190, 230, 255, 0.55)',
    });
  }
  if (heavy(fighter.glyph)) {
    const mark = Math.floor(fighter.stride);
    if (mark !== fighter.stepMark) {
      fighter.stepMark = mark;
      state.fx.push({
        x: fighter.x + (mark % 2 === 0 ? -8 : 8),
        y: fighter.y + 22,
        vx: (mark % 2 === 0 ? -1 : 1) * 12,
        vy: -10,
        life: 0.45,
        max: 0.45,
        size: 6,
        color: 'rgba(196, 176, 140, 0.55)',
      });
    }
  }
}

function stepFx(state: CombatState, dt: number): void {
  for (const bit of state.fx) {
    bit.life -= dt;
    bit.x += bit.vx * dt;
    bit.y += bit.vy * dt;
    bit.vy += 18 * dt;
  }
  state.fx = state.fx.filter((bit) => bit.life > 0);
}

function noteImpact(state: CombatState, owner: Fighter, shot: ShotStyle, x: number, y: number, angle: number): void {
  state.impacts.push({
    x,
    y,
    angle,
    shot,
    glyph: owner.glyph,
    mimic: owner.mimic,
    life: 0.42,
    max: 0.42,
  });
  const decal = decalFor(owner.glyph, shot);
  if (decal) {
    state.decals.push({
      x,
      y: y + 10,
      kind: decal.kind,
      life: decal.life,
      max: decal.life,
      radius: decal.radius,
      mimic: owner.mimic,
    });
  }
  if (owner.glyph === 'troll' || owner.glyph === 'goblin') state.shake = Math.min(12, state.shake + 2.4);
  if (state.impacts.length > 12) state.impacts.shift();
  if (state.decals.length > 10) state.decals.shift();
}

function decalFor(glyph: UnitId, shot: ShotStyle): { kind: DecalKind; life: number; radius: number } | null {
  if (glyph === 'wizard' || shot === 'fire') return { kind: 'scorch', life: 1.1, radius: 22 };
  if (glyph === 'sorceress' || shot === 'lightning') return { kind: 'scorch', life: 0.9, radius: 18 };
  if (glyph === 'golem') return { kind: 'crack', life: 1.3, radius: 26 };
  if (glyph === 'troll') return { kind: 'crater', life: 1.5, radius: 30 };
  if (glyph === 'dragon' || shot === 'breath') return { kind: 'burn', life: 1.4, radius: 28 };
  if (glyph === 'goblin' || shot === 'club') return { kind: 'shock', life: 0.55, radius: 34 };
  return null;
}

function stepMarks(state: CombatState, dt: number): void {
  for (const mark of state.impacts) mark.life -= dt;
  for (const mark of state.decals) mark.life -= dt;
  state.impacts = state.impacts.filter((mark) => mark.life > 0);
  state.decals = state.decals.filter((mark) => mark.life > 0);
}

function locked(state: CombatState, index: 0 | 1): boolean {
  return state.zones.some((zone) => zone.owner === index && zone.lock);
}

function invulnerable(state: CombatState, index: 0 | 1): boolean {
  return state.zones.some((zone) => zone.owner === index && zone.invuln);
}

function hurt(state: CombatState, index: 0 | 1, amount: number, x: number, y: number): void {
  const fighter = state.fighters[index];
  if (!fighter.alive || invulnerable(state, index) || amount <= 0) return;
  fighter.hp -= amount;
  fighter.hitFlash = 0.14;
  state.shake = Math.min(10, state.shake + 3.2);
  state.floaters.push({ x, y, text: String(amount), life: 0.75, max: 0.75 });
  if (fighter.hp <= 0) {
    fighter.hp = 0;
    fighter.alive = false;
  }
}

function startAttack(state: CombatState, index: 0 | 1): void {
  const fighter = state.fighters[index];
  const attack = fighter.attack;
  fighter.cooldown = attack.interval;
  if (attack.kind === 'projectile') {
    const spawn = fighter.radius + attack.projectileRadius + 4;
    state.projectiles.push({
      x: fighter.x + Math.cos(fighter.facing) * spawn,
      y: fighter.y + Math.sin(fighter.facing) * spawn,
      vx: Math.cos(fighter.facing) * attack.projectileSpeed,
      vy: Math.sin(fighter.facing) * attack.projectileSpeed,
      radius: attack.projectileRadius,
      damage: attack.damage,
      obstacleDamage: attack.obstacleDamage,
      owner: index,
      shot: attack.shot,
      life: 3.2,
    });
    return;
  }
  if (attack.kind === 'melee') {
    fighter.swing = attack.duration > 0 ? attack.duration : 0.2;
    const foeIndex = (1 - index) as 0 | 1;
    const foe = state.fighters[foeIndex];
    const dx = foe.x - fighter.x;
    const dy = foe.y - fighter.y;
    const dist = Math.hypot(dx, dy);
    const ang = Math.atan2(dy, dx);
    if (foe.alive && dist < attack.meleeRange + foe.radius && Math.abs(angDiff(ang, fighter.facing)) < Math.PI / 2.2) {
      hurt(state, foeIndex, attack.damage, foe.x, foe.y - 22);
      noteImpact(state, fighter, attack.shot, foe.x, foe.y, fighter.facing);
    }
    return;
  }
  const ticks = Math.max(1, attack.ticks);
  const tickEvery = attack.duration / ticks;
  state.zones.push({
    owner: index,
    x: fighter.x,
    y: fighter.y,
    age: 0,
    duration: attack.duration,
    minR: attack.minRadius,
    maxR: attack.maxRadius,
    tickEvery,
    nextTick: tickEvery,
    tickDamage: attack.damage,
    ticksLeft: ticks,
    follow: !attack.locksMovement,
    lock: attack.locksMovement,
    invuln: attack.grantsInvulnerability,
    shot: attack.shot,
  });
}

function separate(state: CombatState): void {
  const [a, b] = state.fighters;
  if (!a.alive || !b.alive) return;
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const dist = Math.hypot(dx, dy) || 0.0001;
  const min = a.radius + b.radius - 2;
  if (dist >= min) return;
  const push = (min - dist) / 2;
  const nx = dx / dist;
  const ny = dy / dist;
  if (!blocked(state, a.x - nx * push, a.y - ny * push, a.radius)) {
    a.x -= nx * push;
    a.y -= ny * push;
  }
  if (!blocked(state, b.x + nx * push, b.y + ny * push, b.radius)) {
    b.x += nx * push;
    b.y += ny * push;
  }
}

function conclude(state: CombatState): void {
  const [a, d] = state.fighters;
  if (!a.alive || !d.alive) {
    state.reason = 'ko';
    if (a.alive && !d.alive) state.winner = 'attacker';
    else if (!a.alive && d.alive) state.winner = 'defender';
    else state.winner = 'draw';
  } else if (state.time >= state.timeLimit) {
    state.reason = 'timeout';
    if (a.hp > d.hp) state.winner = 'attacker';
    else if (d.hp > a.hp) state.winner = 'defender';
    else state.winner = 'draw';
  } else {
    return;
  }
  state.frozen = true;
  state.ending = RULES.combatResolveDelay;
}

/** Start this fighter's attack immediately. Used by the dev screenshot hook. */
export function debugFire(state: CombatState, index: 0 | 1): void {
  const fighter = state.fighters[index];
  if (!fighter.alive || fighter.cooldown > 0.0001) return;
  startAttack(state, index);
}

export function stepCombat(state: CombatState, attackerIn: CombatStick, defenderIn: CombatStick, dt: number): void {
  state.shake = Math.max(0, state.shake - dt * 18);
  for (const fighter of state.fighters) fighter.hitFlash = Math.max(0, fighter.hitFlash - dt);
  for (const floater of state.floaters) floater.life -= dt;
  state.floaters = state.floaters.filter((floater) => floater.life > 0);

  if (state.frozen) {
    stepFx(state, dt);
    stepMarks(state, dt);
    state.ending -= dt;
    if (state.ending <= 0) state.finished = true;
    return;
  }

  const inputs = [attackerIn, defenderIn];
  const aliveAtStart: [boolean, boolean] = [state.fighters[0].alive, state.fighters[1].alive];

  for (let i = 0; i < 2; i++) {
    const index = i as 0 | 1;
    const fighter = state.fighters[index];
    if (!aliveAtStart[index]) continue;
    const input = inputs[index];
    fighter.cooldown = Math.max(0, fighter.cooldown - dt);
    fighter.swing = Math.max(0, fighter.swing - dt);
    const aim = aimAngle(input.moveX, input.moveY);
    const isLocked = locked(state, index);
    if (!isLocked && aim !== null && input.firePressed) fighter.facing = aim;
    else if (!isLocked && aim !== null && input.fireHeld) {
      fighter.facing = turnToward(fighter.facing, aim, Math.max(16, turnRate(fighter.speed)) * dt);
    }
    if (input.firePressed && fighter.cooldown <= 0.0001 && !isLocked && fighter.alive) {
      if (aim !== null) fighter.facing = aim;
      startAttack(state, index);
    }
  }

  for (let i = 0; i < 2; i++) {
    const index = i as 0 | 1;
    const fighter = state.fighters[index];
    if (!fighter.alive) continue;
    const input = inputs[index];
    const freeze = input.fireHeld || locked(state, index);
    const desiredX = freeze ? 0 : input.moveX * fighter.speed;
    const desiredY = freeze ? 0 : input.moveY * fighter.speed;
    const tau = freeze ? Math.min(0.08, accelTau(fighter.speed)) : accelTau(fighter.speed);
    fighter.vx = approach(fighter.vx, desiredX, dt, tau);
    fighter.vy = approach(fighter.vy, desiredY, dt, tau);
    if (Math.hypot(fighter.vx, fighter.vy) < 2 && freeze) {
      fighter.vx = 0;
      fighter.vy = 0;
    }
    moveFighter(state, fighter, fighter.vx * dt, fighter.vy * dt);
    const aim = aimAngle(input.moveX, input.moveY);
    if (!freeze && !input.fireHeld) {
      const moving = Math.hypot(fighter.vx, fighter.vy);
      if (aim !== null) fighter.facing = turnToward(fighter.facing, aim, turnRate(fighter.speed) * dt);
      else if (moving > 18) fighter.facing = turnToward(fighter.facing, Math.atan2(fighter.vy, fighter.vx), turnRate(fighter.speed) * dt);
    }
    const pace = Math.hypot(fighter.vx, fighter.vy);
    fighter.moveBlend = approach(fighter.moveBlend, pace > 16 ? 1 : 0, dt, 0.1);
    const gait = fighter.speed < 120 ? 5.2 : fighter.speed < 240 ? 9 : 12;
    fighter.stride += dt * gait * (0.25 + fighter.moveBlend);
    fighter.anim += dt;
    advanceSheet(fighter, input.fireHeld, dt);
    spawnFx(state, fighter);
  }
  stepFx(state, dt);
  stepMarks(state, dt);

  for (const zone of state.zones) {
    zone.age += dt;
    if (zone.follow) {
      const owner = state.fighters[zone.owner];
      zone.x = owner.x;
      zone.y = owner.y;
    }
    while (zone.ticksLeft > 0 && zone.age + 0.0001 >= zone.nextTick) {
      zone.nextTick += zone.tickEvery;
      zone.ticksLeft -= 1;
      const radius = zoneRadius(zone);
      const foeIndex = (1 - zone.owner) as 0 | 1;
      const foe = state.fighters[foeIndex];
      if (foe.alive && Math.hypot(foe.x - zone.x, foe.y - zone.y) <= radius + foe.radius) {
        hurt(state, foeIndex, zone.tickDamage, foe.x, foe.y - 18);
      }
    }
  }
  state.zones = state.zones.filter((zone) => zone.age < zone.duration);

  const nextProjectiles: Projectile[] = [];
  for (const shot of state.projectiles) {
    shot.life -= dt;
    shot.x += shot.vx * dt;
    shot.y += shot.vy * dt;
    if (shot.life <= 0) continue;
    if (
      shot.x < ARENA.x - 8 ||
      shot.y < ARENA.y - 8 ||
      shot.x > ARENA.x + ARENA.w + 8 ||
      shot.y > ARENA.y + ARENA.h + 8
    ) {
      continue;
    }
    let hitObstacle = false;
    for (const obstacle of state.obstacles) {
      if (obstacle.hp <= 0) continue;
      if (!circleHitsRect(shot.x, shot.y, shot.radius, obstacle.x, obstacle.y, obstacle.w, obstacle.h)) continue;
      hitObstacle = true;
      noteImpact(state, state.fighters[shot.owner], shot.shot, shot.x, shot.y, Math.atan2(shot.vy, shot.vx));
      if (shot.obstacleDamage > 0) {
        obstacle.hp -= shot.obstacleDamage;
        state.shake = Math.min(8, state.shake + 2);
        const shattered = obstacle.hp <= 0;
        const bits = shattered ? 10 : 4;
        for (let i = 0; i < bits; i++) {
          const ang = (i / bits) * Math.PI * 2 + shot.x * 0.01;
          state.fx.push({
            x: obstacle.x + obstacle.w / 2,
            y: obstacle.y + obstacle.h / 2,
            vx: Math.cos(ang) * (shattered ? 70 : 36),
            vy: Math.sin(ang) * (shattered ? 54 : 28) - 20,
            life: shattered ? 0.55 : 0.28,
            max: shattered ? 0.55 : 0.28,
            size: shattered ? 5 : 3,
            color: obstacle.kind === 'rock' ? 'rgba(168, 150, 128, 0.9)' : 'rgba(92, 48, 42, 0.9)',
          });
        }
      }
      break;
    }
    if (hitObstacle) continue;
    const foeIndex = (1 - shot.owner) as 0 | 1;
    const foe = state.fighters[foeIndex];
    if (foe.alive && Math.hypot(foe.x - shot.x, foe.y - shot.y) <= foe.radius + shot.radius) {
      hurt(state, foeIndex, shot.damage, foe.x, foe.y - 20);
      noteImpact(state, state.fighters[shot.owner], shot.shot, shot.x, shot.y, Math.atan2(shot.vy, shot.vx));
      continue;
    }
    nextProjectiles.push(shot);
  }
  state.projectiles = nextProjectiles;
  state.obstacles = state.obstacles.filter((obstacle) => obstacle.hp > 0);

  separate(state);
  state.time += dt;
  conclude(state);
}
