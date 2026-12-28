import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { TruckAudioEngine } from './audio';
import { getRouteById, TELOLET_CATALOG } from './catalog';
import { createSkyDomeTexture } from './textures';
import { createTruckBuilder, TruckHandle } from './truckBuilder';
import { disposeObject3D, LoadedCustomModel } from './customModelLoader';
import { MpAuthType, RemotePlayerSnapshot, RemoteTruckState } from './multiplayer';
import {
  CameraMode,
  DriveHudSnapshot,
  GameScreen,
  HudToast,
  RouteId,
  TeloletId,
  TruckConfig,
} from './types';
import { createGarageWorld, createHighwayWorld, GarageWorld, HighwayWorld } from './worldBuilder';

const CAMERA_MODES: CameraMode[] = ['CHASE', 'CABIN', 'HOOD', 'WHEEL', 'TOP'];

// Pre-allocated scratch math helpers (zero GC in loop)
const _camTargetPos = new THREE.Vector3();
const _camLookAt = new THREE.Vector3();

// Hor+ Landscape FOV helper: keeps wide horizontal framing like Bus Simulator ID
// across 16:9, ultrawide, AND narrower/portrait preview panes.
function computeLandscapeFov(baseFovDeg: number, aspect: number): number {
  const refAspect = 16 / 9;
  if (aspect >= refAspect) return baseFovDeg;
  const baseRad = THREE.MathUtils.degToRad(baseFovDeg);
  const hFovHalfTan = Math.tan(baseRad / 2) * refAspect;
  const vFov = 2 * Math.atan(hFovHalfTan / Math.max(0.45, aspect));
  return Math.min(92, THREE.MathUtils.radToDeg(vFov));
}

function detectSoftwareGl(): boolean {
  try {
    const gl = document.createElement('canvas').getContext('webgl2');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param));
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

export interface CustomModelTransform {
  scale: number;
  yawDeg: number;
  yOffset: number;
}

export interface RemoteRadarItem {
  id: string;
  name: string;
  authType: MpAuthType;
  distM: number;
}

interface RemoteTruckEntity {
  id: string;
  name: string;
  authType: MpAuthType;
  truck: TruckHandle;
  labelSprite: THREE.Sprite;
  labelTex: THREE.CanvasTexture;
  target: RemoteTruckState;
  curX: number;
  curZ: number;
  curYaw: number;
  teloletTimer: number;
}

