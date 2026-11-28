// "Why Are Planes White?" — 40 s story short (1200 frames @ 30 fps)
// Three beats: dark-plane problem → white reflects heat → damage inspection reveal.
// Camera grammar from bridge: continuous push-ins, smootherstep glides 18-30 f,
// cuts on big reframes, impact kicks decay over 7 f, no hand-held float.
export const FPS = 30;
export const TOTAL = 1200;

export type V3 = [number, number, number];
export const clamp01 = (x: number) => Math.max(0, Math.min(1, x));
export const smooth = (x: number) => { const u = clamp01(x); return u * u * (3 - 2 * u); };
export const easeOut = (u: number) => 1 - (1 - clamp01(u)) ** 4;

// Stubs kept for world.ts / cast.ts compatibility with the bridge template
export const D0 = 0.0;    // ground y = 0 (tarmac)
export const HALF = 0;
export const FILES: number[] = [];
export const ROW_GAP = 0;
export const COUNT = 0;
export const PARK: V3 = [0, 0, 0];
export const SNAP = 9999;
export const DROP0 = 9999;
export const DROP1 = 9999;
export const DROP_H = 0;
export const ANCHOR: V3 = [0, 0, 0];
export type BridgeState = { bounce: number; drop: number; snap: number; collapsed: boolean };
export const bridgeState = (_id: number, _t: number): BridgeState => ({ bounce: 0, drop: 0, snap: 0, collapsed: false });
export const front = (_tau: number) => 0;
export const marchPhase = (_tau: number) => 0;
export const stomp = (_tau: number) => 1;
export const deckY = (_z: number, _b: BridgeState) => D0;
export const shapeZ = (_z: number) => 0;
export const dropW = (_z: number) => 0;
export const dropU = (_tau: number) => 0;

// Ground level
export const GND = 0.0;
export const EYE = 1.65; // standing crew member eye height

// ---------------- shots ----------------
export type Light = "day" | "golden";
export type Crowd = "ground" | "cabin" | "none";
export type ShotDef = { id: number; a: number; b: number; light: Light; crowd: Crowd; tau: (t: number) => number; towns?: boolean };

export const SHOTS: ShotDef[] = [
  { id: 1, a: 0,    b: 150,  light: "day",    crowd: "ground", tau: (t) => t },  // Hook: tarmac wide, dark planes baking
  { id: 2, a: 150,  b: 280,  light: "day",    crowd: "ground", tau: (t) => t },  // 1950s apron, dark sleek livery
  { id: 3, a: 280,  b: 400,  light: "day",    crowd: "none",   tau: (t) => t },  // Rivet CU → heat stress
  { id: 4, a: 400,  b: 520,  light: "day",    crowd: "none",   tau: (t) => t },  // White plane reveal, sun bouncing
  { id: 5, a: 520,  b: 650,  light: "day",    crowd: "ground", tau: (t) => t },  // Deadpan: "second trick"
  { id: 6, a: 650,  b: 800,  light: "day",    crowd: "ground", tau: (t) => t },  // Walk-around, crack spotted
  { id: 7, a: 800,  b: 940,  light: "golden", crowd: "ground", tau: (t) => t },  // Industry agreement, golden fleet
  { id: 8, a: 940,  b: TOTAL, light: "golden", crowd: "none",  tau: (t) => t },  // Callback: all planes white, crane out
];

export const XFADE: Record<number, number> = { 4: 8, 7: 10, 8: 10 };
export const FLASH_AT = 150;

export const shotAt = (f: number) => SHOTS.find((s) => f >= s.a && f < s.b) ?? SHOTS[SHOTS.length - 1];
export const layersAt = (f: number): { id: number; alpha: number }[] => {
  for (const s of SHOTS) {
    const x = XFADE[s.id];
    if (x && f >= s.a - x / 2 && f < s.a + x / 2)
      return [{ id: s.id - 1, alpha: 1 }, { id: s.id, alpha: (f - (s.a - x / 2) + 1) / (x + 1) }];
  }
  return [{ id: shotAt(f).id, alpha: 1 }];
};

// ---------------- camera ----------------
export type Cam = { pos: V3; look: V3; fov: number; roll: number };
type Shot = Partial<Cam> & { pos: V3; look: V3 };
type Key = { f: number; dur?: number; cut?: boolean; s: (f: number) => Shot };

