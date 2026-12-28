import {
  ChassisId,
  FBumperId,
  JobCompletionSummary,
  JobContract,
  LiveryId,
  RBumperId,
  RoutePreset,
  ShopItem,
  StroboId,
  TeloletId,
  VelgId,
} from './types';

export const LIVERY_CATALOG: (ShopItem<LiveryId> & {
  cabColor: string;
  bodyColor: string;
  stripeColor: string;
  textColor: string;
  tarpaulinColor: string;
  tagText: string;
})[] = [
  {
    id: 'exte_amber',
    name: 'Exte Gank Kuning',
    desc: 'Livery khas V4 kuning kunyit & hitam karbon',
    price: 0,
    swatch: '#eab308',
    cabColor: '#eab308',
    bodyColor: '#181c24',
    stripeColor: '#f59e0b',
    textColor: '#fde047',
    tarpaulinColor: '#1e3a5f',
    tagText: 'EXTE GANK V4',
  },
  {
    id: 'merah_cabe',
    name: 'Merah Cabe Rawit',
    desc: 'Truk sayur pantura dengan strip putih-emas',
    price: 25000,
    swatch: '#dc2626',
    cabColor: '#dc2626',
    bodyColor: '#991b1b',
    stripeColor: '#fbbf24',
    textColor: '#ffffff',
    tarpaulinColor: '#27272a',
    tagText: 'OLENG KAPTEN',
  },
  {
    id: 'biru_pantura',
    name: 'Biru Pantura',
    desc: 'Cat biru metalik dengan aksen oranye jalanan',
    price: 35000,
    swatch: '#2563eb',
    cabColor: '#1d4ed8',
    bodyColor: '#0f2942',
    stripeColor: '#fb923c',
    textColor: '#f8fafc',
    tarpaulinColor: '#1e293b',
    tagText: 'RAJA PANTURA',
  },
  {
    id: 'hijau_botol',
    name: 'Hijau Botol',
    desc: 'Gaya klasik ekspedisi lintas Jawa-Sumatera',
    price: 30000,
    swatch: '#15803d',
    cabColor: '#166534',
    bodyColor: '#052e16',
    stripeColor: '#facc15',
    textColor: '#fef08a',
    tarpaulinColor: '#3f3f46',
    tagText: 'FAN PROJECTS',
  },
  {
    id: 'hitam_doff',
    name: 'Hitam Doff Bandit',
    desc: 'Bodi gelap matte dengan garis merah menyala',
    price: 55000,
    swatch: '#27272a',
    cabColor: '#1f2937',
    bodyColor: '#111827',
    stripeColor: '#ef4444',
    textColor: '#f87171',
    tarpaulinColor: '#09090b',
    tagText: 'EXTE NIGHT CREW',
  },
  {
    id: 'putih_mutiara',
    name: 'Putih Mutiara SHD',
    desc: 'Clean look putih kilap dengan strip cyan-emas',
    price: 45000,
    swatch: '#e5e7eb',
    cabColor: '#e5e7eb',
    bodyColor: '#d1d5db',
    stripeColor: '#0284c7',
    textColor: '#0f172a',
    tarpaulinColor: '#0c4a6e',
    tagText: 'TRANSPORTER',
  },
];

export const FBUMPER_CATALOG: ShopItem<FBumperId>[] = [
  { id: 'standar', name: 'Bumper Standar', desc: 'Bawaan pabrik packcntr', price: 0, swatch: '#4b5563' },
  { id: 'patriot', name: 'Bumper Patriot', desc: 'Ceper kokoh dengan foglamp ganda', price: 30000, swatch: '#f59e0b' },
  { id: 'jetbus', name: 'Bumper Jetbus', desc: 'Model aerodinamis kisi-kisi lebar', price: 50000, swatch: '#ef4444' },
  { id: 'exte_chrome', name: 'Exte Stainless', desc: 'Full krom dengan pelindung hidrolik', price: 85000, swatch: '#cbd5e1' },
];

export const RBUMPER_CATALOG: ShopItem<RBumperId>[] = [
  { id: 'standar', name: 'Pengaman Standar', desc: 'Besi pengaman belakang biasa', price: 0, swatch: '#4b5563' },
  { id: 'winglet', name: 'Bumper Winglet', desc: 'Sayap samping & pengaman ceper', price: 35000, swatch: '#eab308' },
  { id: 'led_racing', name: 'LED Racing Bar', desc: 'Full bar lampu rem & sein LED', price: 65000, swatch: '#dc2626' },
];

export const STROBO_CATALOG: ShopItem<StroboId>[] = [
  { id: 'off', name: 'Tanpa Strobo', desc: 'Tampilan atap standar bersih', price: 0, swatch: '#374151' },
  { id: 'polisi', name: 'Strobo Patwal', desc: 'LED kedip merah-biru bergantian', price: 25000, swatch: '#3b82f6' },
  { id: 'amber_work', name: 'Rotary Kuning', desc: 'Lampu kerja amber berkedip', price: 20000, swatch: '#f59e0b' },
  { id: 'rgb_wave', name: 'Running RGB Wave', desc: 'Gelombang warna teks atas kaca', price: 70000, swatch: '#10b981' },
];

