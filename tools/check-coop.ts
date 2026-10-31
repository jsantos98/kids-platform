// G21 check: two players, one window (src/coopLink.ts, coop.html).
//  · a game started from a half's garage carries the world it joins: the host's
//    seed and time of day, its player's slot, the game clock now (so the day,
//    the trains and the boats agree between the halves) and — only when the
//    other player is somewhere — the island they are on;
//  · two vehicles at the same height are pushed apart, softly (≤ 0.4 m a frame,
//    half the overlap each), parting for good without overshooting, even when
//    both started on the very same spot; a plane over a car is left alone.
//   npx tsx tools/check-coop.ts
export {};
let fails = 0;
const fail = (m: string): void => { fails++; console.log('  FAIL ' + m); };

// (a stand-in browser: a half of the two-player page, with its host)
let other: { bx: number; by: number } | null = { bx: 2, by: 1 };
const host = { clock: () => 12.3456, other: () => other, report: () => {}, pads: () => [] };
const g = globalThis as unknown as Record<string, unknown>;
g.location = { search: '?coop=1&slot=2&seed=4242&time=0.4&stats=1', href: 'http://localhost:8321/index.html' };
const win: Record<string, unknown> = {};
win.parent = { __coop: host };
g.window = win;

const { withCoop, pushApart, IS_COOP, COOP_SLOT } = await import('../src/coopLink.js');

if (!IS_COOP || COOP_SLOT !== 2) fail(`the page isn't read as player 2 of a co-op window (${IS_COOP}, ${COOP_SLOT})`);
{
  const u = new URL(withCoop('play/city.html?mode=police'));
  const get = (k: string): string | null => u.searchParams.get(k);
  if (!u.pathname.endsWith('/play/city.html') || get('mode') !== 'police') fail(`the game's own address changed: ${u.href}`);
  for (const [k, v] of Object.entries({ coop: '1', slot: '2', seed: '4242', time: '0.4', stats: '1', clock: '12.35', at: '2,1' })) {
    if (get(k) !== v) fail(`a game started from the garage carries ${k}=${get(k)}, not ${v}`);
  }
  other = null;
  if (new URL(withCoop('play/city.html?mode=plane')).searchParams.has('at')) fail('with the other player nowhere, the game still names an island to join');
  other = { bx: 2, by: 1 };
  console.log('a game started from a half carries the seed, time, slot, clock and the other player\'s island');
}

// ---- pushing apart ----
const car = (x: number, z: number, y = 0, heading = 0, radius = 1.3) => ({ x, y, z, heading, radius });
{
  const far = pushApart(car(0, 0), car(10, 0), 1);
  if (far.dx !== 0 || far.dz !== 0) fail('vehicles 10 m apart were pushed');
  const air = pushApart(car(0, 0), car(0.5, 0, 9), 1);
  if (air.dx !== 0 || air.dz !== 0) fail('a plane 9 m up pushed the car under it');
  const near = pushApart(car(0, 0), car(1, 0), 1);
  if (!(near.dx < 0) || Math.abs(near.dz) > 1e-9) fail(`a car 1 m from another is pushed ${near.dx.toFixed(2)}, ${near.dz.toFixed(2)}, not away from it`);
  if (Math.hypot(near.dx, near.dz) > 0.4 + 1e-9) fail('a push is longer than 0.4 m a frame');
  // exactly on top of each other: the two players step opposite ways
  const a = pushApart(car(5, 5, 0, 1.1), car(5, 5), 1), b = pushApart(car(5, 5, 0, 1.1), car(5, 5), 2);
  if (Math.abs(a.dx + b.dx) > 1e-9 || Math.abs(a.dz + b.dz) > 1e-9 || Math.hypot(a.dx, a.dz) < 0.05) fail('two vehicles on the same spot did not step opposite ways');
  console.log('a push is soft (≤ 0.4 m), away from the other, none at another height, opposite for two on one spot');
}
{
  // both halves, frame after frame, from the same spawn spot and from a 0.5 m overlap
  for (const [gap, label] of [[0, 'the same spot'], [0.5, '0.5 m apart']] as Array<[number, string]>) {
    let p1 = car(0, 0, 0, 0.3), p2 = car(gap, 0, 0, 0.3, 1.0);
    let worstStep = 0;
    for (let f = 0; f < 200; f++) {
      const m1 = pushApart(p1, p2, 1), m2 = pushApart(p2, p1, 2);
      worstStep = Math.max(worstStep, Math.hypot(m1.dx, m1.dz), Math.hypot(m2.dx, m2.dz));
      p1 = { ...p1, x: p1.x + m1.dx, z: p1.z + m1.dz };
      p2 = { ...p2, x: p2.x + m2.dx, z: p2.z + m2.dz };
    }
    const d = Math.hypot(p1.x - p2.x, p1.z - p2.z), min = p1.radius + p2.radius;
    if (d < min - 0.05) fail(`from ${label} the two vehicles are still ${d.toFixed(2)} m apart (need ${min.toFixed(2)}) after 200 frames`);
    if (d > min + 0.5) fail(`from ${label} the two vehicles were pushed ${d.toFixed(2)} m apart (needed only ${min.toFixed(2)}): overshoot`);
    if (worstStep > 0.4 + 1e-9) fail(`from ${label} a push of ${worstStep.toFixed(2)} m in one frame`);
  }
  console.log('both halves together part two vehicles from one spot or a small overlap, without overshooting');
}

console.log(fails ? `FAIL — ${fails} problem(s) with the two-player page (G21)` : 'PASS — the halves share one world and part their vehicles softly (G21)');
process.exit(fails ? 1 : 0);
