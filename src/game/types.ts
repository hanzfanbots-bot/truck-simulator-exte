export type GameScreen = 'LOBBY' | 'DRIVE';

export type CameraMode = 'CHASE' | 'CABIN' | 'HOOD' | 'WHEEL' | 'TOP';

export type RouteId = 'pantura' | 'tol' | 'kota_malam' | 'pegunungan';

export type LiveryId =
  | 'exte_amber'
  | 'merah_cabe'
  | 'biru_pantura'
  | 'hijau_botol'
  | 'hitam_doff'
  | 'putih_mutiara';

export type FBumperId = 'standar' | 'patriot' | 'jetbus' | 'exte_chrome';
export type RBumperId = 'standar' | 'winglet' | 'led_racing';
export type StroboId = 'off' | 'polisi' | 'rgb_wave' | 'amber_work';
export type VelgId = 'baja' | 'chrome' | 'gold_racing' | 'hitam_matte';
export type TeloletId = 'angin' | 'telolet_1' | 'basuri_v3' | 'exte_special';
export type ChassisId = 'bak_terpal' | 'box_kargo' | 'sdd_jumbo';

export interface TruckConfig {
  livery: LiveryId;
  frontBumper: FBumperId;
  rearBumper: RBumperId;
  strobo: StroboId;
  velg: VelgId;
  telolet: TeloletId;
  chassis: ChassisId;
}

export interface OwnedItems {
  livery: LiveryId[];
  frontBumper: FBumperId[];
  rearBumper: RBumperId[];
  strobo: StroboId[];
  velg: VelgId[];
  telolet: TeloletId[];
  chassis: ChassisId[];
}

export interface PlayerSave {
  playerName: string;
  money: number;
  moneySpent: number;
  totalDistanceKm: number;
  jobsCompleted: number;
  teloletCount: number;
  olengBonusCount: number;
  fuel: number;
  maxFuel: number;
  selectedRoute: RouteId;
  truck: TruckConfig;
  owned: OwnedItems;
  muted: boolean;
  offlineMode: boolean;
}

export interface HudToast {
  id: number;
  text: string;
  tone: 'amber' | 'emerald' | 'red' | 'sky';
}

export interface DriveHudSnapshot {
  speedKmh: number;
  rpm: number;
  gear: 'R' | 'N' | '1' | '2' | '3' | '4' | '5' | '6';
  fuel: number;
  maxFuel: number;
  engineOn: boolean;
  handbrake: boolean;
  doorOpen: boolean;
  lightsOn: boolean;
  stroboOn: boolean;
  steerAngleDeg: number;
  bodyRollDeg: number;
  distanceKm: number;
  sessionEarnings: number;
  cameraMode: CameraMode;
  trafficLight: 'HIJAU' | 'KUNING' | 'MERAH';
  inSpbuZone: boolean;
  isEmptyFuel: boolean;
  teloletActive: boolean;
  teloletBonusReady: boolean;
  olengMeter: number;
  routeName: string;
  tollCount: number;
}

export interface RoutePreset {
  id: RouteId;
  name: string;
  subtitle: string;
  skyTop: string;
  skyHorizon: string;
  fogColor: string;
  fogDensity: number;
  sunColor: string;
  sunIntensity: number;
  sunPos: [number, number, number];
  hemiSky: string;
  hemiGround: string;
  hemiIntensity: number;
  isNight: boolean;
  tollFee: number;
  payPerKm: number;
  trafficCount: number;
  groundColor: string;
  mountainColor: string;
  accentHex: string;
}

export interface ShopItem<T extends string> {
  id: T;
  name: string;
  desc: string;
  price: number;
  swatch?: string;
}

export type JobDifficulty = 'ringan' | 'sedang' | 'berat';

export interface JobContract {
  id: string;
  title: string;
  cargoName: string;
  routeId: RouteId;
  distanceKm: number;
  difficulty: JobDifficulty;
  basePay: number;
  cleanBonus: number;
  description: string;
}

export interface ActiveJobState {
  contract: JobContract;
  progressKm: number;
  collisions: number;
  startedAt: number;
}

export interface JobCompletionSummary {
  contract: JobContract;
  basePay: number;
  chassisBonus: number;
  cleanBonus: number;
  damagePenalty: number;
  totalEarned: number;
  collisions: number;
}
