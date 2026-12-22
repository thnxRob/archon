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
import { mageAlive, pieceUnderCursor, type GameState } from './game';
import { drawUnit, type UnitPose } from './glyphs';
import type { FrameInput, SideInput } from './input';

export const VIEW_W = 1280;
export const VIEW_H = 720;

const SERIF = 'Georgia, "Palatino Linotype", Palatino, serif';
const SANS = 'ui-sans-serif, system-ui, sans-serif';
const LEVEL_COLORS = ['#f3eee4', '#e4d5a8', '#b4ad90', '#6c6878', '#3a3548', '#1b1824'];
const INK = '#f6efe2';
const MUTED = '#b7aa9c';

export function render(ctx: CanvasRenderingContext2D, game: GameState, frame: FrameInput): void {
  ctx.clearRect(0, 0, VIEW_W, VIEW_H);
  const sky = ctx.createLinearGradient(0, 0, 0, VIEW_H);
  sky.addColorStop(0, '#24182c');
  sky.addColorStop(1, '#100c14');
  ctx.fillStyle = sky;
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

  for (let y = 0; y < 9; y++) {
    for (let x = 0; x < 9; x++) {
      const level = squareLuminance(x, y, game.board.luminance.level);
      const px = ox + x * cell;
      const py = oy + y * cell;
      roundBox(ctx, px + 3, py + 3, cell - 6, cell - 6, LEVEL_COLORS[level] ?? '#333', null);
    }
  }

  const moves = game.selectedId && game.phase === 'strategy' ? legalMoves(game.board, game.selectedId) : [];
  for (const move of moves) {
    const occ = game.board.pieces.find((p) => p.x === move.x && p.y === move.y);
    ctx.fillStyle = occ ? 'rgba(226, 59, 74, 0.45)' : 'rgba(255, 214, 120, 0.42)';
    ctx.fillRect(ox + move.x * cell + 7, oy + move.y * cell + 7, cell - 14, cell - 14);
  }

  for (const piece of game.board.pieces) {
    drawBoardPiece(ctx, piece, ox + piece.x * cell + cell / 2, oy + piece.y * cell + cell / 2, game.selectedId === piece.id, game.time);
  }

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
  const color = side === 'light' ? '#e8c872' : '#c7b0ff';
  roundBox(ctx, x, y, w, h, 'rgba(16, 10, 20, 0.72)', active ? color : 'rgba(255,255,255,0.08)');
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
  const flyer = piece.type === 'phoenix' || piece.type === 'dragon' || piece.type === 'valkyrie' || piece.type === 'djinni' || piece.type === 'banshee';
  const heavy = piece.type === 'golem' || piece.type === 'troll';
  return { t, stride: t * (heavy ? 2.2 : flyer ? 4 : 3.2), move: flyer ? 0.35 : heavy ? 0.2 : 0.15 };
}

