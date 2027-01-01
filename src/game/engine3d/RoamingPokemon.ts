import * as THREE from 'three';
import { GLTFLoader, GLTF } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/examples/jsm/loaders/DRACOLoader.js';
import { CLIFF_HEIGHT, getTerrainHeight, tileToWorld } from './constants';
import { CollisionWorld } from './CollisionWorld';
import { soundManager } from '../audio/SoundManager';
import { applyPokemonSurfaceTextures } from './pokemonTextures';

type SpeciesId = 'bulbasaur' | 'charmander' | 'squirtle' | 'eevee' | 'jigglypuff' | 'pikachu';

interface SpeciesSpec {
  path: string;
  heightMeters: number;
  speed: number;
}

const SPECIES_SPECS: Record<SpeciesId, SpeciesSpec> = {
  bulbasaur: { path: '/models/bulbasaur.glb?v=3', heightMeters: 0.7, speed: 1.15 },
  charmander: { path: '/models/charmander.glb', heightMeters: 0.6, speed: 1.45 },
  squirtle: { path: '/models/squirtle.glb', heightMeters: 0.5, speed: 1.25 },
  eevee: { path: '/models/eevee.glb', heightMeters: 0.3, speed: 1.65 },
  jigglypuff: { path: '/models/jigglypuff.glb', heightMeters: 0.5, speed: 1.05 },
  pikachu: { path: '/models/pikachu.glb', heightMeters: 0.4, speed: 1.55 },
};

interface RoamingEntry {
  species: SpeciesId;
  group: THREE.Group;
  model: THREE.Object3D | null;
  pos: THREE.Vector3;
  homeX: number;
  homeZ: number;
  targetX: number;
  targetZ: number;
  yaw: number;
  speed: number;
  phase: number;
  pauseTimer: number;
  cryCooldown: number;
  radius: number;
  flameLight?: THREE.PointLight;
  flameGroup?: THREE.Group;
}

const sharedShadowGeom = new THREE.CircleGeometry(1, 16);
const sharedShadowMat = new THREE.MeshBasicMaterial({
  color: '#000000',
  transparent: true,
  opacity: 0.25,
  depthWrite: false,
});

function createShadowDisc(radius: number): THREE.Mesh {
  const mesh = new THREE.Mesh(sharedShadowGeom, sharedShadowMat);
  mesh.scale.setScalar(radius);
  mesh.rotation.x = -Math.PI / 2;
  mesh.position.y = 0.025;
  return mesh;
}

function createZzzSprite(): THREE.Sprite {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 64;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.font = 'bold 34px monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 6;
    ctx.strokeText('Zzz...', 64, 32);
    ctx.fillStyle = '#e0f2fe';
    ctx.fillText('Zzz...', 64, 32);
  }
  const tex = new THREE.CanvasTexture(canvas);
  const mat = new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false });
  const sprite = new THREE.Sprite(mat);
  sprite.scale.set(1.1, 0.55, 1);
  return sprite;
}

/**
 * Manages lightweight roaming Pokemon at canonical Pokédex scale
 * plus the sleeping Snorlax perched atop the North-East cliff plateau.
 */
export class RoamingPokemonManager {
  private loader = (() => {
    const draco = new DRACOLoader();
    draco.setDecoderPath('/draco/');
    const l = new GLTFLoader();
    l.setDRACOLoader(draco);
    return l;
  })();
  private cache = new Map<string, Promise<GLTF>>();
  private entries: RoamingEntry[] = [];
  private snorlaxModel: THREE.Object3D | null = null;
  private snorlaxZzz: THREE.Sprite | null = null;
  private snorlaxBaseY = CLIFF_HEIGHT;
  private snorlaxPos = new THREE.Vector3();
  private snorlaxCryCooldown = 0;

  private loadGLTF(path: string): Promise<GLTF> {
    let p = this.cache.get(path);
    if (!p) {
      p = this.loader.loadAsync(path);
      this.cache.set(path, p);
    }
    return p;
  }