export const VELG_CATALOG: (ShopItem<VelgId> & { rimColor: string; metalness: number; roughness: number })[] = [
  { id: 'baja', name: 'Velg Baja Standar', desc: 'Kaleng bawaan abu gelap', price: 0, swatch: '#64748b', rimColor: '#64748b', metalness: 0.45, roughness: 0.55 },
  { id: 'chrome', name: 'Alcoa Chrome', desc: 'Krom mengkilap pantul cahaya', price: 35000, swatch: '#e2e8f0', rimColor: '#e2e8f0', metalness: 0.95, roughness: 0.14 },
  { id: 'gold_racing', name: 'Gold Racing', desc: 'Velg emas satin khas kontes oleng', price: 55000, swatch: '#eab308', rimColor: '#f59e0b', metalness: 0.88, roughness: 0.22 },
  { id: 'hitam_matte', name: 'Black Matte', desc: 'Velg racing hitam doff gagah', price: 40000, swatch: '#1f2937', rimColor: '#1f2937', metalness: 0.6, roughness: 0.45 },
];

export const TELOLET_CATALOG: ShopItem<TeloletId>[] = [
  { id: 'angin', name: 'Klakson Angin', desc: 'Twin-tone standar truk Indonesia', price: 0, swatch: '#9ca3af' },
  { id: 'telolet_1', name: 'Telolet Klasik', desc: 'Irama om telolet om 3-nada', price: 25000, swatch: '#f59e0b' },
  { id: 'basuri_v3', name: 'Basuri V3', desc: 'Melodi panjang 6-corong nyaring', price: 60000, swatch: '#06b6d4' },
  { id: 'exte_special', name: 'Exte Gank Horn', desc: 'Kombinasi basuri remix spesial', price: 95000, swatch: '#ec4899' },
];

export const CHASSIS_CATALOG: ShopItem<ChassisId>[] = [
  { id: 'bak_terpal', name: 'Bak Terpal Canter', desc: 'Muatan packcntr kayu + terpal', price: 0, swatch: '#1e3a5f' },
  { id: 'box_kargo', name: 'Box Kargo Full', desc: 'Boks logistik tertutup rapi', price: 50000, swatch: '#94a3b8' },
  { id: 'sdd_jumbo', name: 'Jumbo SHD/SDD', desc: 'Bak tinggi ekstra muatan & bonus +25%', price: 110000, swatch: '#eab308' },
];

export const ROUTE_PRESETS: RoutePreset[] = [
  {
    id: 'pantura',
    name: 'Pantura Pagi',
    subtitle: 'Jalur pantai utara cerah, padat truk & bus',
    skyTop: '#2563a6',
    skyHorizon: '#b9d6ea',
    fogColor: '#b9d6ea',
    fogDensity: 0.0042,
    sunColor: '#fff1d0',
    sunIntensity: 2.3,
    sunPos: [45, 55, 35],
    hemiSky: '#a8d4ff',
    hemiGround: '#4a4332',
    hemiIntensity: 0.9,
    isNight: false,
    tollFee: 0,
    payPerKm: 18000,
    trafficCount: 10,
    groundColor: '#4b6b3c',
    mountainColor: '#3d5848',
    accentHex: '#38bdf8',
  },
  {
    id: 'tol',
    name: 'Tol Trans Jawa',
    subtitle: 'Aspal mulus cepat, gerbang tol tiap 1 km',
    skyTop: '#1e40af',
    skyHorizon: '#d6e3f0',
    fogColor: '#cddae8',
    fogDensity: 0.0036,
    sunColor: '#fff7e6',
    sunIntensity: 2.5,
    sunPos: [-50, 62, 20],
    hemiSky: '#bae6fd',
    hemiGround: '#475569',
    hemiIntensity: 0.95,
    isNight: false,
    tollFee: 10000,
    payPerKm: 28000,
    trafficCount: 12,
    groundColor: '#566d46',
    mountainColor: '#465864',
    accentHex: '#f59e0b',
  },
  {
    id: 'kota_malam',
    name: 'Kota Malam',
    subtitle: 'Lampu jalan menyala, strobo makin terang',
    skyTop: '#050811',
    skyHorizon: '#162033',
    fogColor: '#121b2c',
    fogDensity: 0.0062,
    sunColor: '#9db9e8',
    sunIntensity: 0.55,
    sunPos: [25, 45, -35],
    hemiSky: '#283c63',
    hemiGround: '#1a1a20',
    hemiIntensity: 0.55,
    isNight: true,
    tollFee: 10000,
    payPerKm: 34000,
    trafficCount: 11,
    groundColor: '#1a2029',
    mountainColor: '#0e141f',
    accentHex: '#818cf8',
  },
  {
    id: 'pegunungan',
    name: 'Pegunungan Senja',
    subtitle: 'Golden hour sejuk dengan bonus oleng tinggi',
    skyTop: '#312e59',
    skyHorizon: '#ea8c55',
    fogColor: '#d98a5f',
    fogDensity: 0.0048,
    sunColor: '#ffb570',
    sunIntensity: 2.1,
    sunPos: [-65, 24, -40],
    hemiSky: '#f5a97f',
    hemiGround: '#322b26',
    hemiIntensity: 0.75,
    isNight: false,
    tollFee: 0,
    payPerKm: 24000,
    trafficCount: 9,
    groundColor: '#3f5236',
    mountainColor: '#423747',
    accentHex: '#fb923c',
  },
];

