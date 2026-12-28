import {
  Briefcase,
  Camera,
  DoorOpen,
  Fuel,
  Home,
  Lightbulb,
  Maximize2,
  MessageSquare,
  Minimize2,
  Power,
  Send,
  ShieldAlert,
  Sparkles,
  Users,
  Volume2,
  VolumeX,
  WifiOff,
} from 'lucide-react';
import { PointerEvent, useRef, useState } from 'react';
import { formatRupiah } from '../game/catalog';
import { ConvoyChatMessage } from '../game/multiplayer';
import { RemoteRadarItem } from '../game/TruckGameEngine';
import { ActiveJobState, CameraMode, DriveHudSnapshot, HudToast } from '../game/types';

const CAM_LABELS: Record<CameraMode, string> = {
  CHASE: 'Belakang',
  CABIN: 'Kabin',
  HOOD: 'Kap Depan',
  WHEEL: 'Roda',
  TOP: 'Atas',
};

interface DriveHudProps {
  hud: DriveHudSnapshot;
  money: number;
  muted: boolean;
  landscapeMode: boolean;
  toast: HudToast | null;
  onExitToLobby: () => void;
  onToggleMute: () => void;
  onToggleLandscape: () => void;
  onCycleCamera: () => void;
  onToggleLights: () => void;
  onToggleStrobo: () => void;
  onToggleDoor: () => void;
  onToggleEngine: () => void;
  onToggleHandbrake: () => void;
  onTriggerTelolet: () => void;
  onGasChange: (active: boolean) => void;
  onBrakeChange: (active: boolean) => void;
  onSteerChange: (norm: number) => void;
  onBuyEmergencyFuel: () => void;
  activeRoomId: string | null;
  radarItems: RemoteRadarItem[];
  chatMessages: ConvoyChatMessage[];
  onSendChat: (text: string) => void;
  activeJob: ActiveJobState | null;
  offlineActive: boolean;
  onOpenJobs: () => void;
}

