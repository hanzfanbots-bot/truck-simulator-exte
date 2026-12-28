import * as THREE from 'three';

function finalizeColorTex(canvas: HTMLCanvasElement, maxAniso: number, repeatX = 1, repeatY = 1) {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAniso;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.needsUpdate = true;
  return tex;
}

function finalizeDataTex(canvas: HTMLCanvasElement, maxAniso: number, repeatX = 1, repeatY = 1) {
  const tex = new THREE.CanvasTexture(canvas);
  tex.anisotropy = maxAniso;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.needsUpdate = true;
  return tex;
}

export function createRoadTextures(maxAniso: number): {
  map: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
} {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d')!;

  const bc = document.createElement('canvas');
  bc.width = 512;
  bc.height = 512;
  const bctx = bc.getContext('2d')!;

  // Rich weathered Indonesian asphalt base
  ctx.fillStyle = '#2d313a';
  ctx.fillRect(0, 0, 512, 512);
  bctx.fillStyle = '#808080';
  bctx.fillRect(0, 0, 512, 512);

  // Fine mineral grain
  for (let i = 0; i < 12000; i++) {
    const x = Math.random() * 512;
    const y = Math.random() * 512;
    const s = 32 + Math.floor(Math.random() * 34);
    ctx.fillStyle = `rgb(${s},${s + 2},${s + 6})`;
    ctx.fillRect(x, y, 2, 2);
    const bs = 100 + Math.floor(Math.random() * 70);
    bctx.fillStyle = `rgb(${bs},${bs},${bs})`;
    bctx.fillRect(x, y, 2, 2);
  }

  // Dark tire rut polish along 4 lanes
  const laneCenters = [80, 190, 322, 432];
  ctx.fillStyle = 'rgba(15,17,22,0.28)';
  for (const cx of laneCenters) {
    ctx.fillRect(cx - 26, 0, 15, 512);
    ctx.fillRect(cx + 11, 0, 15, 512);
  }

  // Subtle asphalt crack lines
  ctx.strokeStyle = 'rgba(14,16,20,0.45)';
  ctx.lineWidth = 1.5;
  for (let k = 0; k < 5; k++) {
    let x = 40 + Math.random() * 432;
    let y = Math.random() * 512;
    ctx.beginPath();
    ctx.moveTo(x, y);
    for (let s = 0; s < 7; s++) {
      x += (Math.random() - 0.5) * 26;
      y += 14 + Math.random() * 20;
      ctx.lineTo(x, y);
    }
    ctx.stroke();
  }

  // Outer shoulder solid white lines + rumble edge
  ctx.fillStyle = '#e2e8f0';
  ctx.fillRect(16, 0, 9, 512);
  ctx.fillRect(487, 0, 9, 512);

  // Subtle shoulder dust band
  ctx.fillStyle = 'rgba(120,104,82,0.24)';
  ctx.fillRect(0, 0, 16, 512);
  ctx.fillRect(496, 0, 16, 512);

  // Indonesian center divider yellow edge lines
  ctx.fillStyle = '#f5b027';
  ctx.fillRect(236, 0, 7, 512);
  ctx.fillRect(269, 0, 7, 512);
  ctx.fillStyle = '#1f242c';
  ctx.fillRect(243, 0, 26, 512);

  // Dashed lane markers
  ctx.fillStyle = '#e5e7eb';
  for (let y = 20; y < 512; y += 128) {
    ctx.fillRect(132, y, 7, 66);
    ctx.fillRect(374, y, 7, 66);
  }

  return {
    map: finalizeColorTex(c, maxAniso, 1, 22),
    bumpMap: finalizeDataTex(bc, maxAniso, 1, 22),
  };
}

export function createGroundFieldTexture(maxAniso: number, baseHex: string): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d')!;

  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, 512, 512);

  // Sawah / field patchwork tones
  const tints = [
    'rgba(255,255,255,0.06)',
    'rgba(0,0,0,0.08)',
    'rgba(180,190,70,0.09)',
    'rgba(40,90,45,0.1)',
  ];
  for (let i = 0; i < 4; i++) {
    for (let j = 0; j < 4; j++) {
      ctx.fillStyle = tints[(i * 3 + j) % tints.length];
      ctx.fillRect(i * 128 + 2, j * 128 + 2, 124, 124);
      // Irrigation ridge lines
      ctx.fillStyle = 'rgba(0,0,0,0.06)';
      for (let r = 8; r < 124; r += 16) {
        ctx.fillRect(i * 128 + 4, j * 128 + r, 120, 2);
      }
    }
  }

  // Organic grass speckles
  for (let i = 0; i < 6000; i++) {
    const x = Math.random() * 512;
    const y = Math.random() * 512;
    ctx.fillStyle = Math.random() > 0.5 ? 'rgba(255,255,255,0.07)' : 'rgba(0,0,0,0.09)';
    ctx.fillRect(x, y, 2, 4);
  }

  return finalizeColorTex(c, maxAniso, 16, 16);
}

