import {
  Box,
  Briefcase,
  ChevronDown,
  ChevronUp,
  DoorOpen,
  FileCode2,
  MapPin,
  Palette,
  Play,
  RotateCcw,
  Sparkles,
  Upload,
  User,
  Users,
  Volume2,
  VolumeX,
  Wifi,
  WifiOff,
  Wrench,
} from 'lucide-react';
import { useRef, useState } from 'react';
import {
  CHASSIS_CATALOG,
  FBUMPER_CATALOG,
  formatRupiah,
  LIVERY_CATALOG,
  RBUMPER_CATALOG,
  ROUTE_PRESETS,
  STROBO_CATALOG,
  TELOLET_CATALOG,
  VELG_CATALOG,
} from '../game/catalog';
import { CustomModelTransform } from '../game/TruckGameEngine';
import { ActiveJobState, PlayerSave, RouteId, TruckConfig } from '../game/types';
import { PWAInstallButton } from './PWAInstallButton';

type LobbyTab = 'livery' | 'bumper' | 'strobo_velg' | 'klakson_bak' | 'model3d' | 'rute' | 'profil';

export interface CustomModelInfo {
  name: string;
  format: 'FBX' | 'OBJ' | 'GLTF';
  meshCount: number;
  missingTextures?: number;
}

interface LobbyOverlayProps {
  save: PlayerSave;
  onStartDrive: () => void;
  onBuyOrEquip: <K extends keyof TruckConfig>(
    category: K,
    id: TruckConfig[K],
    price: number,
    name: string
  ) => void;
  onSelectRoute: (routeId: RouteId) => void;
  onToggleMute: () => void;
  onToggleDoor: () => void;
  onTestTelolet: () => void;
  onOpenArchive: () => void;
  onOpenMultiplayer: () => void;
  playerBadgeLabel: string | null;
  activeRoomId: string | null;
  onUpdatePlayerName: (name: string) => void;
  onAddBonusMoney: () => void;
  onResetSave: () => void;
  customModel: CustomModelInfo | null;
  customModelLoading: boolean;
  customModelError: string | null;
  customTransform: CustomModelTransform;
  onImportModel: (files: File[], extraFiles?: File[]) => void;
  onChangeCustomTransform: (next: CustomModelTransform) => void;
  onClearCustomModel: () => void;
  offlineMode: boolean;
  isNetworkOnline: boolean;
  activeJob: ActiveJobState | null;
  onToggleOffline: () => void;
  onOpenJobs: () => void;
}

