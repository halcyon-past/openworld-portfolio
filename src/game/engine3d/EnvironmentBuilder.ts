import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/examples/jsm/loaders/DRACOLoader.js';
import { Reflector } from 'three/examples/jsm/objects/Reflector.js';
import { applyPokemonSurfaceTextures } from './pokemonTextures';
import { MAP_WIDTH, MAP_HEIGHT, tileMap } from '../engine/TileMap';
import { ShowcaseProject } from '@/data/portfolioData';
import {
  TILE_SIZE_3D,
  WORLD_WIDTH,
  WORLD_HEIGHT,
  CLIFF_HEIGHT,
  WATER_LEVEL,
  getTerrainHeight,
  tileToWorld,
} from './constants';
import {
  createWoodTextures,
  createMetalTextures,
  createPlasterTextures,
  createLeafCardTexture,
  createFlowerCardTexture,
  createNoticeBoardTexture,
  createWaterNormalTexture,
  createTerrainSplatTexture,
  PBRTextureSet,
} from './ProceduralTextures';
import { buildAllTownBuildings, createBeveledBox } from './BuildingFactory';

export interface Duck3D {
  group: THREE.Group;
  x: number;
  z: number;
  targetX: number;
  targetZ: number;
  speed: number;
  variant: 'yellow' | 'mallard';
  phase: number;
  rippleMesh: THREE.Mesh;
}

export interface BuiltEnvironment {
  sunLight: THREE.DirectionalLight;
  sunDir: THREE.Vector3;
  hemiLight: THREE.HemisphereLight;
  skyUniforms: {
    uTime: { value: number };
    uSunDir: { value: THREE.Vector3 };
    uNightFactor: { value: number };
    uSunsetFactor: { value: number };
  };
  grassMaterial: THREE.MeshStandardMaterial;
  leafMaterial: THREE.MeshStandardMaterial;
  waterReflector: Reflector | null;
  waterSurface: THREE.Mesh;
  waterNormalTex: THREE.CanvasTexture;
  footballMesh: THREE.Group;
  goalBox: { minX: number; maxX: number; minZ: number; maxZ: number };
  tvScreenMesh: THREE.Mesh;
  tvScreenCanvas: HTMLCanvasElement;
  tvScreenCtx: CanvasRenderingContext2D;
  tvScreenTexture: THREE.CanvasTexture;
  ducks: Duck3D[];
  volumetricGroup: THREE.Group;
  gojoGroup: THREE.Group;
  toggleGojoDomain: () => boolean;
  setTimeOfDay: (mode: 'day' | 'sunset' | 'night') => void;
  updateParticles: (dt: number, elapsed: number, playerPos: THREE.Vector3, isMoving: boolean, inTallGrass: boolean) => void;
  updateGoalNet: (dt: number, elapsed: number, ballPos: THREE.Vector3, ballVel: THREE.Vector3) => void;
  triggerGoalNetRipple: (worldX: number, worldY: number, strength?: number) => void;
  updateTVScreen: (proj: ShowcaseProject) => void;
  dispose: () => void;
}

/**
 * Fast 2D Poisson Disk Sampling inside a rectangular region.
 */
function poissonDiskSample(
  width: number,
  height: number,
  minDist: number,
  maxPoints: number,
  seed = 42
): Array<{ x: number; z: number }> {
  let s = seed;
  const rand = () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };

  const cellSize = minDist / Math.SQRT2;
  const cols = Math.ceil(width / cellSize);
  const rows = Math.ceil(height / cellSize);
  const grid = new Int32Array(cols * rows).fill(-1);
  const points: Array<{ x: number; z: number }> = [];
  const active: number[] = [];

  const first = { x: width * 0.5, z: height * 0.5 };
  points.push(first);
  active.push(0);
  grid[Math.floor(first.z / cellSize) * cols + Math.floor(first.x / cellSize)] = 0;

  while (active.length > 0 && points.length < maxPoints) {
    const idx = Math.floor(rand() * active.length);
    const pt = points[active[idx]];
    let found = false;

    for (let k = 0; k < 16; k++) {
      const ang = rand() * Math.PI * 2;
      const rad = minDist * (1 + rand());
      const nx = pt.x + Math.cos(ang) * rad;
      const nz = pt.z + Math.sin(ang) * rad;
      if (nx < 1 || nx >= width - 1 || nz < 1 || nz >= height - 1) continue;

      const gx = Math.floor(nx / cellSize);
      const gz = Math.floor(nz / cellSize);
      let ok = true;
      for (let dz = -2; dz <= 2 && ok; dz++) {
        for (let dx = -2; dx <= 2 && ok; dx++) {
          const cx = gx + dx;
          const cz = gz + dz;
          if (cx >= 0 && cx < cols && cz >= 0 && cz < rows) {
            const pIdx = grid[cz * cols + cx];
            if (pIdx !== -1) {
              const other = points[pIdx];
              const d2 = (other.x - nx) ** 2 + (other.z - nz) ** 2;
              if (d2 < minDist * minDist) ok = false;
            }
          }
        }
      }

      if (ok) {
        const newIdx = points.length;
        points.push({ x: nx, z: nz });
        active.push(newIdx);
        grid[gz * cols + gx] = newIdx;
        found = true;
        break;
      }
    }

    if (!found) {
      active.splice(idx, 1);
    }
  }
  return points;
}