export function createBuildingFacadeTexture(
  maxAniso: number,
  wallColor: string,
  awningColor: string,
  isNight: boolean
): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d')!;

  ctx.fillStyle = wallColor;
  ctx.fillRect(0, 0, 256, 256);

  // Subtle stucco grain
  for (let i = 0; i < 1600; i++) {
    ctx.fillStyle = Math.random() > 0.5 ? 'rgba(255,255,255,0.05)' : 'rgba(0,0,0,0.06)';
    ctx.fillRect(Math.random() * 256, Math.random() * 256, 2, 2);
  }

  // Floor cornice line
  ctx.fillStyle = 'rgba(0,0,0,0.22)';
  ctx.fillRect(0, 126, 256, 8);
  ctx.fillRect(0, 0, 256, 12);

  // Upper floor windows
  for (let i = 0; i < 3; i++) {
    const x = 22 + i * 78;
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(x, 38, 52, 62);
    ctx.fillStyle = isNight && (i + 1) % 2 === 0 ? '#fde68a' : isNight ? '#334155' : '#64748b';
    ctx.fillRect(x + 5, 43, 20, 24);
    ctx.fillRect(x + 28, 43, 19, 24);
    ctx.fillRect(x + 5, 70, 20, 24);
    ctx.fillRect(x + 28, 70, 19, 24);
  }

  // Ground floor awning (kanopi ruko)
  ctx.fillStyle = awningColor;
  ctx.fillRect(6, 136, 244, 24);
  ctx.fillStyle = 'rgba(255,255,255,0.18)';
  for (let x = 6; x < 250; x += 24) {
    ctx.fillRect(x, 136, 12, 24);
  }

  // Ground floor folding shutter / storefront
  ctx.fillStyle = '#27303d';
  ctx.fillRect(20, 166, 98, 86);
  ctx.fillStyle = '#334155';
  for (let x = 24; x < 114; x += 10) {
    ctx.fillRect(x, 166, 3, 86);
  }
  // Open lit shop doorway
  ctx.fillStyle = isNight ? '#fef08a' : '#1e293b';
  ctx.fillRect(142, 166, 90, 86);
  ctx.fillStyle = '#0f172a';
  ctx.fillRect(142, 166, 90, 10);

  return finalizeColorTex(c, maxAniso, 1, 1);
}

export function createGarageFloorTexture(maxAniso: number): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d')!;

  ctx.fillStyle = '#232832';
  ctx.fillRect(0, 0, 512, 512);

  // Polished concrete epoxy tiles
  ctx.strokeStyle = 'rgba(255,255,255,0.08)';
  ctx.lineWidth = 3;
  for (let i = 0; i <= 512; i += 128) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i, 512);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0, i);
    ctx.lineTo(512, i);
    ctx.stroke();
  }

  // Slight gloss mottling
  for (let i = 0; i < 4500; i++) {
    const x = Math.random() * 512;
    const y = Math.random() * 512;
    const s = 28 + Math.floor(Math.random() * 24);
    ctx.fillStyle = `rgba(${s},${s + 4},${s + 10},0.45)`;
    ctx.fillRect(x, y, 3, 3);
  }

  return finalizeColorTex(c, maxAniso, 6, 6);
}

export function createTireTreadBump(maxAniso: number): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#404040';
  ctx.fillRect(0, 0, 128, 256);
  ctx.fillStyle = '#e0e0e0';
  for (let y = 0; y < 256; y += 24) {
    ctx.fillRect(6, y + 3, 30, 14);
    ctx.fillRect(46, y + 9, 36, 14);
    ctx.fillRect(92, y + 3, 30, 14);
  }
  return finalizeDataTex(c, maxAniso, 1, 6);
}

