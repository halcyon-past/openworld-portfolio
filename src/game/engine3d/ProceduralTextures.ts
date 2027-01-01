import * as THREE from 'three';
import { MAP_WIDTH, MAP_HEIGHT, tileMap } from '../engine/TileMap';

function hash2D(x: number, y: number): number {
  const n = Math.sin(x * 127.1 + y * 311.7) * 43758.5453123;
  return n - Math.floor(n);
}

function valueNoise(x: number, y: number): number {
  const ix = Math.floor(x);
  const iy = Math.floor(y);
  const fx = x - ix;
  const fy = y - iy;
  const ux = fx * fx * (3 - 2 * fx);
  const uy = fy * fy * (3 - 2 * fy);
  const a = hash2D(ix, iy);
  const b = hash2D(ix + 1, iy);
  const c = hash2D(ix, iy + 1);
  const d = hash2D(ix + 1, iy + 1);
  return a + (b - a) * ux + (c - a) * uy + (a - b - c + d) * ux * uy;
}

export function fbm(x: number, y: number, octaves = 4): number {
  let val = 0;
  let amp = 0.5;
  let freq = 1;
  for (let i = 0; i < octaves; i++) {
    val += amp * valueNoise(x * freq, y * freq);
    freq *= 2.02;
    amp *= 0.5;
  }
  return val;
}

export interface PBRTextureSet {
  map: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
}

function makeCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return [c, c.getContext('2d')!];
}

function finalizeTexture(canvas: HTMLCanvasElement, repeatX = 1, repeatY = 1, isColor = true): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = 8;
  if (isColor) {
    tex.colorSpace = THREE.SRGBColorSpace;
  }
  tex.needsUpdate = true;
  return tex;
}

/**
 * Directional wood grain with knots & roughness variation.
 */
export function createWoodTextures(baseHex = '#8c5a32', repeatX = 1, repeatY = 1): PBRTextureSet {
  const size = 256;
  const [cCol, ctxCol] = makeCanvas(size, size);
  const [cBump, ctxBump] = makeCanvas(size, size);
  const [cRough, ctxRough] = makeCanvas(size, size);

  const base = new THREE.Color(baseHex);
  const imgCol = ctxCol.createImageData(size, size);
  const imgBump = ctxBump.createImageData(size, size);
  const imgRough = ctxRough.createImageData(size, size);

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const idx = (y * size + x) * 4;
      const n = fbm(x * 0.04, y * 0.22, 4);
      const ring = Math.sin(x * 0.35 + n * 10.0) * 0.5 + 0.5;
      const fine = valueNoise(x * 0.6, y * 0.08);
      const grain = ring * 0.65 + fine * 0.35;

      const shade = 0.72 + grain * 0.38;
      imgCol.data[idx] = Math.min(255, Math.floor(base.r * 255 * shade));
      imgCol.data[idx + 1] = Math.min(255, Math.floor(base.g * 255 * shade));
      imgCol.data[idx + 2] = Math.min(255, Math.floor(base.b * 255 * shade));
      imgCol.data[idx + 3] = 255;

      const bVal = Math.floor(grain * 255);
      imgBump.data[idx] = imgBump.data[idx + 1] = imgBump.data[idx + 2] = bVal;
      imgBump.data[idx + 3] = 255;

      const rVal = Math.floor((0.58 + (1 - grain) * 0.32) * 255);
      imgRough.data[idx] = imgRough.data[idx + 1] = imgRough.data[idx + 2] = rVal;
      imgRough.data[idx + 3] = 255;
    }
  }

  ctxCol.putImageData(imgCol, 0, 0);
  ctxBump.putImageData(imgBump, 0, 0);
  ctxRough.putImageData(imgRough, 0, 0);

  return {
    map: finalizeTexture(cCol, repeatX, repeatY, true),
    bumpMap: finalizeTexture(cBump, repeatX, repeatY, false),
    roughnessMap: finalizeTexture(cRough, repeatX, repeatY, false),
  };
}

/**
 * Brushed / anodized metal with directional micro-scratches & edge roughness.
 */
