export type Device = 'phone' | 'tabletPortrait' | 'tablet' | 'desktop';

export type Scenario =
  | 'idle' | 'parcel' | 'edge' | 'vertex' | 'vdrag' | 'invalid' | 'edrag' | 'split1' | 'split2'
  | 'sheetFull' | '3d' | 'more' | 'undo' | 'locked' | 'merge' | 'addv' | 'empty' | 'draw';

export interface Pt { x: number; y: number }

/** 'fixed' = land corner, [a, b] = slides along the outer edge a→b, null = free. */
export type VertexConstraint = 'fixed' | [string, string] | null;
export interface Vertex extends Pt { c: VertexConstraint }
export type Verts = Record<string, Vertex>;

export interface Parcel {
  id: string;
  num: number;
  name: string;
  ring: string[];
  owner: string;
  use: string;
  h: number;
  /** Free-text notes. */
  notes?: string;
  /** Fill colour (hex from PARCEL_COLORS); default alternating grey when absent. */
  color?: string;
}

export interface Edge { k: string; a: string; b: string; ps: string[] }
export interface EdgeInfo extends Edge { len: number; n: Pt; mid: Pt }
export type EdgeMap = Record<string, Edge>;

export type SelType = 'parcel' | 'edge' | 'vertex';
export interface Selection { type: SelType; id: string }
export interface Hover extends Selection { k: string }

export type Tool = 'select' | 'addv' | 'split' | 'draw' | 'pen' | 'scale' | 'xform';
export type ToolId = Tool | 'view' | 'more';
export type SheetLevel = 'collapsed' | 'half' | 'full';
export type MenuKind = 'parcel' | 'edge' | 'vertex' | 'neighbors' | 'view' | 'top';

export interface View { x: number; y: number; k: number }

interface DragBase {
  id: string;
  v0: Verts;
  before: Record<string, number>;
  msg?: string | null;
  frozen?: boolean;
}
export interface VertexDrag extends DragBase { kind: 'vertex'; start: Pt; ghost?: Pt | null }
export interface EdgeDrag extends DragBase { kind: 'edge'; p0?: Parcel[]; n: Pt; e?: EdgeInfo; off: number; ghost?: { a: Pt; b: Pt } | null }
export type Drag = VertexDrag | EdgeDrag;

export interface SplitPoint extends Pt { vid?: string; edge?: string }
export interface SplitState { pid: string | null; p1: SplitPoint | null; p2: SplitPoint | null; cur: number }

export interface AddPreview { key: string; t: number }
/** Persistent scale reference line (world units) with a title; kept after rescaling and can be selected to rescale again. */
export interface Ruler { id: string; title: string; a: Pt; b: Pt }
export interface HistoryEntry { verts: Verts; parcels: Parcel[]; land: string[]; bg: BgImage | null; models: Model3D[]; rulers: Ruler[]; cx: number; cy: number; label: string }

/** Background image in world units: full image at (x, y) with width w, rotated by rot (rad) about its center; crop = visible fractions of it. */
export interface BgImage {
  src: string;
  iw: number;
  ih: number;
  x: number;
  y: number;
  w: number;
  rot: number;
  crop: { l: number; t: number; r: number; b: number };
  opacity: number;
  hidden: boolean;
  /** Locked against editing: cannot be moved, resized, rotated, cropped, replaced or removed. */
  locked?: boolean;
}
export type BgEditMode = 'move' | 'crop';

/**
 * Imported 3D model (.glb) standing on the ground. (x, y) is the world position of its footprint center,
 * rot (rad, clockwise on screen) turns it about the vertical axis, scale is uniform.
 * size = bounding box in metres at scale 1 (w along x, d along y, h up). The binary lives in the asset store under `asset`.
 */
export interface Model3D {
  id: string;
  name: string;
  asset: string;
  x: number;
  y: number;
  rot: number;
  scale: number;
  size: { w: number; d: number; h: number };
}

/** Binary storage for imported models; the editor keeps them in memory when the host provides none. */
export interface AssetStore {
  put(data: ArrayBuffer): Promise<string>;
  get(id: string): Promise<ArrayBuffer | undefined>;
}
export interface Snack { msg: string; action?: string; fn?: 'undo' | 'redo' }
export interface MenuState { kind: MenuKind; x?: number; y?: number }
export interface ConfirmState { a: string; b: string; key: string }