export function createLiverySideTexture(
  maxAniso: number,
  opts: {
    bodyColor: string;
    stripeColor: string;
    textColor: string;
    tagText: string;
    label: string;
    isWoodBak?: boolean;
  }
): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 1024;
  c.height = 384;
  const ctx = c.getContext('2d')!;

  // Base glossy paint
  ctx.fillStyle = opts.bodyColor;
  ctx.fillRect(0, 0, 1024, 384);

  // Subtle top-to-bottom metallic gradient sheen
  const sheen = ctx.createLinearGradient(0, 0, 0, 384);
  sheen.addColorStop(0, 'rgba(255,255,255,0.16)');
  sheen.addColorStop(0.45, 'rgba(255,255,255,0.0)');
  sheen.addColorStop(1, 'rgba(0,0,0,0.28)');
  ctx.fillStyle = sheen;
  ctx.fillRect(0, 0, 1024, 384);

  // Horizontal bak rib grooves or box panel seams
  if (opts.isWoodBak) {
    ctx.fillStyle = 'rgba(0,0,0,0.22)';
    for (let y = 64; y < 384; y += 64) {
      ctx.fillRect(0, y, 1024, 5);
    }
  } else {
    ctx.fillStyle = 'rgba(0,0,0,0.16)';
    for (let x = 0; x < 1024; x += 64) {
      ctx.fillRect(x, 0, 4, 384);
    }
  }

  // Sweeping dynamic vector swoosh stripes (authentic karoseri truck art)
  ctx.fillStyle = opts.stripeColor;
  ctx.beginPath();
  ctx.moveTo(0, 290);
  ctx.bezierCurveTo(280, 230, 620, 260, 1024, 155);
  ctx.lineTo(1024, 240);
  ctx.bezierCurveTo(640, 325, 290, 295, 0, 355);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = 'rgba(255,255,255,0.92)';
  ctx.beginPath();
  ctx.moveTo(0, 356);
  ctx.bezierCurveTo(300, 300, 640, 325, 1024, 248);
  ctx.lineTo(1024, 268);
  ctx.bezierCurveTo(640, 345, 300, 320, 0, 372);
  ctx.closePath();
  ctx.fill();

  // Checkered tail flag block
  ctx.fillStyle = 'rgba(0,0,0,0.4)';
  for (let r = 0; r < 4; r++) {
    for (let col = 0; col < 5; col++) {
      if ((r + col) % 2 === 0) {
        ctx.fillRect(884 + col * 24, 20 + r * 24, 24, 24);
      }
    }
  }

  // Bold outline slogan
  ctx.font = '700 92px "Chakra Petch", sans-serif';
  ctx.textBaseline = 'middle';
  ctx.lineWidth = 10;
  ctx.strokeStyle = 'rgba(0,0,0,0.75)';
  ctx.strokeText(opts.tagText, 50, 148);
  ctx.fillStyle = opts.textColor;
  ctx.fillText(opts.tagText, 50, 148);

  ctx.font = '700 28px "Plus Jakarta Sans", sans-serif';
  ctx.fillStyle = '#ffffff';
  ctx.globalAlpha = 0.9;
  ctx.fillText(`PACKCNTR V4  ·  ${opts.label.toUpperCase()}`, 54, 224);
  ctx.globalAlpha = 1;

  // Rivets & frame border
  ctx.strokeStyle = 'rgba(255,255,255,0.28)';
  ctx.lineWidth = 8;
  ctx.strokeRect(4, 4, 1016, 376);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAniso;
  tex.needsUpdate = true;
  return tex;
}

export function createRearDoorTexture(
  maxAniso: number,
  bodyColor: string,
  stripeColor: string,
  textColor: string
): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d')!;

  ctx.fillStyle = bodyColor;
  ctx.fillRect(0, 0, 512, 512);

  // Dishub yellow-red reflective hazard border
  for (let x = 0; x < 512; x += 64) {
    ctx.fillStyle = (x / 64) % 2 === 0 ? '#facc15' : '#dc2626';
    ctx.fillRect(x, 468, 64, 28);
  }

  // Painted chevron stripes
  ctx.fillStyle = stripeColor;
  ctx.beginPath();
  ctx.moveTo(0, 320);
  ctx.lineTo(256, 265);
  ctx.lineTo(512, 320);
  ctx.lineTo(512, 375);
  ctx.lineTo(256, 320);
  ctx.lineTo(0, 375);
  ctx.closePath();
  ctx.fill();

  ctx.textAlign = 'center';
  ctx.font = '700 66px "Chakra Petch", sans-serif';
  ctx.strokeStyle = 'rgba(0,0,0,0.8)';
  ctx.lineWidth = 8;
  ctx.strokeText('EXTE GANK', 256, 155);
  ctx.fillStyle = textColor;
  ctx.fillText('EXTE GANK', 256, 155);

  ctx.font = '700 32px "Plus Jakarta Sans", sans-serif';
  ctx.fillStyle = '#fef08a';
  ctx.fillText('OLENG KAPTEN · V4', 256, 224);

  ctx.font = '600 24px "Plus Jakarta Sans", sans-serif';
  ctx.fillStyle = '#f8fafc';
  ctx.fillText('UTAMAKAN SELAMAT', 256, 428);

  ctx.strokeStyle = 'rgba(0,0,0,0.35)';
  ctx.lineWidth = 10;
  ctx.strokeRect(5, 5, 502, 502);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAniso;
  tex.needsUpdate = true;
  return tex;
}

