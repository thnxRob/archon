import {
  LUMINANCE_NAMES,
  SPELLS,
  UNITS,
  isPowerPoint,
  squareKind,
  type Side,
} from './config';
import { legalMoves, powerPointsHeld, squareLuminance, type Piece } from './board';
import { ARENA, zoneRadius, type CombatState, type Projectile } from './combat';
import { mageAlive, pieceUnderCursor, travelPoint, type GameState } from './game';
import { paintedImage, sheetImage, spriteFor } from './assets';
import { sheetFrameIndex, spriteSheet } from './sheets';
import { drawUnit, type UnitPose } from './glyphs';
import type { FrameInput, SideInput } from './input';

export const VIEW_W = 1280;
export const VIEW_H = 720;

const SERIF = 'Georgia, "Palatino Linotype", Palatino, serif';
const SANS = 'ui-sans-serif, system-ui, sans-serif';
const LEVEL_COLORS = ['#f7f1e4', '#e7d7ae', '#b7aa90', '#6d6576', '#2c2836', '#121016'];
const INK = '#f6efe2';
const MUTED = '#b7aa9c';
const GOLD = '#d4af55';
const VIOLET = '#9b74e0';

export function render(ctx: CanvasRenderingContext2D, game: GameState, frame: FrameInput): void {
  ctx.clearRect(0, 0, VIEW_W, VIEW_H);
  const sky = ctx.createLinearGradient(0, 0, VIEW_W, 0);
  sky.addColorStop(0, '#3a2814');
  sky.addColorStop(0.42, '#141018');
  sky.addColorStop(1, '#1a0c22');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  const warm = ctx.createRadialGradient(160, 180, 20, 160, 220, 420);
  warm.addColorStop(0, 'rgba(255, 196, 90, 0.16)');
  warm.addColorStop(1, 'rgba(255, 196, 90, 0)');
  ctx.fillStyle = warm;
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  const cold = ctx.createRadialGradient(1140, 200, 20, 1120, 240, 460);
  cold.addColorStop(0, 'rgba(140, 70, 210, 0.2)');
  cold.addColorStop(1, 'rgba(140, 70, 210, 0)');
  ctx.fillStyle = cold;
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);

  if (game.phase === 'join') drawJoin(ctx, game, frame);
  else if (game.phase === 'combat' && game.combat) drawCombat(ctx, game, game.combat);
  else drawStrategy(ctx, game, frame);

  if (game.spellMenu && game.phase === 'strategy') drawSpellMenu(ctx, game);
  if (game.phase !== 'join' && game.phase !== 'victory' && (game.disconnected.light || game.disconnected.dark)) {
    drawDisconnect(ctx, game);
  } else if (game.manualPause && game.phase !== 'join' && game.phase !== 'victory') {
    drawPause(ctx);
  }
}

function drawJoin(ctx: CanvasRenderingContext2D, game: GameState, frame: FrameInput): void {
  drawSun(ctx, 180, 150, game.time);
  drawMoon(ctx, 1100, 150, game.time);
  ctx.textAlign = 'center';
  ctx.fillStyle = INK;
  ctx.font = `600 84px ${SERIF}`;
  ctx.fillText('ARCHON', VIEW_W / 2, 200);
  ctx.font = `italic 22px ${SERIF}`;
  ctx.fillStyle = '#e4c98a';
  ctx.fillText('The Light and the Dark', VIEW_W / 2, 238);
  ctx.font = `16px ${SANS}`;
  ctx.fillStyle = MUTED;
  ctx.fillText('Two players, one machine. First controller is Light, the second is Dark.', VIEW_W / 2, 276);

  drawJoinCard(ctx, 150, 320, 'Light', '#e8c872', frame.light, game.join.light, 'WASD to move  ·  Space to fire');
  drawJoinCard(ctx, 770, 320, 'Dark', '#c7b0ff', frame.dark, game.join.dark, 'Arrows to move  ·  Enter to fire');

  ctx.textAlign = 'center';
  ctx.font = `20px ${SERIF}`;
  if (game.join.light && game.join.dark) {
    ctx.fillStyle = INK;
    ctx.fillText('Both sides are ready. Press fire to begin.', VIEW_W / 2, 660);
  } else {
    ctx.fillStyle = MUTED;
    ctx.fillText('Press any button to join.', VIEW_W / 2, 660);
  }
}

function drawJoinCard(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  title: string,
  color: string,
  input: SideInput,
  ready: boolean,
  keys: string,
): void {
  roundBox(ctx, x, y, 360, 250, 'rgba(18, 12, 22, 0.88)', color);
  ctx.textAlign = 'center';
  ctx.fillStyle = color;
  ctx.font = `600 32px ${SERIF}`;
  ctx.fillText(title, x + 180, y + 54);
  ctx.fillStyle = INK;
  ctx.font = `18px ${SANS}`;
  ctx.fillText(ready ? 'Ready' : input.padConnected ? 'Press any button' : 'Press a key to join', x + 180, y + 110);
  ctx.fillStyle = MUTED;
  ctx.font = `14px ${SANS}`;
  const pad = input.padConnected ? shorten(input.padId ?? 'Controller', 34) : 'Keyboard';
  ctx.fillText(pad, x + 180, y + 150);
  if (input.padConnected && input.padMapping && input.padMapping !== 'standard') {
    ctx.fillStyle = '#e7a23a';
    ctx.fillText('Switch this pad to standard / X-input mapping', x + 180, y + 176);
  }
  ctx.fillStyle = MUTED;
  ctx.fillText(keys, x + 180, y + 214);
}

