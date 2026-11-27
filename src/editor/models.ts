// Pure geometry for imported 3D models: footprint, screen hull, ground-plane picking, handle gestures.
import { pip, pts } from './geometry';
import type { AssetStore, Model3D, Parcel, Projector, Pt, Verts } from './types';

const rotV = (p: Pt, a: number): Pt => ({ x: p.x * Math.cos(a) - p.y * Math.sin(a), y: p.x * Math.sin(a) + p.y * Math.cos(a) });

/** Footprint corners in world units: back-left, back-right, front-right, front-left (back = the rotate knob side). */
export function footprint(m: Model3D): Pt[] {
  const hw = (m.size.w * m.scale) / 2, hd = (m.size.d * m.scale) / 2;
  return [[-hw, -hd], [hw, -hd], [hw, hd], [-hw, hd]].map(([x, y]) => {
    const q = rotV({ x, y }, m.rot);
    return { x: m.x + q.x, y: m.y + q.y };
  });
}

/** Ground height under the model: it stands on the parcel that contains its center (parcels are extruded in 3D). */
export function baseZ(m: Model3D, parcels: Parcel[], V: Verts): number {
  return parcels.find((p) => pip(m, pts(V, p.ring)))?.h ?? 0;
}

/** Screen → world on the horizontal plane at height z. The projection is affine, so this is exact in 2D and 3D. */
export function groundInverse(P: Projector, z: number): (sx: number, sy: number) => Pt {
  const o = P(0, 0, z), ex = P(1, 0, z), ey = P(0, 1, z);
  const a = ex.x - o.x, b = ey.x - o.x, c = ex.y - o.y, d = ey.y - o.y, det = a * d - b * c || 1e-9;
  return (sx, sy) => {
    const u = sx - o.x, v = sy - o.y;
    return { x: (u * d - v * b) / det, y: (v * a - u * c) / det };
  };
}

/** Convex hull (screen px) of the model's bounding box; the area that picks / drags the model. */
export function screenHull(m: Model3D, P: Projector, z: number): Pt[] {
  const top = z + m.size.h * m.scale;
  const p = footprint(m).flatMap((c) => [P(c.x, c.y, z), P(c.x, c.y, top)]).sort((a, b) => a.x - b.x || a.y - b.y);
  const cross = (o: Pt, a: Pt, b: Pt) => (a.x - o.x) * (b.y - o.y) - (a.y - o.y) * (b.x - o.x);
  const half = (src: Pt[]) => {
    const h: Pt[] = [];
    for (const q of src) {
      while (h.length >= 2 && cross(h[h.length - 2], h[h.length - 1], q) <= 0) h.pop();
      h.push(q);
    }
    h.pop();
    return h;
  };
  return [...half(p), ...half(p.slice().reverse())];
}

export type ModelHandle = 'body' | 'rot' | 'scale';
const SNAP = (3 * Math.PI) / 180, STEP = Math.PI / 4;

/** Applies a handle drag on the ground plane: w0 → w are the world points under the pointer at gesture start / now. */
export function dragModel(m0: Model3D, h: ModelHandle, w0: Pt, w: Pt): Model3D {
  if (h === 'body') return { ...m0, x: m0.x + w.x - w0.x, y: m0.y + w.y - w0.y };
  if (h === 'scale') {
    const d0 = Math.hypot(w0.x - m0.x, w0.y - m0.y) || 1e-6, d = Math.hypot(w.x - m0.x, w.y - m0.y);
    const big = Math.max(m0.size.w, m0.size.d, m0.size.h) || 1;
    // Keep the model between 5 cm and 2 km so it can always be grabbed again.
    return { ...m0, scale: Math.min(2000 / big, Math.max(0.05 / big, (m0.scale * d) / d0)) };
  }
  let a = m0.rot + Math.atan2(w.y - m0.y, w.x - m0.x) - Math.atan2(w0.y - m0.y, w0.x - m0.x);
  a = Math.atan2(Math.sin(a), Math.cos(a));
  const q = Math.round(a / STEP) * STEP;
  return { ...m0, rot: Math.abs(a - q) < SNAP ? q : a };
}

/** Fallback asset store: models live only as long as the page. */
export function memoryAssets(): AssetStore {
  const m = new Map<string, ArrayBuffer>();
  return {
    put: async (data) => {
      const id = 'mem-' + (m.size + 1) + '-' + Date.now().toString(36);
      m.set(id, data);
      return id;
    },
    get: async (id) => m.get(id),
  };
}
