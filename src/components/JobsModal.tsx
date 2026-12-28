import { Briefcase, MapPin, Play, Route, X } from 'lucide-react';
import { useState } from 'react';
import { formatRupiah, getRouteById, JOB_CATALOG, ROUTE_PRESETS } from '../game/catalog';
import { ActiveJobState, ChassisId, JobContract, RouteId } from '../game/types';

interface JobsModalProps {
  activeJob: ActiveJobState | null;
  chassis: ChassisId;
  jobsCompleted: number;
  selectedRoute: RouteId;
  onStartJob: (contract: JobContract) => void;
  onCancelJob: () => void;
  onClose: () => void;
}

const DIFFICULTY_LABEL: Record<JobContract['difficulty'], string> = {
  ringan: 'Ringan',
  sedang: 'Sedang',
  berat: 'Berat',
};

export function JobsModal({
  activeJob,
  chassis,
  jobsCompleted,
  selectedRoute,
  onStartJob,
  onCancelJob,
  onClose,
}: JobsModalProps) {
  const [filter, setFilter] = useState<'all' | RouteId>('all');

  const isJumbo = chassis === 'sdd_jumbo';
  const filteredJobs =
    filter === 'all' ? JOB_CATALOG : JOB_CATALOG.filter((j) => j.routeId === filter);

  return (
    <div className="fixed inset-0 z-30 flex items-center justify-center bg-black/78 p-3 sm:p-5">
      <div className="w-full max-w-4xl max-h-[90vh] rounded-xl bg-[#0d111a] border border-white/15 shadow-2xl flex flex-col overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between gap-4 px-5 py-3.5 border-b border-white/10 bg-[#090c13]">
          <div className="flex items-center gap-3 min-w-0">
            <Briefcase className="w-5 h-5 text-amber-400 shrink-0" />
            <div className="min-w-0">
              <h2
                className="text-base sm:text-lg font-bold text-white leading-tight truncate"
                style={{ fontFamily: 'var(--font-display)' }}
              >
                Daftar Kontrak Kerja
              </h2>
              <p className="text-[11px] text-slate-400 truncate">
                {jobsCompleted} kiriman selesai · Uang utama hanya dari menyelesaikan kontrak kargo
                {isJumbo ? ' · Bonus sasis Jumbo +25% aktif' : ''}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup"
            className="p-2 rounded-lg text-slate-400 hover:text-white hover:bg-white/10 shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Active job bar */}
        {activeJob && (
          <div className="px-5 py-2.5 bg-amber-500/12 border-b border-amber-400/30 flex flex-wrap items-center justify-between gap-3">
            <div className="text-xs text-amber-200 min-w-0">
              <span className="font-semibold text-white">Sedang dikerjakan:</span>{' '}
              {activeJob.contract.cargoName} · {activeJob.progressKm.toFixed(2)} /{' '}
              {activeJob.contract.distanceKm.toFixed(1)} km · {activeJob.collisions} serempet
            </div>
            <button
              type="button"
              onClick={onCancelJob}
              className="px-3 py-1.5 rounded-lg bg-red-900/60 hover:bg-red-800 border border-red-500/40 text-xs font-medium text-red-100 whitespace-nowrap"
            >
              Batalkan Kontrak
            </button>
          </div>
        )}

        {/* Route Filter Bar */}
        <div className="flex items-center gap-1.5 px-5 py-2.5 border-b border-white/10 overflow-x-auto exte-scroll">
          <button
            type="button"
            onClick={() => setFilter('all')}
            className={`px-3 py-1.5 rounded-md text-xs font-medium whitespace-nowrap shrink-0 transition-colors ${
              filter === 'all'
                ? 'bg-amber-500 text-slate-950 font-bold'
                : 'bg-slate-900 text-slate-300 hover:text-white border border-white/10'
            }`}
          >
            Semua Rute
          </button>
          {ROUTE_PRESETS.map((r) => (
            <button
              key={r.id}
              type="button"
              onClick={() => setFilter(r.id)}
              className={`px-3 py-1.5 rounded-md text-xs font-medium whitespace-nowrap shrink-0 transition-colors ${
                filter === r.id
                  ? 'bg-amber-500 text-slate-950 font-bold'
                  : 'bg-slate-900 text-slate-300 hover:text-white border border-white/10'
              }`}
            >
              {r.name}
            </button>
          ))}
        </div>

        {/* Contract Grid */}
        <div className="overflow-y-auto p-4 sm:p-5 grid grid-cols-1 sm:grid-cols-2 gap-3 exte-scroll">
          {filteredJobs.map((contract) => {
            const route = getRouteById(contract.routeId);
            const isCurrent = activeJob?.contract.id === contract.id;
            const bonusPay = isJumbo ? Math.round(contract.basePay * 0.25) : 0;
            const estMax = contract.basePay + bonusPay + contract.cleanBonus;

            return (
              <div
                key={contract.id}
                className={`flex flex-col justify-between gap-3 rounded-lg border p-4 transition-colors ${
                  isCurrent
                    ? 'bg-amber-500/12 border-amber-400'
                    : contract.routeId === selectedRoute
                    ? 'bg-slate-900/90 border-white/18 hover:border-amber-400/70'
                    : 'bg-slate-900/70 border-white/10 hover:border-white/30'
                }`}
              >
                <div className="space-y-1.5">
                  <div className="text-[11px] text-slate-400 flex items-center gap-1.5">
                    <span style={{ color: route.accentHex }} className="font-semibold">
                      {route.name}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>{DIFFICULTY_LABEL[contract.difficulty]}</span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono tabular-nums">{contract.distanceKm.toFixed(1)} km</span>
                  </div>
                  <h3 className="text-sm font-bold text-white leading-snug">{contract.title}</h3>
                  <p className="text-xs text-slate-300 flex items-center gap-1.5">
                    <Route className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                    <span>Muatan: {contract.cargoName}</span>
                  </p>
                  <p className="text-[11px] text-slate-400 leading-relaxed">{contract.description}</p>
                </div>

                <div className="pt-2.5 border-t border-white/10 flex items-center justify-between gap-3">
                  <div className="font-mono tabular-nums">
                    <div className="text-xs font-bold text-emerald-400">
                      {formatRupiah(contract.basePay + bonusPay)}
                    </div>
                    <div className="text-[10px] text-slate-400">
                      Mulus s/d {formatRupiah(estMax)}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => onStartJob(contract)}
                    className="inline-flex min-h-[40px] items-center gap-1.5 px-3.5 py-2 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-bold whitespace-nowrap transition-colors"
                  >
                    <Play className="w-3.5 h-3.5 fill-current" />
                    <span>{isCurrent ? 'Lanjut Kerja' : 'Ambil & Jalan'}</span>
                  </button>
                </div>
              </div>
            );
          })}
        </div>

        {/* Footer tip */}
        <div className="px-5 py-2.5 border-t border-white/10 bg-[#090c13] flex items-center justify-between text-[11px] text-slate-400">
          <span className="flex items-center gap-1.5">
            <MapPin className="w-3.5 h-3.5 text-amber-400 shrink-0" />
            <span>Selesaikan jarak target tanpa serempet untuk bonus Kargo Mulus penuh.</span>
          </span>
        </div>
      </div>
    </div>
  );
}