export function createSignTexture(
  maxAniso: number,
  bg: string,
  accent: string,
  title: string,
  subtitle: string
): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 160;
  const ctx = c.getContext('2d')!;

  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 512, 160);
  ctx.fillStyle = accent;
  ctx.fillRect(0, 0, 512, 14);
  ctx.fillRect(0, 146, 512, 14);

  ctx.fillStyle = '#ffffff';
  ctx.font = '700 54px "Chakra Petch", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(title, 256, 68);

  ctx.fillStyle = accent;
  ctx.font = '600 24px "Plus Jakarta Sans", sans-serif';
  ctx.fillText(subtitle, 256, 118);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAniso;
  tex.needsUpdate = true;
  return tex;
}

export function createPlateTexture(maxAniso: number, plateText: string): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 88;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#facc15'; // Indonesian commercial yellow plate!
  ctx.fillRect(0, 0, 256, 88);
  ctx.strokeStyle = '#0f172a';
  ctx.lineWidth = 8;
  ctx.strokeRect(4, 4, 248, 80);
  ctx.fillStyle = '#0f172a';
  ctx.font = '700 38px "JetBrains Mono", monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(plateText, 128, 42);
  ctx.font = '600 14px "JetBrains Mono", monospace';
  ctx.fillText('12 · 29', 128, 72);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAniso;
  tex.needsUpdate = true;
  return tex;
}

export function createContactShadowTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  const grad = ctx.createRadialGradient(128, 128, 18, 128, 128, 122);
  grad.addColorStop(0, 'rgba(0,0,0,0.82)');
  grad.addColorStop(0.55, 'rgba(0,0,0,0.42)');
  grad.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 256);
  const tex = new THREE.CanvasTexture(c);
  tex.needsUpdate = true;
  return tex;
}

export function createSmokePuffTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d')!;
  const grad = ctx.createRadialGradient(64, 64, 6, 64, 64, 60);
  grad.addColorStop(0, 'rgba(60,64,72,0.7)');
  grad.addColorStop(0.5, 'rgba(80,86,96,0.32)');
  grad.addColorStop(1, 'rgba(80,86,96,0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 128);
  const tex = new THREE.CanvasTexture(c);
  tex.needsUpdate = true;
  return tex;
}

export function createSkyDomeTexture(topHex: string, horizonHex: string, isNight: boolean): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 1024;
  c.height = 512;
  const ctx = c.getContext('2d')!;

  const grad = ctx.createLinearGradient(0, 0, 0, 512);
  grad.addColorStop(0, topHex);
  grad.addColorStop(0.46, horizonHex);
  grad.addColorStop(0.56, horizonHex);
  grad.addColorStop(1, topHex);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 1024, 512);

  if (isNight) {
    // Crisp stars
    for (let i = 0; i < 240; i++) {
      const x = Math.random() * 1024;
      const y = Math.random() * 215;
      const r = Math.random() * 1.4 + 0.4;
      ctx.fillStyle = `rgba(255,255,255,${0.35 + Math.random() * 0.6})`;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
    }
    // Moon halo
    const mGrad = ctx.createRadialGradient(720, 118, 6, 720, 118, 62);
    mGrad.addColorStop(0, 'rgba(241,245,249,0.95)');
    mGrad.addColorStop(0.25, 'rgba(186,230,253,0.45)');
    mGrad.addColorStop(1, 'rgba(186,230,253,0)');
    ctx.fillStyle = mGrad;
    ctx.fillRect(640, 40, 160, 160);
  } else {
    // Soft sun halo
    const sGrad = ctx.createRadialGradient(340, 152, 8, 340, 152, 120);
    sGrad.addColorStop(0, 'rgba(255,251,235,0.98)');
    sGrad.addColorStop(0.22, 'rgba(253,224,71,0.45)');
    sGrad.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = sGrad;
    ctx.fillRect(200, 20, 280, 280);

    // Layered fluffy Indonesian tropical clouds
    for (let i = 0; i < 18; i++) {
      const cx = (i / 18) * 1024 + (Math.random() - 0.5) * 40;
      const cy = 105 + Math.random() * 115;
      const w = 65 + Math.random() * 85;
      const h = 16 + Math.random() * 16;
      const cGrad = ctx.createRadialGradient(cx, cy - 4, 4, cx, cy, w);
      cGrad.addColorStop(0, 'rgba(255,255,255,0.72)');
      cGrad.addColorStop(0.6, 'rgba(255,255,255,0.28)');
      cGrad.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = cGrad;
      ctx.beginPath();
      ctx.ellipse(cx, cy, w, h, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}
