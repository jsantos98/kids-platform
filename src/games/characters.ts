// The characters the kid can be on foot (G22), picked in the garage after
// choosing the walk: Kenney's cube pets (the rabbit first: it's the one that
// was asked for) and mini characters — the very people and pets of the
// city's crowd, animated (engine/rig.ts). They all walk with the same
// physics (city/foot.ts); only the model and its size change. The animals
// stand 1.25 m tall, not the 0.55 m of the city's pets: a kid has to see
// who they are.
import { person, pet, type CharacterId, type PetId, type Rig } from '../engine/rig.js';

export interface Character {
  /** `?who=` and the i18n key `who.<id>` */
  id: string;
  /** a pet or a person of the kits (rig.ts) */
  pet?: PetId;
  person?: CharacterId;
  icon: string;
  /** how tall it stands (m) */
  height: number;
  /** its garage colour */
  color: string;
}

const PET_H = 1.25, PERSON_H = 1.75;

export const WALKERS: Character[] = [
  { id: 'bunny', pet: 'bunny', icon: '🐰', height: PET_H, color: '#d98a5f' },
  { id: 'cat', pet: 'cat', icon: '🐱', height: PET_H, color: '#7d8799' },
  { id: 'dog', pet: 'dog', icon: '🐶', height: PET_H, color: '#c97b52' },
  { id: 'chick', pet: 'chick', icon: '🐥', height: PET_H, color: '#f6c952' },
  { id: 'pig', pet: 'pig', icon: '🐷', height: PET_H, color: '#ec8fb8' },
  { id: 'fox', pet: 'fox', icon: '🦊', height: PET_H, color: '#e8843b' },
  { id: 'panda', pet: 'panda', icon: '🐼', height: PET_H, color: '#5b6472' },
  { id: 'penguin', pet: 'penguin', icon: '🐧', height: PET_H, color: '#4a6f9c' },
  { id: 'samuel', person: 'ma', icon: '👦🏿', height: PERSON_H, color: '#3f9a6a' },
  { id: 'sara', person: 'fa', icon: '👧🏿', height: PERSON_H, color: '#8b5fd6' },
  { id: 'bruno', person: 'mb', icon: '🧔🏼', height: PERSON_H, color: '#e8543b' },
  { id: 'ana', person: 'fb', icon: '👩🏼‍🦰', height: PERSON_H, color: '#f2b63e' },
  { id: 'officer', person: 'mc', icon: '👮🏼', height: PERSON_H, color: '#4f7fd1' },
  { id: 'sofia', person: 'fc', icon: '👩🏽', height: PERSON_H, color: '#5a7fb5' },
  { id: 'oscar', person: 'md', icon: '👨🏼‍🦰', height: PERSON_H, color: '#4a5058' },
  { id: 'helena', person: 'fd', icon: '👩🏼‍🦰', height: PERSON_H, color: '#8a93a0' },
  { id: 'hugo', person: 'me', icon: '👨🏼', height: PERSON_H, color: '#f0a030' },
  { id: 'doctor', person: 'fe', icon: '👩🏻‍⚕️', height: PERSON_H, color: '#63b0a8' },
  { id: 'max', person: 'mf', icon: '👦🏽', height: PERSON_H, color: '#47a05a' },
  { id: 'luna', person: 'ff', icon: '👩🏼', height: PERSON_H, color: '#b0623a' },
];

export const DEFAULT_WALKER = 'bunny';

/** the character `?who=` names (the rabbit when it names none) */
export function walkerNamed(id: string | null | undefined): Character {
  return WALKERS.find(c => c.id === id) ?? WALKERS[0];
}

/** the character's animated model, facing +z, its feet at y = 0 */
export function rigOf(c: Character): Rig {
  return c.pet ? pet(c.pet, c.height) : person(c.person!, c.height);
}

/** the clip for a speed (m/s): standing, walking or running, its pace
 * following the speed so the feet don't skate (the pets' running clip is
 * `run`, the people's `sprint`) */
export function gait(c: Character, v: number): { clip: string; speed: number } {
  const a = Math.abs(v);
  if (a < 0.25) return { clip: 'idle', speed: 1 };
  // (backing up: the walk, played backwards)
  if (v < 0) return { clip: 'walk', speed: -Math.max(0.6, a / 1.8) };
  if (a < 3) return { clip: 'walk', speed: Math.max(0.6, a / 1.8) };
  return { clip: c.pet ? 'run' : 'sprint', speed: Math.max(0.7, a / 5) };
}