export function buildEnvironment(
  scene: THREE.Scene,
  renderer: THREE.WebGLRenderer,
  enableWaterReflections = true
): BuiltEnvironment {
  const disposables: Array<{ dispose: () => void }> = [];
  const track = <T extends { dispose: () => void }>(d: T): T => {
    disposables.push(d);
    return d;
  };

  // Shared PBR texture sets
  const woodTex: PBRTextureSet = createWoodTextures('#8a5730', 2, 2);
  const darkWoodTex: PBRTextureSet = createWoodTextures('#57341a', 2, 2);
  const metalTex: PBRTextureSet = createMetalTextures('#98a6b8', 2, 2);
  const plasterTex: PBRTextureSet = createPlasterTextures('#f4efe6', 3, 2);
  const barkTex: PBRTextureSet = createWoodTextures('#4b382a', 1, 3);
  const leafCardTex = track(createLeafCardTexture());
  const flowerCardTex = track(createFlowerCardTexture());
  const waterNormalTex = track(createWaterNormalTexture());
  const splatTex = track(createTerrainSplatTexture());

  [woodTex, darkWoodTex, metalTex, plasterTex, barkTex].forEach((t) => {
    track(t.map);
    track(t.bumpMap);
    track(t.roughnessMap);
  });

  // 1. Sky Dome + Golden-Angle Sun + GI Hemisphere + PMREM IBL
  const sunDir = new THREE.Vector3(0.68, 0.50, 0.52).normalize();
  const skyUniforms = {
    uTime: { value: 0 },
    uSunDir: { value: sunDir.clone() },
    uNightFactor: { value: 0 },
    uSunsetFactor: { value: 0 },
    uDomainFactor: { value: 0 },
  };

  const skyGeom = track(new THREE.SphereGeometry(280, 32, 20));
  const skyMat = track(
    new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      fog: false,
      uniforms: skyUniforms,
      vertexShader: `
        varying vec3 vWorldDir;
        void main() {
          vec4 wp = modelMatrix * vec4(position, 1.0);
          vWorldDir = normalize(position);
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: `
        uniform float uTime;
        uniform vec3 uSunDir;
        uniform float uNightFactor;
        uniform float uSunsetFactor;
        uniform float uDomainFactor;
        varying vec3 vWorldDir;

        float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
        float noise(vec2 p) {
          vec2 i = floor(p); vec2 f = fract(p);
          vec2 u = f*f*(3.0-2.0*f);
          return mix(mix(hash(i), hash(i+vec2(1.0,0.0)), u.x),
                     mix(hash(i+vec2(0.0,1.0)), hash(i+vec2(1.0,1.0)), u.x), u.y);
        }

        void main() {
          vec3 d = normalize(vWorldDir);
          float h = clamp(d.y, 0.0, 1.0);

          vec3 dayZen = vec3(0.14, 0.42, 0.78);
          vec3 dayMid = vec3(0.44, 0.69, 0.90);
          vec3 dayHor = vec3(0.76, 0.84, 0.90);

          vec3 sunZen = vec3(0.16, 0.22, 0.48);
          vec3 sunMid = vec3(0.72, 0.38, 0.36);
          vec3 sunHor = vec3(0.96, 0.62, 0.36);

          vec3 nightZen = vec3(0.02, 0.04, 0.10);
          vec3 nightMid = vec3(0.04, 0.08, 0.18);
          vec3 nightHor = vec3(0.08, 0.12, 0.22);

          vec3 domZen = vec3(0.08, 0.02, 0.16);
          vec3 domMid = vec3(0.22, 0.06, 0.42);
          vec3 domHor = vec3(0.36, 0.12, 0.56);

          vec3 zenith = mix(mix(mix(dayZen, sunZen, uSunsetFactor), nightZen, uNightFactor), domZen, uDomainFactor);
          vec3 mid = mix(mix(mix(dayMid, sunMid, uSunsetFactor), nightMid, uNightFactor), domMid, uDomainFactor);
          vec3 horizon = mix(mix(mix(dayHor, sunHor, uSunsetFactor), nightHor, uNightFactor), domHor, uDomainFactor);

          vec3 col = mix(horizon, mid, smoothstep(0.0, 0.25, h));
          col = mix(col, zenith, smoothstep(0.22, 0.85, h));

          // Soft procedural clouds
          if (d.y > 0.02) {
            vec2 uv = d.xz / (d.y + 0.18) * 1.4 + vec2(uTime * 0.008, uTime * 0.003);
            float c = noise(uv * 2.0) * 0.6 + noise(uv * 4.5) * 0.4;
            float cloudMask = smoothstep(0.54, 0.84, c) * smoothstep(0.02, 0.20, d.y);
            vec3 cloudCol = mix(mix(mix(vec3(0.98, 0.96, 0.92), vec3(1.0, 0.72, 0.52), uSunsetFactor), vec3(0.16, 0.20, 0.32), uNightFactor), vec3(0.42, 0.18, 0.65), uDomainFactor);
            col = mix(col, cloudCol, cloudMask * 0.55);
          }

          // Twinkling night stars
          if (uNightFactor > 0.05 && d.y > 0.08) {
            float star = step(0.9965, hash(floor(d.xz / (d.y + 0.2) * 140.0)));
            col += vec3(0.9, 0.95, 1.0) * star * uNightFactor * (0.6 + 0.4 * sin(uTime * 3.0 + d.x * 50.0));
          }

          // Sun / Moon halo + disk
          float sunDot = max(dot(d, normalize(uSunDir)), 0.0);
          vec3 diskCol = mix(mix(vec3(1.0, 0.84, 0.60), vec3(0.65, 0.78, 1.0), uNightFactor), vec3(0.82, 0.52, 1.0), uDomainFactor);
          col += diskCol * pow(sunDot, 10.0) * (0.42 - uNightFactor * 0.22);
          col += diskCol * 1.3 * smoothstep(0.9985, 0.9996, sunDot) * 1.3;

          gl_FragColor = vec4(col, 1.0);
        }
      `,
    })
  );
  const skyDome = new THREE.Mesh(skyGeom, skyMat);
  skyDome.position.set(WORLD_WIDTH * 0.5, 0, WORLD_HEIGHT * 0.5);
  scene.add(skyDome);

  scene.fog = new THREE.FogExp2('#c2d6e6', 0.0052);

  // Bake PMREM environment IBL from sky dome
  const pmrem = new THREE.PMREMGenerator(renderer);
  const envScene = new THREE.Scene();
  const envSky = new THREE.Mesh(skyGeom, skyMat);
  envScene.add(envSky);
  const envRT = track(pmrem.fromScene(envScene, 0.04));
  scene.environment = envRT.texture;
  scene.environmentIntensity = 0.52;
  pmrem.dispose();

  const hemiLight = new THREE.HemisphereLight('#93c5fd', '#3a5228', 0.52);
  scene.add(hemiLight);

  const sunLight = new THREE.DirectionalLight('#ffe8c2', 2.55);
  sunLight.position.set(WORLD_WIDTH * 0.5 + sunDir.x * 52, sunDir.y * 52, WORLD_HEIGHT * 0.5 + sunDir.z * 52);
  sunLight.target.position.set(WORLD_WIDTH * 0.5, 0, WORLD_HEIGHT * 0.5);
  sunLight.castShadow = true;
  sunLight.shadow.mapSize.set(2048, 2048);
  sunLight.shadow.camera.near = 5;
  sunLight.shadow.camera.far = 140;
  sunLight.shadow.camera.left = -46;
  sunLight.shadow.camera.right = 46;
  sunLight.shadow.camera.top = 42;
  sunLight.shadow.camera.bottom = -42;
  sunLight.shadow.bias = -0.00045;
  sunLight.shadow.normalBias = 0.03;
  scene.add(sunLight);
  scene.add(sunLight.target);

  // 2. Terrain Mesh with Texture Splatting, Vertex Displacement & Per-Pixel Normal Relief
  const segX = 144;
  const segZ = 120;
  const terrainGeom = track(new THREE.PlaneGeometry(WORLD_WIDTH, WORLD_HEIGHT, segX, segZ));
  terrainGeom.rotateX(-Math.PI / 2);
  terrainGeom.translate(WORLD_WIDTH / 2, 0, WORLD_HEIGHT / 2);

  const posAttr = terrainGeom.attributes.position;
  for (let i = 0; i < posAttr.count; i++) {
    const wx = posAttr.getX(i);
    const wz = posAttr.getZ(i);
    posAttr.setY(i, getTerrainHeight(wx, wz));
  }
  terrainGeom.computeVertexNormals();

  const terrainMat = track(
    new THREE.MeshStandardMaterial({
      color: '#ffffff',
      roughness: 0.86,
      metalness: 0.02,
    })
  );

  terrainMat.onBeforeCompile = (shader) => {
    shader.uniforms.uSplatMap = { value: splatTex };
    shader.uniforms.uWorldSize = { value: new THREE.Vector2(WORLD_WIDTH, WORLD_HEIGHT) };

    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
        varying vec3 vTerrainWorldPos;`
      )
      .replace(
        '#include <worldpos_vertex>',
        `#include <worldpos_vertex>
        vTerrainWorldPos = (modelMatrix * vec4(transformed, 1.0)).xyz;`
      );

    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
        uniform sampler2D uSplatMap;
        uniform vec2 uWorldSize;
        varying vec3 vTerrainWorldPos;

        float tHash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
        float tNoise(vec2 p) {
          vec2 i = floor(p); vec2 f = fract(p);
          vec2 u = f*f*(3.0-2.0*f);
          return mix(mix(tHash(i), tHash(i+vec2(1.0,0.0)), u.x),
                     mix(tHash(i+vec2(0.0,1.0)), tHash(i+vec2(1.0,1.0)), u.x), u.y);
        }
        float grassBladePattern(vec2 p) {
          float b1 = tNoise(vec2(p.x * 26.0 + p.y * 9.0, p.y * 54.0));
          float b2 = tNoise(vec2(p.x * 52.0 - p.y * 12.0, p.y * 24.0));
          float clump = tNoise(p * 11.0);
          float blades = smoothstep(0.32, 0.78, b1 * 0.55 + b2 * 0.45);
          return blades * 0.72 + clump * 0.28;
        }
        float terrainRelief(vec2 p, vec4 splat) {
          float turf = grassBladePattern(p) * 0.65 + tNoise(p * 72.0) * 0.35;
          vec2 cobUV = p * 2.2;
          vec2 cobF = abs(fract(cobUV) - 0.5);
          float stone = 1.0 - smoothstep(0.36, 0.48, max(cobF.x, cobF.y));
          float r = tNoise(p * 2.0) * 0.6 + tNoise(p * 7.5) * 0.4;
          return mix(turf * 0.78, stone * 0.9, splat.r) + r * splat.b * 0.8;
        }`
      )
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
        vec2 splatUV = clamp(vTerrainWorldPos.xz / uWorldSize, 0.0, 1.0);
        vec4 splat = texture2D(uSplatMap, vec2(splatUV.x, 1.0 - splatUV.y));

        vec2 p = vTerrainWorldPos.xz;
        float n1 = tNoise(p * 1.4);
        float n2 = tNoise(p * 6.5);
        float n3 = tNoise(p * 18.0);
        float nMicro = tNoise(p * 68.0);
        float blades = grassBladePattern(p);
        float clover = smoothstep(0.68, 0.86, tNoise(p * 4.2 + 5.1));

        // Rich multi-scale meadow grass with dark root crevices, sunlit blade tips & clover patches
        vec3 deepTurf = vec3(0.11, 0.29, 0.09);
        vec3 midTurf = vec3(0.22, 0.47, 0.16);
        vec3 tipTurf = vec3(0.34, 0.62, 0.22);
        vec3 grassCol = mix(deepTurf, midTurf, clamp(n1 * 0.55 + n2 * 0.45, 0.0, 1.0));
        grassCol = mix(grassCol, tipTurf, blades * 0.62);
        grassCol = mix(grassCol, vec3(0.16, 0.42, 0.18), clover * 0.35);
        grassCol *= 0.86 + nMicro * 0.28;

        // Tall grass darker emerald
        vec3 tallCol = mix(vec3(0.08, 0.26, 0.10), vec3(0.20, 0.48, 0.18), blades);
        // Detailed cobblestone path with rounded stones & moss mortar
        vec2 cobUV = p * 2.2;
        float cobCell = tNoise(floor(cobUV) * 3.7);
        vec2 cobF = abs(fract(cobUV) - 0.5);
        float mortar = smoothstep(0.38, 0.48, max(cobF.x, cobF.y));
        vec3 stoneTone = mix(vec3(0.56, 0.53, 0.47), vec3(0.72, 0.68, 0.60), cobCell) * (0.88 + n3 * 0.18);
        vec3 cobbleCol = mix(stoneTone, vec3(0.32, 0.31, 0.26), mortar);
        // Cliff / rock strata
        vec3 rockCol = mix(vec3(0.38, 0.36, 0.33), vec3(0.54, 0.50, 0.44), n1 * 0.6 + n2 * 0.4);
        // Dirt / wet shoreline
        vec3 dirtCol = mix(vec3(0.42, 0.33, 0.22), vec3(0.28, 0.22, 0.15), n1);

        vec3 finalCol = grassCol;
        finalCol = mix(finalCol, tallCol, smoothstep(0.2, 0.85, splat.g));
        finalCol = mix(finalCol, rockCol, smoothstep(0.2, 0.85, splat.b));
        finalCol = mix(finalCol, dirtCol, smoothstep(0.2, 0.85, splat.a));
        finalCol = mix(finalCol, cobbleCol, smoothstep(0.15, 0.55, splat.r));

        diffuseColor.rgb *= finalCol;`
      )
      .replace(
        '#include <normal_fragment_maps>',
        `#include <normal_fragment_maps>
        vec2 sUV = clamp(vTerrainWorldPos.xz / uWorldSize, 0.0, 1.0);
        vec4 spN = texture2D(uSplatMap, vec2(sUV.x, 1.0 - sUV.y));
        float epsN = 0.028;
        float hC = terrainRelief(vTerrainWorldPos.xz, spN);
        float hX = terrainRelief(vTerrainWorldPos.xz + vec2(epsN, 0.0), spN);
        float hZ = terrainRelief(vTerrainWorldPos.xz + vec2(0.0, epsN), spN);
        vec3 worldPerturb = normalize(vec3((hC - hX) * 1.85, 1.0, (hC - hZ) * 1.85));
        normal = normalize(normal + (viewMatrix * vec4(worldPerturb.x, 0.0, worldPerturb.z, 0.0)).xyz * 0.55);`
      )
      .replace(
        '#include <roughnessmap_fragment>',
        `#include <roughnessmap_fragment>
        vec2 rUV = clamp(vTerrainWorldPos.xz / uWorldSize, 0.0, 1.0);
        vec4 spR = texture2D(uSplatMap, vec2(rUV.x, 1.0 - rUV.y));
        float pbrRough = 0.90;
        pbrRough = mix(pbrRough, 0.62, smoothstep(0.15, 0.6, spR.r)); // cobblestone mineral sheen
        pbrRough = mix(pbrRough, 0.78, smoothstep(0.2, 0.85, spR.b)); // cliff rock
        pbrRough = mix(pbrRough, 0.28, smoothstep(0.2, 0.85, spR.a)); // wet shoreline sheen
        roughnessFactor = pbrRough;`
      );
  };

  const terrainMesh = new THREE.Mesh(terrainGeom, terrainMat);
  terrainMesh.receiveShadow = true;
  scene.add(terrainMesh);

  // 2b. Surrounding 360m x 360m Rolling Valley & Distant Mountain Ridges (eliminates white void!)
  const outerSize = 360;
  const outerGeom = track(new THREE.PlaneGeometry(outerSize, outerSize, 96, 96));
  outerGeom.rotateX(-Math.PI / 2);
  outerGeom.translate(WORLD_WIDTH / 2, -0.05, WORLD_HEIGHT / 2);
  const oPos = outerGeom.attributes.position;
  for (let i = 0; i < oPos.count; i++) {
    const ox = oPos.getX(i);
    const oz = oPos.getZ(i);
    // Distance outside the 72x60 town rectangle
    const dx = Math.max(0, Math.max(-ox, ox - WORLD_WIDTH));
    const dz = Math.max(0, Math.max(-oz, oz - WORLD_HEIGHT));
    const distOut = Math.hypot(dx, dz);
    if (distOut < 0.5) {
      oPos.setY(i, -0.25); // slightly below town terrain so no z-fighting
    } else {
      const hillFactor = Math.min(1, (distOut - 2) / 55);
      const ridge =
        Math.sin(ox * 0.045) * Math.cos(oz * 0.042) * 8.5 +
        Math.sin(ox * 0.09 + oz * 0.07) * 4.2 +
        distOut * 0.16;
      oPos.setY(i, Math.max(-0.08, ridge * hillFactor * hillFactor));
    }
  }
  outerGeom.computeVertexNormals();
  const outerMat = track(
    new THREE.MeshStandardMaterial({
      map: plasterTex.map,
      bumpMap: plasterTex.bumpMap,
      bumpScale: 0.08,
      roughnessMap: plasterTex.roughnessMap,
      color: '#34612d',
      roughness: 0.88,
      metalness: 0.02,
    })
  );
  const outerTerrain = new THREE.Mesh(outerGeom, outerMat);
  outerTerrain.receiveShadow = true;
  scene.add(outerTerrain);

  // 3. North-East Cliff Stairs (Individual beveled stone steps at tx 27..28, ty 2)
  const stairGroup = new THREE.Group();
  const stepMat = track(
    new THREE.MeshStandardMaterial({
      map: plasterTex.map,
      bumpMap: plasterTex.bumpMap,
      bumpScale: 0.02,
      roughnessMap: plasterTex.roughnessMap,
      color: '#c9bfae',
      roughness: 0.85,
    })
  );
  const numSteps = 10;
  const stepW = TILE_SIZE_3D * 2.0;
  const stepD = TILE_SIZE_3D / numSteps;
  const stepH = CLIFF_HEIGHT / numSteps;
  const stepGeom = track(createBeveledBox(stepW, stepH * 1.1, stepD + 0.06, 0.025, 1));
    for (let s = 0; s < numSteps; s++) {
    const m = new THREE.Mesh(stepGeom, stepMat);
    m.position.set(28 * TILE_SIZE_3D, (s + 0.5) * stepH, (3 - (s + 0.5) / numSteps) * TILE_SIZE_3D);
    m.castShadow = true;
    m.receiveShadow = true;
    stairGroup.add(m);
  }
  // Iron handrails flanking the North-East cliff stairs
  const railMat = track(new THREE.MeshStandardMaterial({ color: '#1e293b', metalness: 0.72, roughness: 0.35 }));
  const railPostGeom = track(new THREE.CylinderGeometry(0.045, 0.045, 0.85, 8));
  const railBarLen = Math.hypot(TILE_SIZE_3D, CLIFF_HEIGHT);
  const railBarGeom = track(new THREE.CylinderGeometry(0.04, 0.04, railBarLen + 0.15, 8));
  const stairSlopeAngle = Math.atan2(CLIFF_HEIGHT, TILE_SIZE_3D);
  [-1.85, 1.85].forEach((sideOffset) => {
    const xPos = 28 * TILE_SIZE_3D + sideOffset;
    const postBot = new THREE.Mesh(railPostGeom, railMat);
    postBot.position.set(xPos, 0.42, 2.95 * TILE_SIZE_3D);
    const postTop = new THREE.Mesh(railPostGeom, railMat);
    postTop.position.set(xPos, CLIFF_HEIGHT + 0.42, 2.05 * TILE_SIZE_3D);
    const bar = new THREE.Mesh(railBarGeom, railMat);
    bar.position.set(xPos, CLIFF_HEIGHT * 0.5 + 0.82, 2.5 * TILE_SIZE_3D);
    bar.rotation.x = Math.PI / 2 + stairSlopeAngle;
    postBot.castShadow = true;
    postTop.castShadow = true;
    stairGroup.add(postBot, postTop, bar);
  });
  scene.add(stairGroup);

  // 4. South-West Lake (Planar Reflector + Animated Waves + Underwater Caustics + Flow-Map)
  const lakeW = 4.2 * TILE_SIZE_3D;
  const lakeH = 8.2 * TILE_SIZE_3D;
  const lakeCenterX = 3.0 * TILE_SIZE_3D;
  const lakeCenterZ = 25.0 * TILE_SIZE_3D;

  let waterReflector: Reflector | null = null;
  if (enableWaterReflections) {
    const reflGeom = track(new THREE.PlaneGeometry(lakeW * 0.94, lakeH * 0.94));
    waterReflector = new Reflector(reflGeom, {
      clipBias: 0.003,
      textureWidth: 512,
      textureHeight: 512,
      color: 0x2a4e61,
    });
    waterReflector.rotation.x = -Math.PI / 2;
    waterReflector.position.set(lakeCenterX, WATER_LEVEL - 0.025, lakeCenterZ);
    scene.add(waterReflector);
  }

  const waterUniforms = {
    uTime: { value: 0 },
    uSunDir: { value: sunDir },
    uNormalMap: { value: waterNormalTex },
  };
  const waterGeom = track(new THREE.PlaneGeometry(lakeW, lakeH, 32, 48));
  waterGeom.rotateX(-Math.PI / 2);
  const waterMat = track(
    new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      uniforms: waterUniforms,
      vertexShader: `
        uniform float uTime;
        varying vec2 vUv;
        varying vec3 vWorldPos;
        varying vec3 vWaveNorm;
        void main() {
          vUv = uv;
          vec3 p = position;
          // Gentle directional current ripples
          float w1 = sin(p.x * 2.6 + p.z * 1.4 - uTime * 2.0) * 0.011;
          float w2 = cos(p.x * 3.8 - p.z * 2.8 - uTime * 2.6) * 0.006;
          p.y += w1 + w2;
          vWaveNorm = normalize(vec3(-cos(p.x * 2.6 + p.z * 1.4 - uTime * 2.0) * 0.032, 1.0, sin(p.z * 2.8 - uTime * 2.6) * 0.028));
          vec4 wp = modelMatrix * vec4(p, 1.0);
          vWorldPos = wp.xyz;
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: `
        uniform float uTime;
        uniform vec3 uSunDir;
        uniform sampler2D uNormalMap;
        varying vec2 vUv;
        varying vec3 vWorldPos;
        varying vec3 vWaveNorm;

        float pHash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
        float pNoise(vec2 p) {
          vec2 i = floor(p); vec2 f = fract(p);
          vec2 u = f*f*(3.0-2.0*f);
          return mix(mix(pHash(i), pHash(i+vec2(1.0,0.0)), u.x),
                     mix(pHash(i+vec2(0.0,1.0)), pHash(i+vec2(1.0,1.0)), u.x), u.y);
        }
        float pFbm(vec2 p) {
          return pNoise(p) * 0.55 + pNoise(p * 2.13) * 0.30 + pNoise(p * 4.41) * 0.15;
        }

        float causticPattern(vec2 uv, float t) {
          vec2 p1 = uv * 5.0 + vec2(t * 0.25, t * 0.32);
          vec2 p2 = uv * 6.5 + vec2(-t * 0.21, t * 0.28);
          float c1 = sin(p1.x * 2.8 + sin(p1.y * 2.4)) * 0.5 + 0.5;
          float c2 = sin(p2.y * 3.1 + sin(p2.x * 2.2)) * 0.5 + 0.5;
          return pow(c1 * c2, 4.0);
        }

        void main() {
          // Organic rough shoreline noise so pond edge is never a straight rectangle
          float shoreNoise = (pFbm(vWorldPos.xz * 0.65) - 0.5) * 0.11;
          float edgeDist = min(min(vUv.x, 1.0 - vUv.x), min(vUv.y, 1.0 - vUv.y)) + shoreNoise;
          if (edgeDist < 0.0) discard;

          // Directional water flow (streaming gently along pond)
          vec2 flow1 = vUv * 2.6 + vec2(-uTime * 0.025, -uTime * 0.065);
          vec2 flow2 = vUv * 4.2 + vec2(uTime * 0.018, -uTime * 0.048);
          vec3 n1 = texture2D(uNormalMap, flow1).xyz * 2.0 - 1.0;
          vec3 n2 = texture2D(uNormalMap, flow2).xyz * 2.0 - 1.0;
          vec3 N = normalize(vWaveNorm + vec3(n1.x + n2.x, 0.0, n1.y + n2.y) * 0.18);

          vec3 V = normalize(cameraPosition - vWorldPos);
          float fresnel = pow(1.0 - max(dot(N, V), 0.0), 3.4);

          // Darker natural pond palette + subtle flowing current streaks
          float shallowMask = 1.0 - smoothstep(0.01, 0.22, edgeDist);
          float caust = causticPattern(vWorldPos.xz * 0.16, uTime) * shallowMask;
          float currentStreak = smoothstep(0.62, 0.88, pNoise(vWorldPos.xz * vec2(1.4, 0.5) + vec2(0.0, -uTime * 0.45)));

          vec3 deepCol = vec3(0.02, 0.11, 0.16);
          vec3 shallowCol = vec3(0.07, 0.21, 0.24);
          vec3 baseCol = mix(deepCol, shallowCol, shallowMask);
          baseCol += vec3(0.22, 0.44, 0.50) * caust * 0.10;
          baseCol += vec3(0.16, 0.34, 0.40) * currentStreak * 0.12;

          // Crisp sun glint & darker sky Fresnel reflection
          vec3 H = normalize(normalize(uSunDir) + V);
          float spec = pow(max(dot(N, H), 0.0), 150.0) * 0.75;
          vec3 skyRefl = vec3(0.32, 0.52, 0.66);
          vec3 col = mix(baseCol, skyRefl, fresnel * 0.45) + vec3(1.0, 0.94, 0.80) * spec;

          float edgeFeather = smoothstep(0.0, 0.045, edgeDist);
          float alpha = mix(0.58, 0.86, fresnel) * edgeFeather;
          gl_FragColor = vec4(col, alpha);
        }
      `,
    })
  );
  const waterSurface = new THREE.Mesh(waterGeom, waterMat);
  waterSurface.position.set(lakeCenterX, WATER_LEVEL, lakeCenterZ);
  waterSurface.receiveShadow = true;
  scene.add(waterSurface);

  // 4b. Swimming Psyducks & Squirtle in the Pond
  const ducks: Duck3D[] = [];
  const rippleGeom = track(new THREE.RingGeometry(0.22, 0.28, 24));
  rippleGeom.rotateX(-Math.PI / 2);

  const rippleMat = track(
    new THREE.MeshBasicMaterial({ color: '#e0f2fe', transparent: true, opacity: 0.45, side: THREE.DoubleSide })
  );

  const duckSpawns: Array<{ x: number; z: number; tx: number; tz: number; variant: 'yellow' | 'mallard' }> = [
    { x: 4.0, z: 45.0, tx: 7.5, tz: 49.0, variant: 'yellow' },
    { x: 7.5, z: 50.0, tx: 4.2, tz: 53.0, variant: 'mallard' },
    { x: 5.5, z: 54.0, tx: 7.8, tz: 47.0, variant: 'yellow' },
    { x: 4.2, z: 48.0, tx: 6.5, tz: 55.5, variant: 'yellow' },
  ];

  const pondGltfLoader = new GLTFLoader();
  let psyduckPromise: Promise<THREE.Group> | null = null;
  const getPsyduckModel = () => {
    if (!psyduckPromise) {
      psyduckPromise = pondGltfLoader.loadAsync('/models/psyduck.glb').then((g) => g.scene);
    }
    return psyduckPromise;
  };

  for (let i = 0; i < duckSpawns.length; i++) {
    const sp = duckSpawns[i];
    const g = new THREE.Group();
    const isPsy = sp.variant === 'yellow';
    const ripple = new THREE.Mesh(rippleGeom, rippleMat);
    ripple.position.y = 0.01;
    g.add(ripple);

    if (isPsy) {
      // Load Sculta Psyduck GLB once and clone for all 3 pond Psyducks
      getPsyduckModel()
        .then((sceneModel) => {
          const psy = sceneModel.clone(true);
          psy.rotation.y = Math.PI / 2; // align +Z forward to +X duck heading
          psy.position.y = -0.32; // submerge lower half so head, bill & 3 hairs bob above water
          psy.traverse((obj) => {
            if ((obj as THREE.Mesh).isMesh) {
              obj.castShadow = false;
              obj.receiveShadow = true;
            }
          });
          applyPokemonSurfaceTextures(psy, 'psyduck');
          g.add(psy);
        })
        .catch(() => {});
    } else {
      // Squirtle swimming in the pond alongside the Psyducks
      pondGltfLoader.load('/models/squirtle.glb', (gltf) => {
        const sq = gltf.scene;
        sq.rotation.y = Math.PI / 2; // align +Z forward to +X duck heading
        sq.position.y = -0.22; // submerge lower half so head & upper shell bob above water
        sq.traverse((obj) => {
          if ((obj as THREE.Mesh).isMesh) {
            obj.castShadow = false;
            obj.receiveShadow = true;
          }
        });
        applyPokemonSurfaceTextures(sq, 'squirtle');
        g.add(sq);
      });
    }

    g.position.set(sp.x, WATER_LEVEL + 0.04, sp.z);
    scene.add(g);
    ducks.push({
      group: g,
      x: sp.x,
      z: sp.z,
      targetX: sp.tx,
      targetZ: sp.tz,
      speed: 0.65 + i * 0.1,
      variant: sp.variant,
      phase: i * 1.4,
      rippleMesh: ripple,
    });
  }

  // 5. Poisson Disk Sampled Flowers, Pebbles, Short Lawn Grass & Distinct Tall-Grass Bushes
  const poissonPts = poissonDiskSample(WORLD_WIDTH, WORLD_HEIGHT, 0.65, 4200, 1337);
  const lawnGrassPositions: Array<{ x: number; y: number; z: number; scale: number; rot: number }> = [];
  const bushPositions: Array<{ x: number; y: number; z: number; scale: number; rot: number }> = [];
  const flowerPositions: Array<{ x: number; y: number; z: number; color: THREE.Color }> = [];
  const pebblePositions: Array<{ x: number; y: number; z: number; scale: number; rot: number }> = [];

  for (const pt of poissonPts) {
    const tx = Math.floor(pt.x / TILE_SIZE_3D);
    const ty = Math.floor(pt.z / TILE_SIZE_3D);
    const cell = tileMap.grid[ty]?.[tx];
    if (!cell || cell.solid || cell.type === 'path' || cell.type === 'water' || cell.type === 'stairs') continue;

    const wy = getTerrainHeight(pt.x, pt.z);
    if (cell.type === 'tallgrass') {
      bushPositions.push({
        x: pt.x,
        y: wy,
        z: pt.z,
        scale: 0.85 + ((pt.x * 7 + pt.z) % 0.45),
        rot: (pt.x * 3.1 + pt.z * 1.7) % (Math.PI * 2),
      });
    } else if (cell.type.startsWith('flower_')) {
      const col =
        cell.type === 'flower_red'
          ? new THREE.Color('#ef4444')
          : cell.type === 'flower_blue'
            ? new THREE.Color('#3b82f6')
            : new THREE.Color('#facc15');
      flowerPositions.push({ x: pt.x, y: wy, z: pt.z, color: col });
    } else if (cell.type === 'grass') {
      const r = Math.abs(Math.sin(pt.x * 12.9 + pt.z * 78.2));
      if (r > 0.72 && lawnGrassPositions.length < 2200) {
        lawnGrassPositions.push({ x: pt.x, y: wy, z: pt.z, scale: 0.45 + r * 0.18, rot: r * 6.28 });
      } else if (r < 0.08) {
        pebblePositions.push({ x: pt.x, y: wy, z: pt.z, scale: 0.5 + r * 5, rot: r * 12 });
      } else if (r > 0.12 && r < 0.16) {
        flowerPositions.push({ x: pt.x, y: wy, z: pt.z, color: new THREE.Color('#fde047') });
      }
    }
  }

  // Instanced Short Lawn Grass Tufts (bright meadow green, 0.24m tall)
  const createGrassTuftGeometry = (): THREE.BufferGeometry => {
    const positions: number[] = [];
    const normals: number[] = [];
    const colors: number[] = [];
    const indices: number[] = [];
    const rootCol = new THREE.Color('#285e1e');
    const tipCol = new THREE.Color('#7ed957');
    const cTmp = new THREE.Color();

    const blades = 3;
    const segs = 3;
    for (let b = 0; b < blades; b++) {
      const ang = (b / blades) * Math.PI * 2 + 0.3;
      const cosA = Math.cos(ang);
      const sinA = Math.sin(ang);
      const ox = cosA * 0.04;
      const oz = sinA * 0.04;
      const baseVert = positions.length / 3;

      for (let s = 0; s <= segs; s++) {
        const t = s / segs;
        const h = t * 0.34;
        const w = (1 - t) * 0.025 + 0.002;
        const bend = t * t * 0.12;
        const cx = ox + cosA * bend;
        const cz = oz + sinA * bend;
        const px = -sinA * w;
        const pz = cosA * w;

        positions.push(cx - px, h, cz - pz);
        positions.push(cx + px, h, cz + pz);
        normals.push(cosA, 0.4, sinA, cosA, 0.4, sinA);
        cTmp.copy(rootCol).lerp(tipCol, t);
        colors.push(cTmp.r, cTmp.g, cTmp.b, cTmp.r, cTmp.g, cTmp.b);
      }

      for (let s = 0; s < segs; s++) {
        const i0 = baseVert + s * 2;
        indices.push(i0, i0 + 1, i0 + 2, i0 + 1, i0 + 3, i0 + 2);
      }
    }

    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
    g.setIndex(indices);
    g.computeVertexNormals();
    return g;
  };

  const bladeGeom = track(createGrassTuftGeometry());
  const grassMaterial = track(
    new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.72,
      metalness: 0.0,
      side: THREE.DoubleSide,
    })
  );
  const sssScaleUniform = { value: 1.0 };
  grassMaterial.userData.uTime = { value: 0 };
  grassMaterial.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = grassMaterial.userData.uTime;
    shader.uniforms.uSunDir = { value: sunDir };
    shader.uniforms.uSssScale = sssScaleUniform;
    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
        uniform float uTime;`
      )
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        float sway = sin(uTime * 2.1 + instanceMatrix[3][0] * 0.7 + instanceMatrix[3][2] * 0.5) * 0.10;
        transformed.x += sway * (transformed.y * 1.4);`
      );
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
        uniform vec3 uSunDir;
        uniform float uSssScale;`
      )
      .replace(
        '#include <lights_fragment_end>',
        `#include <lights_fragment_end>
        vec3 sss = vec3(0.45, 0.78, 0.22) * pow(clamp(dot(normalize(vViewPosition), -uSunDir), 0.0, 1.0), 2.5) * 0.42 * uSssScale;
        reflectedLight.directDiffuse += sss;`
      );
  };

  if (lawnGrassPositions.length > 0) {
    const grassIM = new THREE.InstancedMesh(bladeGeom, grassMaterial, lawnGrassPositions.length);
    const dummy = new THREE.Object3D();
    lawnGrassPositions.forEach((gp, i) => {
      dummy.position.set(gp.x, gp.y, gp.z);
      dummy.rotation.set(0, gp.rot, 0);
      dummy.scale.set(gp.scale, gp.scale, gp.scale);
      dummy.updateMatrix();
      grassIM.setMatrixAt(i, dummy.matrix);
    });
    grassIM.receiveShadow = true;
    scene.add(grassIM);
  }

  // Explicit Rich Multi-Puff 3D Bushes on ALL tallgrass tiles (incl. cliff top ty=1) + decorative plaza shrubs
  const tallGrassBushes: Array<{ x: number; y: number; z: number; scale: number; rot: number }> = [];
  for (let ty = 0; ty < MAP_HEIGHT; ty++) {
    for (let tx = 0; tx < MAP_WIDTH; tx++) {
      const cell = tileMap.grid[ty]?.[tx];
      if (cell?.type === 'tallgrass') {
        // 3 lush overlapping shrubs per tallgrass tile so cliff top & wild zones are richly covered
        const offsets = [
          [-0.48, -0.45],
          [0.45, -0.35],
          [0.0, 0.42],
        ];
        offsets.forEach(([ox, oz], k) => {
          const wx = (tx + 0.5) * TILE_SIZE_3D + ox;
          const wz = (ty + 0.5) * TILE_SIZE_3D + oz;
          tallGrassBushes.push({
            x: wx,
            y: getTerrainHeight(wx, wz),
            z: wz,
            scale: 0.85 + ((tx * 7 + ty * 13 + k * 5) % 4) * 0.08,
            rot: (tx * 1.7 + ty * 2.3 + k * 2.1) % (Math.PI * 2),
          });
        });
      }
    }
  }
  // Decorative manicured bushes flanking buildings & fountain
  const decorBushes: Array<[number, number]> = [
    [1.4, 5.2], [5.2, 5.2],
    [10.2, 5.2], [13.8, 5.2],
    [19.6, 6.2], [25.2, 6.2],
    [7.2, 11.6], [7.2, 16.4],
    [13.6, 23.2], [19.4, 23.2],
  ];
  decorBushes.forEach(([bx, bz], i) => {
    const wx = bx * TILE_SIZE_3D;
    const wz = bz * TILE_SIZE_3D;
    tallGrassBushes.push({
      x: wx,
      y: getTerrainHeight(wx, wz),
      z: wz,
      scale: 0.82,
      rot: i * 1.1,
    });
  });

  if (tallGrassBushes.length > 0) {
    // 3-plane crossed & tilted alpha-masked bush cluster (6 triangles vs 320 triangles per bush!)
    const bBase = new THREE.PlaneGeometry(1.05, 0.85);
    bBase.translate(0, 0.36, 0);
    const bPlanes: THREE.BufferGeometry[] = [];
    const bAnglesY = [0, Math.PI / 3, (2 * Math.PI) / 3];
    const bTiltsX = [0.24, -0.22, 0.28];
    bAnglesY.forEach((ay, idx) => {
      const p = bBase.clone();
      p.rotateX(bTiltsX[idx]);
      p.rotateY(ay);
      bPlanes.push(p);
    });
    bBase.dispose();

    const bStride = bPlanes[0].attributes.position.array.length;
    const bUvStride = bPlanes[0].attributes.uv.array.length;
    const bVertCount = bPlanes[0].attributes.position.count;
    const bBaseIdx = Array.from(bPlanes[0].index!.array);
    const bPosArr = new Float32Array(bStride * bPlanes.length);
    const bNormArr = new Float32Array(bStride * bPlanes.length);
    const bUvArr = new Float32Array(bUvStride * bPlanes.length);
    const bIdxArr: number[] = [];
    bPlanes.forEach((p, idx) => {
      bPosArr.set(p.attributes.position.array, bStride * idx);
      bNormArr.set(p.attributes.normal.array, bStride * idx);
      bUvArr.set(p.attributes.uv.array, bUvStride * idx);
      bIdxArr.push(...bBaseIdx.map((v) => v + bVertCount * idx));
      p.dispose();
    });

    const bushGeom = track(new THREE.BufferGeometry());
    bushGeom.setAttribute('position', new THREE.BufferAttribute(bPosArr, 3));
    bushGeom.setAttribute('normal', new THREE.BufferAttribute(bNormArr, 3));
    bushGeom.setAttribute('uv', new THREE.BufferAttribute(bUvArr, 2));
    bushGeom.setIndex(bIdxArr);

    const bushMat = track(
      new THREE.MeshStandardMaterial({
        map: leafCardTex,
        bumpMap: leafCardTex,
        bumpScale: 0.08,
        alphaTest: 0.42,
        side: THREE.DoubleSide,
        roughness: 0.74,
        metalness: 0.0,
      })
    );
    const bushIM = new THREE.InstancedMesh(bushGeom, bushMat, tallGrassBushes.length);
    const dummy = new THREE.Object3D();
    const bushShades = [new THREE.Color('#9ad98c'), new THREE.Color('#80c474'), new THREE.Color('#b4e6a3')];
    tallGrassBushes.forEach((bp, i) => {
      dummy.position.set(bp.x, bp.y, bp.z);
      dummy.rotation.set(0, bp.rot, 0);
      dummy.scale.setScalar(bp.scale);
      dummy.updateMatrix();
      bushIM.setMatrixAt(i, dummy.matrix);
      bushIM.setColorAt(i, bushShades[i % bushShades.length]);
    });
    bushIM.castShadow = true;
    bushIM.receiveShadow = true;
    scene.add(bushIM);
  }

  // Instanced Alpha-Masked Wildflowers (crossed 2-plane blossom cards)
  if (flowerPositions.length > 0) {
    const p1 = new THREE.PlaneGeometry(0.42, 0.42);
    p1.translate(0, 0.20, 0);
    const p2 = p1.clone();
    p2.rotateY(Math.PI / 2);
    const fPos = new Float32Array(p1.attributes.position.array.length + p2.attributes.position.array.length);
    fPos.set(p1.attributes.position.array, 0);
    fPos.set(p2.attributes.position.array, p1.attributes.position.array.length);
    const fNorm = new Float32Array(p1.attributes.normal.array.length + p2.attributes.normal.array.length);
    fNorm.set(p1.attributes.normal.array, 0);
    fNorm.set(p2.attributes.normal.array, p1.attributes.normal.array.length);
    const fUv = new Float32Array(p1.attributes.uv.array.length + p2.attributes.uv.array.length);
    fUv.set(p1.attributes.uv.array, 0);
    fUv.set(p2.attributes.uv.array, p1.attributes.uv.array.length);
    const vCount1 = p1.attributes.position.count;
    const idx1 = Array.from(p1.index!.array);
    const idx2 = Array.from(p2.index!.array).map((v) => v + vCount1);
    const flowerGeom = track(new THREE.BufferGeometry());
    flowerGeom.setAttribute('position', new THREE.BufferAttribute(fPos, 3));
    flowerGeom.setAttribute('normal', new THREE.BufferAttribute(fNorm, 3));
    flowerGeom.setAttribute('uv', new THREE.BufferAttribute(fUv, 2));
    flowerGeom.setIndex([...idx1, ...idx2]);
    p1.dispose();
    p2.dispose();

    const flowerMat = track(
      new THREE.MeshStandardMaterial({
        map: flowerCardTex,
        alphaTest: 0.42,
        side: THREE.DoubleSide,
        roughness: 0.65,
        metalness: 0.0,
      })
    );
    flowerMat.onBeforeCompile = (shader) => {
      shader.uniforms.uTime = grassMaterial.userData.uTime;
      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', `#include <common>\nuniform float uTime;`)
        .replace(
          '#include <begin_vertex>',
          `#include <begin_vertex>
          float flSway = sin(uTime * 2.1 + instanceMatrix[3][0] * 0.7 + instanceMatrix[3][2] * 0.5) * 0.08;
          transformed.x += flSway * clamp(transformed.y * 2.2, 0.0, 1.0);`
        );
    };
    const flowerIM = new THREE.InstancedMesh(flowerGeom, flowerMat, flowerPositions.length);
    const dummy = new THREE.Object3D();
    flowerPositions.forEach((fp, i) => {
      dummy.position.set(fp.x, fp.y, fp.z);
      dummy.rotation.set((i % 3 - 1) * 0.08, i * 0.7, 0);
      dummy.scale.setScalar(0.85 + (i % 4) * 0.12);
      dummy.updateMatrix();
      flowerIM.setMatrixAt(i, dummy.matrix);
      flowerIM.setColorAt(i, fp.color);
    });
    flowerIM.castShadow = true;
    flowerIM.receiveShadow = true;
    scene.add(flowerIM);
  }

  // Instanced Pebbles
  if (pebblePositions.length > 0) {
    const pebGeom = track(new THREE.DodecahedronGeometry(0.14, 0));
    pebGeom.scale(1.2, 0.55, 0.9);
    const pebMat = track(new THREE.MeshStandardMaterial({ color: '#78716c', roughness: 0.85 }));
    const pebIM = new THREE.InstancedMesh(pebGeom, pebMat, pebblePositions.length);
    const dummy = new THREE.Object3D();
    pebblePositions.forEach((pp, i) => {
      dummy.position.set(pp.x, pp.y + 0.03, pp.z);
      dummy.rotation.set(0, pp.rot, 0);
      dummy.scale.setScalar(pp.scale);
      dummy.updateMatrix();
      pebIM.setMatrixAt(i, dummy.matrix);
    });
    pebIM.castShadow = true;
    pebIM.receiveShadow = true;
    scene.add(pebIM);
  }

  // 6. Fractal Trees with Pure Alpha-Masked Leaf Card Clusters (no geometric blobs!) & SSS
  const leafMaterial = track(
    new THREE.MeshStandardMaterial({
      map: leafCardTex,
      bumpMap: leafCardTex,
      bumpScale: 0.09,
      alphaTest: 0.42,
      side: THREE.DoubleSide,
      roughness: 0.72,
      metalness: 0.0,
    })
  );
  leafMaterial.userData.uTime = { value: 0 };
  leafMaterial.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = leafMaterial.userData.uTime;
    shader.uniforms.uSunDir = { value: sunDir };
    shader.uniforms.uSssScale = sssScaleUniform;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>\nuniform float uTime;`)
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        float leafWave = sin(uTime * 1.4 + instanceMatrix[3][0] * 0.6 + instanceMatrix[3][2] * 0.6) * 0.04;
        transformed.x += leafWave;
        transformed.z += leafWave * 0.6;`
      );
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>\nuniform vec3 uSunDir;\nuniform float uSssScale;`)
      .replace(
        '#include <lights_fragment_end>',
        `#include <lights_fragment_end>
        vec3 leafSSS = vec3(0.32, 0.62, 0.18) * pow(clamp(dot(normalize(vViewPosition), -uSunDir), 0.0, 1.0), 2.2) * 0.36 * uSssScale;
        reflectedLight.directDiffuse += leafSSS;`
      );
  };

  const barkMat = track(
    new THREE.MeshStandardMaterial({
      map: barkTex.map,
      bumpMap: barkTex.bumpMap,
      bumpScale: 0.05,
      roughness: 0.92,
    })
  );

  // Collect all tree positions (perimeter + decorative + outer valley treeline)
  const treeCoords: Array<{ x: number; z: number; baseY?: number }> = [];
  for (let x = 0; x < MAP_WIDTH; x += 2) {
    treeCoords.push({ x: (x + 0.5) * TILE_SIZE_3D, z: 0.5 * TILE_SIZE_3D });
    treeCoords.push({ x: (x + 0.5) * TILE_SIZE_3D, z: (MAP_HEIGHT - 0.5) * TILE_SIZE_3D });
  }
  for (let y = 2; y < MAP_HEIGHT - 2; y += 2) {
    treeCoords.push({ x: 0.5 * TILE_SIZE_3D, z: (y + 0.5) * TILE_SIZE_3D });
    treeCoords.push({ x: (MAP_WIDTH - 0.5) * TILE_SIZE_3D, z: (y + 0.5) * TILE_SIZE_3D });
  }
  const decorativeTrees: [number, number][] = [
    [9, 3], [15, 3], [25, 3],
    [2, 13], [24, 13],
    [9, 22], [22, 22], [25, 24],
  ];
  for (const [tx, ty] of decorativeTrees) {
    treeCoords.push({ x: (tx + 0.5) * TILE_SIZE_3D, z: (ty + 0.5) * TILE_SIZE_3D });
  }
  // Outer forest ring around the 72x60 town so horizon blends naturally
  for (let i = 0; i < 48; i++) {
    const ang = (i / 48) * Math.PI * 2;
    const radX = WORLD_WIDTH * 0.5 + 14 + (i % 3) * 8;
    const radZ = WORLD_HEIGHT * 0.5 + 14 + ((i + 1) % 3) * 8;
    const ox = WORLD_WIDTH * 0.5 + Math.cos(ang) * radX;
    const oz = WORLD_HEIGHT * 0.5 + Math.sin(ang) * radZ;
    const dx = Math.max(0, Math.max(-ox, ox - WORLD_WIDTH));
    const dz = Math.max(0, Math.max(-oz, oz - WORLD_HEIGHT));
    const dOut = Math.hypot(dx, dz);
    const hf = Math.min(1, Math.max(0, (dOut - 2) / 55));
    const ridge = Math.sin(ox * 0.045) * Math.cos(oz * 0.042) * 8.5 + Math.sin(ox * 0.09 + oz * 0.07) * 4.2 + dOut * 0.16;
    treeCoords.push({ x: ox, z: oz, baseY: Math.max(-0.08, ridge * hf * hf) });
  }

  const trunkGeom = track(new THREE.CylinderGeometry(0.14, 0.30, 2.5, 8));
  trunkGeom.translate(0, 1.25, 0);
  const branchGeom = track(new THREE.CylinderGeometry(0.05, 0.12, 1.4, 6));
  branchGeom.translate(0, 0.7, 0);

  const trunkIM = new THREE.InstancedMesh(trunkGeom, barkMat, treeCoords.length);
  const branchIM = new THREE.InstancedMesh(branchGeom, barkMat, treeCoords.length * 4);

  // Build 4-plane crossed + tilted alpha-masked foliage card cluster (1 draw call for all tree leaves!)
  const lcBase = new THREE.PlaneGeometry(2.35, 2.15);
  const planes: THREE.BufferGeometry[] = [];
  const anglesY = [0, Math.PI / 4, Math.PI / 2, (3 * Math.PI) / 4];
  const tiltsX = [0.22, -0.22, 0.35, -0.35];
  anglesY.forEach((ay, idx) => {
    const p = lcBase.clone();
    p.rotateX(tiltsX[idx]);
    p.rotateY(ay);
    planes.push(p);
  });
  lcBase.dispose();

  const stride = planes[0].attributes.position.array.length;
  const uvStride = planes[0].attributes.uv.array.length;
  const vPerPlane = planes[0].attributes.position.count;
  const baseIdx = Array.from(planes[0].index!.array);
  const lcPos = new Float32Array(stride * planes.length);
  const lcNorm = new Float32Array(stride * planes.length);
  const lcUv = new Float32Array(uvStride * planes.length);
  const lcIdx: number[] = [];
  planes.forEach((p, idx) => {
    lcPos.set(p.attributes.position.array, stride * idx);
    lcNorm.set(p.attributes.normal.array, stride * idx);
    lcUv.set(p.attributes.uv.array, uvStride * idx);
    lcIdx.push(...baseIdx.map((v) => v + vPerPlane * idx));
    p.dispose();
  });

  const leafCardGeom = track(new THREE.BufferGeometry());
  leafCardGeom.setAttribute('position', new THREE.BufferAttribute(lcPos, 3));
  leafCardGeom.setAttribute('normal', new THREE.BufferAttribute(lcNorm, 3));
  leafCardGeom.setAttribute('uv', new THREE.BufferAttribute(lcUv, 2));
  leafCardGeom.setIndex(lcIdx);

  const leafIM = new THREE.InstancedMesh(leafCardGeom, leafMaterial, treeCoords.length * 7);
  trunkIM.castShadow = true;
  trunkIM.receiveShadow = true;
  branchIM.castShadow = true;
  leafIM.castShadow = true;
  leafIM.receiveShadow = true;

  const leafShades = [
    new THREE.Color('#d8f0c8'),
    new THREE.Color('#e6f7d6'),
    new THREE.Color('#b6db9e'),
    new THREE.Color('#eefad9'),
    new THREE.Color('#c8e6b4'),
  ];

  const dummy = new THREE.Object3D();
  let bIdx = 0;
  let lIdx = 0;
  treeCoords.forEach((tc, ti) => {
    const ty = tc.baseY !== undefined ? tc.baseY : getTerrainHeight(tc.x, tc.z);
    const scale = 0.95 + ((ti * 13) % 5) * 0.08;
    dummy.position.set(tc.x, ty, tc.z);
    dummy.rotation.set(0, ti * 1.1, 0);
    dummy.scale.setScalar(scale);
    dummy.updateMatrix();
    trunkIM.setMatrixAt(ti, dummy.matrix);

    // 4 fractal branches
    for (let b = 0; b < 4; b++) {
      const ang = ti * 1.1 + (b * Math.PI) / 2;
      dummy.position.set(tc.x, ty + 1.75 * scale, tc.z);
      dummy.rotation.set(0.62, ang, 0);
      dummy.scale.setScalar(scale);
      dummy.updateMatrix();
      branchIM.setMatrixAt(bIdx++, dummy.matrix);
    }

    // 7 organic overlapping alpha-masked leaf card clusters per tree (zero geometric blobs)
    for (let l = 0; l < 7; l++) {
      const phi = (l / 6) * Math.PI * 2 + ti * 0.8;
      const rad = l < 6 ? 0.68 * scale : 0.0;
      const hOff = l < 6 ? (2.55 + (l % 2) * 0.38) * scale : 3.4 * scale;
      dummy.position.set(tc.x + Math.cos(phi) * rad, ty + hOff, tc.z + Math.sin(phi) * rad);
      dummy.rotation.set((l % 3 - 1) * 0.25, phi, (l % 2 - 0.5) * 0.25);
      const bScale = scale * (l === 6 ? 1.05 : 0.78 + (l % 3) * 0.1);
      dummy.scale.setScalar(bScale);
      dummy.updateMatrix();
      leafIM.setMatrixAt(lIdx, dummy.matrix);
      leafIM.setColorAt(lIdx, leafShades[(ti + l) % leafShades.length]);
      lIdx++;
    }
  });
  scene.add(trunkIM, branchIM, leafIM);

  // 7. 6 Bespoke Modular Beveled Buildings
  const { warmWindowMat, glassBayMat, neonPurpleMat, neonCyanMat, signMaterials, radarDish } = buildAllTownBuildings(
    scene,
    track,
    woodTex,
    darkWoodTex,
    metalTex,
    plasterTex
  );

  // 8. Mega Jumbotron TV (tx: 11..13, ty: 14) - HD 1024x600 Crisp Anti-Glare Screen
  const tvGroup = new THREE.Group();
  const tvSteelMat = track(
    new THREE.MeshStandardMaterial({
      map: metalTex.map,
      roughnessMap: metalTex.roughnessMap,
      color: '#1e293b',
      metalness: 0.78,
      roughness: 0.32,
    })
  );
  const tvPillarGeom = track(createBeveledBox(0.38, 1.5, 0.38, 0.04, 1));
  const pillarL = new THREE.Mesh(tvPillarGeom, tvSteelMat);
  pillarL.position.set(-1.7, 0.75, 0);
  pillarL.castShadow = true;
  const pillarR = new THREE.Mesh(tvPillarGeom, tvSteelMat);
  pillarR.position.set(1.7, 0.75, 0);
  pillarR.castShadow = true;
  const tvHousing = new THREE.Mesh(track(createBeveledBox(5.6, 3.35, 0.48, 0.08, 2)), tvSteelMat);
  tvHousing.position.set(0, 2.95, 0);
  tvHousing.castShadow = true;

  const tvScreenCanvas = document.createElement('canvas');
  tvScreenCanvas.width = 1024;
  tvScreenCanvas.height = 600;
  const tvScreenCtx = tvScreenCanvas.getContext('2d')!;
  const tvScreenTexture = track(new THREE.CanvasTexture(tvScreenCanvas));
  tvScreenTexture.colorSpace = THREE.SRGBColorSpace;
  tvScreenTexture.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  const tvScreenMat = track(
    new THREE.MeshStandardMaterial({
      map: tvScreenTexture,
      emissiveMap: tvScreenTexture,
      emissive: new THREE.Color('#ffffff'),
      emissiveIntensity: 0.42, // tuned so ACES + Bloom never wash out text
      roughness: 0.45,
      metalness: 0.05,
    })
  );
  const tvScreenMesh = new THREE.Mesh(track(new THREE.PlaneGeometry(5.15, 2.95)), tvScreenMat);
  tvScreenMesh.position.set(0, 2.95, 0.25);
  tvGroup.add(pillarL, pillarR, tvHousing, tvScreenMesh);
  tvGroup.position.set(12.5 * TILE_SIZE_3D, 0, 14.5 * TILE_SIZE_3D);
  scene.add(tvGroup);

  const updateTVScreen = (proj: ShowcaseProject) => {
    const ctx = tvScreenCtx;
    ctx.fillStyle = '#060a14';
    ctx.fillRect(0, 0, 1024, 600);

    // Crisp outer border
    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 6;
    ctx.strokeRect(8, 8, 1008, 584);

    // Header bar
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(12, 12, 1000, 90);
    ctx.fillStyle = '#38bdf8';
    ctx.font = 'bold 38px sans-serif';
    ctx.fillText(`⚡ ${proj.title.toUpperCase()}`, 34, 70);

    // Badge pill
    ctx.fillStyle = '#f59e0b';
    ctx.font = 'bold 24px monospace';
    ctx.textAlign = 'right';
    ctx.fillText(proj.badge, 986, 68);
    ctx.textAlign = 'left';

    // Framed Project Thumbnail
    ctx.strokeStyle = '#334155';
    ctx.lineWidth = 4;
    ctx.strokeRect(32, 122, 460, 340);
    if (proj.img && proj.img.complete && proj.img.naturalWidth > 0) {
      ctx.drawImage(proj.img, 34, 124, 456, 336);
    } else {
      ctx.fillStyle = '#1e293b';
      ctx.fillRect(34, 124, 456, 336);
    }

    // Project Category & Tagline (high-contrast white/cyan)
    ctx.fillStyle = '#fbbf24';
    ctx.font = 'bold 28px sans-serif';
    ctx.fillText(proj.category, 524, 168, 465);

    ctx.fillStyle = '#f8fafc';
    ctx.font = '28px sans-serif';
    const words = proj.tagline.split(' ');
    let line = '';
    let ly = 235;
    for (const w of words) {
      const test = line + w + ' ';
      if (test.length > 26) {
        ctx.fillText(line.trim(), 524, ly, 465);
        line = w + ' ';
        ly += 42;
      } else {
        line = test;
      }
    }
    if (line.trim()) ctx.fillText(line.trim(), 524, ly, 465);

    // Bottom prompt bar
    ctx.fillStyle = '#064e3b';
    ctx.fillRect(32, 495, 960, 70);
    ctx.fillStyle = '#34d399';
    ctx.font = 'bold 26px monospace';
    ctx.fillText('PRESS [SPACE / A] TO CYCLE PROJECTS  •  ENTER POKÉDEX CENTER FOR DEMOS', 56, 539);

    tvScreenTexture.needsUpdate = true;
  };

  // 9. 3 Beveled Wooden Park Benches
  const benchMat = track(
    new THREE.MeshStandardMaterial({
      map: woodTex.map,
      bumpMap: woodTex.bumpMap,
      roughnessMap: woodTex.roughnessMap,
      color: '#a16236',
      roughness: 0.7,
    })
  );
  const benchCoords: [number, number][] = [
    [9, 13],
    [14, 5],
    [5, 23],
  ];
  const benchSeatGeom = track(createBeveledBox(1.4, 0.12, 0.56, 0.025, 1));
  const benchBackGeom = track(createBeveledBox(1.4, 0.45, 0.1, 0.02, 1));
  const benchLegGeom = track(createBeveledBox(0.12, 0.42, 0.5, 0.02, 1));
  benchCoords.forEach(([bx, by]) => {
    const bg = new THREE.Group();
    const seat = new THREE.Mesh(benchSeatGeom, benchMat);
    seat.position.y = 0.44;
    const back = new THREE.Mesh(benchBackGeom, benchMat);
    back.position.set(0, 0.72, -0.24);
    back.rotation.x = -0.14;
    const legL = new THREE.Mesh(benchLegGeom, tvSteelMat);
    legL.position.set(-0.55, 0.21, 0);
    const legR = new THREE.Mesh(benchLegGeom, tvSteelMat);
    legR.position.set(0.55, 0.21, 0);
    [seat, back, legL, legR].forEach((m) => {
      m.castShadow = true;
      m.receiveShadow = true;
      bg.add(m);
    });
    const wp = tileToWorld(bx, by);
    bg.position.set(wp.x, getTerrainHeight(wp.x, wp.z), wp.z);
    scene.add(bg);
  });

  // 10. Load Custom Sculta GLB Hero Props + Pikachu
  const footballMesh = new THREE.Group();
  footballMesh.position.set(8.5 * TILE_SIZE_3D, 0.24, 6.5 * TILE_SIZE_3D);
  scene.add(footballMesh);

  const gltfLoader = new GLTFLoader();
  const enableShadowsOnGLB = (root: THREE.Object3D) => {
    root.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh) {
        obj.castShadow = true;
        obj.receiveShadow = true;
      }
    });
  };

  // Football GLB
  gltfLoader.load('/models/football.glb', (gltf) => {
    enableShadowsOnGLB(gltf.scene);
    footballMesh.add(gltf.scene);
  });

  // Fountain GLB + Travertine Stone Plaza Pad (tx 11..12, ty 5..6 -> center at 12.0 * TILE_SIZE_3D, 6.3 * TILE_SIZE_3D)
  const fountainPad = new THREE.Mesh(
    track(new THREE.CylinderGeometry(1.92, 2.08, 0.14, 28)),
    track(
      new THREE.MeshStandardMaterial({
        map: plasterTex.map,
        bumpMap: plasterTex.bumpMap,
        bumpScale: 0.03,
        color: '#d6d3d1',
        roughness: 0.82,
      })
    )
  );
  fountainPad.position.set(12.0 * TILE_SIZE_3D, 0.07, 6.3 * TILE_SIZE_3D);
  fountainPad.receiveShadow = true;
  fountainPad.castShadow = true;
  scene.add(fountainPad);

  gltfLoader.load('/models/fountain.glb', (gltf) => {
    enableShadowsOnGLB(gltf.scene);
    gltf.scene.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh) {
        const m = (obj as THREE.Mesh).material as THREE.MeshPhysicalMaterial | undefined;
        // Disable expensive transmission pass on fountain water so stone basin & pedestal stay 100% visible
        if (m && 'transmission' in m && m.transmission > 0) {
          m.transmission = 0;
          m.transparent = true;
          m.opacity = 0.72;
          m.needsUpdate = true;
        }
      }
    });
    gltf.scene.position.set(12.0 * TILE_SIZE_3D, 0.06, 6.3 * TILE_SIZE_3D);
    scene.add(gltf.scene);
  });

  // Animated Waterfall Curtain (on Wishing Fountain + North-East Cliff Waterfall)
  const waterfallUniforms = { uTime: { value: 0 } };
  const waterfallMat = track(
    new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      uniforms: waterfallUniforms,
      vertexShader: `
        varying vec2 vUv;
        void main() {
          vUv = uv;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: `
        uniform float uTime;
        varying vec2 vUv;
        float wHash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
        float wNoise(vec2 p) {
          vec2 i = floor(p); vec2 f = fract(p);
          vec2 u = f*f*(3.0-2.0*f);
          return mix(mix(wHash(i), wHash(i+vec2(1.0,0.0)), u.x),
                     mix(wHash(i+vec2(0.0,1.0)), wHash(i+vec2(1.0,1.0)), u.x), u.y);
        }
        void main() {
          // Soft horizontal edge feathering so waterfall never looks like a flat rectangular card
          float sideFade = smoothstep(0.0, 0.22, vUv.x) * smoothstep(1.0, 0.78, vUv.x);
          vec2 flowUV = vec2(vUv.x * 7.5, vUv.y * 4.5 + uTime * 2.8);
          float streak1 = wNoise(flowUV);
          float streak2 = wNoise(flowUV * 2.4 + vec2(1.7, uTime * 1.8));
          float streak = streak1 * 0.58 + streak2 * 0.42;

          // Crest foam at top lip (vUv.y > 0.85) + billowing splash mist at base (vUv.y < 0.24)
          float crestFoam = smoothstep(0.80, 0.98, vUv.y) * 0.55;
          float baseMist = smoothstep(0.26, 0.0, vUv.y) * 0.82;
          float foam = smoothstep(0.55, 0.86, streak) * 0.75 + crestFoam + baseMist;

          vec3 deepWater = vec3(0.04, 0.21, 0.29);
          vec3 midWater = vec3(0.12, 0.44, 0.56);
          vec3 foamCol = vec3(0.86, 0.95, 0.99);
          vec3 waterCol = mix(deepWater, midWater, streak);
          waterCol = mix(waterCol, foamCol, clamp(foam, 0.0, 1.0));

          float alpha = (0.48 + clamp(foam, 0.0, 1.0) * 0.42) * sideFade;
          gl_FragColor = vec4(waterCol, alpha);
        }
      `,
    })
  );

  // Fountain cascading ring curtain + 4 parabolic water spout arcs
  const fCascade = new THREE.Mesh(
    track(new THREE.CylinderGeometry(0.68, 0.78, 0.86, 24, 1, true)),
    waterfallMat
  );
  fCascade.position.set(12.0 * TILE_SIZE_3D, 0.76, 6.3 * TILE_SIZE_3D);
  scene.add(fCascade);

  for (let a = 0; a < 4; a++) {
    const ang = (a * Math.PI) / 2 + 0.4;
    const pts: THREE.Vector3[] = [];
    for (let s = 0; s <= 10; s++) {
      const t = s / 10;
      const r = 0.22 + t * 0.85;
      const y = 1.65 + Math.sin(t * Math.PI) * 0.35 - t * t * 1.32;
      pts.push(new THREE.Vector3(Math.cos(ang) * r, y, Math.sin(ang) * r));
    }
    const curve = new THREE.CatmullRomCurve3(pts);
    const stream = new THREE.Mesh(track(new THREE.TubeGeometry(curve, 14, 0.045, 6, false)), waterfallMat);
    stream.position.set(12.0 * TILE_SIZE_3D, 0, 6.3 * TILE_SIZE_3D);
    scene.add(stream);
  }

  // North-East Cliff Scenic Waterfall (curved 3D cascade hugging the sloped cliff at tx: 26, ty: 2)
  const wfX = 26.0 * TILE_SIZE_3D;
  const wfGeom = track(new THREE.PlaneGeometry(1.75, 1.0, 10, 14));
  const wfPos = wfGeom.attributes.position;
  for (let i = 0; i < wfPos.count; i++) {
    const lx = wfPos.getX(i);
    // PlaneGeometry Y goes from +0.5 (top) to -0.5 (bottom) -> t = 0 at top lip, 1 at plunge pool
    const t = 0.5 - wfPos.getY(i);
    // Parabolic spill from cliff top (z=4.55m, y=2.24m) down the slope into pool (z=6.05m, y=-0.04m)
    const wy = CLIFF_HEIGHT + 0.04 - Math.pow(t, 1.35) * (CLIFF_HEIGHT + 0.12);
    const wz = 2.28 * TILE_SIZE_3D + Math.pow(t, 0.72) * 1.55;
    const ripple = Math.sin(lx * 4.5 + t * 8.0) * 0.035;
    wfPos.setXYZ(i, lx, wy, wz + ripple);
  }
  wfGeom.computeVertexNormals();
  const cliffFall = new THREE.Mesh(wfGeom, waterfallMat);
  cliffFall.position.set(wfX, 0, 0);
  scene.add(cliffFall);

  // Stone-rimmed plunge pool matching the South-West Pond shader + damp wet-sand collar
  const plungeCenterZ = 3.25 * TILE_SIZE_3D;
  const wetCollar = new THREE.Mesh(
    track(new THREE.CircleGeometry(1.95, 24)),
    track(new THREE.MeshStandardMaterial({ color: '#3b3326', roughness: 0.28, metalness: 0.08 }))
  );
  wetCollar.rotation.x = -Math.PI / 2;
  wetCollar.position.set(wfX, 0.008, plungeCenterZ);
  wetCollar.receiveShadow = true;
  scene.add(wetCollar);

  const plungeBed = new THREE.Mesh(
    track(new THREE.CircleGeometry(1.35, 20)),
    track(new THREE.MeshStandardMaterial({ color: '#1b2b34', roughness: 0.95 }))
  );
  plungeBed.rotation.x = -Math.PI / 2;
  plungeBed.position.set(wfX, -0.06, plungeCenterZ);
  scene.add(plungeBed);

  const plungeGeom = track(new THREE.PlaneGeometry(2.8, 2.2, 14, 12));
  plungeGeom.rotateX(-Math.PI / 2);
  const plungePool = new THREE.Mesh(plungeGeom, waterMat);
  plungePool.position.set(wfX, 0.03, plungeCenterZ);
  plungePool.receiveShadow = true;
  scene.add(plungePool);

  // Mossy river boulders framing the waterfall chute & plunge pool
  const rockMat = track(new THREE.MeshStandardMaterial({ color: '#57534e', roughness: 0.9, metalness: 0.05 }));
  const boulderGeom = track(new THREE.DodecahedronGeometry(0.32, 1));
  const boulderOffsets: Array<[number, number, number, number]> = [
    [-0.95, 2.35 * TILE_SIZE_3D, CLIFF_HEIGHT - 0.1, 1.1],
    [0.95, 2.35 * TILE_SIZE_3D, CLIFF_HEIGHT - 0.1, 1.05],
    [-1.05, 2.75 * TILE_SIZE_3D, 0.85, 1.25],
    [1.05, 2.75 * TILE_SIZE_3D, 0.9, 1.15],
    [-1.25, plungeCenterZ - 0.2, 0.05, 1.1],
    [1.25, plungeCenterZ - 0.15, 0.05, 1.2],
    [-0.85, plungeCenterZ + 0.85, 0.02, 0.95],
    [0.85, plungeCenterZ + 0.82, 0.02, 1.0],
    [0.0, plungeCenterZ + 1.02, 0.0, 0.85],
  ];
  boulderOffsets.forEach(([ox, oz, oy, sc], idx) => {
    const b = new THREE.Mesh(boulderGeom, rockMat);
    b.position.set(wfX + ox, oy, oz);
    b.scale.set(sc * 1.15, sc * 0.72, sc);
    b.rotation.set(idx * 0.6, idx * 1.3, 0);
    b.castShadow = true;
    b.receiveShadow = true;
    scene.add(b);
  });

  // Pokéball Monument GLB (at Poké Center & Silicon Gym entrances)
  gltfLoader.load('/models/pokeball_monument.glb', (gltf) => {
    enableShadowsOnGLB(gltf.scene);
    const centerMon = gltf.scene;
    centerMon.position.set(7.4 * TILE_SIZE_3D, 0, 16.3 * TILE_SIZE_3D);
    scene.add(centerMon);

    const gymMon = centerMon.clone();
    gymMon.position.set(13.6 * TILE_SIZE_3D, 0, 22.8 * TILE_SIZE_3D);
    scene.add(gymMon);
  });

  // 10b. Satoru Gojo perched atop Silicon Gym roof facing North toward the city, with Infinity & Six Eyes glow
  const gojoGroup = new THREE.Group();
  gojoGroup.position.set(16.5 * TILE_SIZE_3D, 6.24, 24.7 * TILE_SIZE_3D);
  gojoGroup.rotation.y = Math.PI; // face North (-Z) toward Town Square
  scene.add(gojoGroup);

  const infinityGroup = new THREE.Group();
  const infCore = new THREE.Mesh(
    track(new THREE.SphereGeometry(0.16, 18, 14)),
    track(new THREE.MeshBasicMaterial({ color: '#e0f2fe', toneMapped: false }))
  );
  const infAura = new THREE.Mesh(
    track(new THREE.SphereGeometry(0.28, 18, 14)),
    track(new THREE.MeshBasicMaterial({ color: '#38bdf8', transparent: true, opacity: 0.42, toneMapped: false }))
  );
  const infRing1 = new THREE.Mesh(
    track(new THREE.TorusGeometry(0.38, 0.022, 10, 32)),
    track(new THREE.MeshBasicMaterial({ color: '#38bdf8', transparent: true, opacity: 0.85, toneMapped: false }))
  );
  const infRing2 = new THREE.Mesh(
    track(new THREE.TorusGeometry(0.48, 0.018, 10, 32)),
    track(new THREE.MeshBasicMaterial({ color: '#a855f7', transparent: true, opacity: 0.72, toneMapped: false }))
  );
  const infLight = new THREE.PointLight('#38bdf8', 3.4, 10.5, 1.6);
  infinityGroup.add(infCore, infAura, infRing1, infRing2, infLight);
  infinityGroup.position.set(0.48, 1.52, 0.58);
  gojoGroup.add(infinityGroup);

  // Single expanding Hollow Purple shockwave sphere (zero idle cost, hidden until clicked)
  const domainSphereMat = track(
    new THREE.MeshBasicMaterial({
      color: '#9333ea',
      transparent: true,
      opacity: 0,
      side: THREE.DoubleSide,
      depthWrite: false,
      toneMapped: false,
    })
  );
  const domainSphere = new THREE.Mesh(track(new THREE.SphereGeometry(1, 24, 18)), domainSphereMat);
  domainSphere.position.set(16.5 * TILE_SIZE_3D, 7.75, 24.7 * TILE_SIZE_3D);
  domainSphere.visible = false;
  scene.add(domainSphere);

  const sixEyesOrb = new THREE.Mesh(
    track(new THREE.SphereGeometry(0.036, 12, 10)),
    track(new THREE.MeshBasicMaterial({ color: '#00f0ff', toneMapped: false }))
  );
  const sixEyesHalo = new THREE.Mesh(
    track(new THREE.SphereGeometry(0.075, 12, 10)),
    track(new THREE.MeshBasicMaterial({ color: '#38bdf8', transparent: true, opacity: 0.45, toneMapped: false }))
  );
  const sixEyesGroup = new THREE.Group();
  sixEyesGroup.add(sixEyesOrb, sixEyesHalo);
  sixEyesGroup.position.set(0.055, 1.60, 0.14);
  gojoGroup.add(sixEyesGroup);

  {
    const draco = new DRACOLoader();
    draco.setDecoderPath('/draco/');
    const gojoLoader = new GLTFLoader();
    gojoLoader.setDRACOLoader(draco);
    gojoLoader.load('/models/gojo.glb', (gltf) => {
      const gojo = gltf.scene;
      gojo.updateMatrixWorld(true);
      const box = new THREE.Box3().setFromObject(gojo);
      const size = new THREE.Vector3();
      box.getSize(size);
      if (size.y > 0.001) {
        const s = 1.85 / size.y;
        gojo.scale.setScalar(s);
        gojo.updateMatrixWorld(true);
        const box2 = new THREE.Box3().setFromObject(gojo);
        gojo.position.y -= box2.min.y;
      }
      gojo.traverse((obj) => {
        if ((obj as THREE.Mesh).isMesh) {
          obj.castShadow = false;
          obj.receiveShadow = true;
        }
      });
      gojoGroup.add(gojo);
      draco.dispose();
    });
  }

  // Shared streetlamp & notice-board lantern materials
  const lampBulbMat = track(
    new THREE.MeshStandardMaterial({
      color: '#fef08a',
      emissive: '#fbbf24',
      emissiveIntensity: 0.15,
      roughness: 0.2,
    })
  );
  const lampIronMat = track(new THREE.MeshStandardMaterial({ color: '#1e293b', metalness: 0.75, roughness: 0.35 }));

  // Detailed PBR Notice Boards with Corkboard, Pinned Notices, Shingle Roof & Stone Collars (5 signpost locations)
  const nbWoodMat = track(
    new THREE.MeshStandardMaterial({
      map: darkWoodTex.map,
      bumpMap: darkWoodTex.bumpMap,
      bumpScale: 0.03,
      roughnessMap: darkWoodTex.roughnessMap,
      color: '#5c3820',
      roughness: 0.72,
    })
  );
  const nbRoofMat = track(
    new THREE.MeshStandardMaterial({
      map: woodTex.map,
      bumpMap: woodTex.bumpMap,
      bumpScale: 0.03,
      color: '#1e3a5f',
      roughness: 0.65,
      metalness: 0.15,
    })
  );
  const nbStoneMat = track(new THREE.MeshStandardMaterial({ color: '#64748b', roughness: 0.88 }));
  const nbPostGeom = track(createBeveledBox(0.14, 1.55, 0.14, 0.02, 1));
  const nbCollarGeom = track(createBeveledBox(0.24, 0.18, 0.24, 0.02, 1));
  const nbFrameGeom = track(createBeveledBox(1.52, 0.98, 0.12, 0.02, 1));
  const nbRoofGeom = track(createBeveledBox(1.76, 0.14, 0.44, 0.02, 1));
  const nbFaceGeom = track(new THREE.PlaneGeometry(1.36, 0.84));
  const nbLampGeom = track(createBeveledBox(0.45, 0.07, 0.16, 0.015, 1));

  const signs: Array<{ coords: [number, number]; title: string; l1: string; l2: string; accent: string }> = [
    { coords: [5, 7], title: 'PALLET CLOUD', l1: "Aritro's Residence", l2: 'Press ENTER to Read', accent: '#b91c1c' },
    { coords: [15, 8], title: 'AI RESEARCH LAB', l1: 'LangGraph & Gemini', l2: 'Trainer Card Inside', accent: '#0f766e' },
    { coords: [10, 18], title: 'TOWN SQUARE', l1: 'Pokédex Projects Hub', l2: 'Jumbotron Showcase', accent: '#be123c' },
    { coords: [22, 18], title: 'TECH & ARCADE', l1: 'Skills Mart & Games', l2: 'Snake & Speed Test', accent: '#7c3aed' },
    { coords: [14, 21], title: 'SILICON GYM', l1: 'BMS Arena • 8 Badges', l2: 'Challenge Aritro!', accent: '#b45309' },
  ];

  signs.forEach(({ coords: [sx, sy], title, l1, l2, accent }) => {
    const nbGroup = new THREE.Group();
    const postL = new THREE.Mesh(nbPostGeom, nbWoodMat);
    postL.position.set(-0.62, 0.77, 0);
    postL.castShadow = true;
    const postR = new THREE.Mesh(nbPostGeom, nbWoodMat);
    postR.position.set(0.62, 0.77, 0);
    postR.castShadow = true;

    const colL = new THREE.Mesh(nbCollarGeom, nbStoneMat);
    colL.position.set(-0.62, 0.09, 0);
    const colR = new THREE.Mesh(nbCollarGeom, nbStoneMat);
    colR.position.set(0.62, 0.09, 0);

    const frame = new THREE.Mesh(nbFrameGeom, nbWoodMat);
    frame.position.set(0, 1.12, 0);
    frame.castShadow = true;
    frame.receiveShadow = true;

    const roof = new THREE.Mesh(nbRoofGeom, nbRoofMat);
    roof.position.set(0, 1.66, 0.04);
    roof.rotation.x = 0.14;
    roof.castShadow = true;

    const tex = track(createNoticeBoardTexture(title, l1, l2, accent));
    const faceMat = track(
      new THREE.MeshStandardMaterial({
        map: tex,
        emissiveMap: tex,
        emissive: new THREE.Color('#ffffff'),
        emissiveIntensity: 0.18,
        roughness: 0.72,
      })
    );
    const faceF = new THREE.Mesh(nbFaceGeom, faceMat);
    faceF.position.set(0, 1.12, 0.065);
    const faceB = new THREE.Mesh(nbFaceGeom, faceMat);
    faceB.position.set(0, 1.12, -0.065);
    faceB.rotation.y = Math.PI;

    const hood = new THREE.Mesh(nbLampGeom, lampIronMat);
    hood.position.set(0, 1.59, 0.16);
    const glowBar = new THREE.Mesh(track(new THREE.BoxGeometry(0.36, 0.03, 0.06)), lampBulbMat);
    glowBar.position.set(0, 1.56, 0.15);

    nbGroup.add(postL, postR, colL, colR, frame, roof, faceF, faceB, hood, glowBar);
    const wp = tileToWorld(sx, sy);
    nbGroup.position.set(wp.x, getTerrainHeight(wp.x, wp.z), wp.z);
    scene.add(nbGroup);
  });

  // Note: Pixel Pup (pikachu.glb) is spawned as an interactive NPC in CharacterRig.ts at (4, 7)

  // 11. Soft-Fading Volumetric Sun Shafts & Soft Circular Particle Systems
  const volumetricGroup = new THREE.Group();
  const rayGeom = track(new THREE.CylinderGeometry(1.4, 5.2, 26, 20, 1, true));
  const rayMat = track(
    new THREE.ShaderMaterial({
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
      vertexShader: `
        varying vec2 vUv;
        varying vec3 vNormalView;
        varying vec3 vViewDir;
        void main() {
          vUv = uv;
          vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
          vNormalView = normalize(normalMatrix * normal);
          vViewDir = normalize(-mvPos.xyz);
          gl_Position = projectionMatrix * mvPos;
        }
      `,
      fragmentShader: `
        varying vec2 vUv;
        varying vec3 vNormalView;
        varying vec3 vViewDir;
        void main() {
          float edgeFade = pow(abs(dot(normalize(vNormalView), normalize(vViewDir))), 2.8);
          float vertFade = smoothstep(0.0, 0.35, vUv.y) * smoothstep(1.0, 0.55, vUv.y);
          float alpha = edgeFade * vertFade * 0.055;
          gl_FragColor = vec4(1.0, 0.94, 0.78, alpha);
        }
      `,
    })
  );
  const rayAnchors: Array<[number, number]> = [
    [12, 8],
    [22, 10],
    [8, 18],
    [17, 24],
  ];
  rayAnchors.forEach(([rx, rz]) => {
    const beam = new THREE.Mesh(rayGeom, rayMat);
    beam.position.set(rx * TILE_SIZE_3D + sunDir.x * 8, 12, rz * TILE_SIZE_3D + sunDir.z * 8);
    beam.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), sunDir);
    volumetricGroup.add(beam);
  });
  scene.add(volumetricGroup);

  // Soft circular radial particle sprite (eliminates square Points)
  const pCanvas = document.createElement('canvas');
  pCanvas.width = 32;
  pCanvas.height = 32;
  const pCtx = pCanvas.getContext('2d')!;
  const pGrad = pCtx.createRadialGradient(16, 16, 1, 16, 16, 15);
  pGrad.addColorStop(0, 'rgba(255,255,255,1)');
  pGrad.addColorStop(0.45, 'rgba(255,255,255,0.65)');
  pGrad.addColorStop(1, 'rgba(255,255,255,0)');
  pCtx.fillStyle = pGrad;
  pCtx.fillRect(0, 0, 32, 32);
  const particleSprite = track(new THREE.CanvasTexture(pCanvas));

  // Dust motes + Fountain spray + Footstep particles (pooled Points)
  const dustCount = 220;
  const dustPositions = new Float32Array(dustCount * 3);
  for (let i = 0; i < dustCount; i++) {
    dustPositions[i * 3] = Math.random() * WORLD_WIDTH;
    dustPositions[i * 3 + 1] = 0.6 + Math.random() * 6.5;
    dustPositions[i * 3 + 2] = Math.random() * WORLD_HEIGHT;
  }
  const dustGeom = track(new THREE.BufferGeometry());
  dustGeom.setAttribute('position', new THREE.BufferAttribute(dustPositions, 3));
  const dustMat = track(
    new THREE.PointsMaterial({
      map: particleSprite,
      color: '#fef3c7',
      size: 0.24,
      transparent: true,
      opacity: 0.55,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    })
  );
  const dustPoints = new THREE.Points(dustGeom, dustMat);
  scene.add(dustPoints);

  // Fountain mist particles
  const mistCount = 64;
  const mistPositions = new Float32Array(mistCount * 3);
  const mistVel = new Float32Array(mistCount * 3);
  const fCenterX = 12.0 * TILE_SIZE_3D;
  const fCenterZ = 6.3 * TILE_SIZE_3D;
  for (let i = 0; i < mistCount; i++) {
    mistPositions[i * 3] = fCenterX;
    mistPositions[i * 3 + 1] = 1.85;
    mistPositions[i * 3 + 2] = fCenterZ;
    const a = (i / mistCount) * Math.PI * 2;
    mistVel[i * 3] = Math.cos(a) * (0.35 + Math.random() * 0.45);
    mistVel[i * 3 + 1] = 1.2 + Math.random() * 0.9;
    mistVel[i * 3 + 2] = Math.sin(a) * (0.35 + Math.random() * 0.45);
  }
  const mistGeom = track(new THREE.BufferGeometry());
  mistGeom.setAttribute('position', new THREE.BufferAttribute(mistPositions, 3));
  const mistMat = track(
    new THREE.PointsMaterial({
      map: particleSprite,
      color: '#bae6fd',
      size: 0.22,
      transparent: true,
      opacity: 0.72,
      depthWrite: false,
    })
  );
  const mistPoints = new THREE.Points(mistGeom, mistMat);
  scene.add(mistPoints);

  // Footstep / grass rustle particles
  const stepCount = 48;
  const stepPositions = new Float32Array(stepCount * 3);
  const stepLife = new Float32Array(stepCount);
  const stepVel = new Float32Array(stepCount * 3);
  let stepCursor = 0;
  let stepSpawnAccum = 0;
  const footDustGeom = track(new THREE.BufferGeometry());
  footDustGeom.setAttribute('position', new THREE.BufferAttribute(stepPositions, 3));
  const footDustMat = track(
    new THREE.PointsMaterial({
      map: particleSprite,
      color: '#d9f99d',
      size: 0.22,
      transparent: true,
      opacity: 0.7,
      depthWrite: false,
    })
  );
  const stepPoints = new THREE.Points(footDustGeom, footDustMat);
  scene.add(stepPoints);

  const updateParticles = (
    dt: number,
    elapsed: number,
    playerPos: THREE.Vector3,
    isMoving: boolean,
    inTallGrass: boolean
  ) => {
    // 1. Dust motes drift, waterfall, Gojo Infinity & lake water shader time
    waterfallUniforms.uTime.value = elapsed;
    if (radarDish) {
      radarDish.rotation.y = elapsed * 0.45;
    }
    if (domainWaveDir !== 0) {
      domainWave += domainWaveDir * dt * 1.35;
      if (domainWave >= 1) {
        domainWave = 1;
        domainWaveDir = 0;
        domainSphere.visible = false;
      } else if (domainWave <= 0) {
        domainWave = 0;
        domainWaveDir = 0;
        domainSphere.visible = false;
      } else {
        domainSphere.visible = true;
        const radius = 0.5 + domainWave * 94.5;
        domainSphere.scale.setScalar(radius);
        domainSphereMat.opacity = Math.sin(domainWave * Math.PI) * 0.55;
      }
    }
    infRing1.rotation.x = elapsed * 2.4;
    infRing1.rotation.y = elapsed * 1.7;
    infRing2.rotation.y = -elapsed * 2.1;
    infRing2.rotation.z = elapsed * 1.5;
    const infPulse = 1 + Math.sin(elapsed * 4.5) * 0.14;
    infAura.scale.setScalar(infPulse);
    infLight.intensity = 3.0 + Math.sin(elapsed * 5.0) * 0.7;
    sixEyesHalo.scale.setScalar(1 + Math.sin(elapsed * 6.0) * 0.22);
    waterUniforms.uTime.value = elapsed;
    const dAttr = dustGeom.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < dustCount; i++) {
      let y = dAttr.getY(i) + Math.sin(elapsed + i) * 0.08 * dt;
      let x = dAttr.getX(i) + 0.18 * dt;
      if (x > WORLD_WIDTH) x -= WORLD_WIDTH;
      if (y > 7.5) y = 0.6;
      dAttr.setXY(i, x, y);
    }
    dAttr.needsUpdate = true;

    // 2. Fountain mist
    const mAttr = mistGeom.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < mistCount; i++) {
      let x = mAttr.getX(i) + mistVel[i * 3] * dt;
      let y = mAttr.getY(i) + mistVel[i * 3 + 1] * dt;
      let z = mAttr.getZ(i) + mistVel[i * 3 + 2] * dt;
      mistVel[i * 3 + 1] -= 3.8 * dt;
      if (y < 0.35) {
        x = fCenterX + (Math.random() - 0.5) * 0.1;
        y = 1.85;
        z = fCenterZ + (Math.random() - 0.5) * 0.1;
        const a = Math.random() * Math.PI * 2;
        mistVel[i * 3] = Math.cos(a) * (0.35 + Math.random() * 0.45);
        mistVel[i * 3 + 1] = 1.2 + Math.random() * 0.9;
        mistVel[i * 3 + 2] = Math.sin(a) * (0.35 + Math.random() * 0.45);
      }
      mAttr.setXYZ(i, x, y, z);
    }
    mAttr.needsUpdate = true;

    // 3. Footstep dust & tall grass rustle
    if (isMoving) {
      stepSpawnAccum += dt;
      if (stepSpawnAccum > (inTallGrass ? 0.04 : 0.12)) {
        stepSpawnAccum = 0;
        const idx = stepCursor++ % stepCount;
        stepPositions[idx * 3] = playerPos.x + (Math.random() - 0.5) * 0.35;
        stepPositions[idx * 3 + 1] = playerPos.y + 0.08;
        stepPositions[idx * 3 + 2] = playerPos.z + (Math.random() - 0.5) * 0.35;
        stepVel[idx * 3] = (Math.random() - 0.5) * 0.8;
        stepVel[idx * 3 + 1] = inTallGrass ? 1.4 : 0.65;
        stepVel[idx * 3 + 2] = (Math.random() - 0.5) * 0.8;
        stepLife[idx] = 0.65;
      }
    }
    const sAttr = footDustGeom.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < stepCount; i++) {
      if (stepLife[i] > 0) {
        stepLife[i] -= dt;
        stepPositions[i * 3] += stepVel[i * 3] * dt;
        stepPositions[i * 3 + 1] += stepVel[i * 3 + 1] * dt;
        stepPositions[i * 3 + 2] += stepVel[i * 3 + 2] * dt;
        stepVel[i * 3 + 1] -= 2.4 * dt;
        sAttr.setXYZ(i, stepPositions[i * 3], stepPositions[i * 3 + 1], stepPositions[i * 3 + 2]);
      } else {
        sAttr.setXYZ(i, 0, -50, 0);
      }
    }
    sAttr.needsUpdate = true;
  };

  // 12. Mini Soccer Goalpost on Lawn (near x=21.5m, z=7.6m facing south toward football)
  const goalCenterX = 21.5;
  const goalCenterZ = 7.6;
  const goalW = 2.6;
  const goalH = 1.45;
  const topD = 0.45;
  const goalD = 0.95;
  const goalTerrainY = getTerrainHeight(goalCenterX, goalCenterZ);

  const postMat = track(
    new THREE.MeshStandardMaterial({
      color: '#f8fafc',
      roughness: 0.28,
      metalness: 0.38,
    })
  );
  const sleeveMat = track(
    new THREE.MeshStandardMaterial({
      color: '#1e293b',
      roughness: 0.7,
      metalness: 0.2,
    })
  );

  // Procedural woven nylon net texture (crisp criss-cross cords with transparent cells)
  const netCanvas = document.createElement('canvas');
  netCanvas.width = 128;
  netCanvas.height = 128;
  const nCtx = netCanvas.getContext('2d')!;
  nCtx.clearRect(0, 0, 128, 128);
  const drawNetStrand = (x1: number, y1: number, x2: number, y2: number) => {
    nCtx.strokeStyle = 'rgba(148, 163, 184, 0.7)';
    nCtx.lineWidth = 7;
    nCtx.beginPath();
    nCtx.moveTo(x1, y1);
    nCtx.lineTo(x2, y2);
    nCtx.stroke();
    nCtx.strokeStyle = 'rgba(248, 250, 252, 0.96)';
    nCtx.lineWidth = 4;
    nCtx.beginPath();
    nCtx.moveTo(x1, y1);
    nCtx.lineTo(x2, y2);
    nCtx.stroke();
  };
  for (let i = -128; i <= 256; i += 32) {
    drawNetStrand(i, 0, i + 128, 128);
    drawNetStrand(i, 128, i + 128, 0);
  }
  const netTex = track(new THREE.CanvasTexture(netCanvas));
  netTex.wrapS = THREE.RepeatWrapping;
  netTex.wrapT = THREE.RepeatWrapping;
  netTex.colorSpace = THREE.SRGBColorSpace;
  netTex.anisotropy = 4;

  const netMat = track(
    new THREE.MeshStandardMaterial({
      map: netTex,
      transparent: true,
      alphaTest: 0.22,
      side: THREE.DoubleSide,
      roughness: 0.85,
      metalness: 0.04,
      color: '#f1f5f9',
    })
  );

  const goalGroup = new THREE.Group();
  const postRadius = 0.052;
  const backRadius = 0.036;

  // Helper to create a cylinder segment between two 3D points
  const makeTube = (a: THREE.Vector3, b: THREE.Vector3, radius: number, mat: THREE.Material) => {
    const dir = new THREE.Vector3().subVectors(b, a);
    const len = dir.length();
    const geom = track(new THREE.CylinderGeometry(radius, radius, len, 12));
    const mesh = new THREE.Mesh(geom, mat);
    mesh.position.copy(a).addScaledVector(dir, 0.5);
    mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    return mesh;
  };

  const pFL = new THREE.Vector3(-goalW / 2, 0, 0);
  const pFR = new THREE.Vector3(goalW / 2, 0, 0);
  const pTL = new THREE.Vector3(-goalW / 2, goalH, 0);
  const pTR = new THREE.Vector3(goalW / 2, goalH, 0);
  const pBTL = new THREE.Vector3(-goalW / 2, goalH, -topD);
  const pBTR = new THREE.Vector3(goalW / 2, goalH, -topD);
  const pBBL = new THREE.Vector3(-goalW / 2, 0.036, -goalD);
  const pBBR = new THREE.Vector3(goalW / 2, 0.036, -goalD);
  const pFBL = new THREE.Vector3(-goalW / 2, 0.036, 0);
  const pFBR = new THREE.Vector3(goalW / 2, 0.036, 0);

  // Rigid front uprights + crossbar + smooth corner elbows
  goalGroup.add(makeTube(pFL, pTL, postRadius, postMat));
  goalGroup.add(makeTube(pFR, pTR, postRadius, postMat));
  goalGroup.add(makeTube(pTL, pTR, postRadius, postMat));

  const cornerGeom = track(new THREE.SphereGeometry(postRadius * 1.03, 12, 12));
  const backCornerGeom = track(new THREE.SphereGeometry(backRadius * 1.05, 10, 10));
  for (const pt of [pTL, pTR]) {
    const cMesh = new THREE.Mesh(cornerGeom, postMat);
    cMesh.position.copy(pt);
    cMesh.castShadow = true;
    goalGroup.add(cMesh);
  }
  for (const pt of [pBTL, pBTR, pBBL, pBBR]) {
    const cMesh = new THREE.Mesh(backCornerGeom, postMat);
    cMesh.position.copy(pt);
    cMesh.castShadow = true;
    goalGroup.add(cMesh);
  }

  // Back top arms, angled stanchions, and ground base frame
  goalGroup.add(makeTube(pTL, pBTL, backRadius, postMat));
  goalGroup.add(makeTube(pTR, pBTR, backRadius, postMat));
  goalGroup.add(makeTube(pBTL, pBBL, backRadius, postMat));
  goalGroup.add(makeTube(pBTR, pBBR, backRadius, postMat));
  goalGroup.add(makeTube(pFBL, pBBL, backRadius, postMat));
  goalGroup.add(makeTube(pFBR, pBBR, backRadius, postMat));
  goalGroup.add(makeTube(pBBL, pBBR, backRadius, postMat));

  // Ground anchor collars at front posts
  const collarGeom = track(new THREE.CylinderGeometry(0.068, 0.072, 0.07, 12));
  for (const pt of [pFL, pFR]) {
    const collar = new THREE.Mesh(collarGeom, sleeveMat);
    collar.position.set(pt.x, 0.035, pt.z);
    collar.castShadow = true;
    goalGroup.add(collar);
  }

  // Subdivided Cloth Net Panels (Back, Top Roof, Left Side, Right Side)
  interface NetClothPanel {
    geom: THREE.BufferGeometry;
    basePos: Float32Array;
    weights: Float32Array;
    normalDir: THREE.Vector3;
  }
  const netPanels: NetClothPanel[] = [];

  const createNetPanel = (
    segsX: number,
    segsY: number,
    uRepeat: number,
    vRepeat: number,
    evalPoint: (u: number, v: number) => { pos: THREE.Vector3; weight: number },
    normalDir: THREE.Vector3
  ) => {
    const geom = track(new THREE.BufferGeometry());
    const cols = segsX + 1;
    const rows = segsY + 1;
    const positions = new Float32Array(cols * rows * 3);
    const uvs = new Float32Array(cols * rows * 2);
    const weights = new Float32Array(cols * rows);
    const indices: number[] = [];

    for (let j = 0; j < rows; j++) {
      const v = j / segsY;
      for (let i = 0; i < cols; i++) {
        const u = i / segsX;
        const idx = j * cols + i;
        const { pos, weight } = evalPoint(u, v);
        positions[idx * 3] = pos.x;
        positions[idx * 3 + 1] = pos.y;
        positions[idx * 3 + 2] = pos.z;
        uvs[idx * 2] = u * uRepeat;
        uvs[idx * 2 + 1] = v * vRepeat;
        weights[idx] = weight;
      }
    }

    for (let j = 0; j < segsY; j++) {
      for (let i = 0; i < segsX; i++) {
        const a = j * cols + i;
        const b = a + 1;
        const c = (j + 1) * cols + i;
        const d = c + 1;
        indices.push(a, b, d, a, d, c);
      }
    }

    geom.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geom.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
    geom.setIndex(indices);
    geom.computeVertexNormals();

    const mesh = new THREE.Mesh(geom, netMat);
    mesh.castShadow = false;
    mesh.receiveShadow = true;
    goalGroup.add(mesh);

    netPanels.push({
      geom,
      basePos: new Float32Array(positions),
      weights,
      normalDir,
    });
  };

  // Back sloped net panel (with gentle natural catenary sag)
  createNetPanel(
    18,
    12,
    8.5,
    5.5,
    (u, v) => {
      const x = (u - 0.5) * goalW;
      const y = 0.04 + v * (goalH - 0.04);
      const slopeZ = -goalD + v * (goalD - topD);
      const sag = Math.sin(u * Math.PI) * Math.sin(v * Math.PI) * 0.07;
      const weight = Math.sin(u * Math.PI) * Math.sin(v * Math.PI);
      return { pos: new THREE.Vector3(x, y, slopeZ - sag), weight };
    },
    new THREE.Vector3(0, 0.15, -1).normalize()
  );

  // Top roof net panel
  createNetPanel(
    18,
    6,
    8.5,
    1.8,
    (u, v) => {
      const x = (u - 0.5) * goalW;
      const z = -v * topD;
      const sag = Math.sin(u * Math.PI) * Math.sin(v * Math.PI) * 0.035;
      const weight = Math.sin(u * Math.PI) * Math.sin(v * Math.PI);
      return { pos: new THREE.Vector3(x, goalH - sag, z), weight };
    },
    new THREE.Vector3(0, 1, 0)
  );

  // Left side trapezoidal net panel
  createNetPanel(
    8,
    12,
    3.0,
    5.5,
    (u, v) => {
      const y = 0.04 + v * (goalH - 0.04);
      const backZAtV = -goalD + v * (goalD - topD);
      const z = u * backZAtV;
      const sag = Math.sin(u * Math.PI) * Math.sin(v * Math.PI) * 0.035;
      const weight = Math.sin(u * Math.PI) * Math.sin(v * Math.PI);
      return { pos: new THREE.Vector3(-goalW / 2 - sag, y, z), weight };
    },
    new THREE.Vector3(-1, 0, 0)
  );

  // Right side trapezoidal net panel
  createNetPanel(
    8,
    12,
    3.0,
    5.5,
    (u, v) => {
      const y = 0.04 + v * (goalH - 0.04);
      const backZAtV = -goalD + v * (goalD - topD);
      const z = u * backZAtV;
      const sag = Math.sin(u * Math.PI) * Math.sin(v * Math.PI) * 0.035;
      const weight = Math.sin(u * Math.PI) * Math.sin(v * Math.PI);
      return { pos: new THREE.Vector3(goalW / 2 + sag, y, z), weight };
    },
    new THREE.Vector3(1, 0, 0)
  );

  goalGroup.position.set(goalCenterX, goalTerrainY, goalCenterZ);
  scene.add(goalGroup);

  const goalBox = {
    minX: goalCenterX - goalW / 2,
    maxX: goalCenterX + goalW / 2,
    minZ: goalCenterZ - goalD,
    maxZ: goalCenterZ + 0.12,
  };

  // Cloth net flex & impact ripple state
  let netImpactTimer = 99;
  let netImpactStrength = 0;
  let netImpactLocalX = 0;
  let netImpactLocalY = goalH * 0.35;

  const triggerGoalNetRipple = (worldX: number, worldY: number, strength = 1.0) => {
    netImpactTimer = 0;
    netImpactStrength = Math.min(1.6, Math.max(0.35, strength));
    netImpactLocalX = THREE.MathUtils.clamp(worldX - goalCenterX, -goalW * 0.45, goalW * 0.45);
    netImpactLocalY = THREE.MathUtils.clamp(worldY - goalTerrainY, 0.15, goalH * 0.85);
  };

  const updateGoalNet = (dt: number, elapsed: number, ballPos: THREE.Vector3, ballVel: THREE.Vector3) => {
    if (netImpactTimer < 4.0) {
      netImpactTimer += dt;
    }
    const impactEnvelope =
      netImpactTimer < 3.5
        ? netImpactStrength * Math.exp(-netImpactTimer * 2.8) * Math.cos(netImpactTimer * 13.5)
        : 0;

    // Also flex softly if the ball is physically pressing near the net
    const ballRelX = ballPos.x - goalCenterX;
    const ballRelZ = ballPos.z - goalCenterZ;
    const ballSpeed = Math.hypot(ballVel.x, ballVel.z);
    const ballNearGoal =
      Math.abs(ballRelX) < goalW * 0.65 && ballRelZ <= 0.15 && ballRelZ >= -goalD - 0.35;
    if (ballNearGoal && ballSpeed > 1.2 && netImpactTimer > 0.25) {
      triggerGoalNetRipple(ballPos.x, ballPos.y, Math.min(1.3, ballSpeed * 0.14));
    }

    for (const panel of netPanels) {
      const posAttr = panel.geom.getAttribute('position') as THREE.BufferAttribute;
      const arr = posAttr.array as Float32Array;
      const base = panel.basePos;
      const weights = panel.weights;

      for (let i = 0; i < weights.length; i++) {
        const w = weights[i];
        if (w <= 0.001) continue;

        const bx = base[i * 3];
        const by = base[i * 3 + 1];
        const bz = base[i * 3 + 2];

        // Gentle wind flutter
        const wind =
          (Math.sin(elapsed * 2.4 + bx * 2.2 + by * 2.0 + bz * 1.7) * 0.014 +
            Math.sin(elapsed * 4.1 + bx * 4.5 - by * 3.1) * 0.006) *
          w;

        // Localized impact bulge + ripple
        let impactOffset = 0;
        if (Math.abs(impactEnvelope) > 0.001) {
          const distToImpact = Math.hypot(bx - netImpactLocalX, by - netImpactLocalY);
          const falloff = Math.exp(-distToImpact * 1.6);
          const rippleWave = Math.cos(distToImpact * 5.0 - netImpactTimer * 18.0);
          impactOffset = impactEnvelope * w * (0.24 * falloff + 0.04 * falloff * rippleWave);
        }

        const totalDisp = wind + impactOffset;
        arr[i * 3] = bx + panel.normalDir.x * totalDisp;
        arr[i * 3 + 1] = by + panel.normalDir.y * totalDisp;
        arr[i * 3 + 2] = bz + panel.normalDir.z * totalDisp;
      }

      posAttr.needsUpdate = true;
    }
  };

  // 13. 6 Town Streetlamps with Dynamic Night/Sunset PointLights
  const lampLights: THREE.PointLight[] = [];
  const lampPostGeom = track(new THREE.CylinderGeometry(0.05, 0.08, 2.8, 8));
  const lampHeadGeom = track(new THREE.SphereGeometry(0.18, 12, 10));
  const lampCoords: Array<[number, number]> = [
    [7.5, 9.8],
    [15.5, 9.8],
    [10.2, 12.2],
    [17.5, 18.8],
    [25.5, 18.8],
    [13.5, 20.8],
    [29.4, 2.0], // Cliff top stair landing lantern
  ];
  lampCoords.forEach(([lx, lz]) => {
    const wx = lx * TILE_SIZE_3D;
    const wz = lz * TILE_SIZE_3D;
    const wy = getTerrainHeight(wx, wz);
    const lg = new THREE.Group();
    const pole = new THREE.Mesh(lampPostGeom, lampIronMat);
    pole.position.y = 1.4;
    pole.castShadow = true;
    const head = new THREE.Mesh(lampHeadGeom, lampBulbMat);
    head.position.y = 2.9;
    const pLight = new THREE.PointLight('#fbbf24', 0, 14, 1.6);
    pLight.position.y = 2.8;
    lampLights.push(pLight);
    lg.add(pole, head, pLight);
    lg.position.set(wx, wy, wz);
    scene.add(lg);
  });

  // 14. Warm Building Porch Lights (all 6 buildings so doors & nearby NPCs are well-lit at dusk/night)
  const porchLanternGeom = track(new THREE.BoxGeometry(0.24, 0.32, 0.24));
  const porchCoords: Array<[number, number, number, number, number]> = [
    [3.5, 5.35, 2.7, 0, 1],     // Aritro's House (extreme NW corner, illuminates Pikachu & entrance)
    [22.5, 6.35, 2.8, 0, 1],    // AI Research Lab (illuminates Minato & entrance)
    [7.65, 14.8, 2.8, 1, 0],    // Pokédex Center (facing East toward Town Square)
    [21.0, 16.35, 2.8, 0, 1],   // Tech Stack Mart (illuminates Hinata & entrance)
    [30.35, 14.0, 2.8, -1, 0],  // Developer Arcade Corner (facing West toward street)
    [16.5, 22.65, 3.0, 0, -1],  // Silicon Gym (facing North toward Town Square)
  ];
  let gymPorchLight: THREE.PointLight | null = null;
  const gymLanternMat = track(
    new THREE.MeshStandardMaterial({
      color: '#fef08a',
      emissive: '#fbbf24',
      emissiveIntensity: 1.35,
      roughness: 0.25,
    })
  );
  porchCoords.forEach(([px, pz, py, dirX, dirZ], idx) => {
    const isGym = idx === 5;
    const wx = px * TILE_SIZE_3D;
    const wz = pz * TILE_SIZE_3D;
    const wy = getTerrainHeight(wx, wz);
    const lantern = new THREE.Mesh(porchLanternGeom, isGym ? gymLanternMat : lampBulbMat);
    lantern.position.set(wx, wy + py, wz);
    scene.add(lantern);

    const pLight = new THREE.PointLight('#ffd27d', 0, isGym ? 17 : 15, 1.45);
    pLight.position.set(wx + dirX * 0.6, wy + py - 0.15, wz + dirZ * 0.6);
    lampLights.push(pLight);
    if (isGym) gymPorchLight = pLight;
    scene.add(pLight);
  });

  let currentBaseTime: 'day' | 'sunset' | 'night' = 'sunset';
  let domainActive = false;
  let domainWave = 0;
  let domainWaveDir: -1 | 0 | 1 = 0;

  const setTimeOfDay = (mode: 'day' | 'sunset' | 'night') => {
    currentBaseTime = mode;
    domainActive = false;
    skyUniforms.uDomainFactor.value = 0;
    lampLights.forEach((l) => l.color.set('#ffd27d'));
    lampBulbMat.emissive.set('#fbbf24');
    (infCore.material as THREE.MeshBasicMaterial).color.set('#e0f2fe');
    (infAura.material as THREE.MeshBasicMaterial).color.set('#38bdf8');
    (infRing1.material as THREE.MeshBasicMaterial).color.set('#38bdf8');
    infLight.color.set('#38bdf8');

    if (mode === 'day') {
      skyUniforms.uNightFactor.value = 0;
      skyUniforms.uSunsetFactor.value = 0;
      sunDir.set(0.68, 0.50, 0.52).normalize();
      sunLight.color.set('#ffe8c2');
      sunLight.intensity = 2.55;
      hemiLight.color.set('#93c5fd');
      hemiLight.groundColor.set('#3a5228');
      hemiLight.intensity = 0.52;
      if (scene.fog instanceof THREE.FogExp2) scene.fog.color.set('#c2d6e6');
      scene.environmentIntensity = 0.52;
      sssScaleUniform.value = 1.0;
      leafMaterial.color.set('#ffffff');
      lampBulbMat.emissiveIntensity = 0.15;
      warmWindowMat.emissiveIntensity = 0.18;
      glassBayMat.emissiveIntensity = 0.16;
      neonPurpleMat.emissiveIntensity = 0.55;
      neonCyanMat.emissiveIntensity = 0.5;
      signMaterials.forEach((m) => (m.emissiveIntensity = 0.08));
      dustMat.color.set('#fef3c7');
      dustMat.size = 0.24;
      dustMat.opacity = 0.52;
      lampLights.forEach((l) => (l.intensity = 0));
      if (gymPorchLight) gymPorchLight.intensity = 4.2;
    } else if (mode === 'sunset') {
      skyUniforms.uNightFactor.value = 0;
      skyUniforms.uSunsetFactor.value = 1;
      sunDir.set(0.85, 0.18, 0.48).normalize();
      sunLight.color.set('#ff9e5e');
      sunLight.intensity = 2.2;
      hemiLight.color.set('#fda4af');
      hemiLight.groundColor.set('#3b2820');
      hemiLight.intensity = 0.48;
      if (scene.fog instanceof THREE.FogExp2) scene.fog.color.set('#e5a582');
      scene.environmentIntensity = 0.45;
      sssScaleUniform.value = 0.65;
      leafMaterial.color.set('#ffe8d1');
      lampBulbMat.emissiveIntensity = 1.4;
      warmWindowMat.emissiveIntensity = 0.95;
      glassBayMat.emissiveIntensity = 0.55;
      neonPurpleMat.emissiveIntensity = 1.15;
      neonCyanMat.emissiveIntensity = 1.1;
      signMaterials.forEach((m) => (m.emissiveIntensity = 0.45));
      dustMat.color.set('#fbbf24');
      dustMat.size = 0.28;
      dustMat.opacity = 0.72;
      lampLights.forEach((l) => (l.intensity = 5.2));
    } else {
      skyUniforms.uNightFactor.value = 1;
      skyUniforms.uSunsetFactor.value = 0;
      skyUniforms.uDomainFactor.value = 1;
      sunDir.set(-0.45, 0.62, -0.58).normalize();
      sunLight.color.set('#93b4ff');
      sunLight.intensity = 0.95;
      hemiLight.color.set('#3b5998');
      hemiLight.groundColor.set('#1e293b');
      hemiLight.intensity = 0.55;
      if (scene.fog instanceof THREE.FogExp2) scene.fog.color.set('#0b1324');
      scene.environmentIntensity = 0.34;
      sssScaleUniform.value = 0.04;
      leafMaterial.color.set('#647f78');
      lampBulbMat.emissiveIntensity = 2.2;
      warmWindowMat.emissiveIntensity = 1.65;
      glassBayMat.emissiveIntensity = 0.9;
      neonPurpleMat.emissiveIntensity = 1.6;
      neonCyanMat.emissiveIntensity = 1.5;
      signMaterials.forEach((m) => (m.emissiveIntensity = 0.85));
      dustMat.color.set('#fcd34d');
      dustMat.size = 0.32;
      dustMat.opacity = 0.88;
      lampLights.forEach((l) => (l.intensity = 8.5));
    }
    skyUniforms.uSunDir.value.copy(sunDir);
    sunLight.position.set(WORLD_WIDTH * 0.5 + sunDir.x * 52, sunDir.y * 52, WORLD_HEIGHT * 0.5 + sunDir.z * 52);
  };

  const toggleGojoDomain = (): boolean => {
    domainActive = !domainActive;
    if (domainActive) {
      domainWave = 0.01;
      domainWaveDir = 1;
      skyUniforms.uNightFactor.value = 1;
      skyUniforms.uSunsetFactor.value = 0;
      skyUniforms.uDomainFactor.value = 1;
      sunDir.set(-0.45, 0.58, -0.52).normalize();
      sunLight.color.set('#c084fc');
      sunLight.intensity = 1.35;
      hemiLight.color.set('#9333ea');
      hemiLight.groundColor.set('#1e1b4b');
      hemiLight.intensity = 0.72;
      if (scene.fog instanceof THREE.FogExp2) scene.fog.color.set('#1a0b2e');
      scene.environmentIntensity = 0.42;
      sssScaleUniform.value = 0.15;
      leafMaterial.color.set('#7c3aed');
      lampLights.forEach((l) => {
        l.color.set('#c084fc');
        l.intensity = 6.5;
      });
      lampBulbMat.emissive.set('#c084fc');
      lampBulbMat.emissiveIntensity = 1.75;
      warmWindowMat.emissiveIntensity = 1.15;
      glassBayMat.emissiveIntensity = 0.85;
      neonPurpleMat.emissiveIntensity = 2.0;
      neonCyanMat.emissiveIntensity = 1.35;
      signMaterials.forEach((m) => (m.emissiveIntensity = 0.75));
      dustMat.color.set('#e9d5ff');
      dustMat.size = 0.34;
      dustMat.opacity = 0.88;
      (infCore.material as THREE.MeshBasicMaterial).color.set('#f3e8ff');
      (infAura.material as THREE.MeshBasicMaterial).color.set('#a855f7');
      (infRing1.material as THREE.MeshBasicMaterial).color.set('#d8b4fe');
      infLight.color.set('#a855f7');
      skyUniforms.uSunDir.value.copy(sunDir);
      sunLight.position.set(WORLD_WIDTH * 0.5 + sunDir.x * 52, sunDir.y * 52, WORLD_HEIGHT * 0.5 + sunDir.z * 52);
    } else {
      domainWave = 0.99;
      domainWaveDir = -1;
      setTimeOfDay(currentBaseTime);
    }
    return domainActive;
  };

  return {
    sunLight,
    sunDir,
    hemiLight,
    skyUniforms,
    grassMaterial,
    leafMaterial,
    waterReflector,
    waterSurface,
    waterNormalTex,
    footballMesh,
    goalBox,
    tvScreenMesh,
    tvScreenCanvas,
    tvScreenCtx,
    tvScreenTexture,
    ducks,
    volumetricGroup,
    gojoGroup,
    toggleGojoDomain,
    setTimeOfDay,
    updateParticles,
    updateGoalNet,
    triggerGoalNetRipple,
    updateTVScreen,
    dispose: () => {
      disposables.forEach((d) => d.dispose());
    },
  };
}
