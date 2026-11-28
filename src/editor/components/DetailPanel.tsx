import { useState, type PointerEventHandler } from 'react';
import { ACC, ACC1, ACC7, BG, INK, INK2, LINE } from '../constants';
import type {
  PanelAction, PanelBanner, PanelContent, PanelListItem, PanelNote, PanelRow, PanelSide, PanelStep,
} from '../panel';
import { PARCEL_COLORS } from '../constants';
import Icon from './Icon';

/** Frame geometry for the panel: bottom sheet on phones, right column on wide layouts. */
export interface PanelFrame {
  l: number; t: number; w: number; h: number;
  borderTop: string; borderLeft: string; shadow: string; transition: string; headerPadding: string;
}

export interface SheetHandlers {
  onPointerDown: PointerEventHandler<HTMLDivElement>;
  onPointerMove: PointerEventHandler<HTMLDivElement>;
  onPointerUp: PointerEventHandler<HTMLDivElement>;
}

const LINE25 = 'rgba(32,30,29,0.25)';
const overline = { fontSize: 12, fontWeight: 600, letterSpacing: '0.08em', textTransform: 'uppercase' } as const;
const tabular = { fontVariantNumeric: 'tabular-nums' } as const;

export default function DetailPanel({ frame, pc, phone, sheet }: { frame: PanelFrame; pc: PanelContent; phone: boolean; sheet: SheetHandlers }) {
  const drag = { ...sheet, onPointerCancel: sheet.onPointerUp };
  return (
    <div style={{ position: 'absolute', left: frame.l, top: frame.t, width: frame.w, height: frame.h, display: 'flex', flexDirection: 'column', background: BG, borderTop: frame.borderTop, borderLeft: frame.borderLeft, boxShadow: frame.shadow, transition: frame.transition, overflow: 'hidden' }}>
      {phone && (
        <div {...drag} style={{ flex: 'none', height: 20, display: 'flex', alignItems: 'center', justifyContent: 'center', touchAction: 'none', cursor: 'grab' }}>
          <div style={{ width: 40, height: 4, background: '#9b9797' }} />
        </div>
      )}
      <div {...drag} style={{ flex: 'none', display: 'flex', alignItems: 'center', gap: 12, padding: frame.headerPadding, minHeight: 52, touchAction: 'none' }}>
        <div style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: 2 }}>
          <div style={{ ...overline, color: pc.kc }}>{pc.kicker}</div>
          <PanelTitle key={pc.title} title={pc.title} onRename={pc.onRename} />
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: 2, ...tabular }}>
          <div style={{ fontSize: 18, fontWeight: 800, whiteSpace: 'nowrap' }}>{pc.value}</div>
          {pc.valueSub && <div style={{ fontSize: 12, color: INK2, whiteSpace: 'nowrap' }}>{pc.valueSub}</div>}
        </div>
      </div>
      <div style={{ flex: 1, minHeight: 0, overflowY: 'auto', overflowX: 'hidden', display: 'flex', flexDirection: 'column', gap: 16, padding: '4px 16px 24px', touchAction: 'pan-y' }}>
        {pc.banner && <Banner b={pc.banner} />}
        {pc.sides && <SideList sides={pc.sides} />}
        {pc.steps && <StepBar steps={pc.steps} />}
        {pc.note && <Note n={pc.note} />}
        {pc.scale && <ScaleForm key={pc.scale.measured ?? 'none'} measured={pc.scale.measured} onApply={pc.scale.onApply} />}
        {pc.actions && <ActionRow actions={pc.actions} />}
        {pc.colors && <ColorPicker c={pc.colors} />}
        {pc.rows && <InfoRows title={pc.rowsTitle} rows={pc.rows} />}
        {pc.notes && <Notes n={pc.notes} />}
        {pc.list && <ParcelList items={pc.list} />}
        {pc.polys && <OpacitySection title="Yüzey Poligonları" label="Poligon saydamlığı" {...pc.polys} opacity={pc.polys.opacity} />}
        {pc.bg && <OpacitySection title="Arkaplan" label="Arkaplan saydamlığı" {...pc.bg} />}
      </div>
    </div>
  );
}