  public spawnAll(scene: THREE.Scene) {
    const spawns: Array<{ species: SpeciesId; tx: number; ty: number }> = [
      { species: 'bulbasaur', tx: 8, ty: 19 },
      { species: 'bulbasaur', tx: 25, ty: 10 },
      { species: 'charmander', tx: 23, ty: 20 },
      { species: 'charmander', tx: 28, ty: 24 },
      { species: 'squirtle', tx: 8, ty: 25 },
      { species: 'squirtle', tx: 14, ty: 8 },
      { species: 'eevee', tx: 5, ty: 9 },
      { species: 'eevee', tx: 18, ty: 18 },
      { species: 'jigglypuff', tx: 24, ty: 16 },
      { species: 'pikachu', tx: 20, ty: 10 },
    ];

    spawns.forEach((sp, idx) => {
      const spec = SPECIES_SPECS[sp.species];
      const wp = tileToWorld(sp.tx, sp.ty);
      wp.y = getTerrainHeight(wp.x, wp.z);

      const group = new THREE.Group();
      group.position.copy(wp);
      scene.add(group);

      const entry: RoamingEntry = {
        species: sp.species,
        group,
        model: null,
        pos: wp.clone(),
        homeX: wp.x,
        homeZ: wp.z,
        targetX: wp.x + (Math.random() - 0.5) * 4,
        targetZ: wp.z + (Math.random() - 0.5) * 4,
        yaw: Math.random() * Math.PI * 2,
        speed: spec.speed,
        phase: idx * 1.3,
        pauseTimer: Math.random() * 2.0,
        cryCooldown: 0,
        radius: Math.max(0.24, spec.heightMeters * 0.45),
      };
      this.entries.push(entry);

      this.loadGLTF(spec.path)
        .then((gltf) => {
          const clone = gltf.scene.clone(true);
          clone.updateMatrixWorld(true);
          const box = new THREE.Box3().setFromObject(clone);
          const size = new THREE.Vector3();
          box.getSize(size);
          if (size.y > 0.001) {
            const s = spec.heightMeters / size.y;
            clone.scale.setScalar(s);
            clone.updateMatrixWorld(true);
            const box2 = new THREE.Box3().setFromObject(clone);
            clone.position.y -= box2.min.y;
          }
          clone.traverse((obj) => {
            if ((obj as THREE.Mesh).isMesh) {
              obj.castShadow = false;
              obj.receiveShadow = true;
            }
          });
          applyPokemonSurfaceTextures(clone, sp.species);

          if (sp.species === 'charmander') {
            const flameMesh = clone.getObjectByName('flame') as THREE.Mesh | undefined;
            const flameWorld = new THREE.Vector3(0, 0.28, -0.34);
            if (flameMesh) {
              flameMesh.visible = false;
              flameMesh.updateMatrixWorld(true);
              const fBox = new THREE.Box3().setFromObject(flameMesh);
              fBox.getCenter(flameWorld);
            }
            const flameGroup = new THREE.Group();
            flameGroup.position.copy(flameWorld);

            const outerFlame = new THREE.Mesh(
              new THREE.ConeGeometry(0.065, 0.17, 10),
              new THREE.MeshBasicMaterial({
                color: '#ff5a00',
                transparent: true,
                opacity: 0.85,
                toneMapped: false,
              })
            );
            outerFlame.position.y = 0.04;

            const innerCore = new THREE.Mesh(
              new THREE.ConeGeometry(0.036, 0.11, 8),
              new THREE.MeshBasicMaterial({
                color: '#fff3a1',
                toneMapped: false,
              })
            );
            innerCore.position.y = 0.025;

            const flameLight = new THREE.PointLight('#ff6a1a', 1.8, 5.5, 2.0);
            flameLight.position.set(0, 0.08, 0);

            flameGroup.add(outerFlame, innerCore, flameLight);
            group.add(flameGroup);
            entry.flameGroup = flameGroup;
            entry.flameLight = flameLight;
          }

          group.add(createShadowDisc(Math.max(0.22, spec.heightMeters * 0.45)));
          group.add(clone);
          entry.model = clone;
        })
        .catch(() => {
          // Ignore non-critical model load errors
        });
    });

    // Sleeping Snorlax perched on top of the North-East cliff plateau (tx=31, ty=0.9)
    const snorlaxPos = tileToWorld(31, 0.9);
    snorlaxPos.y = getTerrainHeight(snorlaxPos.x, snorlaxPos.z);
    this.snorlaxBaseY = snorlaxPos.y;
    this.snorlaxPos.copy(snorlaxPos);

    const snorlaxGroup = new THREE.Group();
    snorlaxGroup.position.copy(snorlaxPos);
    snorlaxGroup.rotation.y = -0.35;
    snorlaxGroup.add(createShadowDisc(1.05));
    scene.add(snorlaxGroup);

    if (typeof document !== 'undefined') {
      const zzz = createZzzSprite();
      zzz.position.set(-0.2, 1.45, -0.7);
      snorlaxGroup.add(zzz);
      this.snorlaxZzz = zzz;
    }

    this.loadGLTF('/models/snorlax.glb')
      .then((gltf) => {
        const snorlax = gltf.scene.clone(true);
        snorlax.updateMatrixWorld(true);
        const box = new THREE.Box3().setFromObject(snorlax);
        const size = new THREE.Vector3();
        box.getSize(size);
        // Scale Snorlax to canonical 2.1m length while lying on its back
        if (size.z > 0.001) {
          const s = 2.1 / Math.max(size.x, size.z);
          snorlax.scale.setScalar(s);
          snorlax.updateMatrixWorld(true);
          const box2 = new THREE.Box3().setFromObject(snorlax);
          snorlax.position.y -= box2.min.y;
        }
        snorlax.traverse((obj) => {
          if ((obj as THREE.Mesh).isMesh) {
            obj.castShadow = true;
            obj.receiveShadow = true;
          }
        });
        applyPokemonSurfaceTextures(snorlax, 'snorlax');
        snorlaxGroup.add(snorlax);
        this.snorlaxModel = snorlax;
      })
      .catch(() => {
        // Ignore
      });
  }

