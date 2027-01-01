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
 * Alpha-masked botanical leaf cluster card texture for fractal trees.
 */
export function createLeafCardTexture(): THREE.CanvasTexture {
  const size = 256;
  const [c, ctx] = makeCanvas(size, size);
  ctx.clearRect(0, 0, size, size);

  const leaves = [
    { x: 128, y: 128, rx: 48, ry: 28, rot: 0.1, col: '#4a8f3e' },
    { x: 84, y: 102, rx: 42, ry: 24, rot: -0.6, col: '#3c7d32' },
    { x: 172, y: 104, rx: 42, ry: 24, rot: 0.6, col: '#57a347' },
    { x: 96, y: 158, rx: 40, ry: 22, rot: -0.35, col: '#3f8434' },
    { x: 162, y: 158, rx: 40, ry: 22, rot: 0.38, col: '#60ad4f' },
    { x: 128, y: 74, rx: 38, ry: 24, rot: 1.55, col: '#5fa84d' },
    { x: 128, y: 182, rx: 34, ry: 20, rot: 1.48, col: '#356e2b' },
  ];

  for (const lf of leaves) {
    ctx.save();
    ctx.translate(lf.x, lf.y);
    ctx.rotate(lf.rot);
    const grad = ctx.createRadialGradient(-8, -4, 4, 0, 0, lf.rx);
    grad.addColorStop(0, '#78c85e');
    grad.addColorStop(0.6, lf.col);
    grad.addColorStop(1, '#26531e');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.ellipse(0, 0, lf.rx, lf.ry, 0, 0, Math.PI * 2);
    ctx.fill();

    // Central vein
    ctx.strokeStyle = 'rgba(180, 235, 130, 0.35)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-lf.rx * 0.75, 0);
    ctx.lineTo(lf.rx * 0.75, 0);
    ctx.stroke();
    ctx.restore();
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
