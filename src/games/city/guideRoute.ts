// The way there (G2): which street to take next, and where the guide arrow
// points — a small satnav with a memory. The arrow's job is to be believed by
// a four-year-old, so it says one thing at a time and sticks to it:
//  · the best route is worked out once per goal, backwards from it, over the
//    street graph's DIRECTED edges — metres driven, a little more for each
//    turn (few turns beat a zigzag of the same length) and each level
//    crossing — so turning round costs what it really costs;
//  · the kid's street and direction are remembered (the leg): another street
//    must be clearly nearer, and turning round clearly shorter, to change
//    them; on a junction nothing changes until the vehicle is off it;
//  · the arrow shows the NEXT junction's turn only, and only once the vehicle
//    is settled on its street; a turn once shown is never taken back.
// Before, all of it was worked out afresh each frame: two routes of about the
// same length swapped places as the kid drove, 14 m short of a junction the
// arrow already showed the turn after it, and just off the asphalt it pointed
// straight at the goal, through the houses.
import type { StreetGraph } from '../../worlds/streetGraph.js';
import { ISLAND } from '../../worlds/world.js';

/** what a turn costs, in metres of driving (a square one ~15) */
const turnCost = (rad: number): number => (Math.abs(rad) < 0.5 ? 0 : 5 + 10 * Math.abs(rad) / (Math.PI / 2));
/** turning round at a junction / waiting at a level crossing */
const ROUND_COST = 60, CROSSING_COST = 12;
/** turning round in the street: at most this, by how far round the vehicle faces */
const FACE_COST = 45;
/** a change of mind must save at least this much */
const KEEP = 20;
/** a junction's own ground: nothing is decided on it */
const PAD_R = 12, PLAZA_R = 17;
/** the fastest the arrow swings (rad/s) */
const SWING = 2.5;

export const wrapPi = (a: number): number => a - Math.PI * 2 * Math.round(a / (Math.PI * 2));

/** the cost to a goal from every directed edge (2e: a→b, 2e+1: b→a) */
interface Field {
  /** goal points on edges: metres from node a, by edge */
  ends: Map<number, number>;
  /** past the end of d: the cheapest way on, and which edge it takes (−1: none) */
  tail: Float64Array;
  next: Int32Array;
  /** where it was made for */
  x: number;
  z: number;
}

const from = (g: StreetGraph, d: number): number => (d & 1 ? g.edges[d >> 1].b : g.edges[d >> 1].a);
const to = (g: StreetGraph, d: number): number => (d & 1 ? g.edges[d >> 1].a : g.edges[d >> 1].b);
const headingOf = (g: StreetGraph, d: number): number => g.edges[d >> 1].heading + (d & 1 ? Math.PI : 0);
const passing = (g: StreetGraph, a: number, b: number): number =>
  ((a ^ b) === 1 ? ROUND_COST : turnCost(wrapPi(headingOf(g, b) - headingOf(g, a))));

