// The race cars the kid picks from in the garage (after choosing the race):
// the Car Kit's formula cars and its five astronaut karts, the game's own red
// sports car, and the Toy Car Kit's racers and monster truck. They all race
// with the same physics (the kart VehicleConfig) — only the model changes. The rivals on the grid are
// other cars from this line-up, one from each family.
// Toy Car Kit models face -z (R15): they spawn turned by π.

import type { SfxId } from '../engine/sfxList.js';

export type CarFamily = 'formula' | 'sport' | 'kart' | 'toy';

export interface RaceCar {
  /** `?car=` and the i18n key `car.<id>` */
  id: string;
  family: CarFamily;
  /** the model, from the site root (no leading slash) */
  glb: string;
  /** its length in the race (m) and the turn it needs to face +z */
  len: number;
  yaw: number;
  /** its garage colour (the tile's ring and the turntable's) */
  color: string;
  /** the car whose engine recording it shares (none: its own, race-<id>) */
  engine?: string;
}

const CAR = 'assets/kenney/';
const TOY = 'assets/kenney/toycar/';

export const RACE_CARS: RaceCar[] = [
  { id: 'f1', family: 'formula', glb: `${CAR}race.glb`, len: 4.4, yaw: 0, color: '#e25c5c' },
  // (the game's own model: tools/make-sports-car.mjs — the city's red sports car)
  { id: 'redSport', family: 'sport', glb: 'assets/cars/sports-red.glb', len: 4.4, yaw: 0, color: '#d9141e', engine: 'speedster' },
  { id: 'future', family: 'formula', glb: `${CAR}race-future.glb`, len: 4.4, yaw: 0, color: '#4f7fd1' },
  { id: 'kartPurple', family: 'kart', glb: `${CAR}kart-oobi.glb`, len: 3.2, yaw: 0, color: '#9c7ee0' },
  { id: 'kartPink', family: 'kart', glb: `${CAR}kart-oodi.glb`, len: 3.2, yaw: 0, color: '#ec8fb8' },
  { id: 'kartYellow', family: 'kart', glb: `${CAR}kart-ooli.glb`, len: 3.2, yaw: 0, color: '#f2c14e' },
  { id: 'kartGreen', family: 'kart', glb: `${CAR}kart-oopi.glb`, len: 3.2, yaw: 0, color: '#47b8ab' },
  { id: 'kartBrown', family: 'kart', glb: `${CAR}kart-oozi.glb`, len: 3.2, yaw: 0, color: '#d2a57f' },
  { id: 'racer', family: 'toy', glb: `${TOY}vehicle-racer.glb`, len: 4.2, yaw: Math.PI, color: '#5cc27a' },
  { id: 'speedster', family: 'toy', glb: `${TOY}vehicle-speedster.glb`, len: 4.2, yaw: Math.PI, color: '#e8543b' },
  { id: 'racerLow', family: 'toy', glb: `${TOY}vehicle-racer-low.glb`, len: 4.2, yaw: Math.PI, color: '#f07a3a' },
  { id: 'vintage', family: 'toy', glb: `${TOY}vehicle-vintage-racer.glb`, len: 4.2, yaw: Math.PI, color: '#9b7fd6' },
  { id: 'drag', family: 'toy', glb: `${TOY}vehicle-drag-racer.glb`, len: 4.4, yaw: Math.PI, color: '#f59a3b' },
  { id: 'monster', family: 'toy', glb: `${TOY}vehicle-monster-truck.glb`, len: 4.4, yaw: Math.PI, color: '#8a63d2' },
];

export const DEFAULT_CAR = 'f1';

/** the engine recording a race car plays (sfxList.ts: race-<id>, or one it shares) */
export function engineOf(car: RaceCar): SfxId { return `race-${car.engine ?? car.id}` as SfxId; }

/** the car `?car=` names (the F1 when it names none) */
export function raceCar(id: string | null | undefined): RaceCar {
  return RACE_CARS.find(c => c.id === id) ?? RACE_CARS.find(c => c.id === DEFAULT_CAR)!;
}

/** the rivals for the kid's car (seven: an eight-car grid): every family on
 * it — one of each first, then the rest of the line-up shuffled — never the
 * kid's own car, varied by `seed` (the race island) */
export function rivalsFor(kid: RaceCar, seed: number, n = 7): RaceCar[] {
  let h = (seed * 2654435761) >>> 0;
  const next = (): number => (h = (Math.imul(h ^ (h >>> 15), 2246822507) + 0x9e3779b9) >>> 0);
  const pool = RACE_CARS.filter(c => c.id !== kid.id);
  // (a seeded shuffle)
  for (let i = pool.length - 1; i > 0; i--) {
    const j = next() % (i + 1);
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }
  const out: RaceCar[] = [];
  for (const fam of ['formula', 'sport', 'kart', 'toy'] as CarFamily[]) {
    const c = pool.find(c => c.family === fam && !out.includes(c));
    if (c) out.push(c);
  }
  for (const c of pool) if (out.length < n && !out.includes(c)) out.push(c);
  return out.slice(0, n);
}
