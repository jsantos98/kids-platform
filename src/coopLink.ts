// Two players, one window (G21), seen from a half's garage: the games it starts
// carry the world they are part of — the host's seed and time of day, the
// game clock now (so the trains and the day agree with the other half) and the
// island the other player is on (a player back from the garage comes in there).
/** where a player is and how it is posed (what the other half draws a copy of) */
export interface CoopPos {
  bx: number; by: number;
  x: number; y: number; z: number;
  /** heading, then pitch and roll of the vehicle, and its signed speed */
  h: number; rx: number; rz: number; v: number;
  mode: string;
  /** the race car's id in the race, the character's on foot (G22) */
  car?: string;
  /** its siren is on */
  siren?: boolean;
  /** a road vehicle's footprint (half length, half width): the island's cars and
   * people keep clear of it; flying or sailing: none */
  fp?: { halfL: number; halfW: number; foot?: { still: number } };
  /** Date.now() of the report */
  t: number;
}
/** what the two-player page (coop.ts) gives its halves, as `window.parent.__coop` */
export interface CoopHost {
  seed: number; time: string;
  /** seconds of game clock now: what a copy that starts now begins at */
  clock(): number;
  report(slot: 1 | 2, pos: CoopPos): void;
  other(slot: 1 | 2): CoopPos | null;
  /** which half simulates an island's traffic and people: null when `slot` does
   * (it keeps the claim fresh each frame it asks), else the other half's
   * simulation of it, to copy */
  claim(slot: 1 | 2, key: string, sim: unknown): unknown | null;
  pads(): Gamepad[];
}
type Host = CoopHost;

/** is this page a half of the two-player page? */
export const IS_COOP = new URLSearchParams(location.search).get('coop') === '1';
export const COOP_SLOT: 1 | 2 = new URLSearchParams(location.search).get('slot') === '2' ? 2 : 1;

/** `url` (a game's address) with the world it joins, or as it is when played alone */
export function withCoop(url: string): string {
  if (!IS_COOP) return url;
  const q = new URLSearchParams(location.search);
  const u = new URL(url, location.href);
  for (const k of ['coop', 'slot', 'seed', 'time', 'stats', 'quality']) { const v = q.get(k); if (v !== null) u.searchParams.set(k, v); }
  try {
    const host = window.parent !== window ? (window.parent as unknown as { __coop?: Host }).__coop : undefined;
    if (host) {
      u.searchParams.set('clock', host.clock().toFixed(2));
      const o = host.other(COOP_SLOT);
      if (o) u.searchParams.set('at', `${o.bx},${o.by}`);
    }
  } catch { /* no host: start on the default island */ }
  return u.href;
}

/** two vehicles at the same height don't share a spot: how far THIS half moves
 * its vehicle this frame — half the overlap, at most 0.4 m (the other half does
 * the same, so together they part; a soft push, never a bump). Exactly on top
 * of each other — both just started — player 1 steps to one side and player 2
 * to the other. Not at the same height (a plane over a car): none. */
export function pushApart(
  me: { x: number; y: number; z: number; heading: number; radius: number },
  other: { x: number; y: number; z: number; radius: number },
  slot: 1 | 2,
): { dx: number; dz: number } {
  if (Math.abs(other.y - me.y) >= 3) return { dx: 0, dz: 0 };
  const dx = me.x - other.x, dz = me.z - other.z, d = Math.hypot(dx, dz), min = me.radius + other.radius;
  if (d >= min) return { dx: 0, dz: 0 };
  const k = Math.min(0.4, (min - d) * 0.5), sgn = slot === 1 ? 1 : -1;
  return d > 0.05
    ? { dx: (dx / d) * k, dz: (dz / d) * k }
    : { dx: Math.cos(me.heading) * sgn * k, dz: -Math.sin(me.heading) * sgn * k };
}

/** which half simulates each island's traffic and people (G21): the half that
 * asked first keeps an island for as long as it keeps asking (every frame it
 * has the island awake); a claim nobody has renewed for 1.5 s is anyone's */
export class Claims {
  private map = new Map<string, { slot: 1 | 2; t: number; sim: unknown }>();
  /** null: `slot` simulates `key` (and keeps the claim fresh); else the other half's simulation to copy */
  claim(slot: 1 | 2, key: string, sim: unknown, now = Date.now()): unknown | null {
    const c = this.map.get(key);
    if (c && c.slot !== slot && now - c.t < 1500) return c.sim;
    this.map.set(key, { slot, t: now, sim });
    return null;
  }
}