export interface LandModel {
  verts: Verts;
  parcels: Parcel[];
  land: string[];
  orient: number;
  landArea: number;
  cx: number;
  cy: number;
  nextNum: number;
  nextV: number;
  bg?: BgImage | null;
  models?: Model3D[];
  rulers?: Ruler[];
  /** Opacity (0.1 - 1) of the parcel polygon fills. */
  parcelOpacity?: number;
}

export interface EditorState extends LandModel {
  sel: Selection | null;
  tool: Tool;
  split: SplitState | null;
  addPrev: AddPreview | null;
  drawPts: Pt[];
  /** Pen tool: simplified free-hand strokes not yet applied, and the stroke being drawn. */
  penStrokes: Pt[][];
  penLive: Pt[] | null;
  /** Scale tool: the (up to two) points of the reference line. */
  scalePts: Pt[];
  empty: boolean;
  view: View;
  t3d: number;
  yaw: number;
  tiltAmt: number;
  sheet: SheetLevel;
  sheetDrag: number | null;
  drag: Drag | null;
  undo: HistoryEntry[];
  redo: HistoryEntry[];
  snack: Snack | null;
  hint: { text: string } | null;
  menu: MenuState | null;
  confirm: ConfirmState | null;
  locked: string[];
  showAreas: boolean;
  showLengths: boolean;
  hover: Hover | null;
  bgEdit: BgEditMode | null;
  /** Selected 3D model (shows its move / rotate / scale handles); independent of `sel`. */
  modelSel: string | null;
  /** Selected scale ruler (its panel offers renaming, rescaling and deleting). */
  rulerSel: string | null;
  /** A ruler end point was moved: asks for the new real length (cancel restores `before`). */
  rulerAsk: { id: string; before: Ruler } | null;
  W: number;
  H: number;
}

/** What the detail panel / bottom sheet is currently about. */
export type PanelKind = 'draw' | 'pen' | 'split' | 'addv' | 'drag' | 'model' | 'ruler' | 'scale' | 'xform' | SelType | 'none';

/** Projected screen point; `d` is the depth used for 3D painter ordering. */
export interface ScreenPt extends Pt { d: number }
export type Projector = (x: number, y: number, z?: number) => ScreenPt;

/** Commands the editor exposes to its panel, menu and toolbar builders. */
export interface EditorActions {
  setTool(id: ToolId): void;
  exitTool(): void;
  selectParcel(id: string): void;
  openMenu(kind: MenuKind): void;
  closeMenu(): void;
  setSheet(level: SheetLevel): void;
  startAddVertex(edgeKey: string): void;
  cancelAddVertex(): void;
  confirmAddVertex(): void;
  removeVertex(id: string): void;
  deleteEdge(edgeKey: string): void;
  mergeSelected(id: string): void;
  renameParcel(id: string, name: string): void;
  setParcelNotes(id: string, notes: string): void;
  setParcelColor(id: string, color: string | null): void;
  setParcelOpacity(v: number): void;
  /** Only present when the host can delete the land. */
  deleteLand?: () => void;
  makeCorner(id: string): void;
  pickBg(): void;
  importFile(): void;
  exportPdf(): void;
  editBg(mode: BgEditMode): void;
  updateBg(patch: Partial<BgImage>, label: string): void;
  removeBg(): void;
  /** Downloads the background image as a file. */
  saveBg(): void;
  pickModel(): void;
  selectModel(id: string): void;
  updateModel(id: string, patch: Partial<Model3D>, label: string): void;
  duplicateModel(id: string): void;
  removeModel(id: string): void;
  focusVertex(id: string): void;
  askMerge(edgeKey: string): void;
  toggleLock(edgeKey: string): void;
  /** Locks (or unlocks) every boundary edge of a parcel. */
  toggleParcelLock(parcelId: string): void;
  toggleAreas(): void;
  toggleLengths(): void;
  set3d(on: boolean): void;
  doFit(): void;
  doSplit(): void;
  finishDraw(): void;
  applyPen(): void;
  /** Rescales the whole land so the reference line measures `realLen` metres. */
  applyScale(realLen: number): void;
  resetScale(): void;
  renameRuler(id: string, title: string): void;
  removeRuler(id: string): void;
  rescaleRuler(id: string, realLen: number): void;
  undoPen(): void;
  clearPen(): void;
  newLand(): void;
}
