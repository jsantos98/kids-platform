// Which islands are alive: the one the player is on, always, plus the
// neighbour whose shore the player is within 200 m of — so crossing a strait
// shows both islands' trains, traffic, people and boats going about their
// business. Simulations are kept (dormant) for a few islands, so coming back
// finds the same people and cars where time would have taken them.
import type { BoatFootprint } from '../sea.js';
import * as THREE from 'three';
import { cityAt, CITY_PITCH } from '../../../worlds/cityGrid.js';
import { ISLAND } from '../../../worlds/world.js';
import { IslandSim, type SimOptions } from './sim.js';
import { islandReady } from '../../../worlds/islandData.js';
import type { Threat } from './walkers.js';
import type { Chaser } from './cars.js';

/** a traffic car as a getaway car sees it (`id`: only the kid's own, KID_ID) */
export interface TrafficCar { id?: number; x: number; z: number; h: number; len: number; dodge: number; v: number; turning: boolean }

const NEAR = 200;   // m from a neighbour island's edge that wakes it
const KEEP = 4;     // simulations kept in memory (active + dormant)

export class IslandManager {
  private sims = new Map<string, IslandSim>();

  constructor(private scene: THREE.Scene, private opts: SimOptions) {}

  /** the island simulation for city (bx, by), created on first use */
  sim(bx: number, by: number): IslandSim {
    const key = `${bx},${by}`;
    let s = this.sims.get(key);
    if (!s) {
      s = new IslandSim(this.scene, bx, by, this.opts);
      this.sims.set(key, s);
    } else {
      // LRU touch
      this.sims.delete(key);
      this.sims.set(key, s);
    }
    return s;
  }

  /** the islands that should be awake around world point (x, z) */
  private wanted(x: number, z: number): Array<[number, number]> {
    const here = cityAt(x, z);
    const out: Array<[number, number]> = [[here.bx, here.by]];
    const lx = x - here.ox, lz = z - here.oz;
    // distance from the player to each neighbour island's square
    const toward: Array<[number, number, number]> = [
      [here.bx + 1, here.by, CITY_PITCH - lx],        // east island starts at local x = pitch
      [here.bx - 1, here.by, lx + (CITY_PITCH - ISLAND)], // west island ends at -strait
      [here.bx, here.by + 1, CITY_PITCH - lz],
      [here.bx, here.by - 1, lz + (CITY_PITCH - ISLAND)],
    ];
    let best: [number, number, number] | null = null;
    // (a neighbour still being built by the world worker wakes once it's
    // here — building it now would stall the frame)
    for (const t of toward) if (t[2] < NEAR && islandReady(t[0], t[1]) && (!best || t[2] < best[2])) best = t;
    if (best) out.push([best[0], best[1]]);
    return out;
  }

  update(dt: number, elapsed: number, player: THREE.Vector3, threat: Threat | null, chasers: readonly Chaser[] = [], others: readonly Threat[] = []): void {
    const want = this.wanted(player.x, player.z);
    const keys = new Set(want.map(([bx, by]) => `${bx},${by}`));
    for (const [bx, by] of want) this.sim(bx, by).setActive(true, elapsed);
    for (const [key, s] of this.sims) if (!keys.has(key)) s.setActive(false, elapsed);
    // forget the oldest dormant islands beyond the budget
    while (this.sims.size > KEEP) {
      const oldest = [...this.sims.entries()].find(([k]) => !keys.has(k));
      if (!oldest) break;
      oldest[1].dispose();
      this.sims.delete(oldest[0]);
    }
    for (const s of this.sims.values()) s.update(dt, elapsed, player, threat, chasers, others);
  }

  /** the awake islands' cars within r of world (x, z): where each is, its
   * heading, length and how far it has pulled over (the getaway cars drive
   * among them — G7) */
  carsNear(x: number, z: number, r: number): TrafficCar[] {
    const out: TrafficCar[] = [];
    for (const s of this.sims.values()) {
      if (!s.active) continue;
      for (const c of s.cars.cars) if (Math.abs(c.x - x) < r && Math.abs(c.z - z) < r) out.push({ x: c.x, z: c.z, h: c.h, len: c.len, dodge: c.dodge, v: c.v, turning: !!c.round });
    }
    return out;
  }

  /** the awake islands' fleet boats within r of world (x, z), where they are
   * `ahead` seconds from now — the kid's boat bumps into them, and a crash
   * resumes clear of where they will be (G14) */
  boatsNear(x: number, z: number, r: number, ahead = 0): BoatFootprint[] {
    const out: BoatFootprint[] = [];
    for (const s of this.sims.values()) {
      if (!s.active) continue;
      for (const b of s.fleet.footprints(s.simTime + ahead)) if (Math.abs(b.x - x) < r + b.hl && Math.abs(b.z - z) < r + b.hl) out.push(b);
    }
    return out;
  }

  /** every walker of the awake islands within r of (x, z) (world) */
  walkersNear(x: number, z: number, r: number): Array<{ x: number; z: number }> {
    const out: Array<{ x: number; z: number }> = [];
    for (const s of this.sims.values()) {
      if (!s.active) continue;
      for (const w of s.walkers.walkers) if (Math.abs(w.x - x) < r && Math.abs(w.z - z) < r) out.push({ x: w.x, z: w.z });
    }
    return out;
  }

  /** a push that keeps a ground vehicle (world x, z, radius r) out of every
   * awake island's cars, or null — nobody drives through anybody (G8) */
  bump(x: number, z: number, r: number): { dx: number; dz: number } | null {
    for (const s of this.sims.values()) {
      if (!s.active) continue;
      const p = s.cars.bump(x, z, r);
      if (p) return p;
    }
    return null;
  }

  /** debug: awake / dormant islands and their populations */
  list(): unknown {
    return [...this.sims.values()].map(s => ({
      key: s.key, active: s.active, t: +s.simTime.toFixed(1),
      cars: s.cars.cars.length, walkers: s.walkers.walkers.length,
    }));
  }
}