  public update(dt: number, elapsed: number, playerPos: THREE.Vector3, collisionWorld: CollisionWorld) {
    // Gentle belly-breathing and floating Zzz on sleeping Snorlax
    if (this.snorlaxModel) {
      const breath = 1 + Math.sin(elapsed * 1.35) * 0.04;
      this.snorlaxModel.scale.y = this.snorlaxModel.scale.x * breath;
    }
    if (this.snorlaxZzz) {
      const cycle = (elapsed * 0.45) % 1;
      this.snorlaxZzz.position.y = 1.35 + cycle * 0.85;
      (this.snorlaxZzz.material as THREE.SpriteMaterial).opacity = Math.sin(cycle * Math.PI);
    }
    if (this.snorlaxCryCooldown > 0) this.snorlaxCryCooldown -= dt;
    if (
      this.snorlaxCryCooldown <= 0 &&
      Math.hypot(playerPos.x - this.snorlaxPos.x, playerPos.z - this.snorlaxPos.z) < 4.2 &&
      Math.abs(playerPos.y - this.snorlaxPos.y) < 1.2
    ) {
      this.snorlaxCryCooldown = 10.0;
      soundManager.playPokemonCry('snorlax');
    }

    // Lightweight wandering AI for roaming Pokemon
    for (const p of this.entries) {
      if (p.flameGroup && p.flameLight) {
        const flicker =
          Math.sin(elapsed * 14.0 + p.phase) * 0.22 +
          Math.cos(elapsed * 23.0 + p.phase * 1.7) * 0.14;
        p.flameLight.intensity = 1.75 + flicker * 1.3;
        p.flameGroup.scale.set(
          1 + flicker * 0.22,
          1 + Math.abs(flicker) * 0.65,
          1 - flicker * 0.18
        );
        p.flameGroup.rotation.z = Math.sin(elapsed * 11.0 + p.phase) * 0.12;
        if (p.model) {
          p.flameGroup.position.y = 0.30 + p.model.position.y;
        }
      }
      if (p.cryCooldown > 0) p.cryCooldown -= dt;
      const distToPlayer = Math.hypot(playerPos.x - p.pos.x, playerPos.z - p.pos.z);
      if (p.cryCooldown <= 0 && distToPlayer < 2.8) {
        p.cryCooldown = 8.0;
        soundManager.playPokemonCry(p.species);
      }
      if (p.pauseTimer > 0) {
        p.pauseTimer -= dt;
        // Look toward player if Luffy walks right up beside it
        const dPlayer = Math.hypot(playerPos.x - p.pos.x, playerPos.z - p.pos.z);
        if (dPlayer < 2.2) {
          const targetYaw = Math.atan2(playerPos.x - p.pos.x, playerPos.z - p.pos.z);
          let diff = targetYaw - p.yaw;
          while (diff > Math.PI) diff -= Math.PI * 2;
          while (diff < -Math.PI) diff += Math.PI * 2;
          p.yaw += diff * Math.min(1, dt * 6);
        }
        if (p.model) {
          p.model.position.y = Math.sin(elapsed * 2.5 + p.phase) * 0.012;
        }
        p.group.position.set(p.pos.x, getTerrainHeight(p.pos.x, p.pos.z), p.pos.z);
        p.group.rotation.y = p.yaw;
        continue;
      }

      const dx = p.targetX - p.pos.x;
      const dz = p.targetZ - p.pos.z;
      const dist = Math.hypot(dx, dz);

      if (dist < 0.35) {
        p.pauseTimer = 1.2 + Math.random() * 2.8;
        const angle = Math.random() * Math.PI * 2;
        const r = 1.8 + Math.random() * 4.5;
        p.targetX = THREE.MathUtils.clamp(p.homeX + Math.cos(angle) * r, 3.0, 68.0);
        p.targetZ = THREE.MathUtils.clamp(p.homeZ + Math.sin(angle) * r, 5.0, 56.0);
      } else {
        const vx = (dx / dist) * p.speed;
        const vz = (dz / dist) * p.speed;
        const prevX = p.pos.x;
        const prevZ = p.pos.z;
        p.pos.x += vx * dt;
        p.pos.z += vz * dt;

        const hit = collisionWorld.resolvePlayerMovement(p.pos, p.radius);
        const moved = Math.hypot(p.pos.x - prevX, p.pos.z - prevZ);
        if (hit && moved < p.speed * dt * 0.25) {
          // Pick a fresh clear waypoint if blocked by a wall or tree
          const angle = Math.random() * Math.PI * 2;
          p.targetX = THREE.MathUtils.clamp(p.homeX + Math.cos(angle) * 4.0, 3.0, 68.0);
          p.targetZ = THREE.MathUtils.clamp(p.homeZ + Math.sin(angle) * 4.0, 5.0, 56.0);
          p.pauseTimer = 0.5;
        }

        const targetYaw = Math.atan2(dx, dz);
        let diff = targetYaw - p.yaw;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        p.yaw += diff * Math.min(1, dt * 8);

        if (p.model) {
          p.model.position.y = Math.abs(Math.sin(elapsed * 7.5 + p.phase)) * 0.065;
        }
      }

      p.group.position.set(p.pos.x, getTerrainHeight(p.pos.x, p.pos.z), p.pos.z);
      p.group.rotation.y = p.yaw;
    }

    void this.snorlaxBaseY;
  }
}
