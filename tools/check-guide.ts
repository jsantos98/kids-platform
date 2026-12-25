// G2 check: the guide arrow is steady and shows the way (guideRoute.ts).
// A child drives the islands' streets with nothing but the arrow — along the
// lane, wobbling, and at each junction into the street nearest to where the
// arrow points — to calls on the corners (three at once, as in the game), to
// places in the lanes and after a getaway car, and it fails when
//  · the arrow is restless: it jumps (over 20° in a frame), swings over 40°
//    more than 2.5 times a minute (a turn shown is one), or takes a swing back
//    within 3 s more than once in seven minutes;
//  · a goal is swapped for another before it is reached, for no good reason;
//  · the drive is longer than the shortest one could have been (over 1.15×
//    for all of them together, 1.6× + 60 m for one);
//  · the child never gets there, wrong turns (one junction in five) and all.
//   npx tsx tools/check-guide.ts [seed]    (no seed: three seeds, side by side)
import './headless-dom.js';
import { spawn } from 'node:child_process';
import { setCityBase } from '../src/worlds/cityGrid.js';
import { graphFor, type StreetGraph } from '../src/worlds/streetGraph.js';
import { rng } from '../src/engine/rng.js';
import { RouteGuide, StickyGoal, wrapPi } from '../src/games/city/guideRoute.js';

const arg = process.argv.slice(2).find(a => !a.startsWith('--'));
if (!arg) {
  const codes = await Promise.all([7, 4242, 2024].map(s => new Promise<number>(done => {
    const p = spawn(process.execPath, [...process.execArgv, process.argv[1], String(s), ...process.argv.slice(2)], { stdio: ['ignore', 'pipe', 'inherit'] });
    let out = '';
    p.stdout.on('data', d => { out += d; });
    p.on('close', c => { process.stdout.write(out); done(c ?? 1); });
  })));
  const bad = codes.filter(c => c !== 0).length;
  console.log(bad ? `guide: FAIL on ${bad} seed(s) (G2)` : 'guide: PASS — the arrow keeps to one goal and one way, and the way is a short one (G2)');
  process.exit(bad ? 1 : 0);
}
const seed = Number(arg);
setCityBase(seed);
const TRACE = process.argv.includes('--trace');
let fails = 0;
const fail = (m: string): void => { fails++; if (fails < 25) console.log(`  FAIL seed ${seed} ${m}`); };
const DT = 1 / 30, DEG = 180 / Math.PI;

interface P { x: number; z: number }
/** a way of guiding: where the arrow should point (null: no goal) */
export interface Guide { (dt: number, g: StreetGraph, x: number, z: number, h: number, v: number, goals: Array<P & { id: string }>): { bearing: number; id: string } | null }
const mine = (): Guide => {
  const guide = new RouteGuide(), sticky = new StickyGoal<P & { id: string }>();
  return (dt, g, x, z, h, v, goals) => {
    const t = sticky.pick(dt, goals, o => guide.cost(g, x, z, h, o.id, o.x, o.z));
    return t && { bearing: guide.update(dt, g, x, z, h, v, t.id, t.x, t.z).bearing, id: t.id };
  };
};
// (?--old=path: another guide to measure against, exporting make(): Guide)
const oldArg = process.argv.find(a => a.startsWith('--old='))?.slice(6);
const make: () => Guide = oldArg ? ((await import(oldArg)) as { make: () => Guide }).make : mine;

/** the shortest drive from a pose to within reach of a point: metres */
function shortest(g: StreetGraph, x: number, z: number, t: P): number {
  const near = g.nearest(x, z)!, end = g.nearest(t.x, t.z)!;
  if (near.edge === end.edge) return Math.abs(near.s - end.s);
  const len = (p: number[]): number => p.slice(1).reduce((s, n, i) => s + Math.hypot(g.nodes[n].x - g.nodes[p[i]].x, g.nodes[n].z - g.nodes[p[i]].z), 0);
  let best = Infinity;
  for (const [a, ca] of [[near.edge.a, near.s], [near.edge.b, near.edge.len - near.s]])
    for (const [b, cb] of [[end.edge.a, end.s], [end.edge.b, end.edge.len - end.s]]) {
      const p = g.route(a, b);
      if (p) best = Math.min(best, ca + cb + len(p));
    }
  return best;
}

