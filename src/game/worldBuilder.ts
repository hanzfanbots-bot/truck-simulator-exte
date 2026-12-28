import * as THREE from 'three';
import {
  createBuildingFacadeTexture,
  createGarageFloorTexture,
  createGroundFieldTexture,
  createRoadTextures,
  createSignTexture,
} from './textures';
import { RoutePreset } from './types';

export interface TrafficVehicle {
  group: THREE.Group;
  laneX: number;
  speed: number;
  length: number;
  width: number;
  honked: boolean;
  isBusOrTruck: boolean;
}

export interface GarageWorld {
  root: THREE.Group;
  turntable: THREE.Group;
  dispose: () => void;
}

export function createGarageWorld(maxAniso: number): GarageWorld {
  const root = new THREE.Group();
  const disposables: Array<{ dispose: () => void }> = [];
  const track = <T extends { dispose: () => void }>(d: T): T => {
    disposables.push(d);
    return d;
  };

  // Polished concrete epoxy showroom floor
  const floorTex = track(createGarageFloorTexture(maxAniso));
  const floor = new THREE.Mesh(
    track(new THREE.PlaneGeometry(46, 46)),
    track(new THREE.MeshStandardMaterial({ map: floorTex, roughness: 0.34, metalness: 0.32 }))
  );
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  root.add(floor);

  // Raised circular turntable platform with dual glowing/chrome rim rings
  const turntable = new THREE.Group();
  const pad = new THREE.Mesh(
    track(new THREE.CylinderGeometry(5.65, 6.05, 0.16, 56)),
    track(new THREE.MeshStandardMaterial({ color: 0x1e2430, roughness: 0.3, metalness: 0.58 }))
  );
  pad.position.y = -0.06;
  pad.receiveShadow = true;
  turntable.add(pad);

  const ring = new THREE.Mesh(
    track(new THREE.TorusGeometry(5.68, 0.055, 10, 64)),
    track(
      new THREE.MeshStandardMaterial({
        color: 0xf59e0b,
        emissive: 0xf59e0b,
        emissiveIntensity: 0.95,
        roughness: 0.25,
      })
    )
  );
  ring.rotation.x = Math.PI / 2;
  ring.position.y = 0.03;
  turntable.add(ring);

  const chromeRing = new THREE.Mesh(
    track(new THREE.TorusGeometry(5.96, 0.03, 8, 64)),
    track(new THREE.MeshStandardMaterial({ color: 0xe2e8f0, metalness: 0.92, roughness: 0.18 }))
  );
  chromeRing.rotation.x = Math.PI / 2;
  chromeRing.position.y = 0.01;
  turntable.add(chromeRing);
  root.add(turntable);

  // Rear architectural karoseri showroom wall + corrugated shutter bays
  const wallMat = track(new THREE.MeshStandardMaterial({ color: 0x151a24, roughness: 0.82, metalness: 0.18 }));
  const backWall = new THREE.Mesh(track(new THREE.BoxGeometry(36, 11.5, 0.6)), wallMat);
  backWall.position.set(0, 5.75, -13.2);
  backWall.receiveShadow = true;
  root.add(backWall);

  // Corrugated steel roller shutters flanking the centerpiece banner
  const shutterMat = track(new THREE.MeshStandardMaterial({ color: 0x2a3342, roughness: 0.58, metalness: 0.52 }));
  const ribMat = track(new THREE.MeshStandardMaterial({ color: 0x1e2531, roughness: 0.65, metalness: 0.45 }));
  for (const sx of [-9.4, 9.4]) {
    const shutter = new THREE.Mesh(track(new THREE.BoxGeometry(5.6, 5.4, 0.18)), shutterMat);
    shutter.position.set(sx, 2.7, -12.82);
    root.add(shutter);
    for (let y = 0.6; y <= 5.0; y += 0.55) {
      const slat = new THREE.Mesh(track(new THREE.BoxGeometry(5.45, 0.08, 0.22)), ribMat);
      slat.position.set(sx, y, -12.78);
      root.add(slat);
    }
    // Amber hazard header over bay
    const header = new THREE.Mesh(
      track(new THREE.BoxGeometry(5.8, 0.28, 0.24)),
      track(new THREE.MeshStandardMaterial({ color: 0xd97706, roughness: 0.4, metalness: 0.25 }))
    );
    header.position.set(sx, 5.54, -12.76);
    root.add(header);
  }

  // Showroom centerpiece banner
  const bannerTex = track(
    createSignTexture(maxAniso, '#0b0f17', '#f59e0b', 'EXTE GANK GARAGE', 'KAROSERI & MODIFIKASI V4')
  );
  const banner = new THREE.Mesh(
    track(new THREE.PlaneGeometry(11.6, 3.2)),
    track(
      new THREE.MeshStandardMaterial({
        map: bannerTex,
        roughness: 0.36,
        metalness: 0.18,
        emissive: 0x2b1c08,
        emissiveIntensity: 0.72,
      })
    )
  );
  banner.position.set(0, 6.2, -12.86);
  root.add(banner);

  // Industrial steel columns + overhead roof truss
  const colMat = track(new THREE.MeshStandardMaterial({ color: 0x283141, roughness: 0.48, metalness: 0.72 }));
  const colGeo = track(new THREE.BoxGeometry(0.75, 11.5, 0.75));
  for (const x of [-13.2, -6.3, 6.3, 13.2]) {
    const c = new THREE.Mesh(colGeo, colMat);
    c.position.set(x, 5.75, -11.9);
    c.castShadow = true;
    root.add(c);
  }
  const trussGeo = track(new THREE.BoxGeometry(30, 0.42, 0.42));
  for (const z of [-9.0, -3.5, 2.5, 8.0]) {
    const truss = new THREE.Mesh(trussGeo, colMat);
    truss.position.set(0, 8.2, z);
    root.add(truss);
  }

  // Side walls with warm vertical light strips
  const sideWallGeo = track(new THREE.BoxGeometry(0.6, 11.5, 30));
  const stripMatWarm = track(new THREE.MeshBasicMaterial({ color: 0xfde68a }));
  const stripMatCool = track(new THREE.MeshBasicMaterial({ color: 0xbae6fd }));
  const stripGeo = track(new THREE.BoxGeometry(0.08, 4.4, 0.18));
  for (const side of [-1, 1]) {
    const sw = new THREE.Mesh(sideWallGeo, wallMat);
    sw.position.set(side * 15.6, 5.75, 1.5);
    root.add(sw);
    for (const [idx, z] of [-8.5, -1.5, 5.5].entries()) {
      const strip = new THREE.Mesh(stripGeo, idx % 2 === 0 ? stripMatWarm : stripMatCool);
      strip.position.set(side * 15.22, 4.5, z);
      root.add(strip);
    }
  }

  // Overhead studio softbox skylight panels
  const barMat = track(new THREE.MeshBasicMaterial({ color: 0xf8fafc }));
  for (const z of [-4.2, 2.2]) {
    for (const x of [-4.2, 4.2]) {
      const panel = new THREE.Mesh(track(new THREE.BoxGeometry(5.2, 0.1, 1.15)), barMat);
      panel.position.set(x, 7.85, z);
      root.add(panel);
    }
  }

  // Showroom Props: stacked spare tires, red rolling tool cabinet, oil drums, safety cones, workbench
  const tireMat = track(new THREE.MeshStandardMaterial({ color: 0x16191f, roughness: 0.92 }));
  const tireGeo = track(new THREE.TorusGeometry(0.46, 0.18, 12, 22));
  for (let i = 0; i < 4; i++) {
    const t = new THREE.Mesh(tireGeo, tireMat);
    t.rotation.x = Math.PI / 2;
    t.position.set(-7.9, 0.2 + i * 0.34, -5.8);
    t.castShadow = true;
    root.add(t);
  }

  const cabinet = new THREE.Group();
  const cabBody = new THREE.Mesh(
    track(new THREE.BoxGeometry(1.9, 1.38, 0.82)),
    track(new THREE.MeshStandardMaterial({ color: 0xb91c1c, roughness: 0.36, metalness: 0.38 }))
  );
  cabBody.position.y = 0.72;
  cabBody.castShadow = true;
  const chromeHandleMat = track(new THREE.MeshStandardMaterial({ color: 0xe2e8f0, metalness: 0.92, roughness: 0.18 }));
  cabinet.add(cabBody);
  for (let d = 0; d < 4; d++) {
    const h = new THREE.Mesh(track(new THREE.BoxGeometry(1.5, 0.045, 0.06)), chromeHandleMat);
    h.position.set(0, 0.32 + d * 0.28, 0.43);
    cabinet.add(h);
  }
  cabinet.position.set(7.8, 0, -6.2);
  cabinet.rotation.y = -0.35;
  root.add(cabinet);

  // Oil drums
  const drumGeo = track(new THREE.CylinderGeometry(0.32, 0.32, 0.96, 18));
  const drumBlue = track(new THREE.MeshStandardMaterial({ color: 0x1d4ed8, roughness: 0.46, metalness: 0.48 }));
  const drumAmber = track(new THREE.MeshStandardMaterial({ color: 0xd97706, roughness: 0.46, metalness: 0.48 }));
  const drum1 = new THREE.Mesh(drumGeo, drumBlue);
  drum1.position.set(-9.1, 0.48, -6.4);
  drum1.castShadow = true;
  const drum2 = new THREE.Mesh(drumGeo, drumAmber);
  drum2.position.set(-9.7, 0.48, -5.8);
  drum2.castShadow = true;
  root.add(drum1, drum2);

  // Orange safety cones around platform flanks
  const coneGeo = track(new THREE.ConeGeometry(0.18, 0.56, 14));
  const coneMat = track(new THREE.MeshStandardMaterial({ color: 0xf97316, roughness: 0.45 }));
  const coneBaseGeo = track(new THREE.BoxGeometry(0.42, 0.06, 0.42));
  const coneBaseMat = track(new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.8 }));
  for (const [cx, cz] of [
    [-6.6, 2.8],
    [6.6, 2.8],
    [6.9, -2.5],
  ]) {
    const cg = new THREE.Group();
    const b = new THREE.Mesh(coneBaseGeo, coneBaseMat);
    b.position.y = 0.03;
    const c = new THREE.Mesh(coneGeo, coneMat);
    c.position.y = 0.31;
    c.castShadow = true;
    cg.add(b, c);
    cg.position.set(cx, 0, cz);
    root.add(cg);
  }

  // Subtle showroom accent point lights
  const leftRim = new THREE.PointLight(0xf59e0b, 20, 24, 1.7);
  leftRim.position.set(-6.8, 4.6, 3.2);
  const rightRim = new THREE.PointLight(0x38bdf8, 16, 24, 1.7);
  rightRim.position.set(6.8, 4.4, -3.2);
  root.add(leftRim, rightRim);

  return {
    root,
    turntable,
    dispose: () => {
      for (const d of disposables) d.dispose();
    },
  };
}

