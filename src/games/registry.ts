// The platform's game registry — the garage (the launcher) shows this list,
// one vehicle each, chosen with the wheel. Only the play modes of the
// island world are here (modes.ts); the concept dioramas stay as pages of
// their own, off the menu. Adding a mode = one entry here (and its ModeDef),
// and its title + blurb in src/i18n (mode.<id>.title / .blurb).
import { t, type Key } from '../i18n/index.js';
export interface GameEntry {
  /** the play mode (`?mode=`) */
  id: string;
  /** its name and one-line pitch, in the current language (i18n) */
  readonly title: string;
  icon: string;
  readonly blurb: string;
  url: string;
  /** the garage's turntable model: a kit GLB (its length in metres and the
   * turn it needs to face +z), a procedural stand-in by name, or a character
   * (characters.ts) */
  model: { glb?: string; len: number; yaw?: number; make?: 'heliMedical' | 'heliPolice' | 'plane'; who?: string };
  /** its garage colour (the ring and the glow round its button) */
  color: string;
  /** how it's driven, for the garage's key help (keys.ts): what W / S do,
   * whether it steers (the train follows its track) and has a siren (E) —
   * tools/check-i18n.ts holds these to modes.ts */
  controls: { drive: Drive; siren: boolean };
}

/** what the gas and brake keys do: on foot they walk on and step back, road vehicles, the boat and the kart
 * speed up and brake (then reverse), the helicopter flies forward and back,
 * the plane only goes faster and slower, the train goes and brakes */
export type Drive = 'foot' | 'road' | 'heli' | 'plane' | 'boat' | 'train' | 'race';

const mode = (id: string): string => `play/city.html?mode=${id}`;

/** an entry whose title and blurb are read in the current language */
function entry(e: Omit<GameEntry, 'title' | 'blurb'>): GameEntry {
  return {
    ...e,
    get title() { return t(`mode.${e.id}.title` as Key); },
    get blurb() { return t(`mode.${e.id}.blurb` as Key); },
  };
}

export const GAMES: GameEntry[] = [
  entry({
    id: 'car', icon: '🚗', color: '#5aa0e0',
    controls: { drive: 'road', siren: false },
    url: mode('car'), model: { glb: 'assets/kenney/hatchback-sports.glb', len: 4.2 },
  }),
  entry({
    id: 'sports', icon: '🏎️', color: '#d9141e',
    controls: { drive: 'road', siren: false },
    url: mode('sports'), model: { glb: 'assets/cars/sports-red.glb', len: 4.4 },
  }),
  entry({
    id: 'taxi', icon: '🚕', color: '#f6c952',
    controls: { drive: 'road', siren: false },
    url: mode('taxi'), model: { glb: 'assets/kenney/taxi.glb', len: 4.4 },
  }),
  entry({
    id: 'thief', icon: '🦹', color: '#6b6f7d',
    controls: { drive: 'road', siren: false },
    url: mode('thief'), model: { glb: 'assets/kenney/sedan.glb', len: 4.4 },
  }),
  entry({
    id: 'walk', icon: '🐰', color: '#d98a5f',
    controls: { drive: 'foot', siren: false },
    url: mode('walk'), model: { who: 'bunny', len: 1.25 },
  }),
  entry({
    id: 'truck', icon: '🚒', color: '#e25c5c',
    controls: { drive: 'road', siren: true },
    url: mode('truck'), model: { glb: 'assets/kenney/firetruck.glb', len: 6.6 },
  }),
  entry({
    id: 'police', icon: '🚓', color: '#4f7fd1',
    controls: { drive: 'road', siren: true },
    url: mode('police'), model: { glb: 'assets/kenney/police.glb', len: 4.6 },
  }),
  entry({
    id: 'ambulance', icon: '🚑', color: '#f2a93b',
    controls: { drive: 'road', siren: true },
    url: mode('ambulance'), model: { glb: 'assets/kenney/ambulance.glb', len: 5.4 },
  }),
  entry({
    id: 'tow', icon: '🛻', color: '#d8503a',
    controls: { drive: 'road', siren: false },
    url: mode('tow'), model: { glb: 'assets/kenney/delivery-flat.glb', len: 6.8 },
  }),
  entry({
    id: 'garbage', icon: '🚛', color: '#3f9a4a',
    controls: { drive: 'road', siren: false },
    url: mode('garbage'), model: { glb: 'assets/kenney/garbage-truck.glb', len: 6.5 },
  }),
  entry({
    id: 'heliMedical', icon: '🚁', color: '#63b0a8',
    controls: { drive: 'heli', siren: true },
    url: mode('heliMedical'), model: { make: 'heliMedical', len: 7.8 },
  }),
  entry({
    id: 'heliPolice', icon: '🔦', color: '#6a79d6',
    controls: { drive: 'heli', siren: true },
    url: mode('heliPolice'), model: { make: 'heliPolice', len: 7.8 },
  }),
  entry({
    id: 'plane', icon: '✈️', color: '#f6c952',
    controls: { drive: 'plane', siren: false },
    url: mode('plane'), model: { make: 'plane', len: 8 },
  }),
  entry({
    id: 'boat', icon: '🚤', color: '#3fa3d6',
    controls: { drive: 'boat', siren: false },
    url: mode('boat'), model: { glb: 'assets/kenney/watercraft/boat-speed-a.glb', len: 6.5 },
  }),
  entry({
    id: 'policeBoat', icon: '🚨', color: '#2c5fb8',
    controls: { drive: 'boat', siren: true },
    url: mode('policeBoat'), model: { glb: 'assets/kenney/watercraft/boat-speed-g.glb', len: 7 },
  }),
  entry({
    id: 'pirate', icon: '🏴‍☠️', color: '#6b4a2f',
    controls: { drive: 'boat', siren: false },
    url: mode('pirate'), model: { glb: 'assets/kenney/pirate/ship-pirate-medium.glb', len: 12 },
  }),
  entry({
    id: 'train', icon: '🚆', color: '#8b6fd6',
    controls: { drive: 'train', siren: false },
    url: mode('train'), model: { glb: 'assets/kenney/train/train-electric-city-a.glb', len: 9 },
  }),
  entry({
    id: 'race', icon: '🏎️', color: '#e8743b',
    controls: { drive: 'race', siren: false },
    url: mode('race'), model: { glb: 'assets/kenney/race.glb', len: 4.4 },
  }),
];
