// A causeway deck's geometry (R29): across the strait along the raised-span
// profile (boats sail under the middle) — 4 m slab pieces tilted to the
// local slope, parapets, piers down into the water. The avenue deck carries
// lane dashes; the railway deck carries timber, sleepers and two rails.
// Baked whole by the game's causeway layer (causeways.ts), city-local: it
// used to live in the one chunk holding its shore point, so it only existed
// while that chunk was in view and popped in at the last moment.
import * as THREE from 'three';
import type { Baked } from '../engine/baked.js';
import { deckProfile, type Span } from './causeway.js';
import { DECK_LAP } from './deckDims.js';

/** the kit road's own section, carried on over the deck (R35): kerb bands
 * 5.6 – 7 m out, gutters 4.2 – 5.6 m, the centre line */
export const DECK_ROAD = { asphalt: 0x666b80, gutter: 0x515566, kerb: 0xbdc6ee, line: 0x8e95b3 };
const CURB = 0xcfc9ba;
const CAP = 0x9a948a;

/** a box `w` wide and `h` tall over a stretch `l` long (+z) climbing `rise`
 * along it, its ends upright: laid end to end the pieces follow a ramp
 * without a gap or an overlap, and layers of any thickness keep their
 * distance (tilted boxes closed up on the ramps: R42) */
export function rampBox(w: number, h: number, l: number, rise: number): THREE.BufferGeometry {
  const g = new THREE.BoxGeometry(w, h, l);
  const p = g.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < p.count; i++) p.setY(i, p.getY(i) + (p.getZ(i) / l) * rise);
  g.computeVertexNormals();
  return g;
}

export function bakeCausewayDeck(B: Baked, span: Span): void {
  const start = span.from - DECK_LAP, end = span.to + DECK_LAP;
  const len = span.to - span.from;
  const road = span.kind === 'road';
  const v = span.side === 's';
  const put = (w: number, h: number, t0: number, t1: number, color: number, across: number, lift: number): void => {
    const y0 = deckProfile(t0 - span.from, len), y1 = deckProfile(t1 - span.from, len);
    const g = rampBox(w, h, t1 - t0, y1 - y0);
    if (!v) g.rotateY(Math.PI / 2);
    const y = (y0 + y1) / 2 + lift, along = (t0 + t1) / 2;
    if (v) g.translate(span.at + across, y, along);
    else g.translate(along, y, span.at + across);
    B.add(g, color);
  };
  const STEP = 4;
  for (let t = start; t < end; t += STEP) {
    const t1 = Math.min(end, t + STEP);
    if (road) {
      // (level with the avenue's road tiles, which stop where the deck
      // starts: asphalt 0.135, gutter and line 0.14, kerb 0.18 — clear of the
      // island's grass slab (0.10) it overlaps for 2 m there: R42)
      put(14.8, 0.7, t, t1, DECK_ROAD.asphalt, 0, -0.215);
      for (const side of [-1, 1]) {
        put(1.4, 0.1, t, t1, DECK_ROAD.gutter, side * 4.9, 0.09);
        put(1.4, 0.1, t, t1, DECK_ROAD.kerb, side * 6.3, 0.13);
        put(0.4, 0.55, t, t1, CURB, side * 7.2, 0.375);
        put(0.55, 0.12, t, t1, CAP, side * 7.2, 0.71);
      }
      put(0.28, 0.1, t, t1, DECK_ROAD.line, 0, 0.09);
    } else {
      // (the timber's top 0.11 at the shore: 1 cm over the grass slab, R42)
      put(4.6, 0.5, t, t1, 0x8a6a4a, 0, -0.14);
      for (const side of [-1, 1]) {
        put(0.3, 0.45, t, t1, CURB, side * 2.25, 0.3);
        put(0.12, 0.12, t, t1, 0x8d939e, side * 0.72, 0.3);
      }
      for (let q = t + 0.5; q < t1; q += 1.2) put(2.2, 0.1, q, q + 0.35, 0x6e5238, 0, 0.16);
    }
  }
  // piers: pairs of posts from the water up under the deck
  const half = road ? 7 : 2.1;
  for (let t = start + 6; t < end - 2; t += 12) {
    const y = deckProfile(t - span.from, len);
    const hgt = y + 1.6;
    for (const side of [-1, 1]) {
      const [x, z] = v ? [span.at + side * half, t] : [t, span.at + side * half];
      B.box(0.7, hgt, 0.7, 0x8a6a4a, x, y - 0.6 - hgt / 2, z);
    }
    // a cross beam under the raised part
    if (y > 1.5) {
      if (v) B.box(half * 2 + 0.7, 0.4, 0.6, 0x7a5c40, span.at, y - 0.75, t);
      else B.box(0.6, 0.4, half * 2 + 0.7, 0x7a5c40, t, y - 0.75, span.at);
    }
  }
}