function createNameplateTexture(name: string, authType: MpAuthType): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 320;
  c.height = 76;
  const ctx = c.getContext('2d')!;
  ctx.clearRect(0, 0, c.width, c.height);

  // Rounded dark pill
  const r = 18;
  ctx.fillStyle = 'rgba(11,14,20,0.88)';
  ctx.strokeStyle = authType === 'google' ? '#f59e0b' : '#94a3b8';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.roundRect(10, 10, 300, 56, r);
  ctx.fill();
  ctx.stroke();

  // Auth badge circle
  ctx.fillStyle = authType === 'google' ? '#f59e0b' : '#475569';
  ctx.beginPath();
  ctx.arc(40, 38, 14, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = authType === 'google' ? '#0b0e14' : '#f8fafc';
  ctx.font = '700 18px "Chakra Petch", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(authType === 'google' ? 'G' : 'T', 40, 39);

  // Player name
  ctx.fillStyle = '#f8fafc';
  ctx.font = '700 24px "Plus Jakarta Sans", sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(name.slice(0, 18), 66, 39);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

export interface EngineCallbacks {
  onHudUpdate: (snapshot: DriveHudSnapshot) => void;
  onMoneyDelta: (delta: number, reason: string, tone: HudToast['tone']) => void;
  onFuelChange: (fuel: number) => void;
  onDistanceDelta: (deltaKm: number) => void;
  onTeloletBonus: () => void;
  onOlengBonus: () => void;
  onCollision?: () => void;
  onContextLost: (lost: boolean) => void;
  onLocalStateEmit?: (state: RemoteTruckState) => void;
  onTeloletFired?: (teloletId: string) => void;
  onRemoteRadar?: (items: RemoteRadarItem[]) => void;
}

export class TruckGameEngine {
  private container: HTMLElement;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private isSoftwareGl: boolean;
  private maxAniso: number;
  private pmremGenerator: THREE.PMREMGenerator;
  private skyTex: THREE.CanvasTexture | null = null;
  private skyDome: THREE.Mesh;
  private skyMat: THREE.MeshBasicMaterial;
  private resizeObserver: ResizeObserver | null = null;

  private hemiLight: THREE.HemisphereLight;
  private keyLight: THREE.DirectionalLight;
  private rimLight: THREE.DirectionalLight;

  private truck: TruckHandle;
  private customModelPivot: THREE.Group;
  private customModelData: LoadedCustomModel | null = null;
  private garage: GarageWorld;
  private highway: HighwayWorld;
  private remoteGroup: THREE.Group;
  private remotePlayers = new Map<string, RemoteTruckEntity>();
  private netEmitAccum = 0;
  private radarEmitAccum = 0;
  public audio: TruckAudioEngine;

  private screen: GameScreen = 'LOBBY';
  private routeId: RouteId;
  private truckConfig: TruckConfig;
  private callbacks: EngineCallbacks;

  // Lobby orbit state (heroic low 3/4 landscape angle)
  private lobbyYaw = 0.68;
  private lobbyPitch = 0.16;
  private lobbyDist = 10.6;
  private camRoll = 0;
  private isDragging = false;
  private lastPointerX = 0;
  private lastPointerY = 0;
  private autoRotateTimer = 0;

  // Driving physics state
  private speed = 0; // m/s (forward positive)
  private truckX = 1.9;
  private truckZ = 0;
  private steerNorm = 0; // -1 (left) to 1 (right)
  private uiSteerNorm = 0;
  private keyLeft = false;
  private keyRight = false;
  private keyGas = false;
  private keyBrake = false;
  private uiGas = false;
  private uiBrake = false;
  private engineOn = true;
  private handbrake = false;
  private doorOpen = false;
  private lightsOn = false;
  private stroboOn = true;
  private fuel = 100;
  private maxFuel = 100;
  private distanceKm = 0;
  private sessionEarnings = 0;
  private cameraMode: CameraMode = 'CHASE';
  private teloletActive = false;
  private olengMeter = 0;
  private olengCooldown = 0;
  private hasActiveJob = false;
  private rollAngle = 0;
  private pitchAngle = 0;
  private lastTollZ = 0;
  private lastSpbuZ = 0;
  private tollCount = 0;
  private collisionCooldown = 0;
  private shakeAmp = 0;

  // Loop & timing
  private frameId = 0;
  private disposed = false;
  private lastTime = 0;
  private elapsed = 0;
  private hudEmitAccum = 0;
  private onResizeBound: () => void;
  private onKeyDownBound: (e: KeyboardEvent) => void;
  private onKeyUpBound: (e: KeyboardEvent) => void;
  private onPointerDownBound: (e: PointerEvent) => void;
  private onPointerMoveBound: (e: PointerEvent) => void;
  private onPointerUpBound: () => void;
  private onWheelBound: (e: WheelEvent) => void;
  private onCtxLostBound: (e: Event) => void;
  private onCtxRestoredBound: () => void;

  constructor(
    container: HTMLElement,
    initialConfig: TruckConfig,
    initialRoute: RouteId,
    initialFuel: number,
    muted: boolean,
    callbacks: EngineCallbacks
  ) {
    this.container = container;
    this.truckConfig = initialConfig;
    this.routeId = initialRoute;
    this.fuel = initialFuel;
    this.callbacks = callbacks;

    this.isSoftwareGl = detectSoftwareGl();

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.08;
    this.renderer.setPixelRatio(this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.setSize(container.clientWidth || window.innerWidth, container.clientHeight || window.innerHeight);
    container.appendChild(this.renderer.domElement);
    this.renderer.domElement.style.display = 'block';
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';

    this.maxAniso = this.renderer.capabilities.getMaxAnisotropy();

    this.scene = new THREE.Scene();
    this.pmremGenerator = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = this.pmremGenerator.fromScene(new RoomEnvironment(), 0.04).texture;
    this.pmremGenerator.dispose();

    const aspect = (container.clientWidth || window.innerWidth) / Math.max(1, container.clientHeight || window.innerHeight);
    this.camera = new THREE.PerspectiveCamera(54, aspect, 0.2, 460);

    // 3-point warm/cool studio lighting
    this.hemiLight = new THREE.HemisphereLight(0xa8d4ff, 0x3b352c, 0.85);
    this.scene.add(this.hemiLight);

    this.keyLight = new THREE.DirectionalLight(0xfff1d6, 2.2);
    this.keyLight.position.set(16, 24, 18);
    this.keyLight.castShadow = !this.isSoftwareGl;
    this.keyLight.shadow.mapSize.width = 1024;
    this.keyLight.shadow.mapSize.height = 1024;
    this.keyLight.shadow.camera.near = 2;
    this.keyLight.shadow.camera.far = 90;
    const d = 22;
    this.keyLight.shadow.camera.left = -d;
    this.keyLight.shadow.camera.right = d;
    this.keyLight.shadow.camera.top = d;
    this.keyLight.shadow.camera.bottom = -d;
    this.keyLight.shadow.bias = -0.0005;
    this.keyLight.shadow.normalBias = 0.03;
    this.scene.add(this.keyLight, this.keyLight.target);

    this.rimLight = new THREE.DirectionalLight(0x7dd3fc, 0.9);
    this.rimLight.position.set(-14, 12, -16);
    this.scene.add(this.rimLight);

    // 3D Sky Dome (rotates naturally in 3D with camera, clouds/sun/stars!)
    this.skyMat = new THREE.MeshBasicMaterial({
      side: THREE.BackSide,
      fog: false,
      depthWrite: false,
    });
    this.skyDome = new THREE.Mesh(new THREE.SphereGeometry(380, 32, 20), this.skyMat);
    this.skyDome.visible = false;
    this.scene.add(this.skyDome);

    // Build truck + worlds
    this.truck = createTruckBuilder(this.maxAniso, initialConfig);
    this.customModelPivot = new THREE.Group();
    this.customModelPivot.visible = false;
    this.truck.root.add(this.customModelPivot);
    this.scene.add(this.truck.root);

    this.garage = createGarageWorld(this.maxAniso);
    this.scene.add(this.garage.root);

    const route = getRouteById(initialRoute);
    this.highway = createHighwayWorld(this.maxAniso, route);
    this.highway.root.visible = false;
    this.scene.add(this.highway.root);

    this.remoteGroup = new THREE.Group();
    this.remoteGroup.visible = false;
    this.scene.add(this.remoteGroup);

    this.audio = new TruckAudioEngine();
    this.audio.setMuted(muted);

    this.applyLobbyAtmosphere();

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }

    // Bind listeners
    this.onResizeBound = () => this.handleResize();
    this.onKeyDownBound = (e) => this.handleKey(e, true);
    this.onKeyUpBound = (e) => this.handleKey(e, false);
    this.onPointerDownBound = (e) => this.handlePointerDown(e);
    this.onPointerMoveBound = (e) => this.handlePointerMove(e);
    this.onPointerUpBound = () => {
      this.isDragging = false;
    };
    this.onWheelBound = (e) => this.handleWheel(e);
    this.onCtxLostBound = (e) => {
      e.preventDefault();
      this.callbacks.onContextLost(true);
    };
    this.onCtxRestoredBound = () => {
      this.callbacks.onContextLost(false);
    };

    window.addEventListener('resize', this.onResizeBound);
    if (typeof ResizeObserver !== 'undefined') {
      this.resizeObserver = new ResizeObserver(() => this.handleResize());
      this.resizeObserver.observe(container);
    }
    window.addEventListener('keydown', this.onKeyDownBound);
    window.addEventListener('keyup', this.onKeyUpBound);
    this.renderer.domElement.addEventListener('pointerdown', this.onPointerDownBound);
    window.addEventListener('pointermove', this.onPointerMoveBound);
    window.addEventListener('pointerup', this.onPointerUpBound);
    this.renderer.domElement.addEventListener('wheel', this.onWheelBound, { passive: true });
    this.renderer.domElement.addEventListener('webglcontextlost', this.onCtxLostBound);
    this.renderer.domElement.addEventListener('webglcontextrestored', this.onCtxRestoredBound);

    this.lastTime = performance.now();
    this.tick();
  }

  private applyLobbyAtmosphere() {
    this.skyDome.visible = false;
    this.scene.background = new THREE.Color(0x0c1018);
    this.scene.fog = new THREE.FogExp2(0x0c1018, 0.02);
    this.hemiLight.color.set(0x9ec5fe);
    this.hemiLight.groundColor.set(0x2a241f);
    this.hemiLight.intensity = 0.78;
    this.keyLight.color.set(0xfff1d6);
    this.keyLight.intensity = 2.5;
    this.keyLight.position.set(10, 14, 12);
    this.keyLight.target.position.set(0, 1.2, 0);
    this.rimLight.color.set(0x60a5fa);
    this.rimLight.intensity = 1.2;
    this.lightsOn = true;
  }

  private applyRouteAtmosphere(routeId: RouteId) {
    const r = getRouteById(routeId);
    if (this.skyTex) this.skyTex.dispose();
    this.skyTex = createSkyDomeTexture(r.skyTop, r.skyHorizon, r.isNight);
    this.skyMat.map = this.skyTex;
    this.skyMat.needsUpdate = true;
    this.skyDome.visible = true;
    this.scene.background = new THREE.Color(r.fogColor);
    this.scene.fog = new THREE.FogExp2(r.fogColor, r.fogDensity);
    this.hemiLight.color.set(r.hemiSky);
    this.hemiLight.groundColor.set(r.hemiGround);
    this.hemiLight.intensity = r.hemiIntensity;
    this.keyLight.color.set(r.sunColor);
    this.keyLight.intensity = r.sunIntensity;
    this.keyLight.position.set(r.sunPos[0], r.sunPos[1], r.sunPos[2]);
    this.rimLight.intensity = r.isNight ? 0.5 : 0.72;
    this.highway.setTheme(r);
    this.lightsOn = r.isNight;
  }

  public setScreen(screen: GameScreen) {
    this.screen = screen;
    this.audio.unlock();
    if (screen === 'LOBBY') {
      this.garage.root.visible = true;
      this.highway.root.visible = false;
      this.remoteGroup.visible = false;
      this.truck.root.position.set(0, 0, 0);
      this.truck.root.rotation.set(0, 0, 0);
      this.speed = 0;
      this.steerNorm = 0;
      this.audio.setEngineState(false, 0, false);
      this.applyLobbyAtmosphere();
    } else {
      this.garage.root.visible = false;
      this.highway.root.visible = true;
      this.remoteGroup.visible = true;
      this.truckX = 1.9;
      this.truckZ = 0;
      this.speed = 0;
      this.distanceKm = 0;
      this.sessionEarnings = 0;
      this.olengMeter = 0;
      this.tollCount = 0;
      this.lastTollZ = 0;
      this.lastSpbuZ = 0;
      this.handbrake = false;
      this.engineOn = true;
      this.truck.root.position.set(this.truckX, 0, this.truckZ);
      this.truck.root.rotation.set(0, 0, 0);
      this.applyRouteAtmosphere(this.routeId);
      this.audio.playEngineStart();
      this.emitHud();
    }
  }

  public setTruckConfig(config: TruckConfig) {
    this.truckConfig = config;
    this.truck.rebuild(config);
    if (this.customModelData) {
      this.truck.setBodyVisible(false);
    }
  }

  public setCustomModel(model: LoadedCustomModel | null, transform: CustomModelTransform) {
    if (this.customModelData) {
      this.customModelPivot.remove(this.customModelData.object);
      disposeObject3D(this.customModelData.object, this.customModelData.blobUrls);
      this.customModelData = null;
    }
    if (!model) {
      this.customModelPivot.visible = false;
      this.truck.setBodyVisible(true);
      return;
    }
    this.customModelData = model;
    this.customModelPivot.add(model.object);
    this.updateCustomModelTransform(transform);
    this.customModelPivot.visible = true;
    this.truck.setBodyVisible(false);
  }

  public updateCustomModelTransform(transform: CustomModelTransform) {
    if (!this.customModelData) return;
    this.customModelData.object.scale.setScalar(this.customModelData.baseScale * transform.scale);
    this.customModelData.object.rotation.y = THREE.MathUtils.degToRad(transform.yawDeg);
    this.customModelData.object.position.y = transform.yOffset;
  }

  public setRoute(routeId: RouteId) {
    this.routeId = routeId;
    if (this.screen === 'DRIVE') {
      this.applyRouteAtmosphere(routeId);
    }
  }

  public setHasActiveJob(active: boolean) {
    this.hasActiveJob = active;
  }

  public addSessionEarnings(amount: number) {
    this.sessionEarnings += amount;
  }

  public setMuted(muted: boolean) {
    this.audio.setMuted(muted);
  }

  public setUiGas(active: boolean) {
    this.audio.unlock();
    this.uiGas = active;
  }

  public setUiBrake(active: boolean) {
    this.audio.unlock();
    if (active && !this.uiBrake && this.speed > 5) {
      this.audio.playAirBrake();
    }
    this.uiBrake = active;
  }

  public setUiSteer(norm: number) {
    this.uiSteerNorm = Math.max(-1, Math.min(1, norm));
  }

  public toggleEngine() {
    this.audio.unlock();
    this.engineOn = !this.engineOn;
    if (this.engineOn) {
      this.audio.playEngineStart();
    }
    this.emitHud();
  }

  public toggleHandbrake() {
    this.audio.unlock();
    this.handbrake = !this.handbrake;
    this.audio.playAirBrake();
    this.emitHud();
  }

  public toggleDoor() {
    this.audio.unlock();
    this.doorOpen = !this.doorOpen;
    this.audio.playDoorToggle(this.doorOpen);
    this.emitHud();
  }

  public toggleLights() {
    this.lightsOn = !this.lightsOn;
    this.emitHud();
  }

  public toggleStrobo() {
    this.stroboOn = !this.stroboOn;
    this.emitHud();
  }

  public cycleCamera() {
    const idx = CAMERA_MODES.indexOf(this.cameraMode);
    this.cameraMode = CAMERA_MODES[(idx + 1) % CAMERA_MODES.length];
    this.emitHud();
  }

  public setCameraMode(mode: CameraMode) {
    this.cameraMode = mode;
    this.emitHud();
  }

  public triggerTelolet() {
    this.audio.unlock();
    const dur = this.audio.playTelolet(this.truckConfig.telolet);
    if (dur <= 0) return;
    this.teloletActive = true;
    window.setTimeout(() => {
      this.teloletActive = false;
    }, dur * 1000);

    this.callbacks.onTeloletFired?.(this.truckConfig.telolet);

    // Check proximity to AI buses/trucks OR remote players for Telolet Bonus!
    if (this.screen === 'DRIVE') {
      let triggered = false;
      for (const v of this.highway.traffic) {
        const dz = Math.abs(v.group.position.z - this.truckZ);
        if (dz < 36 && !v.honked) {
          v.honked = true;
          triggered = true;
          break;
        }
      }
      if (!triggered) {
        for (const rp of this.remotePlayers.values()) {
          if (Math.abs(rp.curZ - this.truckZ) < 42) {
            triggered = true;
            break;
          }
        }
      }
      if (triggered) {
        this.callbacks.onTeloletBonus();
        if (this.hasActiveJob) {
          this.sessionEarnings += 5000;
          this.callbacks.onMoneyDelta(5000, 'Tip Telolet +Rp 5.000!', 'amber');
        } else {
          this.callbacks.onMoneyDelta(0, 'Om Telolet Om!', 'amber');
        }
        this.audio.playCoin();
      }
    }
    this.emitHud();
  }

  // ====== MULTIPLAYER REMOTE TRUCKS ======
  public setRemotePlayers(players: RemotePlayerSnapshot[], selfId: string) {
    this.clearRemotePlayers();
    for (const p of players) {
      if (p.id === selfId) continue;
      this.upsertRemotePlayer(p, selfId);
    }
  }

  public upsertRemotePlayer(player: RemotePlayerSnapshot, selfId: string) {
    if (!player || player.id === selfId) return;
    const existing = this.remotePlayers.get(player.id);
    if (existing) {
      existing.target = { ...player.state };
      existing.truck.rebuild(player.config);
      return;
    }

    const truck = createTruckBuilder(this.maxAniso, player.config);
    const labelTex = createNameplateTexture(player.name, player.authType);
    const labelMat = new THREE.SpriteMaterial({ map: labelTex, transparent: true, depthTest: false });
    const labelSprite = new THREE.Sprite(labelMat);
    labelSprite.position.set(0, 4.45, 0);
    labelSprite.scale.set(3.8, 0.9, 1);
    labelSprite.renderOrder = 20;
    truck.root.add(labelSprite);

    truck.root.position.set(player.state.x, 0, player.state.z);
    truck.root.rotation.y = player.state.yaw;
    this.remoteGroup.add(truck.root);

    this.remotePlayers.set(player.id, {
      id: player.id,
      name: player.name,
      authType: player.authType,
      truck,
      labelSprite,
      labelTex,
      target: { ...player.state },
      curX: player.state.x,
      curZ: player.state.z,
      curYaw: player.state.yaw,
      teloletTimer: 0,
    });
  }

  public removeRemotePlayer(playerId: string) {
    const ent = this.remotePlayers.get(playerId);
    if (!ent) return;
    this.remoteGroup.remove(ent.truck.root);
    ent.truck.dispose();
    ent.labelTex.dispose();
    (ent.labelSprite.material as THREE.Material).dispose();
    this.remotePlayers.delete(playerId);
  }

  public clearRemotePlayers() {
    for (const id of Array.from(this.remotePlayers.keys())) {
      this.removeRemotePlayer(id);
    }
  }

  public updateRemotePlayerState(playerId: string, state: RemoteTruckState) {
    const ent = this.remotePlayers.get(playerId);
    if (!ent) return;
    ent.target = { ...state };
  }

  public updateRemotePlayerConfig(playerId: string, config: TruckConfig) {
    const ent = this.remotePlayers.get(playerId);
    if (!ent) return;
    ent.truck.rebuild(config);
  }

  public triggerRemoteTelolet(playerId: string, teloletId: string) {
    const ent = this.remotePlayers.get(playerId);
    if (!ent) return;
    ent.teloletTimer = 2.0;
    const dist = Math.abs(ent.curZ - this.truckZ);
    if (this.screen === 'DRIVE' && dist < 95) {
      const safeId = (TELOLET_CATALOG.some((t) => t.id === teloletId) ? teloletId : 'basuri_v3') as TeloletId;
      this.audio.playTelolet(safeId);
    }
  }

  public refillFuel(amount = 100) {
    this.fuel = Math.min(this.maxFuel, Math.max(this.fuel, amount));
    this.callbacks.onFuelChange(this.fuel);
    this.audio.playCoin();
    this.emitHud();
  }

  private handleResize() {
    const w = this.container.clientWidth || window.innerWidth;
    const h = Math.max(1, this.container.clientHeight || window.innerHeight);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
  }

  private handlePointerDown(e: PointerEvent) {
    if (this.screen !== 'LOBBY') return;
    this.isDragging = true;
    this.lastPointerX = e.clientX;
    this.lastPointerY = e.clientY;
    this.autoRotateTimer = 3.5;
  }

  private handlePointerMove(e: PointerEvent) {
    if (!this.isDragging || this.screen !== 'LOBBY') return;
    const dx = e.clientX - this.lastPointerX;
    const dy = e.clientY - this.lastPointerY;
    this.lastPointerX = e.clientX;
    this.lastPointerY = e.clientY;
    this.lobbyYaw -= dx * 0.0075;
    this.lobbyPitch = Math.max(0.08, Math.min(0.9, this.lobbyPitch + dy * 0.005));
    this.autoRotateTimer = 4.0;
  }

  private handleWheel(e: WheelEvent) {
    if (this.screen !== 'LOBBY') return;
    this.lobbyDist = Math.max(7.2, Math.min(18.5, this.lobbyDist + e.deltaY * 0.006));
  }

  private handleKey(e: KeyboardEvent, down: boolean) {
    if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
    const code = e.code;
    if (code === 'ArrowUp' || code === 'KeyW') this.keyGas = down;
    if (code === 'ArrowDown' || code === 'KeyS') this.keyBrake = down;
    if (code === 'ArrowLeft' || code === 'KeyA') this.keyLeft = down;
    if (code === 'ArrowRight' || code === 'KeyD') this.keyRight = down;

    if (!down) return;
    if (this.screen === 'DRIVE') {
      if (code === 'Space') {
        e.preventDefault();
        this.toggleHandbrake();
      } else if (code === 'KeyE') {
        this.toggleEngine();
      } else if (code === 'KeyH') {
        this.triggerTelolet();
      } else if (code === 'KeyC') {
        this.cycleCamera();
      } else if (code === 'KeyL') {
        this.toggleLights();
      } else if (code === 'KeyP') {
        this.toggleDoor();
      } else if (code === 'KeyT') {
        this.toggleStrobo();
      }
    }
  }

  private getLightState(): 'HIJAU' | 'KUNING' | 'MERAH' {
    const cycle = this.elapsed % 18;
    if (cycle < 10) return 'HIJAU';
    if (cycle < 12.5) return 'KUNING';
    return 'MERAH';
  }

  private updateLobby(dt: number) {
    if (this.autoRotateTimer > 0) {
      this.autoRotateTimer -= dt;
    } else if (!this.isSoftwareGl) {
      this.lobbyYaw += dt * 0.22;
    }
    const cx = Math.sin(this.lobbyYaw) * Math.cos(this.lobbyPitch) * this.lobbyDist;
    const cy = Math.sin(this.lobbyPitch) * this.lobbyDist + 1.5;
    const cz = Math.cos(this.lobbyYaw) * Math.cos(this.lobbyPitch) * this.lobbyDist;
    _camTargetPos.set(cx, cy, cz);
    const targetLobbyFov = computeLandscapeFov(50, this.camera.aspect);
    this.camera.fov = THREE.MathUtils.damp(this.camera.fov, targetLobbyFov, 7, dt);
    this.camera.updateProjectionMatrix();
    this.camera.position.x = THREE.MathUtils.damp(this.camera.position.x, _camTargetPos.x, 7, dt);
    this.camera.position.y = THREE.MathUtils.damp(this.camera.position.y, _camTargetPos.y, 7, dt);
    this.camera.position.z = THREE.MathUtils.damp(this.camera.position.z, _camTargetPos.z, 7, dt);
    this.camera.lookAt(0, 1.55, 0.1);

    this.truck.updateVisuals({
      dt,
      time: this.elapsed,
      steerRad: 0.16,
      wheelSpinDelta: 0,
      rollRad: 0,
      pitchRad: 0,
      lightsOn: true,
      braking: false,
      reversing: false,
      stroboOn: this.stroboOn,
      doorOpen: this.doorOpen,
      teloletActive: this.teloletActive,
      engineOn: false,
      throttleActive: false,
    });
    if (this.customModelPivot.visible) {
      this.customModelPivot.rotation.z = THREE.MathUtils.damp(this.customModelPivot.rotation.z, 0, 8, dt);
      this.customModelPivot.rotation.x = THREE.MathUtils.damp(this.customModelPivot.rotation.x, 0, 8, dt);
    }
  }

  private updateDrive(dt: number) {
    const route = getRouteById(this.routeId);
    const gas = this.keyGas || this.uiGas;
    const brake = this.keyBrake || this.uiBrake;

    let targetSteer = this.uiSteerNorm;
    if (this.keyLeft) targetSteer = -1;
    if (this.keyRight) targetSteer = 1;
    this.steerNorm = THREE.MathUtils.damp(this.steerNorm, targetSteer, 7.5, dt);

    const hasFuel = this.fuel > 0.05;
    const canDrive = this.engineOn && hasFuel && !this.handbrake;
    const maxFwdSpeed = this.truckConfig.chassis === 'sdd_jumbo' ? 28 : 31.5; // ~100–113 km/h

    let targetPitch = 0;
    if (canDrive && gas) {
      this.speed += 11.5 * dt;
      targetPitch = -0.022;
      this.fuel = Math.max(0, this.fuel - (0.38 + (this.speed / maxFwdSpeed) * 0.48) * dt);
    } else if (brake) {
      if (this.speed > 0.8) {
        this.speed -= 20 * dt;
        targetPitch = 0.036;
      } else if (canDrive) {
        this.speed -= 7.2 * dt; // Reverse
      } else {
        this.speed = THREE.MathUtils.damp(this.speed, 0, 6, dt);
      }
    } else {
      // Natural drag & idle fuel burn
      const drag = this.handbrake ? 5.5 : 0.72;
      this.speed = THREE.MathUtils.damp(this.speed, 0, drag, dt);
      if (this.engineOn && hasFuel) {
        this.fuel = Math.max(0, this.fuel - 0.04 * dt);
      }
    }

    this.speed = Math.max(-9, Math.min(maxFwdSpeed, this.speed));

    // Steering & authentic Indonesian "Truk Oleng" body-roll physics!
    const speedFactor = Math.min(1, Math.abs(this.speed) / 8);
    const dirSign = this.speed >= -0.1 ? 1 : -1;
    this.truckX += this.steerNorm * speedFactor * 9.5 * dirSign * dt;

    // Clamp to road shoulders (guardrails at ±8.6)
    if (this.truckX > 6.85) {
      this.truckX = 6.85;
      this.speed *= 0.94;
    } else if (this.truckX < -6.85) {
      this.truckX = -6.85;
      this.speed *= 0.94;
    }

    const prevZ = this.truckZ;
    this.truckZ -= this.speed * dt;
    const dz = prevZ - this.truckZ;
    if (dz > 0) {
      const dKm = dz / 1000;
      this.distanceKm += dKm;
      this.callbacks.onDistanceDelta(dKm);
    }

    // Body roll (Oleng!)
    const targetRoll = -this.steerNorm * (Math.abs(this.speed) / maxFwdSpeed) * 0.145;
    this.rollAngle = THREE.MathUtils.damp(this.rollAngle, targetRoll, 7, dt);
    this.pitchAngle = THREE.MathUtils.damp(this.pitchAngle, targetPitch, 6, dt);

    // Bonus Oleng Kapten when aggressively swaying at speed > 45 km/h
    this.olengCooldown = Math.max(0, this.olengCooldown - dt);
    const speedKmh = Math.abs(this.speed) * 3.6;
    if (speedKmh > 42 && Math.abs(this.steerNorm) > 0.55) {
      this.olengMeter = Math.min(100, this.olengMeter + 58 * dt);
      if (this.olengMeter >= 100 && this.olengCooldown <= 0) {
        this.olengMeter = 0;
        this.olengCooldown = 4.5;
        this.callbacks.onOlengBonus();
        if (this.hasActiveJob) {
          this.sessionEarnings += 10000;
          this.callbacks.onMoneyDelta(10000, 'Tip Oleng Kapten +Rp 10.000!', 'amber');
        } else {
          this.callbacks.onMoneyDelta(0, 'Oleng Kapten!', 'amber');
        }
        this.audio.playCoin();
      }
    } else {
      this.olengMeter = Math.max(0, this.olengMeter - 22 * dt);
    }

    // Update truck root transform
    this.truck.root.position.set(this.truckX, 0, this.truckZ);
    this.truck.root.rotation.y = THREE.MathUtils.damp(
      this.truck.root.rotation.y,
      -this.steerNorm * 0.08 * speedFactor * dirSign,
      8,
      dt
    );

    // Update highway & AI
    const lightState = this.getLightState();
    this.highway.update({
      dt,
      time: this.elapsed,
      playerZ: this.truckZ,
      playerSpeed: this.speed,
      isNight: route.isNight,
      lightState,
    });

    // Keep directional shadow camera following player
    this.keyLight.position.set(this.truckX + route.sunPos[0] * 0.5, route.sunPos[1], this.truckZ + route.sunPos[2] * 0.5);
    this.keyLight.target.position.set(this.truckX, 0, this.truckZ - 8);
    this.keyLight.target.updateMatrixWorld();

    // Check SPBU refill zone
    const spbuDist = Math.abs(this.truckZ - this.highway.spbuZ);
    const inSpbu = spbuDist < 12 && this.truckX > 3.2;
    if (inSpbu && this.highway.spbuZ !== this.lastSpbuZ && this.fuel < 96) {
      this.lastSpbuZ = this.highway.spbuZ;
      this.fuel = this.maxFuel;
      this.callbacks.onFuelChange(this.fuel);
      this.callbacks.onMoneyDelta(0, 'SPBU Exte: BBM Penuh!', 'sky');
      this.audio.playCoin();
    }

    // Check Gerbang Tol
    if (Math.abs(this.truckZ - this.highway.tollZ) < 3.5 && this.highway.tollZ !== this.lastTollZ) {
      this.lastTollZ = this.highway.tollZ;
      this.tollCount += 1;
      if (route.tollFee > 0) {
        this.callbacks.onMoneyDelta(-route.tollFee, `Gerbang Tol -Rp ${route.tollFee.toLocaleString('id-ID')}`, 'sky');
        this.audio.playCoin();
      } else if (this.hasActiveJob) {
        this.callbacks.onMoneyDelta(0, 'Check Point Pantura terlewati!', 'sky');
      }
    }

    // Traffic AI collision detection
    this.collisionCooldown = Math.max(0, this.collisionCooldown - dt);
    if (this.collisionCooldown <= 0) {
      for (const v of this.highway.traffic) {
        const dx = Math.abs(v.group.position.x - this.truckX);
        const dzCar = Math.abs(v.group.position.z - this.truckZ);
        if (dx < (v.width * 0.5 + 1.05) && dzCar < (v.length * 0.5 + 3.45)) {
          this.collisionCooldown = 1.2;
          this.speed *= -0.18;
          this.shakeAmp = 0.35;
          // Push out smoothly laterally
          this.truckX += this.truckX > v.group.position.x ? 1.15 : -1.15;
          this.audio.playBump();
          this.callbacks.onCollision?.();
          this.callbacks.onMoneyDelta(-5000, 'Serempet Trafik! Denda Rp 5.000', 'red');
          break;
        }
      }
    }

    // Engine & reverse audio
    const rpmNorm = Math.min(1, 0.14 + (speedKmh / 115) * 0.72 + (gas && canDrive ? 0.16 : 0));
    this.audio.setEngineState(this.engineOn && hasFuel, rpmNorm, this.speed < -0.5);

    // Update truck visual animations
    this.truck.updateVisuals({
      dt,
      time: this.elapsed,
      steerRad: -this.steerNorm * 0.42,
      wheelSpinDelta: (this.speed * dt) / 0.52,
      rollRad: this.rollAngle,
      pitchRad: this.pitchAngle,
      lightsOn: this.lightsOn,
      braking: brake && this.speed > 0.4,
      reversing: this.speed < -0.4,
      stroboOn: this.stroboOn,
      doorOpen: this.doorOpen,
      teloletActive: this.teloletActive,
      engineOn: this.engineOn && hasFuel,
      throttleActive: gas && canDrive,
    });
    if (this.customModelPivot.visible) {
      this.customModelPivot.rotation.z = THREE.MathUtils.damp(this.customModelPivot.rotation.z, this.rollAngle, 9, dt);
      this.customModelPivot.rotation.x = THREE.MathUtils.damp(this.customModelPivot.rotation.x, this.pitchAngle, 9, dt);
    }

    // Camera modes (BUSSID-style Hor+ Landscape CameraController)
    this.shakeAmp = THREE.MathUtils.damp(this.shakeAmp, 0, 8, dt);
    const shakeX = this.shakeAmp > 0.01 ? (Math.random() - 0.5) * this.shakeAmp : 0;
    const shakeY = this.shakeAmp > 0.01 ? (Math.random() - 0.5) * this.shakeAmp : 0;

    let baseFov = 56;
    let targetCamRoll = 0;

    if (this.cameraMode === 'CHASE') {
      // Lower heroic wide-angle BUSSID chase camera framing rear artwork + both shoulders + horizon
      _camTargetPos.set(this.truckX * 0.78 - this.steerNorm * 0.55, 4.15, this.truckZ + 10.6);
      _camLookAt.set(this.truckX * 0.92 + this.steerNorm * 0.7, 1.95, this.truckZ - 16);
      baseFov = 56 + (speedKmh / 115) * 9;
      targetCamRoll = -this.steerNorm * (speedKmh / 115) * 0.032;
    } else if (this.cameraMode === 'CABIN') {
      _camTargetPos.set(this.truckX + 0.48, 2.48, this.truckZ - 2.38);
      _camLookAt.set(this.truckX + 0.32 + this.steerNorm * 1.4, 2.08, this.truckZ - 26);
      baseFov = 68;
    } else if (this.cameraMode === 'HOOD') {
      _camTargetPos.set(this.truckX, 3.05, this.truckZ - 3.6);
      _camLookAt.set(this.truckX, 1.85, this.truckZ - 28);
      baseFov = 62;
    } else if (this.cameraMode === 'WHEEL') {
      _camTargetPos.set(this.truckX + 2.55, 1.02, this.truckZ - 0.15);
      _camLookAt.set(this.truckX + 0.65, 0.9, this.truckZ - 9);
      baseFov = 60;
    } else {
      // TOP wide drone view
      _camTargetPos.set(this.truckX * 0.62, 18.2, this.truckZ + 12.2);
      _camLookAt.set(this.truckX * 0.45, 0, this.truckZ - 10);
      baseFov = 54;
    }

    const landscapeFov = computeLandscapeFov(baseFov, this.camera.aspect);
    this.camera.fov = THREE.MathUtils.damp(this.camera.fov, landscapeFov, 5, dt);
    this.camera.updateProjectionMatrix();

    const dampLambda = this.cameraMode === 'CABIN' || this.cameraMode === 'HOOD' ? 22 : 9;
    this.camera.position.x = THREE.MathUtils.damp(this.camera.position.x, _camTargetPos.x + shakeX, dampLambda, dt);
    this.camera.position.y = THREE.MathUtils.damp(this.camera.position.y, _camTargetPos.y + shakeY, dampLambda, dt);
    this.camera.position.z = THREE.MathUtils.damp(this.camera.position.z, _camTargetPos.z, dampLambda, dt);
    this.camera.lookAt(_camLookAt);

    // Subtle landscape chase banking roll when oleng
    this.camRoll = THREE.MathUtils.damp(this.camRoll, targetCamRoll, 6, dt);
    if (Math.abs(this.camRoll) > 0.0005) {
      this.camera.rotateZ(this.camRoll);
    }

    // Keep 3D sky dome centered on camera so clouds/stars never clip
    this.skyDome.position.copy(this.camera.position);

    // Smoothly interpolate all remote multiplayer trucks in the room
    for (const rp of this.remotePlayers.values()) {
      rp.curX = THREE.MathUtils.damp(rp.curX, rp.target.x, 10, dt);
      rp.curZ = THREE.MathUtils.damp(rp.curZ, rp.target.z, 10, dt);
      rp.curYaw = THREE.MathUtils.damp(rp.curYaw, rp.target.yaw, 10, dt);
      rp.truck.root.position.set(rp.curX, 0, rp.curZ);
      rp.truck.root.rotation.y = rp.curYaw;
      rp.teloletTimer = Math.max(0, rp.teloletTimer - dt);
      const bob = rp.teloletTimer > 0 ? Math.sin(this.elapsed * 22) * 0.14 : 0;
      rp.labelSprite.position.y = 4.45 + bob;
      rp.truck.updateVisuals({
        dt,
        time: this.elapsed,
        steerRad: -rp.target.steer * 0.42,
        wheelSpinDelta: (rp.target.speed * dt) / 0.52,
        rollRad: rp.target.roll,
        pitchRad: rp.target.pitch,
        lightsOn: rp.target.lightsOn,
        braking: rp.target.braking,
        reversing: rp.target.reversing,
        stroboOn: rp.target.stroboOn,
        doorOpen: rp.target.doorOpen,
        teloletActive: rp.target.teloletActive || rp.teloletTimer > 0,
        engineOn: true,
        throttleActive: Math.abs(rp.target.speed) > 4,
      });
    }

    // Emit local truck state over WebSocket (~12 Hz)
    this.netEmitAccum += dt;
    if (this.netEmitAccum >= 0.08 && this.callbacks.onLocalStateEmit) {
      this.netEmitAccum = 0;
      this.callbacks.onLocalStateEmit({
        x: Number(this.truckX.toFixed(2)),
        z: Number(this.truckZ.toFixed(2)),
        yaw: Number(this.truck.root.rotation.y.toFixed(3)),
        speed: Number(this.speed.toFixed(2)),
        steer: Number(this.steerNorm.toFixed(3)),
        roll: Number(this.rollAngle.toFixed(3)),
        pitch: Number(this.pitchAngle.toFixed(3)),
        lightsOn: this.lightsOn,
        braking: brake && this.speed > 0.4,
        reversing: this.speed < -0.4,
        stroboOn: this.stroboOn,
        doorOpen: this.doorOpen,
        teloletActive: this.teloletActive,
      });
    }

    // Emit convoy radar distances (~4 Hz)
    this.radarEmitAccum += dt;
    if (this.radarEmitAccum >= 0.25 && this.callbacks.onRemoteRadar) {
      this.radarEmitAccum = 0;
      const items: RemoteRadarItem[] = [];
      for (const rp of this.remotePlayers.values()) {
        items.push({
          id: rp.id,
          name: rp.name,
          authType: rp.authType,
          distM: Math.round(this.truckZ - rp.curZ), // positive = ahead (-Z)
        });
      }
      this.callbacks.onRemoteRadar(items);
    }

    // Emit HUD at ~12 Hz to keep React snappy without spamming re-renders
    this.hudEmitAccum += dt;
    if (this.hudEmitAccum >= 0.08) {
      this.hudEmitAccum = 0;
      this.callbacks.onFuelChange(this.fuel);
      this.emitHud();
    }
  }

  private emitHud() {
    const speedKmh = Math.round(Math.abs(this.speed) * 3.6);
    let gear: DriveHudSnapshot['gear'] = 'N';
    if (this.speed < -0.5) gear = 'R';
    else if (speedKmh > 92) gear = '6';
    else if (speedKmh > 72) gear = '5';
    else if (speedKmh > 52) gear = '4';
    else if (speedKmh > 34) gear = '3';
    else if (speedKmh > 16) gear = '2';
    else if (speedKmh > 1) gear = '1';

    let teloletBonusReady = false;
    for (const v of this.highway.traffic) {
      if (Math.abs(v.group.position.z - this.truckZ) < 36 && !v.honked) {
        teloletBonusReady = true;
        break;
      }
    }

    const rpm = Math.round(
      this.engineOn && this.fuel > 0
        ? 850 + (speedKmh % 26) * 62 + (this.keyGas || this.uiGas ? 580 : 0)
        : 0
    );

    const r = getRouteById(this.routeId);
    this.callbacks.onHudUpdate({
      speedKmh,
      rpm: Math.min(3400, rpm),
      gear,
      fuel: this.fuel,
      maxFuel: this.maxFuel,
      engineOn: this.engineOn,
      handbrake: this.handbrake,
      doorOpen: this.doorOpen,
      lightsOn: this.lightsOn,
      stroboOn: this.stroboOn,
      steerAngleDeg: Math.round(this.steerNorm * 180),
      bodyRollDeg: Math.round((this.rollAngle * 180) / Math.PI),
      distanceKm: this.distanceKm,
      sessionEarnings: Math.round(this.sessionEarnings),
      cameraMode: this.cameraMode,
      trafficLight: this.getLightState(),
      inSpbuZone: Math.abs(this.truckZ - this.highway.spbuZ) < 12 && this.truckX > 3.2,
      isEmptyFuel: this.fuel <= 0.05,
      teloletActive: this.teloletActive,
      teloletBonusReady,
      olengMeter: Math.round(this.olengMeter),
      routeName: r.name,
      tollCount: this.tollCount,
    });
  }

  private afterDraw(cb: () => void) {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    if (!gl || typeof gl.fenceSync !== 'function') {
      this.frameId = window.setTimeout(cb, 80);
      return;
    }
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      if (this.disposed) return;
      const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
      if (state === gl.UNSIGNALED) {
        this.frameId = window.setTimeout(poll, 5);
      } else {
        if (sync) gl.deleteSync(sync);
        this.frameId = window.setTimeout(cb, 80);
      }
    };
    this.frameId = window.setTimeout(poll, 5);
  }

  private tick() {
    if (this.disposed) return;
    const now = performance.now();
    const dt = Math.min(0.05, Math.max(0.001, (now - this.lastTime) / 1000));
    this.lastTime = now;
    this.elapsed += dt;

    if (this.screen === 'LOBBY') {
      this.updateLobby(dt);
    } else {
      this.updateDrive(dt);
    }

    this.renderer.render(this.scene, this.camera);
    if (this.isSoftwareGl) {
      this.afterDraw(() => this.tick());
    } else {
      this.frameId = requestAnimationFrame(() => this.tick());
    }
  }

  public dispose() {
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    window.clearTimeout(this.frameId);
    window.removeEventListener('resize', this.onResizeBound);
    this.resizeObserver?.disconnect();
    window.removeEventListener('keydown', this.onKeyDownBound);
    window.removeEventListener('keyup', this.onKeyUpBound);
    this.renderer.domElement.removeEventListener('pointerdown', this.onPointerDownBound);
    window.removeEventListener('pointermove', this.onPointerMoveBound);
    window.removeEventListener('pointerup', this.onPointerUpBound);
    this.renderer.domElement.removeEventListener('wheel', this.onWheelBound);
    this.renderer.domElement.removeEventListener('webglcontextlost', this.onCtxLostBound);
    this.renderer.domElement.removeEventListener('webglcontextrestored', this.onCtxRestoredBound);

    this.audio.dispose();
    this.clearRemotePlayers();
    if (this.customModelData) {
      this.customModelPivot.remove(this.customModelData.object);
      disposeObject3D(this.customModelData.object, this.customModelData.blobUrls);
      this.customModelData = null;
    }
    this.truck.dispose();
    this.garage.dispose();
    this.highway.dispose();
    this.skyTex?.dispose();
    (this.skyDome.geometry as THREE.BufferGeometry).dispose();
    this.skyMat.dispose();
    this.renderer.dispose();
    if (this.renderer.domElement.parentNode === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}