function drawBoardPiece(
  ctx: CanvasRenderingContext2D,
  piece: Piece,
  cx: number,
  cy: number,
  selected: boolean,
  time: number,
): void {
  const pose = boardPose(piece, time);
  const flyer = piece.type === 'phoenix' || piece.type === 'dragon' || piece.type === 'valkyrie' || piece.type === 'djinni' || piece.type === 'banshee';
  const bob = flyer ? Math.sin(pose.t * 3.2) * 2.4 : Math.sin(pose.stride) * 0.8;
  ctx.save();
  ctx.translate(cx, (selected ? cy - 6 : cy) + bob);
  ctx.fillStyle = piece.side === 'light' ? 'rgba(232, 176, 64, 0.35)' : 'rgba(110, 80, 190, 0.4)';
  ctx.beginPath();
  ctx.ellipse(0, 20 - bob, 18, 7, 0, 0, Math.PI * 2);
  ctx.fill();
  const size = 52 * UNITS[piece.type].drawScale;
  drawUnit(ctx, piece.type, piece.side, size, pose);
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

  const floor = LEVEL_COLORS[combat.groundLevel] ?? '#333';
  roundBox(ctx, ARENA.x - 8, ARENA.y - 8, ARENA.w + 16, ARENA.h + 16, '#1a140e', '#e8c872');
  ctx.save();
  ctx.beginPath();
  ctx.rect(ARENA.x, ARENA.y, ARENA.w, ARENA.h);
  ctx.clip();
  ctx.fillStyle = floor;
  ctx.fillRect(ARENA.x, ARENA.y, ARENA.w, ARENA.h);
  ctx.strokeStyle = 'rgba(0,0,0,0.18)';
  ctx.lineWidth = 1;
  for (let x = ARENA.x; x < ARENA.x + ARENA.w; x += 46) {
    ctx.beginPath();
    ctx.moveTo(x, ARENA.y);
    ctx.lineTo(x, ARENA.y + ARENA.h);
    ctx.stroke();
  }
  for (let y = ARENA.y; y < ARENA.y + ARENA.h; y += 46) {
    ctx.beginPath();
    ctx.moveTo(ARENA.x, y);
    ctx.lineTo(ARENA.x + ARENA.w, y);
    ctx.stroke();
  }
  if (combat.power) {
    ctx.strokeStyle = 'rgba(226, 54, 68, 0.45)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(ARENA.x + ARENA.w / 2, ARENA.y + ARENA.h / 2, 70, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.restore();

  combat.obstacles.forEach((obstacle, index) => {
    if (obstacle.kind === 'rock') drawRock(ctx, obstacle.x, obstacle.y, obstacle.w, obstacle.h, obstacle.hp < obstacle.maxHp, index);
    else drawBush(ctx, obstacle.x, obstacle.y, obstacle.w, obstacle.h, obstacle.hp < obstacle.maxHp);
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
    const flyer =
      fighter.glyph === 'phoenix' ||
      fighter.glyph === 'dragon' ||
      fighter.glyph === 'valkyrie' ||
      fighter.glyph === 'djinni' ||
      fighter.glyph === 'banshee';
    const heavy = fighter.glyph === 'golem' || fighter.glyph === 'troll';
    const bob = flyer
      ? Math.sin(fighter.anim * (fighter.glyph === 'phoenix' ? 7 : 4.5)) * (3 + fighter.moveBlend * 3)
      : heavy
        ? Math.abs(Math.sin(fighter.stride)) * fighter.moveBlend * 3.2
        : Math.sin(fighter.stride * 2) * fighter.moveBlend * 2.2;
    const lean = Math.max(-0.18, Math.min(0.18, fighter.vx / Math.max(80, fighter.speed) * 0.16));
    ctx.save();
    ctx.translate(fighter.x, fighter.y + bob);
    ctx.rotate(lean);
    ctx.fillStyle = fighter.side === 'light' ? 'rgba(240, 208, 120, 0.28)' : 'rgba(170, 140, 255, 0.28)';
    ctx.beginPath();
    ctx.arc(0, 2, 26, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(0,0,0,0.28)';
    ctx.beginPath();
    ctx.ellipse(0, 20 - bob, 18, 6, 0, 0, Math.PI * 2);
    ctx.fill();
    drawUnit(ctx, fighter.glyph, fighter.side, 96 * fighter.drawScale, pose);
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
  ctx.fillStyle = '#140e12';
  ctx.fillRect(x, y, 18, h);
  ctx.fillStyle = fighter.side === 'light' ? '#f0d48a' : '#b89cff';
  const fill = h * Math.max(0, frac);
  ctx.fillRect(x, y + (h - fill), 18, fill);
  ctx.strokeStyle = '#e8dcc4';
  ctx.strokeRect(x + 0.5, y + 0.5, 17, h - 1);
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
  if (shot.shot === 'boulder') {
    ctx.fillStyle = '#8d8278';
    ctx.beginPath();
    ctx.arc(0, 0, shot.radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#3e3834';
    ctx.stroke();
  } else if (shot.shot === 'arrow' || shot.shot === 'spear') {
    ctx.strokeStyle = '#f4efe4';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(-10, 0);
    ctx.lineTo(10, 0);
    ctx.stroke();
    ctx.fillStyle = '#e8c872';
    ctx.beginPath();
    ctx.moveTo(12, 0);
    ctx.lineTo(6, -4);
    ctx.lineTo(6, 4);
    ctx.fill();
  } else if (shot.shot === 'fire' || shot.shot === 'breath') {
    const g = ctx.createRadialGradient(0, 0, 2, 0, 0, shot.radius + 4);
    g.addColorStop(0, '#fff1c4');
    g.addColorStop(0.5, '#ff8a2a');
    g.addColorStop(1, 'rgba(180, 40, 10, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(0, 0, shot.radius + 4, 0, Math.PI * 2);
    ctx.fill();
  } else if (shot.shot === 'lightning') {
    ctx.strokeStyle = '#d7c6ff';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-12, 2);
    ctx.lineTo(-4, -4);
    ctx.lineTo(2, 3);
    ctx.lineTo(12, -3);
    ctx.stroke();
  } else if (shot.shot === 'wind') {
    ctx.strokeStyle = '#bff6ff';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, 0, shot.radius * 0.7, 0.2, 4);
    ctx.stroke();
  } else if (shot.shot === 'quill') {
    ctx.strokeStyle = '#e7c08a';
    ctx.lineWidth = 2;
    for (const dy of [-4, 0, 4]) {
      ctx.beginPath();
      ctx.moveTo(-8, dy);
      ctx.lineTo(8, dy);
      ctx.stroke();
    }
  } else {
    ctx.fillStyle = '#fff6c8';
    ctx.beginPath();
    ctx.arc(0, 0, Math.max(3, shot.radius), 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawRock(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, cracked: boolean, seed: number): void {
  const cx = x + w / 2;
  const cy = y + h / 2;
  ctx.beginPath();
  for (let k = 0; k < 7; k++) {
    const a = (k / 7) * Math.PI * 2 - 0.5;
    const j = 0.78 + ((seed * 13 + k * 7) % 5) / 20;
    const px = cx + Math.cos(a) * (w / 2) * j;
    const py = cy + Math.sin(a) * (h / 2) * j;
    if (k === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fillStyle = cracked ? '#6a6158' : '#8e857c';
  ctx.fill();
  ctx.strokeStyle = '#3c342e';
  ctx.lineWidth = 2;
  ctx.stroke();
  if (cracked) {
    ctx.beginPath();
    ctx.moveTo(cx - w * 0.2, cy - h * 0.1);
    ctx.lineTo(cx + w * 0.05, cy + h * 0.2);
    ctx.lineTo(cx + w * 0.22, cy + h * 0.02);
    ctx.stroke();
  }
}

function drawBush(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, hurt: boolean): void {
  const cx = x + w / 2;
  const cy = y + h / 2;
  ctx.fillStyle = hurt ? '#245c32' : '#2f7a40';
  ctx.beginPath();
  ctx.arc(cx - w * 0.18, cy + 2, h * 0.38, 0, Math.PI * 2);
  ctx.arc(cx + w * 0.18, cy + 2, h * 0.36, 0, Math.PI * 2);
  ctx.arc(cx, cy - h * 0.12, h * 0.42, 0, Math.PI * 2);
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

function drawPowerGem(ctx: CanvasRenderingContext2D, x: number, y: number, cell: number, time: number): void {
  const pulse = 0.65 + 0.35 * Math.sin(time * 4);
  ctx.save();
  ctx.translate(x + cell - 12, y + 12);
  ctx.rotate(Math.PI / 4);
  ctx.fillStyle = `rgba(214, 48, 62, ${pulse})`;
  ctx.fillRect(-5, -5, 10, 10);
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