const tot = { swings: 0, trips: 0, driven: 0, best: 0, flips: 0, backs: 0, swaps: 0, time: 0, lost: 0 };

/** drive from goal to goal: `goals()` keeps the list, `wrong` is how often a
 * junction is taken any other way than the arrow's */
function drive(name: string, g: StreetGraph, r: () => number, speed: number, wrong: number, trips: number, spawnGoals: (x: number, z: number, have: Array<P & { id: string }>) => void, move?: (goals: Array<P & { id: string }>, dt: number) => void, reach = 13): void {
  const guide = make(), goals: Array<P & { id: string }> = [];
  const starts = g.edges.filter(e => e.len > 60 && !g.nodes[e.a].mouth && !g.nodes[e.b].mouth);
  let e = starts[(r() * starts.length) | 0], dir = r() < 0.5 ? 1 : -1;
  const p0 = g.sample(e, e.len / 2, 3.5 * dir);
  let x = p0.x, z = p0.z, h = e.heading + (dir > 0 ? 0 : Math.PI), v = speed, shownAt = h, back = 0, wob = r() * 9;
  let chosen: typeof e | null = null, chosenDir = 1, passed = -1, wentWrong = -9, uturn = -9;
  for (let trip = 0; trip < trips; trip++) {
    spawnGoals(x, z, goals);
    let id = '', t = 0, driven = 0, best = 0, was: number | null = null, newGoal = 0;
    const swings: Array<{ t: number; by: number }> = [];
    let drift = 0;
    for (; t < 400; t += DT) {
      move?.(goals, DT);
      const a = guide(DT, g, x, z, h, v, goals);
      if (!a) break;
      const goal = goals.find(o => o.id === a.id)!;
      if (a.id !== id) {
        if (id) { tot.swaps++; if (!move && wrong === 0) fail(`${name} trip ${trip}: swapped goals ${t.toFixed(0)} s in, ${Math.hypot(goal.x - x, goal.z - z).toFixed(0)} m from the new one`); }
        id = a.id; best = driven + shortest(g, x, z, goal); newGoal = t;
      }
      // the arrow as drawn: eased onto its bearing
      shownAt = wrapPi(shownAt + Math.max(-3.2 * DT, Math.min(3.2 * DT, wrapPi(a.bearing - shownAt) * Math.min(1, DT * 6))));
      // a swing: the bearing asked for turning > 40° within half a second
      if (was !== null) {
        const dd = wrapPi(a.bearing - was);
        drift = drift * Math.exp(-DT / 0.35) + dd;
        if (Math.abs(drift) > 40 / DEG && t - newGoal > 0.5) {
          // (excused: a wrong turn being put right, turning round)
          if (t - wentWrong > 5 && t - uturn > 4 && Math.hypot(goal.x - x, goal.z - z) > 30 && Math.abs(dd) > 0.35) {
            tot.flips++;
            if (TRACE) console.log(`    flip ${name} trip ${trip} t=${t.toFixed(1)} (${x.toFixed(0)},${z.toFixed(0)}) by ${(dd * DEG).toFixed(0)}°, goal ${Math.hypot(goal.x - x, goal.z - z).toFixed(0)} m`);
          }
          const last = swings[swings.length - 1];
          if (last && t - last.t < 3 && Math.sign(last.by) !== Math.sign(drift) && t - wentWrong > 5 && t - uturn > 4) {
            tot.backs++;
            if (TRACE) console.log(`    back ${name} trip ${trip} t=${t.toFixed(1)} (${x.toFixed(0)},${z.toFixed(0)}) ${(drift * DEG).toFixed(0)}°, goal ${Math.hypot(goal.x - x, goal.z - z).toFixed(0)} m`);
          }
          tot.swings++;
          swings.push({ t, by: drift });
          drift = 0;
        }
      }
      was = a.bearing;
      if (Math.hypot(goal.x - x, goal.z - z) < reach) { goals.splice(goals.indexOf(goal), 1); break; }

      // (a goal just reached: they have stood there, and see where the next one is)
      if (t < 1.2) { v = 0; chosen = null; continue; }

      // ---- the child: along the lane; at the junction, where the arrow points ----
      const n = g.nodes[dir > 0 ? e.b : e.a], dn = Math.hypot(n.x - x, n.z - z);
      if (!chosen && dn < 13 && n.id !== passed) {
        const on = n.edges.map(i => g.edges[i]); // (back the way it came too, if that is where the arrow points)
        const out = (q: typeof e): number => q.heading + (q.a === n.id ? 0 : Math.PI);
        const ok = on.filter(q => !g.nodes[q.a].mouth && !g.nodes[q.b].mouth);
        const list = ok.length ? ok : on;
        list.sort((p, q) => Math.abs(wrapPi(out(p) - shownAt)) - Math.abs(wrapPi(out(q) - shownAt)));
        chosen = list[0];
        if (r() < wrong && list.length > 1) { chosen = list[1 + ((r() * (list.length - 1)) | 0)]; wentWrong = t; }
        chosenDir = chosen.a === n.id ? 1 : -1;
      }
      if (chosen && dn < (n.plaza ? 9 : 7)) { passed = n.id; e = chosen; dir = chosenDir; chosen = null; }
      if (passed >= 0 && Math.hypot(g.nodes[passed].x - x, g.nodes[passed].z - z) > 16) passed = -1;
      // (pointing back for a good second: turn round in the street)
      back = Math.abs(wrapPi(shownAt - h)) > 2.3 ? back + DT : 0;
      if (back > 0.8 && passed < 0 && !chosen) { dir = -dir; back = 0; uturn = t; }
      wob += DT;
      const A = g.nodes[e.a], s = (x - A.x) * e.ux + (z - A.z) * e.uz;
      const q = g.sample(e, s + dir * 9, (3.5 + 2.2 * Math.sin(wob * 0.9)) * dir);
      const want = wrapPi(Math.atan2(q.x - x, q.z - z) - h);
      v += Math.max(-6 * DT, Math.min(4 * DT, (Math.abs(want) > 0.5 || chosen ? speed * 0.55 : speed) - v));
      h = wrapPi(h + Math.max(-1.6 * DT, Math.min(1.6 * DT, want * 5 * DT)));
      x += Math.sin(h) * v * DT; z += Math.cos(h) * v * DT; driven += v * DT;
    }
    tot.trips++; tot.time += t;
    if (t >= 400) { tot.lost++; fail(`${name} trip ${trip}: not there after 400 s`); goals.length = 0; continue; }
    if (!move && wrong === 0) {
      tot.driven += driven; tot.best += best;
      if (driven > best * 1.6 + 60) fail(`${name} trip ${trip}: drove ${driven.toFixed(0)} m, the shortest was ${best.toFixed(0)}`);
    }
  }
}

