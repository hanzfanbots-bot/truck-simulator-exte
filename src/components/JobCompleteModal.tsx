import { Briefcase, CheckCircle2, Home, Play } from 'lucide-react';
import { formatRupiah } from '../game/catalog';
import { JobCompletionSummary } from '../game/types';

interface JobCompleteModalProps {
  summary: JobCompletionSummary;
  onNextJob: () => void;
  onFreeRoam: () => void;
  onBackToGarage: () => void;
}

export function JobCompleteModal({
  summary,
  onNextJob,
  onFreeRoam,
  onBackToGarage,
}: JobCompleteModalProps) {
  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/78 p-4">
      <div className="w-full max-w-md rounded-xl bg-[#0d111a] border border-emerald-400/40 shadow-2xl overflow-hidden">
        <div className="px-5 py-4 bg-emerald-500/12 border-b border-emerald-400/25 flex items-center gap-3">
          <CheckCircle2 className="w-7 h-7 text-emerald-400 shrink-0" />
          <div>
            <h2
              className="text-lg font-bold text-white leading-tight"
              style={{ fontFamily: 'var(--font-display)' }}
            >
              Pengiriman Selesai
            </h2>
            <p className="text-xs text-emerald-200">{summary.contract.cargoName}</p>
          </div>
        </div>

        <div className="p-5 space-y-4">
          <div className="space-y-2 text-xs font-mono tabular-nums">
            <div className="flex justify-between text-slate-300">
              <span className="font-sans">Upah Kontrak</span>
              <span>{formatRupiah(summary.basePay)}</span>
            </div>
            {summary.chassisBonus > 0 && (
              <div className="flex justify-between text-amber-300">
                <span className="font-sans">Bonus Bak Jumbo (+25%)</span>
                <span>+{formatRupiah(summary.chassisBonus)}</span>
              </div>
            )}
            <div className="flex justify-between text-emerald-300">
              <span className="font-sans">
                Bonus Kargo Mulus ({summary.collisions === 0 ? '0 serempet' : `${summary.collisions} serempet`})
              </span>
              <span>{summary.cleanBonus > 0 ? `+${formatRupiah(summary.cleanBonus)}` : 'Rp 0'}</span>
            </div>
            {summary.damagePenalty > 0 && (
              <div className="flex justify-between text-red-300">
                <span className="font-sans">Potongan Kerusakan</span>
                <span>-{formatRupiah(summary.damagePenalty)}</span>
              </div>
            )}
            <div className="pt-2.5 border-t border-white/12 flex justify-between items-baseline">
              <span className="font-sans text-sm font-semibold text-white">Total Diterima</span>
              <span className="text-xl font-bold text-amber-400">
                +{formatRupiah(summary.totalEarned)}
              </span>
            </div>
          </div>

          <div className="flex flex-col gap-2 pt-1">
            <button
              type="button"
              onClick={onNextJob}
              className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 text-sm font-bold transition-colors"
              style={{ fontFamily: 'var(--font-display)' }}
            >
              <Briefcase className="w-4 h-4" />
              <span>Ambil Kerja Baru</span>
            </button>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={onFreeRoam}
                className="inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 border border-white/12 text-xs font-medium text-white transition-colors"
              >
                <Play className="w-3.5 h-3.5" />
                <span>Lanjut Jalan</span>
              </button>
              <button
                type="button"
                onClick={onBackToGarage}
                className="inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 border border-white/12 text-xs font-medium text-white transition-colors"
              >
                <Home className="w-3.5 h-3.5" />
                <span>Garasi</span>
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
