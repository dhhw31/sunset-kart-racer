// Sunset Coast circuit: a closed loop of road segments with curves, hills,
// roadside scenery and item-box rows. Everything is procedural and seeded so
// screenshot scenes render identically on every load.

export const SEG_LEN = 200;          // world units per segment
export const ROAD_HALF = 2000;       // half the road width in world units
export const RUMBLE = 3;             // segments per colour band

// Small deterministic PRNG (mulberry32) so scenery placement is stable.
export function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const easeIn = (a, b, t) => a + (b - a) * t * t;
const easeInOut = (a, b, t) => a + (b - a) * (-Math.cos(t * Math.PI) / 2 + 0.5);

export function buildTrack(seed = 1) {
  const rand = rng(seed * 7919 + 13);
  const segments = [];
  let lastY = 0;

  const lastSeg = () => segments[segments.length - 1];
  function addSegment(curve, y) {
    const n = segments.length;
    segments.push({
      index: n,
      curve,
      p1: { y: lastY, z: n * SEG_LEN },
      p2: { y, z: (n + 1) * SEG_LEN },
      band: Math.floor(n / RUMBLE) % 2,
      sprites: [],
      items: [],
      fog: 0,
      clip: 0,
      looped: false,
    });
    lastY = y;
  }
  function addRoad(enter, hold, leave, curve, dy) {
    const startY = lastY;
    const endY = startY + dy * SEG_LEN;
    const total = enter + hold + leave;
    for (let n = 0; n < enter; n++) addSegment(easeIn(0, curve, n / enter), easeInOut(startY, endY, n / total));
    for (let n = 0; n < hold; n++) addSegment(curve, easeInOut(startY, endY, (enter + n) / total));
    for (let n = 0; n < leave; n++) addSegment(easeInOut(curve, 0, n / leave), easeInOut(startY, endY, (enter + hold + n) / total));
  }

  // The lap: start straight past the gantry, a sweeping right along the sea,
  // a climbing left hairpin by the lighthouse, a fast downhill S, then the
  // long home straight back to the line. Hills sum back to zero.
  addRoad(10, 14, 10, 0, 0);        // start / finish straight
  addRoad(12, 16, 12, 2.2, 6);      // seaside sweeper, gentle climb
  addRoad(8, 10, 8, 0, 4);
  addRoad(14, 18, 14, -3.4, 10);    // lighthouse hairpin (left)
  addRoad(10, 12, 10, 1.6, -8);     // downhill right
  addRoad(12, 14, 12, -2.4, -6);    // S-bend left
  addRoad(10, 10, 10, 2.8, 2);      // S-bend right
  addRoad(8, 12, 8, 0, -4);
  addRoad(14, 20, 14, -1.8, -4);    // long final curve onto the straight

  const trackLength = segments.length * SEG_LEN;

  // --- scenery -------------------------------------------------------------
  const put = (i, type, offset, scale = 1) => {
    const seg = segments[((i % segments.length) + segments.length) % segments.length];
    seg.sprites.push({ type, offset, scale });
  };

  put(3, 'gantry', 0, 1);                       // start gantry over the line
  put(96, 'arch', 0, 1);                        // "Sunset Coast" arch mid-lap
  put(196, 'arch', 0, 1);
  put(86, 'lighthouse', -3.9, 0.72);            // inside the hairpin
  put(150, 'lighthouse', 3.1, 0.8);

  for (let i = 6; i < segments.length; i += 2) {
    const r = rand();
    const side = rand() < 0.5 ? -1 : 1;
    if (r < 0.34) put(i, 'palm', side * (1.7 + rand() * 1.6), 0.85 + rand() * 0.7);
    else if (r < 0.46) put(i, 'rock', side * (1.5 + rand() * 1.8), 0.7 + rand() * 0.9);
    else if (r < 0.56) put(i, 'umbrella', side * (1.8 + rand() * 1.4), 0.8 + rand() * 0.5);
    else if (r < 0.64) put(i, 'billboard', side * 2.3, 1);
    else if (r < 0.72) put(i, 'flag', side * 1.35, 1);
    if (rand() < 0.3) put(i + 1, 'palm', -side * (2.0 + rand() * 2.2), 0.7 + rand() * 0.8);
  }
  // Flags line the home straight.
  for (let i = 0; i < 26; i += 4) { put(i, 'flag', -1.3, 1); put(i, 'flag', 1.3, 1); }

  // --- item boxes ----------------------------------------------------------
  const itemRows = [34, 62, 92, 124, 156, 188, 222, 252];
  for (const i of itemRows) {
    if (i >= segments.length) continue;
    for (const off of [-0.55, 0, 0.55]) segments[i].items.push({ offset: off, taken: false, respawn: 0 });
  }

  // --- minimap outline: integrate heading from the curve of each segment ---
  const points = [];
  let hx = 0, hy = 0, heading = -Math.PI / 2;
  // scale curvature so the integrated outline turns a full loop and closes
  const curveSum = segments.reduce((a, seg) => a + seg.curve, 0);
  const turnScale = curveSum !== 0 ? (-2 * Math.PI) / curveSum : 0.01;
  for (const seg of segments) {
    heading += seg.curve * turnScale;
    hx += Math.cos(heading); hy += Math.sin(heading);
    points.push({ x: hx, y: hy });
  }
  const xs = points.map((p) => p.x), ys = points.map((p) => p.y);
  const minX = Math.min(...xs), maxX = Math.max(...xs);
  const minY = Math.min(...ys), maxY = Math.max(...ys);
  const span = Math.max(maxX - minX, maxY - minY) || 1;
  const outline = points.map((p) => ({
    x: (p.x - minX) / span, y: (p.y - minY) / span,
    w: (maxX - minX) / span, h: (maxY - minY) / span,
  }));

  return { segments, trackLength, outline, itemRows };
}

export function segmentAt(track, z) {
  const n = track.segments.length;
  const idx = Math.floor(z / SEG_LEN) % n;
  return track.segments[(idx + n) % n];
}
