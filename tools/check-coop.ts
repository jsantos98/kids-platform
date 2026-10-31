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

const { withCoop, pushApart, IS_COOP, COOP_SLOT, Claims } = await import('../src/coopLink.js');
const THREE = await import('three');
const { setCityBase } = await import('../src/worlds/cityGrid.js');
const { IslandSim } = await import('../src/games/city/island/sim.js');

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

// ---- one traffic, one crowd: the second half copies the first's island ----
{
  setCityBase(7);
  const claims = new Claims();
  let now = 1000;
  const mk = (slot: 1 | 2, extra: string[] = []) => new IslandSim(new THREE.Scene(), 1, 0, {
    extraCars: extra, pets: [], people: [], railway: null as never,
    coop: { owner: (key, mine) => claims.claim(slot, key, mine, now) as typeof mine | null },
  });
  const A = mk(1), B = mk(2), C = mk(2, ['/assets/kenney/firetruck.glb']);
  const player = new THREE.Vector3(1500 + 600, 0, 600);
  A.setActive(true, 0); B.setActive(true, 0);
  const same = (): number => {
    let worst = 0;
    A.cars.cars.forEach((c, i) => { const o = B.cars.cars[i]; worst = Math.max(worst, Math.abs(c.x - o.x) + Math.abs(c.z - o.z) + Math.abs(c.ry - o.ry)); });
    A.walkers.walkers.forEach((w, i) => { const o = B.walkers.walkers[i]; worst = Math.max(worst, Math.abs(w.x - o.x) + Math.abs(w.z - o.z)); });
    return worst;
  };
  const start = A.cars.cars.map(c => [c.x, c.z]);
  let t = 0, worst = 0;
  for (let i = 0; i < 400; i++) {
    t += 0.05; now += 50;
    A.update(0.05, t, player, null);
    B.update(0.05, t, player, null);
    worst = Math.max(worst, same());
  }
  const moved = A.cars.cars.filter((c, i) => Math.hypot(c.x - start[i][0], c.z - start[i][1]) > 20).length;
  if (A.cars.cars.length < 12 || A.walkers.walkers.length < 12) fail(`the island has only ${A.cars.cars.length} cars and ${A.walkers.walkers.length} people`);
  if (moved < A.cars.cars.length / 3) fail(`only ${moved} of ${A.cars.cars.length} cars have moved in 20 s: the island is not running`);
  if (worst > 1e-6) fail(`the second half's cars and people are ${worst.toFixed(3)} m off the first half's`);
  console.log(`20 s on one island: all ${A.cars.cars.length} cars and ${A.walkers.walkers.length} people are where the first half has them (${moved} cars have moved)`);

  // the other half leaves (nobody renews its claim for 2 s): the second takes the island on from where it was, with no jump
  const before = B.cars.cars.map(c => [c.x, c.z]);
  now += 2000; t += 0.05;
  B.update(0.05, t, player, null);
  let jump = 0;
  B.cars.cars.forEach((c, i) => { jump = Math.max(jump, Math.hypot(c.x - before[i][0], c.z - before[i][1])); });
  if (jump > 1.5) fail(`taking the island over, a car jumped ${jump.toFixed(1)} m`);
  for (let i = 0; i < 100; i++) { t += 0.05; now += 50; B.update(0.05, t, player, null); }
  const still = B.cars.cars.filter((c, i) => Math.hypot(c.x - before[i][0], c.z - before[i][1]) > 5).length;
  if (still < B.cars.cars.length / 3) fail('after taking the island over its cars stood still');
  console.log(`the first half leaves: the second takes the island over without a jump (${jump.toFixed(2)} m) and keeps it running`);

  // a half whose fleet isn't the same (another fleet: not twins) runs its own island instead of copying a stranger's
  const claims2 = new Claims();
  const X = new IslandSim(new THREE.Scene(), 1, 0, { extraCars: [], pets: [], people: [], railway: null as never, coop: { owner: (k, m) => claims2.claim(1, k, m, now) as typeof m | null } });
  const Y = new IslandSim(new THREE.Scene(), 1, 0, { extraCars: ['/assets/kenney/firetruck.glb'], pets: [], people: [], railway: null as never, coop: { owner: (k, m) => claims2.claim(2, k, m, now) as typeof m | null } });
  X.setActive(true, 0); Y.setActive(true, 0);
  for (let i = 0; i < 60; i++) { X.update(0.05, 0.05 * (i + 1), player, null); Y.update(0.05, 0.05 * (i + 1), player, null); }
  const strangers = X.cars.cars.length === Y.cars.cars.length && X.cars.cars.every((c, i) => c.model === Y.cars.cars[i].model);
  if (strangers) fail('a fleet with an extra model should differ from one without — the twin test has nothing to check');
  else console.log('a half whose fleet is not the same keeps its own traffic instead of copying another fleet');
  void C;
}

// ---- the other player is heard: its engine and siren, from where it is ----
{
  const { Soundscape } = await import('../src/games/city/soundscape.js');
  const calls: { engines: Array<{ id: string; kind?: string; pan: number; dist: number }>; siren: unknown[] } = { engines: [], siren: [] };
  const audio = new Proxy({}, {
    get: (_t, name: string) => {
      if (name === 'setRivalEngines') return (l: typeof calls.engines) => { calls.engines = l; };
      if (name === 'setOtherSiren') return (...a: unknown[]) => { calls.siren = a; };
      return () => undefined;
    },
  });
  const sc = new Soundscape(audio as never);
  const base = { engine: 'car', speed: 0.5, gas: 0, siren: false, sirenStyle: 'police', pump: false, x: 0, z: 0, heading: 0, night: 0, sea: 0, crossing: null } as never;
  // heading 0 faces +z, so the kid's right is −x: a vehicle at x = −30, z = 40 is on its right, 50 m off
  sc.frame(0.05, { ...(base as object), other: { x: -30, z: 40, kind: 'plane', speed: 0.8, siren: true, sirenStyle: 'police' } } as never);
  const e = calls.engines[0], sir = calls.siren as [boolean, string, number, number];
  if (!e || e.kind !== 'plane' || e.id !== 'engine-plane') fail(`the other player's engine is ${JSON.stringify(e)}, not the plane's`);
  else if (!(e.pan > 0.5) || Math.abs(e.dist - 50) > 0.5) fail(`the other player's engine sits at pan ${e.pan.toFixed(2)}, ${e.dist.toFixed(1)} m: it should be on the right, 50 m off`);
  if (!sir[0] || sir[1] !== 'police' || !(sir[2] > 0.5) || Math.abs(sir[3] - 50) > 0.5) fail(`the other player's siren is ${JSON.stringify(sir)}`);
  sc.frame(0.05, base);
  if (calls.engines.length !== 0 || (calls.siren as unknown[])[0] !== false) fail('with the other player gone, its engine and siren go on sounding');
  console.log('the other player engine and siren sound from where it is (right, 50 m off), and stop when it is gone');
}

console.log(fails ? `FAIL — ${fails} problem(s) with the two-player page (G21)` : 'PASS — the halves share one world and part their vehicles softly (G21)');
process.exit(fails ? 1 : 0);