export function createMetalTextures(baseHex = '#9aa6b8', repeatX = 1, repeatY = 1): PBRTextureSet {
  const size = 256;
  const [cCol, ctxCol] = makeCanvas(size, size);
  const [cBump, ctxBump] = makeCanvas(size, size);
  const [cRough, ctxRough] = makeCanvas(size, size);

  const base = new THREE.Color(baseHex);
  const imgCol = ctxCol.createImageData(size, size);
  const imgBump = ctxBump.createImageData(size, size);
  const imgRough = ctxRough.createImageData(size, size);

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const idx = (y * size + x) * 4;
      const brush = valueNoise(x * 0.05, y * 0.85);
      const wear = fbm(x * 0.08, y * 0.08, 3);
      const shade = 0.86 + brush * 0.16 + wear * 0.08;

      imgCol.data[idx] = Math.min(255, Math.floor(base.r * 255 * shade));
      imgCol.data[idx + 1] = Math.min(255, Math.floor(base.g * 255 * shade));
      imgCol.data[idx + 2] = Math.min(255, Math.floor(base.b * 255 * shade));
      imgCol.data[idx + 3] = 255;

      const bVal = Math.floor((brush * 0.7 + wear * 0.3) * 255);
      imgBump.data[idx] = imgBump.data[idx + 1] = imgBump.data[idx + 2] = bVal;
      imgBump.data[idx + 3] = 255;

      const rVal = Math.floor((0.22 + wear * 0.28 + (1 - brush) * 0.12) * 255);
      imgRough.data[idx] = imgRough.data[idx + 1] = imgRough.data[idx + 2] = rVal;
      imgRough.data[idx + 3] = 255;
    }
  }

  ctxCol.putImageData(imgCol, 0, 0);
  ctxBump.putImageData(imgBump, 0, 0);
  ctxRough.putImageData(imgRough, 0, 0);

  return {
    map: finalizeTexture(cCol, repeatX, repeatY, true),
    bumpMap: finalizeTexture(cBump, repeatX, repeatY, false),
    roughnessMap: finalizeTexture(cRough, repeatX, repeatY, false),
  };
}

/**
 * Matte plaster / stone with subtle turbulence & porosity.
 */
export function createPlasterTextures(baseHex = '#f2ede4', repeatX = 1, repeatY = 1): PBRTextureSet {
  const size = 256;
  const [cCol, ctxCol] = makeCanvas(size, size);
  const [cBump, ctxBump] = makeCanvas(size, size);
  const [cRough, ctxRough] = makeCanvas(size, size);

  const base = new THREE.Color(baseHex);
  const imgCol = ctxCol.createImageData(size, size);
  const imgBump = ctxBump.createImageData(size, size);
  const imgRough = ctxRough.createImageData(size, size);

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const idx = (y * size + x) * 4;
      const n = fbm(x * 0.08, y * 0.08, 4);
      const micro = valueNoise(x * 0.45, y * 0.45);
      const shade = 0.88 + n * 0.14 + micro * 0.06;

      imgCol.data[idx] = Math.min(255, Math.floor(base.r * 255 * shade));
      imgCol.data[idx + 1] = Math.min(255, Math.floor(base.g * 255 * shade));
      imgCol.data[idx + 2] = Math.min(255, Math.floor(base.b * 255 * shade));
      imgCol.data[idx + 3] = 255;

      const bVal = Math.floor((n * 0.6 + micro * 0.4) * 255);
      imgBump.data[idx] = imgBump.data[idx + 1] = imgBump.data[idx + 2] = bVal;
      imgBump.data[idx + 3] = 255;

      const rVal = Math.floor((0.72 + (1 - n) * 0.22) * 255);
      imgRough.data[idx] = imgRough.data[idx + 1] = imgRough.data[idx + 2] = rVal;
      imgRough.data[idx + 3] = 255;
    }
  }

  ctxCol.putImageData(imgCol, 0, 0);
  ctxBump.putImageData(imgBump, 0, 0);
  ctxRough.putImageData(imgRough, 0, 0);

  return {
    map: finalizeTexture(cCol, repeatX, repeatY, true),
    bumpMap: finalizeTexture(cBump, repeatX, repeatY, false),
    roughnessMap: finalizeTexture(cRough, repeatX, repeatY, false),
  };
}

