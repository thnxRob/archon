import { describe, expect, it } from 'vitest';
import { UNITS } from '../src/config';
import { createCombat, stepCombat, type CombatStick } from '../src/combat';
import type { Piece } from '../src/board';

const idle: CombatStick = { moveX: 0, moveY: 0, fireHeld: false, firePressed: false };

function piece(partial: Partial<Piece> & Pick<Piece, 'id' | 'type' | 'side'>): Piece {
  return {
    x: 0,
    y: 0,
    hp: UNITS[partial.type].hp,
    ...partial,
  };
}

describe('combat', () => {
  it('marks only boulder attacks as able to break cover', () => {
    for (const unit of Object.values(UNITS)) {
      if (unit.id === 'golem' || unit.id === 'troll') expect(unit.attack.obstacleDamage).toBeGreaterThan(0);
      else expect(unit.attack.obstacleDamage).toBe(0);
    }
  });

  it('spreads arena speed so heavy icons are plainly slower', () => {
    expect(UNITS.golem.arenaSpeed).toBeLessThan(UNITS.knight.arenaSpeed * 0.6);
    expect(UNITS.troll.arenaSpeed).toBe(UNITS.golem.arenaSpeed);
    expect(UNITS.unicorn.arenaSpeed).toBeGreaterThan(UNITS.knight.arenaSpeed);
    expect(UNITS.valkyrie.arenaSpeed).toBeGreaterThan(UNITS.golem.arenaSpeed * 2);
    expect(UNITS.goblin.arenaSpeed).toBe(UNITS.knight.arenaSpeed);
    expect(UNITS.phoenix.arenaSpeed).toBeGreaterThan(UNITS.dragon.arenaSpeed);
  });

  it('lets a boulder crack a rock and stops an arrow without harming it', () => {
    const golem = piece({ id: 'g', type: 'golem', side: 'light' });
    const goblin = piece({ id: 'b', type: 'goblin', side: 'dark' });
    const fight = createCombat(golem, goblin, 0, 3, 3);
    const shooter = fight.fighters[0];
    fight.obstacles = [
      {
        x: shooter.x + 80,
        y: shooter.y - 40,
        w: 48,
        h: 80,
        hp: 48,
        maxHp: 48,
        kind: 'rock',
      },
    ];
    stepCombat(fight, { moveX: 1, moveY: 0, fireHeld: true, firePressed: true }, idle, 1 / 60);
    for (let i = 0; i < 40; i++) stepCombat(fight, idle, idle, 1 / 60);
    expect(fight.obstacles[0]?.hp).toBeLessThan(48);
    expect(fight.projectiles).toHaveLength(0);

    const archer = piece({ id: 'a', type: 'archer', side: 'light' });
    const arrows = createCombat(archer, goblin, 0, 3, 3);
    const bow = arrows.fighters[0];
    arrows.obstacles = [
      {
        x: bow.x + 70,
        y: bow.y - 40,
        w: 40,
        h: 80,
        hp: 48,
        maxHp: 48,
        kind: 'rock',
      },
    ];
    stepCombat(arrows, { moveX: 1, moveY: 0, fireHeld: true, firePressed: true }, idle, 1 / 60);
    for (let i = 0; i < 40; i++) stepCombat(arrows, idle, idle, 1 / 60);
    expect(arrows.obstacles[0]?.hp).toBe(48);
    expect(arrows.projectiles).toHaveLength(0);
  });

  it('holds still while fire is held and aims with the stick', () => {
    const knight = piece({ id: 'k', type: 'knight', side: 'light' });
    const goblin = piece({ id: 'g', type: 'goblin', side: 'dark' });
    const moving = createCombat(knight, goblin, 3, 4, 4);
    const aiming = createCombat(knight, goblin, 3, 4, 4);
    const start = moving.fighters[0].x;
    stepCombat(moving, { moveX: 1, moveY: 0, fireHeld: false, firePressed: false }, idle, 0.4);
    stepCombat(aiming, { moveX: 0, moveY: -1, fireHeld: true, firePressed: false }, idle, 0.4);
    expect(moving.fighters[0].x).toBeGreaterThan(start + 20);
    expect(aiming.fighters[0].x).toBeCloseTo(start);
    expect(aiming.fighters[0].facing).toBeCloseTo(-Math.PI / 2);
  });

  it('swings a sword only up close and burns with a phoenix cloud', () => {
    const knight = piece({ id: 'k', type: 'knight', side: 'light' });
    const goblin = piece({ id: 'g', type: 'goblin', side: 'dark' });
    const melee = createCombat(knight, goblin, 0, 1, 1);
    melee.fighters[0].x = 300;
    melee.fighters[0].y = 300;
    melee.fighters[0].facing = 0;
    melee.fighters[1].x = 350;
    melee.fighters[1].y = 300;
    const before = melee.fighters[1].hp;
    stepCombat(melee, { moveX: 1, moveY: 0, fireHeld: true, firePressed: true }, idle, 1 / 60);
    expect(melee.fighters[1].hp).toBe(before - UNITS.knight.attack.damage);

    const far = createCombat(knight, goblin, 0, 1, 1);
    far.fighters[0].x = 200;
    far.fighters[0].y = 300;
    far.fighters[1].x = 700;
    far.fighters[1].y = 300;
    const farHp = far.fighters[1].hp;
    stepCombat(far, { moveX: 1, moveY: 0, fireHeld: true, firePressed: true }, idle, 1 / 60);
    expect(far.fighters[1].hp).toBe(farHp);

    const phoenix = piece({ id: 'p', type: 'phoenix', side: 'light' });
    const cloud = createCombat(phoenix, goblin, 0, 2, 2);
    cloud.fighters[0].x = 400;
    cloud.fighters[0].y = 360;
    cloud.fighters[1].x = 470;
    cloud.fighters[1].y = 360;
    const foe = cloud.fighters[1].hp;
    const bird = cloud.fighters[0].hp;
    stepCombat(cloud, { moveX: 0, moveY: 0, fireHeld: true, firePressed: true }, idle, 1 / 60);
    for (let i = 0; i < 70; i++) stepCombat(cloud, idle, idle, 1 / 60);
    expect(cloud.fighters[1].hp).toBeLessThan(foe);
    expect(cloud.fighters[0].hp).toBe(bird);
  });

  it('copies the foe when a shapeshifter enters the arena', () => {
    const shifter = piece({ id: 's', type: 'shapeshifter', side: 'dark' });
    const knight = piece({ id: 'k', type: 'knight', side: 'light', hp: 5 });
    const fight = createCombat(shifter, knight, 5, 4, 4);
    expect(fight.fighters[0].attack.kind).toBe('melee');
    expect(fight.fighters[0].attack.damage).toBe(UNITS.knight.attack.damage);
    expect(fight.fighters[0].speed).toBe(UNITS.knight.arenaSpeed);
    expect(fight.fighters[0].glyph).toBe('knight');
    expect(fight.fighters[0].mimic).toBe(true);
    expect(fight.fighters[1].mimic).toBe(false);
    expect(fight.fighters[0].maxHp).toBe(UNITS.knight.hp + 7);
    expect(fight.fighters[1].maxHp).toBe(5);
    expect(fight.groundLevel).toBe(5);
  });
});
