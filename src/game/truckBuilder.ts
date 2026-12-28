import * as THREE from 'three';
import { getLiveryById, getVelgById } from './catalog';
import {
  createContactShadowTexture,
  createLiverySideTexture,
  createPlateTexture,
  createRearDoorTexture,
  createSignTexture,
  createSmokePuffTexture,
  createTireTreadBump,
} from './textures';
import { TruckConfig } from './types';

export interface TruckHandle {
  root: THREE.Group;
  bodyGroup: THREE.Group;
  frontWheels: THREE.Group[];
  rearWheels: THREE.Mesh[];
  steeringWheel: THREE.Group;
  doorLeft: THREE.Group;
  doorRight: THREE.Group;
  rebuild: (config: TruckConfig) => void;
  updateVisuals: (opts: {
    dt: number;
    time: number;
    steerRad: number;
    wheelSpinDelta: number;
    rollRad: number;
    pitchRad: number;
    lightsOn: boolean;
    braking: boolean;
    reversing: boolean;
    stroboOn: boolean;
    doorOpen: boolean;
    teloletActive: boolean;
    engineOn: boolean;
    throttleActive: boolean;
  }) => void;
  setBodyVisible: (visible: boolean) => void;
  dispose: () => void;
}

interface SmokePuff {
  sprite: THREE.Sprite;
  age: number;
  maxAge: number;
  vx: number;
  vy: number;
  vz: number;
}