/** the best way to (gx, gz) — island-local — from everywhere */
function fieldTo(g: StreetGraph, gx: number, gz: number): Field {
  const n = g.edges.length * 2;
  const cost = new Float64Array(n).fill(Infinity), tail = new Float64Array(n).fill(Infinity), next = new Int32Array(n).fill(-1);
  const done = new Uint8Array(n), ends = new Map<number, number>();
  // a binary heap of [cost, directed edge]
  const heap: Array<[number, number]> = [];
  const push = (c: number, d: number): void => {
    let i = heap.push([c, d]) - 1;
    while (i > 0) { const p = (i - 1) >> 1; if (heap[p][0] <= heap[i][0]) break; [heap[p], heap[i]] = [heap[i], heap[p]]; i = p; }
  };
  const pop = (): [number, number] => {
    const top = heap[0], last = heap.pop()!;
    if (heap.length) {
      heap[0] = last;
      for (let i = 0; ;) {
        let m = i; const l = 2 * i + 1;
        if (l < heap.length && heap[l][0] < heap[m][0]) m = l;
        if (l + 1 < heap.length && heap[l + 1][0] < heap[m][0]) m = l + 1;
        if (m === i) break;
        [heap[m], heap[i]] = [heap[i], heap[m]]; i = m;
      }
    }
    return top;
  };
  if (gx < -40 || gz < -40 || gx > ISLAND + 40 || gz > ISLAND + 40) {
    // on another island: out over the causeway that leads there
    for (const m of g.nodes) {
      if (!m.mouth) continue;
      for (const eid of m.edges) {
        const d = eid * 2 + (g.edges[eid].b === m.id ? 0 : 1);
        tail[d] = Math.hypot(m.x - gx, m.z - gz);
        cost[d] = tail[d] + g.edges[eid].len;
        push(cost[d], d);
      }
    }
  } else {
    // the streets it stands on (a call on a corner stands on both of them)
    const near = g.nearest(gx, gz);
    if (near) {
      for (const e of g.edges) {
        const a = g.nodes[e.a], s = Math.max(0, Math.min(e.len, (gx - a.x) * e.ux + (gz - a.z) * e.uz));
        if (Math.hypot(gx - a.x - e.ux * s, gz - a.z - e.uz * s) > near.dist + 3) continue;
        ends.set(e.id, s);
        for (const [d, c] of [[e.id * 2, s], [e.id * 2 + 1, e.len - s]]) { cost[d] = c; push(c, d); }
      }
    }
  }
  while (heap.length) {
    const [c, d] = pop();
    if (done[d] || c > cost[d]) continue;
    done[d] = 1;
    const at = from(g, d);
    for (const eid of g.nodes[at].edges) {
      const p = eid * 2 + (g.edges[eid].b === at ? 0 : 1); // (arrives at `at`)
      const t = passing(g, p, d) + c;
      if (t >= tail[p]) continue;
      tail[p] = t; next[p] = d;
      const e = g.edges[eid], all = e.len + e.crossings.length * CROSSING_COST + t;
      if (all < cost[p]) { cost[p] = all; push(all, p); }
    }
  }
  return { ends, tail, next, x: gx, z: gz };
}

export interface GuideView {
  /** world heading the arrow points along */
  bearing: number;
  /** metres of driving left (turns counted in) */
  left: number;
}

export class RouteGuide {
  private g: StreetGraph | null = null;
  private fields = new Map<string, Field>();
  private key = '';
  /** the directed edge being driven, the one to take at its end, both kept */
  private leg = -1;
  private via = -1;
  /** on the junction at the leg's end */
  private onPad = false;
  /** how far the arrow has swung toward the turn (never back), s on the leg */
  private shown = 0;
  private legT = 0;
  private settled = true;
  private direct = false;
  /** facing the other way: it says turn round before anything else */
  private away = false;
  /** the bearing given last: it swings, it never jumps */
  private said: number | null = null;
  /** for the checks and the debug page */
  get state(): { leg: number; via: number; onPad: boolean; direct: boolean } { return { leg: this.leg, via: this.via, onPad: this.onPad, direct: this.direct }; }

  private use(g: StreetGraph): void {
    if (this.g === g) return;
    this.g = g; this.fields.clear(); this.key = ''; this.leg = -1; this.via = -1; this.onPad = false;
  }

  /** the field to a goal: a goal on the move gets a new one as it drives on */
  private field(g: StreetGraph, key: string, x: number, z: number): Field {
    let f = this.fields.get(key);
    if (!f || Math.hypot(f.x - x, f.z - z) > 6) {
      f = fieldTo(g, x, z);
      this.fields.delete(key);
      this.fields.set(key, f);
      if (this.fields.size > 12) this.fields.delete(this.fields.keys().next().value as string);
    }
    return f;
  }

  /** metres from s (measured along d) to the goal, going along d */
  private ahead(g: StreetGraph, f: Field, d: number, s: number): number {
    const e = g.edges[d >> 1], end = f.ends.get(e.id);
    if (end !== undefined) {
      const t = d & 1 ? e.len - end : end;
      // (just past it still counts as there)
      if (t >= s - 4) return Math.max(0, t - s);
    }
    let c = Math.max(0, e.len - s) + f.tail[d];
    for (const x of e.crossings) if ((d & 1 ? e.len - x.s : x.s) > s) c += CROSSING_COST;
    return c;
  }
  private sOn(g: StreetGraph, d: number, x: number, z: number): { s: number; lat: number; dist: number } {
    const e = g.edges[d >> 1], a = g.nodes[from(g, d)], sign = d & 1 ? -1 : 1;
    const ux = e.ux * sign, uz = e.uz * sign;
    const s = (x - a.x) * ux + (z - a.z) * uz, lat = -(x - a.x) * uz + (z - a.z) * ux;
    const over = s < 0 ? -s : s > e.len ? s - e.len : 0;
    return { s, lat, dist: Math.hypot(lat, over) };
  }
  private facing(g: StreetGraph, d: number, heading: number): number {
    return FACE_COST * (1 - Math.cos(headingOf(g, d) - heading)) / 2;
  }
  /** the better way along a street from here */
  private pickDir(g: StreetGraph, f: Field, edge: number, x: number, z: number, heading: number): number {
    const c = [edge * 2, edge * 2 + 1].map(d => this.ahead(g, f, d, this.sOn(g, d, x, z).s) + this.facing(g, d, heading));
    return edge * 2 + (c[1] < c[0] ? 1 : 0);
  }

