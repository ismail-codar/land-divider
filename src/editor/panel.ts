// Content of the detail panel (bottom sheet on phones, right panel on wide screens).
import { ACC, ACC7, BAD, BG, INK, INK2, LINE, MUTED, POS, POSB, WRN, WRNB } from './constants';
import { fA, fD, fDn, fL } from './format';
import { hyp, sArea } from './geometry';
import type { SplitCheck } from './model';
import { penPreview } from './pen';
import { edgeDraggable, edgeInfo, edgeName, neighborsOfV, parcelLocked, vLocked, vName } from './model';
import type { EdgeMap, EditorActions, EditorState, PanelKind } from './types';

export interface PanelAction { checked?: boolean; icon: string; label: string; onClick: () => void; flex: number; bg: string; fg: string; bd: string; op: number }
export interface PanelBanner { icon: string; title: string; text: string; fg: string; bg: string }
export interface PanelSide { short: string; owner: string; area: string; delta: string; dfg: string; dbg: string; onClick: () => void }
export interface PanelStep { n: string; label: string; bar: string; fg: string }
export interface PanelNote { icon: string; fg: string; text: string }
export interface PanelRow { k: string; v: string }
export interface PanelListItem { id: string; short: string; area: string; locked: boolean; onClick: () => void; onRename: (name: string) => void; onToggleLock: () => void }

export interface PanelContent {
  kicker: string;
  kc: string;
  title: string;
  /** Makes the title editable in place (parcel name). */
  onRename?: (name: string) => void;
  value: string;
  valueSub: string;
  banner: PanelBanner | null;
  sides: PanelSide[] | null;
  steps: PanelStep[] | null;
  note: PanelNote | null;
  actions: PanelAction[] | null;
  rows: PanelRow[] | null;
  /** Editable notes textarea (saved on blur). */
  notes: { key: string; value: string; onSave: (text: string) => void } | null;
  rowsTitle: string;
  list: PanelListItem[] | null;
  /** Background image section of the land summary: opacity combo (null = no image) and its operations. */
  bg: { opacity: number | null; onOpacity: (v: number) => void; actions: PanelAction[] } | null;
  /** Surface polygons section of the land summary: fill opacity combo and the move / resize-all operation. */
  polys: { opacity: number; onOpacity: (v: number) => void; actions: PanelAction[] } | null;
  /** Colour swatches (value = current hex or null for the default grey). */
  colors: { value: string | null; onPick: (hex: string | null) => void } | null;
  /** Scale tool form: measured length of the reference line and the apply callback. */
  scale: { measured: number | null; onApply: (realLen: number) => void } | null;
}

const primary = (icon: string, label: string, onClick: () => void, flex?: number): PanelAction =>
  ({ icon, label, onClick, flex: flex || 1, bg: ACC, fg: BG, bd: ACC, op: 1 });
const secondary = (icon: string, label: string, onClick: () => void, flex?: number, disabled?: boolean): PanelAction =>
  ({ icon, label, onClick: disabled ? () => {} : onClick, flex: flex || 1, bg: 'transparent', fg: INK, bd: LINE, op: disabled ? 0.45 : 1 });

const lockBanner = (title: string, text: string): PanelBanner => ({ icon: 'icon-lock', title, text, fg: INK, bg: MUTED });