export interface HighwayWorld {
  root: THREE.Group;
  roadMesh: THREE.Mesh;
  roadTex: THREE.CanvasTexture;
  spbuZ: number;
  tollZ: number;
  lightZ: number;
  traffic: TrafficVehicle[];
  trafficLightMat: { red: THREE.MeshStandardMaterial; yellow: THREE.MeshStandardMaterial; green: THREE.MeshStandardMaterial };
  update: (opts: {
    dt: number;
    time: number;
    playerZ: number;
    playerSpeed: number;
    isNight: boolean;
    lightState: 'HIJAU' | 'KUNING' | 'MERAH';
  }) => void;
  setTheme: (route: RoutePreset) => void;
  dispose: () => void;
}

const LANE_XS = [-5.4, -1.9, 1.9, 5.4];

export function createHighwayWorld(maxAniso: number, route: RoutePreset): HighwayWorld {
  const root = new THREE.Group();
  const disposables: Array<{ dispose: () => void }> = [];
  const track = <T extends { dispose: () => void }>(d: T): T => {
    disposables.push(d);
    return d;
  };

  // Endless textured asphalt strip with bump map
  const roadTexBundle = createRoadTextures(maxAniso);
  const roadTex = track(roadTexBundle.map);
  const roadBump = track(roadTexBundle.bumpMap);
  const roadMat = track(
    new THREE.MeshStandardMaterial({
      map: roadTex,
      bumpMap: roadBump,
      bumpScale: 0.045,
      roughness: 0.86,
      metalness: 0.06,
    })
  );
  const roadMesh = new THREE.Mesh(track(new THREE.PlaneGeometry(16.6, 360)), roadMat);
  roadMesh.rotation.x = -Math.PI / 2;
  roadMesh.position.y = 0.01;
  roadMesh.receiveShadow = true;
  root.add(roadMesh);

  // Broad sawah / rice-field patchwork terrain
  let groundTex = createGroundFieldTexture(maxAniso, route.groundColor);
  const groundMat = track(new THREE.MeshStandardMaterial({ map: groundTex, roughness: 0.96, metalness: 0 }));
  const groundMesh = new THREE.Mesh(track(new THREE.PlaneGeometry(540, 440)), groundMat);
  groundMesh.rotation.x = -Math.PI / 2;
  groundMesh.position.y = -0.04;
  groundMesh.receiveShadow = true;
  root.add(groundMesh);

  // Center reflector road studs (mata kucing) so Oleng across lanes stays smooth & unobstructed!
  const studCount = 44;
  const studGeo = track(new THREE.BoxGeometry(0.18, 0.055, 0.24));
  const studMat = track(
    new THREE.MeshStandardMaterial({ color: 0xfacc15, emissive: 0xf59e0b, emissiveIntensity: 0.45, roughness: 0.3 })
  );
  const studsInst = new THREE.InstancedMesh(studGeo, studMat, studCount);
  studsInst.frustumCulled = false;
  const studZs: number[] = [];
  for (let i = 0; i < studCount; i++) {
    studZs.push(-160 + i * 8);
  }
  root.add(studsInst);

  // Painted black-white / red-white curb shoulders + guardrails + posts
  const railMat = track(new THREE.MeshStandardMaterial({ color: 0xb0bac8, roughness: 0.4, metalness: 0.78 }));
  const postMat = track(new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.55, metalness: 0.65 }));
  const guardGeo = track(new THREE.BoxGeometry(0.18, 0.34, 360));
  const guardrails: THREE.Mesh[] = [];
  for (const side of [-1, 1]) {
    const rail = new THREE.Mesh(guardGeo, railMat);
    rail.position.set(side * 8.78, 0.72, 0);
    root.add(rail);
    guardrails.push(rail);
  }

  // Alternating curb blocks & guardrail posts along both shoulders
  const curbPerSide = 44;
  const curbCount = curbPerSide * 2;
  const curbGeo = track(new THREE.BoxGeometry(0.38, 0.2, 4.1));
  const curbMat = track(new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.78 }));
  const curbsInst = new THREE.InstancedMesh(curbGeo, curbMat, curbCount);
  curbsInst.frustumCulled = false;
  const postGeo = track(new THREE.BoxGeometry(0.14, 0.88, 0.14));
  const postsInst = new THREE.InstancedMesh(postGeo, postMat, curbCount);
  postsInst.frustumCulled = false;

  const curbData: Array<{ x: number; z: number; postX: number }> = [];
  const tmpColor = new THREE.Color();
  for (let i = 0; i < curbPerSide; i++) {
    for (let s = 0; s < 2; s++) {
      const idx = i * 2 + s;
      const side = s === 0 ? -1 : 1;
      curbData.push({
        x: side * 8.42,
        z: -165 + i * 8.2,
        postX: side * 8.85,
      });
      // Alternating white/red curb blocks typical of Indonesian highways
      tmpColor.setHex(i % 2 === 0 ? 0xe5e7eb : 0xb91c1c);
      curbsInst.setColorAt(idx, tmpColor);
    }
  }
  if (curbsInst.instanceColor) curbsInst.instanceColor.needsUpdate = true;
  root.add(curbsInst, postsInst);

  // Rounded multi-peak volcanic mountain silhouette ring
  const mountainMat = track(new THREE.MeshStandardMaterial({ color: route.mountainColor, roughness: 0.96, metalness: 0 }));
  const mountainGroup = new THREE.Group();
  const peakGeo = track(new THREE.SphereGeometry(62, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.52));
  const peakDefs: Array<[number, number, number, number]> = [
    [-145, -155, 1.35, 1.2],
    [-65, -185, 1.85, 1.65],
    [20, -175, 1.45, 1.15],
    [110, -165, 1.6, 1.45],
    [-175, -75, 1.1, 0.85],
    [175, -65, 1.15, 0.95],
  ];
  for (const [x, z, sx, sy] of peakDefs) {
    const m = new THREE.Mesh(peakGeo, mountainMat);
    m.scale.set(sx, sy, sx * 0.8);
    m.position.set(x, -4, z);
    mountainGroup.add(m);
  }
  root.add(mountainGroup);

  // ====== BROADLEAF SHADE TREES (clustered rounded canopies) ======
  const treeCount = 34;
  const trunkGeo = track(new THREE.CylinderGeometry(0.22, 0.36, 3.8, 8));
  const trunkMat = track(new THREE.MeshStandardMaterial({ color: 0x5c4028, roughness: 0.95 }));
  const canopyGeo = track(new THREE.DodecahedronGeometry(2.15, 1));
  const canopyMat = track(new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.86 }));

  const trunksInst = new THREE.InstancedMesh(trunkGeo, trunkMat, treeCount);
  const canopyInst = new THREE.InstancedMesh(canopyGeo, canopyMat, treeCount * 2);
  trunksInst.frustumCulled = false;
  canopyInst.frustumCulled = false;

  const dummy = new THREE.Object3D();
  const treeOffsets: Array<{ x: number; z: number; scale: number; yaw: number }> = [];
  for (let i = 0; i < treeCount; i++) {
    const side = i % 2 === 0 ? -1 : 1;
    const x = side * (13.5 + Math.random() * 26);
    const z = -165 + (i / treeCount) * 330 + (Math.random() - 0.5) * 9;
    const scale = 0.8 + Math.random() * 0.55;
    treeOffsets.push({ x, z, scale, yaw: Math.random() * Math.PI * 2 });

    tmpColor.setHSL(0.29 + (Math.random() - 0.5) * 0.05, 0.38, 0.25 + Math.random() * 0.14);
    canopyInst.setColorAt(i * 2, tmpColor);
    tmpColor.offsetHSL(0.015, 0.04, 0.06);
    canopyInst.setColorAt(i * 2 + 1, tmpColor);
  }
  if (canopyInst.instanceColor) canopyInst.instanceColor.needsUpdate = true;
  root.add(trunksInst, canopyInst);

  // ====== TROPICAL COCONUT PALM TREES (pohon kelapa khas jalur Indonesia!) ======
  const palmTrunkMat = track(new THREE.MeshStandardMaterial({ color: 0x7c5c3e, roughness: 0.92 }));
  const palmFrondMat = track(new THREE.MeshStandardMaterial({ color: 0x2f6f2e, roughness: 0.78, side: THREE.DoubleSide }));
  const palmCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0, 0),
    new THREE.Vector3(0.45, 3.2, 0.1),
    new THREE.Vector3(1.15, 6.2, -0.15),
    new THREE.Vector3(1.65, 8.6, 0),
  ]);
  const palmTrunkGeo = track(new THREE.TubeGeometry(palmCurve, 8, 0.2, 7, false));
  const frondGeo = track(new THREE.BoxGeometry(0.42, 0.06, 3.2));
  frondGeo.translate(0, 0, 1.55);

  const palms: THREE.Group[] = [];
  for (let i = 0; i < 16; i++) {
    const side = i % 2 === 0 ? -1 : 1;
    const p = new THREE.Group();
    const trunk = new THREE.Mesh(palmTrunkGeo, palmTrunkMat);
    p.add(trunk);
    const crown = new THREE.Group();
    crown.position.set(1.65, 8.5, 0);
    for (let f = 0; f < 7; f++) {
      const frond = new THREE.Mesh(frondGeo, palmFrondMat);
      frond.rotation.y = (f / 7) * Math.PI * 2;
      frond.rotation.x = 0.28 + (f % 2) * 0.22;
      crown.add(frond);
    }
    p.add(crown);
    const s = 0.85 + Math.random() * 0.4;
    p.scale.setScalar(s);
    p.rotation.y = side > 0 ? Math.PI * 0.85 + (Math.random() - 0.5) * 0.8 : (Math.random() - 0.5) * 0.8;
    p.position.set(side * (11.2 + Math.random() * 7.5), 0, -160 + i * 21);
    root.add(p);
    palms.push(p);
  }

  // ====== STREETLAMPS & INDONESIAN UTILITY POWER POLES ======
  const lampPoleMat = track(new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.42, metalness: 0.72 }));
  const lampBulbMat = track(
    new THREE.MeshStandardMaterial({ color: 0xfef3c7, emissive: 0xf59e0b, emissiveIntensity: route.isNight ? 3.2 : 0.15 })
  );
  const lampPosts: THREE.Group[] = [];
  for (let i = 0; i < 16; i++) {
    const side = i % 2 === 0 ? -1 : 1;
    const g = new THREE.Group();
    const pole = new THREE.Mesh(track(new THREE.CylinderGeometry(0.09, 0.13, 7.6, 8)), lampPoleMat);
    pole.position.y = 3.8;
    const arm = new THREE.Mesh(track(new THREE.BoxGeometry(2.25, 0.11, 0.11)), lampPoleMat);
    arm.position.set(-side * 1.05, 7.45, 0);
    const hood = new THREE.Mesh(track(new THREE.BoxGeometry(0.75, 0.18, 0.34)), lampPoleMat);
    hood.position.set(-side * 2.02, 7.36, 0);
    const bulb = new THREE.Mesh(track(new THREE.BoxGeometry(0.62, 0.08, 0.24)), lampBulbMat);
    bulb.position.set(-side * 2.02, 7.26, 0);
    g.add(pole, arm, hood, bulb);
    g.position.set(side * 9.5, 0, -155 + i * 21);
    root.add(g);
    lampPosts.push(g);
  }

  const powerPoleMat = track(new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.65, metalness: 0.4 }));
  const powerPoles: THREE.Group[] = [];
  for (let i = 0; i < 10; i++) {
    const g = new THREE.Group();
    const pole = new THREE.Mesh(track(new THREE.CylinderGeometry(0.11, 0.16, 9.2, 8)), powerPoleMat);
    pole.position.y = 4.6;
    const cross = new THREE.Mesh(track(new THREE.BoxGeometry(2.4, 0.12, 0.12)), powerPoleMat);
    cross.position.set(0, 8.6, 0);
    g.add(pole, cross);
    g.position.set(-10.8, 0, -155 + i * 34);
    root.add(g);
    powerPoles.push(g);
  }

  // ====== INDONESIAN RUKO & WARUNG STOREFRONTS ======
  const rukoPalette: Array<[string, string]> = [
    ['#d9d2c5', '#b91c1c'],
    ['#cbd5e1', '#1d4ed8'],
    ['#e6d5b8', '#047857'],
    ['#d1d5db', '#d97706'],
  ];
  let rukoTexList: THREE.CanvasTexture[] = [];
  const rukoMats: THREE.MeshStandardMaterial[] = [];

  function buildRukoMaterials(isNight: boolean) {
    for (const t of rukoTexList) t.dispose();
    rukoTexList = rukoPalette.map(([wall, awning]) => createBuildingFacadeTexture(maxAniso, wall, awning, isNight));
    if (rukoMats.length === 0) {
      for (const tex of rukoTexList) {
        rukoMats.push(
          track(
            new THREE.MeshStandardMaterial({
              map: tex,
              roughness: 0.78,
              emissive: isNight ? 0x3a2e14 : 0x000000,
              emissiveMap: isNight ? tex : null,
              emissiveIntensity: isNight ? 0.55 : 0,
            })
          )
        );
      }
    } else {
      rukoMats.forEach((m, i) => {
        m.map = rukoTexList[i];
        m.emissive.setHex(isNight ? 0x3a2e14 : 0x000000);
        m.emissiveMap = isNight ? rukoTexList[i] : null;
        m.emissiveIntensity = isNight ? 0.55 : 0;
        m.needsUpdate = true;
      });
    }
  }
  buildRukoMaterials(route.isNight);

  const roofTileMat = track(new THREE.MeshStandardMaterial({ color: 0x7c2d12, roughness: 0.88 }));
  const buildings: THREE.Group[] = [];
  for (let i = 0; i < 14; i++) {
    const side = i % 2 === 0 ? -1 : 1;
    const w = 6.2 + (i % 3) * 1.4;
    const h = 5.4 + (i % 4) * 1.6;
    const d = 7.2 + (i % 2) * 1.6;
    const g = new THREE.Group();
    const body = new THREE.Mesh(track(new THREE.BoxGeometry(w, h, d)), rukoMats[i % rukoMats.length]);
    body.position.y = h / 2 - 0.04;
    body.castShadow = true;
    body.receiveShadow = true;
    const roof = new THREE.Mesh(track(new THREE.ConeGeometry(Math.max(w, d) * 0.68, 1.85, 4)), roofTileMat);
    roof.rotation.y = Math.PI / 4;
    roof.position.y = h + 0.86;
    g.add(body, roof);
    g.position.set(side * (20 + (i % 3) * 4.5), 0, -155 + i * 24);
    g.rotation.y = side < 0 ? Math.PI / 2 : -Math.PI / 2;
    root.add(g);
    buildings.push(g);
  }

  // ====== OVERHEAD GREEN HIGHWAY DIRECTION SIGN GANTRY ======
  const signGantry = new THREE.Group();
  const whiteMat = track(new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.45 }));
  const dirSignTex = track(
    createSignTexture(maxAniso, '#14532d', '#f8fafc', 'JAKARTA · SEMARANG', 'SURABAYA · EXIT 420M ↑')
  );
  const dirBoard = new THREE.Mesh(
    track(new THREE.BoxGeometry(10.5, 2.25, 0.25)),
    track(new THREE.MeshStandardMaterial({ map: dirSignTex, roughness: 0.32 }))
  );
  dirBoard.position.set(0, 7.6, 0);
  const gBeam = new THREE.Mesh(track(new THREE.BoxGeometry(18.8, 0.42, 0.42)), lampPoleMat);
  gBeam.position.set(0, 6.95, 0);
  for (const side of [-1, 1]) {
    const leg = new THREE.Mesh(track(new THREE.CylinderGeometry(0.24, 0.28, 7.2, 10)), lampPoleMat);
    leg.position.set(side * 9.3, 3.6, 0);
    signGantry.add(leg);
  }
  signGantry.add(gBeam, dirBoard);
  let signZ = -65;
  signGantry.position.z = signZ;
  root.add(signGantry);

  // ====== SPECIAL LANDMARKS: SPBU, GERBANG TOL, TRAFFIC LAMP ======
  // SPBU Fuel Station
  const spbuGroup = new THREE.Group();
  const spbuTex = track(createSignTexture(maxAniso, '#b91c1c', '#fbbf24', 'SPBU EXTE', 'ISI BBM OTOMATIS'));
  const spbuCanopy = new THREE.Mesh(
    track(new THREE.BoxGeometry(7.8, 1.18, 16)),
    track(new THREE.MeshStandardMaterial({ map: spbuTex, roughness: 0.32 }))
  );
  spbuCanopy.position.set(12.6, 5.4, 0);
  const spbuPad = new THREE.Mesh(
    track(new THREE.BoxGeometry(8.2, 0.14, 16.5)),
    track(new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.7 }))
  );
  spbuPad.position.set(12.6, 0.04, 0);
  const spbuPillarGeo = track(new THREE.BoxGeometry(0.48, 5.4, 0.48));
  for (const pz of [-5.2, 5.2]) {
    const p1 = new THREE.Mesh(spbuPillarGeo, whiteMat);
    p1.position.set(9.8, 2.7, pz);
    const p2 = new THREE.Mesh(spbuPillarGeo, whiteMat);
    p2.position.set(15.2, 2.7, pz);
    spbuGroup.add(p1, p2);
  }
  const pumpMat = track(new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.38 }));
  for (const pz of [-2.4, 2.4]) {
    const island = new THREE.Mesh(track(new THREE.BoxGeometry(1.5, 0.25, 3.2)), whiteMat);
    island.position.set(12.2, 0.16, pz);
    const pump = new THREE.Mesh(track(new THREE.BoxGeometry(0.95, 1.95, 1.65)), pumpMat);
    pump.position.set(12.2, 1.12, pz);
    spbuGroup.add(island, pump);
  }
  spbuGroup.add(spbuCanopy, spbuPad);
  let spbuZ = -105;
  spbuGroup.position.z = spbuZ;
  root.add(spbuGroup);

  // Overhead Toll Gate Gantry (Gerbang Tol) with booths & barrier arms
  const tollGroup = new THREE.Group();
  const tollTex = track(createSignTexture(maxAniso, '#0f172a', '#f59e0b', 'GERBANG TOL', 'E-TOLL EXTE GANK'));
  const tollBeam = new THREE.Mesh(
    track(new THREE.BoxGeometry(19.2, 2.05, 1.45)),
    track(new THREE.MeshStandardMaterial({ map: tollTex, roughness: 0.32 }))
  );
  tollBeam.position.set(0, 6.25, 0);
  const boothMat = track(new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.42 }));
  const barMat = track(new THREE.MeshStandardMaterial({ color: 0xef4444, roughness: 0.4 }));
  for (const side of [-1, 1]) {
    const leg = new THREE.Mesh(track(new THREE.BoxGeometry(1.15, 6.8, 1.5)), whiteMat);
    leg.position.set(side * 8.9, 3.4, 0);
    const booth = new THREE.Mesh(track(new THREE.BoxGeometry(1.1, 2.4, 2.2)), boothMat);
    booth.position.set(side * 7.6, 1.2, 0);
    const barrier = new THREE.Mesh(track(new THREE.BoxGeometry(2.8, 0.12, 0.12)), barMat);
    barrier.position.set(side * 5.6, 1.25, 0.4);
    barrier.rotation.z = side * 0.48; // open raised pose
    tollGroup.add(leg, booth, barrier);
  }
  tollGroup.add(tollBeam);
  let tollZ = -205;
  tollGroup.position.z = tollZ;
  root.add(tollGroup);

  // Traffic Light Gantry (TrafficLamp)
  const tlGroup = new THREE.Group();
  const tlBeam = new THREE.Mesh(track(new THREE.BoxGeometry(18.6, 0.38, 0.38)), lampPoleMat);
  tlBeam.position.set(0, 6.8, 0);
  const tlBox = new THREE.Mesh(
    track(new THREE.BoxGeometry(1.05, 2.3, 0.52)),
    track(new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.5 }))
  );
  tlBox.position.set(2.4, 6.8, 0.3);
  const tlRed = track(new THREE.MeshStandardMaterial({ color: 0x7f1d1d, emissive: 0xef4444, emissiveIntensity: 0.1 }));
  const tlYellow = track(new THREE.MeshStandardMaterial({ color: 0x713f12, emissive: 0xf59e0b, emissiveIntensity: 0.1 }));
  const tlGreen = track(new THREE.MeshStandardMaterial({ color: 0x14532d, emissive: 0x22c55e, emissiveIntensity: 2.2 }));
  const bulbGeo = track(new THREE.CircleGeometry(0.29, 18));
  const mRed = new THREE.Mesh(bulbGeo, tlRed);
  mRed.position.set(2.4, 7.42, 0.58);
  const mYel = new THREE.Mesh(bulbGeo, tlYellow);
  mYel.position.set(2.4, 6.8, 0.58);
  const mGrn = new THREE.Mesh(bulbGeo, tlGreen);
  mGrn.position.set(2.4, 6.18, 0.58);
  for (const side of [-1, 1]) {
    const post = new THREE.Mesh(track(new THREE.BoxGeometry(0.32, 7.0, 0.32)), lampPoleMat);
    post.position.set(side * 9.0, 3.5, 0);
    tlGroup.add(post);
  }
  tlGroup.add(tlBeam, tlBox, mRed, mYel, mGrn);
  let lightZ = -148;
  tlGroup.position.z = lightZ;
  root.add(tlGroup);

  // ====== MULTI-PART SCULPTED TRAFFIC AI (BUSSID SHD BUS + MPV CARS) ======
  const traffic: TrafficVehicle[] = [];
  const busPalettes: Array<[number, number]> = [
    [0xdc2626, 0xf8fafc],
    [0x2563eb, 0xfacc15],
    [0x059669, 0xf8fafc],
    [0x7c3aed, 0xfde047],
  ];
  const carColors = [0xdc2626, 0x2563eb, 0xeab308, 0xf1f5f9, 0x10b981, 0x64748b, 0xf97316];
  const darkMat = track(new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.72 }));
  const glassBandMat = track(
    new THREE.MeshPhysicalMaterial({ color: 0x0b1628, roughness: 0.08, metalness: 0.3, clearcoat: 1.0 })
  );
  const rimSilverMat = track(new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.25, metalness: 0.85 }));
  const headGlow = track(new THREE.MeshBasicMaterial({ color: 0xfff5d6 }));
  const tailGlow = track(new THREE.MeshBasicMaterial({ color: 0xef4444 }));
  const ledAmber = track(new THREE.MeshBasicMaterial({ color: 0xfbbf24 }));

  function spawnTrafficVehicle(idx: number): TrafficVehicle {
    const isBus = idx % 3 === 0;
    const g = new THREE.Group();

    const w = isBus ? 2.42 : 1.86;
    const len = isBus ? 9.4 : 4.3;

    if (isBus) {
      const [bodyHex, stripeHex] = busPalettes[idx % busPalettes.length];
      const busMat = track(
        new THREE.MeshPhysicalMaterial({ color: bodyHex, roughness: 0.28, metalness: 0.4, clearcoat: 0.85 })
      );
      const stripeMat = track(
        new THREE.MeshPhysicalMaterial({ color: stripeHex, roughness: 0.26, metalness: 0.2, clearcoat: 0.7 })
      );

      // Lower coach hull
      const hull = new THREE.Mesh(track(new THREE.BoxGeometry(w, 1.38, len)), busMat);
      hull.position.y = 1.18;
      hull.castShadow = true;
      g.add(hull);

      // Upper panoramic glass greenhouse
      const glassHull = new THREE.Mesh(track(new THREE.BoxGeometry(w - 0.08, 1.12, len - 0.22)), glassBandMat);
      glassHull.position.y = 2.42;
      g.add(glassHull);

      // Roof cap + AC condenser pods (khas SHD Indonesia!)
      const roof = new THREE.Mesh(track(new THREE.BoxGeometry(w - 0.02, 0.34, len)), stripeMat);
      roof.position.y = 3.12;
      roof.castShadow = true;
      const acPod = new THREE.Mesh(track(new THREE.BoxGeometry(1.45, 0.28, 2.2)), stripeMat);
      acPod.position.set(0, 3.4, -0.8);
      g.add(roof, acPod);

      // Flowing side stripe & front bumper skirt
      const sideStripe = new THREE.Mesh(track(new THREE.BoxGeometry(w + 0.05, 0.28, len - 0.1)), stripeMat);
      sideStripe.position.y = 1.56;
      const frontBumper = new THREE.Mesh(track(new THREE.BoxGeometry(w + 0.06, 0.44, 0.26)), darkMat);
      frontBumper.position.set(0, 0.62, -len / 2 - 0.04);
      const destLed = new THREE.Mesh(track(new THREE.BoxGeometry(1.1, 0.16, 0.08)), ledAmber);
      destLed.position.set(0, 2.94, -len / 2 + 0.02);
      g.add(sideStripe, frontBumper, destLed);

      // Side mirrors (tanduk bus)
      for (const sx of [-1, 1]) {
        const mir = new THREE.Mesh(track(new THREE.BoxGeometry(0.16, 0.34, 0.18)), darkMat);
        mir.position.set(sx * (w / 2 + 0.16), 2.1, -len / 2 + 0.28);
        g.add(mir);
      }
    } else {
      const carMat = track(
        new THREE.MeshPhysicalMaterial({
          color: carColors[idx % carColors.length],
          roughness: 0.26,
          metalness: 0.45,
          clearcoat: 0.9,
        })
      );
      // Lower sculpted chassis body
      const lower = new THREE.Mesh(track(new THREE.BoxGeometry(w, 0.68, len)), carMat);
      lower.position.y = 0.66;
      lower.castShadow = true;
      g.add(lower);

      // Cabin upper greenhouse
      const cabin = new THREE.Mesh(track(new THREE.BoxGeometry(w * 0.84, 0.62, len * 0.54)), glassBandMat);
      cabin.position.set(0, 1.24, 0.22);
      const roof = new THREE.Mesh(track(new THREE.BoxGeometry(w * 0.8, 0.12, len * 0.48)), carMat);
      roof.position.set(0, 1.56, 0.24);
      const grille = new THREE.Mesh(track(new THREE.BoxGeometry(w * 0.58, 0.22, 0.08)), darkMat);
      grille.position.set(0, 0.58, -len / 2 - 0.02);
      g.add(cabin, roof, grille);
    }

    // Wheels with silver rims
    const whR = isBus ? 0.46 : 0.34;
    const wheelGeo = track(new THREE.CylinderGeometry(whR, whR, 0.28, 16));
    const rimGeo = track(new THREE.CylinderGeometry(whR * 0.55, whR * 0.55, 0.3, 12));
    const zPosList = isBus ? [-len * 0.33, len * 0.28] : [-len * 0.31, len * 0.31];
    for (const sx of [-1, 1]) {
      for (const sz of zPosList) {
        const wh = new THREE.Mesh(wheelGeo, darkMat);
        wh.rotation.z = Math.PI / 2;
        wh.position.set(sx * (w * 0.47), whR, sz);
        const rm = new THREE.Mesh(rimGeo, rimSilverMat);
        wh.add(rm);
        g.add(wh);
      }
    }

    // Headlights & Taillights
    for (const sx of [-1, 1]) {
      const hl = new THREE.Mesh(track(new THREE.BoxGeometry(isBus ? 0.42 : 0.32, 0.16, 0.06)), headGlow);
      hl.position.set(sx * (w * 0.33), isBus ? 0.86 : 0.72, -len / 2 - 0.04);
      const tl = new THREE.Mesh(track(new THREE.BoxGeometry(isBus ? 0.42 : 0.34, 0.16, 0.06)), tailGlow);
      tl.position.set(sx * (w * 0.33), isBus ? 0.88 : 0.72, len / 2 + 0.04);
      g.add(hl, tl);
    }

    const laneIdx = idx % LANE_XS.length;
    const laneX = LANE_XS[laneIdx];
    const oncoming = laneX < 0;
    if (oncoming) g.rotation.y = Math.PI;
    g.position.set(laneX, 0, -28 - idx * 29);
    root.add(g);

    return {
      group: g,
      laneX,
      speed: oncoming ? -(14 + (idx % 4) * 3) : 11 + (idx % 4) * 3.5,
      length: len,
      width: w,
      honked: false,
      isBusOrTruck: isBus,
    };
  }

  for (let i = 0; i < 10; i++) {
    traffic.push(spawnTrafficVehicle(i));
  }

  function setTheme(r: RoutePreset) {
    groundTex.dispose();
    groundTex = createGroundFieldTexture(maxAniso, r.groundColor);
    groundMat.map = groundTex;
    groundMat.needsUpdate = true;
    mountainMat.color.set(r.mountainColor);
    lampBulbMat.emissiveIntensity = r.isNight ? 3.4 : 0.15;
    studMat.emissiveIntensity = r.isNight ? 1.8 : 0.4;
    buildRukoMaterials(r.isNight);
  }

  function update(opts: {
    dt: number;
    time: number;
    playerZ: number;
    playerSpeed: number;
    isNight: boolean;
    lightState: 'HIJAU' | 'KUNING' | 'MERAH';
  }) {
    // Keep endless highway surfaces centered around player Z
    roadMesh.position.z = opts.playerZ - 65;
    groundMesh.position.z = opts.playerZ - 65;
    mountainGroup.position.z = opts.playerZ - 65;
    for (const r of guardrails) {
      r.position.z = opts.playerZ - 65;
    }
    roadTex.offset.y = -opts.playerZ * 0.061;
    groundTex.offset.y = -opts.playerZ * 0.036;

    // Recycle center reflector studs (mata kucing)
    for (let i = 0; i < studCount; i++) {
      if (studZs[i] > opts.playerZ + 40) studZs[i] -= studCount * 8;
      if (studZs[i] < opts.playerZ - 312) studZs[i] += studCount * 8;
      dummy.position.set(0, 0.03, studZs[i]);
      dummy.scale.setScalar(1);
      dummy.rotation.set(0, 0, 0);
      dummy.updateMatrix();
      studsInst.setMatrixAt(i, dummy.matrix);
    }
    studsInst.instanceMatrix.needsUpdate = true;

    // Recycle curb blocks & guardrail posts
    for (let i = 0; i < curbCount; i++) {
      const c = curbData[i];
      if (c.z > opts.playerZ + 45) c.z -= curbPerSide * 8.2;
      if (c.z < opts.playerZ - 315) c.z += curbPerSide * 8.2;
      dummy.position.set(c.x, 0.1, c.z);
      dummy.scale.setScalar(1);
      dummy.rotation.set(0, 0, 0);
      dummy.updateMatrix();
      curbsInst.setMatrixAt(i, dummy.matrix);

      dummy.position.set(c.postX, 0.44, c.z);
      dummy.updateMatrix();
      postsInst.setMatrixAt(i, dummy.matrix);
    }
    curbsInst.instanceMatrix.needsUpdate = true;
    postsInst.instanceMatrix.needsUpdate = true;

    // Recycle broadleaf shade trees
    for (let i = 0; i < treeCount; i++) {
      const t = treeOffsets[i];
      if (t.z > opts.playerZ + 45) t.z -= 330;
      if (t.z < opts.playerZ - 285) t.z += 330;
      dummy.position.set(t.x, 1.9 * t.scale, t.z);
      dummy.scale.setScalar(t.scale);
      dummy.rotation.set(0, t.yaw, 0);
      dummy.updateMatrix();
      trunksInst.setMatrixAt(i, dummy.matrix);

      dummy.position.set(t.x, 4.9 * t.scale, t.z);
      dummy.scale.set(t.scale * 1.08, t.scale * 0.88, t.scale * 1.08);
      dummy.updateMatrix();
      canopyInst.setMatrixAt(i * 2, dummy.matrix);

      dummy.position.set(t.x + 0.85 * t.scale, 5.75 * t.scale, t.z - 0.55 * t.scale);
      dummy.scale.set(t.scale * 0.72, t.scale * 0.7, t.scale * 0.72);
      dummy.updateMatrix();
      canopyInst.setMatrixAt(i * 2 + 1, dummy.matrix);
    }
    trunksInst.instanceMatrix.needsUpdate = true;
    canopyInst.instanceMatrix.needsUpdate = true;

    // Recycle tropical coconut palms
    for (const p of palms) {
      if (p.position.z > opts.playerZ + 45) p.position.z -= 336;
      if (p.position.z < opts.playerZ - 291) p.position.z += 336;
    }

    // Recycle streetlamps & utility poles
    for (const lp of lampPosts) {
      if (lp.position.z > opts.playerZ + 42) lp.position.z -= 336;
      if (lp.position.z < opts.playerZ - 294) lp.position.z += 336;
    }
    for (const pp of powerPoles) {
      if (pp.position.z > opts.playerZ + 45) pp.position.z -= 340;
      if (pp.position.z < opts.playerZ - 295) pp.position.z += 340;
    }

    // Recycle ruko buildings
    for (const b of buildings) {
      if (b.position.z > opts.playerZ + 45) b.position.z -= 336;
      if (b.position.z < opts.playerZ - 291) b.position.z += 336;
    }

    // Recycle landmarks
    if (signZ > opts.playerZ + 45) {
      signZ -= 310;
      signGantry.position.z = signZ;
    }
    if (spbuZ > opts.playerZ + 45) {
      spbuZ -= 295;
      spbuGroup.position.z = spbuZ;
    }
    if (tollZ > opts.playerZ + 45) {
      tollZ -= 360;
      tollGroup.position.z = tollZ;
    }
    if (lightZ > opts.playerZ + 45) {
      lightZ -= 265;
      tlGroup.position.z = lightZ;
    }

    // Traffic light visuals
    tlRed.emissiveIntensity = opts.lightState === 'MERAH' ? 3.2 : 0.08;
    tlYellow.emissiveIntensity = opts.lightState === 'KUNING' ? 3.0 : 0.08;
    tlGreen.emissiveIntensity = opts.lightState === 'HIJAU' ? 3.0 : 0.08;

    // Update AI vehicles
    for (const v of traffic) {
      v.group.position.z -= v.speed * opts.dt;
      if (v.group.position.z > opts.playerZ + 55) {
        v.group.position.z = opts.playerZ - 220 - Math.random() * 85;
        v.honked = false;
      } else if (v.group.position.z < opts.playerZ - 315) {
        v.group.position.z = opts.playerZ + 45 + Math.random() * 35;
        v.honked = false;
      }
    }
  }

  return {
    root,
    roadMesh,
    roadTex,
    get spbuZ() {
      return spbuZ;
    },
    get tollZ() {
      return tollZ;
    },
    get lightZ() {
      return lightZ;
    },
    traffic,
    trafficLightMat: { red: tlRed, yellow: tlYellow, green: tlGreen },
    update,
    setTheme,
    dispose: () => {
      for (const d of disposables) d.dispose();
      groundTex.dispose();
      for (const t of rukoTexList) t.dispose();
    },
  };
}
