export const APK_SUMMARY = {
  title: 'Truk Simulator Exte Gank — V4',
  author: 'Fan projects',
  packageName: 'com.Locos.MBS',
  engine: 'Unity 2018.4 IL2CPP (arm64-v8a)',
  totalFiles: 852,
  originalFiles: 847,
  apkSize: '59 MB',
  minSdk: 16,
  targetSdk: 30,
  levels: '12 level (level0–level11) + sharedassets0–11',
  changedCount: '52 file berubah + 5 split aset baru',
};

export const V4_CHANGES = [
  'sharedassets1.assets: mesh bus diganti truk packcntr (split33–split37 baru ditambahkan).',
  'sharedassets0.assets: logo diubah jadi TRUK SIMULATOR EXTE GANK & lobby garasi diwarnai ulang.',
  'globalgamemanagers + resources.arsc: nama game diubah menjadi Truk Simulator Exte.',
  'res/mipmap-* + res/drawable/unity_static_splash.png: seluruh icon & splash diganti gambar truk.',
  'Signature APK diganti dari META-INF/GOOGPLAY.{RSA,SF} ke META-INF/EXTEGANK.{RSA,SF}.',
];

export const CLASS_CATEGORIES: {
  id: string;
  label: string;
  totalInMetadata: number;
  items: string[];
}[] = [
  {
    id: 'kendaraan',
    label: 'Kendaraan',
    totalInMetadata: 463,
    items: [
      'AITelolet', 'AIWheel', 'AIWheelDrive', 'AllWheelDrive', 'ApplyBrakeTorque', 'ApplyEngineSound',
      'ApplyRearSteering', 'ApplySteering', 'AudioSourceBrake', 'AudioSourceBus_Reverse',
      'AudioSourceEngine', 'BrakeLight', 'BuyEmptyFuel', 'BuyTelolet', 'CalculateFuel', 'CanTelolet',
      'CheckBusSpeed', 'ChooseTelolet', 'ConfigureVehicleSubsteps', 'DoorOpen', 'EngineButton',
      'FrontLeftWheelCollider', 'FrontRightWheelCollider', 'Fuel', 'GetSteeringWheelInput', 'HandBrake',
      'HearTelolet', 'IncreaseTeloletScore', 'IsTeloletUnlocked', 'KillOrStartEngine', 'LobbyBusManager',
      'LocosBusAI', 'MaxFuel', 'OnBusDoorClose', 'OnBusDoorOpen', 'OnBusDrive', 'OnBusStop',
      'OnEmptyFuelStart', 'OnEngineOff', 'OnFuelEmpty', 'OnTelolet', 'RCCDoorCamera', 'RCCWheelCamera',
      'RCC_UISteeringWheelController', 'RCC_WheelCollider', 'RearLeftWheelCollider', 'RearRightWheelCollider',
      'SetAirBrake', 'SetPlayerVehicle', 'SpawnBus', 'Speed', 'StartEngine', 'SteeringWheel',
      'Telolet1On', 'Telolet2On', 'TeloletBonus', 'TeloletCount', 'TeloletHorn', 'TeloletPlay',
      'ToggleBusDoor', 'WheelAlign', 'WheelCamber', 'engineRPM', 'engineRunning', 'engineTorque',
    ],
  },
  {
    id: 'lobby_menu',
    label: 'Lobby & Toko',
    totalInMetadata: 459,
    items: [
      'Buy', 'BuyEmptyFuel', 'BuyFBumper', 'BuyInventoryItem', 'BuyKlakson', 'BuyLivery', 'BuyMoney',
      'BuyRBumper', 'BuySDD', 'BuyStrobo', 'BuyTelolet', 'BuyVelg', 'CheckMoney', 'CommonStartMenu',
      'EnoughMoney', 'GetMoney', 'LobbyBusManager', 'LobbyBuyButton', 'LobbyCameraManager', 'LobbyManager',
      'MONEYSPENT', 'MONEY_KEY', 'MoneyManager', 'NotEnoughMoney', 'OnBuySuccess', 'SelectCity',
      'SelectSteerMethod', 'SelectVehicle', 'StartMenu', 'ToggleBottomMenu', 'ToggleRightMenu',
      'UpdateBuyButton', 'UpdateMoney', 'UseMoney', 'eBuyType', 'fBumperBuyGO', 'klaksonBuyGO', 'liveryBuyGO',
    ],
  },
  {
    id: 'kamera',
    label: 'Kamera',
    totalInMetadata: 123,
    items: [
      'CameraController', 'CameraMode', 'CameraModes', 'ChangeCamera', 'ControlCamera', 'DriftCamera',
      'LobbyCameraManager', 'MainCamera', 'MinimapCamera', 'NextCamera', 'OnCabinCamera', 'OnCameraChange',
      'OnTopCamera', 'RCCDoorCamera', 'RCCHoodCamera', 'RCCTopCamera', 'RCCWheelCamera', 'RCC_Camera',
      'RCC_CameraOrbit', 'RCC_Mirror', 'ResetCamera', 'UpdateCameraModes', 'sideMirror',
    ],
  },
  {
    id: 'multiplayer_online',
    label: 'Multiplayer & Save',
    totalInMetadata: 268,
    items: [
      'AndroidRealTimeMultiplayerClient', 'BuildRoadNetwork', 'ERRoadNetwork', 'GooglePlayGames',
      'IsConnectedToRoom', 'LeaveRoom', 'MakeRoom', 'PLAYER_NAME', 'PlayerData', 'PlayerName',
      'PlayerPrefs', 'PlayerScore', 'PlayerStats', 'SavePlayerName', 'ShowWaitingRoomUI',
      'player_bumper_belakang', 'player_bumper_depan', 'player_buy_sdd', 'player_klakson',
      'player_liveries', 'player_money', 'player_strobe', 'player_telolet', 'player_upgrade_shd', 'player_velg',
    ],
  },
  {
    id: 'traffic_ai',
    label: 'Traffic AI',
    totalInMetadata: 1328,
    items: [
      'AIController', 'AIManager', 'AISpawner', 'AISpawner2', 'AITelolet', 'AIWheel', 'DendaTilang',
      'BiayaToll', 'DropOffPassenger', 'EndTrafficStuck', 'FinishTrafficLampTutorial', 'HumanSpawnPoint',
      'ERTerrain', 'EasyRoads3DTerrainIDv3', 'CheckAvailableForRecycling', 'UpdateDesiredTargetSpeed',
    ],
  },
];