const titleText = { fontSize: 18, fontWeight: 800, lineHeight: 1.15 } as const;
const ellipsis = { whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' } as const;

/** Panel title; turns into a text field on click when it can be renamed. Enter / blur saves, Escape cancels. */
function PanelTitle({ title, onRename }: { title: string; onRename?: (name: string) => void }) {
  const [draft, setDraft] = useState<string | null>(null);
  if (!onRename) return <div style={{ ...titleText, ...ellipsis }}>{title}</div>;
  const stop = { onPointerDown: (e: { stopPropagation(): void }) => e.stopPropagation() };
  if (draft === null)
    return (
      <div {...stop} onClick={() => setDraft(title)} title="Adı değiştir" className="hv-ink07" style={{ ...titleText, display: 'flex', alignItems: 'center', gap: 6, minWidth: 0, margin: '0 -4px', padding: '0 4px', cursor: 'text' }}>
        <span style={ellipsis}>{title}</span>
        <Icon name="icon-pencil" size={13} style={{ color: INK2, flexShrink: 0 }} />
      </div>
    );
  const done = (save: boolean) => {
    const n = draft.trim();
    setDraft(null);
    if (save && n && n !== title) onRename(n);
  };
  return (
    <input
      {...stop}
      autoFocus
      value={draft}
      maxLength={60}
      aria-label="Parsel adı"
      onFocus={(e) => e.currentTarget.select()}
      onChange={(e) => setDraft(e.target.value)}
      onBlur={() => done(true)}
      onKeyDown={(e) => {
        if (e.key === 'Enter') done(true);
        else if (e.key === 'Escape') done(false);
      }}
      style={{ ...titleText, fontFamily: 'inherit', width: '100%', boxSizing: 'border-box', margin: '0 -4px', padding: '0 4px', border: 'none', outline: '2px solid ' + ACC, background: '#fff', borderRadius: 0, color: INK }}
    />
  );
}

function Banner({ b }: { b: PanelBanner }) {
  return (
    <div style={{ display: 'flex', gap: 10, alignItems: 'flex-start', padding: 12, background: b.bg, color: b.fg, borderLeft: 0, borderTop: '2px solid ' + b.fg }}>
      <Icon name={b.icon} size={18} style={{ marginTop: 1 }} />
      <div style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
        <div style={{ fontWeight: 800 }}>{b.title}</div>
        <div style={{ fontSize: 13, textWrap: 'pretty' }}>{b.text}</div>
      </div>
    </div>
  );
}

function SideList({ sides }: { sides: PanelSide[] }) {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', borderTop: '2px solid ' + LINE }}>
      {sides.map((sd) => (
        <div key={sd.short} onClick={sd.onClick} className="ac-ink07" style={{ display: 'flex', alignItems: 'center', gap: 12, minHeight: 48, borderBottom: '1px solid ' + LINE, cursor: 'pointer' }}>
          <div style={{ fontWeight: 800, minWidth: 40, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', maxWidth: '45%' }}>{sd.short}</div>
          <div style={{ flex: 1, color: INK2, fontSize: 13 }}>{sd.owner}</div>
          <div style={{ fontWeight: 600, ...tabular }}>{sd.area}</div>
          {sd.delta && <div style={{ fontSize: 12, fontWeight: 800, padding: '1px 6px', background: sd.dbg, color: sd.dfg }}>{sd.delta}</div>}
        </div>
      ))}
    </div>
  );
}

function StepBar({ steps }: { steps: PanelStep[] }) {
  return (
    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4,minmax(0,1fr))', borderTop: '2px solid ' + LINE }}>
      {steps.map((sp) => (
        <div key={sp.n} style={{ display: 'flex', flexDirection: 'column', gap: 4, padding: '8px 6px 0 0', borderTop: '3px solid ' + sp.bar, marginTop: -2 }}>
          <div style={{ fontSize: 12, fontWeight: 800, color: sp.fg }}>{sp.n}</div>
          <div style={{ fontSize: 12, lineHeight: 1.25, color: sp.fg }}>{sp.label}</div>
        </div>
      ))}
    </div>
  );
}

function Note({ n }: { n: PanelNote }) {
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 13, color: n.fg }}>
      <Icon name={n.icon} size={16} />
      <span style={{ textWrap: 'pretty' }}>{n.text}</span>
    </div>
  );
}