export function createTruckBuilder(maxAniso: number, initialConfig: TruckConfig): TruckHandle {
  const root = new THREE.Group();
  const bodyGroup = new THREE.Group();
  const wheelsGroup = new THREE.Group();
  root.add(bodyGroup);
  root.add(wheelsGroup);

  const shadowTex = createContactShadowTexture();
  const shadowPlane = new THREE.Mesh(
    new THREE.PlaneGeometry(4.4, 9.5),
    new THREE.MeshBasicMaterial({
      map: shadowTex,
      transparent: true,
      depthWrite: false,
      opacity: 0.68,
    })
  );
  shadowPlane.rotation.x = -Math.PI / 2;
  shadowPlane.position.y = 0.025;
  root.add(shadowPlane);

  const smokeTex = createSmokePuffTexture();
  const smokeGroup = new THREE.Group();
  root.add(smokeGroup);
  const smokePuffs: SmokePuff[] = [];
  for (let i = 0; i < 12; i++) {
    const sm = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: smokeTex,
        transparent: true,
        opacity: 0,
        depthWrite: false,
      })
    );
    sm.visible = false;
    smokeGroup.add(sm);
    smokePuffs.push({ sprite: sm, age: 99, maxAge: 1.1, vx: 0, vy: 1.4, vz: 0.8 });
  }
  let smokeSpawnAccum = 0;

  const frontWheels: THREE.Group[] = [];
  const rearWheels: THREE.Mesh[] = [];
  const steeringWheel = new THREE.Group();
  const doorLeft = new THREE.Group();
  const doorRight = new THREE.Group();

  let currentStroboType = initialConfig.strobo;
  let stroboBulbs: THREE.MeshStandardMaterial[] = [];
  let headlightMats: THREE.MeshStandardMaterial[] = [];
  let brakeMats: THREE.MeshStandardMaterial[] = [];
  let reverseMats: THREE.MeshStandardMaterial[] = [];
  let turnSignalMats: THREE.MeshStandardMaterial[] = [];
  let headlightBeams: THREE.SpotLight[] = [];
  let beamCones: THREE.Mesh[] = [];
  let hornGroup: THREE.Group | null = null;
  let wiperL: THREE.Group | null = null;
  let wiperR: THREE.Group | null = null;
  let doorAngle = 0;

  let disposables: Array<{ dispose: () => void }> = [];
  const track = <T extends { dispose: () => void }>(item: T): T => {
    disposables.push(item);
    return item;
  };

  function clearGroup(grp: THREE.Group) {
    while (grp.children.length > 0) {
      grp.remove(grp.children[0]);
    }
  }

  function createBeveledCabGeometry(): THREE.ExtrudeGeometry {
    // Authentic Indonesian Mitsubishi Fuso Canter / Packcntr forward-control side profile
    // Drawn in XY plane where X = forward(-)/rear(+) Z offset, Y = vertical height
    const shape = new THREE.Shape();
    shape.moveTo(-0.98, 0.0); // front bottom corner
    shape.lineTo(0.95, 0.0); // rear bottom corner
    shape.lineTo(0.95, 1.98); // rear vertical wall
    shape.quadraticCurveTo(0.95, 2.12, 0.78, 2.12); // rear roof curve
    shape.lineTo(-0.46, 2.12); // flat roof
    shape.quadraticCurveTo(-0.68, 2.12, -0.78, 1.88); // curved windshield brow
    shape.lineTo(-0.98, 1.05); // sloped windshield pillar line
    shape.quadraticCurveTo(-1.04, 0.85, -1.04, 0.14); // rounded nose face
    shape.quadraticCurveTo(-1.04, 0.0, -0.92, 0.0); // bottom chin curve

    const geo = new THREE.ExtrudeGeometry(shape, {
      steps: 1,
      depth: 2.08,
      bevelEnabled: true,
      bevelThickness: 0.09,
      bevelSize: 0.08,
      bevelSegments: 4,
    });
    // Center along width and orient so X = width, Y = up, Z = forward(-)/rear(+)
    geo.translate(0, 0, -1.04);
    geo.rotateY(Math.PI / 2);
    geo.computeVertexNormals();
    return geo;
  }

  function buildSculptedWheel(
    radius: number,
    width: number,
    rimMat: THREE.Material,
    tireMat: THREE.Material,
    side = 1,
    isRearDual = false
  ): THREE.Mesh {
    const tireMesh = new THREE.Mesh(
      track(new THREE.CylinderGeometry(radius, radius, width, 32)),
      tireMat
    );
    tireMesh.rotation.z = Math.PI / 2;
    tireMesh.castShadow = true;
    tireMesh.receiveShadow = true;

    // Rounded rubber sidewall shoulders
    const swGeo = track(new THREE.TorusGeometry(radius * 0.78, width * 0.34, 10, 28));
    for (const yOff of [-width * 0.24, width * 0.24]) {
      const sw = new THREE.Mesh(swGeo, tireMat);
      sw.rotation.x = Math.PI / 2;
      sw.position.y = yOff;
      tireMesh.add(sw);
    }

    // Deep-dish rim barrel
    const rimRadius = radius * 0.56;
    const rim = new THREE.Mesh(
      track(new THREE.CylinderGeometry(rimRadius, rimRadius * 0.94, width + 0.06, 24)),
      rimMat
    );
    tireMesh.add(rim);

    // Center hub + protruding axle cap
    const hub = new THREE.Mesh(
      track(new THREE.CylinderGeometry(rimRadius * 0.36, rimRadius * 0.44, width + 0.14, 16)),
      rimMat
    );
    tireMesh.add(hub);

    // Chrome lug nuts
    const boltMat = track(new THREE.MeshStandardMaterial({ color: 0x0f172a, metalness: 0.9, roughness: 0.25 }));
    const boltGeo = track(new THREE.CylinderGeometry(0.036, 0.036, width + 0.1, 6));
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      const bolt = new THREE.Mesh(boltGeo, boltMat);
      bolt.position.set(Math.cos(a) * rimRadius * 0.66, 0, Math.sin(a) * rimRadius * 0.66);
      tireMesh.add(bolt);
    }

    if (isRearDual) {
      const inner = new THREE.Mesh(
        track(new THREE.CylinderGeometry(radius, radius, width * 0.94, 24)),
        tireMat
      );
      inner.position.y = width * 1.12 * side;
      inner.castShadow = true;
      tireMesh.add(inner);
    }

    return tireMesh;
  }

  function rebuild(config: TruckConfig) {
    for (const d of disposables) d.dispose();
    disposables = [];
    clearGroup(bodyGroup);
    clearGroup(wheelsGroup);
    clearGroup(steeringWheel);
    clearGroup(doorLeft);
    clearGroup(doorRight);
    frontWheels.length = 0;
    rearWheels.length = 0;
    stroboBulbs = [];
    headlightMats = [];
    brakeMats = [];
    reverseMats = [];
    turnSignalMats = [];
    headlightBeams = [];
    beamCones = [];
    currentStroboType = config.strobo;

    const livery = getLiveryById(config.livery);
    const velg = getVelgById(config.velg);

    const cabPaintMat = track(
      new THREE.MeshPhysicalMaterial({
        color: livery.cabColor,
        metalness: config.livery === 'hitam_doff' ? 0.3 : 0.55,
        roughness: config.livery === 'hitam_doff' ? 0.54 : 0.2,
        clearcoat: config.livery === 'hitam_doff' ? 0.18 : 1.0,
        clearcoatRoughness: 0.1,
      })
    );

    const bodyPaintMat = track(
      new THREE.MeshPhysicalMaterial({
        color: livery.bodyColor,
        metalness: 0.35,
        roughness: 0.34,
        clearcoat: 0.65,
        clearcoatRoughness: 0.22,
      })
    );

    const sideTex = track(
      createLiverySideTexture(maxAniso, {
        bodyColor: livery.bodyColor,
        stripeColor: livery.stripeColor,
        textColor: livery.textColor,
        tagText: livery.tagText,
        label: livery.name,
        isWoodBak: config.chassis === 'bak_terpal',
      })
    );
    const sideLiveryMat = track(
      new THREE.MeshPhysicalMaterial({
        map: sideTex,
        roughness: 0.28,
        metalness: 0.24,
        clearcoat: 0.55,
        clearcoatRoughness: 0.2,
      })
    );

    const rearDoorTex = track(
      createRearDoorTexture(maxAniso, livery.bodyColor, livery.stripeColor, livery.textColor)
    );
    const rearDoorMat = track(
      new THREE.MeshPhysicalMaterial({
        map: rearDoorTex,
        roughness: 0.32,
        metalness: 0.2,
        clearcoat: 0.45,
      })
    );

    const plateTex = track(createPlateTexture(maxAniso, 'B 9412 EXT'));
    const plateMat = track(new THREE.MeshStandardMaterial({ map: plateTex, roughness: 0.35, metalness: 0.2 }));

    const chassisMat = track(new THREE.MeshStandardMaterial({ color: 0x171b23, roughness: 0.68, metalness: 0.55 }));
    const chromeMat = track(new THREE.MeshStandardMaterial({ color: 0xe5edf5, roughness: 0.11, metalness: 0.98 }));
    const accentMat = track(
      new THREE.MeshPhysicalMaterial({
        color: livery.stripeColor,
        roughness: 0.24,
        metalness: 0.45,
        clearcoat: 0.8,
      })
    );
    const glassMat = track(
      new THREE.MeshPhysicalMaterial({
        color: 0x071320,
        metalness: 0.15,
        roughness: 0.05,
        clearcoat: 1.0,
        transparent: true,
        opacity: 0.62,
      })
    );
    const tireBump = track(createTireTreadBump(maxAniso));
    const tireMat = track(
      new THREE.MeshStandardMaterial({
        color: 0x1a1d24,
        bumpMap: tireBump,
        bumpScale: 0.025,
        roughness: 0.88,
        metalness: 0.06,
      })
    );
    const rimMat = track(
      new THREE.MeshStandardMaterial({
        color: velg.rimColor,
        roughness: velg.roughness,
        metalness: velg.metalness,
      })
    );
    const woodMat = track(new THREE.MeshStandardMaterial({ color: 0x6b3e22, roughness: 0.85, metalness: 0.04 }));
    const markerAmberMat = track(
      new THREE.MeshStandardMaterial({ color: 0xf59e0b, emissive: 0xf59e0b, emissiveIntensity: 1.6, roughness: 0.2 })
    );
    turnSignalMats.push(markerAmberMat);

    // ====== 1. HEAVY LADDER CHASSIS + UNDERBODY DETAIL ======
    const railGeo = track(new THREE.BoxGeometry(0.18, 0.28, 7.6));
    for (const side of [-1, 1]) {
      const rail = new THREE.Mesh(railGeo, chassisMat);
      rail.position.set(side * 0.56, 0.78, 0.2);
      rail.castShadow = true;
      bodyGroup.add(rail);
    }

    // Axles & differential housing
    const rearAxle = new THREE.Mesh(track(new THREE.CylinderGeometry(0.09, 0.09, 2.2, 12)), chassisMat);
    rearAxle.rotation.z = Math.PI / 2;
    rearAxle.position.set(0, 0.54, 2.05);
    const diff = new THREE.Mesh(track(new THREE.SphereGeometry(0.24, 14, 12)), chassisMat);
    diff.position.set(0, 0.54, 2.05);
    bodyGroup.add(rearAxle, diff);

    // Chrome Cylindrical Fuel Tank (left) & Air Reservoirs (right)
    const tank = new THREE.Mesh(track(new THREE.CylinderGeometry(0.26, 0.26, 1.38, 18)), chromeMat);
    tank.rotation.x = Math.PI / 2;
    tank.position.set(-0.96, 0.76, 0.65);
    tank.castShadow = true;
    bodyGroup.add(tank);

    const airTank = new THREE.Mesh(track(new THREE.CylinderGeometry(0.16, 0.16, 0.9, 14)), chassisMat);
    airTank.rotation.x = Math.PI / 2;
    airTank.position.set(0.95, 0.74, 0.55);
    bodyGroup.add(airTank);

    // Sculpted side safety guards (pengaman samping)
    for (const side of [-1, 1]) {
      for (let i = 0; i < 2; i++) {
        const g = new THREE.Mesh(track(new THREE.BoxGeometry(0.08, 0.13, 2.65)), i === 0 ? accentMat : chromeMat);
        g.position.set(side * 1.15, 0.58 + i * 0.2, 0.48);
        bodyGroup.add(g);
      }
      // Side orange marker lamps
      for (const mz of [-0.6, 0.5, 1.6, 3.2]) {
        const ml = new THREE.Mesh(track(new THREE.BoxGeometry(0.05, 0.08, 0.14)), markerAmberMat);
        ml.position.set(side * 1.22, 1.0, mz);
        bodyGroup.add(ml);
      }
    }

    // Tall Chrome Exhaust Stack with bent tip
    const exhaust = new THREE.Mesh(track(new THREE.CylinderGeometry(0.068, 0.068, 2.38, 14)), chromeMat);
    exhaust.position.set(-1.14, 2.02, -1.48);
    exhaust.castShadow = true;
    const tip = new THREE.Mesh(track(new THREE.CylinderGeometry(0.068, 0.068, 0.34, 14)), chromeMat);
    tip.position.set(-1.21, 3.24, -1.42);
    tip.rotation.z = 0.42;
    bodyGroup.add(exhaust, tip);

    // Rear mudflaps (kepet oleng panjang khas Canter!)
    for (const side of [-1, 1]) {
      const flap = new THREE.Mesh(track(new THREE.BoxGeometry(0.58, 0.56, 0.04)), accentMat);
      flap.position.set(side * 0.94, 0.44, 3.68);
      const flapStrip = new THREE.Mesh(track(new THREE.BoxGeometry(0.58, 0.12, 0.05)), chromeMat);
      flapStrip.position.set(side * 0.94, 0.22, 3.69);
      bodyGroup.add(flap, flapStrip);
    }

    // ====== 2. SCULPTED BEVELED CAB (PACKCNTR / CANTER) ======
    const cabZ = -2.52;
    const cabGeo = track(createBeveledCabGeometry());
    const cabBody = new THREE.Mesh(cabGeo, cabPaintMat);
    cabBody.position.set(0, 0.96, cabZ);
    cabBody.castShadow = true;
    cabBody.receiveShadow = true;
    bodyGroup.add(cabBody);

    // Sculpted wheel arch fenders over front tires
    const fenderGeo = track(new THREE.CylinderGeometry(0.66, 0.66, 0.42, 20, 1, false, 0, Math.PI));
    for (const side of [-1, 1]) {
      const fender = new THREE.Mesh(fenderGeo, chassisMat);
      fender.rotation.z = Math.PI / 2;
      fender.rotation.x = -Math.PI / 2;
      fender.position.set(side * 1.04, 0.56, -2.25);
      bodyGroup.add(fender);

      // Door seam & chrome handle
      const handle = new THREE.Mesh(track(new THREE.BoxGeometry(0.06, 0.08, 0.24)), chromeMat);
      handle.position.set(side * 1.14, 1.82, cabZ + 0.18);
      bodyGroup.add(handle);

      // Side cab window recessed frame
      const swFrame = new THREE.Mesh(track(new THREE.BoxGeometry(0.08, 0.72, 1.05)), chassisMat);
      swFrame.position.set(side * 1.11, 2.38, cabZ - 0.18);
      const swGlass = new THREE.Mesh(track(new THREE.BoxGeometry(0.09, 0.62, 0.94)), glassMat);
      swGlass.position.set(side * 1.115, 2.38, cabZ - 0.18);
      bodyGroup.add(swFrame, swGlass);

      // Step footbar under door
      const step = new THREE.Mesh(track(new THREE.BoxGeometry(0.2, 0.08, 0.68)), chromeMat);
      step.position.set(side * 1.1, 0.76, cabZ - 0.18);
      bodyGroup.add(step);
    }

    // Sloped Panoramic Windshield + Rubber Frame
    const wsFrame = new THREE.Mesh(track(new THREE.BoxGeometry(2.1, 0.88, 0.09)), chassisMat);
    wsFrame.position.set(0, 2.42, cabZ - 0.94);
    wsFrame.rotation.x = 0.23;
    const windshield = new THREE.Mesh(track(new THREE.BoxGeometry(1.96, 0.76, 0.11)), glassMat);
    windshield.position.set(0, 2.42, cabZ - 0.945);
    windshield.rotation.x = 0.23;
    bodyGroup.add(wsFrame, windshield);

    // Twin moving wiper blades
    wiperL = new THREE.Group();
    wiperL.position.set(-0.48, 2.04, cabZ - 1.07);
    const wlBlade = new THREE.Mesh(track(new THREE.BoxGeometry(0.03, 0.56, 0.03)), chassisMat);
    wlBlade.position.set(0, 0.24, 0);
    wiperL.add(wlBlade);
    wiperR = new THREE.Group();
    wiperR.position.set(0.32, 2.04, cabZ - 1.07);
    const wrBlade = new THREE.Mesh(track(new THREE.BoxGeometry(0.03, 0.56, 0.03)), chassisMat);
    wrBlade.position.set(0, 0.24, 0);
    wiperR.add(wrBlade);
    bodyGroup.add(wiperL, wiperR);

    // Curved Sun Visor Banner (Topi Kaca EXTE GANK)
    const visorTex = track(createSignTexture(maxAniso, '#0b0f17', livery.stripeColor, 'EXTE GANK', 'TRUK SIMULATOR V4'));
    const visor = new THREE.Mesh(
      track(new THREE.BoxGeometry(2.26, 0.28, 0.22)),
      track(new THREE.MeshStandardMaterial({ map: visorTex, roughness: 0.28, metalness: 0.22 }))
    );
    visor.position.set(0, 2.98, cabZ - 0.88);
    visor.rotation.x = 0.24;
    visor.castShadow = true;
    bodyGroup.add(visor);

    // Dual-arm Side Mirrors (spion tanduk chrome)
    for (const side of [-1, 1]) {
      const upperArm = new THREE.Mesh(track(new THREE.CylinderGeometry(0.022, 0.022, 0.38, 8)), chromeMat);
      upperArm.rotation.z = Math.PI / 2;
      upperArm.position.set(side * 1.24, 2.66, cabZ - 0.72);
      const lowerArm = new THREE.Mesh(track(new THREE.CylinderGeometry(0.022, 0.022, 0.36, 8)), chromeMat);
      lowerArm.rotation.z = Math.PI / 2;
      lowerArm.position.set(side * 1.24, 2.18, cabZ - 0.72);
      const housing = new THREE.Mesh(track(new THREE.BoxGeometry(0.14, 0.44, 0.16)), chassisMat);
      housing.position.set(side * 1.42, 2.42, cabZ - 0.72);
      const mirrorGlass = new THREE.Mesh(
        track(new THREE.PlaneGeometry(0.11, 0.36)),
        track(new THREE.MeshStandardMaterial({ color: 0xcbd5e1, metalness: 0.99, roughness: 0.04 }))
      );
      mirrorGlass.position.set(side * 1.42, 2.42, cabZ - 0.635);
      bodyGroup.add(upperArm, lowerArm, housing, mirrorGlass);
    }

    // Front Chrome Grille + Emblem + License Plate
    const grille = new THREE.Mesh(track(new THREE.BoxGeometry(1.48, 0.46, 0.1)), chassisMat);
    grille.position.set(0, 1.5, cabZ - 1.09);
    bodyGroup.add(grille);
    for (let i = -1; i <= 1; i++) {
      const slat = new THREE.Mesh(track(new THREE.BoxGeometry(1.38, 0.055, 0.12)), chromeMat);
      slat.position.set(0, 1.5 + i * 0.13, cabZ - 1.095);
      bodyGroup.add(slat);
    }
    const frontPlate = new THREE.Mesh(track(new THREE.PlaneGeometry(0.56, 0.19)), plateMat);
    frontPlate.rotation.y = Math.PI;
    frontPlate.position.set(0, 1.12, cabZ - 1.145);
    bodyGroup.add(frontPlate);

    // Dual Projector Headlights & Corner Turn Signals
    const hlMat = track(
      new THREE.MeshStandardMaterial({
        color: 0xffffff,
        emissive: 0xfff3c8,
        emissiveIntensity: 0.85,
        roughness: 0.08,
      })
    );
    headlightMats.push(hlMat);
    for (const side of [-1, 1]) {
      const bezel = new THREE.Mesh(track(new THREE.BoxGeometry(0.42, 0.25, 0.12)), chassisMat);
      bezel.position.set(side * 0.84, 1.36, cabZ - 1.08);
      const lens = new THREE.Mesh(track(new THREE.BoxGeometry(0.32, 0.17, 0.14)), hlMat);
      lens.position.set(side * 0.82, 1.36, cabZ - 1.085);
      const signal = new THREE.Mesh(track(new THREE.BoxGeometry(0.11, 0.17, 0.14)), markerAmberMat);
      signal.position.set(side * 1.04, 1.36, cabZ - 1.07);
      bodyGroup.add(bezel, lens, signal);

      const spot = new THREE.SpotLight(0xfff1d6, 0, 62, Math.PI / 5.6, 0.45, 1.35);
      spot.position.set(side * 0.78, 1.36, cabZ - 1.15);
      spot.target.position.set(side * 0.52, 0.18, cabZ - 28);
      bodyGroup.add(spot, spot.target);
      headlightBeams.push(spot);

      const cone = new THREE.Mesh(
        track(new THREE.ConeGeometry(2.3, 15.5, 16, 1, true)),
        track(
          new THREE.MeshBasicMaterial({
            color: 0xfff2cc,
            transparent: true,
            opacity: 0.08,
            depthWrite: false,
            side: THREE.DoubleSide,
          })
        )
      );
      cone.rotation.x = Math.PI / 2;
      cone.position.set(side * 0.78, 1.08, cabZ - 8.85);
      cone.visible = false;
      bodyGroup.add(cone);
      beamCones.push(cone);
    }

    // ====== 3. INTERIOR CABIN (DASH, SEATS, STEERING WHEEL) ======
    const dash = new THREE.Mesh(track(new THREE.BoxGeometry(1.98, 0.44, 0.54)), chassisMat);
    dash.position.set(0, 1.88, cabZ - 0.52);
    bodyGroup.add(dash);
    const gaugeGlow = new THREE.Mesh(
      track(new THREE.PlaneGeometry(0.46, 0.16)),
      track(new THREE.MeshBasicMaterial({ color: 0xf59e0b }))
    );
    gaugeGlow.position.set(0.48, 2.02, cabZ - 0.24);
    bodyGroup.add(gaugeGlow);

    // Indonesian Right-hand drive steering wheel
    steeringWheel.position.set(0.48, 2.04, cabZ - 0.14);
    steeringWheel.rotation.x = -0.36;
    steeringWheel.add(new THREE.Mesh(track(new THREE.TorusGeometry(0.22, 0.028, 10, 26)), chassisMat));
    steeringWheel.add(new THREE.Mesh(track(new THREE.BoxGeometry(0.42, 0.04, 0.03)), chromeMat));
    const swV = new THREE.Mesh(track(new THREE.BoxGeometry(0.04, 0.22, 0.03)), chromeMat);
    swV.position.y = -0.11;
    steeringWheel.add(swV);
    bodyGroup.add(steeringWheel);

    // Driver & helper seats
    const seatMat = track(new THREE.MeshStandardMaterial({ color: 0x374151, roughness: 0.85 }));
    for (const sx of [-0.48, 0.48]) {
      const backrest = new THREE.Mesh(track(new THREE.BoxGeometry(0.46, 0.68, 0.12)), seatMat);
      backrest.position.set(sx, 1.98, cabZ + 0.45);
      bodyGroup.add(backrest);
    }

    // ====== 4. TELOLET BASURI 6-CORONG ON ROOF ======
    hornGroup = new THREE.Group();
    hornGroup.position.set(0, 3.16, cabZ - 0.08);
    for (let i = 0; i < 6; i++) {
      const len = 0.46 + (i % 3) * 0.16;
      const horn = new THREE.Mesh(track(new THREE.CylinderGeometry(0.06, 0.026, len, 12)), chromeMat);
      horn.rotation.x = Math.PI / 2;
      horn.position.set((i - 2.5) * 0.24, 0.06, -0.22 + len * 0.18);
      hornGroup.add(horn);
    }
    bodyGroup.add(hornGroup);

    // ====== 5. ROOF STROBO LIGHTBAR ======
    if (config.strobo !== 'off') {
      const barBase = new THREE.Mesh(track(new THREE.BoxGeometry(1.82, 0.1, 0.24)), chassisMat);
      barBase.position.set(0, 3.22, cabZ - 0.56);
      bodyGroup.add(barBase);
      const count = 8;
      for (let i = 0; i < count; i++) {
        const mat = track(
          new THREE.MeshStandardMaterial({
            color: 0xffffff,
            emissive: 0x3b82f6,
            emissiveIntensity: 0.5,
            roughness: 0.16,
          })
        );
        stroboBulbs.push(mat);
        const bulb = new THREE.Mesh(track(new THREE.BoxGeometry(0.19, 0.13, 0.26)), mat);
        bulb.position.set((i - (count - 1) / 2) * 0.215, 3.26, cabZ - 0.56);
        bodyGroup.add(bulb);
      }
    }

    // ====== 6. SCULPTED FRONT BUMPER ======
    const fZ = cabZ - 1.12;
    if (config.frontBumper === 'standar') {
      const b = new THREE.Mesh(track(new THREE.BoxGeometry(2.36, 0.28, 0.26)), chassisMat);
      b.position.set(0, 0.84, fZ);
      bodyGroup.add(b);
    } else if (config.frontBumper === 'patriot') {
      const b = new THREE.Mesh(track(new THREE.BoxGeometry(2.44, 0.46, 0.36)), accentMat);
      b.position.set(0, 0.72, fZ - 0.08);
      b.castShadow = true;
      const lip = new THREE.Mesh(track(new THREE.BoxGeometry(2.48, 0.14, 0.4)), chassisMat);
      lip.position.set(0, 0.46, fZ - 0.11);
      bodyGroup.add(b, lip);
      for (const side of [-1, 1]) {
        const fog = new THREE.Mesh(track(new THREE.CylinderGeometry(0.085, 0.085, 0.09, 14)), hlMat);
        fog.rotation.x = Math.PI / 2;
        fog.position.set(side * 0.86, 0.7, fZ - 0.27);
        bodyGroup.add(fog);
      }
    } else if (config.frontBumper === 'jetbus') {
      const b = new THREE.Mesh(track(new THREE.BoxGeometry(2.48, 0.54, 0.4)), cabPaintMat);
      b.position.set(0, 0.74, fZ - 0.1);
      b.castShadow = true;
      const scoop = new THREE.Mesh(track(new THREE.BoxGeometry(1.52, 0.26, 0.14)), chassisMat);
      scoop.position.set(0, 0.68, fZ - 0.29);
      const wing = new THREE.Mesh(track(new THREE.BoxGeometry(2.54, 0.09, 0.44)), accentMat);
      wing.position.set(0, 0.44, fZ - 0.12);
      bodyGroup.add(b, scoop, wing);
    } else {
      const b = new THREE.Mesh(track(new THREE.BoxGeometry(2.5, 0.52, 0.4)), chromeMat);
      b.position.set(0, 0.74, fZ - 0.12);
      b.castShadow = true;
      const bullbar = new THREE.Mesh(track(new THREE.BoxGeometry(1.9, 0.44, 0.09)), chromeMat);
      bullbar.position.set(0, 1.2, fZ - 0.3);
      bodyGroup.add(b, bullbar);
      for (const side of [-1, 1]) {
        const rod = new THREE.Mesh(track(new THREE.CylinderGeometry(0.045, 0.045, 0.54, 12)), accentMat);
        rod.position.set(side * 0.78, 1.05, fZ - 0.28);
        bodyGroup.add(rod);
      }
    }

    // ====== 7. DETAILED CARGO BAK / BOX / SDD JUMBO ======
    const bedZ = 1.28;
    const bedLen = 5.18;
    const bedWidth = 2.4;

    const deck = new THREE.Mesh(track(new THREE.BoxGeometry(bedWidth, 0.2, bedLen)), woodMat);
    deck.position.set(0, 1.02, bedZ);
    deck.castShadow = true;
    deck.receiveShadow = true;
    bodyGroup.add(deck);

    const cargoHeight = config.chassis === 'sdd_jumbo' ? 2.68 : config.chassis === 'box_kargo' ? 2.15 : 1.44;
    const wallCenterY = 1.12 + cargoHeight / 2;

    const wallGeo = track(new THREE.BoxGeometry(0.12, cargoHeight, bedLen - 0.1));
    const leftWall = new THREE.Mesh(wallGeo, sideLiveryMat);
    leftWall.position.set(-bedWidth / 2 + 0.06, wallCenterY, bedZ);
    leftWall.castShadow = true;
    const rightWall = new THREE.Mesh(wallGeo, sideLiveryMat);
    rightWall.position.set(bedWidth / 2 - 0.06, wallCenterY, bedZ);
    rightWall.castShadow = true;
    bodyGroup.add(leftWall, rightWall);

    // Exterior vertical karoseri steel ribs for true 3D depth on cargo sides!
    const ribGeo = track(new THREE.BoxGeometry(0.06, cargoHeight + 0.04, 0.09));
    for (let z = -2.2; z <= 2.2; z += 0.88) {
      for (const side of [-1, 1]) {
        const rib = new THREE.Mesh(ribGeo, bodyPaintMat);
        rib.position.set(side * (bedWidth / 2 + 0.02), wallCenterY, bedZ + z);
        bodyGroup.add(rib);
      }
    }

    // Front bulkhead headboard
    const frontWall = new THREE.Mesh(track(new THREE.BoxGeometry(bedWidth, cargoHeight + 0.14, 0.16)), bodyPaintMat);
    frontWall.position.set(0, wallCenterY + 0.05, bedZ - bedLen / 2 + 0.08);
    frontWall.castShadow = true;
    bodyGroup.add(frontWall);

    if (config.chassis === 'bak_terpal') {
      // Sculpted canvas tarpaulin arched roof + tension ropes
      const tarpMat = track(
        new THREE.MeshStandardMaterial({ color: livery.tarpaulinColor, roughness: 0.74, metalness: 0.05 })
      );
      const tarp = new THREE.Mesh(
        track(new THREE.CylinderGeometry(bedWidth * 0.515, bedWidth * 0.515, bedLen - 0.04, 16, 1, false, 0, Math.PI)),
        tarpMat
      );
      tarp.rotation.z = Math.PI / 2;
      tarp.rotation.y = Math.PI / 2;
      tarp.scale.set(0.48, 1, 1);
      tarp.position.set(0, 1.12 + cargoHeight - 0.02, bedZ);
      tarp.castShadow = true;
      bodyGroup.add(tarp);

      // Steel top frame hoops visible beneath terpal edge
      const hoopGeo = track(new THREE.BoxGeometry(bedWidth + 0.08, 0.08, 0.08));
      for (const hz of [-2.3, 0, 2.3]) {
        const hoop = new THREE.Mesh(hoopGeo, accentMat);
        hoop.position.set(0, 1.12 + cargoHeight - 0.02, bedZ + hz);
        bodyGroup.add(hoop);
      }
    } else {
      const roofTop = new THREE.Mesh(track(new THREE.BoxGeometry(bedWidth + 0.06, 0.16, bedLen + 0.06)), cabPaintMat);
      roofTop.position.set(0, 1.12 + cargoHeight + 0.05, bedZ);
      roofTop.castShadow = true;
      bodyGroup.add(roofTop);

      if (config.chassis === 'sdd_jumbo') {
        const crown = new THREE.Mesh(track(new THREE.BoxGeometry(bedWidth * 0.96, 0.42, 1.2)), accentMat);
        crown.position.set(0, 1.12 + cargoHeight + 0.24, bedZ - bedLen / 2 + 0.58);
        bodyGroup.add(crown);
      }
    }

    // Animated Rear Cargo Doors with Painted Karoseri Artwork!
    const doorW = bedWidth / 2 - 0.06;
    const doorH = cargoHeight - 0.02;
    const doorZ = bedZ + bedLen / 2 - 0.05;

    doorLeft.position.set(-bedWidth / 2 + 0.06, wallCenterY, doorZ);
    const dlMesh = new THREE.Mesh(track(new THREE.BoxGeometry(doorW, doorH, 0.1)), rearDoorMat);
    dlMesh.position.set(doorW / 2, 0, 0);
    dlMesh.castShadow = true;
    const dlLatch = new THREE.Mesh(track(new THREE.CylinderGeometry(0.022, 0.022, doorH * 0.85, 8)), chromeMat);
    dlLatch.position.set(doorW - 0.12, 0, 0.07);
    doorLeft.add(dlMesh, dlLatch);

    doorRight.position.set(bedWidth / 2 - 0.06, wallCenterY, doorZ);
    const drMesh = new THREE.Mesh(track(new THREE.BoxGeometry(doorW, doorH, 0.1)), rearDoorMat);
    drMesh.position.set(-doorW / 2, 0, 0);
    drMesh.castShadow = true;
    const drLatch = new THREE.Mesh(track(new THREE.CylinderGeometry(0.022, 0.022, doorH * 0.85, 8)), chromeMat);
    drLatch.position.set(-doorW + 0.12, 0, 0.07);
    doorRight.add(drMesh, drLatch);
    bodyGroup.add(doorLeft, doorRight);

    // ====== 8. REAR BUMPER, TAILLIGHTS & YELLOW LICENSE PLATE ======
    const rZ = bedZ + bedLen / 2 + 0.07;
    const brakeMat = track(
      new THREE.MeshStandardMaterial({
        color: 0x991b1b,
        emissive: 0xef4444,
        emissiveIntensity: 0.45,
        roughness: 0.18,
      })
    );
    const revMat = track(
      new THREE.MeshStandardMaterial({
        color: 0xe2e8f0,
        emissive: 0xffffff,
        emissiveIntensity: 0.05,
        roughness: 0.2,
      })
    );
    brakeMats.push(brakeMat);
    reverseMats.push(revMat);

    if (config.rearBumper === 'standar') {
      const rb = new THREE.Mesh(track(new THREE.BoxGeometry(2.38, 0.28, 0.2)), chassisMat);
      rb.position.set(0, 0.7, rZ);
      bodyGroup.add(rb);
    } else if (config.rearBumper === 'winglet') {
      const rb = new THREE.Mesh(track(new THREE.BoxGeometry(2.46, 0.4, 0.26)), accentMat);
      rb.position.set(0, 0.66, rZ + 0.04);
      bodyGroup.add(rb);
      for (const side of [-1, 1]) {
        const wing = new THREE.Mesh(track(new THREE.BoxGeometry(0.14, 0.58, 0.68)), cabPaintMat);
        wing.position.set(side * 1.2, 0.74, rZ - 0.18);
        bodyGroup.add(wing);
      }
    } else {
      const rb = new THREE.Mesh(track(new THREE.BoxGeometry(2.46, 0.4, 0.26)), chassisMat);
      rb.position.set(0, 0.66, rZ + 0.04);
      const ledStrip = new THREE.Mesh(track(new THREE.BoxGeometry(2.14, 0.11, 0.3)), brakeMat);
      ledStrip.position.set(0, 0.68, rZ + 0.09);
      bodyGroup.add(rb, ledStrip);
    }

    const rearPlate = new THREE.Mesh(track(new THREE.PlaneGeometry(0.56, 0.19)), plateMat);
    rearPlate.position.set(0, 0.7, rZ + 0.17);
    bodyGroup.add(rearPlate);

    for (const side of [-1, 1]) {
      const tail = new THREE.Mesh(track(new THREE.BoxGeometry(0.42, 0.18, 0.07)), brakeMat);
      tail.position.set(side * 0.88, 0.84, rZ + 0.06);
      const rev = new THREE.Mesh(track(new THREE.BoxGeometry(0.18, 0.14, 0.08)), revMat);
      rev.position.set(side * 0.56, 0.84, rZ + 0.06);
      bodyGroup.add(tail, rev);
    }

    // ====== 9. SCULPTED WHEELS ======
    const wheelR = 0.53;
    const frontX = 1.07;
    const rearX = 1.09;
    const frontZ = -2.25;
    const rearZ = 2.08;

    for (const side of [-1, 1]) {
      const steerPivot = new THREE.Group();
      steerPivot.position.set(side * frontX, wheelR, frontZ);
      const wMesh = buildSculptedWheel(wheelR, 0.32, rimMat, tireMat, side, false);
      steerPivot.add(wMesh);
      wheelsGroup.add(steerPivot);
      frontWheels.push(steerPivot);
    }

    for (const side of [-1, 1]) {
      const wMesh = buildSculptedWheel(wheelR, 0.32, rimMat, tireMat, side, true);
      wMesh.position.set(side * rearX, wheelR, rearZ);
      wheelsGroup.add(wMesh);
      rearWheels.push(wMesh);
    }

    if (config.chassis === 'sdd_jumbo') {
      for (const side of [-1, 1]) {
        const wMesh = buildSculptedWheel(wheelR, 0.32, rimMat, tireMat, side, true);
        wMesh.position.set(side * rearX, wheelR, rearZ + 1.18);
        wheelsGroup.add(wMesh);
        rearWheels.push(wMesh);
      }
    }
  }

  rebuild(initialConfig);

  function updateVisuals(opts: {
    dt: number;
    time: number;
    steerRad: number;
    wheelSpinDelta: number;
    rollRad: number;
    pitchRad: number;
    lightsOn: boolean;
    braking: boolean;
    reversing: boolean;
    stroboOn: boolean;
    doorOpen: boolean;
    teloletActive: boolean;
    engineOn: boolean;
    throttleActive: boolean;
  }) {
    for (const pivot of frontWheels) {
      pivot.rotation.y = opts.steerRad;
      const mesh = pivot.children[0];
      if (mesh) mesh.rotation.x -= opts.wheelSpinDelta;
    }
    for (const rw of rearWheels) {
      rw.rotation.x -= opts.wheelSpinDelta;
    }

    steeringWheel.rotation.z = opts.steerRad * 3.4;

    bodyGroup.rotation.z = THREE.MathUtils.damp(bodyGroup.rotation.z, opts.rollRad, 9, opts.dt);
    bodyGroup.rotation.x = THREE.MathUtils.damp(bodyGroup.rotation.x, opts.pitchRad, 9, opts.dt);

    // Subtle windshield wiper sweep
    if (wiperL && wiperR) {
      const wAng = -0.35 + Math.sin(opts.time * 2.2) * 0.14;
      wiperL.rotation.z = wAng;
      wiperR.rotation.z = wAng;
    }

    if (hornGroup) {
      hornGroup.position.y = opts.teloletActive ? 3.16 + Math.sin(opts.time * 48) * 0.02 : 3.16;
    }

    const targetDoor = opts.doorOpen ? 1.85 : 0;
    doorAngle = THREE.MathUtils.damp(doorAngle, targetDoor, 6, opts.dt);
    doorLeft.rotation.y = -doorAngle;
    doorRight.rotation.y = doorAngle;

    // Headlights & cones
    for (const m of headlightMats) m.emissiveIntensity = opts.lightsOn ? 2.6 : 0.35;
    for (const spot of headlightBeams) spot.intensity = opts.lightsOn ? 32 : 0;
    for (const cone of beamCones) cone.visible = opts.lightsOn;

    for (const m of brakeMats) m.emissiveIntensity = opts.braking ? 3.6 : opts.lightsOn ? 1.0 : 0.3;
    for (const m of reverseMats) m.emissiveIntensity = opts.reversing ? 2.6 : 0.05;

    // Marker lamp gentle glow
    for (const m of turnSignalMats) m.emissiveIntensity = opts.lightsOn ? 2.0 : 0.8;

    // Strobo animations
    if (stroboBulbs.length > 0) {
      stroboBulbs.forEach((mat, idx) => {
        if (!opts.stroboOn) {
          mat.emissiveIntensity = 0.06;
          return;
        }
        if (currentStroboType === 'polisi') {
          const isLeft = idx < stroboBulbs.length / 2;
          const phase = Math.floor(opts.time * 8) % 2 === 0;
          const lit = isLeft ? phase : !phase;
          mat.emissive.setHex(isLeft ? 0xef4444 : 0x3b82f6);
          mat.emissiveIntensity = lit ? 3.8 : 0.14;
        } else if (currentStroboType === 'amber_work') {
          const wave = Math.sin(opts.time * 10 - idx * 0.7);
          mat.emissive.setHex(0xf59e0b);
          mat.emissiveIntensity = wave > 0.1 ? 3.4 : 0.15;
        } else if (currentStroboType === 'rgb_wave') {
          const hue = ((idx / stroboBulbs.length) + opts.time * 0.9) % 1;
          mat.emissive.setHSL(hue, 0.95, 0.55);
          mat.emissiveIntensity = 3.0;
        }
      });
    }

    // Diesel Exhaust Smoke Puffs (Solar!)
    if (opts.engineOn) {
      smokeSpawnAccum += opts.dt * (opts.throttleActive ? 9 : 2.5);
      if (smokeSpawnAccum >= 1) {
        smokeSpawnAccum = 0;
        const puff = smokePuffs.find((p) => p.age >= p.maxAge);
        if (puff) {
          puff.age = 0;
          puff.maxAge = opts.throttleActive ? 0.95 : 0.7;
          puff.sprite.position.set(-1.26, 3.36, -1.4);
          puff.vx = -0.35 + (Math.random() - 0.5) * 0.4;
          puff.vy = opts.throttleActive ? 2.1 : 1.15;
          puff.vz = opts.throttleActive ? 2.6 : 0.6;
          puff.sprite.visible = true;
        }
      }
    }
    for (const p of smokePuffs) {
      if (p.age >= p.maxAge) {
        p.sprite.visible = false;
        continue;
      }
      p.age += opts.dt;
      const t = p.age / p.maxAge;
      p.sprite.position.x += p.vx * opts.dt;
      p.sprite.position.y += p.vy * opts.dt;
      p.sprite.position.z += p.vz * opts.dt;
      const scale = 0.25 + t * 1.15;
      p.sprite.scale.set(scale, scale, 1);
      (p.sprite.material as THREE.SpriteMaterial).opacity = (1 - t) * (opts.throttleActive ? 0.48 : 0.18);
    }
  }

  function dispose() {
    for (const d of disposables) d.dispose();
    shadowTex.dispose();
    smokeTex.dispose();
    (shadowPlane.geometry as THREE.BufferGeometry).dispose();
    (shadowPlane.material as THREE.Material).dispose();
  }

  function setBodyVisible(visible: boolean) {
    bodyGroup.visible = visible;
    wheelsGroup.visible = visible;
    smokeGroup.visible = visible;
  }

  return {
    root,
    bodyGroup,
    frontWheels,
    rearWheels,
    steeringWheel,
    doorLeft,
    doorRight,
    rebuild,
    updateVisuals,
    setBodyVisible,
    dispose,
  };
}
