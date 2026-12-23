# Archon

A from-scratch, two-player remake of the 1983 game *Archon: The Light and the Dark* (Free Fall Associates / Electronic Arts). It runs in a desktop browser. Light and Dark share one machine: the first gamepad to connect plays Light, the second plays Dark, and each side has a keyboard fallback.

This is an unofficial fan project. The icons, code, and (future) sound are original. Icons are simple shapes drawn on a canvas.

## Run

```bash
npm install
npm run dev
```

Open the URL Vite prints (usually http://localhost:5173). Click the page once so the browser will deliver gamepad and keyboard input.

```bash
npm test          # rules, combat, and a mocked gamepad
npm run build     # static files in dist/
npm run preview   # serve that build
```

`npm run build` emits a relative-path static site, so `dist/` can be hosted at the site root or under a subpath such as `/archon/`. Pushing `main` runs [.github/workflows/deploy-pages.yml](.github/workflows/deploy-pages.yml) and publishes the game to https://thnxrob.github.io/archon/. In the repo settings, set Pages → Build and deployment → Source to **GitHub Actions**.

## Controllers

Pair the pads in the operating system's Bluetooth settings before you load the page. Chrome, Edge, and Firefox all speak the standard Gamepad API.

- The **first** pad that connects is Light. The **second** is Dark. A third pad is ignored.
- On the title screen, press any button on a pad (or that side's keys) to join. When both sides are ready, press fire to start.
- Sticks use a deadzone. Below it, the stick does nothing; past it, the throw is rescaled so a full tilt is full speed.
- If a pad drops mid-game, play pauses. Plug it back in to resume, or press that side's fire key to continue on the keyboard.
- 8BitDo and other pads that emulate several consoles should be in **X-input / standard** mode (often a switch on the back, or Start+X). If the join card says the mapping is nonstandard, the face buttons will not match the table below.
- D-pad and left stick both work. On a keyboard, two players at once want a keyboard with n-key rollover; pads are the comfortable way.

| Action | Light pad | Dark pad | Light keys | Dark keys |
| --- | --- | --- | --- | --- |
| Join / move cursor / move in the arena | Left stick or D-pad | Left stick or D-pad | W A S D | Arrow keys |
| Select, confirm a move, or fire | A / Cross | A / Cross | Space | Enter |
| Cancel selection | B / Circle | B / Circle | X | Backspace |
| Spell menu (not implemented) | Y / Triangle | Y / Triangle | Q | . |
| Pause | Start | Start | P | P |

In the arena, holding fire freezes your icon and the stick aims. Releasing fire lets you move again. The shot leaves on the press, in the direction you are facing. You cannot fire again until the recharge pip under your life bar fills.

## How a match works

The strategy board is the original 9×9 map: 25 light squares, 25 dark squares, and 31 luminance squares. Light is on the left (18 icons), Dark on the right (18 icons), in the manual's opening setup. The five power points are the center and the middle of each edge. An icon standing on one heals faster and, once spells exist, cannot be targeted.

- Light moves first. On your turn, move the frame with the stick, press fire on one of your icons, then press fire on a highlighted square.
- Ground icons (Knight, Goblin, Archer, Manticore, Golem, Troll, Unicorn, Basilisk) walk an orthogonal path and cannot pass through other icons. Unicorns range 4; the others range 3.
- Flyers (Valkyrie, Banshee, Djinni, Dragon, Phoenix, Shapeshifter) and the two mages (Wizard, Sorceress, who teleport) can pass over icons and move diagonally. A diagonal step costs one square of range.
- Landing on an enemy opens the combat arena. The winner keeps the square and keeps the wounds that got through the square-color bonus. The loser is removed. A Shapeshifter copies its opponent for that fight and does not keep wounds if it lives.
- Light is stronger on light ground, Dark on dark ground. Luminance squares swing White → Black and back, one step after each full round (both sides have moved).
- Every icon heals a little at the end of a full round. Your icons on a power point also heal at the end of your turn.
- You win by standing on all five power points, or by eliminating the other army.

Arena obstacles block movement and shots. Rocks and bushes have hit points. **Golem and Troll boulders** are the heavy attacks that break them; everything else is stopped and leaves the cover standing. Numbers live in [`src/config.ts`](src/config.ts).

Life, damage, recharge, and projectile speeds follow the original. Arena *movement* speed is spread wider than the 1983 75% / 100% pair, on purpose, so a Golem or Troll stays heavy while a Unicorn, Valkyrie, Phoenix, or Banshee feels quick. Change `arenaSpeed` in the config to retune that gap.

## What's next

- The seven spells (Teleport, Heal, Shift Time, Exchange, Summon Elemental, Revive, Imprison) and the four elementals. The spell menu lists them.
- A computer opponent.
- Sound: the ready chime, hits, and the luminance shift.
- The original arena barriers, which faded with their own luminance cycle. Rocks and bushes here have hit points, and boulders break them.
- Online play, and a closer pass on attack shapes (the wide basilisk beam, the manticore's spread of quills).