function drawStrategy(ctx: CanvasRenderingContext2D, game: GameState, frame: FrameInput): void {
  const board = 576;
  const cell = board / 9;
  const ox = (VIEW_W - board) / 2;
  const oy = 104;
  const turn = game.board.turn;

  ctx.textAlign = 'center';
  ctx.fillStyle = '#e8c872';
  ctx.font = `600 15px ${SERIF}`;
  ctx.fillText('ARCHON', VIEW_W / 2, 24);
  ctx.fillStyle = turn === 'light' ? '#f0d48a' : '#d2c2ff';
  ctx.font = `22px ${SERIF}`;
  const turnLabel = game.phase === 'victory' ? victoryTitle(game) : turn === 'light' ? "Light's turn" : "Dark's turn";
  ctx.fillText(turnLabel, VIEW_W / 2, 48);
  drawLuminance(ctx, game, VIEW_W / 2, 66);
  if (game.banner && game.phase === 'strategy') {
    ctx.fillStyle = '#ffe7a8';
    ctx.font = `16px ${SERIF}`;
    ctx.fillText(game.banner.text, VIEW_W / 2, 90);
  }

  drawSidePanel(ctx, 18, 104, 320, 548, 'light', game, frame.light, turn === 'light');
  drawSidePanel(ctx, VIEW_W - 338, 104, 320, 548, 'dark', game, frame.dark, turn === 'dark');

  drawTableFrame(ctx, ox, oy, board);
  for (let y = 0; y < 9; y++) {
    for (let x = 0; x < 9; x++) {
      const level = squareLuminance(x, y, game.board.luminance.level);
      drawTile(ctx, ox + x * cell, oy + y * cell, cell, level, x * 17 + y * 31);
      if (isPowerPoint(x, y)) drawPowerGlow(ctx, ox + x * cell, oy + y * cell, cell, game.time);
    }
  }

  const moves = game.selectedId && game.phase === 'strategy' ? legalMoves(game.board, game.selectedId) : [];
  for (const move of moves) {
    const occ = game.board.pieces.find((p) => p.x === move.x && p.y === move.y);
    ctx.fillStyle = occ ? 'rgba(226, 59, 74, 0.45)' : 'rgba(255, 214, 120, 0.42)';
    ctx.fillRect(ox + move.x * cell + 7, oy + move.y * cell + 7, cell - 14, cell - 14);
  }

  const turnSide = game.board.turn;
  const hover = game.cursor[turnSide];
  for (const piece of game.board.pieces) {
    if (game.travel?.pieceId === piece.id) continue;
    const hovered = piece.side === turnSide && piece.x === hover.x && piece.y === hover.y;
    drawBoardPiece(
      ctx,
      piece,
      ox + piece.x * cell + cell / 2,
      oy + piece.y * cell + cell / 2,
      game.selectedId === piece.id,
      game.time,
      {
        faceLeft: piece.side === 'dark',
        clock: game.boardAnim[piece.id] ?? game.time,
        playing: boardSheetPlaying(game, piece, hovered),
      },
    );
  }
  if (game.travel) drawTravelingPiece(ctx, game, ox, oy, cell);

  for (const move of moves) {
    const occ = game.board.pieces.find((p) => p.x === move.x && p.y === move.y);
    strokeRect(ctx, ox + move.x * cell + 5, oy + move.y * cell + 5, cell - 10, cell - 10, occ ? '#ff5d6c' : '#ffe29a', 3);
  }
  for (let y = 0; y < 9; y++) {
    for (let x = 0; x < 9; x++) {
      if (!isPowerPoint(x, y)) continue;
      drawPowerGem(ctx, ox + x * cell, oy + y * cell, cell, game.time);
    }
  }

  const cursor = game.cursor[turn];
  strokeRect(ctx, ox + cursor.x * cell + 2, oy + cursor.y * cell + 2, cell - 4, cell - 4, turn === 'light' ? '#fff6d8' : '#efe6ff', 3);

  ctx.font = `12px ${SANS}`;
  ctx.fillStyle = MUTED;
  ctx.textAlign = 'center';
  for (let x = 0; x < 9; x++) ctx.fillText('ABCDEFGHI'[x] ?? '', ox + x * cell + cell / 2, oy + board + 14);
  ctx.textAlign = 'right';
  for (let y = 0; y < 9; y++) ctx.fillText(String(y + 1), ox - 8, oy + y * cell + cell / 2 + 4);

  drawInspect(ctx, game, cursor.x, cursor.y);

  if (game.phase === 'victory') {
    ctx.fillStyle = 'rgba(8, 6, 12, 0.55)';
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    const line = victoryTitle(game);
    const detail = victoryDetail(game);
    roundBox(ctx, 340, 250, 600, 200, '#1a1220', '#e8c872');
    ctx.textAlign = 'center';
    ctx.fillStyle = INK;
    ctx.font = `600 40px ${SERIF}`;
    ctx.fillText(line, VIEW_W / 2, 320);
    ctx.font = `18px ${SANS}`;
    ctx.fillStyle = MUTED;
    ctx.fillText(detail, VIEW_W / 2, 362);
    ctx.fillStyle = INK;
    ctx.fillText('Press fire to play again.', VIEW_W / 2, 408);
  }
}

function drawSidePanel(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  side: Side,
  game: GameState,
  input: SideInput,
  active: boolean,
): void {
  const color = side === 'light' ? GOLD : VIOLET;
  roundBox(ctx, x, y, w, h, side === 'light' ? 'rgba(28, 20, 12, 0.82)' : 'rgba(16, 10, 22, 0.86)', active ? color : 'rgba(255,255,255,0.08)');
  ctx.textAlign = 'left';
  ctx.fillStyle = color;
  ctx.font = `600 28px ${SERIF}`;
  ctx.fillText(side === 'light' ? 'Light' : 'Dark', x + 22, y + 42);
  const count = game.board.pieces.filter((p) => p.side === side).length;
  ctx.fillStyle = INK;
  ctx.font = `16px ${SANS}`;
  ctx.fillText(`${count} icons`, x + 22, y + 78);
  ctx.fillText(`Power points  ${powerPointsHeld(game.board, side)} / 5`, x + 22, y + 104);
  ctx.fillStyle = MUTED;
  ctx.font = `14px ${SANS}`;
  const pad = input.padConnected ? shorten(input.padId ?? 'Controller', 28) : 'Keyboard';
  ctx.fillText(pad, x + 22, y + 140);
  ctx.fillText(side === 'light' ? 'WASD · Space · X cancel · Q spells' : 'Arrows · Enter · Backspace · . spells', x + 22, y + 164);

  const wounded = game.board.pieces.filter((p) => p.side === side && p.hp < UNITS[p.type].hp);
  ctx.fillStyle = INK;
  ctx.font = `15px ${SERIF}`;
  ctx.fillText(wounded.length ? 'Wounded' : 'No wounds', x + 22, y + 214);
  ctx.font = `14px ${SANS}`;
  wounded.slice(0, 8).forEach((piece, i) => {
    ctx.fillStyle = MUTED;
    ctx.fillText(`${UNITS[piece.type].name}  ${piece.hp}/${UNITS[piece.type].hp}`, x + 22, y + 242 + i * 22);
  });

  ctx.fillStyle = MUTED;
  ctx.font = `13px ${SANS}`;
  const hint = side === 'light' ? 'Icons on a power point heal, and spells cannot touch them.' : 'Hold the square at the end of a fight. Wounds remain.';
  wrapText(ctx, hint, x + 22, y + h - 78, w - 44, 18);
}

function drawInspect(ctx: CanvasRenderingContext2D, game: GameState, x: number, y: number): void {
  const piece = pieceUnderCursor(game);
  const level = squareLuminance(x, y, game.board.luminance.level);
  const kind = squareKind(x, y);
  const ground =
    kind === 'light' ? 'Light square' : kind === 'dark' ? 'Dark square' : `Cycling · ${LUMINANCE_NAMES[level]}`;
  const power = isPowerPoint(x, y) ? '  ·  Power point' : '';
  let detail = `${ground}${power}`;
  if (piece) {
    const unit = UNITS[piece.type];
    const move = unit.movement === 'ground' ? `Ground ${unit.range}` : unit.movement === 'fly' ? `Fly ${unit.range}` : `Teleport ${unit.range}`;
    const hp = piece.type === 'shapeshifter' ? 'mirrors its foe' : `${piece.hp}/${unit.hp}`;
    detail = `${unit.name}   ${hp}   ${move}   ${unit.attack.weapon}   ·   ${detail}`;
  } else if (game.selectedId) {
    detail = `Choose a highlighted square.   ·   ${detail}`;
  }
  ctx.textAlign = 'center';
  ctx.font = `15px ${SANS}`;
  ctx.fillStyle = INK;
  ctx.fillText(detail, VIEW_W / 2, 716);
}

