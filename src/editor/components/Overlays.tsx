// Transient layers above the canvas: snackbar, action menu, merge confirmation.
import { useState } from 'react';
import { fL } from '../format';
import { ACC, ACC1, ACC7, BG, INK, INK2, LINE, SHADOW_LG } from '../constants';
import type { MenuContent } from '../menu';
import Icon from './Icon';

export interface SnackView { msg: string; action: string; x: number; y: number; w: number }

export function Snackbar({ s, onAction }: { s: SnackView; onAction: () => void }) {
  return (
    <div style={{ position: 'absolute', left: s.x, width: s.w, top: s.y, display: 'flex', alignItems: 'center', gap: 8, minHeight: 48, padding: '0 4px 0 16px', background: INK, color: BG, boxShadow: SHADOW_LG }}>
      <Icon name="icon-check" size={16} />
      <div style={{ flex: 1, fontSize: 14, fontWeight: 600, padding: '10px 0', textWrap: 'pretty' }}>{s.msg}</div>
      <div onClick={onAction} style={{ height: 40, display: 'flex', alignItems: 'center', padding: '0 12px', fontWeight: 800, color: '#ff9783', cursor: 'pointer' }}>{s.action}</div>
    </div>
  );
}

export interface MenuView extends MenuContent { x: number; y: number; w: number; pb: number; rowH: number; maxH: number; scrim: string }

export function ActionMenu({ m, onClose }: { m: MenuView; onClose: () => void }) {
  return (
    <>
      <div onClick={onClose} style={{ position: 'absolute', inset: 0, background: m.scrim }} />
      <div style={{ position: 'absolute', left: m.x, top: m.y, width: m.w, maxHeight: m.maxH, boxSizing: 'border-box', display: 'flex', flexDirection: 'column', background: BG, borderTop: '2px solid ' + INK, boxShadow: SHADOW_LG, paddingBottom: m.pb }}>
        <div style={{ flex: 'none', display: 'flex', flexDirection: 'column', gap: 2, padding: '14px 16px 10px', borderBottom: '2px solid ' + LINE }}>
          <div style={{ fontSize: 12, fontWeight: 600, letterSpacing: '0.08em', textTransform: 'uppercase', color: INK2 }}>{m.kicker}</div>
          <div style={{ fontSize: 17, fontWeight: 800 }}>{m.title}</div>
        </div>
        <div style={{ flex: 1, minHeight: 0, overflowY: 'auto', overscrollBehavior: 'contain', touchAction: 'pan-y' }}>
        {m.items.map((mi, i) => (
          <div key={i} onClick={mi.onClick} className="hv-ink06" style={{ display: 'flex', alignItems: 'center', gap: 12, minHeight: m.rowH, padding: '6px 16px', cursor: 'pointer', borderBottom: '1px solid rgba(32,30,29,0.2)', color: mi.fg, opacity: mi.op }}>
            <Icon name={mi.icon} size={19} style={{ width: 20, flex: 'none' }} />
            <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: 1 }}>
              <div style={{ fontWeight: 600, fontSize: 15 }}>{mi.label}</div>
              {mi.sub && <div style={{ fontSize: 12, color: INK2, textWrap: 'pretty' }}>{mi.sub}</div>}
            </div>
            {mi.checked && <Icon name="icon-check" size={18} style={{ color: ACC }} />}
            {mi.chev && <Icon name="icon-chevron-right" size={18} style={{ color: INK2 }} />}
          </div>
        ))}
        </div>
      </div>
    </>
  );
}

export interface ConfirmView { text: string; sub: string; choices: { label: string; active: boolean; onClick: () => void }[] }

