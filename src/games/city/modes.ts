// Play modes: which vehicle the kid drives and what it does in the city.
// `?mode=<id>` picks one; the old `?vehicle=` links still work as aliases.
import { VEHICLES, type VehicleConfig } from './player.js';

export type ModeId = 'truck' | 'police' | 'ambulance' | 'tow' | 'garbage' | 'heliPolice' | 'heliMedical' | 'plane' | 'boat' | 'policeBoat' | 'pirate' | 'train' | 'race' | 'car' | 'sports' | 'taxi' | 'thief' | 'walk';

/** emergency calls a mode answers (missions.ts) */
export type CallKind = 'fire' | 'cat' | 'patient' | 'rescue' | 'breakdown' | 'trash' | 'passenger' | 'loot';

/** a checkpoint course: gates across streets, rings in the sky, buoys at sea */
export type CourseKind = 'gates' | 'rings' | 'buoys';

export interface ModeDef {
  id: ModeId;
  icon: string;
  vehicle: VehicleConfig;
  /** emergency calls answered (in rotation) */
  calls: CallKind[];
  /** checkpoint course style, or null */
  course: CourseKind | null;
  /** the train: stop at each station in turn */
  stations: boolean;
  /** flashing red/blue lightbar + siren */
  lightbar: boolean;
  /** police helicopter: a searchlight cone to the ground */
  searchlight: boolean;
  /** medical helicopter: a winch line lowers while rescuing */
  winch: boolean;
  /** robber chases: a getaway car to catch (police car, police helicopter) */
  chase: boolean;
  /** the pirates (G15): ships to catch and treasure to dig up */
  pirate: boolean;
  /** the police boat (G15): boats breaking the law to pull over */
  quarry: boolean;
  /** the kid is the thief (G23): police cars hunt them while the loot is on board */
  thief: boolean;
  /** a free drive: no calls, no course, no score */
  free: boolean;
  /** where the vehicle starts (race: on a race island's starting grid) */
  spawn: 'street' | 'sea' | 'rail' | 'race';
}

const base = { calls: [] as CallKind[], course: null, stations: false, lightbar: false, searchlight: false, winch: false, chase: false, pirate: false, quarry: false, thief: false, free: false, spawn: 'street' as const };

export const MODES: Record<ModeId, ModeDef> = {
  truck: { ...base, id: 'truck', icon: '🚒', vehicle: VEHICLES.truck, calls: ['fire', 'cat', 'fire', 'rescue'], lightbar: true },
  police: { ...base, id: 'police', icon: '🚓', vehicle: VEHICLES.police, chase: true, lightbar: true },
  ambulance: { ...base, id: 'ambulance', icon: '🚑', vehicle: VEHICLES.ambulance, calls: ['patient'], lightbar: true },
  // the work trucks (G17): no siren — an amber beacon of their own
  tow: { ...base, id: 'tow', icon: '🛻', vehicle: VEHICLES.tow, calls: ['breakdown'] },
  garbage: { ...base, id: 'garbage', icon: '🚛', vehicle: VEHICLES.garbage, calls: ['trash'] },
  heliMedical: { ...base, id: 'heliMedical', icon: '🚁', vehicle: VEHICLES.heliMedical, calls: ['patient'], lightbar: true, winch: true },
  heliPolice: { ...base, id: 'heliPolice', icon: '🚁', vehicle: VEHICLES.heliPolice, chase: true, lightbar: true, searchlight: true },
  plane: { ...base, id: 'plane', icon: '✈️', vehicle: VEHICLES.plane, course: 'rings' },
  boat: { ...base, id: 'boat', icon: '🚤', vehicle: VEHICLES.boat, course: 'buoys', spawn: 'sea' },
  policeBoat: { ...base, id: 'policeBoat', icon: '🚨', vehicle: VEHICLES.policeBoat, quarry: true, lightbar: true, spawn: 'sea' },
  pirate: { ...base, id: 'pirate', icon: '🏴‍☠️', vehicle: VEHICLES.pirate, pirate: true, spawn: 'sea' },
  train: { ...base, id: 'train', icon: '🚆', vehicle: VEHICLES.train, stations: true, spawn: 'rail' },
  race: { ...base, id: 'race', icon: '🏎️', vehicle: VEHICLES.kart, spawn: 'race' },
  // a free drive: a family car and the islands, no missions at all
  car: { ...base, id: 'car', icon: '🚗', vehicle: VEHICLES.car, free: true },
  // …and the same in the red sports car (which races too: raceCars.ts)
  sports: { ...base, id: 'sports', icon: '🏎️', vehicle: VEHICLES.sports, free: true },
  // the taxi (G24): people waving at the kerb, each taken where they want to go
  taxi: { ...base, id: 'taxi', icon: '🚕', vehicle: VEHICLES.taxi, calls: ['passenger'] },
  // the thief (G23): sacks of coins to grab, the police to shake off on the way to the hideout
  thief: { ...base, id: 'thief', icon: '🦹', vehicle: VEHICLES.thief, calls: ['loot'], thief: true },
  // the same on foot (G22): the character is ?who= (characters.ts)
  walk: { ...base, id: 'walk', icon: '🐰', vehicle: VEHICLES.foot, free: true },
};

/** old ?vehicle= values */
const ALIASES: Record<string, ModeId> = { truck: 'truck', heli: 'heliMedical', car: 'police', kart: 'race' };

/** the mode the URL asks for (the medical helicopter by default — R20) */
export function modeFromURL(q: URLSearchParams): ModeDef {
  const m = q.get('mode');
  if (m && m in MODES) return MODES[m as ModeId];
  const v = q.get('vehicle');
  if (v && v in ALIASES) return MODES[ALIASES[v]];
  if (v && v in MODES) return MODES[v as ModeId];
  return MODES.heliMedical;
}