  /** what driving to a goal costs from here (metres; Infinity: no way) */
  cost(g: StreetGraph, x: number, z: number, heading: number, key: string, gx: number, gz: number): number {
    this.use(g);
    const f = this.field(g, key, gx, gz), here = g.nearest(x, z);
    if (!here) return Math.hypot(gx - x, gz - z);
    const d = this.pickDir(g, f, here.edge.id, x, z, heading);
    return this.ahead(g, f, d, this.sOn(g, d, x, z).s) + this.facing(g, d, heading) + here.dist;
  }

  private setLeg(d: number): void {
    this.leg = d; this.via = -1; this.shown = 0; this.legT = 0; this.settled = false; this.onPad = false;
  }

  /**
   * Where the arrow points, for a road vehicle at (x, z) — all island-local.
   * `key` names the goal: a new one starts a new route.
   */
  update(dt: number, g: StreetGraph, x: number, z: number, heading: number, v: number, key: string, gx: number, gz: number): GuideView {
    const fresh = key !== this.key || g !== this.g || this.said === null;
    const w = this.aim(dt, g, x, z, heading, v, key, gx, gz);
    this.said = fresh ? w.bearing : this.said! + Math.max(-SWING * dt, Math.min(SWING * dt, wrapPi(w.bearing - this.said!)));
    return { bearing: this.said, left: w.left };
  }