export function buildPanel(
  st: EditorState,
  E: EdgeMap,
  areas: Record<string, number>,
  kind: PanelKind,
  chk: SplitCheck | null,
  act: EditorActions,
): PanelContent {
  const base: PanelContent = {
    kicker: '', kc: INK2, title: '', value: '', valueSub: '', banner: null, sides: null,
    steps: null, note: null, actions: null, rows: null, notes: null, rowsTitle: '', list: null, bg: null, polys: null, colors: null, scale: null,
  };

  const side = (pid: string): PanelSide => {
    const p = st.parcels.find((x) => x.id === pid)!;
    const dr = st.drag;
    let delta = '', dfg = INK, dbg = 'transparent';
    if (dr && dr.before[pid] != null) {
      const d = areas[pid] - dr.before[pid];
      if (Math.abs(d) >= 0.5) {
        delta = fD(d);
        dfg = d > 0 ? POS : WRN;
        dbg = d > 0 ? POSB : WRNB;
      }
    }
    return { short: p.name, owner: p.owner || 'Atanmamış', area: fA(areas[pid]), delta, dfg, dbg, onClick: () => act.selectParcel(pid) };
  };

  if (kind === 'draw') {
    return {
      ...base,
      kicker: 'Arazi çiz',
      title: st.drawPts.length + ' köşe',
      value: st.drawPts.length >= 3 ? fA(Math.abs(sArea(st.drawPts))) : '—',
      note: { icon: 'icon-info', fg: INK2, text: 'Her köşe için haritaya dokunun. İlk noktaya dokunmak sınırı kapatır.' },
      actions: [
        secondary('icon-x', 'İptal', act.exitTool),
        { ...primary('icon-check', 'Araziyi Tamamla', act.finishDraw, 1.6), op: st.drawPts.length >= 3 ? 1 : 0.45 },
      ],
    };
  }

  if (kind === 'scale') {
    const sp = st.scalePts, m = sp.length === 2 ? hyp(sp[0], sp[1]) : null;
    return {
      ...base,
      kicker: 'Yeniden ölçeklendir',
      title: sp.length === 2 ? 'Çizgi hazır' : sp.length === 1 ? 'İkinci noktayı seçin' : 'Birinci noktayı seçin',
      value: m != null ? fL(m) : '—',
      valueSub: m != null ? 'şu an ölçülen' : '',
      note: { icon: 'icon-info', fg: INK2, text: m != null ? 'Çizginin gerçek uzunluğunu girin; tüm sınırlar ve alanlar buna göre yeniden hesaplanır.' : 'Bilinen bir mesafenin iki ucuna dokunun (ör. bir kenar ya da pafta ölçeği).' },
      scale: { measured: m, onApply: act.applyScale },
      actions: [
        secondary('icon-x', 'İptal', act.exitTool),
        secondary('icon-undo-2', 'Çizgiyi sıfırla', act.resetScale, 1, !sp.length),
      ],
    };
  }

  if (kind === 'ruler') {
    const r = st.rulers?.find((x) => x.id === st.rulerSel);
    if (!r) return base;
    const m = hyp(r.a, r.b);
    return {
      ...base,
      kicker: 'Ölçek çizgisi',
      title: r.title,
      onRename: (n) => act.renameRuler(r.id, n),
      value: fL(m),
      valueSub: 'çizgi uzunluğu',
      note: { icon: 'icon-info', fg: INK2, text: 'Gerçek uzunluğu değiştirip uygulayarak araziyi yeniden ölçeklendirebilirsiniz.' },
      scale: { measured: m, onApply: (len) => act.rescaleRuler(r.id, len) },
      actions: [secondary('icon-trash-2', 'Çizgiyi sil', () => act.removeRuler(r.id))],
    };
  }

  if (kind === 'xform') {
    return {
      ...base,
      kicker: 'Yüzey poligonları',
      title: 'Toptan taşı / boyutlandır',
      value: fA(st.landArea),
      valueSub: fDn(st.landArea),
      note: { icon: 'icon-info', fg: INK2, text: 'Poligonları sürükleyerek taşıyın, çerçevenin köşelerinden orantılı boyutlandırın. Ölçek çizgileri ve 3D modeller birlikte gelir; arkaplan resmi yerinde kalır. Geri almak için Ctrl+Z.' },
      actions: [primary('icon-check', 'Bitti', act.exitTool)],
    };
  }

  if (kind === 'pen') {
    const r = penPreview(st), n = st.penStrokes.length;
    return {
      ...base,
      kicker: 'Kalem',
      title: n + ' çizgi',
      value: r.added ? '+' + r.added + ' parsel' : '—',
      note: r.added && !r.ok
        ? { icon: 'icon-triangle-alert', fg: BAD, text: r.msg }
        : {
          icon: 'icon-info', fg: INK2,
          text: r.ok ? 'Önizlemeyi kontrol edin; çizgiler sınırlarla ve birbirleriyle kesiştikleri yerden bölünür.' : r.msg,
        },
      actions: [
        secondary('icon-x', 'İptal', act.exitTool),
        secondary('icon-undo-2', 'Son çizgi', act.undoPen, 1, !n),
        { ...primary('icon-check', 'Parsellere Ayır', act.applyPen, 1.6), op: r.ok ? 1 : 0.45 },
      ],
    };
  }

  if (kind === 'addv') {
    const e = edgeInfo(st, st.addPrev!.key)!;
    const t = st.addPrev!.t;
    return {
      ...base,
      kicker: 'Köşe ekle',
      title: edgeName(st, st.addPrev!.key),
      value: fL(e.len * t) + ' / ' + fL(e.len * (1 - t)),
      note: { icon: 'icon-move-horizontal', fg: INK2, text: 'Tutamacı sınır boyunca sürükleyerek konumlandırın.' },
      actions: [secondary('icon-x', 'İptal', act.cancelAddVertex), primary('icon-circle-plus', 'Ekle', act.confirmAddVertex, 1.6)],
    };
  }

  if (kind === 'split') {
    const sp = st.split!, p = st.parcels.find((x) => x.id === sp.pid)!;
    const stepN = !sp.p1 ? 1 : !sp.p2 ? 2 : 3;
    const steps = [['1', 'Parsel seç'], ['2', 'Başlangıç'], ['3', 'Bitiş'], ['4', 'Onayla']].map(([n, l], i) => {
      const done = i < stepN, cur = i === stepN;
      return { n, label: l, bar: done || cur ? ACC : 'transparent', fg: done || cur ? INK : INK2 };
    });
    const ok = !!(chk && chk.ok);
    return {
      ...base,
      kicker: 'Parseli böl',
      title: p.name,
      value: fA(areas[p.id]),
      valueSub: ok ? '≈ ' + fA(chk!.A1!) + ' + ' + fA(chk!.A2!) : '',
      steps,
      note: chk && !chk.ok
        ? { icon: 'icon-triangle-alert', fg: BAD, text: chk.msg! }
        : {
          icon: 'icon-info', fg: INK2,
          text: !sp.p1 ? 'Parsel sınırında bir noktaya dokunun; en yakın sınıra yapışır.' : !sp.p2 ? 'Karşı sınırda ikinci noktaya dokunun.' : 'Noktaları sürükleyerek ayarlayabilirsiniz.',
        },
      actions: [secondary('icon-x', 'İptal', act.exitTool), { ...primary('icon-scissors', 'Parseli Böl', act.doSplit, 1.6), op: ok ? 1 : 0.45 }],
    };
  }

  if (kind === 'drag') {
    const dr = st.drag!;
    const ids = Object.keys(dr.before).filter((id) => Math.abs(areas[id] - dr.before[id]) >= 0.5);
    return {
      ...base,
      kicker: dr.ghost ? 'Geçersiz konum' : dr.kind === 'vertex' ? 'Köşe taşınıyor' : 'Sınır taşınıyor',
      kc: dr.ghost ? BAD : ACC7,
      title: ids.length
        ? ids.map((id) => st.parcels.find((x) => x.id === id)!.name + ' ' + fD(areas[id] - dr.before[id])).join('  ·  ')
        : '—',
      value: '',
    };
  }

  if (kind === 'model') {
    const m = st.models?.find((x) => x.id === st.modelSel);
    if (!m) return base;
    const s = m.scale, deg = ((Math.round((m.rot * 180) / Math.PI) % 360) + 360) % 360;
    return {
      ...base,
      kicker: '3D model',
      title: m.name,
      value: fL(m.size.w * s) + ' × ' + fL(m.size.d * s),
      valueSub: 'Yükseklik ' + fL(m.size.h * s),
      note: { icon: 'icon-move', fg: INK2, text: 'Modeli sürükleyerek taşıyın, köşelerden boyutlandırın, yuvarlak tutamaçla döndürün. 2D ve 3D görünümde aynı şekilde çalışır.' },
      actions: [
        secondary('icon-rotate-cw', '90° döndür', () => act.updateModel(m.id, { rot: Math.atan2(Math.cos(m.rot), -Math.sin(m.rot)) }, 'Model döndürme')),
        secondary('icon-ruler', 'Gerçek boyuta getir (1:1)', () => act.updateModel(m.id, { scale: 1 }, 'Model ölçeği'), 1, Math.abs(s - 1) < 1e-6),
        secondary('icon-copy', 'Çoğalt', () => act.duplicateModel(m.id)),
        secondary('icon-trash-2', 'Modeli sil', () => act.removeModel(m.id)),
      ],
      rowsTitle: 'Model bilgileri',
      rows: [
        { k: 'Genişlik', v: fL(m.size.w * s) },
        { k: 'Derinlik', v: fL(m.size.d * s) },
        { k: 'Yükseklik', v: fL(m.size.h * s) },
        { k: 'Ölçek', v: '%' + (s * 100 >= 10 ? Math.round(s * 100) : (s * 100).toFixed(1).replace('.', ',')) },
        { k: 'Açı', v: deg + '°' },
      ],
    };
  }

  if (kind === 'parcel') {
    const p = st.parcels.find((x) => x.id === st.sel!.id);
    if (!p) return base;
    const a = areas[p.id], lk = parcelLocked(st, p.id);
    const nb = [...new Set(Object.values(E).filter((e) => e.ps.length === 2 && e.ps.includes(p.id)).map((e) => e.ps.find((x) => x !== p.id)!))]
      .map((id) => st.parcels.find((x) => x.id === id)!.name);
    const per = p.ring.reduce((s, id, i) => s + hyp(st.verts[id], st.verts[p.ring[(i + 1) % p.ring.length]]), 0);
    return {
      ...base,
      kicker: 'Parsel',
      title: p.name,
      onRename: (n) => act.renameParcel(p.id, n),
      value: fA(a),
      valueSub: fDn(a),
      banner: lk ? lockBanner('Kilitli parsel', 'Kenarları düzenlemeye kapalı; bölme ve birleştirme için önce kilidi açın.') : null,
      actions: [
        lk ? secondary('icon-scissors', 'Böl', () => act.setTool('split'), 1.2, true) : primary('icon-scissors', 'Böl', () => act.setTool('split'), 1.2),
        secondary('icon-merge', 'Birleştir', () => act.mergeSelected(p.id), 1, lk),
        secondary(lk ? 'icon-lock-open' : 'icon-lock', lk ? 'Kilidi aç' : 'Kilitle', () => act.toggleParcelLock(p.id)),
      ],
      colors: { value: p.color ?? null, onPick: (hex) => act.setParcelColor(p.id, hex) },
      notes: { key: p.id + '|' + (p.notes ?? ''), value: p.notes ?? '', onSave: (t) => act.setParcelNotes(p.id, t) },
      rowsTitle: 'Parsel bilgileri',
      rows: [
        { k: 'Mevcut', v: fA(a) + ' · ' + fDn(a) },
        { k: 'Çevre', v: fL(per) },
        { k: 'Köşe sayısı', v: String(p.ring.length) },
        { k: 'Komşu parseller', v: nb.join(', ') || '—' },
      ],
    };
  }

  if (kind === 'edge') {
    const e = edgeInfo(st, st.sel!.id);
    if (!e) return base;
    const outer = e.ps.length < 2, lk = st.locked.includes(e.k), drg = edgeDraggable(st, e.k);
    const banner = lk ? lockBanner('Kilitli sınır', 'Kilidi açılana kadar bu sınır ve köşeleri taşınamaz.') : null;
    const canDel = !outer && !lk;
    const actions = [
      canDel ? primary('icon-trash-2', 'Sınırı sil', () => act.deleteEdge(e.k), 1.6) : secondary('icon-trash-2', 'Sınırı sil', () => act.deleteEdge(e.k), 1, true),
      secondary('icon-circle-plus', 'Köşe ekle', () => act.startAddVertex(e.k), 1, lk),
      secondary(lk ? 'icon-lock-open' : 'icon-lock', lk ? 'Kilidi aç' : 'Kilitle', () => act.toggleLock(e.k)),
    ];
    return {
      ...base,
      kicker: outer ? 'Dış sınır' : 'Ortak sınır',
      title: edgeName(st, e.k),
      value: fL(e.len),
      banner,
      sides: e.ps.map(side),
      note: drg ? { icon: 'icon-move-vertical', fg: INK2, text: outer ? 'Sınırı tutup sürükleyin; arazi kenarı paralel taşınır, üzerindeki köşeler birlikte kayar.' : 'Sınırı tutup sürükleyin; kendi eksenine dik yönde taşınır.' } : null,
      actions,
    };
  }

  if (kind === 'vertex') {
    const id = st.sel!.id, v = st.verts[id];
    if (!v) return base;
    const ps = st.parcels.filter((p) => p.ring.includes(id));
    const n = neighborsOfV(st, id).length;
    const lock = vLocked(st, id);
    const removable = n === 2 && (v.c !== 'fixed' || st.land.length > 3);
    const typ = v.c === 'fixed' ? 'Arazi köşesi' : Array.isArray(v.c) ? 'Dış sınır boyunca kayar' : 'Serbest';
    return {
      ...base,
      kicker: typ,
      title: vName(st, id),
      value: n + ' sınır',
      valueSub: ps.length + ' parsel',
      banner: null,
      sides: ps.map((p) => side(p.id)),
      note: lock ? null : {
        icon: 'icon-move', fg: INK2,
        text: v.c === 'fixed' ? 'Köşeyi sürükleyin; arazi sınırı ve üzerindeki köşeler birlikte güncellenir.' : Array.isArray(v.c) ? 'Köşeyi sürükleyin; dış sınırdan ayrılmadan kayar.' : 'Köşeyi sürükleyin; bağlı sınırlar ve alanlar canlı güncellenir.',
      },
      actions: [
        secondary('icon-circle-minus', 'Köşeyi kaldır', () => act.removeVertex(id), 1, !removable),
        secondary('icon-scan', 'Köşeye odaklan', () => act.focusVertex(id)),
      ],
    };
  }

  /** Background image operations (shown under the parcel list of the land summary). */
  function bgSection(): PanelContent['bg'] {
    const bg = st.bg;
    if (!bg) return { opacity: null, onOpacity: () => {}, actions: [secondary('icon-image-plus', 'Arkaplan resmi ekle', act.pickBg)] };
    const lk = !!bg.locked;
    return {
      opacity: bg.opacity,
      onOpacity: (v) => act.updateBg({ opacity: v }, 'Arkaplan saydamlığı'),
      actions: [
        secondary(lk ? 'icon-lock-open' : 'icon-lock', lk ? 'Kilidi aç' : 'Kilitle', () => act.updateBg({ locked: !lk }, lk ? 'Arkaplan kilidi açma' : 'Arkaplan kilitleme')),
        secondary('icon-move', 'Taşı / boyutlandır', () => act.editBg('move'), 1, lk),
        secondary('icon-crop', 'Kırp', () => act.editBg('crop'), 1, lk),
        secondary('icon-rotate-cw', '90° döndür', () => act.updateBg({ rot: Math.atan2(Math.cos(bg.rot), -Math.sin(bg.rot)) }, 'Arkaplan döndürme'), 1, lk),
        ...(bg.rot ? [secondary('icon-rotate-ccw', 'Döndürmeyi sıfırla', () => act.updateBg({ rot: 0 }, 'Arkaplan döndürme'), 1, lk)] : []),
        secondary(bg.hidden ? 'icon-eye' : 'icon-eye-off', bg.hidden ? 'Göster' : 'Gizle', () => act.updateBg({ hidden: !bg.hidden }, 'Arkaplan görünürlüğü')),
        secondary('icon-file-down', 'Resmi kaydet', act.saveBg),
        secondary('icon-image', 'Resmi değiştir', act.pickBg, 1, lk),
        secondary('icon-trash-2', 'Arkaplanı kaldır', act.removeBg, 1, lk),
      ],
    };
  }

  // Nothing selected: land summary + parcel list.
  const list = st.parcels.slice().sort((a, b) => a.num - b.num).map((p) => {
    const locked = parcelLocked(st, p.id);
    return { id: p.id, short: p.name, area: fA(areas[p.id]), locked, onClick: () => act.selectParcel(p.id), onRename: (n: string) => act.renameParcel(p.id, n), onToggleLock: () => act.toggleParcelLock(p.id) };
  });
  return {
    ...base,
    kicker: 'Arazi özeti',
    title: st.parcels.length + ' parsel',
    value: fA(st.landArea),
    valueSub: fDn(st.landArea),
    list,
    bg: bgSection(),
    polys: {
      opacity: st.parcelOpacity ?? 1,
      onOpacity: act.setParcelOpacity,
      actions: [
        { ...secondary('icon-tag', 'Alan etiketleri', act.toggleAreas), checked: st.showAreas },
        { ...secondary('icon-ruler', 'Sınır uzunlukları', act.toggleLengths), checked: st.showLengths },
        secondary('icon-move', 'Toptan taşı / boyutlandır', () => act.setTool('xform')),
      ],
    },
  };
}