export function DriveHud({
  hud,
  money,
  muted,
  landscapeMode,
  toast,
  onExitToLobby,
  onToggleMute,
  onToggleLandscape,
  onCycleCamera,
  onToggleLights,
  onToggleStrobo,
  onToggleDoor,
  onToggleEngine,
  onToggleHandbrake,
  onTriggerTelolet,
  onGasChange,
  onBrakeChange,
  onSteerChange,
  onBuyEmergencyFuel,
  activeRoomId,
  radarItems,
  chatMessages,
  onSendChat,
  activeJob,
  offlineActive,
  onOpenJobs,
}: DriveHudProps) {
  const wheelRef = useRef<HTMLDivElement>(null);
  const draggingRef = useRef(false);
  const [chatOpen, setChatOpen] = useState(false);
  const [chatDraft, setChatDraft] = useState('');

  const updateWheelFromPointer = (clientX: number, clientY: number) => {
    const el = wheelRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    const dx = clientX - cx;
    const norm = Math.max(-1, Math.min(1, dx / (rect.width * 0.48)));
    // Slight deadzone near center when dragging top
    if (Math.abs(clientY - cy) < 200) {
      onSteerChange(norm);
    }
  };

  const handleWheelDown = (e: PointerEvent<HTMLDivElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    draggingRef.current = true;
    updateWheelFromPointer(e.clientX, e.clientY);
  };

  const handleWheelMove = (e: PointerEvent<HTMLDivElement>) => {
    if (!draggingRef.current) return;
    updateWheelFromPointer(e.clientX, e.clientY);
  };

  const handleWheelUp = () => {
    draggingRef.current = false;
    onSteerChange(0);
  };

  const fuelPct = Math.max(0, Math.min(100, (hud.fuel / hud.maxFuel) * 100));
  const rpmPct = Math.max(0, Math.min(100, (hud.rpm / 3400) * 100));

  return (
    <div className="pointer-events-none absolute inset-0 z-10 flex flex-col justify-between p-3 sm:p-4">
      {/* Top Row: Telemetry left, Toast center, Utility controls right */}
      <div className="flex items-start justify-between gap-3">
        {/* Speedometer & Fuel Cluster */}
        <div className="pointer-events-auto bg-[#0b0e14]/88 border border-white/12 rounded-lg px-3.5 py-2.5 min-w-[200px]">
          <div className="flex items-end justify-between gap-4">
            <div className="flex items-baseline gap-1.5">
              <span
                className="text-3xl font-bold leading-none tabular-nums text-white"
                style={{ fontFamily: 'var(--font-display)' }}
              >
                {hud.speedKmh}
              </span>
              <span className="text-[11px] text-slate-400 font-medium">km/j</span>
            </div>
            <div className="flex items-center gap-2">
              <span
                className="px-2 py-0.5 rounded bg-amber-500/20 border border-amber-400/50 text-amber-300 font-mono text-xs font-bold tabular-nums"
              >
                {hud.gear}
              </span>
              <span className="text-[11px] font-mono tabular-nums text-slate-300">
                {hud.distanceKm.toFixed(2)} km
              </span>
            </div>
          </div>

          {/* RPM Bar */}
          <div className="mt-2 h-1.5 rounded-full bg-white/10 overflow-hidden">
            <div
              className={`h-full transition-[width] duration-75 ${rpmPct > 80 ? 'bg-red-500' : 'bg-amber-400'}`}
              style={{ width: `${rpmPct}%` }}
            />
          </div>

          {/* Fuel + Money Row */}
          <div className="mt-2 flex items-center justify-between gap-3 text-[11px]">
            <div className="flex items-center gap-1.5 flex-1">
              <Fuel className={`w-3.5 h-3.5 shrink-0 ${fuelPct < 20 ? 'text-red-400' : 'text-amber-400'}`} />
              <div className="flex-1 h-1.5 rounded-full bg-white/10 overflow-hidden">
                <div
                  className={`h-full ${fuelPct < 20 ? 'bg-red-500' : 'bg-emerald-400'}`}
                  style={{ width: `${fuelPct}%` }}
                />
              </div>
              <span className="font-mono tabular-nums text-slate-300 w-7 text-right">{Math.round(fuelPct)}%</span>
            </div>
          </div>

          <div className="mt-1.5 flex items-center justify-between text-[11px] font-mono tabular-nums">
            <span className="text-amber-300 font-semibold">{formatRupiah(money)}</span>
            <span className="text-slate-400">{hud.routeName}</span>
          </div>

          {hud.olengMeter > 12 && (
            <div className="mt-1.5">
              <div className="flex items-center justify-between text-[10px] text-amber-300 mb-0.5">
                <span>Oleng Meter</span>
                <span className="font-mono tabular-nums">{hud.olengMeter}%</span>
              </div>
              <div className="h-1 rounded-full bg-white/10 overflow-hidden">
                <div className="h-full bg-amber-400" style={{ width: `${hud.olengMeter}%` }} />
              </div>
            </div>
          )}

          {offlineActive && (
            <div className="mt-1.5 flex items-center gap-1.5 text-[10px] font-medium text-amber-300">
              <WifiOff className="w-3 h-3 shrink-0" />
              <span>Mode Offline · Simpan lokal</span>
            </div>
          )}

          {/* Active Kerja Contract Progress or Jalan Santai status */}
          <div className="mt-2 pt-2 border-t border-white/10">
            {activeJob ? (
              <div className="space-y-1">
                <div className="flex items-center justify-between gap-2 text-[10px]">
                  <span className="truncate font-semibold text-white">
                    {activeJob.contract.cargoName}
                  </span>
                  <span className="font-mono tabular-nums text-amber-300 shrink-0">
                    {Math.max(0, activeJob.contract.distanceKm - activeJob.progressKm).toFixed(2)} km
                  </span>
                </div>
                <div className="h-1.5 rounded-full bg-white/10 overflow-hidden">
                  <div
                    className="h-full bg-emerald-400 transition-[width] duration-150"
                    style={{
                      width: `${Math.min(100, (activeJob.progressKm / activeJob.contract.distanceKm) * 100)}%`,
                    }}
                  />
                </div>
                <div className="flex items-center justify-between text-[10px] text-slate-400">
                  <span>
                    {activeJob.collisions === 0 ? 'Kargo mulus' : `${activeJob.collisions} serempet`}
                  </span>
                  <span className="font-mono tabular-nums text-emerald-400">
                    {formatRupiah(activeJob.contract.basePay)}
                  </span>
                </div>
              </div>
            ) : (
              <div className="flex items-center justify-between gap-2 text-[10px] text-slate-400">
                <span>Jalan Santai · Tanpa kontrak</span>
                <button
                  type="button"
                  onClick={onOpenJobs}
                  className="text-amber-300 hover:text-amber-200 font-semibold whitespace-nowrap"
                >
                  Ambil Kerja
                </button>
              </div>
            )}
          </div>

          {activeRoomId && (
            <div className="mt-2 pt-2 border-t border-white/10 space-y-1">
              <div className="flex items-center justify-between text-[10px]">
                <span className="flex items-center gap-1 text-emerald-300 font-semibold">
                  <Users className="w-3 h-3" />
                  {activeRoomId}
                </span>
                <span className="text-slate-400 font-mono">{radarItems.length + 1} sopir</span>
              </div>
              {radarItems.slice(0, 3).map((rp) => (
                <div key={rp.id} className="flex items-center justify-between text-[10px] text-slate-300">
                  <span className="truncate max-w-[110px]">{rp.name}</span>
                  <span className="font-mono tabular-nums text-amber-300">
                    {rp.distM >= 0 ? `+${rp.distM}m` : `${rp.distM}m`}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Dynamic Event Toast */}
        <div className="flex-1 flex flex-col items-center gap-2 pt-1">
          {toast && (
            <div
              className={`px-3.5 py-1.5 rounded-lg border text-xs font-semibold shadow-lg ${
                toast.tone === 'amber'
                  ? 'bg-amber-500/92 border-amber-300 text-slate-950'
                  : toast.tone === 'emerald'
                  ? 'bg-emerald-600/92 border-emerald-300 text-white'
                  : toast.tone === 'red'
                  ? 'bg-red-600/92 border-red-300 text-white'
                  : 'bg-sky-600/92 border-sky-300 text-white'
              }`}
            >
              {toast.text}
            </div>
          )}
          {hud.teloletBonusReady && !hud.teloletActive && (
            <div className="px-3 py-1 rounded bg-[#0b0e14]/82 border border-amber-400/50 text-[11px] text-amber-300 font-medium">
              Klakson Telolet dekat bus/truk untuk bonus! (H)
            </div>
          )}
          {hud.trafficLight === 'MERAH' && (
            <div className="px-2.5 py-0.5 rounded bg-red-950/90 border border-red-500/60 text-[11px] text-red-200 font-medium">
              Lampu Lalu Lintas: MERAH
            </div>
          )}
        </div>

        {/* Top-Right Quick Controls */}
        <div className="pointer-events-auto flex flex-wrap justify-end gap-1.5 max-w-[420px]">
          <button
            type="button"
            onClick={onOpenJobs}
            className="flex items-center gap-1.5 px-2.5 py-2 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-bold transition-colors whitespace-nowrap"
          >
            <Briefcase className="w-3.5 h-3.5" />
            <span>Kerja</span>
          </button>
          <button
            type="button"
            onClick={onCycleCamera}
            className="flex items-center gap-1.5 px-2.5 py-2 rounded-lg bg-[#0b0e14]/88 border border-white/12 text-xs text-slate-100 hover:border-amber-400 transition-colors whitespace-nowrap"
          >
            <Camera className="w-3.5 h-3.5 text-amber-400" />
            <span>{CAM_LABELS[hud.cameraMode]}</span>
          </button>
          <button
            type="button"
            onClick={onToggleLandscape}
            aria-label={landscapeMode ? 'Keluar Landscape' : 'Mode Landscape 16:9'}
            title="Mode Landscape 16:9 / Layar Penuh"
            className={`flex items-center gap-1.5 px-2.5 py-2 rounded-lg border text-xs transition-colors whitespace-nowrap ${
              landscapeMode
                ? 'bg-amber-500/20 border-amber-400 text-amber-300'
                : 'bg-[#0b0e14]/88 border-white/12 text-slate-200 hover:border-amber-400'
            }`}
          >
            {landscapeMode ? <Minimize2 className="w-3.5 h-3.5" /> : <Maximize2 className="w-3.5 h-3.5" />}
            <span className="hidden sm:inline">16:9</span>
          </button>
          {activeRoomId && (
            <button
              type="button"
              onClick={() => setChatOpen((v) => !v)}
              aria-label="Chat Konvoi"
              className={`p-2 rounded-lg border transition-colors ${
                chatOpen
                  ? 'bg-emerald-500/25 border-emerald-400 text-emerald-300'
                  : 'bg-[#0b0e14]/88 border-white/12 text-slate-200 hover:border-emerald-400'
              }`}
            >
              <MessageSquare className="w-4 h-4" />
            </button>
          )}
          <button
            type="button"
            onClick={onToggleLights}
            aria-label="Lampu Depan"
            className={`p-2 rounded-lg border transition-colors ${
              hud.lightsOn
                ? 'bg-amber-500/20 border-amber-400 text-amber-300'
                : 'bg-[#0b0e14]/88 border-white/12 text-slate-300'
            }`}
          >
            <Lightbulb className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={onToggleStrobo}
            aria-label="Strobo Atap"
            className={`p-2 rounded-lg border transition-colors ${
              hud.stroboOn
                ? 'bg-sky-500/20 border-sky-400 text-sky-300'
                : 'bg-[#0b0e14]/88 border-white/12 text-slate-300'
            }`}
          >
            <Sparkles className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={onToggleMute}
            aria-label={muted ? 'Nyalakan suara' : 'Bisukan suara'}
            className="p-2 rounded-lg bg-[#0b0e14]/88 border border-white/12 text-slate-200 hover:border-white/30"
          >
            {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
          </button>
          <button
            type="button"
            onClick={onExitToLobby}
            className="flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[#0b0e14]/88 border border-white/12 text-xs font-medium text-white hover:border-amber-400 transition-colors whitespace-nowrap"
          >
            <Home className="w-3.5 h-3.5" />
            <span>Garasi</span>
          </button>
        </div>
      </div>

      {/* Empty Fuel Modal */}
      {hud.isEmptyFuel && (
        <div className="pointer-events-auto self-center my-auto bg-[#0b0e14]/96 border border-red-500/60 rounded-xl p-5 max-w-sm w-full text-center shadow-2xl">
          <Fuel className="w-8 h-8 text-red-400 mx-auto mb-2" />
          <h3 className="text-base font-bold text-white" style={{ fontFamily: 'var(--font-display)' }}>
            Bahan Bakar Habis!
          </h3>
          <p className="text-xs text-slate-300 mt-1">
            Isi BBM darurat untuk lanjut perjalanan atau kembali ke garasi.
          </p>
          <div className="flex gap-2 mt-4">
            <button
              type="button"
              onClick={onBuyEmergencyFuel}
              className="flex-1 py-2.5 px-3 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-bold"
            >
              Isi Penuh (Rp 15.000)
            </button>
            <button
              type="button"
              onClick={onExitToLobby}
              className="py-2.5 px-3 rounded-lg bg-slate-800 border border-white/15 text-slate-200 text-xs font-medium"
            >
              Garasi
            </button>
          </div>
        </div>
      )}

      {/* Collapsible Live Convoy Chat */}
      {activeRoomId && chatOpen && (
        <div className="pointer-events-auto self-end mr-1 my-auto w-64 max-w-[85vw] rounded-lg bg-[#0b0e14]/92 border border-white/15 overflow-hidden flex flex-col max-h-[240px]">
          <div className="px-3 py-1.5 border-b border-white/10 text-[11px] font-semibold text-emerald-300 flex items-center justify-between">
            <span>Chat Konvoi ({activeRoomId})</span>
            <button type="button" onClick={() => setChatOpen(false)} className="text-slate-400 hover:text-white text-xs">
              ×
            </button>
          </div>
          <div className="flex-1 overflow-y-auto px-2.5 py-2 space-y-1.5 text-[11px] exte-scroll">
            {chatMessages.length === 0 ? (
              <div className="text-slate-500 italic">Belum ada pesan. Sapa sopir lain!</div>
            ) : (
              chatMessages.slice(-20).map((m) => (
                <div key={m.id} className="leading-snug">
                  <span className={m.authType === 'google' ? 'text-amber-300 font-semibold' : 'text-sky-300 font-semibold'}>
                    {m.name}:{' '}
                  </span>
                  <span className="text-slate-200">{m.text}</span>
                </div>
              ))
            )}
          </div>
          <form
            className="flex gap-1 p-1.5 border-t border-white/10"
            onSubmit={(e) => {
              e.preventDefault();
              const clean = chatDraft.trim();
              if (!clean) return;
              onSendChat(clean);
              setChatDraft('');
            }}
          >
            <input
              type="text"
              value={chatDraft}
              onChange={(e) => setChatDraft(e.target.value)}
              placeholder="Tulis pesan..."
              maxLength={140}
              className="flex-1 min-w-0 px-2 py-1 rounded bg-slate-900 border border-white/10 text-[11px] text-white"
            />
            <button
              type="submit"
              aria-label="Kirim"
              className="p-1.5 rounded bg-amber-500 text-slate-950 hover:bg-amber-400"
            >
              <Send className="w-3.5 h-3.5" />
            </button>
          </form>
        </div>
      )}

      {/* Bottom Controls Row: Steering Wheel | Action Cluster | Brake & Gas Pedals */}
      <div className="flex items-end justify-between gap-3">
        {/* RCC UI Steering Wheel */}
        <div className="pointer-events-auto flex flex-col items-center gap-1">
          <div
            ref={wheelRef}
            onPointerDown={handleWheelDown}
            onPointerMove={handleWheelMove}
            onPointerUp={handleWheelUp}
            onPointerCancel={handleWheelUp}
            className="w-28 h-28 sm:w-32 sm:h-32 rounded-full bg-[#0b0e14]/82 border-2 border-white/18 flex items-center justify-center touch-none cursor-grab active:cursor-grabbing"
            title="Seret untuk setir (atau tekan A/D / Panah Kiri-Kanan)"
          >
            <svg
              viewBox="0 0 120 120"
              className="w-24 h-24 sm:w-28 sm:h-28 transition-transform duration-75"
              style={{ transform: `rotate(${hud.steerAngleDeg * 0.7}deg)` }}
            >
              <circle cx="60" cy="60" r="46" fill="none" stroke="#334155" strokeWidth="11" />
              <circle cx="60" cy="60" r="46" fill="none" stroke="#f59e0b" strokeWidth="3" strokeDasharray="24 265" strokeDashoffset="-12" />
              <line x1="18" y1="60" x2="102" y2="60" stroke="#475569" strokeWidth="9" strokeLinecap="round" />
              <line x1="60" y1="60" x2="60" y2="104" stroke="#475569" strokeWidth="9" strokeLinecap="round" />
              <circle cx="60" cy="60" r="15" fill="#1e293b" stroke="#94a3b8" strokeWidth="2.5" />
              <text x="60" y="64" textAnchor="middle" fill="#f59e0b" fontSize="9" fontWeight="700" fontFamily="Chakra Petch">
                EXTE
              </text>
            </svg>
          </div>
          <span className="hidden sm:block text-[10px] text-slate-300 bg-[#0b0e14]/75 px-2 py-0.5 rounded">
            A / D atau Seret
          </span>
        </div>

        {/* Center Action Bar */}
        <div className="pointer-events-auto flex flex-wrap items-center justify-center gap-1.5 bg-[#0b0e14]/88 border border-white/12 rounded-lg p-1.5">
          <button
            type="button"
            onClick={onToggleEngine}
            className={`flex items-center gap-1.5 px-3 py-2 rounded-md text-xs font-semibold transition-colors whitespace-nowrap ${
              hud.engineOn
                ? 'bg-emerald-600/25 border border-emerald-400/60 text-emerald-300'
                : 'bg-slate-800 border border-white/10 text-slate-300'
            }`}
          >
            <Power className="w-3.5 h-3.5" />
            <span>{hud.engineOn ? 'Mesin ON' : 'Start (E)'}</span>
          </button>

          <button
            type="button"
            onClick={onTriggerTelolet}
            className={`flex items-center gap-1.5 px-3.5 py-2 rounded-md text-xs font-bold transition-colors whitespace-nowrap ${
              hud.teloletActive
                ? 'bg-amber-400 text-slate-950'
                : 'bg-amber-500 hover:bg-amber-400 text-slate-950'
            }`}
            style={{ fontFamily: 'var(--font-display)' }}
          >
            <Volume2 className="w-3.5 h-3.5" />
            <span>TELOLET (H)</span>
          </button>

          <button
            type="button"
            onClick={onToggleHandbrake}
            className={`flex items-center gap-1.5 px-2.5 py-2 rounded-md text-xs font-medium border transition-colors whitespace-nowrap ${
              hud.handbrake
                ? 'bg-red-600/35 border-red-400 text-red-200'
                : 'bg-slate-800/80 border-white/10 text-slate-300'
            }`}
          >
            <ShieldAlert className="w-3.5 h-3.5" />
            <span>Handbrake</span>
          </button>

          <button
            type="button"
            onClick={onToggleDoor}
            className={`hidden sm:flex items-center gap-1.5 px-2.5 py-2 rounded-md text-xs font-medium border transition-colors whitespace-nowrap ${
              hud.doorOpen
                ? 'bg-sky-500/25 border-sky-400 text-sky-200'
                : 'bg-slate-800/80 border-white/10 text-slate-300'
            }`}
          >
            <DoorOpen className="w-3.5 h-3.5" />
            <span>Pintu</span>
          </button>
        </div>

        {/* Brake & Gas Pedals */}
        <div className="pointer-events-auto flex items-end gap-2">
          <button
            type="button"
            onPointerDown={(e) => {
              e.currentTarget.setPointerCapture(e.pointerId);
              onBrakeChange(true);
            }}
            onPointerUp={() => onBrakeChange(false)}
            onPointerCancel={() => onBrakeChange(false)}
            onPointerLeave={() => onBrakeChange(false)}
            className="w-16 h-24 sm:w-20 sm:h-28 rounded-lg bg-red-950/88 hover:bg-red-900/90 active:bg-red-600 border-2 border-red-500/60 flex flex-col items-center justify-center text-red-100 font-bold touch-none"
            style={{ fontFamily: 'var(--font-display)' }}
          >
            <span className="text-sm">REM</span>
            <span className="text-[10px] font-mono text-red-300/80 mt-0.5">S / ↓</span>
          </button>
          <button
            type="button"
            onPointerDown={(e) => {
              e.currentTarget.setPointerCapture(e.pointerId);
              onGasChange(true);
            }}
            onPointerUp={() => onGasChange(false)}
            onPointerCancel={() => onGasChange(false)}
            onPointerLeave={() => onGasChange(false)}
            className="w-18 h-28 sm:w-22 sm:h-32 rounded-lg bg-emerald-950/88 hover:bg-emerald-900/90 active:bg-emerald-500 border-2 border-emerald-400/70 flex flex-col items-center justify-center text-emerald-100 font-bold touch-none"
            style={{ fontFamily: 'var(--font-display)' }}
          >
            <span className="text-base">GAS</span>
            <span className="text-[10px] font-mono text-emerald-300/80 mt-0.5">W / ↑</span>
          </button>
        </div>
      </div>
    </div>
  );
}