function ActionRow({ actions }: { actions: PanelAction[] }) {
  // One full-width button per row, primary action first: every label fits on any panel width,
  // so nothing is ever truncated.
  const ordered = [...actions].sort((a, b) => Number(b.bg !== 'transparent') - Number(a.bg !== 'transparent'));
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
      {ordered.map((a) => (
        <div key={a.label} role="button" onClick={a.onClick} className="ac-dim" style={{ display: 'flex', alignItems: 'center', gap: 10, minHeight: 48, padding: '0 14px', cursor: 'pointer', fontWeight: 800, fontSize: 14, background: a.bg, color: a.fg, border: '1px solid ' + a.bd, opacity: a.op }}>
          <Icon name={a.icon} size={18} style={{ flex: 'none' }} />
          <span style={{ flex: 1 }}>{a.label}</span>
          {a.checked && <Icon name="icon-check" size={18} style={{ flex: 'none', color: ACC }} />}
        </div>
      ))}
    </div>
  );
}

/** Real-length field of the scale tool; Enter or the button applies it. */
function ScaleForm({ measured, onApply }: { measured: number | null; onApply: (realLen: number) => void }) {
  const [txt, setTxt] = useState('');
  const v = parseFloat(txt.replace(',', '.'));
  const ok = measured != null && Number.isFinite(v) && v > 0;
  const go = () => ok && onApply(v);
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 8, opacity: measured != null ? 1 : 0.45 }}>
      <div style={{ ...overline, color: INK2 }}>Gerçek uzunluk</div>
      <div style={{ display: 'flex', gap: 8 }}>
        <div style={{ flex: 1, display: 'flex', alignItems: 'center', border: '1px solid ' + LINE, background: '#fff', minWidth: 0 }}>
          <input
            inputMode="decimal"
            disabled={measured == null}
            value={txt}
            placeholder="örn. 125,5"
            aria-label="Gerçek uzunluk (metre)"
            onPointerDown={(e) => e.stopPropagation()}
            onChange={(e) => setTxt(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && go()}
            style={{ flex: 1, minWidth: 0, height: 46, padding: '0 12px', border: 'none', outline: 'none', background: 'transparent', color: INK, font: 'inherit', fontSize: 16, ...tabular }}
          />
          <span style={{ padding: '0 12px', color: INK2, fontWeight: 600 }}>m</span>
        </div>
        <div role="button" onClick={go} className="ac-dim" style={{ display: 'flex', alignItems: 'center', gap: 8, height: 48, padding: '0 16px', cursor: ok ? 'pointer' : 'default', fontWeight: 800, fontSize: 14, background: ACC, color: BG, opacity: ok ? 1 : 0.45 }}>
          <Icon name="icon-check" size={18} />Uygula
        </div>
      </div>
      {ok && <div style={{ fontSize: 13, color: INK2, ...tabular }}>Ölçek çarpanı: ×{(v / measured!).toFixed(4).replace('.', ',')} · alanlar ×{((v / measured!) ** 2).toFixed(4).replace('.', ',')}</div>}
    </div>
  );
}

/** Parcel colour swatches; the first one clears the colour (default grey). */
function ColorPicker({ c }: { c: NonNullable<PanelContent['colors']> }) {
  const sw = (hex: string | null, name: string) => {
    const on = c.value === hex;
    return (
      <button
        key={name}
        type="button"
        onClick={() => c.onPick(hex)}
        aria-label={name}
        aria-pressed={on}
        title={name}
        style={{ width: 36, height: 36, padding: 0, cursor: 'pointer', background: hex ?? '#f0eeee', border: '1px solid ' + LINE, outline: on ? '3px solid ' + ACC : 'none', outlineOffset: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', color: INK2 }}
      >
        {hex == null && <Icon name="icon-x" size={14} />}
      </button>
    );
  };
  return (
    <div style={{ display: 'flex', flexDirection: 'column' }}>
      <div style={{ ...overline, color: INK2, paddingBottom: 6, borderBottom: '2px solid ' + LINE }}>Renk</div>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginTop: 10 }}>
        {sw(null, 'Renksiz')}
        {PARCEL_COLORS.map((x) => sw(x.hex, x.name))}
      </div>
    </div>
  );
}

