import {
  LogIn,
  LogOut,
  Plus,
  RefreshCw,
  Trophy,
  UserCircle2,
  Users,
  WifiOff,
  X,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { AuthSession, fetchLeaderboard, LeaderboardEntry } from '../firebase';
import { ROUTE_PRESETS } from '../game/catalog';
import { ConvoyRoomSummary } from '../game/multiplayer';
import { RouteId } from '../game/types';

interface MultiplayerModalProps {
  session: AuthSession | null;
  authLoading: boolean;
  authNotice: string | null;
  wsConnected: boolean;
  rooms: ConvoyRoomSummary[];
  activeRoomId: string | null;
  defaultRoute: RouteId;
  onClose: () => void;
  onLoginGoogle: () => void;
  onLoginGuest: (nameDraft?: string) => void;
  onLogout: () => void;
  onRefreshRooms: () => void;
  onJoinRoom: (roomId: string, routeId: RouteId) => void;
  onLeaveRoom: () => void;
  onSwitchOffline?: () => void;
}

export function MultiplayerModal({
  session,
  authLoading,
  authNotice,
  wsConnected,
  rooms,
  activeRoomId,
  defaultRoute,
  onClose,
  onLoginGoogle,
  onLoginGuest,
  onLogout,
  onRefreshRooms,
  onJoinRoom,
  onLeaveRoom,
  onSwitchOffline,
}: MultiplayerModalProps) {
  const [tab, setTab] = useState<'rooms' | 'board'>('rooms');
  const [customCode, setCustomCode] = useState('');
  const [customRoute, setCustomRoute] = useState<RouteId>(defaultRoute);
  const [guestName, setGuestName] = useState('');
  const [board, setBoard] = useState<LeaderboardEntry[]>([]);
  const [boardLoading, setBoardLoading] = useState(false);

  useEffect(() => {
    if (tab !== 'board') return;
    setBoardLoading(true);
    fetchLeaderboard()
      .then((list) => setBoard(list))
      .finally(() => setBoardLoading(false));
  }, [tab]);

  const handleCreateOrJoin = () => {
    const clean = customCode.trim().toUpperCase().replace(/[^A-Z0-9_-]/g, '').slice(0, 20);
    const roomId = clean || `KONVOI-${Math.floor(100 + Math.random() * 900)}`;
    onJoinRoom(roomId, customRoute);
  };

  return (
    <div className="fixed inset-0 z-30 flex items-center justify-center bg-black/75 p-4">
      <div className="w-full max-w-2xl rounded-xl bg-[#0d111a] border border-white/15 shadow-2xl overflow-hidden flex flex-col max-h-[88vh]">
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-white/10 bg-[#090c13]">
          <div className="flex items-center gap-2.5">
            <Users className="w-5 h-5 text-amber-400" />
            <div>
              <h2
                className="text-base font-bold text-white leading-tight"
                style={{ fontFamily: 'var(--font-display)' }}
              >
                Multiplayer Konvoi Online
              </h2>
              <p className="text-[11px] text-slate-400">
                {wsConnected ? 'Server konvoi aktif · Real-time WebSocket' : 'Menghubungkan ke server konvoi...'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup"
            className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-white/10"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="overflow-y-auto p-5 space-y-5 exte-scroll">
          {/* Account Section (Google Login & Guest) */}
          <div className="rounded-lg border border-white/10 bg-[#121826] p-4">
            {!session ? (
              <div className="space-y-3">
                <div className="text-sm font-semibold text-white">Masuk Akun Sopir</div>
                <p className="text-xs text-slate-300">
                  Masuk dengan **Google** untuk menyimpan uang & modifikasi truk ke cloud, atau langsung main pakai akun **Guest**.
                </p>

                <div className="flex flex-col sm:flex-row gap-2.5 pt-1">
                  <button
                    type="button"
                    disabled={authLoading}
                    onClick={onLoginGoogle}
                    className="flex-1 flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-amber-500 hover:bg-amber-400 disabled:opacity-60 text-slate-950 text-xs font-bold transition-colors"
                    style={{ fontFamily: 'var(--font-display)' }}
                  >
                    <LogIn className="w-4 h-4" />
                    <span>{authLoading ? 'Memproses...' : 'Login dengan Google'}</span>
                  </button>
                </div>

                <div className="flex flex-col sm:flex-row gap-2 pt-2 border-t border-white/10">
                  <input
                    type="text"
                    value={guestName}
                    onChange={(e) => setGuestName(e.target.value)}
                    placeholder="Nama panggilan Guest (opsional)"
                    maxLength={24}
                    className="flex-1 px-3 py-2 rounded-lg bg-[#0b0f17] border border-white/12 text-xs text-white placeholder:text-slate-500"
                  />
                  <button
                    type="button"
                    disabled={authLoading}
                    onClick={() => onLoginGuest(guestName)}
                    className="flex items-center justify-center gap-2 px-4 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 border border-white/15 text-white text-xs font-semibold whitespace-nowrap transition-colors"
                  >
                    <UserCircle2 className="w-4 h-4 text-sky-400" />
                    <span>Main sebagai Guest</span>
                  </button>
                  {onSwitchOffline && (
                    <button
                      type="button"
                      onClick={onSwitchOffline}
                      className="flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg bg-slate-900 hover:bg-slate-800 border border-amber-400/35 text-amber-300 text-xs font-medium whitespace-nowrap transition-colors"
                    >
                      <WifiOff className="w-3.5 h-3.5" />
                      <span>Mode Offline</span>
                    </button>
                  )}
                </div>
              </div>
            ) : (
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  {session.photoURL ? (
                    <img
                      src={session.photoURL}
                      alt={session.name}
                      referrerPolicy="no-referrer"
                      className="w-10 h-10 rounded-full border border-amber-400/60"
                    />
                  ) : (
                    <div className="w-10 h-10 rounded-full bg-slate-700 border border-white/20 flex items-center justify-center text-white font-bold text-sm">
                      {session.name.slice(0, 2).toUpperCase()}
                    </div>
                  )}
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-bold text-white">{session.name}</span>
                      <span
                        className={`text-[10px] font-semibold px-1.5 py-0.5 rounded ${
                          session.authType === 'google'
                            ? 'bg-amber-500/20 text-amber-300 border border-amber-400/40'
                            : 'bg-sky-500/20 text-sky-300 border border-sky-400/40'
                        }`}
                      >
                        {session.authType === 'google' ? 'Google' : 'Guest'}
                      </span>
                    </div>
                    <div className="text-[11px] text-slate-400">
                      {session.isCloudUser
                        ? 'Data garasi tersinkron ke cloud'
                        : 'Mode Guest lokal — bisa gabung room online langsung'}
                    </div>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={onLogout}
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-red-900/60 border border-white/12 text-xs text-slate-200"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  <span>Keluar</span>
                </button>
              </div>
            )}

            {authNotice && (
              <div className="mt-3 text-[11px] text-amber-300 bg-amber-500/10 border border-amber-400/30 rounded-md px-3 py-2">
                {authNotice}
              </div>
            )}
          </div>

          {/* Sub Tabs */}
          <div className="flex items-center justify-between gap-2 border-b border-white/10 pb-2">
            <div className="flex gap-1.5">
              <button
                type="button"
                onClick={() => setTab('rooms')}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-semibold transition-colors ${
                  tab === 'rooms' ? 'bg-amber-500 text-slate-950' : 'text-slate-300 hover:bg-white/10'
                }`}
              >
                <Users className="w-3.5 h-3.5" />
                <span>Room Konvoi</span>
              </button>
              <button
                type="button"
                onClick={() => setTab('board')}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-semibold transition-colors ${
                  tab === 'board' ? 'bg-amber-500 text-slate-950' : 'text-slate-300 hover:bg-white/10'
                }`}
              >
                <Trophy className="w-3.5 h-3.5" />
                <span>Peringkat Sopir</span>
              </button>
            </div>

            {tab === 'rooms' && (
              <button
                type="button"
                onClick={onRefreshRooms}
                className="flex items-center gap-1 text-[11px] text-slate-300 hover:text-amber-300"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                <span>Segarkan</span>
              </button>
            )}
          </div>

          {tab === 'rooms' && (
            <div className="space-y-4">
              {!session && (
                <div className="text-[11px] text-slate-400 bg-slate-900/70 border border-white/8 rounded-lg px-3 py-2">
                  Pilih **Login dengan Google** atau **Main sebagai Guest** terlebih dahulu untuk masuk ke room konvoi.
                </div>
              )}

              {/* Room List */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {rooms.map((room) => {
                  const route = ROUTE_PRESETS.find((r) => r.id === room.routeId);
                  const isCurrent = activeRoomId === room.roomId;
                  return (
                    <div
                      key={room.roomId}
                      className={`p-3 rounded-lg border flex flex-col justify-between gap-2 ${
                        isCurrent
                          ? 'bg-emerald-500/12 border-emerald-400/60'
                          : 'bg-[#121826] border-white/10'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-mono text-xs font-bold text-white">{room.roomId}</span>
                        <span className="text-[11px] font-mono tabular-nums text-amber-300">
                          {room.playerCount}/{room.maxPlayers}
                        </span>
                      </div>
                      <div className="text-[11px] text-slate-400">
                        {route?.name ?? room.routeId}
                        {room.hostName ? ` · Host: ${room.hostName}` : ' · Kosong'}
                      </div>
                      {isCurrent ? (
                        <button
                          type="button"
                          onClick={onLeaveRoom}
                          className="mt-1 py-1.5 rounded bg-red-900/70 hover:bg-red-800 border border-red-500/40 text-red-100 text-xs font-semibold"
                        >
                          Keluar Room
                        </button>
                      ) : (
                        <button
                          type="button"
                          disabled={!session || room.playerCount >= room.maxPlayers}
                          onClick={() => onJoinRoom(room.roomId, room.routeId)}
                          className="mt-1 py-1.5 rounded bg-amber-500 hover:bg-amber-400 disabled:bg-slate-800 disabled:text-slate-500 text-slate-950 text-xs font-bold transition-colors"
                        >
                          {session ? 'Gabung & Konvoi' : 'Login Dulu'}
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>

              {/* Custom Room Creator */}
              <div className="rounded-lg border border-white/10 bg-[#0f1420] p-3.5 space-y-2.5">
                <div className="text-xs font-semibold text-white">Buat atau Masuk Kode Room Pribadi</div>
                <div className="flex flex-col sm:flex-row gap-2">
                  <input
                    type="text"
                    value={customCode}
                    onChange={(e) => setCustomCode(e.target.value.toUpperCase())}
                    placeholder="Mis: GANK-99"
                    maxLength={20}
                    className="flex-1 px-3 py-2 rounded-lg bg-[#090c13] border border-white/12 text-xs font-mono text-white placeholder:text-slate-500"
                  />
                  <select
                    value={customRoute}
                    onChange={(e) => setCustomRoute(e.target.value as RouteId)}
                    className="px-3 py-2 rounded-lg bg-[#090c13] border border-white/12 text-xs text-white"
                  >
                    {ROUTE_PRESETS.map((r) => (
                      <option key={r.id} value={r.id}>
                        {r.name}
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    disabled={!session}
                    onClick={handleCreateOrJoin}
                    className="flex items-center justify-center gap-1.5 px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 disabled:bg-slate-800 disabled:text-slate-500 text-white text-xs font-bold whitespace-nowrap"
                  >
                    <Plus className="w-4 h-4" />
                    <span>Masuk Room</span>
                  </button>
                </div>
              </div>
            </div>
          )}

          {tab === 'board' && (
            <div className="space-y-2">
              {boardLoading ? (
                <div className="text-center py-8 text-xs text-slate-400">Memuat peringkat sopir...</div>
              ) : board.length === 0 ? (
                <div className="text-center py-8 text-xs text-slate-400">
                  Belum ada catatan jarak. Login Google lalu berkendara untuk masuk peringkat.
                </div>
              ) : (
                board.map((item, idx) => (
                  <div
                    key={item.id}
                    className="flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-lg bg-[#121826] border border-white/10"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <span
                        className={`w-6 h-6 rounded text-xs font-mono font-bold flex items-center justify-center shrink-0 ${
                          idx === 0
                            ? 'bg-amber-400 text-slate-950'
                            : idx === 1
                            ? 'bg-slate-300 text-slate-950'
                            : idx === 2
                            ? 'bg-orange-600 text-white'
                            : 'bg-slate-800 text-slate-300'
                        }`}
                      >
                        {idx + 1}
                      </span>
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <span className="text-xs font-semibold text-white truncate">{item.playerName}</span>
                          <span className="text-[10px] text-amber-300">
                            {item.authType === 'google' ? '[Google]' : '[Guest]'}
                          </span>
                        </div>
                        <div className="text-[10px] text-slate-400">
                          Telolet {item.teloletCount}x · Oleng {item.olengBonusCount}x
                        </div>
                      </div>
                    </div>
                    <span className="font-mono text-xs font-bold tabular-nums text-emerald-400 shrink-0">
                      {item.totalDistanceKm.toFixed(2)} km
                    </span>
                  </div>
                ))
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