/**
 * Roof tile / shingle PBR texture set with staggered tile rows & depth bump.
 */
export function createRoofTileTextures(baseHex = '#b91c1c', repeatX = 4, repeatY = 3): PBRTextureSet {
  const size = 256;
  const [cCol, ctxCol] = makeCanvas(size, size);
  const [cBump, ctxBump] = makeCanvas(size, size);
  const [cRough, ctxRough] = makeCanvas(size, size);

  const base = new THREE.Color(baseHex);
  const imgCol = ctxCol.createImageData(size, size);
  const imgBump = ctxBump.createImageData(size, size);
  const imgRough = ctxRough.createImageData(size, size);

  const cols = 8;
  const rows = 8;
  const tileW = size / cols;
  const tileH = size / rows;

  for (let y = 0; y < size; y++) {
    const row = Math.floor(y / tileH);
    const vInTile = (y % tileH) / tileH;
    const xOff = (row % 2) * (tileW * 0.5);
    for (let x = 0; x < size; x++) {
      const idx = (y * size + x) * 4;
      const sx = (x + xOff) % size;
      const col = Math.floor(sx / tileW);
      const uInTile = (sx % tileW) / tileW;

      const tileVar = hash2D(col + row * 13, row * 7) * 0.18 - 0.09;
      const edgeGroove = uInTile < 0.08 || uInTile > 0.92 ? 0.65 : 1.0;
      const lapShadow = vInTile < 0.14 ? 0.72 + (vInTile / 0.14) * 0.28 : 1.0;
      const curve = Math.sin(uInTile * Math.PI) * 0.14 + 0.86;
      const micro = fbm(x * 0.12, y * 0.12, 3) * 0.12;

      const shade = Math.max(0.4, Math.min(1.15, (curve + tileVar + micro) * edgeGroove * lapShadow));
      imgCol.data[idx] = Math.min(255, Math.floor(base.r * 255 * shade));
      imgCol.data[idx + 1] = Math.min(255, Math.floor(base.g * 255 * shade));
      imgCol.data[idx + 2] = Math.min(255, Math.floor(base.b * 255 * shade));
      imgCol.data[idx + 3] = 255;

      const bVal = Math.floor(Math.max(0, Math.min(1, curve * edgeGroove * (0.4 + vInTile * 0.6))) * 255);
      imgBump.data[idx] = imgBump.data[idx + 1] = imgBump.data[idx + 2] = bVal;
      imgBump.data[idx + 3] = 255;

      const rVal = Math.floor((0.46 + (1 - curve) * 0.35 + micro) * 255);
      imgRough.data[idx] = imgRough.data[idx + 1] = imgRough.data[idx + 2] = rVal;
      imgRough.data[idx + 3] = 255;
    }
  }

  ctxCol.putImageData(imgCol, 0, 0);
  ctxBump.putImageData(imgBump, 0, 0);
  ctxRough.putImageData(imgRough, 0, 0);

  return {
    map: finalizeTexture(cCol, repeatX, repeatY, true),
    bumpMap: finalizeTexture(cBump, repeatX, repeatY, false),
    roughnessMap: finalizeTexture(cRough, repeatX, repeatY, false),
  };
}

/**
 * Crisp 3D building signboard texture.
 */
export function createSignTexture(
  title: string,
  subtitle: string,
  bgHex = '#0f172a',
  fgHex = '#f8fafc',
  accentHex = '#38bdf8'
): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(512, 128);
  ctx.fillStyle = bgHex;
  ctx.fillRect(0, 0, 512, 128);

  ctx.strokeStyle = accentHex;
  ctx.lineWidth = 6;
  ctx.strokeRect(6, 6, 500, 116);

  ctx.fillStyle = fgHex;
  ctx.font = 'bold 40px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(title, 256, 48, 470);

  ctx.fillStyle = accentHex;
  ctx.font = 'bold 20px monospace';
  ctx.fillText(subtitle, 256, 92, 470);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Procedural masonry brick PBR set (albedo + mortar bump + roughness).
 */