export const EDITABLE_FILES = [
  { area: 'Icon / Splash', path: 'res/mipmap-*/app_icon.png' },
  { area: 'Mesh Kendaraan + Livery', path: 'assets/bin/Data/sharedassets1.assets (truk packcntr)' },
  { area: 'Logo + Lobby Garasi', path: 'assets/bin/Data/sharedassets0.assets' },
  { area: 'Nama Game', path: 'resources.arsc + globalgamemanagers' },
  { area: 'Level / Scene', path: 'level0–level11 + sharedassets2–11' },
];

export const RESIGN_STEPS = [
  'Zipalign ulang APK hasil edit agar alignment file 4-byte rapi.',
  'Tanda tangani ulang memakai apksigner resmi dengan skema v1 + v2 + v3 semuanya aktif (v1 wajib untuk minSdk 16!).',
  'Uninstall APK versi lama terlebih dahulu sebelum menginstal hasil edit karena tanda tangan berbeda.',
];

export const MANIFEST_HIGHLIGHTS = [
  'package: com.Locos.MBS',
  'versionName: 1.0.3 (unityVersion 0.10.09)',
  'minSdkVersion: 16 · targetSdkVersion: 30',
  'android.permission.INTERNET',
  'android.permission.ACCESS_NETWORK_STATE',
  'android.permission.WAKE_LOCK',
  'com.android.vending.BILLING',
  'com.unity3d.player.UnityPlayerActivity',
  'com.google.games.bridge.NativeBridgeActivity',
];
