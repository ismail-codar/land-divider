// Free-hand pen tool: stroke simplification and the planar subdivision of the land by the strokes. No React here.
import { MIN_AREA } from './constants';
import { edgesOf, K, pip, pts, sArea, segD, segX } from './geometry';
import type { EditorState, Parcel, Pt, Verts } from './types';

/** Points closer than this (m) are the same node. */
const EPS = 0.02;

/** Ramer–Douglas–Peucker: drops points that deviate less than `tol` from the simplified line. */
export function simplify(p: Pt[], tol: number): Pt[] {
  if (p.length < 3) return p.slice();
  const keep = new Array<boolean>(p.length).fill(false);
  keep[0] = keep[p.length - 1] = true;
  const stack: [number, number][] = [[0, p.length - 1]];
  while (stack.length) {
    const [i, j] = stack.pop()!;
    let dm = 0, im = -1;
    for (let k = i + 1; k < j; k++) {
      const d = segD(p[k], p[i], p[j]).d;
      if (d > dm) {
        dm = d;
        im = k;
      }
    }
    if (im >= 0 && dm > tol) {
      keep[im] = true;
      stack.push([i, im], [im, j]);
    }
  }
  return p.filter((_, i) => keep[i]);
}

type PenSrc = Pick<EditorState, 'verts' | 'parcels' | 'land'>;

/** Snaps a stroke end to the nearest vertex, else to the nearest point of a boundary / earlier stroke, within `tol`. */
export function snapPoint(p: Pt, st: PenSrc, strokes: Pt[][], tol: number): Pt {
  const V = st.verts;
  let best: Pt | null = null, bd = tol;
  for (const id in V) {
    const d = Math.hypot(V[id].x - p.x, V[id].y - p.y);
    if (d < bd) {
      bd = d;
      best = V[id];
    }
  }
  if (best) return { x: best.x, y: best.y };
  const seg = (a: Pt, b: Pt) => {
    const r = segD(p, a, b);
    if (r.d < bd) {
      bd = r.d;
      best = { x: r.x, y: r.y };
    }
  };
  for (const e of Object.values(edgesOf(st.parcels))) seg(V[e.a], V[e.b]);
  for (const s of strokes) for (let i = 0; i + 1 < s.length; i++) seg(s[i], s[i + 1]);
  return best ?? p;
}

export interface PenFace { ring: string[]; area: number; bad: boolean; keep: boolean; parent: string }

export interface PenResult {
  ok: boolean;
  msg: string;
  verts: Verts;
  parcels: Parcel[];
  locked: string[];
  nextV: number;
  nextNum: number;
  /** Faces of every parcel the strokes cut (for the preview). */
  faces: PenFace[];
  /** New parcels created. */
  added: number;
  /** New vertices where strokes meet boundaries or each other. */
  joints: Pt[];
  /** Stroke parts that divide nothing (dangling ends, outside the land, not connected). */
  loose: [Pt, Pt][];
}

type PenState = Pick<EditorState, 'verts' | 'parcels' | 'land' | 'nextV' | 'nextNum' | 'locked'>;

function crossPt(a: Pt, b: Pt, c: Pt, d: Pt): Pt {
  const r = { x: b.x - a.x, y: b.y - a.y }, s = { x: d.x - c.x, y: d.y - c.y };
  const den = r.x * s.y - r.y * s.x, t = ((c.x - a.x) * s.y - (c.y - a.y) * s.x) / den;
  return { x: a.x + r.x * t, y: a.y + r.y * t };
}

/** A point strictly inside the polygon (scan-line midpoint of the widest span). */
function interiorPoint(poly: Pt[]): Pt {
  const ys = poly.map((q) => q.y), y0 = Math.min(...ys), y1 = Math.max(...ys);
  let best: Pt | null = null, bw = -1;
  for (const f of [0.5, 0.38, 0.62, 0.27, 0.73, 0.15, 0.85]) {
    const y = y0 + (y1 - y0) * f + 1.7e-4;
    const xs: number[] = [];
    for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
      const a = poly[i], b = poly[j];
      if ((a.y > y) !== (b.y > y)) xs.push(a.x + ((y - a.y) * (b.x - a.x)) / (b.y - a.y));
    }
    xs.sort((m, n) => m - n);
    for (let i = 0; i + 1 < xs.length; i += 2) {
      if (xs[i + 1] - xs[i] > bw) {
        bw = xs[i + 1] - xs[i];
        best = { x: (xs[i] + xs[i + 1]) / 2, y };
      }
    }
    if (bw > 0.5) break;
  }
  return best && pip(best, poly) ? best : poly[0];
}

/**
 * Divides the land along the strokes: boundaries and strokes form a planar graph that is cut at every crossing;
 * dangling / outside / unconnected stroke parts are dropped and every bounded face becomes a parcel.
 */