  private aim(dt: number, g: StreetGraph, x: number, z: number, heading: number, v: number, key: string, gx: number, gz: number): GuideView {
    this.use(g);
    const straight = Math.atan2(gx - x, gz - z), crow = Math.hypot(gx - x, gz - z);
    const f = this.field(g, key, gx, gz);
    if (key !== this.key) { this.key = key; this.leg = -1; this.direct = false; }
    this.legT += dt;

    // ---- which street, which way ----
    if (this.leg >= 0) {
      const J = g.nodes[to(g, this.leg)], dJ = Math.hypot(J.x - x, J.z - z), R = J.plaza ? PLAZA_R : PAD_R;
      if (this.onPad) {
        if (dJ > R) {
          // off the junction: onto the street planned, or another one
          this.onPad = false;
          let best = -1, bd = Infinity;
          for (const eid of J.edges) {
            const d = eid * 2 + (g.edges[eid].a === J.id ? 0 : 1), p = this.sOn(g, d, x, z);
            if (p.dist < bd) { bd = p.dist; best = d; }
          }
          if (best >= 0 && best === this.via) this.setLeg(best);
          else if (best >= 0 && best >> 1 !== this.leg >> 1) this.setLeg(this.pickDir(g, f, best >> 1, x, z, heading));
          // (back out onto the street it came in by: the same turn still shows)
        }
      } else if (dJ < R && !J.mouth) this.onPad = true;
      else {
        const mine = this.sOn(g, this.leg, x, z), near = g.nearest(x, z);
        if (near && near.edge.id !== this.leg >> 1 && near.dist + 3 < mine.dist) this.setLeg(this.pickDir(g, f, near.edge.id, x, z, heading));
        else {
          // turning round: only when it is clearly shorter
          const back = this.leg ^ 1, on = this.ahead(g, f, this.leg, mine.s) + this.facing(g, this.leg, heading);
          const other = this.ahead(g, f, back, g.edges[this.leg >> 1].len - mine.s) + this.facing(g, back, heading);
          if (other + KEEP < on) this.setLeg(back);
        }
      }
    }
    if (this.leg < 0) {
      const near = g.nearest(x, z);
      if (!near) return { bearing: straight, left: crow };
      this.setLeg(this.pickDir(g, f, near.edge.id, x, z, heading));
      this.settled = true;
    }
    const leg = this.leg, e = g.edges[leg >> 1], hLeg = headingOf(g, leg), p = this.sOn(g, leg, x, z);
    const left = this.ahead(g, f, leg, p.s);
    // is the goal on this street, ahead?
    const end = f.ends.get(e.id), here = end !== undefined && (leg & 1 ? e.len - end : end) >= p.s - 4;

    // ---- which street next (kept unless another is clearly better: a goal on the move) ----
    if (!this.onPad || this.via < 0) {
      const best = here ? -1 : f.next[leg];
      if (this.via < 0 || best < 0) this.via = best;
      else if (best !== this.via) {
        const ec = f.ends.get(this.via >> 1), len = g.edges[this.via >> 1].len;
        const mine = passing(g, leg, this.via) + (ec !== undefined ? (this.via & 1 ? len - ec : ec) : len + f.tail[this.via]);
        if (f.tail[leg] + KEEP * 1.5 < mine) { this.via = best; this.shown = 0; }
      }
    }

    // ---- beside the goal: straight at it ----
    // (only once the way there is as good as straight: across a block it
    // would point through the houses)
    if (this.direct) this.direct = crow < 60 && left < Math.max(45, crow * 1.8);
    else this.direct = crow < 14 || (crow < 45 && left < crow * 1.15 + 4) || (crow < 28 && left < 34);
    if (this.direct) return { bearing: straight, left };

    // ---- along the street, swinging early toward the turn ----
    // (parallel to it from wherever on the carriageway; off it, toward it: a
    // step to the right is a heading that shrinks)
    const lat = Math.max(-5, Math.min(5, p.lat)), reach = Math.max(18, Math.min(30, Math.abs(v) * 2));
    const base = hLeg - Math.atan2(lat - p.lat, reach);
    if (!this.settled) this.settled = this.legT > 0.6 && Math.abs(wrapPi(heading - hLeg)) < 0.6;
    // (just past a junction the wrong way, the turn waiting there would point
    // sideways at the houses: back first)
    const along = Math.cos(heading - hLeg);
    this.away = !this.onPad && along < (this.away ? 0.2 : -0.3);
    if (this.away) this.shown = 0;
    if (this.via < 0 || this.away) return { bearing: base, left };
    const turn = wrapPi(headingOf(g, this.via) - hLeg);
    const J = g.nodes[to(g, leg)], D = Math.max(0, e.len - p.s), bend = J.edges.length === 2 || Math.abs(turn) < 0.5;
    // a turn shows from about 4 s of driving before the junction (never under
    // 60 m), eased in over 25 m, three quarters of the way; a bend, where
    // there is nothing to choose, only just before
    const look = bend ? 20 : Math.max(60, Math.abs(v) * 4), R = J.plaza ? PLAZA_R : PAD_R;
    if (this.onPad) this.shown = 1;
    else if (this.settled || D < 20) {
      const w = 0.75 * Math.max(0, Math.min(1, (look + 25 - D) / 25));
      this.shown = Math.max(this.shown, w, D < R + 8 ? 0.75 + 0.25 * (1 - (D - R) / 8) : 0);
    }
    this.shown = Math.min(1, this.shown);
    return { bearing: hLeg + wrapPi(base - hLeg) * (1 - this.shown) + turn * this.shown, left };
  }
}

/** which of several goals the guide aims at: the cheapest — and then the same
 * one until it's done or another is clearly better (under 60 % of the way and
 * 50 m less). Picked afresh each frame, two calls about as far away took turns
 * as the kid drove, and the arrow swung from one to the other. */
export class StickyGoal<T> {
  current: T | null = null;
  private wait = 0;
  pick(dt: number, items: readonly T[], cost: (t: T) => number): T | null {
    if (this.current !== null && !items.includes(this.current)) this.current = null;
    this.wait -= dt;
    if (!items.length) return null;
    if (this.current !== null && this.wait > 0) return this.current;
    this.wait = 0.5;
    let best: T | null = null, bc = Infinity;
    for (const t of items) { const c = cost(t); if (best === null || c < bc) { bc = c; best = t; } }
    if (this.current === null) this.current = best;
    else if (best !== this.current) {
      const cc = cost(this.current);
      if (bc < cc * 0.6 && cc - bc > 50) this.current = best;
    }
    return this.current;
  }
}
