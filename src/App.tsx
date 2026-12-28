/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { onAuthStateChanged } from 'firebase/auth';
import { useCallback, useEffect, useRef, useState } from 'react';
import { ApkArchiveModal } from './components/ApkArchiveModal';
import { DriveHud } from './components/DriveHud';
import { JobCompleteModal } from './components/JobCompleteModal';
import { JobsModal } from './components/JobsModal';
import { LandscapeGuard } from './components/LandscapeGuard';
import { CustomModelInfo, LobbyOverlay } from './components/LobbyOverlay';
import { MultiplayerModal } from './components/MultiplayerModal';
import {
  auth,
  AuthSession,
  loadCloudProfile,
  loginAsGuest,
  loginWithGoogle,
  logoutAccount,
  saveCloudProfile,
  sessionFromFirebaseUser,
} from './firebase';
import { calculateJobPayout, formatRupiah } from './game/catalog';
import { isSupportedModelFile, loadCustom3DFile } from './game/customModelLoader';
import {
  ConvoyChatMessage,
  ConvoyRoomSummary,
  MultiplayerClient,
} from './game/multiplayer';
import { DEFAULT_SAVE, loadSave, persistSave } from './game/storage';
import { CustomModelTransform, RemoteRadarItem, TruckGameEngine } from './game/TruckGameEngine';
import {
  ActiveJobState,
  DriveHudSnapshot,
  GameScreen,
  HudToast,
  JobCompletionSummary,
  JobContract,
  PlayerSave,
  RouteId,
  TruckConfig,
} from './game/types';
import { useOnlineStatus } from './hooks/useOnlineStatus';

const INITIAL_HUD: DriveHudSnapshot = {
  speedKmh: 0,
  rpm: 0,
  gear: 'N',
  fuel: 100,
  maxFuel: 100,
  engineOn: true,
  handbrake: false,
  doorOpen: false,
  lightsOn: false,
  stroboOn: true,
  steerAngleDeg: 0,
  bodyRollDeg: 0,
  distanceKm: 0,
  sessionEarnings: 0,
  cameraMode: 'CHASE',
  trafficLight: 'HIJAU',
  inSpbuZone: false,
  isEmptyFuel: false,
  teloletActive: false,
  teloletBonusReady: false,
  olengMeter: 0,
  routeName: 'Pantura Pagi',
  tollCount: 0,
};