export const glide = (u: number) => { const x = clamp01(u); return x * x * x * (x * (6 * x - 15) + 10); };
const mix = (a: Cam, b: Cam, k: number): Cam => ({
  pos: a.pos.map((v, i) => v + (b.pos[i] - v) * k) as V3,
  look: a.look.map((v, i) => v + (b.look[i] - v) * k) as V3,
  fov: a.fov + (b.fov - a.fov) * k,
  roll: a.roll + (b.roll - a.roll) * k,
});
const full = (c: Shot): Cam => ({ fov: 40, roll: 0, ...c });
const run = (keys: Key[], f: number) => {
  let cur = full(keys[0].s(f));
  for (let i = 1; i < keys.length; i++) {
    const k = keys[i];
    if (f < k.f) break;
    cur = k.cut ? full(k.s(f)) : mix(cur, full(k.s(f)), glide((f - k.f) / (k.dur ?? 24)));
  }
  return cur;
};
const pushK = (f: number, f0: number, rate: number, punch = 0, n = 35) => {
  const x = Math.max(0, f - f0);
  let s = rate * x;
  if (punch > rate) for (let i = 0; i < Math.min(x, n); i++) s += (punch - rate) * Math.max(0, Math.min(1, (i + 0.5) / 8, (n - i - 0.5) / 8));
  return Math.exp(-s);
};
const dolly = (pos: V3, look: V3, k: number, rest: Partial<Cam> = {}): Shot =>
  ({ pos: [look[0] + (pos[0] - look[0]) * k, look[1] + (pos[1] - look[1]) * k, look[2] + (pos[2] - look[2]) * k], look, ...rest });
const zoom = (pos: V3, look: V3, fov: number, k: number, rest: Partial<Cam> = {}): Shot =>
  ({ pos, look, fov: (360 / Math.PI) * Math.atan(Math.tan((fov * Math.PI) / 360) * k), ...rest });

// Shot 1: Hook — wide 3/4 tarmac, dark plane silhouettes against bright sky, then wheel-level
const S1a = (f: number) => dolly([18, EYE + 1.5, -20], [0, EYE, 0], pushK(f, 0, 0.002), { fov: 44 });
const S1b = (f: number) => zoom([10, EYE + 2, -15], [0, EYE + 0.5, 2], 42, pushK(f, 55, 0.0015), { roll: -0.03 });
const S1c = (f: number) => dolly([2, 0.3, -6], [0, 0.2, 0], pushK(f, 100, 0.002), { fov: 38, roll: 0.03 });

// Shot 2: 1950s apron — crew admiring a dark plane
const S2a = (f: number) => zoom([14, EYE + 3, -18], [0, EYE, 4], 44, pushK(f, 146, 0.002));
const S2b = (f: number) => dolly([3, EYE + 0.3, -8], [0, EYE + 0.2, 1], pushK(f, 200, 0.0025), { fov: 38, roll: -0.03 });

// Shot 3: Rivet CU → heat-stress wide
const S3a = (f: number) => dolly([-1, EYE + 1.2, -4], [0, EYE + 0.9, 0], pushK(f, 276, 0.003), { fov: 34 });
const S3b = (f: number) => zoom([8, EYE + 2.5, -12], [0, EYE + 1, 3], 42, pushK(f, 330, 0.002, 0.005, 30), { roll: 0.03 });

// Shot 4: White plane side-on reveal
const S4a = (f: number) => dolly([16, EYE + 1.8, -14], [0, EYE + 0.8, 2], pushK(f, 396, 0.002), { fov: 44 });
const S4b = (f: number) => dolly([6, EYE + 1.2, -8], [0, EYE + 0.9, 1], pushK(f, 450, 0.0018, 0.005, 30), { fov: 40, roll: -0.03 });

// Shot 5: Crew CU, deadpan "second trick"
const S5a = (f: number) => dolly([1.5, EYE + 0.3, -5], [0, EYE + 0.1, 0.5], pushK(f, 516, 0.0025), { fov: 38 });
const S5b = (f: number) => dolly([-0.8, EYE + 0.4, -4], [0, EYE + 0.2, 0.3], pushK(f, 572, 0.002), { fov: 36, roll: 0.03 });

// Shot 6: Walk-around MS → crack CU → crew reacts
const S6a = (f: number) => dolly([10, EYE + 1.5, -12], [0, EYE + 0.8, 2], pushK(f, 646, 0.002), { fov: 42 });
const S6b = (f: number) => zoom([4, EYE + 0.6, -6], [0, EYE + 0.5, 0.5], 36, pushK(f, 710, 0.003), { roll: -0.025 });
const S6c = (f: number) => dolly([7, EYE + 1.8, -9], [0, EYE + 0.9, 2], pushK(f, 756, 0.002), { fov: 40, roll: 0.03 });

// Shot 7: Golden hour — fleet wide, industry agreement
const S7a = (f: number) => zoom([20, EYE + 4, -22], [0, EYE + 1, 4], 46, pushK(f, 796, 0.0015));
const S7b = (f: number) => dolly([9, EYE + 2, -13], [0, EYE + 1, 3], pushK(f, 870, 0.002), { fov: 42, roll: -0.03 });

