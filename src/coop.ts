// Two players, one window (G21): two full copies of the game side by side, one
// per player — each its own vehicle, calls, streaming and garage — over ONE
// world (the same seed, time of day and clock). This page owns what the two
// share: the world's seed / time / clock epoch, where each player is (so a
// player back from the garage comes in on the other's island), the wheels
// (an iframe that isn't focused may see no gamepad, so the pads are read here)
// and the keyboard (P1 WASD, P2 the arrows, forwarded to their own half).
import { rollStart } from './engine/daylight';

export type Slot = 1 | 2;
export interface CoopPos { bx: number; by: number; x: number; z: number; mode: string; t: number }

const q = new URLSearchParams(location.search);
const seed = q.get('seed') !== null && Number.isFinite(Number(q.get('seed'))) ? Number(q.get('seed')) : 1 + ((Math.random() * 999999999) | 0);
const time = q.get('time') ?? rollStart();
const epoch = Date.now();
const where: Partial<Record<Slot, CoopPos>> = {};

export interface CoopHost {
  seed: number; time: string;
  /** seconds of game clock now: what a copy that starts now begins at */
  clock(): number;
  report(slot: Slot, pos: CoopPos): void;
  other(slot: Slot): CoopPos | null;
  pads(): Gamepad[];
}

const host: CoopHost = {
  seed, time,
  clock: () => (Date.now() - epoch) / 1000,
  report: (slot, pos) => { where[slot] = pos; },
  other: slot => where[slot === 1 ? 2 : 1] ?? null,
  pads: () => Array.from(navigator.getGamepads?.() ?? []).filter((g): g is Gamepad => !!g && g.connected),
};
(window as unknown as { __coop: CoopHost }).__coop = host;

// ---- the two halves ----
const halves = document.getElementById('halves')!;
const frames: Record<Slot, HTMLIFrameElement> = { 1: document.createElement('iframe'), 2: document.createElement('iframe') };

/** the page a half opens on: the game of ?m1= / ?m2= (a mode id), else the garage */
function pageFor(slot: Slot): string {
  const m = q.get(`m${slot}`);
  const p = new URLSearchParams({ coop: '1', slot: String(slot), seed: String(seed), time });
  if (q.get('stats') === '1') p.set('stats', '1');
  if (m) { p.set('mode', m); p.set('clock', host.clock().toFixed(2)); return `play/city.html?${p}`; }
  return `index.html?${p}`;
}
for (const s of [1, 2] as Slot[]) {
  frames[s].src = pageFor(s);
  frames[s].allow = 'autoplay; gamepad';
  halves.append(frames[s]);
}

// ---- the keyboard: P1 WASD (and E C R Space Esc), P2 the arrows (and Enter, Slash the siren, Period the camera, Comma reset, Backspace back) ----
const P1 = new Set(['KeyW', 'KeyA', 'KeyS', 'KeyD', 'KeyE', 'KeyC', 'KeyR', 'Space', 'Escape']);
const P2 = new Map<string, string>([
  ['ArrowUp', 'ArrowUp'], ['ArrowDown', 'ArrowDown'], ['ArrowLeft', 'ArrowLeft'], ['ArrowRight', 'ArrowRight'],
  ['Enter', 'Enter'], ['Slash', 'KeyE'], ['Period', 'KeyC'], ['Comma', 'KeyR'], ['Backspace', 'Escape'],
]);
function forward(e: KeyboardEvent): void {
  if (e.repeat) return;
  let slot: Slot | null = null, code = e.code;
  if (P1.has(e.code)) slot = 1;
  else if (P2.has(e.code)) { slot = 2; code = P2.get(e.code)!; }
  if (!slot) return;
  const w = frames[slot].contentWindow;
  if (!w) return;
  e.preventDefault();
  w.dispatchEvent(new (w as unknown as typeof globalThis).KeyboardEvent(e.type, { code, key: e.key, bubbles: true }));
}
window.addEventListener('keydown', forward);
window.addEventListener('keyup', forward);

// ---- a small readout for the developer (?debug=1) ----
if (q.get('debug') === '1') {
  const dbg = document.getElementById('dbg')!;
  const f = (p?: CoopPos): string => (p ? `${p.bx},${p.by} ${p.mode} ${Math.round(p.x)},${Math.round(p.z)}` : '-');
  setInterval(() => { dbg.textContent = `seed ${seed} · t ${host.clock().toFixed(0)} · pads ${host.pads().length} · 1: ${f(where[1])} · 2: ${f(where[2])}`; }, 500);
}