export function LobbyOverlay({
  save,
  onStartDrive,
  onBuyOrEquip,
  onSelectRoute,
  onToggleMute,
  onToggleDoor,
  onTestTelolet,
  onOpenArchive,
  onOpenMultiplayer,
  playerBadgeLabel,
  activeRoomId,
  onUpdatePlayerName,
  onAddBonusMoney,
  onResetSave,
  customModel,
  customModelLoading,
  customModelError,
  customTransform,
  onImportModel,
  onChangeCustomTransform,
  onClearCustomModel,
  offlineMode,
  isNetworkOnline,
  activeJob,
  onToggleOffline,
  onOpenJobs,
}: LobbyOverlayProps) {
  const [tab, setTab] = useState<LobbyTab>('livery');
  const [dockOpen, setDockOpen] = useState(true);
  const [nameDraft, setNameDraft] = useState(save.playerName);
  const [companionFiles, setCompanionFiles] = useState<File[]>([]);
  const [isDraggingFile, setIsDraggingFile] = useState(false);
  const mainFileInputRef = useRef<HTMLInputElement>(null);
  const extraFileInputRef = useRef<HTMLInputElement>(null);

  const selectedRoute = ROUTE_PRESETS.find((r) => r.id === save.selectedRoute) ?? ROUTE_PRESETS[0];

  const renderItemCard = <K extends keyof TruckConfig>(
    category: K,
    item: { id: TruckConfig[K]; name: string; desc: string; price: number; swatch?: string }
  ) => {
    const owned = (save.owned[category] as string[]).includes(item.id as string);
    const equipped = save.truck[category] === item.id;
    const canAfford = save.money >= item.price;

    return (
      <button
        key={String(item.id)}
        type="button"
        onClick={() => onBuyOrEquip(category, item.id, item.price, item.name)}
        className={`group flex flex-col justify-between text-left p-3 rounded-lg border transition-colors min-w-[168px] shrink-0 ${
          equipped
            ? 'bg-amber-500/18 border-amber-400 text-white'
            : owned
            ? 'bg-slate-800/80 border-white/12 text-slate-100 hover:border-white/30'
            : canAfford
            ? 'bg-slate-900/90 border-white/10 text-slate-100 hover:border-amber-400/60'
            : 'bg-slate-900/60 border-white/5 text-slate-400'
        }`}
      >
        <div className="flex items-center justify-between gap-2 mb-1.5">
          <span
            className="w-4 h-4 rounded-sm border border-white/25 shrink-0"
            style={{ backgroundColor: item.swatch ?? '#475569' }}
          />
          <span
            className={`text-[11px] font-mono tabular-nums whitespace-nowrap ${
              equipped ? 'text-amber-300 font-semibold' : owned ? 'text-emerald-400' : 'text-slate-300'
            }`}
          >
            {equipped ? 'DIPAKAI' : owned ? 'DIMILIKI' : item.price === 0 ? 'GRATIS' : formatRupiah(item.price)}
          </span>
        </div>
        <div className="text-xs font-semibold leading-tight truncate">{item.name}</div>
        <div className="text-[11px] text-slate-400 leading-snug mt-0.5 line-clamp-2">{item.desc}</div>
      </button>
    );
  };

  return (
    <div className="pointer-events-none fixed inset-0 z-10 flex flex-col justify-between">
      {/* Top Bar Contract: Single clean row, solid translucent rgba (no backdrop-blur over WebGL) */}
      <header className="pointer-events-auto flex items-center justify-between gap-4 px-5 py-3 bg-[#0b0e14]/88 border-b border-white/10">
        <div className="flex items-center gap-2.5 shrink-0">
          <img
            src="/pwa-192x192.png"
            alt="Truck Simulator 3D"
            className="w-8 h-8 rounded-lg object-cover shrink-0"
          />
          <span
            className="text-lg font-bold tracking-tight text-white whitespace-nowrap shrink-0"
            style={{ fontFamily: 'var(--font-display)' }}
          >
            Truck Simulator 3D
          </span>
        </div>

        <div className="hidden md:flex items-center gap-5 text-xs text-slate-300 whitespace-nowrap">
          <button
            type="button"
            onClick={onOpenArchive}
            className="flex items-center gap-1.5 hover:text-amber-300 transition-colors whitespace-nowrap shrink-0"
          >
            <FileCode2 className="w-3.5 h-3.5" />
            <span>Arsip APK V4</span>
          </button>
          <span className="text-white/20" aria-hidden="true">·</span>
          <span className="text-slate-300 whitespace-nowrap">
            Rute: <strong className="text-white font-semibold">{selectedRoute.name}</strong>
          </span>
          <span className="text-white/20" aria-hidden="true">·</span>
          <span className="font-mono tabular-nums text-amber-400 font-semibold whitespace-nowrap">
            {formatRupiah(save.money)}
          </span>
        </div>

        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
          <button
            type="button"
            onClick={onToggleOffline}
            title={offlineMode ? 'Kembali ke Mode Online' : 'Aktifkan Mode Offline (Solo tanpa login)'}
            className={`flex items-center gap-1.5 px-2.5 py-2 rounded-lg border text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
              offlineMode || !isNetworkOnline
                ? 'bg-amber-500/20 border-amber-400/60 text-amber-300'
                : 'bg-slate-800/90 border-white/12 text-emerald-300 hover:border-emerald-400/60'
            }`}
          >
            {offlineMode || !isNetworkOnline ? (
              <WifiOff className="w-3.5 h-3.5" />
            ) : (
              <Wifi className="w-3.5 h-3.5" />
            )}
            <span className="hidden sm:inline">
              {!isNetworkOnline ? 'No Net' : offlineMode ? 'Offline' : 'Online'}
            </span>
          </button>
          <button
            type="button"
            onClick={onOpenMultiplayer}
            className={`flex items-center gap-1.5 px-2.5 sm:px-3 py-2 rounded-lg border text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
              offlineMode || !isNetworkOnline
                ? 'bg-slate-900/80 border-white/10 text-slate-400 hover:text-white'
                : activeRoomId
                ? 'bg-emerald-600/25 border-emerald-400/60 text-emerald-300'
                : 'bg-slate-800/90 border-white/12 text-slate-100 hover:border-amber-400'
            }`}
          >
            <Users className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">
              {activeRoomId ? activeRoomId : playerBadgeLabel ? playerBadgeLabel : 'Multiplayer'}
            </span>
          </button>
          <PWAInstallButton />
          <button
            type="button"
            onClick={onOpenArchive}
            aria-label="Arsip APK V4"
            className="md:hidden p-2 rounded-lg bg-slate-800/90 border border-white/10 text-slate-200 hover:border-amber-400/50 transition-colors"
          >
            <FileCode2 className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={onToggleMute}
            aria-label={save.muted ? 'Nyalakan suara' : 'Bisukan suara'}
            className="p-2 rounded-lg bg-slate-800/90 border border-white/10 text-slate-200 hover:border-white/30 transition-colors"
          >
            {save.muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
          </button>
          <button
            type="button"
            onClick={onOpenJobs}
            className="flex items-center gap-1.5 px-3.5 sm:px-4 py-2 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-bold tracking-wide transition-colors whitespace-nowrap shrink-0"
            style={{ fontFamily: 'var(--font-display)' }}
          >
            <Briefcase className="w-3.5 h-3.5" />
            <span>{activeJob ? 'LANJUT KERJA' : 'KERJA'}</span>
          </button>
        </div>
      </header>

      {/* Mobile money strip right under header */}
      <div className="md:hidden pointer-events-none flex items-center justify-between px-4 pt-2 text-[11px] text-slate-200">
        <span className="bg-[#0b0e14]/82 px-2.5 py-1 rounded border border-white/10 font-mono tabular-nums text-amber-400 font-semibold">
          {formatRupiah(save.money)}
        </span>
        <span className="bg-[#0b0e14]/82 px-2.5 py-1 rounded border border-white/10 text-slate-300">
          {selectedRoute.name}
        </span>
      </div>

      {/* Center stays 100% open for 3D truck showcase & orbit drag */}
      <div className="flex-1 flex items-start justify-end p-4 pointer-events-none">
        <div className="hidden sm:flex items-center gap-2 px-3 py-1.5 rounded bg-[#0b0e14]/75 border border-white/10 text-[11px] text-slate-300">
          <span>Seret untuk putar kamera</span>
          <span className="text-white/25" aria-hidden="true">·</span>
          <span>Scroll untuk zoom</span>
        </div>
      </div>

      {/* Collapsible Unified Bottom Control Dock */}
      <div className="pointer-events-auto flex flex-col items-center px-3 pb-3">
        <div className="w-full max-w-[960px]">
          <div className="flex items-center justify-between mb-1 px-1">
            <button
              type="button"
              onClick={() => setDockOpen((v) => !v)}
              className="flex items-center gap-1.5 px-3 py-1 rounded-t-md bg-[#0b0e14]/92 border border-b-0 border-white/12 text-[11px] font-medium text-slate-200 hover:text-amber-300 transition-colors"
            >
              {dockOpen ? <ChevronDown className="w-3.5 h-3.5" /> : <ChevronUp className="w-3.5 h-3.5" />}
              <span>{dockOpen ? 'Sembunyikan Garasi' : 'Buka Garasi & Modifikasi'}</span>
            </button>

            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={onTestTelolet}
                className="flex items-center gap-1.5 px-2.5 py-1 rounded-t-md bg-[#0b0e14]/92 border border-b-0 border-white/12 text-[11px] text-amber-300 hover:bg-amber-500/20 transition-colors whitespace-nowrap"
              >
                <Sparkles className="w-3 h-3" />
                <span>Tes Telolet</span>
              </button>
              <button
                type="button"
                onClick={onStartDrive}
                className="flex items-center gap-1.5 px-2.5 py-1 rounded-t-md bg-[#0b0e14]/92 border border-b-0 border-white/12 text-[11px] font-medium text-emerald-300 hover:bg-emerald-500/20 transition-colors whitespace-nowrap"
              >
                <Play className="w-3 h-3 fill-current" />
                <span>Jalan Santai</span>
              </button>
              <button
                type="button"
                onClick={onToggleDoor}
                className="flex items-center gap-1.5 px-2.5 py-1 rounded-t-md bg-[#0b0e14]/92 border border-b-0 border-white/12 text-[11px] text-slate-200 hover:bg-white/10 transition-colors whitespace-nowrap"
              >
                <DoorOpen className="w-3 h-3" />
                <span>Pintu Bak</span>
              </button>
            </div>
          </div>

          {dockOpen && (
            <div className="bg-[#0b0e14]/92 border border-white/12 rounded-lg overflow-hidden shadow-2xl">
              {/* Dock Tabs */}
              <div className="flex items-center gap-1 px-2.5 pt-2 pb-2 border-b border-white/10 overflow-x-auto exte-scroll">
                {(
                  [
                    { id: 'livery', label: 'Livery', icon: Palette },
                    { id: 'model3d', label: 'Impor 3D', icon: Box },
                    { id: 'bumper', label: 'Bumper', icon: Wrench },
                    { id: 'strobo_velg', label: 'Strobo & Velg', icon: Sparkles },
                    { id: 'klakson_bak', label: 'Telolet & Bak', icon: DoorOpen },
                    { id: 'rute', label: 'Rute', icon: MapPin },
                    { id: 'profil', label: 'Profil', icon: User },
                  ] as const
                ).map(({ id, label, icon: Icon }) => (
                  <button
                    key={id}
                    type="button"
                    onClick={() => setTab(id)}
                    className={`flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium whitespace-nowrap shrink-0 transition-colors ${
                      tab === id
                        ? 'bg-amber-500 text-slate-950 font-semibold'
                        : 'text-slate-300 hover:text-white hover:bg-white/8'
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5" />
                    <span>{label}</span>
                  </button>
                ))}
              </div>

              {/* Dock Content */}
              <div className="p-3 overflow-x-auto exte-scroll">
                {tab === 'livery' && (
                  <div className="flex gap-2.5">{LIVERY_CATALOG.map((item) => renderItemCard('livery', item))}</div>
                )}

                {tab === 'bumper' && (
                  <div className="flex flex-col gap-2.5">
                    <div className="flex items-center gap-2 overflow-x-auto pb-1 exte-scroll">
                      <span className="text-[11px] font-medium text-slate-400 w-16 shrink-0">Depan</span>
                      {FBUMPER_CATALOG.map((item) => renderItemCard('frontBumper', item))}
                    </div>
                    <div className="flex items-center gap-2 overflow-x-auto pb-1 exte-scroll">
                      <span className="text-[11px] font-medium text-slate-400 w-16 shrink-0">Belakang</span>
                      {RBUMPER_CATALOG.map((item) => renderItemCard('rearBumper', item))}
                    </div>
                  </div>
                )}

                {tab === 'strobo_velg' && (
                  <div className="flex flex-col gap-2.5">
                    <div className="flex items-center gap-2 overflow-x-auto pb-1 exte-scroll">
                      <span className="text-[11px] font-medium text-slate-400 w-16 shrink-0">Strobo</span>
                      {STROBO_CATALOG.map((item) => renderItemCard('strobo', item))}
                    </div>
                    <div className="flex items-center gap-2 overflow-x-auto pb-1 exte-scroll">
                      <span className="text-[11px] font-medium text-slate-400 w-16 shrink-0">Velg</span>
                      {VELG_CATALOG.map((item) => renderItemCard('velg', item))}
                    </div>
                  </div>
                )}

                {tab === 'klakson_bak' && (
                  <div className="flex flex-col gap-2.5">
                    <div className="flex items-center gap-2 overflow-x-auto pb-1 exte-scroll">
                      <span className="text-[11px] font-medium text-slate-400 w-16 shrink-0">Klakson</span>
                      {TELOLET_CATALOG.map((item) => renderItemCard('telolet', item))}
                    </div>
                    <div className="flex items-center gap-2 overflow-x-auto pb-1 exte-scroll">
                      <span className="text-[11px] font-medium text-slate-400 w-16 shrink-0">Bak/Bodi</span>
                      {CHASSIS_CATALOG.map((item) => renderItemCard('chassis', item))}
                    </div>
                  </div>
                )}

                {tab === 'model3d' && (
                  <div
                    onDragOver={(e) => {
                      e.preventDefault();
                      setIsDraggingFile(true);
                    }}
                    onDragLeave={() => setIsDraggingFile(false)}
                    onDrop={(e) => {
                      e.preventDefault();
                      setIsDraggingFile(false);
                      const dropped = Array.from(e.dataTransfer.files || []);
                      if (dropped.length > 0) onImportModel(dropped, companionFiles);
                    }}
                    className={`flex flex-col lg:flex-row lg:items-center justify-between gap-4 p-2 rounded-lg border border-dashed transition-colors ${
                      isDraggingFile
                        ? 'border-amber-400 bg-amber-500/12'
                        : 'border-white/15 bg-slate-950/30'
                    }`}
                  >
                    <div className="flex flex-col gap-2 min-w-[260px]">
                      <div className="text-xs font-semibold text-white">
                        Impor Model Truk/Kendaraan (.fbx, .obj, .glb/.gltf)
                      </div>
                      <div className="flex flex-wrap items-center gap-2">
                        <input
                          ref={mainFileInputRef}
                          type="file"
                          multiple
                          className="sr-only"
                          disabled={customModelLoading}
                          onChange={(e) => {
                            const picked = Array.from(e.target.files || []);
                            if (picked.length > 0) onImportModel(picked, companionFiles);
                            e.target.value = '';
                          }}
                        />
                        <input
                          ref={extraFileInputRef}
                          type="file"
                          multiple
                          className="sr-only"
                          onChange={(e) => {
                            const picked = Array.from(e.target.files || []);
                            if (picked.length > 0) setCompanionFiles((prev) => [...prev, ...picked]);
                            e.target.value = '';
                          }}
                        />
                        <button
                          type="button"
                          disabled={customModelLoading}
                          onClick={() => mainFileInputRef.current?.click()}
                          className="cursor-pointer inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-amber-500 hover:bg-amber-400 disabled:opacity-60 text-slate-950 text-xs font-bold whitespace-nowrap transition-colors"
                        >
                          <Upload className="w-3.5 h-3.5" />
                          <span>{customModelLoading ? 'Memuat...' : 'Pilih File .FBX / .OBJ / .GLB'}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => extraFileInputRef.current?.click()}
                          className="cursor-pointer inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 border border-white/12 text-slate-200 text-xs whitespace-nowrap transition-colors"
                        >
                          <span>
                            {companionFiles.length > 0
                              ? `+ ${companionFiles.length} file tekstur/MTL`
                              : '+ .MTL / Tekstur (Opsional)'}
                          </span>
                        </button>
                        {companionFiles.length > 0 && (
                          <button
                            type="button"
                            onClick={() => setCompanionFiles([])}
                            className="px-2 py-2 rounded-lg bg-slate-900 hover:bg-slate-800 border border-white/10 text-slate-400 text-[11px] whitespace-nowrap"
                          >
                            Hapus Tekstur
                          </button>
                        )}
                        {customModel && (
                          <button
                            type="button"
                            onClick={onClearCustomModel}
                            className="inline-flex items-center gap-1 px-3 py-2 rounded-lg bg-red-900/60 hover:bg-red-800 border border-red-500/40 text-red-100 text-xs whitespace-nowrap"
                          >
                            <RotateCcw className="w-3 h-3" />
                            <span>Pakai Truk Standar</span>
                          </button>
                        )}
                      </div>
                      <div className="text-[11px] text-slate-400">
                        Bisa tarik &amp; lepas file, atau pilih banyak file sekaligus (model + .mtl/.png/.jpg).
                      </div>
                      {customModel && (
                        <div className="text-[11px] text-emerald-300">
                          Aktif: <strong>{customModel.name}</strong> ({customModel.format} · {customModel.meshCount} mesh)
                          {customModel.missingTextures ? (
                            <span className="text-amber-300">
                              {' '}· {customModel.missingTextures} tekstur eksternal tidak ikut dipilih (bisa tambah via tombol + Tekstur).
                            </span>
                          ) : null}
                        </div>
                      )}
                      {customModelError && (
                        <div className="text-[11px] text-red-300 bg-red-950/50 border border-red-500/30 rounded px-2.5 py-1.5">
                          {customModelError}
                        </div>
                      )}
                    </div>

                    {customModel && (
                      <div className="flex flex-wrap items-center gap-4 text-[11px] text-slate-300">
                        <div className="flex flex-col gap-1">
                          <span className="text-slate-400">Putar Arah</span>
                          <div className="flex gap-1">
                            {[0, 90, 180, 270].map((deg) => (
                              <button
                                key={deg}
                                type="button"
                                onClick={() => onChangeCustomTransform({ ...customTransform, yawDeg: deg })}
                                className={`px-2 py-1 rounded border text-[11px] font-mono ${
                                  customTransform.yawDeg === deg
                                    ? 'bg-amber-500 border-amber-400 text-slate-950 font-bold'
                                    : 'bg-slate-900 border-white/12 text-slate-300'
                                }`}
                              >
                                {deg}°
                              </button>
                            ))}
                          </div>
                        </div>

                        <label className="flex flex-col gap-1 w-32">
                          <span className="text-slate-400 flex justify-between">
                            <span>Skala</span>
                            <span className="font-mono text-white">{customTransform.scale.toFixed(1)}x</span>
                          </span>
                          <input
                            type="range"
                            min={0.3}
                            max={2.6}
                            step={0.1}
                            value={customTransform.scale}
                            onChange={(e) =>
                              onChangeCustomTransform({ ...customTransform, scale: Number(e.target.value) })
                            }
                            className="accent-amber-400"
                          />
                        </label>

                        <label className="flex flex-col gap-1 w-32">
                          <span className="text-slate-400 flex justify-between">
                            <span>Tinggi</span>
                            <span className="font-mono text-white">{customTransform.yOffset.toFixed(2)}m</span>
                          </span>
                          <input
                            type="range"
                            min={-1.0}
                            max={1.5}
                            step={0.05}
                            value={customTransform.yOffset}
                            onChange={(e) =>
                              onChangeCustomTransform({ ...customTransform, yOffset: Number(e.target.value) })
                            }
                            className="accent-amber-400"
                          />
                        </label>
                      </div>
                    )}
                  </div>
                )}

                {tab === 'rute' && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
                    {ROUTE_PRESETS.map((r) => {
                      const active = save.selectedRoute === r.id;
                      return (
                        <button
                          key={r.id}
                          type="button"
                          onClick={() => onSelectRoute(r.id)}
                          className={`p-3 rounded-lg border text-left transition-colors ${
                            active
                              ? 'bg-amber-500/18 border-amber-400 text-white'
                              : 'bg-slate-900/90 border-white/10 text-slate-200 hover:border-white/30'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2 mb-1">
                            <span
                              className="w-2.5 h-2.5 rounded-full shrink-0"
                              style={{ backgroundColor: r.accentHex }}
                            />
                            <span className="text-[11px] font-mono tabular-nums text-emerald-400">
                              Kontrak Kerja
                            </span>
                          </div>
                          <div className="text-xs font-semibold">{r.name}</div>
                          <div className="text-[11px] text-slate-400 mt-0.5 leading-snug">{r.subtitle}</div>
                          <div className="text-[10px] font-mono text-slate-400 mt-1.5">
                            {r.tollFee > 0 ? `Tol: ${formatRupiah(r.tollFee)}` : 'Bebas Tol'}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                )}

                {tab === 'profil' && (
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 py-1">
                    <div className="flex flex-col gap-2 min-w-[240px]">
                      <label className="text-[11px] text-slate-400" htmlFor="player-name-input">
                        Nama Sopir (PLAYER_NAME)
                      </label>
                      <div className="flex gap-2">
                        <input
                          id="player-name-input"
                          type="text"
                          value={nameDraft}
                          onChange={(e) => setNameDraft(e.target.value)}
                          maxLength={24}
                          className="flex-1 px-3 py-1.5 rounded bg-slate-900 border border-white/15 text-xs text-white"
                        />
                        <button
                          type="button"
                          onClick={() => onUpdatePlayerName(nameDraft.trim() || 'Kapten Exte')}
                          className="px-3 py-1.5 rounded bg-amber-500 text-slate-950 text-xs font-semibold hover:bg-amber-400 whitespace-nowrap"
                        >
                          Simpan
                        </button>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-4 text-xs text-slate-300 font-mono tabular-nums">
                      <div>
                        <div className="text-[10px] font-sans text-slate-400">Kerja Selesai</div>
                        <div className="text-emerald-400 font-semibold">{save.jobsCompleted}x</div>
                      </div>
                      <div>
                        <div className="text-[10px] font-sans text-slate-400">Total Jarak</div>
                        <div className="text-white font-semibold">{save.totalDistanceKm.toFixed(2)} km</div>
                      </div>
                      <div>
                        <div className="text-[10px] font-sans text-slate-400">Bonus Telolet</div>
                        <div className="text-white font-semibold">{save.teloletCount}x</div>
                      </div>
                      <div>
                        <div className="text-[10px] font-sans text-slate-400">Oleng Kapten</div>
                        <div className="text-white font-semibold">{save.olengBonusCount}x</div>
                      </div>
                      <div>
                        <div className="text-[10px] font-sans text-slate-400">Belanja Modif</div>
                        <div className="text-white font-semibold">{formatRupiah(save.moneySpent)}</div>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={onAddBonusMoney}
                        className="px-3 py-1.5 rounded bg-emerald-600/90 hover:bg-emerald-500 text-white text-xs font-medium whitespace-nowrap"
                      >
                        +Modal Rp 50rb
                      </button>
                      <button
                        type="button"
                        onClick={onResetSave}
                        className="flex items-center gap-1 px-3 py-1.5 rounded bg-slate-800 hover:bg-red-900/60 border border-white/10 text-slate-200 text-xs whitespace-nowrap"
                      >
                        <RotateCcw className="w-3 h-3" />
                        <span>Reset</span>
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
