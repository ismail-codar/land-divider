// .glb parsing (three.js). Imported lazily so the editor's main bundle stays free of three.
import { Box3, Group, Vector3 } from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import type { AssetStore } from './types';

export interface Glb {
  /** Template: footprint centered on the origin, lowest point at height 0 (three coords, Y up). Clone before use. */
  root: Group;
  /** Bounding box in model units (metres in glTF): w along X, d along Z, h up. */
  size: { w: number; d: number; h: number };
}

const loader = new GLTFLoader();
loader.setMeshoptDecoder(MeshoptDecoder);

/** Parses a binary glTF. Throws with a user-facing (Turkish) message. */
export async function parseGlb(data: ArrayBuffer): Promise<Glb> {
  let scene: Group;
  try {
    scene = (await loader.parseAsync(data, '')).scene;
  } catch (e) {
    const msg = e instanceof Error ? e.message : '';
    if (/draco/i.test(msg)) throw new Error('Draco sıkıştırmalı .glb desteklenmiyor');
    if (/ktx|basis/i.test(msg)) throw new Error('KTX2 dokulu .glb desteklenmiyor');
    throw new Error('.glb dosyası okunamadı');
  }
  scene.updateMatrixWorld(true);
  const box = new Box3().setFromObject(scene);
  if (box.isEmpty()) throw new Error('Modelde görüntülenecek geometri yok');
  const s = box.getSize(new Vector3()), c = box.getCenter(new Vector3());
  if (![s.x, s.y, s.z].every(Number.isFinite) || Math.max(s.x, s.y, s.z) <= 0) throw new Error('Model boyutu geçersiz');
  scene.position.x -= c.x;
  scene.position.z -= c.z;
  scene.position.y -= box.min.y;
  const root = new Group();
  root.add(scene);
  return { root, size: { w: s.x, d: s.z, h: s.y } };
}

const cache = new Map<string, Promise<Glb>>();

/** Registers an already parsed model under its asset id (right after import). */
export function primeGlb(asset: string, glb: Glb) {
  cache.set(asset, Promise.resolve(glb));
}

/** Parsed model for an asset id, loaded from the store once and shared by all its instances. */
export function loadGlb(asset: string, store: AssetStore): Promise<Glb> {
  let p = cache.get(asset);
  if (!p) {
    p = store.get(asset).then((data) => {
      if (!data) throw new Error('Model dosyası bu cihazda bulunamadı');
      return parseGlb(data);
    });
    cache.set(asset, p);
    // A failed load may be retried later (e.g. the store was not ready).
    p.catch(() => cache.delete(asset));
  }
  return p;
}