export function MergeConfirm({ c, onCancel, onConfirm }: { c: ConfirmView; onCancel: () => void; onConfirm: () => void }) {
  const btn = { flex: 1, display: 'flex', alignItems: 'center', height: 48, padding: '0 14px', fontWeight: 800, cursor: 'pointer' } as const;
  return (
    <div onClick={onCancel} style={{ position: 'absolute', inset: 0, background: 'rgba(45,43,43,0.4)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 16 }}>
      <div role="alertdialog" aria-modal="true" onClick={(e) => e.stopPropagation()} style={{ width: '100%', maxWidth: 380, boxSizing: 'border-box', display: 'flex', flexDirection: 'column', gap: 12, padding: 20, background: BG, border: '1px solid ' + LINE, borderTop: '3px solid ' + ACC, boxShadow: SHADOW_LG }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <Icon name="icon-merge" size={20} style={{ color: ACC }} />
          <div style={{ fontSize: 18, fontWeight: 800 }}>Parselleri birleştir</div>
        </div>
        {c.choices.length > 0 && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
            <div style={{ fontSize: 12, fontWeight: 600, letterSpacing: '0.08em', textTransform: 'uppercase', color: INK2 }}>Birleştirilecek komşu</div>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
              {c.choices.map((ch) => (
                <div key={ch.label} role="button" onClick={ch.onClick} style={{ padding: '8px 12px', fontWeight: 800, fontSize: 14, cursor: 'pointer', border: '1px solid ' + (ch.active ? ACC : LINE), background: ch.active ? ACC1 : 'transparent', color: ch.active ? ACC7 : INK }}>{ch.label}</div>
              ))}
            </div>
          </div>
        )}
        <div style={{ fontSize: 15, textWrap: 'pretty' }}>{c.text}</div>
        <div style={{ fontSize: 13, color: INK2, fontVariantNumeric: 'tabular-nums' }}>{c.sub}</div>
        <div style={{ display: 'flex', gap: 8, marginTop: 4 }}>
          <div onClick={onCancel} style={{ ...btn, border: '1px solid ' + LINE }}>İptal</div>
          <div onClick={onConfirm} className="ac-accent" style={{ ...btn, gap: 8, background: ACC, color: BG }}>
            <Icon name="icon-merge" size={18} />Birleştir
          </div>
        </div>
      </div>
    </div>
  );
}

/** Asks for the real length of a ruler whose end point was moved; cancel puts the end point back. */
export function RulerDialog({ title, measured, previous, onCancel, onApply }: { title: string; measured: number; previous: number; onCancel: () => void; onApply: (len: number) => void }) {
  const [txt, setTxt] = useState(previous.toFixed(2).replace('.', ','));
  const v = parseFloat(txt.replace(',', '.')), ok = Number.isFinite(v) && v > 0;
  const btn = { flex: 1, display: 'flex', alignItems: 'center', height: 48, padding: '0 14px', fontWeight: 800, cursor: 'pointer' } as const;
  const go = () => ok && onApply(v);
  return (
    <div onClick={onCancel} style={{ position: 'absolute', inset: 0, background: 'rgba(45,43,43,0.4)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 16 }}>
      <div role="dialog" aria-modal="true" onClick={(e) => e.stopPropagation()} onPointerDown={(e) => e.stopPropagation()} style={{ width: '100%', maxWidth: 380, boxSizing: 'border-box', display: 'flex', flexDirection: 'column', gap: 12, padding: 20, background: BG, border: '1px solid ' + LINE, borderTop: '3px solid ' + ACC, boxShadow: SHADOW_LG }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <Icon name="icon-ruler" size={20} style={{ color: ACC }} />
          <div style={{ fontSize: 18, fontWeight: 800 }}>{title} · yeni uzunluk</div>
        </div>
        <div style={{ fontSize: 14, color: INK2, fontVariantNumeric: 'tabular-nums', textWrap: 'pretty' }}>Çizgi şu an {fL(measured)} ölçüyor (önceki: {fL(previous)}). Gerçek uzunluğu girin; arazi buna göre yeniden ölçeklenir.</div>
        <div style={{ display: 'flex', alignItems: 'center', border: '1px solid ' + LINE, background: '#fff' }}>
          <input
            autoFocus
            inputMode="decimal"
            value={txt}
            aria-label="Gerçek uzunluk (metre)"
            onFocus={(e) => e.currentTarget.select()}
            onChange={(e) => setTxt(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') go();
              else if (e.key === 'Escape') onCancel();
            }}
            style={{ flex: 1, minWidth: 0, height: 46, padding: '0 12px', border: 'none', outline: 'none', background: 'transparent', color: INK, font: 'inherit', fontSize: 16, fontVariantNumeric: 'tabular-nums' }}
          />
          <span style={{ padding: '0 12px', color: INK2, fontWeight: 600 }}>m</span>
        </div>
        <div style={{ display: 'flex', gap: 8, marginTop: 4 }}>
          <div onClick={onCancel} style={{ ...btn, border: '1px solid ' + LINE }}>İptal</div>
          <div onClick={go} className="ac-accent" style={{ ...btn, gap: 8, background: ACC, color: BG, opacity: ok ? 1 : 0.45 }}>
            <Icon name="icon-check" size={18} />Uygula
          </div>
        </div>
      </div>
    </div>
  );
}
