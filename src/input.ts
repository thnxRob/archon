import { RULES } from './config';

export interface PadButton {
  pressed: boolean;
  value: number;
}

/** A slice of the Gamepad API, so tests can fake a controller. */
export interface PadSnapshot {
  index: number;
  id: string;
  mapping: string;
  connected: boolean;
  axes: number[];
  buttons: PadButton[];
}

export interface SideInput {
  moveX: number;
  moveY: number;
  fireHeld: boolean;
  firePressed: boolean;
  cancelPressed: boolean;
  spellPressed: boolean;
  anyPressed: boolean;
  padConnected: boolean;
  padId: string | null;
  padMapping: string | null;
}

export interface FrameInput {
  light: SideInput;
  dark: SideInput;
  lostLight: boolean;
  lostDark: boolean;
  pausePressed: boolean;
}

const LIGHT_KEYS = {
  up: 'KeyW',
  down: 'KeyS',
  left: 'KeyA',
  right: 'KeyD',
  fire: 'Space',
  cancel: 'KeyX',
  spell: 'KeyQ',
};

const DARK_KEYS = {
  up: 'ArrowUp',
  down: 'ArrowDown',
  left: 'ArrowLeft',
  right: 'ArrowRight',
  fire: 'Enter',
  cancel: 'Backspace',
  spell: 'Period',
};

const BTN_FIRE = 0;
const BTN_CANCEL = 1;
const BTN_SPELL = 3;
const BTN_PAUSE = 9;
const BTN_UP = 12;
const BTN_DOWN = 13;
const BTN_LEFT = 14;
const BTN_RIGHT = 15;

export function idleSide(): SideInput {
  return {
    moveX: 0,
    moveY: 0,
    fireHeld: false,
    firePressed: false,
    cancelPressed: false,
    spellPressed: false,
    anyPressed: false,
    padConnected: false,
    padId: null,
    padMapping: null,
  };
}

export function applyDeadzone(x: number, y: number, deadzone: number): { x: number; y: number } {
  const m = Math.hypot(x, y);
  if (m < deadzone || m === 0) return { x: 0, y: 0 };
  const scaled = (m - deadzone) / ((1 - deadzone) * m);
  return { x: x * scaled, y: y * scaled };
}

function clamp(v: number, a: number, b: number): number {
  return Math.max(a, Math.min(b, v));
}

/** Snap a stick or key vector onto the eight compass directions, unit length. */
export function eightWay(x: number, y: number): { x: number; y: number } {
  const m = Math.hypot(x, y);
  if (m < 0.01) return { x: 0, y: 0 };
  const step = Math.PI / 4;
  const ang = Math.round(Math.atan2(y, x) / step) * step;
  return { x: Math.cos(ang), y: Math.sin(ang) };
}

function buttonDown(pad: PadSnapshot, index: number): boolean {
  const b = pad.buttons[index];
  if (!b) return false;
  return b.pressed || b.value > 0.5;
}

function rising(down: boolean, wasDown: boolean): boolean {
  return down && !wasDown;
}

/**
 * First pad that connects is Light, the second is Dark.
 * Slots stay put: unplugging Light does not hand Light's seat to Dark's pad.
 */
export class PadAssigner {
  light: number | null = null;
  dark: number | null = null;
  private order: number[] = [];

  update(pads: PadSnapshot[]): { lostLight: boolean; lostDark: boolean } {
    const connected = new Set(pads.filter((p) => p.connected).map((p) => p.index));
    const hadLight = this.light;
    const hadDark = this.dark;
    if (this.light !== null && !connected.has(this.light)) this.light = null;
    if (this.dark !== null && !connected.has(this.dark)) this.dark = null;

    const sorted = [...connected].sort((a, b) => a - b);
    for (const index of sorted) {
      if (!this.order.includes(index)) this.order.push(index);
    }
    this.order = this.order.filter((index) => connected.has(index));

    for (const index of this.order) {
      if (index === this.light || index === this.dark) continue;
      if (this.light === null) this.light = index;
      else if (this.dark === null) this.dark = index;
    }

    return {
      lostLight: hadLight !== null && this.light === null,
      lostDark: hadDark !== null && this.dark === null,
    };
  }
}

export class InputController {
  readonly assigner = new PadAssigner();
  private prevKeys = new Set<string>();
  private prevFire = { light: false, dark: false };
  private prevButtons = new Map<number, boolean[]>();