export function createBrickTextures(
  brickHex = '#9b422d',
  mortarHex = '#cbd5e1',
  repeatX = 4,
  repeatY = 2
): PBRTextureSet {
  const size = 256;
  const [cCol, ctxCol] = makeCanvas(size, size);
  const [cBump, ctxBump] = makeCanvas(size, size);
  const [cRough, ctxRough] = makeCanvas(size, size);

  ctxCol.fillStyle = mortarHex;
  ctxCol.fillRect(0, 0, size, size);
  ctxBump.fillStyle = '#383838';
  ctxBump.fillRect(0, 0, size, size);
  ctxRough.fillStyle = '#ebe8e1';
  ctxRough.fillRect(0, 0, size, size);

  const baseCol = new THREE.Color(brickHex);
  const tmpCol = new THREE.Color();
  const rows = 8;
  const cols = 4;
  const rowH = size / rows;
  const colW = size / cols;
  const mortar = 3;

  for (let r = 0; r < rows; r++) {
    const offset = r % 2 === 1 ? colW * 0.5 : 0;
    for (let col = -1; col <= cols; col++) {
      const bx = col * colW + offset + mortar * 0.5;
      const by = r * rowH + mortar * 0.5;
      const bw = colW - mortar;
      const bh = rowH - mortar;

      const shade = (hash2D(col + r * 17, r * 11) - 0.5) * 0.16;
      tmpCol.copy(baseCol).offsetHSL(0, 0, shade);
      ctxCol.fillStyle = `#${tmpCol.getHexString()}`;
      ctxCol.fillRect(bx, by, bw, bh);

      // Subtle brick face texture
      const bVal = Math.round(185 + (hash2D(col * 3, r * 5) - 0.5) * 35);
      ctxBump.fillStyle = `rgb(${bVal},${bVal},${bVal})`;
      ctxBump.fillRect(bx, by, bw, bh);

      const rVal = Math.round(195 + (hash2D(col * 7, r * 2) - 0.5) * 30);
      ctxRough.fillStyle = `rgb(${rVal},${rVal},${rVal})`;
      ctxRough.fillRect(bx, by, bw, bh);
    }
  }

  return {
    map: finalizeTexture(cCol, repeatX, repeatY, true),
    bumpMap: finalizeTexture(cBump, repeatX, repeatY, false),
    roughnessMap: finalizeTexture(cRough, repeatX, repeatY, false),
  };
}

/**
 * Architectural corrugated/ribbed steel panel PBR set for AI Lab & Arcade.
 */
export function createSteelPanelTextures(
  baseHex = '#334155',
  repeatX = 4,
  repeatY = 2
): PBRTextureSet {
  const size = 256;
  const [cCol, ctxCol] = makeCanvas(size, size);
  const [cBump, ctxBump] = makeCanvas(size, size);
  const [cRough, ctxRough] = makeCanvas(size, size);

  const base = new THREE.Color(baseHex);
  const tmp = new THREE.Color();
  const ribs = 8;
  const ribW = size / ribs;

  for (let i = 0; i < ribs; i++) {
    const x = i * ribW;
    const grad = ctxCol.createLinearGradient(x, 0, x + ribW, 0);
    tmp.copy(base).offsetHSL(0, 0, -0.05);
    grad.addColorStop(0, `#${tmp.getHexString()}`);
    tmp.copy(base).offsetHSL(0, 0, 0.05);
    grad.addColorStop(0.35, `#${tmp.getHexString()}`);
    grad.addColorStop(0.85, `#${base.getHexString()}`);
    tmp.copy(base).offsetHSL(0, 0, -0.08);
    grad.addColorStop(1, `#${tmp.getHexString()}`);
    ctxCol.fillStyle = grad;
    ctxCol.fillRect(x, 0, ribW, size);

    const bGrad = ctxBump.createLinearGradient(x, 0, x + ribW, 0);
    bGrad.addColorStop(0, '#505050');
    bGrad.addColorStop(0.25, '#dcdcdc');
    bGrad.addColorStop(0.8, '#b0b0b0');
    bGrad.addColorStop(1, '#383838');
    ctxBump.fillStyle = bGrad;
    ctxBump.fillRect(x, 0, ribW, size);

    ctxRough.fillStyle = i % 2 === 0 ? '#686868' : '#787878';
    ctxRough.fillRect(x, 0, ribW, size);
  }

  // Horizontal panel seam + rivets
  for (const sy of [0, 128]) {
    ctxCol.fillStyle = 'rgba(15, 23, 42, 0.45)';
    ctxCol.fillRect(0, sy, size, 3);
    ctxBump.fillStyle = '#252525';
    ctxBump.fillRect(0, sy, size, 3);
  }

  return {
    map: finalizeTexture(cCol, repeatX, repeatY, true),
    bumpMap: finalizeTexture(cBump, repeatX, repeatY, false),
    roughnessMap: finalizeTexture(cRough, repeatX, repeatY, false),
  };
}