// Shot 8: Callback golden — close then crane pullback, all planes white
const S8a = (f: number) => dolly([5, EYE + 1.4, -7], [0, EYE + 0.8, 1.5], pushK(f, 936, 0.002), { fov: 40 });
const S8b = (f: number) => zoom([18, EYE + 5, -20], [0, EYE + 1, 5], 48, pushK(f, 1030, 0.0012));

const CAMS: Record<number, Key[]> = {
  1: [{ f: 0, s: S1a }, { f: 55, dur: 24, s: S1b }, { f: 100, dur: 28, s: S1c }],
  2: [{ f: 146, s: S2a }, { f: 200, dur: 22, s: S2b }],
  3: [{ f: 276, s: S3a }, { f: 330, dur: 26, s: S3b }],
  4: [{ f: 396, cut: true, s: S4a }, { f: 450, dur: 24, s: S4b }],
  5: [{ f: 516, s: S5a }, { f: 572, dur: 20, s: S5b }],
  6: [{ f: 646, s: S6a }, { f: 710, cut: true, s: S6b }, { f: 756, dur: 22, s: S6c }],
  7: [{ f: 796, s: S7a }, { f: 870, dur: 28, s: S7b }],
  8: [{ f: 936, s: S8a }, { f: 1030, dur: 40, s: S8b }],
};

const KICKS: [number, number][] = [
  [280 / FPS, 0.6],  // heat stress reveal
  [400 / FPS, 0.8],  // white plane cut
  [710 / FPS, 0.5],  // crack spotted
];
export const kickAt = (t: number) => {
  let a = 0;
  for (const [t0, g] of KICKS) {
    const n = Math.floor((t - t0) * FPS + 1e-6);
    if (n >= 0 && n < 7) a += g * (n % 2 ? -1 : 1) * (1 - n / 7) ** 1.5;
  }
  return a;
};
export const camAt = (id: number, f: number): Cam => {
  const c = run(CAMS[id], f), a = kickAt(f / FPS);
  if (!a) return c;
  const d: V3 = [c.look[0] - c.pos[0], c.look[1] - c.pos[1], c.look[2] - c.pos[2]];
  const L = Math.hypot(...d), h = Math.hypot(d[0], d[2]) || 1;
  const m = (3 / 640) * Math.tan((c.fov * Math.PI) / 360) * L * a;
  return { ...c, look: [c.look[0] - (d[2] / h) * m, c.look[1] + 0.6 * m, c.look[2] + (d[0] / h) * m], roll: c.roll + a * 0.004 };
};
export const keyEnd = (id: number, f: number) => {
  let e = 0;
  for (const k of CAMS[id]) if (f >= k.f) e = k.f + (k.cut ? 0 : k.dur ?? 24);
  return Math.max(f, e);
};
export const snapEnd = (_snap: number): V3 => [0, 0, 0];
export const chainY = (_z: number, _b: BridgeState) => 0;

// ---------------- depth of field ----------------
export type Dof = { f: number; dur?: number; cInf: number; focus?: (f: number) => V3 };
export const DOF: Dof[] = [
  { f: 0,    cInf: 12, focus: () => [0, EYE + 0.9, 0] as V3 },
  { f: 55,   dur: 24, cInf: 13, focus: () => [0, EYE + 0.5, 2] as V3 },
  { f: 100,  dur: 28, cInf: 14, focus: () => [0, 0.2, 0] as V3 },
  { f: 150,  cInf: 0 },
  { f: 276,  cInf: 15, focus: () => [0, EYE + 0.9, 0] as V3 },
  { f: 330,  cInf: 0 },
  { f: 396,  cInf: 11, focus: () => [0, EYE + 0.8, 2] as V3 },
  { f: 516,  cInf: 13, focus: () => [0, EYE + 0.1, 0.5] as V3 },
  { f: 646,  cInf: 10, focus: () => [0, EYE + 0.8, 2] as V3 },
  { f: 710,  cInf: 15 },
  { f: 800,  cInf: 0 },
  { f: 940,  cInf: 11, focus: () => [0, EYE + 0.8, 1.5] as V3 },
  { f: 1030, cInf: 0 },
];
export const dofAt = (f: number) => {
  let i = 0; while (i + 1 < DOF.length && f >= DOF[i + 1].f) i++;
  const d = DOF[i], p = DOF[Math.max(0, i - 1)];
  const k = d.dur ? Math.min(1, (f - d.f) / d.dur) : 1;
  return { cInf: p.cInf + (d.cInf - p.cInf) * k, focus: d.focus };
};
export const focusAt = (id: number, f: number): V3 => {
  const d = dofAt(f);
  return d.focus ? d.focus(f) : camAt(id, f).look;
};

export type Fg = { a: number; b: number; kit: string; pos: V3; s?: number; yaw?: number };
export const FOREGROUND: Fg[] = [
  { a: 650, b: 800, kit: "cart", pos: [-3.5, GND, -6.0], s: 0.9, yaw: 0.5 },
];