const OPACITIES = [1, 0.9, 0.8, 0.7, 0.6, 0.5, 0.4, 0.3, 0.2, 0.1];

/** Collapsible section (closed by default) with an opacity combo in its header and a row of operations. */
function OpacitySection({ title, label, opacity, onOpacity, actions }: { title: string; label: string; opacity: number | null; onOpacity: (v: number) => void; actions: PanelAction[] }) {
  const [open, setOpen] = useState(false);
  const opts = opacity != null && !OPACITIES.includes(opacity) ? [...OPACITIES, opacity].sort((a, b) => b - a) : OPACITIES;
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
      <div style={{ ...overline, color: INK2, paddingBottom: 6, borderBottom: '2px solid ' + LINE, display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
        <button type="button" onClick={() => setOpen(!open)} aria-expanded={open} style={{ display: 'flex', alignItems: 'center', gap: 6, padding: 0, border: 'none', background: 'transparent', color: 'inherit', font: 'inherit', letterSpacing: 'inherit', textTransform: 'inherit', cursor: 'pointer' }}>
          <Icon name="icon-chevron-right" size={16} style={{ transform: open ? 'rotate(90deg)' : 'none', transition: 'transform 0.15s' }} />
          <span>{title}</span>
        </button>
        {open && opacity != null && (
          <label style={{ display: 'flex', alignItems: 'center', gap: 6, textTransform: 'none', letterSpacing: 0, fontWeight: 600 }}>
            Saydamlık
            <select
              value={opacity}
              onChange={(e) => onOpacity(parseFloat(e.target.value))}
              onPointerDown={(e) => e.stopPropagation()}
              aria-label={label}
              style={{ height: 28, padding: '0 4px', border: '1px solid ' + LINE, background: '#fff', color: INK, font: 'inherit', fontSize: 13, fontWeight: 600 }}
            >
              {opts.map((v) => <option key={v} value={v}>%{Math.round(v * 100)}</option>)}
            </select>
          </label>
        )}
      </div>
      {open && <ActionRow actions={actions} />}
    </div>
  );
}

function Notes({ n }: { n: NonNullable<PanelContent['notes']> }) {
  return (
    <div style={{ display: 'flex', flexDirection: 'column' }}>
      <div style={{ ...overline, color: INK2, paddingBottom: 6, borderBottom: '2px solid ' + LINE }}>Notlar</div>
      <textarea
        key={n.key}
        defaultValue={n.value}
        onBlur={(e) => n.onSave(e.currentTarget.value)}
        onPointerDown={(e) => e.stopPropagation()}
        placeholder="Parsel için not ekleyin"
        rows={4}
        style={{ marginTop: 8, width: '100%', boxSizing: 'border-box', resize: 'vertical', padding: 10, border: '1px solid ' + LINE, background: 'transparent', color: INK, font: 'inherit', fontSize: 14, userSelect: 'text', WebkitUserSelect: 'text' }}
      />
    </div>
  );
}

function InfoRows({ title, rows }: { title: string; rows: PanelRow[] }) {
  return (
    <div style={{ display: 'flex', flexDirection: 'column' }}>
      <div style={{ ...overline, color: INK2, paddingBottom: 6, borderBottom: '2px solid ' + LINE }}>{title}</div>
      {rows.map((r) => (
        <div key={r.k} style={{ display: 'flex', justifyContent: 'space-between', gap: 12, minHeight: 40, alignItems: 'center', borderBottom: '1px solid ' + LINE25 }}>
          <span style={{ color: INK2 }}>{r.k}</span>
          <span style={{ fontWeight: 600, textAlign: 'right', ...tabular }}>{r.v}</span>
        </div>
      ))}
    </div>
  );
}

const listCols = { display: 'grid', gridTemplateColumns: 'minmax(0,1fr) auto 36px 64px', gap: 8 } as const;

/** Parcel name in the list: the pencil turns it into a text field (Enter / blur saves, Escape cancels). */
function ListName({ name, onRename }: { name: string; onRename: (name: string) => void }) {
  const [draft, setDraft] = useState<string | null>(null);
  const stop = (e: { stopPropagation(): void }) => e.stopPropagation();
  if (draft === null)
    return (
      <span role="button" title="Adı değiştir" onClick={(e) => { stop(e); setDraft(name); }} style={{ display: 'flex', alignItems: 'center', gap: 6, minWidth: 0, cursor: 'text' }}>
        <span style={{ fontWeight: 800, ...ellipsis }}>{name}</span>
        <Icon name="icon-pencil" size={13} style={{ flexShrink: 0, color: INK2 }} />
      </span>
    );
  const done = (save: boolean) => {
    const n = draft.trim();
    setDraft(null);
    if (save && n && n !== name) onRename(n);
  };
  return (
    <input
      autoFocus
      value={draft}
      maxLength={60}
      aria-label="Parsel adı"
      onClick={stop}
      onFocus={(e) => e.currentTarget.select()}
      onChange={(e) => setDraft(e.target.value)}
      onBlur={() => done(true)}
      onKeyDown={(e) => {
        if (e.key === 'Enter') done(true);
        else if (e.key === 'Escape') done(false);
      }}
      style={{ font: 'inherit', fontWeight: 800, width: '100%', minWidth: 0, boxSizing: 'border-box', padding: '2px 4px', border: 'none', outline: '2px solid ' + ACC, background: '#fff', borderRadius: 0, color: INK }}
    />
  );
}

function ParcelList({ items }: { items: PanelListItem[] }) {
  const [open, setOpen] = useState(true);
  return (
    <div style={{ display: 'flex', flexDirection: 'column' }}>
      <div style={{ ...listCols, ...overline, color: INK2, paddingBottom: 6, borderBottom: '2px solid ' + LINE }}>
        <button type="button" onClick={() => setOpen(!open)} aria-expanded={open} title={open ? 'Listeyi gizle' : 'Listeyi göster'} style={{ display: 'flex', alignItems: 'center', gap: 6, padding: 0, border: 'none', background: 'transparent', color: 'inherit', font: 'inherit', letterSpacing: 'inherit', textTransform: 'inherit', cursor: 'pointer' }}>
          <Icon name="icon-chevron-right" size={16} style={{ transform: open ? 'rotate(90deg)' : 'none', transition: 'transform 0.15s' }} />
          <span>Parsel</span>
        </button>
        <span>Alan</span><span /><span />
      </div>
      {open && items.map((it) => (
        <div key={it.id} style={{ ...listCols, alignItems: 'center', minHeight: 48, borderBottom: '1px solid ' + LINE25, ...tabular }}>
          <ListName name={it.short} onRename={it.onRename} />
          <span style={{ fontWeight: 600 }}>{it.area}</span>
          <button
            type="button"
            onClick={it.onToggleLock}
            aria-pressed={it.locked}
            aria-label={it.locked ? 'Kilidi aç' : 'Kilitle'}
            title={it.locked ? 'Kilidi aç: kenarlar düzenlenebilir olsun' : 'Kilitle: kenarlar düzenlemeye kapansın'}
            className="ac-ink08"
            style={{ height: 32, display: 'flex', alignItems: 'center', justifyContent: 'center', border: '1px solid ' + (it.locked ? ACC : LINE), background: it.locked ? ACC1 : 'transparent', color: it.locked ? ACC7 : INK2, cursor: 'pointer' }}
          >
            <Icon name={it.locked ? 'icon-lock' : 'icon-lock-open'} size={16} />
          </button>
          <button type="button" onClick={it.onClick} className="ac-ink08" style={{ height: 32, border: '1px solid ' + LINE, background: 'transparent', color: INK, font: 'inherit', fontSize: 13, fontWeight: 700, cursor: 'pointer' }}>Seç</button>
        </div>
      ))}
    </div>
  );
}
