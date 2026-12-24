// The game's keys, as the garage shows them under the carousel for the
// vehicle chosen (in the current language). Steering, gas and brake are the
// wheel's job, but the grown-up on a keyboard needs them too; what W / S do
// depends on the vehicle, the train doesn't steer (or reset), and only the
// emergency vehicles have a siren. The mission scenes take the wheel alone
// (G4), so no key is listed for them.
import { t, type Key } from '../i18n/index.js';
import type { Drive, GameEntry } from './registry.js';
import { autoSpeed } from '../engine/settings.js';
import { IS_COOP, COOP_SLOT } from '../coopLink.js';

const GAS_BRAKE: Record<Drive, [Key, Key]> = {
  foot: ['keys.walk', 'keys.stepBack'],
  road: ['keys.gas', 'keys.brakeReverse'],
  heli: ['keys.forward', 'keys.back'],
  plane: ['keys.faster', 'keys.slower'],
  boat: ['keys.gas', 'keys.brakeReverse'],
  train: ['keys.gas', 'keys.brake'],
  race: ['keys.gas', 'keys.brakeReverse'],
};

/** the key help's markup for a mode */
export function keysHtml(e: GameEntry): string {
  const { drive, siren } = e.controls;
  const k = (keys: string, what: Key): string => `<span class="k"><b>${keys}</b> ${t(what)}</span>`;
  const [gas, brake] = GAS_BRAKE[drive];
  // (two players in one window, G21: player 1 has the letters, player 2 the
  // arrows and the keys beside them — the host page forwards each to its half)
  const key = IS_COOP && COOP_SLOT === 2
    ? { turn: '← →', gas: '↑', brake: '↓', siren: '/', camera: '.', reset: ',', garage: 'Backspace' }
    : IS_COOP
      ? { turn: 'A D', gas: 'W', brake: 'S', siren: 'E', camera: 'C', reset: 'R', garage: 'Esc' }
      : { turn: 'A D / ← →', gas: 'W / ↑', brake: 'S / ↓', siren: 'E', camera: 'C', reset: 'R', garage: 'Esc' };
  const parts = [
    ...(drive === 'train' ? [k(key.turn, 'keys.doors')] : [k(key.turn, 'keys.steer')]),
    k(key.gas, gas),
    k(key.brake, brake),
    ...(siren ? [k(key.siren, 'keys.siren')] : []),
    k(key.camera, 'keys.camera'),
    ...(drive === 'train' ? [] : [k(key.reset, 'keys.reset')]),
    k(key.garage, 'keys.garage'),
  ];
  // (auto speed on: the game works the gas — the train is still the kid's, G18)
  if (autoSpeed() && drive !== 'train') parts.unshift(`<span class="k"><b>🦶</b> ${t('keys.auto')}</span>`);
  return `<span class="lead">${t('keys.lead')}</span> ${parts.join(' · ')}`;
}
