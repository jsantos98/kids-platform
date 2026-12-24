// A handover (G16): arriving with a pickup at its place, the cargo is
// handed over in a short scene in the world itself — nobody fades out: a
// medic walks the patient in through the hospital's door (or across the
// helipad), an officer leads the thief into the prison, a mechanic comes
// out to the tow truck and waves, officers lead the pirates off the police
// pier. The characters are the scenes' animated ones (engine/rig.ts), in
// their hats; they walk from the vehicle to the door and are gone.
import * as THREE from 'three';
import { person, type Rig } from '../../engine/rig.js';
import { wearHat, type HatKind } from './activity/hats.js';
import type { LandmarkKind } from './landmarks.js';

/** how long a handover takes (s) */
export const HANDOVER_T = 5.2;

/** staff walk out of the door to the vehicle, then lead the cargo (who step
 * off it) back in: nobody appears from nowhere */
interface Walker { rig: Rig; staff: boolean; side: number }

export class Handover {
  private group = new THREE.Group();
  private walkers: Walker[] = [];
  private t = 0;
  private y = 0;
  private door = { x: 0, z: 0 };
  private car = { x: 0, z: 0 };
  private repair = false;
  /** playing now */
  active = false;

  constructor(scene: THREE.Scene) { scene.add(this.group); }

  /** start one: the crew come out of the door `to` to the vehicle at `from`
   * (world; `y` the ground, or the helipad's deck) */
  start(kind: LandmarkKind, from: { x: number; z: number }, to: { x: number; z: number }, y: number, seed: number): void {
    this.clear();
    this.active = true;
    this.t = 0;
    this.y = y;
    this.car = from;
    this.door = to;
    this.repair = kind === 'repair';
    const cast: Array<[number, HatKind | null, boolean]> = kind === 'hospital' ? [[seed % 12, 'medic', true], [(seed + 5) % 12, null, false]]
      : kind === 'prison' ? [[seed % 12, 'police', true], [(seed + 7) % 12, 'beanie', false]]
      : kind === 'pier' ? [[seed % 12, 'police', true], [(seed + 3) % 12, 'pirate', false], [(seed + 9) % 12, 'pirate', false]]
      : kind === 'repair' ? [[seed % 12, 'beanie', true]]
      : [];
    cast.forEach(([id, hat, staff], k) => {
      const rig = person(id, 1.7);
      if (hat) wearHat(rig, hat);
      rig.play('walk');
      rig.root.visible = staff;
      this.group.add(rig.root);
      this.walkers.push({ rig, staff, side: (k - (cast.length - 1) / 2) * 0.9 });
    });
  }

  /** step it; true once it is over */
  update(dt: number): boolean {
    if (!this.active) return true;
    this.t += dt;
    const T = HANDOVER_T, f = this.t / T;
    const lerp = (a: number, b: number, u: number): number => a + (b - a) * Math.max(0, Math.min(1, u));
    for (const w of this.walkers) {
      // (staff: door → vehicle in the first 35 %; the cargo steps off at 40 %;
      // all walk back to the door from 45 % — the mechanic stays and waves)
      let u: number, from = this.door, to = this.car;
      if (w.staff && f < 0.4) { u = f / 0.4; }
      else if (this.repair) { u = 1; }
      else if (f < 0.45) { u = w.staff ? 1 : 0; from = this.door; to = this.car; }
      else { u = (f - 0.45) / 0.55; from = this.car; to = this.door; }
      const dx = to.x - from.x, dz = to.z - from.z, l = Math.hypot(dx, dz) || 1;
      const ox = (-dz / l) * w.side, oz = (dx / l) * w.side;
      const standing = (w.staff && f >= 0.4 && f < 0.45) || (this.repair && f >= 0.4) || (!w.staff && f < 0.45);
      w.rig.root.visible = w.staff || f >= 0.4;
      w.rig.root.position.set(lerp(from.x, to.x, u) + ox, this.y, lerp(from.z, to.z, u) + oz);
      if (!standing) w.rig.root.rotation.y = Math.atan2(dx, dz);
      const want = standing ? (this.repair ? 'emote-yes' : 'idle') : 'walk';
      if (w.rig.clip !== want) w.rig.play(want);
      w.rig.update(dt);
    }
    if (this.t >= T) { this.clear(); return true; }
    return false;
  }