  poll(pads: PadSnapshot[], keys: Set<string>): FrameInput {
    const lost = this.assigner.update(pads);
    const lightPad = pads.find((p) => p.index === this.assigner.light) ?? null;
    const darkPad = pads.find((p) => p.index === this.assigner.dark) ?? null;
    const light = this.readSide('light', lightPad, keys, LIGHT_KEYS);
    const dark = this.readSide('dark', darkPad, keys, DARK_KEYS);
    const pausePressed =
      rising(keys.has('KeyP'), this.prevKeys.has('KeyP')) ||
      this.padRising(lightPad, BTN_PAUSE) ||
      this.padRising(darkPad, BTN_PAUSE);

    this.prevKeys = new Set(keys);
    this.prevFire.light = light.fireHeld;
    this.prevFire.dark = dark.fireHeld;
    this.rememberButtons(pads);
    return { light, dark, lostLight: lost.lostLight, lostDark: lost.lostDark, pausePressed };
  }

  private rememberButtons(pads: PadSnapshot[]): void {
    const live = new Set(pads.map((p) => p.index));
    for (const index of this.prevButtons.keys()) {
      if (!live.has(index)) this.prevButtons.delete(index);
    }
    for (const pad of pads) {
      this.prevButtons.set(
        pad.index,
        pad.buttons.map((b) => b.pressed || b.value > 0.5),
      );
    }
  }

  private padRising(pad: PadSnapshot | null, index: number): boolean {
    if (!pad) return false;
    const prev = this.prevButtons.get(pad.index);
    return rising(buttonDown(pad, index), prev?.[index] ?? false);
  }

  private readSide(
    side: 'light' | 'dark',
    pad: PadSnapshot | null,
    keys: Set<string>,
    map: typeof LIGHT_KEYS,
  ): SideInput {
    let ax = 0;
    let ay = 0;
    if (pad) {
      const dead = applyDeadzone(clamp(pad.axes[0] ?? 0, -1, 1), clamp(pad.axes[1] ?? 0, -1, 1), RULES.deadzone);
      ax = dead.x;
      ay = dead.y;
      const dpadX = (buttonDown(pad, BTN_RIGHT) ? 1 : 0) - (buttonDown(pad, BTN_LEFT) ? 1 : 0);
      const dpadY = (buttonDown(pad, BTN_DOWN) ? 1 : 0) - (buttonDown(pad, BTN_UP) ? 1 : 0);
      if (dpadX !== 0 || dpadY !== 0) {
        ax = dpadX;
        ay = dpadY;
      }
    }
    const stick = eightWay(ax, ay);
    const kx = (keys.has(map.right) ? 1 : 0) - (keys.has(map.left) ? 1 : 0);
    const ky = (keys.has(map.down) ? 1 : 0) - (keys.has(map.up) ? 1 : 0);
    const keyboard = eightWay(kx, ky);
    const move = stick.x !== 0 || stick.y !== 0 ? stick : keyboard;

    const keyFire = keys.has(map.fire);
    const padFire = pad ? buttonDown(pad, BTN_FIRE) : false;
    const fireHeld = keyFire || padFire;
    const firePressed = fireHeld && !this.prevFire[side];

    const cancelPressed =
      rising(keys.has(map.cancel), this.prevKeys.has(map.cancel)) || this.padRising(pad, BTN_CANCEL);
    const spellPressed =
      rising(keys.has(map.spell), this.prevKeys.has(map.spell)) || this.padRising(pad, BTN_SPELL);

    const keyAny = (Object.keys(map) as (keyof typeof map)[]).some((name) =>
      rising(keys.has(map[name]), this.prevKeys.has(map[name])),
    );
    let padAny = false;
    if (pad) {
      const prev = this.prevButtons.get(pad.index);
      padAny = pad.buttons.some((b, i) => rising(b.pressed || b.value > 0.5, prev?.[i] ?? false));
    }

    return {
      moveX: move.x,
      moveY: move.y,
      fireHeld,
      firePressed,
      cancelPressed,
      spellPressed,
      anyPressed: keyAny || padAny,
      padConnected: pad !== null,
      padId: pad?.id ?? null,
      padMapping: pad?.mapping ?? null,
    };
  }
}
