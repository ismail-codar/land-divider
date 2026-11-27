import { useRef, type PointerEvent as RPointerEvent } from 'react';
import { ACC, BG } from '../constants';
import { dragModel, footprint, groundInverse, screenHull, type ModelHandle } from '../models';
import type { Model3D, Projector, Pt } from '../types';

const str = (p: Pt[]) => p.map((q) => q.x + ',' + q.y).join(' ');

/**
 * Edit overlay of the selected model, drawn on its ground plane so it works the same in 2D and 3D:
 * drag the model to move it, a corner to scale it, the round knob to rotate it.
 */
export default function ModelHandles({ m, z, P, onChange, onEnd }: {
  m: Model3D;
  /** Ground height under the model. */
  z: number;
  P: Projector;
  onChange: (m: Model3D) => void;
  /** Gesture finished; `before` is the model as it was when the gesture started. */
  onEnd: (before: Model3D) => void;
}) {
  const g = useRef<{ h: ModelHandle; x0: number; y0: number; w0: Pt; m0: Model3D; moved?: boolean } | null>(null);
  const svg = useRef<SVGSVGElement>(null);
  const local = (e: RPointerEvent): Pt => {
    const r = svg.current!.getBoundingClientRect();
    return { x: e.clientX - r.left, y: e.clientY - r.top };
  };
  const down = (h: ModelHandle) => (e: RPointerEvent<SVGElement>) => {
    if (e.button === 2) return;
    // Keep the canvas from starting a pan / orbit / selection under the handles.
    e.stopPropagation();
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      /* pointer may already be gone */
    }
    const p = local(e);
    g.current = { h, x0: p.x, y0: p.y, w0: groundInverse(P, z)(p.x, p.y), m0: m };
  };
  const move = (e: RPointerEvent<SVGElement>) => {
    const s = g.current;
    if (!s) return;
    const p = local(e);
    if (!s.moved && Math.hypot(p.x - s.x0, p.y - s.y0) < 4) return;
    s.moved = true;
    onChange(dragModel(s.m0, s.h, s.w0, groundInverse(P, z)(p.x, p.y)));
  };
  const up = () => {
    const s = g.current;
    g.current = null;
    if (s) onEnd(s.m0);
  };
  const ev = { onPointerMove: move, onPointerUp: up, onPointerCancel: up };
  const hot = { pointerEvents: 'all', touchAction: 'none' } as const;

  const c = footprint(m).map((q) => P(q.x, q.y, z));
  const o = P(m.x, m.y, z), mid = { x: (c[0].x + c[1].x) / 2, y: (c[0].y + c[1].y) / 2 };
  const l = Math.hypot(mid.x - o.x, mid.y - o.y);
  const dir = l > 1 ? { x: (mid.x - o.x) / l, y: (mid.y - o.y) / l } : { x: 0, y: -1 };
  const knob = { x: mid.x + dir.x * 34, y: mid.y + dir.y * 34 };

  return (
    <svg ref={svg} width="100%" height="100%" style={{ position: 'absolute', inset: 0, overflow: 'visible', pointerEvents: 'none' }}>
      <polygon points={str(screenHull(m, P, z))} fill="transparent" onPointerDown={down('body')} {...ev} style={{ ...hot, cursor: 'move' }} />
      <polygon points={str(c)} fill={ACC} fillOpacity={0.08} stroke={ACC} strokeDasharray="6 4" style={{ strokeWidth: '2px', pointerEvents: 'none' }} />
      <line x1={mid.x} y1={mid.y} x2={knob.x} y2={knob.y} stroke={ACC} style={{ strokeWidth: '2px' }} />
      {c.map((q, i) => (
        <g key={i} onPointerDown={down('scale')} {...ev} style={{ ...hot, cursor: i % 2 ? 'nesw-resize' : 'nwse-resize' }}>
          {/* Larger invisible target for touch. */}
          <circle cx={q.x} cy={q.y} r={16} fill="transparent" />
          <rect x={q.x - 8} y={q.y - 8} width={16} height={16} fill={BG} stroke={ACC} style={{ strokeWidth: '2px' }} />
        </g>
      ))}
      <g onPointerDown={down('rot')} {...ev} style={{ ...hot, cursor: 'grab' }}>
        <circle cx={knob.x} cy={knob.y} r={18} fill="transparent" />
        <circle cx={knob.x} cy={knob.y} r={10} fill={BG} stroke={ACC} style={{ strokeWidth: '2px' }} />
      </g>
    </svg>
  );
}
