'use client';
import { useEffect, useState } from 'react';
import { searchCities, type Place } from '@/lib/places';

export function CityPicker({ value, onPick }: { value: string; onPick: (p: Place) => void }) {
  const [q, setQ] = useState(value);
  const [results, setResults] = useState<Place[]>([]);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (!open) return;
    const ctrl = new AbortController();
    const t = setTimeout(() => {
      searchCities(q, ctrl.signal).then(setResults).catch(() => {});
    }, 300);
    return () => { clearTimeout(t); ctrl.abort(); };
  }, [q, open]);

  return (
    <div className="field">
      <span>Ваше місто</span>
      <input className="input" placeholder="Почніть вводити, напр. Київ" value={q} autoComplete="off"
        onChange={(e) => { setQ(e.target.value); setOpen(true); }} />
      {open && results.length > 0 && (
        <div role="listbox" style={{ display: 'flex', flexDirection: 'column', border: '1px solid var(--line-2)', borderRadius: 16, overflow: 'hidden' }}>
          {results.map((r) => (
            <button key={`${r.lat},${r.lon}`} type="button" role="option" aria-selected={false}
              onClick={() => { onPick(r); setQ(r.name); setOpen(false); }}
              style={{ textAlign: 'left', padding: '12px 16px', minHeight: 52, background: 'rgba(8,13,28,0.7)', border: 'none', borderBottom: '1px solid var(--line)' }}>
              <div>{r.name}</div>
              <div className="muted small">{r.detail}</div>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