const islands: Array<[number, number]> = [[1, 0], [1, 1]];
for (const [bx, by] of islands) {
  const g = graphFor(bx, by), r = rng(seed * 13 + bx * 7 + by);
  const corners = g.nodes.filter(n => !n.mouth && n.edges.length >= 3 && Math.hypot(n.x - 672, n.z - 672) < 520);
  let k = 0;
  // calls: on a corner between two arms, 7.8 m from both streets
  const calls = (x: number, z: number, have: Array<P & { id: string }>): void => {
    while (have.length < 3) {
      const n = corners[(r() * corners.length) | 0], d = Math.hypot(n.x - x, n.z - z);
      if (d < 100 || d > 420 || have.some(o => Math.hypot(o.x - n.x, o.z - n.z) < 30)) continue;
      const hs = n.edges.map(i => g.edges[i].heading + (g.edges[i].a === n.id ? 0 : Math.PI)).map(a => (a + Math.PI * 4) % (Math.PI * 2)).sort((a, b) => a - b);
      const i = (r() * hs.length) | 0, gap = (hs[(i + 1) % hs.length] - hs[i] + Math.PI * 2) % (Math.PI * 2) || Math.PI * 2, mid = hs[i] + gap / 2;
      const out = Math.min(16, 7.8 / Math.max(0.35, Math.sin(Math.min(gap, Math.PI) / 2)));
      have.push({ id: `c${k++}`, x: n.x + Math.sin(mid) * out, z: n.z + Math.cos(mid) * out });
    }
  };
  // a place: in a lane, mid-block
  const lanes = g.edges.filter(e => e.len > 50 && !g.nodes[e.a].mouth && !g.nodes[e.b].mouth);
  const place = (x: number, z: number, have: Array<P & { id: string }>): void => {
    while (!have.length) {
      const e = lanes[(r() * lanes.length) | 0], p = g.sample(e, e.len * (0.4 + 0.2 * r()), r() < 0.5 ? 3.5 : -3.5), d = Math.hypot(p.x - x, p.z - z);
      if (d > 180 && d < 700) have.push({ id: `p${k++}`, ...p });
    }
  };
  drive('calls', g, r, 9.5, 0, 40, calls);
  drive('calls, slow', g, r, 6, 0, 20, calls);
  drive('places', g, r, 12.5, 0, 40, place);
  drive('calls, wrong turns', g, r, 9.5, 0.2, 25, calls);
  drive('places, wrong turns', g, r, 12.5, 0.2, 25, place);
  // a getaway car: along the lanes, any way at a junction
  let ge = lanes[0], gd = 1, gs = 20;
  drive('getaway car', g, r, 12.5, 0, 12, (x, z, have) => { if (!have.length) { place(x, z, have); const n = g.nearest(have[0].x, have[0].z)!; ge = n.edge; gs = n.s; gd = 1; } }, (have, dt) => {
    gs += 7 * dt;
    if (gs > ge.len) {
      gs -= ge.len;
      const n = g.nodes[gd > 0 ? ge.b : ge.a], on = n.edges.map(i => g.edges[i]).filter(e => e !== ge && !g.nodes[e.a].mouth && !g.nodes[e.b].mouth);
      if (on.length) ge = on[(r() * on.length) | 0];
      gd = ge.a === n.id ? 1 : -1;
    }
    for (const o of have) Object.assign(o, g.sample(ge, gd > 0 ? gs : ge.len - gs, 3.5 * gd));
  });
}
const min = tot.time / 60, ratio = tot.driven / tot.best;
console.log(`seed ${seed}: ${tot.trips} drives, ${min.toFixed(0)} min: ${tot.driven.toFixed(0)} m driven where the shortest is ${tot.best.toFixed(0)} (${ratio.toFixed(2)}×), swings ${(tot.swings / min).toFixed(2)} a minute, jumps ${(tot.flips / min).toFixed(2)} a minute, swings taken back ${(tot.backs / min).toFixed(2)} a minute, goals swapped ${tot.swaps}, lost ${tot.lost}`);
if (ratio > 1.15) fail(`the drives are ${ratio.toFixed(2)}× the shortest`);
if (tot.flips > 0) fail(`the arrow jumps ${(tot.flips / min).toFixed(2)} times a minute`);
if (tot.swings / min > 2.5) fail(`the arrow swings ${(tot.swings / min).toFixed(2)} times a minute`);
if (tot.backs / min > 0.15) fail(`the arrow takes a swing back ${(tot.backs / min).toFixed(2)} times a minute`);
console.log(fails ? `  seed ${seed}: FAIL (${fails})` : `  seed ${seed}: PASS`);
process.exit(fails ? 1 : 0);
