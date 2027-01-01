import * as THREE from 'three';

export type PokemonTextureSpecies =
  | 'bulbasaur'
  | 'charmander'
  | 'squirtle'
  | 'eevee'
  | 'jigglypuff'
  | 'pikachu'
  | 'snorlax'
  | 'psyduck';

interface SurfaceTexSet {
  map: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
  bumpScale: number;
}

type SurfaceStyle = 'fur' | 'scales' | 'shell';

const cachedSets: Partial<Record<SurfaceStyle, SurfaceTexSet>> = {};

function seededNoise(x: number, y: number, seed: number): number {
  const n = Math.sin(x * 127.1 + y * 311.7 + seed * 74.7) * 43758.5453123;
  return n - Math.floor(n);
}

function createCanvasTexture(
  size: number,
  draw: (ctx: CanvasRenderingContext2D, size: number) => void,
  srgb: boolean
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    draw(ctx, size);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3, 3);
  if (srgb) {
    tex.colorSpace = THREE.SRGBColorSpace;
  }
  tex.needsUpdate = true;
  return tex;
}

function getSurfaceSet(style: SurfaceStyle): SurfaceTexSet | null {
  if (typeof document === 'undefined') return null;
  const existing = cachedSets[style];
  if (existing) return existing;

  const size = 128;

  if (style === 'fur') {
    // High-key neutral albedo variation (preserves base material color)
    const map = createCanvasTexture(
      size,
      (ctx, s) => {
        ctx.fillStyle = '#f6f6f6';
        ctx.fillRect(0, 0, s, s);
        for (let i = 0; i < 900; i++) {
          const x = seededNoise(i, 1, 11) * s;
          const y = seededNoise(i, 2, 11) * s;
          const len = 3 + seededNoise(i, 3, 11) * 5;
          const bright = seededNoise(i, 4, 11) > 0.45 ? 255 : 228;
          ctx.strokeStyle = `rgba(${bright},${bright},${bright},0.32)`;
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.moveTo(x, y);
          ctx.lineTo(x + (seededNoise(i, 5, 11) - 0.5) * 2.2, y + len);
          ctx.stroke();
        }
      },
      true
    );

    const bumpMap = createCanvasTexture(
      size,
      (ctx, s) => {
        ctx.fillStyle = '#808080';
        ctx.fillRect(0, 0, s, s);
        for (let i = 0; i < 1000; i++) {
          const x = seededNoise(i, 1, 17) * s;
          const y = seededNoise(i, 2, 17) * s;
          const len = 3 + seededNoise(i, 3, 17) * 5;
          const v = Math.floor(110 + seededNoise(i, 4, 17) * 110);
          ctx.strokeStyle = `rgba(${v},${v},${v},0.45)`;
          ctx.lineWidth = 1.1;
          ctx.beginPath();
          ctx.moveTo(x, y);
          ctx.lineTo(x + (seededNoise(i, 5, 17) - 0.5) * 2.0, y + len);
          ctx.stroke();
        }
      },
      false
    );

    const roughnessMap = createCanvasTexture(
      size,
      (ctx, s) => {
        ctx.fillStyle = '#c8c8c8';
        ctx.fillRect(0, 0, s, s);
        for (let i = 0; i < 550; i++) {
          const x = seededNoise(i, 1, 23) * s;
          const y = seededNoise(i, 2, 23) * s;
          const v = Math.floor(170 + seededNoise(i, 3, 23) * 65);
          ctx.fillStyle = `rgba(${v},${v},${v},0.35)`;
          ctx.fillRect(x, y, 2, 4);
        }
      },
      false
    );

    const set: SurfaceTexSet = { map, bumpMap, roughnessMap, bumpScale: 0.014 };
    cachedSets.fur = set;
    return set;
  }

  if (style === 'scales') {
    const map = createCanvasTexture(
      size,
      (ctx, s) => {
        ctx.fillStyle = '#f5f5f5';
        ctx.fillRect(0, 0, s, s);
        for (let i = 0; i < 360; i++) {
          const x = seededNoise(i, 1, 31) * s;
          const y = seededNoise(i, 2, 31) * s;
          const r = 1.8 + seededNoise(i, 3, 31) * 2.8;
          const v = seededNoise(i, 4, 31) > 0.5 ? 255 : 226;
          ctx.fillStyle = `rgba(${v},${v},${v},0.28)`;
          ctx.beginPath();
          ctx.arc(x, y, r, 0, Math.PI * 2);
          ctx.fill();
        }
      },
      true
    );

    const bumpMap = createCanvasTexture(
      size,
      (ctx, s) => {
        ctx.fillStyle = '#7c7c7c';
        ctx.fillRect(0, 0, s, s);
        for (let i = 0; i < 380; i++) {
          const x = seededNoise(i, 1, 37) * s;
          const y = seededNoise(i, 2, 37) * s;
          const r = 2.0 + seededNoise(i, 3, 37) * 3.0;
          const v = Math.floor(135 + seededNoise(i, 4, 37) * 90);
          ctx.fillStyle = `rgba(${v},${v},${v},0.42)`;
          ctx.beginPath();
          ctx.arc(x, y, r, 0, Math.PI * 2);
          ctx.fill();
        }
      },
      false
    );

    const roughnessMap = createCanvasTexture(
      size,
      (ctx, s) => {
        ctx.fillStyle = '#a8a8a8';
        ctx.fillRect(0, 0, s, s);
        for (let i = 0; i < 300; i++) {
          const x = seededNoise(i, 1, 41) * s;
          const y = seededNoise(i, 2, 41) * s;
          const r = 2.0 + seededNoise(i, 3, 41) * 2.5;
          const v = Math.floor(135 + seededNoise(i, 4, 41) * 75);
          ctx.fillStyle = `rgba(${v},${v},${v},0.35)`;
          ctx.beginPath();
          ctx.arc(x, y, r, 0, Math.PI * 2);
          ctx.fill();
        }
      },
      false
    );

    const set: SurfaceTexSet = { map, bumpMap, roughnessMap, bumpScale: 0.012 };
    cachedSets.scales = set;
    return set;
  }

  // 'shell' / plant bulb ridges
  const map = createCanvasTexture(
    size,
    (ctx, s) => {
      ctx.fillStyle = '#f2f2f2';
      ctx.fillRect(0, 0, s, s);
      for (let y = 0; y < s; y += 8) {
        const v = (y / 8) % 2 === 0 ? 250 : 225;
        ctx.fillStyle = `rgba(${v},${v},${v},0.28)`;
        ctx.fillRect(0, y, s, 4);
      }
      for (let i = 0; i < 240; i++) {
        const x = seededNoise(i, 1, 53) * s;
        const y = seededNoise(i, 2, 53) * s;
        ctx.fillStyle = 'rgba(215,215,215,0.22)';
        ctx.fillRect(x, y, 3, 3);
      }
    },
    true
  );

  const bumpMap = createCanvasTexture(
    size,
    (ctx, s) => {
      ctx.fillStyle = '#808080';
      ctx.fillRect(0, 0, s, s);
      for (let y = 0; y < s; y += 8) {
        ctx.fillStyle = 'rgba(210,210,210,0.35)';
        ctx.fillRect(0, y, s, 3);
      }
    },
    false
  );

  const roughnessMap = createCanvasTexture(
    size,
    (ctx, s) => {
      ctx.fillStyle = '#9c9c9c';
      ctx.fillRect(0, 0, s, s);
      for (let i = 0; i < 220; i++) {
        const x = seededNoise(i, 1, 59) * s;
        const y = seededNoise(i, 2, 59) * s;
        ctx.fillStyle = 'rgba(180,180,180,0.3)';
        ctx.fillRect(x, y, 4, 4);
      }
    },
    false
  );

  const set: SurfaceTexSet = { map, bumpMap, roughnessMap, bumpScale: 0.018 };
  cachedSets.shell = set;
  return set;
}

