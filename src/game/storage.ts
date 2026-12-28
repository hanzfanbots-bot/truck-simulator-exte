import { PlayerSave } from './types';

const STORAGE_KEY = 'exte_gank_v4_save';

export const DEFAULT_SAVE: PlayerSave = {
  playerName: 'Kapten Exte',
  money: 120000,
  moneySpent: 0,
  totalDistanceKm: 0,
  jobsCompleted: 0,
  teloletCount: 0,
  olengBonusCount: 0,
  fuel: 100,
  maxFuel: 100,
  selectedRoute: 'pantura',
  truck: {
    livery: 'exte_amber',
    frontBumper: 'standar',
    rearBumper: 'standar',
    strobo: 'polisi',
    velg: 'baja',
    telolet: 'telolet_1',
    chassis: 'bak_terpal',
  },
  owned: {
    livery: ['exte_amber'],
    frontBumper: ['standar'],
    rearBumper: ['standar'],
    strobo: ['off', 'polisi'],
    velg: ['baja'],
    telolet: ['angin', 'telolet_1'],
    chassis: ['bak_terpal'],
  },
  muted: false,
  offlineMode: false,
};

export function loadSave(): PlayerSave {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return structuredClone(DEFAULT_SAVE);
    const parsed = JSON.parse(raw) as Partial<PlayerSave>;
    return {
      ...DEFAULT_SAVE,
      ...parsed,
      jobsCompleted: typeof parsed.jobsCompleted === 'number' ? parsed.jobsCompleted : 0,
      offlineMode: typeof parsed.offlineMode === 'boolean' ? parsed.offlineMode : false,
      truck: {
        ...DEFAULT_SAVE.truck,
        ...(parsed.truck ?? {}),
      },
      owned: {
        livery: Array.from(new Set([...DEFAULT_SAVE.owned.livery, ...(parsed.owned?.livery ?? [])])),
        frontBumper: Array.from(new Set([...DEFAULT_SAVE.owned.frontBumper, ...(parsed.owned?.frontBumper ?? [])])),
        rearBumper: Array.from(new Set([...DEFAULT_SAVE.owned.rearBumper, ...(parsed.owned?.rearBumper ?? [])])),
        strobo: Array.from(new Set([...DEFAULT_SAVE.owned.strobo, ...(parsed.owned?.strobo ?? [])])),
        velg: Array.from(new Set([...DEFAULT_SAVE.owned.velg, ...(parsed.owned?.velg ?? [])])),
        telolet: Array.from(new Set([...DEFAULT_SAVE.owned.telolet, ...(parsed.owned?.telolet ?? [])])),
        chassis: Array.from(new Set([...DEFAULT_SAVE.owned.chassis, ...(parsed.owned?.chassis ?? [])])),
      },
    };
  } catch {
    return structuredClone(DEFAULT_SAVE);
  }
}

export function persistSave(save: PlayerSave): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(save));
  } catch {
    // ignore storage quota errors
  }
}
