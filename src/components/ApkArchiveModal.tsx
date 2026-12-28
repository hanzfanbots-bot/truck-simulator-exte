import { Search, X } from 'lucide-react';
import { useMemo, useState } from 'react';
import {
  APK_SUMMARY,
  CLASS_CATEGORIES,
  EDITABLE_FILES,
  MANIFEST_HIGHLIGHTS,
  RESIGN_STEPS,
  V4_CHANGES,
} from '../game/apkData';

interface ApkArchiveModalProps {
  onClose: () => void;
}

type ArchiveTab = 'ringkasan' | 'classes' | 'diff' | 'manifest';

export function ApkArchiveModal({ onClose }: ApkArchiveModalProps) {
  const [tab, setTab] = useState<ArchiveTab>('ringkasan');
  const [catId, setCatId] = useState('kendaraan');
  const [query, setQuery] = useState('');

  const activeCategory = CLASS_CATEGORIES.find((c) => c.id === catId) ?? CLASS_CATEGORIES[0];

  const filteredClasses = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return activeCategory.items;
    return CLASS_CATEGORIES.flatMap((c) =>
      c.items.filter((name) => name.toLowerCase().includes(q))
    ).slice(0, 120);
  }, [activeCategory, query]);

  return (
    <div className="fixed inset-0 z-30 flex items-center justify-center p-4 bg-black/70">
      <div className="w-full max-w-3xl max-h-[85vh] bg-[#0f131b] border border-white/15 rounded-xl flex flex-col overflow-hidden shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-white/10">
          <div>
            <h2 className="text-base font-bold text-white" style={{ fontFamily: 'var(--font-display)' }}>
              Arsip Bongkaran APK V4
            </h2>
            <p className="text-xs text-slate-400">
              {APK_SUMMARY.packageName} · {APK_SUMMARY.engine} · created by {APK_SUMMARY.author}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup arsip"
            className="p-2 rounded-lg text-slate-300 hover:bg-white/10 hover:text-white"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Tabs */}
        <div className="flex items-center gap-1 px-4 py-2 border-b border-white/10 overflow-x-auto exte-scroll">
          {(
            [
              { id: 'ringkasan', label: 'Ringkasan' },
              { id: 'classes', label: 'Class IL2CPP' },
              { id: 'diff', label: 'Perbedaan V4' },
              { id: 'manifest', label: 'Manifest & Resign' },
            ] as const
          ).map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={`px-3 py-1.5 rounded-md text-xs font-medium whitespace-nowrap ${
                tab === t.id ? 'bg-amber-500 text-slate-950 font-semibold' : 'text-slate-300 hover:bg-white/8'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        {/* Body */}
        <div className="p-5 overflow-y-auto exte-scroll text-xs text-slate-200 space-y-4">
          {tab === 'ringkasan' && (
            <>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                {[
                  { k: 'Total File APK', v: `${APK_SUMMARY.totalFiles} file` },
                  { k: 'Ukuran APK', v: APK_SUMMARY.apkSize },
                  { k: 'APK Asli', v: `${APK_SUMMARY.originalFiles} file` },
                  { k: 'SDK Android', v: `min ${APK_SUMMARY.minSdk} / target ${APK_SUMMARY.targetSdk}` },
                  { k: 'Perubahan V4', v: APK_SUMMARY.changedCount },
                  { k: 'Scene / Level', v: 'level0 – level11' },
                ].map((item) => (
                  <div key={item.k} className="p-3 rounded-lg bg-slate-900/90 border border-white/8">
                    <div className="text-[11px] text-slate-400">{item.k}</div>
                    <div className="text-sm font-semibold text-white mt-0.5 tabular-nums">{item.v}</div>
                  </div>
                ))}
              </div>
              <p className="text-slate-300 leading-relaxed">
                Simulator web ini dibangun ulang berdasarkan struktur class dan fitur dari file bongkaran{' '}
                <span className="font-mono text-amber-300">global-metadata.dat</span> milik APK V4 kamu (LobbyManager,
                LobbyBusManager, LobbyCameraManager, RCC Steering Wheel, TeloletHorn, TrafficLamp, AISpawner,
                MoneyManager, serta modifikasi Bumper/Strobo/Velg/Livery/SDD).
              </p>
              <div className="space-y-1.5">
                <div className="font-semibold text-white">Bagian APK yang Bisa Diedit</div>
                <div className="divide-y divide-white/8 border border-white/8 rounded-lg overflow-hidden">
                  {EDITABLE_FILES.map((row) => (
                    <div key={row.area} className="flex flex-col sm:flex-row sm:justify-between gap-1 px-3 py-2 bg-slate-900/60">
                      <span className="text-slate-200 font-medium">{row.area}</span>
                      <span className="font-mono text-amber-300/90">{row.path}</span>
                    </div>
                  ))}
                </div>
              </div>
            </>
          )}

          {tab === 'classes' && (
            <>
              <div className="flex flex-col sm:flex-row gap-2">
                <div className="relative flex-1">
                  <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    placeholder="Cari nama class/method (mis: Telolet, Lobby, Wheel)..."
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    className="w-full pl-8 pr-3 py-2 rounded-lg bg-slate-900 border border-white/12 text-xs text-white placeholder:text-slate-500"
                  />
                </div>
              </div>

              {!query.trim() && (
                <div className="flex flex-wrap gap-1.5">
                  {CLASS_CATEGORIES.map((c) => (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() => setCatId(c.id)}
                      className={`px-2.5 py-1 rounded text-[11px] font-medium ${
                        catId === c.id ? 'bg-white text-slate-950' : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                      }`}
                    >
                      {c.label} ({c.totalInMetadata})
                    </button>
                  ))}
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-1.5 font-mono text-[11px]">
                {filteredClasses.map((cls, i) => (
                  <div key={`${cls}-${i}`} className="px-2.5 py-1.5 rounded bg-slate-900/90 border border-white/6 text-slate-200 truncate">
                    {cls}
                  </div>
                ))}
              </div>
            </>
          )}

          {tab === 'diff' && (
            <div className="space-y-3">
              <div className="text-slate-300">
                Perbandingan entri: <span className="font-mono text-white">APK Asli 847</span> →{' '}
                <span className="font-mono text-amber-300">V4 852</span> (+5 split aset truk baru).
              </div>
              <ul className="space-y-2">
                {V4_CHANGES.map((c) => (
                  <li key={c} className="px-3 py-2.5 rounded-lg bg-slate-900/80 border border-white/8 text-slate-200 leading-relaxed">
                    {c}
                  </li>
                ))}
              </ul>
            </div>
          )}

          {tab === 'manifest' && (
            <div className="space-y-4">
              <div>
                <div className="font-semibold text-white mb-2">Highlight AndroidManifest.xml</div>
                <div className="space-y-1 font-mono text-[11px]">
                  {MANIFEST_HIGHLIGHTS.map((line) => (
                    <div key={line} className="px-3 py-1.5 rounded bg-slate-900/80 border border-white/6 text-sky-300">
                      {line}
                    </div>
                  ))}
                </div>
              </div>
              <div>
                <div className="font-semibold text-white mb-2">Panduan Edit & Tanda Tangan Ulang</div>
                <ol className="space-y-2 list-decimal list-inside text-slate-200">
                  {RESIGN_STEPS.map((step) => (
                    <li key={step} className="px-3 py-2 rounded-lg bg-amber-500/10 border border-amber-400/25 leading-relaxed">
                      {step}
                    </li>
                  ))}
                </ol>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