export default function App() {
  const mountRef = useRef<HTMLDivElement>(null);
  const engineRef = useRef<TruckGameEngine | null>(null);
  const toastTimerRef = useRef<number | null>(null);
  const toastIdRef = useRef(0);

  const [save, setSave] = useState<PlayerSave>(() => loadSave());
  const [screen, setScreen] = useState<GameScreen>('LOBBY');
  const [hud, setHud] = useState<DriveHudSnapshot>(INITIAL_HUD);
  const [toast, setToast] = useState<HudToast | null>(null);
  const [archiveOpen, setArchiveOpen] = useState(false);
  const [mpOpen, setMpOpen] = useState(false);
  const [contextLost, setContextLost] = useState(false);
  const [landscapeMode, setLandscapeMode] = useState(false);

  // Auth & Online Multiplayer state
  const [session, setSession] = useState<AuthSession | null>(null);
  const [authLoading, setAuthLoading] = useState(false);
  const [authNotice, setAuthNotice] = useState<string | null>(null);
  const [wsConnected, setWsConnected] = useState(false);
  const [rooms, setRooms] = useState<ConvoyRoomSummary[]>([]);
  const [activeRoomId, setActiveRoomId] = useState<string | null>(null);
  const [radarItems, setRadarItems] = useState<RemoteRadarItem[]>([]);
  const [chatMessages, setChatMessages] = useState<ConvoyChatMessage[]>([]);

  const isNetworkOnline = useOnlineStatus();
  const [jobsOpen, setJobsOpen] = useState(false);
  const [activeJob, setActiveJob] = useState<ActiveJobState | null>(null);
  const [completedJob, setCompletedJob] = useState<JobCompletionSummary | null>(null);

  // Custom 3D vehicle import state (session-only)
  const [customModel, setCustomModel] = useState<CustomModelInfo | null>(null);
  const [customModelLoading, setCustomModelLoading] = useState(false);
  const [customModelError, setCustomModelError] = useState<string | null>(null);
  const [customTransform, setCustomTransform] = useState<CustomModelTransform>({
    scale: 1,
    yawDeg: 0,
    yOffset: 0,
  });

  const effectiveOffline = save.offlineMode || !isNetworkOnline;

  const mpRef = useRef<MultiplayerClient | null>(null);
  const saveRef = useRef(save);
  saveRef.current = save;
  const sessionRef = useRef(session);
  sessionRef.current = session;
  const activeJobRef = useRef<ActiveJobState | null>(activeJob);
  activeJobRef.current = activeJob;
  const effectiveOfflineRef = useRef(effectiveOffline);
  effectiveOfflineRef.current = effectiveOffline;
  const jobCompletingRef = useRef(false);
  const autoLandscapeTriedRef = useRef(false);
  const cloudSyncTimerRef = useRef<number | null>(null);

  useEffect(() => {
    engineRef.current?.setHasActiveJob(Boolean(activeJob));
  }, [activeJob]);

  useEffect(() => {
    persistSave(save);
    // Debounced cloud sync (>= 3s) only when online & authenticated
    if (!effectiveOfflineRef.current && sessionRef.current?.isCloudUser) {
      if (cloudSyncTimerRef.current !== null) window.clearTimeout(cloudSyncTimerRef.current);
      cloudSyncTimerRef.current = window.setTimeout(() => {
        if (!effectiveOfflineRef.current && sessionRef.current?.isCloudUser) {
          saveCloudProfile(sessionRef.current, saveRef.current).catch(() => {});
        }
      }, 3000);
    }
  }, [save]);

  const showToast = useCallback((text: string, tone: HudToast['tone'] = 'amber') => {
    if (!text) return;
    toastIdRef.current += 1;
    setToast({ id: toastIdRef.current, text, tone });
    if (toastTimerRef.current !== null) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => {
      setToast(null);
    }, 2600);
  }, []);

  // Mount isolated Three.js engine once
  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const initial = saveRef.current;
    const engine = new TruckGameEngine(
      container,
      initial.truck,
      initial.selectedRoute,
      initial.fuel,
      initial.muted,
      {
        onHudUpdate: (snap) => setHud(snap),
        onMoneyDelta: (delta, reason, tone) => {
          if (delta !== 0) {
            setSave((prev) => ({
              ...prev,
              money: Math.max(0, prev.money + delta),
            }));
          }
          if (reason) showToast(reason, tone);
        },
        onFuelChange: (fuel) => {
          setSave((prev) => (Math.abs(prev.fuel - fuel) > 0.5 ? { ...prev, fuel } : prev));
        },
        onDistanceDelta: (dKm) => {
          setSave((prev) => ({
            ...prev,
            totalDistanceKm: prev.totalDistanceKm + dKm,
          }));

          const job = activeJobRef.current;
          if (!job || jobCompletingRef.current) return;

          const nextProgress = job.progressKm + dKm;
          if (nextProgress >= job.contract.distanceKm) {
            jobCompletingRef.current = true;
            const summary = calculateJobPayout(
              job.contract,
              saveRef.current.truck.chassis,
              job.collisions
            );
            activeJobRef.current = null;
            setActiveJob(null);
            setCompletedJob(summary);
            engineRef.current?.setHasActiveJob(false);
            engineRef.current?.addSessionEarnings(summary.totalEarned);
            engineRef.current?.audio.playCoin();
            setSave((prev) => ({
              ...prev,
              money: prev.money + summary.totalEarned,
              jobsCompleted: prev.jobsCompleted + 1,
            }));
            showToast(`Pengiriman selesai! +${formatRupiah(summary.totalEarned)}`, 'emerald');
            window.setTimeout(() => {
              jobCompletingRef.current = false;
            }, 300);
          } else {
            const updated: ActiveJobState = { ...job, progressKm: nextProgress };
            activeJobRef.current = updated;
            setActiveJob(updated);
          }
        },
        onTeloletBonus: () => {
          setSave((prev) => ({ ...prev, teloletCount: prev.teloletCount + 1 }));
        },
        onOlengBonus: () => {
          setSave((prev) => ({ ...prev, olengBonusCount: prev.olengBonusCount + 1 }));
        },
        onCollision: () => {
          const job = activeJobRef.current;
          if (!job) return;
          const updated: ActiveJobState = { ...job, collisions: job.collisions + 1 };
          activeJobRef.current = updated;
          setActiveJob(updated);
        },
        onContextLost: (lost) => setContextLost(lost),
        onLocalStateEmit: (st) => mpRef.current?.sendState(st),
        onTeloletFired: (teloletId) => mpRef.current?.sendTelolet(teloletId),
        onRemoteRadar: (items) => setRadarItems(items),
      }
    );

    engineRef.current = engine;
    return () => {
      if (toastTimerRef.current !== null) window.clearTimeout(toastTimerRef.current);
      if (cloudSyncTimerRef.current !== null) window.clearTimeout(cloudSyncTimerRef.current);
      engine.dispose();
      engineRef.current = null;
    };
  }, [showToast]);

  // Listen to Firebase Auth state changes (skipped when Offline Mode is active)
  useEffect(() => {
    if (effectiveOffline) return;
    const unsub = onAuthStateChanged(auth, async (user) => {
      if (!user || effectiveOfflineRef.current) return;
      const nextSession = sessionFromFirebaseUser(user);
      setSession(nextSession);
      try {
        const cloud = await loadCloudProfile(user.uid);
        if (cloud) {
          setSave((prev) => {
            const merged: PlayerSave = {
              ...prev,
              playerName: cloud.playerName,
              money: Math.max(prev.money, cloud.money),
              totalDistanceKm: Math.max(prev.totalDistanceKm, cloud.totalDistanceKm),
              teloletCount: Math.max(prev.teloletCount, cloud.teloletCount),
              olengBonusCount: Math.max(prev.olengBonusCount, cloud.olengBonusCount),
              selectedRoute: cloud.selectedRoute,
              truck: cloud.truck,
            };
            engineRef.current?.setTruckConfig(merged.truck);
            engineRef.current?.setRoute(merged.selectedRoute);
            return merged;
          });
        }
      } catch {
        // Safe ignore on initial load if profile not yet created
      }
    });
    return unsub;
  }, [effectiveOffline]);

  // Real-time WebSocket Multiplayer client (automatically paused when Offline Mode is active)
  useEffect(() => {
    if (effectiveOffline) {
      mpRef.current?.dispose();
      mpRef.current = null;
      engineRef.current?.clearRemotePlayers();
      setWsConnected(false);
      setActiveRoomId(null);
      setRadarItems([]);
      setChatMessages([]);
      return;
    }

    const mp = new MultiplayerClient({
      onConnectionChange: (ok) => setWsConnected(ok),
      onRoomsUpdate: (list) => setRooms(list),
      onJoined: (data) => {
        setActiveRoomId(data.roomId);
        setSave((prev) => ({ ...prev, selectedRoute: data.routeId }));
        engineRef.current?.setRoute(data.routeId);
        engineRef.current?.setRemotePlayers(data.players, data.selfId);
        setChatMessages([]);
        setMpOpen(false);
        setScreen('DRIVE');
        engineRef.current?.setScreen('DRIVE');
        showToast(`Masuk room konvoi ${data.roomId}`, 'emerald');
      },
      onPlayerJoined: (player) => {
        if (!mp.selfId || player.id === mp.selfId) return;
        engineRef.current?.upsertRemotePlayer(player, mp.selfId);
        showToast(`${player.name} bergabung ke konvoi`, 'sky');
      },
      onPlayerLeft: (playerId) => {
        engineRef.current?.removeRemotePlayer(playerId);
      },
      onPlayerState: (playerId, state) => {
        engineRef.current?.updateRemotePlayerState(playerId, state);
      },
      onPlayerConfig: (playerId, config) => {
        engineRef.current?.updateRemotePlayerConfig(playerId, config);
      },
      onPlayerTelolet: ({ playerId, name, teloletId }) => {
        engineRef.current?.triggerRemoteTelolet(playerId, teloletId);
        showToast(`${name} membunyikan Telolet!`, 'amber');
      },
      onChatMessage: (msg) => {
        setChatMessages((prev) => [...prev.slice(-39), msg]);
      },
      onError: (message) => {
        showToast(message, 'red');
      },
    });
    mpRef.current = mp;
    mp.connect();
    return () => {
      mp.dispose();
      mpRef.current = null;
    };
  }, [showToast, effectiveOffline]);

  const handleLoginGoogle = async () => {
    setAuthLoading(true);
    setAuthNotice(null);
    try {
      const next = await loginWithGoogle();
      setSession(next);
      setSave((prev) => ({ ...prev, playerName: next.name }));
      const cloud = await loadCloudProfile(next.id).catch(() => null);
      if (cloud) {
        setSave((prev) => {
          const merged: PlayerSave = {
            ...prev,
            playerName: cloud.playerName,
            money: Math.max(prev.money, cloud.money),
            totalDistanceKm: Math.max(prev.totalDistanceKm, cloud.totalDistanceKm),
            teloletCount: Math.max(prev.teloletCount, cloud.teloletCount),
            olengBonusCount: Math.max(prev.olengBonusCount, cloud.olengBonusCount),
            selectedRoute: cloud.selectedRoute,
            truck: cloud.truck,
          };
          engineRef.current?.setTruckConfig(merged.truck);
          engineRef.current?.setRoute(merged.selectedRoute);
          return merged;
        });
      }
      showToast(`Login Google berhasil: ${next.name}`, 'emerald');
    } catch {
      setAuthNotice('Login Google dibatalkan atau gagal. Coba izinkan popup browser lalu ulangi.');
    } finally {
      setAuthLoading(false);
    }
  };

  const handleLoginGuest = async (nameDraft?: string) => {
    setAuthLoading(true);
    setAuthNotice(null);
    try {
      const { session: next, anonymousEnabled } = await loginAsGuest(nameDraft || saveRef.current.playerName);
      setSession(next);
      setSave((prev) => ({ ...prev, playerName: next.name }));
      if (!anonymousEnabled) {
        setAuthNotice(
          'Mode Guest aktif untuk multiplayer online. Jika ingin simpan data Guest ke cloud, aktifkan Anonymous Sign-in di Firebase Console.'
        );
      }
      showToast(`Masuk sebagai Guest: ${next.name}`, 'sky');
    } finally {
      setAuthLoading(false);
    }
  };

  const handleLogout = async () => {
    mpRef.current?.leaveRoom();
    engineRef.current?.clearRemotePlayers();
    setActiveRoomId(null);
    setRadarItems([]);
    setChatMessages([]);
    await logoutAccount().catch(() => {});
    setSession(null);
    setAuthNotice(null);
    showToast('Keluar dari akun', 'sky');
  };

  const handleJoinRoom = (roomId: string, routeId: RouteId) => {
    if (!session) {
      showToast('Login Google atau pilih Guest dulu', 'amber');
      return;
    }
    mpRef.current?.joinRoom({
      roomId,
      routeId,
      player: {
        id: session.id,
        name: saveRef.current.playerName || session.name,
        authType: session.authType,
        config: saveRef.current.truck,
      },
    });
  };

  const handleLeaveRoom = () => {
    mpRef.current?.leaveRoom();
    engineRef.current?.clearRemotePlayers();
    setActiveRoomId(null);
    setRadarItems([]);
    setChatMessages([]);
    showToast('Keluar dari room konvoi', 'sky');
  };

  const handleStartDrive = () => {
    setScreen('DRIVE');
    engineRef.current?.setScreen('DRIVE');
  };

  const handleExitToLobby = () => {
    setScreen('LOBBY');
    engineRef.current?.setScreen('LOBBY');
  };

  const handleBuyOrEquip = <K extends keyof TruckConfig>(
    category: K,
    id: TruckConfig[K],
    price: number,
    name: string
  ) => {
    setSave((prev) => {
      const ownedList = prev.owned[category] as string[];
      if (ownedList.includes(id as string)) {
        const nextTruck = { ...prev.truck, [category]: id };
        engineRef.current?.setTruckConfig(nextTruck);
        mpRef.current?.sendConfig(nextTruck);
        showToast(`${name} dipasang`, 'sky');
        return { ...prev, truck: nextTruck };
      }

      if (prev.money < price) {
        showToast(`Uang kurang (${formatRupiah(price)})`, 'red');
        return prev;
      }

      const nextTruck = { ...prev.truck, [category]: id };
      engineRef.current?.setTruckConfig(nextTruck);
      mpRef.current?.sendConfig(nextTruck);
      engineRef.current?.audio.playCoin();
      showToast(`Berhasil membeli ${name}!`, 'emerald');
      return {
        ...prev,
        money: prev.money - price,
        moneySpent: prev.moneySpent + price,
        truck: nextTruck,
        owned: {
          ...prev.owned,
          [category]: [...ownedList, id],
        },
      };
    });
  };

  const handleSelectRoute = (routeId: RouteId) => {
    setSave((prev) => ({ ...prev, selectedRoute: routeId }));
    engineRef.current?.setRoute(routeId);
  };

  const handleToggleMute = () => {
    setSave((prev) => {
      const muted = !prev.muted;
      engineRef.current?.setMuted(muted);
      return { ...prev, muted };
    });
  };

  const handleUpdatePlayerName = (playerName: string) => {
    setSave((prev) => ({ ...prev, playerName }));
    showToast(`Nama sopir disimpan: ${playerName}`, 'emerald');
  };

  const handleAddBonusMoney = () => {
    setSave((prev) => ({ ...prev, money: prev.money + 50000 }));
    engineRef.current?.audio.playCoin();
    showToast('Modal tambahan +Rp 50.000', 'amber');
  };

  const handleResetSave = () => {
    const fresh = structuredClone(DEFAULT_SAVE);
    setSave(fresh);
    engineRef.current?.setTruckConfig(fresh.truck);
    engineRef.current?.setRoute(fresh.selectedRoute);
    engineRef.current?.refillFuel(100);
    showToast('Data garasi direset ke awal', 'sky');
  };

  const handleBuyEmergencyFuel = () => {
    const cost = 15000;
    setSave((prev) => ({
      ...prev,
      money: Math.max(0, prev.money - cost),
      fuel: prev.maxFuel,
    }));
    engineRef.current?.refillFuel(100);
    showToast('BBM diisi penuh!', 'emerald');
  };

  const handleToggleOffline = useCallback(() => {
    setSave((prev) => {
      const nextOffline = !prev.offlineMode;
      if (nextOffline) {
        setMpOpen(false);
        showToast('Mode Offline aktif — progres tersimpan lokal', 'amber');
      } else {
        showToast('Mode Online aktif', 'emerald');
      }
      return { ...prev, offlineMode: nextOffline };
    });
  }, [showToast]);

  const handleStartJob = useCallback(
    (contract: JobContract) => {
      const isContinuing = activeJobRef.current?.contract.id === contract.id;
      const nextJob: ActiveJobState = isContinuing && activeJobRef.current
        ? activeJobRef.current
        : {
            contract,
            progressKm: 0,
            collisions: 0,
            startedAt: Date.now(),
          };
      activeJobRef.current = nextJob;
      setActiveJob(nextJob);
      setCompletedJob(null);
      setJobsOpen(false);
      setSave((prev) => ({ ...prev, selectedRoute: contract.routeId }));
      engineRef.current?.setRoute(contract.routeId);
      engineRef.current?.setHasActiveJob(true);
      setScreen('DRIVE');
      engineRef.current?.setScreen('DRIVE');
      showToast(
        isContinuing
          ? `Lanjut kerja: ${contract.cargoName}`
          : `Kontrak diambil: ${contract.cargoName} (${contract.distanceKm} km)`,
        'emerald'
      );
    },
    [showToast]
  );

  const handleCancelJob = useCallback(() => {
    activeJobRef.current = null;
    setActiveJob(null);
    engineRef.current?.setHasActiveJob(false);
    showToast('Kontrak kerja dibatalkan', 'sky');
  }, [showToast]);

  const handleLockLandscape = useCallback(async () => {
    setLandscapeMode(true);
    try {
      const orientation = window.screen?.orientation as (ScreenOrientation & {
        lock?: (o: string) => Promise<void>;
        unlock?: () => void;
      }) | undefined;
      if (!document.fullscreenElement && document.documentElement.requestFullscreen) {
        await document.documentElement.requestFullscreen().catch(() => {});
      }
      await orientation?.lock?.('landscape').catch(() => {});
    } catch {
      // Safe fallback when browser restricts fullscreen/orientation lock
    }
  }, []);

  // Automatically attempt landscape lock on app open & first touch gesture (for mobile/APK)
  useEffect(() => {
    const orientation = window.screen?.orientation as (ScreenOrientation & {
      lock?: (o: string) => Promise<void>;
    }) | undefined;
    orientation?.lock?.('landscape').catch(() => {});

    const onFirstGesture = () => {
      if (autoLandscapeTriedRef.current) return;
      autoLandscapeTriedRef.current = true;
      const isMobile =
        window.matchMedia?.('(pointer: coarse)').matches === true ||
        window.innerWidth < 1024;
      if (isMobile) {
        handleLockLandscape().catch(() => {});
      }
    };
    window.addEventListener('pointerdown', onFirstGesture, { once: true, passive: true });
    return () => {
      window.removeEventListener('pointerdown', onFirstGesture);
    };
  }, [handleLockLandscape]);

  const handleToggleLandscape = useCallback(async () => {
    const next = !landscapeMode;
    setLandscapeMode(next);
    try {
      const orientation = window.screen?.orientation as (ScreenOrientation & {
        lock?: (o: string) => Promise<void>;
        unlock?: () => void;
      }) | undefined;
      if (next) {
        if (!document.fullscreenElement && document.documentElement.requestFullscreen) {
          await document.documentElement.requestFullscreen().catch(() => {});
        }
        await orientation?.lock?.('landscape').catch(() => {});
      } else {
        orientation?.unlock?.();
        if (document.fullscreenElement && document.exitFullscreen) {
          await document.exitFullscreen().catch(() => {});
        }
      }
    } catch {
      // Safe fallback: CSS 16:9 stage framing remains active even if browser blocks orientation lock
    }
  }, [landscapeMode]);

  const handleImportModel = useCallback(
    async (files: File[], extraFiles: File[] = []) => {
      if (files.length === 0) return;
      const mainFile = files.find((f) => isSupportedModelFile(f.name)) ?? files[0];
      const companions = [...files.filter((f) => f !== mainFile), ...extraFiles];

      setCustomModelLoading(true);
      setCustomModelError(null);
      try {
        const loaded = await loadCustom3DFile(mainFile, companions);
        const initialTransform: CustomModelTransform = { scale: 1, yawDeg: 0, yOffset: 0 };
        setCustomTransform(initialTransform);
        engineRef.current?.setCustomModel(loaded, initialTransform);
        setCustomModel({
          name: loaded.name,
          format: loaded.format,
          meshCount: loaded.meshCount,
          missingTextures: loaded.missingTextures,
        });
        showToast(`Model ${loaded.format} berhasil dimuat!`, 'emerald');
      } catch (err) {
        const msg =
          err instanceof Error && err.message
            ? err.message
            : 'Gagal memuat file 3D. Pastikan formatnya .fbx, .obj, atau .glb/.gltf yang valid.';
        setCustomModelError(msg);
        showToast(msg, 'red');
      } finally {
        setCustomModelLoading(false);
      }
    },
    [showToast]
  );

  const handleChangeCustomTransform = useCallback((next: CustomModelTransform) => {
    setCustomTransform(next);
    engineRef.current?.updateCustomModelTransform(next);
  }, []);

  const handleClearCustomModel = useCallback(() => {
    const reset: CustomModelTransform = { scale: 1, yawDeg: 0, yOffset: 0 };
    engineRef.current?.setCustomModel(null, reset);
    setCustomModel(null);
    setCustomModelError(null);
    setCustomTransform(reset);
    showToast('Kembali ke truk standar', 'sky');
  }, [showToast]);

  return (
    <div className="relative w-full h-full overflow-hidden bg-[#05070b] flex items-center justify-center">
      {/* Dedicated isolated WebGL canvas stage (switches cleanly to 16:9 landscape when toggled) */}
      <div
        className={`relative overflow-hidden ${
          landscapeMode && screen === 'DRIVE'
            ? 'w-[min(100%,calc(100vh*16/9))] max-h-full aspect-video border border-white/10 shadow-2xl'
            : 'w-full h-full'
        }`}
      >
        <div ref={mountRef} className="absolute inset-0 w-full h-full" />

        {/* Active Driving HUD inside stage so controls align cleanly in 16:9 landscape */}
        {screen === 'DRIVE' && (
          <DriveHud
            hud={hud}
            money={save.money}
            muted={save.muted}
            landscapeMode={landscapeMode}
            toast={toast}
            onExitToLobby={handleExitToLobby}
            onToggleMute={handleToggleMute}
            onToggleLandscape={handleToggleLandscape}
            onCycleCamera={() => engineRef.current?.cycleCamera()}
            onToggleLights={() => engineRef.current?.toggleLights()}
            onToggleStrobo={() => engineRef.current?.toggleStrobo()}
            onToggleDoor={() => engineRef.current?.toggleDoor()}
            onToggleEngine={() => engineRef.current?.toggleEngine()}
            onToggleHandbrake={() => engineRef.current?.toggleHandbrake()}
            onTriggerTelolet={() => engineRef.current?.triggerTelolet()}
            onGasChange={(active) => engineRef.current?.setUiGas(active)}
            onBrakeChange={(active) => engineRef.current?.setUiBrake(active)}
            onSteerChange={(norm) => engineRef.current?.setUiSteer(norm)}
            onBuyEmergencyFuel={handleBuyEmergencyFuel}
            activeRoomId={activeRoomId}
            radarItems={radarItems}
            chatMessages={chatMessages}
            onSendChat={(text) => mpRef.current?.sendChat(text)}
            activeJob={activeJob}
            offlineActive={effectiveOffline}
            onOpenJobs={() => setJobsOpen(true)}
          />
        )}
      </div>

      {/* Automatic portrait-to-landscape guard on mobile */}
      <LandscapeGuard onRequestLandscape={handleLockLandscape} />

      {/* Graceful WebGL fallback */}
      {contextLost && (
        <div className="fixed inset-0 z-40 flex items-center justify-center bg-[#0b0e14] p-6 text-center">
          <div className="max-w-sm space-y-3">
            <h2 className="text-lg font-bold text-white" style={{ fontFamily: 'var(--font-display)' }}>
              Tampilan 3D Terjeda
            </h2>
            <p className="text-xs text-slate-300">
              Konteks grafis WebGL sementara terputus. Muat ulang halaman jika tampilan belum pulih.
            </p>
          </div>
        </div>
      )}

      {/* Garage Lobby Overlay */}
      {screen === 'LOBBY' && (
        <>
          <LobbyOverlay
            save={save}
            onStartDrive={handleStartDrive}
            onBuyOrEquip={handleBuyOrEquip}
            onSelectRoute={handleSelectRoute}
            onToggleMute={handleToggleMute}
            onToggleDoor={() => engineRef.current?.toggleDoor()}
            onTestTelolet={() => engineRef.current?.triggerTelolet()}
            onOpenArchive={() => setArchiveOpen(true)}
            onOpenMultiplayer={() => {
              if (effectiveOffline) {
                showToast(
                  !isNetworkOnline
                    ? 'Tidak ada koneksi internet — Mode Offline aktif'
                    : 'Matikan Offline Mode dulu untuk masuk Multiplayer',
                  'amber'
                );
                return;
              }
              mpRef.current?.requestRooms();
              setMpOpen(true);
            }}
            playerBadgeLabel={session ? (session.authType === 'google' ? session.name.split(' ')[0] : 'Guest') : null}
            activeRoomId={activeRoomId}
            onUpdatePlayerName={handleUpdatePlayerName}
            onAddBonusMoney={handleAddBonusMoney}
            onResetSave={handleResetSave}
            customModel={customModel}
            customModelLoading={customModelLoading}
            customModelError={customModelError}
            customTransform={customTransform}
            onImportModel={handleImportModel}
            onChangeCustomTransform={handleChangeCustomTransform}
            onClearCustomModel={handleClearCustomModel}
            offlineMode={save.offlineMode}
            isNetworkOnline={isNetworkOnline}
            activeJob={activeJob}
            onToggleOffline={handleToggleOffline}
            onOpenJobs={() => setJobsOpen(true)}
          />
          {toast && (
            <div className="pointer-events-none fixed top-16 left-1/2 -translate-x-1/2 z-20 px-4 py-1.5 rounded-lg bg-[#0b0e14]/94 border border-amber-400/50 text-xs font-semibold text-amber-300 shadow-xl">
              {toast.text}
            </div>
          )}
        </>
      )}

      {/* Kerja / Cargo Delivery Contract Modal */}
      {jobsOpen && (
        <JobsModal
          activeJob={activeJob}
          chassis={save.truck.chassis}
          jobsCompleted={save.jobsCompleted}
          selectedRoute={save.selectedRoute}
          onStartJob={handleStartJob}
          onCancelJob={handleCancelJob}
          onClose={() => setJobsOpen(false)}
        />
      )}

      {/* Job Completed Payout Modal */}
      {completedJob && (
        <JobCompleteModal
          summary={completedJob}
          onNextJob={() => {
            setCompletedJob(null);
            setJobsOpen(true);
          }}
          onFreeRoam={() => setCompletedJob(null)}
          onBackToGarage={() => {
            setCompletedJob(null);
            handleExitToLobby();
          }}
        />
      )}

      {/* Online Multiplayer & Google/Guest Login Modal */}
      {mpOpen && !effectiveOffline && (
        <MultiplayerModal
          session={session}
          authLoading={authLoading}
          authNotice={authNotice}
          wsConnected={wsConnected}
          rooms={rooms}
          activeRoomId={activeRoomId}
          defaultRoute={save.selectedRoute}
          onClose={() => setMpOpen(false)}
          onLoginGoogle={handleLoginGoogle}
          onLoginGuest={handleLoginGuest}
          onLogout={handleLogout}
          onRefreshRooms={() => mpRef.current?.requestRooms()}
          onJoinRoom={handleJoinRoom}
          onLeaveRoom={handleLeaveRoom}
          onSwitchOffline={() => {
            setMpOpen(false);
            setSave((prev) => ({ ...prev, offlineMode: true }));
            showToast('Mode Offline aktif — progres tersimpan lokal', 'amber');
          }}
        />
      )}

      {/* APK V4 Bongkaran Archive Modal */}
      {archiveOpen && <ApkArchiveModal onClose={() => setArchiveOpen(false)} />}
    </div>
  );
}
