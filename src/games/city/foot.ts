// On foot (G22): the kid is a person or an animal walking round the islands
// (characters.ts). It walks where a road vehicle drives and everywhere
// between — pavements, parks, the beach, the causeways — and nothing it
// touches is a bump: walls, fences, poles, the waterline and a bridge's
// parapet are slid along, whatever their angle, and it turns on the spot, so
// it can't get stuck. A car that comes too close stops or parts from it
// (island/cars.ts); only a train sends it back, onto the last pavement it
// stood on (index.ts, G1).
import * as THREE from 'three';
import { VEHICLES, onGround, offDeckSide, type PhysicsInput, type Player, type VehicleConfig } from './player.js';
import { rigOf, gait, type Character } from '../characters.js';
import type { Rig } from '../../engine/rig.js';
import { inBox, type CollisionBox } from '../../worlds/cityChunk.js';
import { cityAt } from '../../worlds/cityGrid.js';
import { occupancyFor, ROAD, RAIL, RIVER, PLAZA, SEA } from '../../worlds/grid.js';
import type { Spot } from './breadcrumb.js';

/** the feet over the ground's base (m): the city's walkers' own height
 * (island/walkers.ts), a hair up so they stand on the pavement's 0.175 */
export const FOOT_Y = 0.16;
/** full steering turns this fast (rad/s), standing or running */
const TURN = 2;

/** the vehicle config of a character: its animated model on the walking physics */
export function footVehicle(c: Character): VehicleConfig {
  return {
    ...VEHICLES.foot,
    // (the eye at the head's front; an animal is as wide as it is tall)
    cabF: c.pet ? 0.75 : 0.5, cabY: c.height * 0.82,
    make: () => {
      const g = new THREE.Group(), rig = rigOf(c);
      rig.root.position.y = FOOT_Y;
      g.add(rig.root);
      g.userData.rig = rig;
      g.userData.who = c;
      g.userData.top = c.height + FOOT_Y;
      return g;
    },
  };
}

/** play a character's gait for its speed (the kid's, the other player's) */
export function animateFoot(car: THREE.Object3D, v: number, dt: number): void {
  const rig = car.userData.rig as Rig | undefined;
  if (!rig) return;
  const g = gait(car.userData.who as Character, v);
  rig.play(g.clip, { speed: g.speed, fade: 0.18 });
  rig.update(dt);
}

/** how to get a circle of radius r at (x, z) out of box b: the shortest way,
 * in the box's own frame (a wall at any angle), or null when it is clear */
function pushOut(b: CollisionBox, x: number, z: number, r: number): { dx: number; dz: number } | null {
  if (!inBox(b, x, z, r)) return null;
  const o = b.obb;
  const cx = o ? o.cx : (b.x1 + b.x2) / 2, cz = o ? o.cz : (b.z1 + b.z2) / 2;
  const hx = o ? o.hx : (b.x2 - b.x1) / 2, hz = o ? o.hz : (b.z2 - b.z1) / 2;
  const c = o ? Math.cos(o.ry) : 1, s = o ? Math.sin(o.ry) : 0;
  const dx = x - cx, dz = z - cz;
  const lx = dx * c - dz * s, lz = dx * s + dz * c;
  const px = hx + r - Math.abs(lx), pz = hz + r - Math.abs(lz);
  const e = 1e-3;
  // (local x = along (cos, −sin), local z = (sin, cos): inBox's frame)
  if (px < pz) { const k = (lx >= 0 ? 1 : -1) * (px + e); return { dx: c * k, dz: -s * k }; }
  const k = (lz >= 0 ? 1 : -1) * (pz + e);
  return { dx: s * k, dz: c * k };
}

/** something to walk round, not a wall: a pole, a tree, a bin */
const slim = (b: CollisionBox): boolean => Math.max(b.x2 - b.x1, b.z2 - b.z1) < 2;

/** can it step from (x, z) to (nx, nz)? Not into the sea, nor over a river
 * bridge's parapet (already off the land, it may always move) */
function open(x: number, z: number, nx: number, nz: number, r: number): boolean {
  return (onGround(nx, nz) || !onGround(x, z)) && !offDeckSide(x, z, nx, nz, r);
}

/** one frame of walking: the gas walks on, the brake stops and then steps
 * back, the steering turns it — on the spot too */
