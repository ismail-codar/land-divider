// WebGL layer for imported 3D models. It has no camera of its own: every frame it copies the editor's
// world → screen projection, so models stay glued to the SVG map in 2D, in 3D and during the transition.
import { useEffect, useRef } from 'react';
import {
  BoxGeometry, DirectionalLight, Group, HemisphereLight, Mesh, MeshStandardMaterial, OrthographicCamera, PMREMGenerator, Scene, Vector3, WebGLRenderer,
} from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { clone as cloneSkinned } from 'three/examples/jsm/utils/SkeletonUtils.js';
import { loadGlb } from '../glb';
import type { AssetStore, Model3D, Projector, Pt } from '../types';

export interface ModelLayerProps {
  models: Model3D[];
  /** Ground height under each model (by id). */
  zs: Record<string, number>;
  P: Projector;
  w: number;
  h: number;
  /** World point near the scene; depth is measured around it to keep the z-buffer precise. */
  center: Pt;
  assets: AssetStore;
}

/** Depth range (world units) kept in front of / behind `center`. */
const DEPTH = 20000;

interface Entry { asset: string; obj: Group }
interface Stage { renderer: WebGLRenderer; scene: Scene; camera: OrthographicCamera; objs: Map<string, Entry>; w: number; h: number }

/**
 * Three coords: X = world x, Y = world height, Z = world y (glTF's Y-up frame laid on the map).
 * The editor projection is affine with orthogonal screen axes, i.e. an orthographic camera whose
 * horizontal and vertical scales differ; the camera basis and projection matrix are set from it directly.
 */
function aim(cam: OrthographicCamera, P: Projector, w: number, h: number, center: Pt) {
  const o = P(0, 0, 0), ex = P(1, 0, 0), ey = P(0, 1, 0), ez = P(0, 0, 1);
  const r1 = new Vector3(ex.x - o.x, ez.x - o.x, ey.x - o.x), r2 = new Vector3(ex.y - o.y, ez.y - o.y, ey.y - o.y);
  const l1 = r1.length() || 1, l2 = r2.length() || 1;
  const X = r1.divideScalar(l1), Y = r2.divideScalar(-l2), Z = new Vector3().crossVectors(X, Y);
  cam.matrix.makeBasis(X, Y, Z);
  cam.matrixWorld.copy(cam.matrix);
  cam.matrixWorldInverse.copy(cam.matrix).invert();
  const zc = Z.dot(new Vector3(center.x, 0, center.y));
  cam.projectionMatrix.set(
    (2 * l1) / w, 0, 0, (2 * o.x) / w - 1,
    0, (2 * l2) / h, 0, 1 - (2 * o.y) / h,
    0, 0, -1 / DEPTH, zc / DEPTH,
    0, 0, 0, 1,
  );
  cam.projectionMatrixInverse.copy(cam.projectionMatrix).invert();
}

/** Stand-in shown when a model's file is missing on this device. */
function placeholder(m: Model3D): Mesh {
  const g = new BoxGeometry(m.size.w, m.size.h, m.size.d);
  g.translate(0, m.size.h / 2, 0);
  return new Mesh(g, new MeshStandardMaterial({ color: 0x9b9797, transparent: true, opacity: 0.55 }));
}

export default function ModelLayer(props: ModelLayerProps) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const stage = useRef<Stage | null>(null);
  const latest = useRef(props);
  latest.current = props;

  const draw = () => {
    const s = stage.current, p = latest.current;
    if (!s || p.w < 1 || p.h < 1) return;
    if (s.w !== p.w || s.h !== p.h) {
      s.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
      s.renderer.setSize(p.w, p.h, false);
      s.w = p.w;
      s.h = p.h;
    }
    const seen = new Set<string>();
    for (const m of p.models) {
      seen.add(m.id);
      let e = s.objs.get(m.id);
      if (!e || e.asset !== m.asset) {
        if (e) s.scene.remove(e.obj);
        const entry: Entry = { asset: m.asset, obj: new Group() };
        e = entry;
        s.objs.set(m.id, entry);
        s.scene.add(entry.obj);
        const still = () => stage.current === s && s.objs.get(m.id) === entry;
        loadGlb(m.asset, p.assets).then(
          (g) => {
            if (!still()) return;
            entry.obj.add(cloneSkinned(g.root));
            draw();
          },
          () => {
            if (!still()) return;
            entry.obj.add(placeholder(m));
            draw();
          },
        );
      }
      e.obj.position.set(m.x, p.zs[m.id] ?? 0, m.y);
      e.obj.rotation.y = -m.rot;
      e.obj.scale.setScalar(m.scale);
    }
    for (const [id, e] of s.objs) {
      if (seen.has(id)) continue;
      s.scene.remove(e.obj);
      s.objs.delete(id);
    }
    aim(s.camera, p.P, p.w, p.h, p.center);
    s.renderer.render(s.scene, s.camera);
  };

  useEffect(() => {
    let renderer: WebGLRenderer;
    try {
      renderer = new WebGLRenderer({ canvas: canvas.current!, alpha: true, antialias: true });
    } catch {
      return; // No WebGL: the map keeps working, models are just not drawn.
    }
    const scene = new Scene(), camera = new OrthographicCamera();
    camera.matrixAutoUpdate = false;
    const pmrem = new PMREMGenerator(renderer);
    scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environmentIntensity = 0.3;
    pmrem.dispose();
    scene.add(new HemisphereLight(0xffffff, 0x8f8a86, 0.3));
    const sun = new DirectionalLight(0xffffff, 0.6);
    sun.position.set(-0.6, 1, -0.5);
    scene.add(sun);
    stage.current = { renderer, scene, camera, objs: new Map(), w: 0, h: 0 };
    draw();
    return () => {
      stage.current = null;
      scene.environment?.dispose();
      renderer.dispose();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // The projection changes on every pan / zoom / orbit frame; redraw after each render.
  useEffect(draw);

  return <canvas ref={canvas} style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', pointerEvents: 'none' }} />;
}