export function formatRupiah(amount: number): string {
  return 'Rp ' + Math.round(amount).toLocaleString('id-ID');
}

export function getLiveryById(id: LiveryId) {
  return LIVERY_CATALOG.find((l) => l.id === id) ?? LIVERY_CATALOG[0];
}

export function getVelgById(id: VelgId) {
  return VELG_CATALOG.find((v) => v.id === id) ?? VELG_CATALOG[0];
}

export function getRouteById(id: string): RoutePreset {
  return ROUTE_PRESETS.find((r) => r.id === id) ?? ROUTE_PRESETS[0];
}

export const JOB_CATALOG: JobContract[] = [
  {
    id: 'pantura_sayur',
    title: 'Kirim Sayur Pasar Induk',
    cargoName: 'Sayur Segar & Cabe',
    routeId: 'pantura',
    distanceKm: 1.5,
    difficulty: 'ringan',
    basePay: 55000,
    cleanBonus: 15000,
    description: 'Antar cepat hasil panen petani dari Brebes ke gudang distribusi.',
  },
  {
    id: 'pantura_sembako',
    title: 'Ekspedisi Sembako Pantura',
    cargoName: 'Beras & Minyak Goreng',
    routeId: 'pantura',
    distanceKm: 2.8,
    difficulty: 'sedang',
    basePay: 105000,
    cleanBonus: 25000,
    description: 'Muatan toko grosir padat lalu lintas, jaga jarak aman.',
  },
  {
    id: 'tol_elektronik',
    title: 'Paket Elektronik Kilat',
    cargoName: 'Kardus Elektronik',
    routeId: 'tol',
    distanceKm: 2.2,
    difficulty: 'ringan',
    basePay: 90000,
    cleanBonus: 25000,
    description: 'Kiriman ekspres via Tol Trans Jawa menuju exit hub kota.',
  },
  {
    id: 'tol_semen',
    title: 'Proyek Semen & Baja',
    cargoName: 'Semen Curah & Besi',
    routeId: 'tol',
    distanceKm: 3.6,
    difficulty: 'berat',
    basePay: 165000,
    cleanBonus: 35000,
    description: 'Muatan konstruksi berat jarak jauh dengan bayaran paling tinggi di tol.',
  },
  {
    id: 'malam_logistik',
    title: 'Kargo Logistik Malam',
    cargoName: 'Paket E-Commerce',
    routeId: 'kota_malam',
    distanceKm: 2.5,
    difficulty: 'sedang',
    basePay: 130000,
    cleanBonus: 30000,
    description: 'Pengiriman lintas malam dengan lampu kota menyala.',
  },
  {
    id: 'malam_bbm',
    title: 'Distribusi Sparepart Malam',
    cargoName: 'Suku Cadang Bengkel',
    routeId: 'kota_malam',
    distanceKm: 4.0,
    difficulty: 'berat',
    basePay: 215000,
    cleanBonus: 45000,
    description: 'Kontrak besar ke depo pusat — hindari serempet demi bonus penuh.',
  },
  {
    id: 'puncak_kopi',
    title: 'Hasil Kebun Pegunungan',
    cargoName: 'Biji Kopi & Teh',
    routeId: 'pegunungan',
    distanceKm: 2.0,
    difficulty: 'ringan',
    basePay: 85000,
    cleanBonus: 20000,
    description: 'Turun bukit senja membawa karung kopi menuju pasar kota.',
  },
  {
    id: 'puncak_kayu',
    title: 'Angkut Kayu Balok',
    cargoName: 'Kayu Mahoni Pilihan',
    routeId: 'pegunungan',
    distanceKm: 3.2,
    difficulty: 'berat',
    basePay: 155000,
    cleanBonus: 35000,
    description: 'Muatan tinggi berisiko oleng, bayaran ekstra untuk sopir rapi.',
  },
];

export function calculateJobPayout(
  contract: JobContract,
  chassis: ChassisId,
  collisions: number
): JobCompletionSummary {
  const chassisBonus = chassis === 'sdd_jumbo' ? Math.round(contract.basePay * 0.25) : 0;
  const cleanBonus = collisions === 0 ? contract.cleanBonus : 0;
  const damagePenalty = Math.min(contract.basePay * 0.45, collisions * 8000);
  const totalEarned = Math.max(15000, Math.round(contract.basePay + chassisBonus + cleanBonus - damagePenalty));
  return {
    contract,
    basePay: contract.basePay,
    chassisBonus,
    cleanBonus,
    damagePenalty: Math.round(damagePenalty),
    totalEarned,
    collisions,
  };
}
