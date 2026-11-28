import { useState } from 'react';
import { ACC, BG, INK, INK2, LINE } from '../editor/constants';
import { saveLandPdf } from '../editor/io';
import { deleteLand, getLand } from '../data/lands';

/**
 * "Araziyi Sil" flow: ask for confirmation, open the export dialog, then delete the land once it was saved.
 * Cancelling the dialog or a failed export keeps the land.
 */
export default function DeleteLandDialog({ id, name, onClose, onDeleted }: { id: string; name: string; onClose: () => void; onDeleted: () => void }) {
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');

  const run = async () => {
    setBusy(true);
    setErr('');
    const rec = await getLand(id);
    try {
      if (rec && !(await saveLandPdf(rec.name, rec.model))) {
        setErr('Dışa aktarma iptal edildi; arazi silinmedi.');
        setBusy(false);
        return;
      }
    } catch {
      setErr('Dışa aktarma başarısız oldu; arazi silinmedi.');
      setBusy(false);
      return;
    }
    deleteLand(id);
    onDeleted();
  };

  const btn = { height: 44, padding: '0 18px', fontWeight: 800, cursor: busy ? 'default' : 'pointer', opacity: busy ? 0.5 : 1, border: '1px solid ' + LINE, background: 'transparent', color: INK, fontFamily: 'inherit', fontSize: 14 } as const;
  return (
    <div onClick={busy ? undefined : onClose} style={{ position: 'fixed', inset: 0, zIndex: 1000, background: 'rgba(32,30,29,0.45)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 16, fontFamily: 'Archivo,system-ui,sans-serif' }}>
      <div role="alertdialog" aria-modal="true" onClick={(e) => e.stopPropagation()} style={{ background: BG, color: INK, maxWidth: 420, width: '100%', padding: 20, border: '2px solid ' + LINE, display: 'flex', flexDirection: 'column', gap: 12 }}>
        <div style={{ fontSize: 16, fontWeight: 800 }}>Araziyi silmek istediğinize emin misiniz?</div>
        <div style={{ fontSize: 14, color: INK2 }}>
          “{name}” kalıcı olarak silinecek. Onaylarsanız önce dışa aktarma penceresi açılır; kaydetmeden arazi silinmez.
        </div>
        {err && <div role="status" style={{ fontSize: 13, color: ACC }}>{err}</div>}
        <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end' }}>
          <button type="button" disabled={busy} onClick={onClose} style={btn}>Vazgeç</button>
          <button type="button" disabled={busy} onClick={run} style={{ ...btn, background: ACC, color: BG, borderColor: ACC }}>{busy ? 'Dışa aktarılıyor…' : 'Evet, sil'}</button>
        </div>
      </div>
    </div>
  );
}