export function walkStep(p: Player, input: PhysicsInput, dt: number, boxes: CollisionBox[]): void {
  const { state: st, V } = p;
  p.steerS += (input.steer - p.steerS) * Math.min(1, dt * 12);
  if (p.crashT > 0) {
    // (a train: flash, then back on the pavement)
    p.crashT -= dt;
    p.car.visible = (Math.floor(performance.now() / 1000 * 9) % 2) === 0;
    if (p.crashT <= 0) {
      st.x = p.crash.x; st.z = p.crash.z; st.heading = p.crash.heading; st.v = 0;
      p.car.visible = true;
    }
    return;
  }
  if (input.gas) st.v = Math.min(V.maxF * Math.max(0.35, input.gas), st.v + V.accel * dt);
  else if (input.brake) st.v = Math.max(-V.maxR, st.v - V.brake * dt);
  else st.v -= Math.sign(st.v) * Math.min(Math.abs(st.v), 9 * dt);
  st.heading += p.steerS * TURN * dt;

  const x0 = st.x, z0 = st.z, step = st.v * dt;
  let x = x0, z = z0;
  // the way it faces, else along what is in the way: the shore and a
  // parapet run at any angle, so it tries further and further round
  if (step !== 0) {
    for (const a of [0, 0.35, -0.35, 0.7, -0.7, 1.05, -1.05, 1.4, -1.4]) {
      const h = st.heading + a, l = step * Math.cos(a);
      const nx = x0 + Math.sin(h) * l, nz = z0 + Math.cos(h) * l;
      if (open(x0, z0, nx, nz, V.halfW)) { x = nx; z = nz; break; }
    }
  }
  // out of whatever it walked into, the shortest way: that slides it along
  // a wall (a few rounds, for a corner)
  for (let k = 0; k < 4; k++) {
    let hit = false;
    for (const b of boxes) {
      const out = pushOut(b, x, z, V.radius);
      if (out) { x += out.dx; z += out.dz; hit = true; }
    }
    if (!hit) break;
    // (a notch narrower than it is: it stays where it was)
    if (k === 3 && boxes.some(b => inBox(b, x, z, V.radius - 0.05)) && !boxes.some(b => inBox(b, x0, z0, V.radius - 0.05))) { x = x0; z = z0; }
  }
  // round a pole, a tree or a bin met head on: pushed straight back it stood
  // there running, and a lamp post stands every few metres of pavement
  const lost = Math.abs(step) - Math.hypot(x - x0, z - z0);
  if (lost > Math.abs(step) * 0.3) {
    const fx = Math.sin(st.heading) * Math.sign(step), fz = Math.cos(st.heading) * Math.sign(step);
    const post = boxes.find(b => slim(b) && inBox(b, x0 + fx * (Math.abs(step) + 0.05), z0 + fz * (Math.abs(step) + 0.05), V.radius));
    if (post) {
      // (straight to the side it is already on, from where it stood: never
      // back the other way the next frame)
      const off = ((post.x1 + post.x2) / 2 - x0) * fz - ((post.z1 + post.z2) / 2 - z0) * fx;
      const side = (off > 0 ? -1 : 1) * Math.abs(step);
      let nx = x0 + fz * side, nz = z0 - fx * side;
      const out = pushOut(post, nx, nz, V.radius);
      if (out) { nx += out.dx; nz += out.dz; }
      if (!boxes.some(b => inBox(b, nx, nz, V.radius - 0.01) && !inBox(b, x, z, V.radius - 0.01))) { x = nx; z = nz; }
    }
  }
  if (!open(x0, z0, x, z, V.halfW)) { x = x0; z = z0; }
  st.x = x; st.z = z;
  // (the legs go as fast as it gets on: running on the spot at a wall looks stuck)
  const got = Math.hypot(x - x0, z - z0) / Math.max(dt, 1e-4);
  if (Math.abs(st.v) > got + 0.5) st.v += (Math.sign(st.v) * got - st.v) * Math.min(1, dt * 8);
}

/** the last pavements it stood on: where it goes back to when a train comes */
export class FootSteps {
  private spots: Spot[] = [];
  private t = 0;

  clear(): void { this.spots.length = 0; }

  record(dt: number, x: number, z: number, heading: number): void {
    this.t -= dt;
    if (this.t > 0) return;
    this.t = 0.5;
    const c = cityAt(x, z);
    if (occupancyFor(c.bx, c.by).claims(x - c.ox, z - c.oz, 1.5, ROAD | RAIL | RIVER | PLAZA | SEA)) return;
    const last = this.spots[this.spots.length - 1];
    if (last && Math.hypot(last.x - x, last.z - z) < 1.5) return;
    this.spots.push({ x, z, heading });
    if (this.spots.length > 24) this.spots.shift();
  }

  /** the newest spot a few metres from (x, z), clear of everything and well
   * off the track; null when there is none */
  back(x: number, z: number, boxes: CollisionBox[], r: number): Spot | null {
    for (let k = this.spots.length - 1; k >= 0; k--) {
      const s = this.spots[k], c = cityAt(s.x, s.z);
      if (Math.hypot(s.x - x, s.z - z) < 4 || boxes.some(b => inBox(b, s.x, s.z, r))) continue;
      if (occupancyFor(c.bx, c.by).claims(s.x - c.ox, s.z - c.oz, 4, RAIL)) continue;
      return { ...s };
    }
    return null;
  }
}

/** the chase camera on foot: on a pavement the shop fronts are nearer than
 * the camera's own distance, so it comes in along its line until no building
 * stands round it — lower and looking less far ahead the nearer it is, so the
 * character stays in the middle of the view (looking on ahead from right
 * over it, it was out of the picture) */
export class FootCamera {
  /** where the camera would be with nothing in the way, and how far in it is */
  private free: THREE.Vector3 | null = null;
  private k = 1;

  update(cam: THREE.Camera, x: number, y: number, z: number, heading: number, back: number, up: number, ahead: number, boxes: CollisionBox[], dt: number): void {
    const fx = Math.sin(heading), fz = Math.cos(heading);
    const want = new THREE.Vector3(x - fx * back, y + up, z - fz * back);
    // (just started, or put somewhere else)
    if (!this.free || this.free.distanceTo(want) > 30) this.free = want.clone();
    else this.free.lerp(want, Math.min(1, dt * 4));
    const dx = this.free.x - x, dz = this.free.z - z;
    let k = 0;
    for (let i = 1; i <= 14; i++) {
      const f = i / 14, h = this.free.y - y;
      if (boxes.some(b => !b.small && (b.top ?? 0) > y + h * (0.55 + 0.45 * f) - 0.6 && inBox(b, x + dx * f, z + dz * f, 0.5))) break;
      k = f;
    }
    // (never quite overhead: looking straight down has no "ahead")
    k = Math.max(k, 0.15);
    // in at once, out again gently
    this.k = k < this.k ? k : this.k + (k - this.k) * Math.min(1, dt * 3);
    cam.position.set(x + dx * this.k, y + (this.free.y - y) * (0.55 + 0.45 * this.k), z + dz * this.k);
    cam.lookAt(x + fx * ahead * this.k, y + 1.1, z + fz * ahead * this.k);
  }
}