const SKIP_PART_RE = /eye|sclera|iris|pupil|shine|flame|tooth|teeth|claw|bill|beak/i;
const SHELL_PART_RE = /bulb|shell|carapace|leaf/i;

function baseStyleForSpecies(species: PokemonTextureSpecies): SurfaceStyle {
  if (species === 'bulbasaur' || species === 'charmander' || species === 'squirtle') {
    return 'scales';
  }
  return 'fur';
}

/**
 * Applies lightweight shared procedural CanvasTextures (albedo grain, bumpMap, roughnessMap)
 * to Sculta-generated Pokemon meshes so they have organic surface shading at zero extra draw calls.
 */
export function applyPokemonSurfaceTextures(
  root: THREE.Object3D,
  species: PokemonTextureSpecies
): void {
  const defaultStyle = baseStyleForSpecies(species);

  root.traverse((obj) => {
    if (!(obj as THREE.Mesh).isMesh) return;
    const mesh = obj as THREE.Mesh;
    const mat = mesh.material;
    if (!mat || Array.isArray(mat)) return;
    if (!(mat instanceof THREE.MeshStandardMaterial)) return;

    const partName = `${mesh.name} ${mat.name}`;
    if (SKIP_PART_RE.test(partName)) return;

    // Skip if already textured by an imported GLB
    if (mat.map && mat.bumpMap) return;

    const style: SurfaceStyle = SHELL_PART_RE.test(partName) ? 'shell' : defaultStyle;
    const texSet = getSurfaceSet(style);
    if (!texSet) return;

    if (!mat.map) mat.map = texSet.map;
    if (!mat.bumpMap) {
      mat.bumpMap = texSet.bumpMap;
      mat.bumpScale = texSet.bumpScale;
    }
    if (!mat.roughnessMap) mat.roughnessMap = texSet.roughnessMap;
    mat.needsUpdate = true;
  });
}