  private clear(): void {
    for (const w of this.walkers) this.group.remove(w.rig.root);
    this.walkers = [];
    this.active = false;
  }
}

/** a sack of coins (G23): brown, tied with a gold band, a few coins by it */
export function coinSack(): THREE.Group {
  const g = new THREE.Group();
  const mat = (c: number): THREE.MeshLambertMaterial => new THREE.MeshLambertMaterial({ color: c });
  const body = new THREE.Mesh(new THREE.SphereGeometry(0.42, 12, 9), mat(0xb98a55));
  body.scale.set(1, 0.95, 0.9);
  body.position.y = 0.38;
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.15, 0.24, 10), mat(0xa67846));
  neck.position.y = 0.88;
  const band = new THREE.Mesh(new THREE.TorusGeometry(0.17, 0.045, 6, 14), mat(0xf6c952));
  band.rotation.x = Math.PI / 2;
  band.position.y = 0.78;
  g.add(body, neck, band);
  // (a gold coin on each side: what's in it)
  for (const s of [1, -1]) {
    const coin = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.05, 16), mat(0xf6c952));
    coin.rotation.x = Math.PI / 2;
    coin.position.set(0, 0.42, s * 0.38);
    g.add(coin);
  }
  g.traverse(o => { if ((o as THREE.Mesh).isMesh) o.castShadow = true; });
  return g;
}

/** An errand on foot in the world (G23, G24): one animated character walks a
 * few legs — a passenger from the kerb to the taxi, or from it to their door;
 * the thief out to the sacks and back; an officer fetching them — carrying a
 * sack on the legs that say so. */
export class Errand {
  private group = new THREE.Group();
  private rig: Rig | null = null;
  private sack = coinSack();
  private legs: Leg[] = [];
  private k = 0;
  private u = 0;
  active = false;

  constructor(scene: THREE.Scene) { scene.add(this.group); }

  start(who: number, hat: HatKind | null, legs: Leg[]): void {
    this.stop();
    this.rig = person(who, 1.7);
    if (hat) wearHat(this.rig, hat);
    this.legs = legs;
    this.k = 0;
    this.u = 0;
    this.active = true;
    this.sack.scale.setScalar(0.8);
    this.sack.position.set(0, 1.75, 0);
    this.group.add(this.rig.root);
    this.rig.root.add(this.sack);
    this.rig.play('sprint');
    this.pose();
  }

  /** step it; true once it is over */
  update(dt: number): boolean {
    if (!this.active || !this.rig) return true;
    const L = this.legs[this.k];
    // (3.4 m/s, never over 2.6 s a leg: a child waits)
    this.u += dt / Math.max(0.5, Math.min(2.6, Math.hypot(L.to.x - L.from.x, L.to.z - L.from.z) / 3.4));
    if (this.u >= 1) {
      this.u = 0;
      if (++this.k >= this.legs.length) { this.stop(); return true; }
    }
    this.pose();
    this.rig.update(dt);
    return false;
  }

  /** which leg it is on */
  get leg(): number { return this.k; }

  private pose(): void {
    const L = this.legs[this.k], r = this.rig!.root;
    r.position.set(L.from.x + (L.to.x - L.from.x) * this.u, L.y ?? 0.12, L.from.z + (L.to.z - L.from.z) * this.u);
    r.rotation.y = Math.atan2(L.to.x - L.from.x, L.to.z - L.from.z);
    this.sack.visible = !!L.sack;
  }

  private stop(): void {
    if (this.rig) this.group.remove(this.rig.root);
    this.rig = null;
    this.active = false;
  }
}
export interface Leg { from: { x: number; z: number }; to: { x: number; z: number }; y?: number; sack?: boolean }