export function computePen(st: PenState, strokes: Pt[][]): PenResult {
  const V = st.verts;
  const res: PenResult = {
    ok: false, msg: '', verts: V, parcels: st.parcels, locked: st.locked, nextV: st.nextV, nextNum: st.nextNum,
    faces: [], added: 0, joints: [], loose: [],
  };
  const nodes: (Pt & { id?: string })[] = [];
  const nodeAt = (p: Pt, id?: string) => {
    for (let i = 0; i < nodes.length; i++) if (Math.hypot(nodes[i].x - p.x, nodes[i].y - p.y) < EPS) return i;
    nodes.push({ x: p.x, y: p.y, id });
    return nodes.length - 1;
  };
  const vIdx: Record<string, number> = {};
  for (const id in V) vIdx[id] = nodeAt(V[id], id);

  interface Seg { a: number; b: number; orig: string | null }
  const segs: Seg[] = [];
  for (const e of Object.values(edgesOf(st.parcels))) segs.push({ a: vIdx[e.a], b: vIdx[e.b], orig: e.k });
  const nOrig = segs.length;
  for (const s of strokes)
    for (let i = 0; i + 1 < s.length; i++) {
      const a = nodeAt(s[i]), b = nodeAt(s[i + 1]);
      if (a !== b) segs.push({ a, b, orig: null });
    }
  // Crossings (stroke × anything); touching ends are handled by the node-on-segment split below.
  const nSeg = segs.length;
  for (let i = nOrig; i < nSeg; i++)
    for (let j = 0; j < nSeg; j++) {
      if (j === i || (j >= nOrig && j < i)) continue;
      const p = segs[i], q = segs[j];
      if (p.a === q.a || p.a === q.b || p.b === q.a || p.b === q.b) continue;
      if (segX(nodes[p.a], nodes[p.b], nodes[q.a], nodes[q.b])) nodeAt(crossPt(nodes[p.a], nodes[p.b], nodes[q.a], nodes[q.b]));
    }
  // Split every segment at the nodes lying on it.
  const edges = new Map<string, { a: number; b: number; orig: boolean }>();
  const pieces = new Map<string, [number, number][]>();
  for (const s of segs) {
    const A = nodes[s.a], B = nodes[s.b], on: { i: number; t: number }[] = [];
    for (let i = 0; i < nodes.length; i++) {
      if (i === s.a || i === s.b) continue;
      const r = segD(nodes[i], A, B);
      if (r.d < EPS) on.push({ i, t: r.t });
    }
    on.sort((x, y) => x.t - y.t);
    const chain = [s.a, ...on.map((o) => o.i), s.b];
    for (let k = 0; k + 1 < chain.length; k++) {
      const a = chain[k], b = chain[k + 1], key = a < b ? a + '|' + b : b + '|' + a, old = edges.get(key);
      if (!old) edges.set(key, { a, b, orig: s.orig != null });
      else if (s.orig != null) old.orig = true;
      if (s.orig != null) pieces.set(s.orig, [...(pieces.get(s.orig) ?? []), [a, b]]);
    }
  }
  // Keep stroke edges only inside the land.
  const landPoly = pts(V, st.land);
  const drop = (e: { a: number; b: number }) => res.loose.push([{ x: nodes[e.a].x, y: nodes[e.a].y }, { x: nodes[e.b].x, y: nodes[e.b].y }]);
  for (const [k, e] of [...edges]) {
    if (e.orig) continue;
    const m = { x: (nodes[e.a].x + nodes[e.b].x) / 2, y: (nodes[e.a].y + nodes[e.b].y) / 2 };
    if (!pip(m, landPoly)) {
      drop(e);
      edges.delete(k);
    }
  }
  // Prune dangling stroke ends, then stroke parts not connected to the boundary.
  const degree = () => {
    const d = new Map<number, number>();
    for (const e of edges.values()) {
      d.set(e.a, (d.get(e.a) ?? 0) + 1);
      d.set(e.b, (d.get(e.b) ?? 0) + 1);
    }
    return d;
  };
  for (let again = true; again;) {
    again = false;
    const d = degree();
    for (const [k, e] of [...edges]) {
      if (!e.orig && (d.get(e.a) === 1 || d.get(e.b) === 1)) {
        drop(e);
        edges.delete(k);
        again = true;
        break;
      }
    }
  }
  const seen = new Set<number>(), stack = [...edges.values()].filter((e) => e.orig).map((e) => e.a);
  while (stack.length) {
    const n = stack.pop()!;
    if (seen.has(n)) continue;
    seen.add(n);
    for (const e of edges.values()) {
      if (e.a === n) stack.push(e.b);
      else if (e.b === n) stack.push(e.a);
    }
  }
  for (const [k, e] of [...edges]) {
    if (!seen.has(e.a)) {
      drop(e);
      edges.delete(k);
    }
  }
  if (![...edges.values()].some((e) => !e.orig)) {
    res.msg = strokes.length ? 'Çizgiler henüz bir parseli bölmüyor · uçları sınıra ya da başka bir çizgiye getirin.' : 'Serbest çizgiler çizin; sınırlarla ve birbirleriyle kesiştikleri yerden parsellere ayrılır.';
    return res;
  }

  // Faces of the planar graph (half-edge walk).
  const adj = new Map<number, number[]>();
  for (const e of edges.values()) {
    adj.set(e.a, [...(adj.get(e.a) ?? []), e.b]);
    adj.set(e.b, [...(adj.get(e.b) ?? []), e.a]);
  }
  const ang = (u: number, v: number) => Math.atan2(nodes[v].y - nodes[u].y, nodes[v].x - nodes[u].x);
  for (const [u, l] of adj) l.sort((a, b) => ang(u, a) - ang(u, b));
  const used = new Set<string>(), loops: number[][] = [];
  for (const [u0, l0] of adj)
    for (const v0 of l0) {
      if (used.has(u0 + '>' + v0)) continue;
      const loop: number[] = [];
      let u = u0, v = v0;
      while (!used.has(u + '>' + v)) {
        used.add(u + '>' + v);
        loop.push(u);
        const nb = adj.get(v)!, i = nb.indexOf(u);
        const w = nb[(i - 1 + nb.length) % nb.length];
        u = v;
        v = w;
      }
      loops.push(loop);
    }
  const sg = Math.sign(sArea(landPoly)) || 1;
  interface Face { loop: number[]; poly: Pt[]; area: number; parent: Parcel }
  const faces: Face[] = [];
  const polys = st.parcels.map((p) => ({ p, poly: pts(V, p.ring) }));
  for (const loop of loops) {
    const poly = loop.map((i) => nodes[i]);
    const a = sArea(poly);
    if (loop.length < 3 || a <= 1e-6) continue; // outer face (or sliver)
    const ip = interiorPoint(poly), par = polys.find((q) => pip(ip, q.poly));
    if (new Set(loop).size !== loop.length) {
      res.msg = 'Kapalı bir çizgi parselin içinde delik bırakıyor · onu ikinci bir çizgiyle sınıra bağlayın.';
      return res;
    }
    if (!par) {
      res.msg = 'Çizgiler arazinin dışındaki bir bölgeyi çevreliyor.';
      return res;
    }
    faces.push({ loop: sg > 0 ? loop : loop.slice().reverse(), poly, area: a, parent: par.p });
  }

  // Ids for new vertices; they slide along the land side they lie on.
  let nv = st.nextV;
  const verts: Verts = { ...V }, joints: Pt[] = [];
  const idOf = (i: number) => {
    const n = nodes[i];
    if (n.id) return n.id;
    const id = 'N' + nv++;
    n.id = id;
    let c: [string, string] | null = null;
    for (let k = 0; k < st.land.length && !c; k++) {
      const a = st.land[k], b = st.land[(k + 1) % st.land.length];
      if (segD(n, V[a], V[b]).d < 0.05) c = [a, b];
    }
    verts[id] = { x: n.x, y: n.y, c };
    joints.push({ x: n.x, y: n.y });
    return id;
  };

  // Largest face keeps the parcel (name, owner, share); the others become new parcels.
  const byParent = new Map<string, Face[]>();
  for (const f of faces) byParent.set(f.parent.id, [...(byParent.get(f.parent.id) ?? []), f]);
  let num = st.nextNum, bad = 0;
  const added: Parcel[] = [], rings = new Map<string, string[]>(), out: PenFace[] = [];
  for (const [pid, fs] of byParent) {
    fs.sort((a, b) => b.area - a.area);
    fs.forEach((f, i) => {
      const ring = f.loop.map(idOf), isBad = f.area < MIN_AREA, par = f.parent;
      if (isBad) bad++;
      if (i === 0) rings.set(pid, ring);
      else {
        const id = 'p' + num;
        added.push({ id, num, name: 'Parsel ' + num, ring, owner: '', share: 0, use: par.use, h: par.h });
        num++;
      }
      if (fs.length > 1) out.push({ ring, area: f.area, bad: isBad, keep: i === 0, parent: pid });
    });
  }
  // Parcels whose outline did not change keep their ring as it was.
  const parcels = st.parcels.map((p) => {
    const r = rings.get(p.id);
    if (!r || (r.length === p.ring.length && r.every((x) => p.ring.includes(x)) && byParent.get(p.id)!.length === 1)) return p;
    return { ...p, ring: r };
  }).concat(added);
  const locked = st.locked.flatMap((k) => (pieces.get(k) ?? []).map(([a, b]) => K(idOf(a), idOf(b))));

  Object.assign(res, { verts, parcels, locked, nextV: nv, nextNum: num, faces: out, added: added.length, joints });
  if (!added.length) res.msg = 'Çizgiler henüz bir parseli bölmüyor · uçları sınıra ya da başka bir çizgiye getirin.';
  else if (bad) res.msg = bad + ' parça çok küçük (en az ' + MIN_AREA + ' m²).';
  else res.ok = true;
  return res;
}

let cache: { key: unknown[]; res: PenResult } | null = null;
/** computePen memoised on the identity of its inputs (it runs from render). */
export function penPreview(st: EditorState): PenResult {
  const key = [st.verts, st.parcels, st.land, st.locked, st.penStrokes];
  if (cache && cache.key.every((k, i) => k === key[i])) return cache.res;
  const res = computePen(st, st.penStrokes);
  cache = { key, res };
  return res;
}