/**
 * Alpha-masked climbing ivy/vine ribbon texture (256x256 RGBA).
 */
export function createVineTexture(): THREE.CanvasTexture {
  const size = 256;
  const [c, ctx] = makeCanvas(size, size);
  ctx.clearRect(0, 0, size, size);

  // Two winding woody-green vine stems
  const stems = [
    { x0: 96, amp: 24, freq: 0.045, phase: 0 },
    { x0: 158, amp: 20, freq: 0.052, phase: 1.8 },
  ];
  ctx.lineCap = 'round';
  for (const st of stems) {
    ctx.strokeStyle = '#2c5922';
    ctx.lineWidth = 6;
    ctx.beginPath();
    for (let y = 0; y <= size; y += 8) {
      const x = st.x0 + Math.sin(y * st.freq + st.phase) * st.amp;
      if (y === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();
  }

  // 28 overlapping ivy leaves along the vines
  const cols = ['#357a2c', '#459438', '#2a6322', '#57ad46'];
  for (let i = 0; i < 28; i++) {
    const st = stems[i % stems.length];
    const y = 12 + (i / 28) * (size - 24);
    const x = st.x0 + Math.sin(y * st.freq + st.phase) * st.amp + (i % 2 === 0 ? -16 : 16);
    const rx = 18 + hash2D(i, 3.1) * 10;
    const ry = 13 + hash2D(i, 7.4) * 7;
    const rot = (i % 2 === 0 ? -0.6 : 0.6) + (hash2D(i, 9.2) - 0.5) * 0.5;

    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(rot);
    const grad = ctx.createLinearGradient(-rx, 0, rx, 0);
    grad.addColorStop(0, '#1e4a18');
    grad.addColorStop(0.5, cols[i % cols.length]);
    grad.addColorStop(1, '#78cf59');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(-rx, 0);
    ctx.quadraticCurveTo(0, -ry * 1.2, rx, 0);
    ctx.quadraticCurveTo(0, ry * 1.2, -rx, 0);
    ctx.fill();

    ctx.strokeStyle = 'rgba(190, 240, 145, 0.4)';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(-rx * 0.7, 0);
    ctx.lineTo(rx * 0.7, 0);
    ctx.stroke();
    ctx.restore();
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Alpha-masked botanical leaf cluster card texture for fractal trees.
 */
export function createLeafCardTexture(): THREE.CanvasTexture {
  const size = 512;
  const [c, ctx] = makeCanvas(size, size);
  ctx.clearRect(0, 0, size, size);

  // 42-leaf dense botanical spray: full central coverage + crisp alpha-cutout outer leaf tips
  const palette = ['#4d993f', '#3f8535', '#5db04b', '#6ec257', '#38752e', '#7acc5e'];
  for (let i = 0; i < 42; i++) {
    const t = i / 42;
    const angle = t * Math.PI * 2 * 2.4 + hash2D(i, 1.3) * 0.55;
    const radius = i < 14 ? hash2D(i, 2.7) * 72 : 68 + hash2D(i, 4.9) * 112;
    const lx = size * 0.5 + Math.cos(angle) * radius;
    const ly = size * 0.5 + Math.sin(angle) * radius * 0.88;
    const rx = 56 + hash2D(i, 6.1) * 32;
    const ry = rx * (0.48 + hash2D(i, 8.4) * 0.14);
    const rot = angle + (hash2D(i, 11.2) - 0.5) * 0.75;
    const baseCol = palette[i % palette.length];

    ctx.save();
    ctx.translate(lx, ly);
    ctx.rotate(rot);

    // Subtle underside shadow for depth between overlapping leaves
    ctx.fillStyle = 'rgba(14, 38, 16, 0.35)';
    ctx.beginPath();
    ctx.moveTo(-rx, 3);
    ctx.quadraticCurveTo(0, -ry * 1.12 + 3, rx, 3);
    ctx.quadraticCurveTo(0, ry * 1.12 + 3, -rx, 3);
    ctx.fill();

    // Multi-stop leaf blade gradient (rich shaded base -> sunlit tip)
    const grad = ctx.createLinearGradient(-rx, -ry * 0.3, rx, ry * 0.4);
    grad.addColorStop(0, '#2a5e22');
    grad.addColorStop(0.45, baseCol);
    grad.addColorStop(1, '#92e670');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(-rx, 0);
    ctx.quadraticCurveTo(-rx * 0.2, -ry * 1.18, rx, 0);
    ctx.quadraticCurveTo(-rx * 0.2, ry * 1.18, -rx, 0);
    ctx.fill();

    // Central midrib + 3 pairs of lateral veins
    ctx.strokeStyle = 'rgba(210, 250, 160, 0.48)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-rx * 0.78, 0);
    ctx.lineTo(rx * 0.78, 0);
    for (const vx of [-0.32, 0.02, 0.36]) {
      const px = rx * vx;
      ctx.moveTo(px, 0);
      ctx.lineTo(px + rx * 0.2, -ry * 0.56);
      ctx.moveTo(px, 0);
      ctx.lineTo(px + rx * 0.2, ry * 0.56);
    }
    ctx.stroke();
    ctx.restore();
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Alpha-masked wildflower card texture (256x256 RGBA) with white/cream petals
 * so InstancedMesh.setColorAt() tints blossoms naturally while keeping green stem & golden center.
 */
export function createFlowerCardTexture(): THREE.CanvasTexture {
  const size = 256;
  const [c, ctx] = makeCanvas(size, size);
  ctx.clearRect(0, 0, size, size);

  // Green stem
  ctx.strokeStyle = '#3b7a2c';
  ctx.lineWidth = 10;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(128, 250);
  ctx.quadraticCurveTo(122, 185, 128, 118);
  ctx.stroke();

  // Two basal leaves
  for (const dir of [-1, 1]) {
    ctx.save();
    ctx.translate(128, 212);
    ctx.rotate(dir * 0.65);
    const lGrad = ctx.createLinearGradient(0, 0, dir * 56, -24);
    lGrad.addColorStop(0, '#2b5e20');
    lGrad.addColorStop(1, '#68b849');
    ctx.fillStyle = lGrad;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.quadraticCurveTo(dir * 28, -26, dir * 58, -10);
    ctx.quadraticCurveTo(dir * 28, 14, 0, 0);
    ctx.fill();
    ctx.restore();
  }

  // 6 layered blossom petals (tinted by instance color)
  const cx = 128;
  const cy = 96;
  for (let p = 0; p < 6; p++) {
    const ang = (p / 6) * Math.PI * 2 - Math.PI / 2;
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(ang);
    const pGrad = ctx.createRadialGradient(0, -34, 4, 0, -36, 42);
    pGrad.addColorStop(0, '#ffffff');
    pGrad.addColorStop(0.75, '#f1f5f9');
    pGrad.addColorStop(1, '#cbd5e1');
    ctx.fillStyle = pGrad;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.quadraticCurveTo(-24, -40, 0, -68);
    ctx.quadraticCurveTo(24, -40, 0, 0);
    ctx.fill();

    // Subtle petal crease
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.35)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, -10);
    ctx.lineTo(0, -52);
    ctx.stroke();
    ctx.restore();
  }

  // Warm golden pollen center
  const centerGrad = ctx.createRadialGradient(cx - 3, cy - 3, 2, cx, cy, 18);
  centerGrad.addColorStop(0, '#fef08a');
  centerGrad.addColorStop(0.65, '#f59e0b');
  centerGrad.addColorStop(1, '#b45309');
  ctx.fillStyle = centerGrad;
  ctx.beginPath();
  ctx.arc(cx, cy, 17, 0, Math.PI * 2);
  ctx.fill();

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Detailed corkboard + pinned parchment poster texture for town Notice Boards.
 */
export function createNoticeBoardTexture(
  title: string,
  line1: string,
  line2: string,
  accentHex = '#b91c1c'
): THREE.CanvasTexture {
  const w = 256;
  const h = 160;
  const [c, ctx] = makeCanvas(w, h);

  // Warm textured corkboard background
  ctx.fillStyle = '#8b5a2b';
  ctx.fillRect(0, 0, w, h);
  for (let i = 0; i < 180; i++) {
    const px = hash2D(i * 3.1, 1.9) * w;
    const py = hash2D(i * 7.3, 4.2) * h;
    ctx.fillStyle = i % 2 === 0 ? 'rgba(255, 220, 175, 0.12)' : 'rgba(45, 22, 8, 0.14)';
    ctx.fillRect(px, py, 3, 3);
  }

  // Main pinned cream parchment notice
  ctx.fillStyle = 'rgba(0, 0, 0, 0.25)';
  ctx.fillRect(20, 18, 152, 126);
  ctx.fillStyle = '#fef6e4';
  ctx.fillRect(16, 14, 152, 126);
  ctx.fillStyle = accentHex;
  ctx.fillRect(16, 14, 152, 24);

  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 12px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(title, 92, 26, 140);

  ctx.fillStyle = '#1e293b';
  ctx.font = 'bold 10px sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(line1, 24, 56, 136);
  ctx.fillStyle = '#475569';
  ctx.font = '10px sans-serif';
  ctx.fillText(line2, 24, 74, 136);

  // Decorative lines on parchment
  ctx.fillStyle = '#cbd5e1';
  ctx.fillRect(24, 92, 120, 3);
  ctx.fillRect(24, 104, 100, 3);
  ctx.fillRect(24, 116, 112, 3);

  // Secondary pinned sticky note on the right
  ctx.save();
  ctx.translate(210, 62);
  ctx.rotate(0.08);
  ctx.fillStyle = 'rgba(0, 0, 0, 0.22)';
  ctx.fillRect(-26, -26, 56, 60);
  ctx.fillStyle = '#fef08a';
  ctx.fillRect(-28, -28, 56, 60);
  ctx.fillStyle = '#78350f';
  ctx.fillRect(-20, -10, 40, 3);
  ctx.fillRect(-20, 0, 32, 3);
  ctx.fillRect(-20, 10, 36, 3);
  ctx.restore();

  // Red & gold pushpins
  const pins = [
    { x: 24, y: 20, col: '#ef4444' },
    { x: 160, y: 20, col: '#ef4444' },
    { x: 208, y: 38, col: '#f59e0b' },
  ];
  for (const pin of pins) {
    ctx.fillStyle = pin.col;
    ctx.beginPath();
    ctx.arc(pin.x, pin.y, 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(pin.x - 1, pin.y - 1, 1.3, 0, Math.PI * 2);
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Animated water normal map for lake & fountain ripples.
 */
export function createWaterNormalTexture(): THREE.CanvasTexture {
  const size = 256;
  const [c, ctx] = makeCanvas(size, size);
  const img = ctx.createImageData(size, size);

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const idx = (y * size + x) * 4;
      const u = (x / size) * Math.PI * 2;
      const v = (y / size) * Math.PI * 2;
      const dx =
        Math.cos(u * 3 + v * 2) * 0.35 +
        Math.cos(u * 7 - v * 5) * 0.18 +
        (fbm(x * 0.09, y * 0.09, 3) - 0.5) * 0.4;
      const dy =
        Math.sin(u * 2 - v * 4) * 0.35 +
        Math.sin(u * 6 + v * 6) * 0.18 +
        (fbm(x * 0.09 + 11.3, y * 0.09 + 7.1, 3) - 0.5) * 0.4;

      const nx = Math.max(-1, Math.min(1, dx));
      const ny = Math.max(-1, Math.min(1, dy));
      const nz = Math.sqrt(Math.max(0.01, 1 - nx * nx - ny * ny));

      img.data[idx] = Math.floor((nx * 0.5 + 0.5) * 255);
      img.data[idx + 1] = Math.floor((ny * 0.5 + 0.5) * 255);
      img.data[idx + 2] = Math.floor((nz * 0.5 + 0.5) * 255);
      img.data[idx + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  return finalizeTexture(c, 4, 4, false);
}

/**
 * Splat-map texture (RGBA) derived from TileMap 36x30 grid:
 * R = Cobblestone path weight
 * G = Tall grass / wild meadow weight
 * B = Cliff rock / stairs stone weight
 * A = Dirt / shoreline transition weight
 */
export function createTerrainSplatTexture(): THREE.CanvasTexture {
  const scale = 8; // 288 x 240 smooth splat map
  const w = MAP_WIDTH * scale;
  const h = MAP_HEIGHT * scale;
  const [c, ctx] = makeCanvas(w, h);
  const img = ctx.createImageData(w, h);

  for (let py = 0; py < h; py++) {
    for (let px = 0; px < w; px++) {
      const tx = px / scale;
      const ty = py / scale;
      const gx = Math.max(0, Math.min(MAP_WIDTH - 1, Math.floor(tx)));
      const gy = Math.max(0, Math.min(MAP_HEIGHT - 1, Math.floor(ty)));
      const cell = tileMap.grid[gy][gx];

      let pathW = 0;
      let tallW = 0;
      let rockW = 0;
      let dirtW = 0;

      if (cell.type === 'path') pathW = 1;
      else if (cell.type === 'tallgrass') tallW = 1;
      else if (cell.type === 'cliff' || cell.type === 'stairs') rockW = 1;
      else if (cell.type === 'water') dirtW = 1;

      // Soften edges with neighbor sampling + noise
      const n = (fbm(tx * 1.4, ty * 1.4, 3) - 0.5) * 0.35;
      const neighbors = [
        tileMap.grid[Math.max(0, gy - 1)]?.[gx],
        tileMap.grid[Math.min(MAP_HEIGHT - 1, gy + 1)]?.[gx],
        tileMap.grid[gy]?.[Math.max(0, gx - 1)],
        tileMap.grid[gy]?.[Math.min(MAP_WIDTH - 1, gx + 1)],
      ];
      for (const nb of neighbors) {
        if (!nb) continue;
        if (nb.type === 'path') pathW += 0.14;
        if (nb.type === 'tallgrass') tallW += 0.14;
        if (nb.type === 'cliff' || nb.type === 'stairs') rockW += 0.14;
        if (nb.type === 'water') dirtW += 0.25;
      }

      const idx = (py * w + px) * 4;
      const finalPath = cell.type === 'path' ? 1.0 : Math.max(0, Math.min(1, pathW / 1.56 + n * 0.15));
      const finalTall = cell.type === 'tallgrass' ? 1.0 : Math.max(0, Math.min(1, tallW / 1.56 + n * 0.2));
      const finalRock = (cell.type === 'cliff' || cell.type === 'stairs') ? 1.0 : Math.max(0, Math.min(1, rockW / 1.56 + n * 0.12));
      img.data[idx] = Math.floor(finalPath * 255);
      img.data[idx + 1] = Math.floor(finalTall * 255);
      img.data[idx + 2] = Math.floor(finalRock * 255);
      img.data[idx + 3] = Math.max(0, Math.min(255, Math.floor((dirtW / 1.5 + Math.abs(n) * 0.2) * 255)));
    }
  }

  ctx.putImageData(img, 0, 0);
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.ClampToEdgeWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.minFilter = THREE.LinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.needsUpdate = true;
  return tex;
}
