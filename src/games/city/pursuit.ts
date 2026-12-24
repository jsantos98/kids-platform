// The police after a kid playing the thief (G23). A few police cars cruise the
// island; once there's a sack of coins on board they all hunt the kid
// (robber.ts, role 'police'). They can't be fast enough to stop a moving car:
// only a kid who stands still beside one for CAUGHT_T seconds in a row is
// caught — then the coins go back, nothing else, and there are more to grab.
// So the game can't be lost, and stopping at the hideout (the handover starts
// at once) always beats them.
import * as THREE from 'three';
import { Robber, KID_ID } from './robber.js';
import type { TrafficCar } from './island/manager.js';
import type { Chaser } from './island/cars.js';
import type { Railway } from './railway.js';
import { ISLAND } from '../../worlds/world.js';
import { citySeed, type CityRef } from '../../worlds/cityGrid.js';

/** police cars on the island */
export const PATROLS = 3;
/** this near a standing kid (m), for this long (s), and slower than this (m/s) */
export const CAUGHT_R = 10, CAUGHT_T = 4, CAUGHT_V = 1.5;
/** the head start after grabbing the coins: nobody hunts yet (s) */
export const HEAD_START = 4;
/** a police car farther than this from the kid comes back into the hunt nearer (m) */
const TOO_FAR = 220;
/** held up in the traffic this long (s) while out of the kid's sight, it comes
 * at them another way — a queue at a junction kept one standing for good; one
 * the kid can see only after STUCK_SEEN */
const STUCK = 5, STUCK_SEEN = 14, SIGHT = 150;

export interface Kid { x: number; z: number; heading: number; v: number; halfL: number }
export interface World {
  carsNear(x: number, z: number, r: number): TrafficCar[];
  walkersNear(x: number, z: number, r: number): Array<{ x: number; z: number }>;
}

export class Pursuit {
  readonly cars: Robber[];
  /** seconds the kid has stood beside the police */
  held = 0;
  private headStart = 0;
  private city: CityRef | null = null;
  private spawned = 0;
  private hunting = false;
  /** seconds each has stood still / been too far, hunting */
  private lost = new Map<Robber, number>();

  constructor(scene: THREE.Scene, private world: World) {
    this.cars = Array.from({ length: PATROLS }, () => new Robber(scene, 'police'));
  }

  /** the police cars out on island c, away from the kid at (x, z) */
  start(c: CityRef, x: number, z: number): void {
    this.city = c;
    for (const r of this.cars) r.hide();
    for (const r of this.cars) this.put(r, x, z);
  }

  private put(r: Robber, x: number, z: number): void {
    this.lost.set(r, 0);
    const c = this.city!;
    const others = this.cars.filter(o => o !== r && o.active).map(o => ({ x: o.x, z: o.z }));
    r.spawn(c.bx, c.by, c.ox, c.oz, x, z, citySeed(c.bx, c.by) + 6151 * ++this.spawned, others, this.world.carsNear(c.ox + ISLAND / 2, c.oz + ISLAND / 2, ISLAND));
  }

  /** the coins are on board: the hunt is on, after a head start */
  begin(x: number, z: number): void {
    this.hunting = true;
    this.held = 0;
    this.headStart = HEAD_START;
    for (const r of this.cars) if (Math.hypot(r.x - x, r.z - z) > TOO_FAR) this.put(r, x, z);
  }

  /** the coins are gone (hidden, or back with the police): they cruise again */
  end(): void {
    this.hunting = false;
    this.held = 0;
    for (const r of this.cars) r.hunt = false;
  }

  /** drive them all; `free`: the kid is driving (not in a scene, a handover
   * or a bump's flash). True when the kid has just been caught. */
  update(dt: number, elapsed: number, kid: Kid, free: boolean, rail: Railway | null): boolean {
    if (free) this.headStart = Math.max(0, this.headStart - dt);
    const hunt = this.hunting && this.headStart <= 0;
    const me: TrafficCar = { id: KID_ID, x: kid.x, z: kid.z, h: kid.heading, len: kid.halfL * 2, dodge: 0, v: kid.v, turning: false };
    let beside = false;
    for (const r of this.cars) {
      r.hunt = hunt;
      const near = this.world.carsNear(r.x, r.z, 40);
      // (and the other police cars: two after the same kid meet on its street)
      for (const o of this.cars) {
        const c = o === r ? null : o.chaser();
        if (c && Math.hypot(c.x - r.x, c.z - r.z) < 40) near.push({ x: c.x, z: c.z, h: c.heading, len: c.halfL * 2, dodge: 0, v: c.v, turning: false });
      }
      if (Math.hypot(kid.x - r.x, kid.z - r.z) < 40) near.push(me);
      r.update(dt, elapsed, kid.x, kid.z, false, near, this.world.walkersNear(r.x, r.z, 20), rail);
      const dx = r.x - kid.x, dz = r.z - kid.z, d = Math.hypot(dx, dz);
      if (hunt && free) {
        const t = (r.speed < 0.5 && d > 40) || d > TOO_FAR ? (this.lost.get(r) ?? 0) + dt : 0;
        this.lost.set(r, t);
        const unseen = d > SIGHT || dx * Math.sin(kid.heading) + dz * Math.cos(kid.heading) < -8;
        if (t > (unseen ? STUCK : STUCK_SEEN)) { this.put(r, kid.x, kid.z); continue; }
      }
      if (hunt && r.stunT <= 0 && Math.hypot(kid.x - r.x, kid.z - r.z) < CAUGHT_R) beside = true;
    }
    if (!free) return false;
    this.held = beside && Math.abs(kid.v) < CAUGHT_V ? this.held + dt : 0;
    return this.held >= CAUGHT_T;
  }

  /** the police car nearest (x, z) */
  nearest(x: number, z: number): Robber | null {
    let best: Robber | null = null, bd = Infinity;
    for (const r of this.cars) {
      const d = Math.hypot(r.x - x, r.z - z);
      if (r.active && d < bd) { bd = d; best = r; }
    }
    return best;
  }

  /** as the traffic sees them (it pulls over for one hunting) */
  chasers(): Chaser[] { return this.cars.map(r => r.chaser()).filter((c): c is Chaser => !!c); }
}