function boardPose(piece: Piece, time: number): UnitPose {
  let hash = 0;
  for (let i = 0; i < piece.id.length; i++) hash = (hash * 33 + piece.id.charCodeAt(i)) | 0;
  const t = time + (hash % 40) / 10;
  const flyer = isFloater(piece.type);
  const heavy = piece.type === 'golem' || piece.type === 'troll';
  return { t, stride: t * (heavy ? 2.2 : flyer ? 4 : 3.2), move: flyer ? 0.35 : heavy ? 0.2 : 0.15 };
}

function boardSheetPlaying(game: GameState, piece: Piece, hovered: boolean): boolean {
  const sheet = spriteSheet(piece.type);
  if (!sheet) return false;
  if (sheet.loopWhileIdle) return true;
  return game.selectedId === piece.id || hovered;
}

function drawTravelingPiece(
  ctx: CanvasRenderingContext2D,
  game: GameState,
  ox: number,
  oy: number,
  cell: number,
): void {
  const travel = game.travel;
  if (!travel) return;
  const piece = game.board.pieces.find((entry) => entry.id === travel.pieceId);
  if (!piece) return;
  const t = Math.max(0, Math.min(1, travel.elapsed / travel.duration));
  const point = travelPoint(travel.path, t);
  const cx = ox + point.x * cell + cell / 2;
  const cy = oy + point.y * cell + cell / 2;
  for (const puff of travel.dust) {
    const fade = Math.max(0, 1 - puff.age / 0.45);
    ctx.fillStyle = `rgba(196, 176, 140, ${0.45 * fade})`;
    ctx.beginPath();
    ctx.ellipse(ox + puff.x * cell + cell / 2, oy + puff.y * cell + cell / 2 + 16, 7 + puff.age * 10, 3.5, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  const arc = travel.airborne ? Math.sin(t * Math.PI) * 16 : 0;
  drawBoardPiece(ctx, piece, cx, cy - arc, false, game.time, {
    faceLeft: travel.faceLeft,
    clock: game.boardAnim[piece.id] ?? travel.elapsed,
    playing: true,
    shadowDrop: arc,
  });
}

function drawBoardPiece(
  ctx: CanvasRenderingContext2D,
  piece: Piece,
  cx: number,
  cy: number,
  selected: boolean,
  time: number,
  draw: { faceLeft: boolean; clock: number; playing: boolean; shadowDrop?: number },
): void {
  const pose = boardPose(piece, time);
  const flyer = isFloater(piece.type);
  const caster = piece.type === 'wizard' || piece.type === 'sorceress';
  const shifter = piece.type === 'shapeshifter';
  const sheet = readySheet(piece.type);
  const bob = sheet
    ? draw.playing && !sheet.def.loopWhileIdle
      ? Math.abs(Math.sin(draw.clock * 10)) * 1.3
      : piece.type === 'phoenix'
        ? Math.sin(pose.t * 3.2) * 1.4
        : Math.sin(pose.t * 1.6) * 0.45
    : flyer
      ? Math.sin(pose.t * 3.2) * 2.6
      : caster
        ? Math.sin(pose.t * 2.1) * 1.2
        : Math.sin(pose.stride) * 0.9;
  const pulse = shifter ? 1 + Math.sin(pose.t * 4.2) * 0.045 : 1;
  const shadowDrop = draw.shadowDrop ?? 0;
  ctx.save();
  ctx.translate(cx, selected ? cy - 6 : cy);
  drawGroundShadow(ctx, 20 + shadowDrop, shadowDrop > 0 ? 14 : 16, shadowDrop > 0 ? 5 : 6, flyer || shadowDrop > 0 ? 0.28 : 0.42);
  drawSideAura(ctx, piece.side, caster || shifter ? 24 + Math.sin(pose.t * 5) * 3 : 22, shifter);
  ctx.translate(0, bob);
  if (caster) ctx.rotate(Math.sin(pose.t * 1.8) * 0.04);
  const faceLeft = draw.faceLeft;
  const size = 60 * UNITS[piece.type].drawScale * (sheet?.def.drawScale ?? 1);
  if (sheet) {
    drawSheetFrame(ctx, sheet.image, sheet.def, sheetFrameIndex(sheet.def, draw.clock, draw.playing), size, faceLeft);
  } else {
    const sprite = spriteFor(piece.type);
    if (sprite) {
      drawPaintedSprite(ctx, sprite, size, faceLeft, pulse, pulse);
    } else {
      drawUnit(ctx, piece.type, piece.side, 58 * UNITS[piece.type].drawScale, pose);
    }
  }
  const max = UNITS[piece.type].hp;
  if (piece.hp < max) {
    ctx.fillStyle = '#2a1218';
    ctx.fillRect(-16, 26, 32, 4);
    ctx.fillStyle = piece.hp / max < 0.35 ? '#e23b4a' : '#e0b15a';
    ctx.fillRect(-16, 26, 32 * (piece.hp / max), 4);
  }
  ctx.restore();
}

function drawCombat(ctx: CanvasRenderingContext2D, game: GameState, combat: CombatState): void {
  const mag = combat.shake;
  ctx.save();
  if (mag > 0) ctx.translate(Math.sin(game.time * 42) * mag, Math.cos(game.time * 37) * mag * 0.65);

  drawArenaFloor(ctx, combat);
  if (combat.power) {
    ctx.save();
    ctx.strokeStyle = 'rgba(255, 214, 120, 0.55)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(ARENA.x + ARENA.w / 2, ARENA.y + ARENA.h / 2, 78, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  combat.obstacles.forEach((obstacle, index) => {
    const damage = 1 - obstacle.hp / obstacle.maxHp;
    if (obstacle.kind === 'rock') drawRock(ctx, obstacle.x, obstacle.y, obstacle.w, obstacle.h, damage, index);
    else drawBush(ctx, obstacle.x, obstacle.y, obstacle.w, obstacle.h, damage);
  });

  for (const zone of combat.zones) {
    const radius = zoneRadius(zone);
    ctx.beginPath();
    ctx.arc(zone.x, zone.y, radius, 0, Math.PI * 2);
    ctx.fillStyle = zone.shot === 'flame' ? 'rgba(255, 120, 30, 0.28)' : 'rgba(220, 255, 230, 0.22)';
    ctx.fill();
    ctx.lineWidth = 3;
    ctx.strokeStyle = zone.shot === 'flame' ? 'rgba(255, 170, 60, 0.9)' : 'rgba(230, 255, 236, 0.85)';
    ctx.stroke();
  }

  for (const shot of combat.projectiles) drawProjectile(ctx, shot);

  for (const bit of combat.fx) {
    ctx.globalAlpha = Math.max(0, bit.life / bit.max);
    ctx.fillStyle = bit.color;
    ctx.beginPath();
    ctx.arc(bit.x, bit.y, bit.size * (0.6 + bit.life / bit.max), 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;
  }

  for (const fighter of combat.fighters) {
    if (fighter.swing > 0) {
      ctx.beginPath();
      ctx.strokeStyle = fighter.side === 'light' ? 'rgba(255, 236, 190, 0.9)' : 'rgba(230, 210, 255, 0.9)';
      ctx.lineWidth = 4;
      ctx.arc(fighter.x, fighter.y, 52, fighter.facing - 0.75, fighter.facing + 0.75);
      ctx.stroke();
    }
    const pose: UnitPose = { t: fighter.anim, stride: fighter.stride, move: fighter.moveBlend };
    const flyer = isFloater(fighter.glyph);
    const heavy = fighter.glyph === 'golem' || fighter.glyph === 'troll';
    const caster = fighter.glyph === 'wizard' || fighter.glyph === 'sorceress';
    const shifter = fighter.mimic || fighter.glyph === 'shapeshifter';
    const sheet = readySheet(fighter.glyph);
    const bob = sheet
      ? fighter.glyph === 'phoenix'
        ? Math.sin(fighter.anim * 4.2) * (2 + fighter.moveBlend * 1.5)
        : Math.abs(Math.sin(fighter.stride)) * fighter.moveBlend * 1.6
      : flyer
        ? Math.sin(fighter.anim * (fighter.glyph === 'phoenix' ? 7 : 4.5)) * (4 + fighter.moveBlend * 4)
        : heavy
          ? Math.abs(Math.sin(fighter.stride)) * fighter.moveBlend * 4.5
          : caster
            ? Math.sin(fighter.anim * 2.2) * 2.2
            : Math.sin(fighter.stride * 2) * (1.2 + fighter.moveBlend * 2.2);
    const lean = Math.max(-0.22, Math.min(0.22, fighter.vx / Math.max(80, fighter.speed) * 0.2));
    const ripple = shifter ? 1 + Math.sin(fighter.anim * 5.5) * 0.05 : 1;
    const squash = sheet ? 1 : heavy ? 1 + Math.sin(fighter.stride) * fighter.moveBlend * 0.06 : ripple;
    const stretch = sheet ? 1 : heavy ? 1 - Math.sin(fighter.stride) * fighter.moveBlend * 0.05 : ripple;
    const attacking = fighter.swing > 0 || fighter.cooldown > fighter.attack.interval - 0.16;
    const lunge = attacking ? Math.cos(fighter.facing) * (caster ? 5 : 9) : 0;
    ctx.save();
    ctx.translate(fighter.x, fighter.y);
    drawGroundShadow(ctx, flyer ? 28 - bob * 0.4 : 24, flyer ? 18 : 20, flyer ? 6 : 7, flyer ? 0.32 : 0.48);
    const aura = caster || shifter || fighter.glyph === 'knight' ? 32 + Math.sin(fighter.anim * 6) * 4 : 28;
    drawSideAura(ctx, fighter.side, aura, shifter);
    ctx.translate(lunge, bob);
    ctx.rotate(lean + (caster ? Math.sin(fighter.anim * 1.7) * 0.05 : 0));
    const faceLeft = Math.cos(fighter.facing) < 0;
    if (sheet) {
      const playing = sheet.def.loopWhileIdle || fighter.sheetClock > 0;
      drawSheetFrame(
        ctx,
        sheet.image,
        sheet.def,
        sheetFrameIndex(sheet.def, fighter.sheetClock, playing),
        118 * fighter.drawScale * (sheet.def.drawScale ?? 1),
        faceLeft,
      );
    } else {
      const sprite = spriteFor(fighter.glyph);
      if (sprite) {
        const size = 118 * fighter.drawScale;
        drawPaintedSprite(ctx, sprite, size, faceLeft, squash, stretch);
      } else {
        drawUnit(ctx, fighter.glyph, fighter.side, 96 * fighter.drawScale, pose);
      }
    }
    if (fighter.hitFlash > 0) {
      ctx.globalAlpha = Math.min(0.7, fighter.hitFlash * 4);
      ctx.fillStyle = '#fff';
      ctx.beginPath();
      ctx.arc(0, 0, 20, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 1;
    }
    ctx.rotate(fighter.facing);
    ctx.fillStyle = fighter.side === 'light' ? '#fff4d2' : '#efe6ff';
    ctx.beginPath();
    ctx.moveTo(26, 0);
    ctx.lineTo(14, -6);
    ctx.lineTo(14, 6);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  for (const floater of combat.floaters) {
    ctx.globalAlpha = Math.max(0, floater.life / floater.max);
    ctx.fillStyle = INK;
    ctx.font = `bold 16px ${SANS}`;
    ctx.textAlign = 'center';
    ctx.fillText(floater.text, floater.x, floater.y - (1 - floater.life / floater.max) * 18);
    ctx.globalAlpha = 1;
  }
  ctx.restore();

  const [a, d] = combat.fighters;
  drawLife(ctx, 28, 120, a, true);
  drawLife(ctx, VIEW_W - 52, 120, d, false);

  const remain = Math.max(0, combat.timeLimit - combat.time);
  ctx.textAlign = 'center';
  ctx.fillStyle = INK;
  ctx.font = `18px ${SERIF}`;
  ctx.fillText(remain.toFixed(0), VIEW_W / 2, 36);
  ctx.font = `13px ${SANS}`;
  ctx.fillStyle = MUTED;
  const ground = LUMINANCE_NAMES[combat.groundLevel] ?? 'Dim';
  ctx.fillText(combat.power ? `${ground} ground  ·  power point` : `${ground} ground`, VIEW_W / 2, 56);
  ctx.fillText('Hold fire to aim. Release to move. Boulders break cover.', VIEW_W / 2, 706);

  if (combat.frozen && combat.winner) {
    const text =
      combat.winner === 'draw'
        ? 'Both fall'
        : combat.winner === 'attacker'
          ? `${a.name} wins`
          : `${d.name} wins`;
    drawBanner(ctx, text);
  }
}

function drawLife(ctx: CanvasRenderingContext2D, x: number, y: number, fighter: CombatState['fighters'][number], left: boolean): void {
  const h = 420;
  const frac = fighter.maxHp > 0 ? fighter.hp / fighter.maxHp : 0;
  const trim = fighter.side === 'light' ? GOLD : VIOLET;
  ctx.fillStyle = '#0c0a10';
  ctx.fillRect(x - 3, y - 8, 24, h + 16);
  ctx.strokeStyle = trim;
  ctx.lineWidth = 2;
  ctx.strokeRect(x - 3.5, y - 8.5, 25, h + 17);
  ctx.fillStyle = '#16121a';
  ctx.fillRect(x, y, 18, h);
  const fill = h * Math.max(0, frac);
  const life = ctx.createLinearGradient(x, y + h, x, y);
  if (fighter.side === 'light') {
    life.addColorStop(0, '#8a6230');
    life.addColorStop(1, '#ffe7a8');
  } else {
    life.addColorStop(0, '#4a2068');
    life.addColorStop(1, '#e0b0ff');
  }
  ctx.fillStyle = life;
  ctx.fillRect(x, y + (h - fill), 18, fill);
  ctx.save();
  ctx.translate(left ? x + 28 : x - 8, y + h / 2);
  ctx.rotate(-Math.PI / 2);
  ctx.textAlign = 'center';
  ctx.fillStyle = INK;
  ctx.font = `16px ${SERIF}`;
  ctx.fillText(fighter.name, 0, 0);
  ctx.restore();
  const ready = fighter.attack.interval <= 0 ? 1 : 1 - fighter.cooldown / fighter.attack.interval;
  const bx = left ? x - 6 : x - 6;
  ctx.fillStyle = '#2a2430';
  ctx.fillRect(bx, y + h + 14, 30, 6);
  ctx.fillStyle = ready >= 0.999 ? '#9be7a8' : '#e0b15a';
  ctx.fillRect(bx, y + h + 14, 30 * Math.max(0, Math.min(1, ready)), 6);
  ctx.textAlign = 'center';
  ctx.font = `12px ${SANS}`;
  ctx.fillStyle = MUTED;
  ctx.fillText(fighter.bonus > 0 ? `+${fighter.bonus} ground` : 'no bonus', x + 9, y - 12);
}

function drawProjectile(ctx: CanvasRenderingContext2D, shot: Projectile): void {
  ctx.save();
  ctx.translate(shot.x, shot.y);
  ctx.rotate(Math.atan2(shot.vy, shot.vx));
  ctx.shadowBlur = 12;
  if (shot.shot === 'boulder') {
    ctx.shadowColor = 'rgba(80, 60, 40, 0.6)';
    const rock = ctx.createRadialGradient(-3, -3, 2, 0, 0, shot.radius);
    rock.addColorStop(0, '#d8cbb8');
    rock.addColorStop(1, '#5c5348');
    ctx.fillStyle = rock;
    ctx.beginPath();
    ctx.arc(0, 0, shot.radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#2a241e';
    ctx.stroke();
  } else if (shot.shot === 'arrow' || shot.shot === 'spear') {
    ctx.shadowColor = '#ffe7a8';
    ctx.strokeStyle = '#fff6e4';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(-12, 0);
    ctx.lineTo(10, 0);
    ctx.stroke();
    ctx.fillStyle = '#f0d48a';
    ctx.beginPath();
    ctx.moveTo(14, 0);
    ctx.lineTo(6, -4);
    ctx.lineTo(6, 4);
    ctx.fill();
  } else if (shot.shot === 'fire' || shot.shot === 'breath') {
    ctx.shadowColor = '#ff8a2a';
    const g = ctx.createRadialGradient(0, 0, 2, 0, 0, shot.radius + 6);
    g.addColorStop(0, '#fff6d0');
    g.addColorStop(0.45, '#ff8a2a');
    g.addColorStop(1, 'rgba(120, 20, 40, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(0, 0, shot.radius + 6, 0, Math.PI * 2);
    ctx.fill();
  } else if (shot.shot === 'lightning') {
    ctx.shadowColor = '#c9a6ff';
    ctx.strokeStyle = '#f0e6ff';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(-14, 2);
    ctx.lineTo(-4, -5);
    ctx.lineTo(3, 4);
    ctx.lineTo(14, -3);
    ctx.stroke();
  } else if (shot.shot === 'wind') {
    ctx.shadowColor = '#9fe8ff';
    ctx.strokeStyle = '#e7fbff';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, 0, shot.radius * 0.75, 0.2, 4.2);
    ctx.stroke();
  } else if (shot.shot === 'quill') {
    ctx.shadowColor = '#c9a0ff';
    ctx.strokeStyle = '#f0d8ff';
    ctx.lineWidth = 2;
    for (const dy of [-4, 0, 4]) {
      ctx.beginPath();
      ctx.moveTo(-8, dy);
      ctx.lineTo(9, dy);
      ctx.stroke();
    }
  } else {
    ctx.shadowColor = '#fff1b0';
    ctx.fillStyle = '#fff8dc';
    ctx.beginPath();
    ctx.arc(0, 0, Math.max(3, shot.radius), 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawRock(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, damage: number, seed: number): void {
  const image = paintedImage('rock');
  if (image) {
    const cx = x + w / 2;
    const cy = y + h / 2;
    const size = Math.max(w, h) * 1.35;
    ctx.save();
    ctx.drawImage(image, cx - size / 2, cy - size / 2, size, size);
    if (damage > 0) {
      ctx.globalAlpha = Math.min(0.55, damage * 0.7);
      ctx.fillStyle = '#3a100c';
      ctx.beginPath();
      ctx.ellipse(cx, cy, w * 0.42, h * 0.38, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 1;
      ctx.strokeStyle = 'rgba(255, 90, 60, 0.85)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(cx - w * 0.2, cy - h * 0.15);
      ctx.lineTo(cx + w * 0.05, cy + h * 0.1);
      ctx.lineTo(cx + w * 0.22, cy - h * 0.05);
      ctx.stroke();
    }
    ctx.restore();
    return;
  }
  const cracked = damage > 0;
  const cx = x + w / 2;
  const cy = y + h / 2;
  ctx.beginPath();
  for (let k = 0; k < 8; k++) {
    const a = (k / 8) * Math.PI * 2 - 0.4;
    const j = 0.74 + ((seed * 13 + k * 7) % 6) / 22;
    const px = cx + Math.cos(a) * (w / 2) * j;
    const py = cy + Math.sin(a) * (h / 2) * j;
    if (k === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  const stone = ctx.createRadialGradient(cx - w * 0.18, cy - h * 0.22, 4, cx, cy, Math.max(w, h) * 0.6);
  stone.addColorStop(0, cracked ? '#8a7d70' : '#b7aa9a');
  stone.addColorStop(1, cracked ? '#3e3832' : '#5c534c');
  ctx.fillStyle = stone;
  ctx.fill();
  ctx.strokeStyle = '#241e1a';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.strokeStyle = 'rgba(255, 236, 210, 0.28)';
  ctx.beginPath();
  ctx.moveTo(cx - w * 0.22, cy - h * 0.08);
  ctx.quadraticCurveTo(cx - w * 0.05, cy - h * 0.28, cx + w * 0.16, cy - h * 0.12);
  ctx.stroke();
  if (cracked) {
    ctx.strokeStyle = '#1a1410';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(cx - w * 0.22, cy - h * 0.16);
    ctx.lineTo(cx - w * 0.02, cy + h * 0.08);
    ctx.lineTo(cx + w * 0.18, cy - h * 0.04);
    ctx.lineTo(cx + w * 0.08, cy + h * 0.24);
    ctx.stroke();
  }
}

function drawBush(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, damage: number): void {
  const image = paintedImage('bush');
  if (image) {
    const cx = x + w / 2;
    const cy = y + h / 2;
    const size = Math.max(w, h) * 1.45;
    ctx.save();
    if (damage > 0) ctx.globalAlpha = 1 - damage * 0.35;
    ctx.drawImage(image, cx - size / 2, cy - size / 2, size, size);
    ctx.restore();
    return;
  }
  const hurt = damage > 0;
  const cx = x + w / 2;
  const cy = y + h / 2;
  ctx.fillStyle = hurt ? '#2c1c1a' : '#241416';
  ctx.beginPath();
  ctx.ellipse(cx, cy + h * 0.12, w * 0.38, h * 0.28, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = hurt ? '#5a3830' : '#6a4038';
  ctx.lineWidth = 2;
  for (let i = 0; i < 6; i++) {
    const x0 = cx - w * 0.28 + i * (w * 0.11);
    ctx.beginPath();
    ctx.moveTo(x0, cy + h * 0.16);
    ctx.lineTo(x0 + (i % 2 === 0 ? -5 : 6), cy - h * 0.28);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(x0 + 2, cy - h * 0.08);
    ctx.lineTo(x0 + 8, cy - h * 0.16);
    ctx.stroke();
  }
  ctx.fillStyle = hurt ? '#4a2828' : '#6a3044';
  ctx.beginPath();
  ctx.arc(cx - 6, cy + 2, 3.5, 0, Math.PI * 2);
  ctx.arc(cx + 7, cy + 4, 3, 0, Math.PI * 2);
  ctx.fill();
}

function drawLuminance(ctx: CanvasRenderingContext2D, game: GameState, cx: number, cy: number): void {
  const level = game.board.luminance.level;
  const dir = game.board.luminance.direction;
  const w = 18;
  for (let i = 0; i < 6; i++) {
    const x = cx - 70 + i * (w + 6);
    ctx.fillStyle = LEVEL_COLORS[i] ?? '#333';
    ctx.fillRect(x, cy - 8, w, 12);
    if (i === level) {
      ctx.strokeStyle = '#ffe7a8';
      ctx.lineWidth = 2;
      ctx.strokeRect(x - 1, cy - 9, w + 2, 14);
    }
  }
  ctx.fillStyle = MUTED;
  ctx.font = `12px ${SANS}`;
  ctx.textAlign = 'left';
  ctx.fillText(dir === 1 ? 'darkening' : 'lightening', cx + 78, cy + 2);
  ctx.textAlign = 'right';
  ctx.fillText(`Round ${game.board.rounds}`, cx - 86, cy + 2);
}

function drawSpellMenu(ctx: CanvasRenderingContext2D, game: GameState): void {
  ctx.fillStyle = 'rgba(8, 6, 12, 0.62)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  roundBox(ctx, 300, 70, 680, 580, '#1a1222', '#e8c872');
  const side = game.board.turn;
  const alive = mageAlive(game.board, side);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#e8c872';
  ctx.font = `600 28px ${SERIF}`;
  ctx.fillText(side === 'light' ? 'Wizard' : 'Sorceress', VIEW_W / 2, 112);
  ctx.font = `15px ${SANS}`;
  ctx.fillStyle = alive ? MUTED : '#e7a23a';
  ctx.fillText(alive ? 'Spells are not in this build. The list is the original seven.' : 'Your mage has fallen. The remaining spells are lost.', VIEW_W / 2, 140);
  SPELLS.forEach((spell, i) => {
    const y = 176 + i * 52;
    ctx.textAlign = 'left';
    ctx.fillStyle = i === SPELLS.length - 1 ? INK : '#d9d0c4';
    ctx.font = `16px ${SERIF}`;
    ctx.fillText(spell.name, 340, y);
    ctx.fillStyle = MUTED;
    ctx.font = `13px ${SANS}`;
    ctx.fillText(spell.summary, 340, y + 20);
  });
  ctx.textAlign = 'center';
  ctx.fillStyle = INK;
  ctx.font = `14px ${SANS}`;
  ctx.fillText('Fire, cancel, or the spell button closes this menu.', VIEW_W / 2, 620);
}

function drawDisconnect(ctx: CanvasRenderingContext2D, game: GameState): void {
  ctx.fillStyle = 'rgba(8, 6, 12, 0.72)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  roundBox(ctx, 300, 240, 680, 220, '#1a1222', '#e23b4a');
  ctx.textAlign = 'center';
  ctx.fillStyle = INK;
  ctx.font = `600 32px ${SERIF}`;
  const who = [game.disconnected.light ? 'Light' : null, game.disconnected.dark ? 'Dark' : null].filter(Boolean).join(' and ');
  ctx.fillText(`${who} controller disconnected`, VIEW_W / 2, 310);
  ctx.font = `16px ${SANS}`;
  ctx.fillStyle = MUTED;
  ctx.fillText('Reconnect the pad to resume.', VIEW_W / 2, 352);
  const keys = [
    game.disconnected.light ? 'Space continues Light on the keyboard' : null,
    game.disconnected.dark ? 'Enter continues Dark on the keyboard' : null,
  ]
    .filter(Boolean)
    .join('   ·   ');
  ctx.fillText(keys, VIEW_W / 2, 386);
}

function drawPause(ctx: CanvasRenderingContext2D): void {
  ctx.fillStyle = 'rgba(8, 6, 12, 0.55)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  roundBox(ctx, 460, 280, 360, 140, '#1a1222', '#e8c872');
  ctx.textAlign = 'center';
  ctx.fillStyle = INK;
  ctx.font = `600 36px ${SERIF}`;
  ctx.fillText('Paused', VIEW_W / 2, 340);
  ctx.font = `15px ${SANS}`;
  ctx.fillStyle = MUTED;
  ctx.fillText('Start or P to resume', VIEW_W / 2, 376);
}

function drawBanner(ctx: CanvasRenderingContext2D, text: string): void {
  roundBox(ctx, 360, 12, 560, 36, 'rgba(16, 10, 18, 0.9)', '#e8c872');
  ctx.textAlign = 'center';
  ctx.fillStyle = INK;
  ctx.font = `16px ${SERIF}`;
  ctx.fillText(text, VIEW_W / 2, 36);
}

function victoryTitle(game: GameState): string {
  if (game.board.winner === 'draw') return 'Stalemate';
  if (game.board.winner === 'light') return 'The Light prevails';
  return 'The Dark prevails';
}

function victoryDetail(game: GameState): string {
  if (game.board.winReason === 'mutual') return 'The last two icons destroyed each other.';
  if (game.board.winReason === 'power') return 'All five power points are held.';
  return 'The enemy army is gone.';
}

function drawPowerGlow(ctx: CanvasRenderingContext2D, x: number, y: number, cell: number, time: number): void {
  const pulse = 0.45 + 0.55 * Math.sin(time * 3.2);
  const cx = x + cell / 2;
  const cy = y + cell / 2;
  const glow = ctx.createRadialGradient(cx, cy, 4, cx, cy, cell * 0.48);
  glow.addColorStop(0, `rgba(255, 214, 120, ${0.28 + pulse * 0.22})`);
  glow.addColorStop(1, 'rgba(255, 214, 120, 0)');
  ctx.fillStyle = glow;
  ctx.fillRect(x, y, cell, cell);
}

function drawPowerGem(ctx: CanvasRenderingContext2D, x: number, y: number, cell: number, time: number): void {
  const pulse = 0.6 + 0.4 * Math.sin(time * 3.4);
  ctx.save();
  ctx.translate(x + cell - 11, y + 11);
  ctx.shadowColor = 'rgba(255, 206, 110, 0.9)';
  ctx.shadowBlur = 8 + pulse * 6;
  ctx.rotate(Math.PI / 4);
  ctx.fillStyle = `rgba(255, 226, 150, ${0.8 + pulse * 0.2})`;
  ctx.fillRect(-4.5, -4.5, 9, 9);
  ctx.restore();
}

function readySheet(glyph: string): { def: NonNullable<ReturnType<typeof spriteSheet>>; image: HTMLImageElement } | null {
  const def = spriteSheet(glyph);
  if (!def) return null;
  const image = sheetImage(def.src);
  if (!image) return null;
  return { def, image };
}

function drawSheetFrame(
  ctx: CanvasRenderingContext2D,
  image: HTMLImageElement,
  def: { frames: number; frameWidth: number; frameHeight: number },
  frame: number,
  size: number,
  faceLeft: boolean,
): void {
  const index = Math.max(0, Math.min(def.frames - 1, frame));
  ctx.save();
  ctx.scale(faceLeft ? -1 : 1, 1);
  ctx.drawImage(
    image,
    index * def.frameWidth,
    0,
    def.frameWidth,
    def.frameHeight,
    -size / 2,
    -size / 2,
    size,
    size,
  );
  ctx.restore();
}

function drawPaintedSprite(
  ctx: CanvasRenderingContext2D,
  image: HTMLImageElement,
  size: number,
  faceLeft: boolean,
  scaleX: number,
  scaleY: number,
): void {
  ctx.save();
  ctx.scale((faceLeft ? -1 : 1) * scaleX, scaleY);
  ctx.drawImage(image, -size / 2, -size / 2, size, size);
  ctx.restore();
}

function drawGroundShadow(ctx: CanvasRenderingContext2D, y: number, rx: number, ry: number, alpha: number): void {
  ctx.save();
  ctx.fillStyle = `rgba(0, 0, 0, ${alpha})`;
  ctx.beginPath();
  ctx.ellipse(0, y, rx, ry, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function isFloater(glyph: string): boolean {
  return (
    glyph === 'phoenix' ||
    glyph === 'dragon' ||
    glyph === 'valkyrie' ||
    glyph === 'djinni' ||
    glyph === 'banshee' ||
    glyph === 'manticore'
  );
}

function drawSideAura(ctx: CanvasRenderingContext2D, side: 'light' | 'dark', radius: number, mimic = false): void {
  const glow = ctx.createRadialGradient(0, 6, 4, 0, 8, radius);
  if (mimic) {
    glow.addColorStop(0, 'rgba(168, 92, 230, 0.42)');
    glow.addColorStop(0.6, 'rgba(90, 40, 140, 0.2)');
    glow.addColorStop(1, 'rgba(60, 20, 100, 0)');
  } else if (side === 'light') {
    glow.addColorStop(0, 'rgba(255, 214, 120, 0.34)');
    glow.addColorStop(1, 'rgba(255, 214, 120, 0)');
  } else {
    glow.addColorStop(0, 'rgba(196, 64, 92, 0.28)');
    glow.addColorStop(0.55, 'rgba(120, 60, 180, 0.16)');
    glow.addColorStop(1, 'rgba(80, 30, 120, 0)');
  }
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(0, 4, radius, 0, Math.PI * 2);
  ctx.fill();
}

function drawTile(ctx: CanvasRenderingContext2D, x: number, y: number, size: number, level: number, seed: number): void {
  const lightTile = paintedImage('tile-light');
  const darkTile = paintedImage('tile-dark');
  if (lightTile && darkTile) {
    const lightAmount = 1 - Math.max(0, Math.min(5, level)) / 5;
    ctx.drawImage(darkTile, x, y, size, size);
    if (lightAmount > 0) {
      ctx.save();
      ctx.globalAlpha = lightAmount;
      ctx.drawImage(lightTile, x, y, size, size);
      ctx.restore();
    }
    ctx.strokeStyle = 'rgba(20, 12, 8, 0.55)';
    ctx.lineWidth = 1;
    ctx.strokeRect(x + 0.5, y + 0.5, size - 1, size - 1);
    return;
  }
  const base = LEVEL_COLORS[level] ?? '#333';
  const light = level <= 2;
  ctx.fillStyle = '#0c0a0e';
  ctx.fillRect(x, y, size, size);
  const inset = 2;
  const g = ctx.createLinearGradient(x, y, x + size, y + size);
  g.addColorStop(0, light ? '#fffaf0' : '#3a3444');
  g.addColorStop(0.45, base);
  g.addColorStop(1, light ? '#cbb892' : '#0a090e');
  ctx.fillStyle = g;
  ctx.fillRect(x + inset, y + inset, size - inset * 2, size - inset * 2);
  ctx.strokeStyle = light ? 'rgba(255, 248, 230, 0.55)' : 'rgba(180, 160, 210, 0.18)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  const wobble = ((seed * 13) % 7) - 3;
  ctx.moveTo(x + 8, y + 18 + wobble);
  ctx.quadraticCurveTo(x + size * 0.45, y + 10 - wobble, x + size - 10, y + 26 + wobble);
  ctx.stroke();
  ctx.strokeStyle = light ? 'rgba(120, 90, 40, 0.18)' : 'rgba(0, 0, 0, 0.45)';
  ctx.beginPath();
  ctx.moveTo(x + 12, y + size - 16);
  ctx.quadraticCurveTo(x + size * 0.5, y + size - 8 + wobble, x + size - 8, y + size - 20);
  ctx.stroke();
  ctx.strokeStyle = light ? 'rgba(90, 64, 28, 0.35)' : 'rgba(212, 175, 85, 0.16)';
  ctx.strokeRect(x + inset + 0.5, y + inset + 0.5, size - inset * 2 - 1, size - inset * 2 - 1);
}

function drawTableFrame(ctx: CanvasRenderingContext2D, ox: number, oy: number, board: number): void {
  const pad = 16;
  ctx.fillStyle = '#1a120c';
  ctx.fillRect(ox - pad, oy - pad, board + pad * 2, board + pad * 2);
  const rim = ctx.createLinearGradient(ox - pad, oy, ox + board + pad, oy);
  rim.addColorStop(0, '#f0d48a');
  rim.addColorStop(0.5, '#8a6230');
  rim.addColorStop(1, '#6a48a0');
  ctx.strokeStyle = rim;
  ctx.lineWidth = 5;
  ctx.strokeRect(ox - pad + 3, oy - pad + 3, board + pad * 2 - 6, board + pad * 2 - 6);
  ctx.strokeStyle = 'rgba(255, 236, 190, 0.55)';
  ctx.lineWidth = 1.5;
  ctx.strokeRect(ox - 6, oy - 6, board + 12, board + 12);
  const corners: [number, number][] = [
    [ox - pad, oy - pad],
    [ox + board + pad, oy - pad],
    [ox - pad, oy + board + pad],
    [ox + board + pad, oy + board + pad],
  ];
  for (const [cx, cy] of corners) {
    ctx.fillStyle = GOLD;
    ctx.beginPath();
    ctx.arc(cx, cy, 5, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawArenaFloor(ctx: CanvasRenderingContext2D, combat: CombatState): void {
  const level = combat.groundLevel;
  const base = LEVEL_COLORS[level] ?? '#333';
  const painted = paintedImage('arena-bg');
  if (painted) {
    ctx.drawImage(painted, ARENA.x, ARENA.y, ARENA.w, ARENA.h);
    ctx.save();
    ctx.beginPath();
    ctx.rect(ARENA.x, ARENA.y, ARENA.w, ARENA.h);
    ctx.clip();
    if (level <= 2) {
      ctx.fillStyle = `rgba(255, 206, 120, ${0.16 - level * 0.04})`;
      ctx.fillRect(ARENA.x, ARENA.y, ARENA.w, ARENA.h);
    } else {
      ctx.fillStyle = `rgba(12, 6, 18, ${0.12 + (level - 3) * 0.1})`;
      ctx.fillRect(ARENA.x, ARENA.y, ARENA.w, ARENA.h);
    }
    const vignette = ctx.createRadialGradient(
      ARENA.x + ARENA.w / 2,
      ARENA.y + ARENA.h / 2,
      120,
      ARENA.x + ARENA.w / 2,
      ARENA.y + ARENA.h / 2,
      ARENA.w * 0.62,
    );
    vignette.addColorStop(0, 'rgba(0,0,0,0)');
    vignette.addColorStop(1, level >= 3 ? 'rgba(8, 2, 14, 0.55)' : 'rgba(40, 22, 8, 0.28)');
    ctx.fillStyle = vignette;
    ctx.fillRect(ARENA.x, ARENA.y, ARENA.w, ARENA.h);
    ctx.restore();
    ctx.strokeStyle = level <= 2 ? GOLD : VIOLET;
    ctx.lineWidth = 3;
    ctx.strokeRect(ARENA.x - 2, ARENA.y - 2, ARENA.w + 4, ARENA.h + 4);
    return;
  }
  ctx.fillStyle = '#120e0c';
  ctx.fillRect(ARENA.x - 10, ARENA.y - 10, ARENA.w + 20, ARENA.h + 20);
  ctx.strokeStyle = level <= 2 ? GOLD : VIOLET;
  ctx.lineWidth = 3;
  ctx.strokeRect(ARENA.x - 8, ARENA.y - 8, ARENA.w + 16, ARENA.h + 16);
  ctx.save();
  ctx.beginPath();
  ctx.rect(ARENA.x, ARENA.y, ARENA.w, ARENA.h);
  ctx.clip();
  const wash = ctx.createLinearGradient(ARENA.x, ARENA.y, ARENA.x + ARENA.w, ARENA.y + ARENA.h);
  wash.addColorStop(0, base);
  wash.addColorStop(1, level <= 2 ? '#c8b48a' : '#1a1420');
  ctx.fillStyle = wash;
  ctx.fillRect(ARENA.x, ARENA.y, ARENA.w, ARENA.h);
  const slab = 72;
  for (let y = ARENA.y, row = 0; y < ARENA.y + ARENA.h; y += slab, row++) {
    for (let x = ARENA.x + (row % 2) * 28, col = 0; x < ARENA.x + ARENA.w; x += slab, col++) {
      const shade = ((row * 3 + col * 5) % 4) * 0.04;
      ctx.fillStyle = level <= 2 ? `rgba(255, 244, 220, ${0.08 + shade})` : `rgba(20, 14, 28, ${0.12 + shade})`;
      ctx.fillRect(x + 2, y + 2, slab - 6, slab - 6);
      ctx.strokeStyle = level <= 2 ? 'rgba(90, 64, 28, 0.28)' : 'rgba(190, 160, 220, 0.16)';
      ctx.strokeRect(x + 2.5, y + 2.5, slab - 7, slab - 7);
    }
  }
  ctx.strokeStyle = level <= 2 ? 'rgba(70, 48, 24, 0.35)' : 'rgba(0, 0, 0, 0.35)';
  ctx.beginPath();
  ctx.moveTo(ARENA.x + 80, ARENA.y + 40);
  ctx.quadraticCurveTo(ARENA.x + 240, ARENA.y + 90, ARENA.x + 180, ARENA.y + 180);
  ctx.moveTo(ARENA.x + 700, ARENA.y + 300);
  ctx.quadraticCurveTo(ARENA.x + 820, ARENA.y + 360, ARENA.x + 760, ARENA.y + 470);
  ctx.stroke();
  const shade = ctx.createRadialGradient(
    ARENA.x + ARENA.w / 2,
    ARENA.y + ARENA.h / 2,
    80,
    ARENA.x + ARENA.w / 2,
    ARENA.y + ARENA.h / 2,
    ARENA.w * 0.62,
  );
  shade.addColorStop(0, 'rgba(0,0,0,0)');
  shade.addColorStop(1, 'rgba(0,0,0,0.38)');
  ctx.fillStyle = shade;
  ctx.fillRect(ARENA.x, ARENA.y, ARENA.w, ARENA.h);
  ctx.restore();
}

function drawSun(ctx: CanvasRenderingContext2D, x: number, y: number, time: number): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.strokeStyle = 'rgba(232, 200, 114, 0.8)';
  ctx.lineWidth = 2;
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2 + time * 0.3;
    ctx.beginPath();
    ctx.moveTo(Math.cos(a) * 28, Math.sin(a) * 28);
    ctx.lineTo(Math.cos(a) * 46, Math.sin(a) * 46);
    ctx.stroke();
  }
  ctx.fillStyle = '#f0d48a';
  ctx.beginPath();
  ctx.arc(0, 0, 22, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawMoon(ctx: CanvasRenderingContext2D, x: number, y: number, time: number): void {
  ctx.save();
  ctx.translate(x, y + Math.sin(time) * 4);
  ctx.fillStyle = '#d7cff0';
  ctx.beginPath();
  ctx.arc(0, 0, 22, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#24182c';
  ctx.beginPath();
  ctx.arc(10, -4, 16, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function roundBox(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  fill: string,
  stroke: string | null,
): void {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 12);
  ctx.fillStyle = fill;
  ctx.fill();
  if (stroke) {
    ctx.strokeStyle = stroke;
    ctx.lineWidth = 2;
    ctx.stroke();
  }
}

function strokeRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, color: string, width: number): void {
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.strokeRect(x, y, w, h);
}

function shorten(text: string, max: number): string {
  const clean = text.replace(/\s*\(.*?\)\s*/g, ' ').replace(/\s+/g, ' ').trim();
  return clean.length > max ? `${clean.slice(0, max - 1)}…` : clean;
}

function wrapText(ctx: CanvasRenderingContext2D, text: string, x: number, y: number, maxWidth: number, lineHeight: number): void {
  const words = text.split(' ');
  let line = '';
  let yy = y;
  for (const word of words) {
    const next = line ? `${line} ${word}` : word;
    if (ctx.measureText(next).width > maxWidth && line) {
      ctx.fillText(line, x, yy);
      line = word;
      yy += lineHeight;
    } else {
      line = next;
    }
  }
  if (line) ctx.fillText(line, x, yy);
}
