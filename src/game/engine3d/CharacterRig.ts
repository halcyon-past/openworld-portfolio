import * as THREE from 'three';
import { GLTFLoader, GLTF } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/examples/jsm/loaders/DRACOLoader.js';
import * as SkeletonUtils from 'three/examples/jsm/utils/SkeletonUtils.js';
import { getTerrainHeight, getTerrainNormal, WATER_LEVEL } from './constants';
import { applyPokemonSurfaceTextures } from './pokemonTextures';

export type CharacterAppearance =
  | 'player'
  | 'scientist'
  | 'nurse'
  | 'clerk'
  | 'gymleader'
  | 'arcade'
  | 'sasuke'
  | 'pet';

const NPC_MODEL_PATHS: Record<Exclude<CharacterAppearance, 'player' | 'pet'>, string> = {
  gymleader: '/models/kakashi.glb', // Aritro Saha (Tech Lead) -> Kakashi Hatake
  nurse: '/models/sakura.glb',      // Nurse Joy -> Sakura Haruno
  scientist: '/models/minato.glb',  // Prof. Oak -> Minato Namikaze
  clerk: '/models/hinata.glb',      // Mart Clerk -> Hinata Hyuga
  arcade: '/models/naruto.glb',     // Arcade Host -> Naruto Uzumaki
  sasuke: '/models/sasuke.glb',     // Sasuke Uchiha -> Dedicated Sasuke model
};

const dracoLoader = new DRACOLoader();
dracoLoader.setDecoderPath('/draco/');
const loader = new GLTFLoader();
loader.setDRACOLoader(dracoLoader);
const gltfCache = new Map<string, Promise<GLTF>>();

function loadCachedGLTF(path: string): Promise<GLTF> {
  let p = gltfCache.get(path);
  if (!p) {
    p = loader.loadAsync(path);
    gltfCache.set(path, p);
  }
  return p;
}

let sharedShadowTex: THREE.CanvasTexture | null = null;
function getSoftShadowTexture(): THREE.CanvasTexture | null {
  if (sharedShadowTex) return sharedShadowTex;
  if (typeof document === 'undefined') return null;
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 64;
  const ctx = c.getContext('2d');
  if (!ctx) return null;
  const grad = ctx.createRadialGradient(32, 32, 4, 32, 32, 30);
  grad.addColorStop(0, 'rgba(0, 0, 0, 0.45)');
  grad.addColorStop(0.55, 'rgba(0, 0, 0, 0.22)');
  grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 64, 64);
  sharedShadowTex = new THREE.CanvasTexture(c);
  return sharedShadowTex;
}

export function preloadAllCharacterModels(): Promise<void> {
  const paths = [
    '/models/luffy.glb',
    '/models/pikachu.glb',
    '/models/fountain.glb',
    '/models/football.glb',
    '/models/pokeball_monument.glb',
    ...Object.values(NPC_MODEL_PATHS),
  ];
  return Promise.allSettled(paths.map((p) => loadCachedGLTF(p))).then(() => undefined);
}

interface BoneControl {
  bone: THREE.Object3D;
  restQuat: THREE.Quaternion;
  parentXAxis: THREE.Vector3;
  parentYAxis: THREE.Vector3;
  parentZAxis: THREE.Vector3;
}

export class CharacterRig {
  public readonly root = new THREE.Group();
  private readonly modelAnchor = new THREE.Group();
  private readonly appearance: CharacterAppearance;
  public readonly ready: Promise<void>;

  private mixer: THREE.AnimationMixer | null = null;
  private idleAction: THREE.AnimationAction | null = null;
  private runAction: THREE.AnimationAction | null = null;
  private bones: Record<string, BoneControl> = {};
  public isSitting = false;
  public isSwimming = false;
  private luffyHipHeight = 0.85;
  private shadowDisc: THREE.Mesh;
  private swimRipple: THREE.Mesh | null = null;

  private gaitPhase = 0;
  private prevYaw = 0;
  private prevSpeed = 0;
  private smoothLeanPitch = 0;
  private smoothLeanRoll = 0;
  private smoothSwimPitch = 0;
  private smoothHipY = 0;
  private footInitialized = false;

  private readonly _tmpN = new THREE.Vector3();
  private readonly _q1 = new THREE.Quaternion();
  private readonly _q2 = new THREE.Quaternion();

  constructor(appearance: CharacterAppearance, loadDelayMs = 0) {
    this.appearance = appearance;

    const shadowTex = getSoftShadowTexture();
    const shadowDisc = new THREE.Mesh(
      new THREE.PlaneGeometry(0.95, 0.95),
      new THREE.MeshBasicMaterial({
        map: shadowTex,
        color: '#000000',
        transparent: true,
        opacity: shadowTex ? 1.0 : 0.28,
        depthWrite: false,
      })
    );
    this.shadowDisc = shadowDisc;
    shadowDisc.rotation.x = -Math.PI / 2;
    shadowDisc.position.y = 0.02;
    this.root.add(shadowDisc);

    if (appearance === 'player') {
      const ripple = new THREE.Mesh(
        new THREE.RingGeometry(0.32, 0.44, 24),
        new THREE.MeshBasicMaterial({
          color: '#e0f2fe',
          transparent: true,
          opacity: 0.55,
          side: THREE.DoubleSide,
          depthWrite: false,
        })
      );
      ripple.rotation.x = -Math.PI / 2;
      ripple.visible = false;
      this.swimRipple = ripple;
      this.root.add(ripple);
    }
    this.root.add(this.modelAnchor);

    if (loadDelayMs > 0) {
      this.ready = new Promise((resolve) => {
        setTimeout(() => {
          this.loadRiggedModel().finally(resolve);
        }, loadDelayMs);
      });
    } else {
      this.ready = this.loadRiggedModel();
    }
  }

  private colorizeNarutoBySkeleton(model: THREE.Object3D, variant: 'arcade' | 'sasuke' = 'arcade') {
    const isSasuke = variant === 'sasuke';
    const cHair = new THREE.Color(isSasuke ? '#111827' : '#facc15');
    const cHairShade = new THREE.Color(isSasuke ? '#090d16' : '#eab308');
    const cOrange = new THREE.Color(isSasuke ? '#e2e8f0' : '#f97316'); // Sasuke Shippuden grey-white tunic
    const cBlack = new THREE.Color(isSasuke ? '#0f172a' : '#1e293b');  // Dark navy pants/sleeves
    const cSkin = new THREE.Color(isSasuke ? '#fde0c8' : '#fed7aa');
    const cSilver = new THREE.Color(isSasuke ? '#334155' : '#cbd5e1');
    const cWhite = new THREE.Color(isSasuke ? '#6d28d9' : '#f1f5f9');  // Purple waist sash
    const cBrow = new THREE.Color(isSasuke ? '#1e293b' : '#b45309');
    const cLip = new THREE.Color('#fb7185');

    model.traverse((obj) => {
      const mesh = obj as THREE.SkinnedMesh;
      if (!mesh.isMesh || !mesh.geometry) return;
      mesh.castShadow = true;
      mesh.receiveShadow = true;

      const srcMat = Array.isArray(mesh.material) ? mesh.material[0] : mesh.material;
      const matName = srcMat?.name || '';
      if (matName.toLowerCase().includes('eye')) {
        const std = srcMat as THREE.MeshStandardMaterial | undefined;
        const map = std?.map || null;
        if (map) map.colorSpace = THREE.SRGBColorSpace;
        mesh.material = new THREE.MeshStandardMaterial({
          map,
          color: new THREE.Color('#ffffff'),
          roughness: 0.45,
          metalness: 0.02,
          side: THREE.DoubleSide,
        });
        return;
      }

      const geom = mesh.geometry;
      const pos = geom.attributes.position;
      const skinIdx = geom.attributes.skinIndex;
      const bones = mesh.skeleton?.bones || [];
      if (!pos || !skinIdx || bones.length === 0) {
        mesh.material = new THREE.MeshStandardMaterial({ color: cBlack, roughness: 0.72 });
        return;
      }

      const colors = new Float32Array(pos.count * 3);
      for (let i = 0; i < pos.count; i++) {
        const j0 = Math.round(skinIdx.getX(i));
        const bName = bones[j0]?.name || '';
        const y = pos.getY(i);
        const z = pos.getZ(i);
        let col = cOrange;

        if (bName.includes('hair_') || bName === 'FaceHair') {
          col = y > 3.95 ? cHair : cHairShade;
        } else if (bName.includes('Ponytail')) {
          col = z > 0.12 && y > 3.6 ? cSilver : cBlack;
        } else if (bName.includes('Brow')) {
          col = cBrow;
        } else if (bName.includes('Tongue') || bName.includes('Lip')) {
          col = cLip;
        } else if (
          bName.includes('Face') ||
          bName.includes('Cheek') ||
          bName.includes('Nose') ||
          bName.includes('Mouth') ||
          bName.includes('Jaw') ||
          bName.includes('Eye') ||
          bName.includes('eye') ||
          bName.includes('Neck') ||
          bName.includes('Head') ||
          bName.includes('Hand')
        ) {
          col = y > 3.68 && z < 0.05 ? cHair : cSkin;
        } else if (
          bName === 'Spine1' ||
          bName.includes('Shoulder') ||
          (bName.includes('Arm') && !bName.includes('ForeArm')) ||
          bName.includes('udeanm')
        ) {
          col = cBlack;
        } else if (bName.includes('Foot')) {
          col = cBlack;
        } else if (bName.includes('Toe')) {
          col = y < 0.08 ? cBlack : cSkin;
        } else if (bName.includes('RightUpLeg') && y > 1.25 && y < 1.55) {
          col = cWhite;
        }

        colors[i * 3] = col.r;
        colors[i * 3 + 1] = col.g;
        colors[i * 3 + 2] = col.b;
      }

      geom.setAttribute('color', new THREE.BufferAttribute(colors, 3));
      mesh.material = new THREE.MeshStandardMaterial({
        vertexColors: true,
        roughness: 0.72,
        metalness: 0.02,
        envMapIntensity: 0.75,
        side: THREE.DoubleSide,
      });
    });
  }

  private normalizeLitMaterials(root: THREE.Object3D) {
    const convertMat = (srcMat: THREE.Material | undefined): THREE.MeshStandardMaterial => {
      const std = srcMat as THREE.MeshStandardMaterial | undefined;
      const map = std?.map || null;
      if (map) {
        map.colorSpace = THREE.SRGBColorSpace;
      }
      const baseCol = std?.color ? std.color.clone() : new THREE.Color('#ffffff');
      const finalCol = map ? baseCol.lerp(new THREE.Color('#dfdfdf'), 0.25) : baseCol;
      return new THREE.MeshStandardMaterial({
        map,
        color: finalCol,
        roughness: 0.72,
        metalness: 0.02,
        envMapIntensity: 0.75,
        vertexColors: Boolean(std?.vertexColors),
      });
    };

    root.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh) {
        const mesh = obj as THREE.Mesh;
        if (!mesh.visible) return;
        mesh.castShadow = true;
        mesh.receiveShadow = true;

        if (Array.isArray(mesh.material)) {
          mesh.material = mesh.material.map((m) => convertMat(m));
        } else {
          mesh.material = convertMat(mesh.material);
        }
      }
    });
  }

  private normalizeHeight(model: THREE.Object3D, targetHeight = 1.72) {
    model.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(model);
    const size = new THREE.Vector3();
    box.getSize(size);
    if (size.y > 0.001) {
      const s = targetHeight / size.y;
      model.scale.setScalar(s);
      model.updateMatrixWorld(true);
      const box2 = new THREE.Box3().setFromObject(model);
      model.position.y -= box2.min.y;
    }
  }

  private async loadRiggedModel() {
    try {
      if (this.appearance === 'pet') {
        const gltf = await loadCachedGLTF('/models/pikachu.glb');
        const clone = SkeletonUtils.clone(gltf.scene);
        clone.scale.setScalar(0.75);
        clone.traverse((obj) => {
          if ((obj as THREE.Mesh).isMesh) {
            obj.castShadow = true;
            obj.receiveShadow = true;
          }
        });
        applyPokemonSurfaceTextures(clone, 'pikachu');
        this.modelAnchor.add(clone);
        return;
      }

      if (this.appearance === 'player') {
        const gltf = await loadCachedGLTF('/models/luffy.glb');
        const luffy = SkeletonUtils.clone(gltf.scene);
        const hiddenNodeNames = new Set([
          'Object_8',  // face_attack
          'Object_9',  // face_damage
          'Object_14', // l_ele_arm
          'Object_15', // l_hand_close
          'Object_17', // l_sp_fore_arm
          'Object_20', // r_ele_arm
          'Object_21', // r_hand_close
          'Object_24', // r_sp_fore_arm
        ]);
        luffy.traverse((obj) => {
          if ((obj as THREE.Mesh).isMesh && hiddenNodeNames.has(obj.name)) {
            obj.visible = false;
          }
        });
        this.normalizeLitMaterials(luffy);
        this.normalizeHeight(luffy, 1.72);
        this.modelAnchor.add(luffy);
        luffy.updateMatrixWorld(true);

        // Bind Luffy's leg, shoulder, elbow & neck bones for sitting and swimming poses
        const anchorInvL = new THREE.Quaternion();
        this.modelAnchor.getWorldQuaternion(anchorInvL).invert();
        for (const bn of [
          'l_leg1_ik_joint_07',
          'l_leg2_ik_joint_08',
          'r_leg1_ik_joint_022',
          'r_leg2_ik_joint_023',
          'l_shoulder_joint_054',
          'l_elbow_joint_061',
          'r_shoulder_joint_080',
          'r_elbow_joint_089',
          'neck_joint_065',
        ]) {
          const bone = luffy.getObjectByName(bn);
          if (bone && bone.parent) {
            const pwQ = new THREE.Quaternion();
            bone.parent.getWorldQuaternion(pwQ);
            const pInChar = anchorInvL.clone().multiply(pwQ);
            const invP = pInChar.clone().invert();
            this.bones[bn] = {
              bone,
              restQuat: bone.quaternion.clone(),
              parentXAxis: new THREE.Vector3(1, 0, 0).applyQuaternion(invP).normalize(),
              parentYAxis: new THREE.Vector3(0, 1, 0).applyQuaternion(invP).normalize(),
              parentZAxis: new THREE.Vector3(0, 0, 1).applyQuaternion(invP).normalize(),
            };
          }
        }
        const lThigh = luffy.getObjectByName('l_leg1_ik_joint_07');
        if (lThigh) {
          const hipWorld = new THREE.Vector3();
          const rootWorld = new THREE.Vector3();
          lThigh.getWorldPosition(hipWorld);
          this.modelAnchor.getWorldPosition(rootWorld);
          const measured = hipWorld.y - rootWorld.y;
          if (measured > 0.3 && measured < 1.3) {
            this.luffyHipHeight = measured;
          }
        }

        this.mixer = new THREE.AnimationMixer(luffy);
        const idleClip = THREE.AnimationClip.findByName(gltf.animations, 'pl_luffy_2yaf01_idle_a');
        const runClip = THREE.AnimationClip.findByName(gltf.animations, 'pl_luffy_2yaf01_run');
        if (idleClip) {
          this.idleAction = this.mixer.clipAction(idleClip);
          this.idleAction.play();
        }
        if (runClip) {
          this.runAction = this.mixer.clipAction(runClip);
          this.runAction.play();
          this.runAction.setEffectiveWeight(0);
        }
        return;
      }

      // Anime Male & Female NPCs (Kakashi, Sakura, Minato, Hinata, Naruto)
      const path = NPC_MODEL_PATHS[this.appearance];
      const gltf = await loadCachedGLTF(path);
      const npcModel = SkeletonUtils.clone(gltf.scene);
      if (this.appearance === 'arcade') {
        this.colorizeNarutoBySkeleton(npcModel, 'arcade');
      } else {
        this.normalizeLitMaterials(npcModel);
      }
      this.normalizeHeight(npcModel, 1.70);
      this.modelAnchor.add(npcModel);
      npcModel.updateMatrixWorld(true);

      // Play native Idle animation when standing
      this.mixer = new THREE.AnimationMixer(npcModel);
      const idleClip = THREE.AnimationClip.findByName(gltf.animations, 'Idle') || gltf.animations[0];
      if (idleClip) {
        this.idleAction = this.mixer.clipAction(idleClip);
        this.idleAction.play();
      }

      // Bind skeletal bones for natural walking & head/hand/leg procedural layering
      const anchorInv = new THREE.Quaternion();
      this.modelAnchor.getWorldQuaternion(anchorInv).invert();
      const boneNames = [
        'Hips',
        'Spine1',
        'Head',
        'LeftArm',
        'LeftForeArm',
        'RightArm',
        'RightForeArm',
        'LeftUpLeg',
        'LeftLeg',
        'LeftFoot',
        'RightUpLeg',
        'RightLeg',
        'RightFoot',
      ];
      for (const n of boneNames) {
        const bone = npcModel.getObjectByName(n);
        if (bone && bone.parent) {
          const parentWorldQ = new THREE.Quaternion();
          bone.parent.getWorldQuaternion(parentWorldQ);
          const parentInChar = anchorInv.clone().multiply(parentWorldQ);
          const invParent = parentInChar.clone().invert();
          this.bones[n] = {
            bone,
            restQuat: bone.quaternion.clone(),
            parentXAxis: new THREE.Vector3(1, 0, 0).applyQuaternion(invParent).normalize(),
            parentYAxis: new THREE.Vector3(0, 1, 0).applyQuaternion(invParent).normalize(),
            parentZAxis: new THREE.Vector3(0, 0, 1).applyQuaternion(invParent).normalize(),
          };
        }
      }
    } catch (err) {
      console.error('Failed to load anime character GLB:', err);
    }
  }

  private addCharSpaceRot(name: string, pitchX = 0, yawY = 0, rollZ = 0, overrideRest = false) {
    const ctrl = this.bones[name];
    if (!ctrl) return;
    const q = ctrl.bone.quaternion;
    if (overrideRest) {
      q.copy(ctrl.restQuat);
    }
    if (rollZ !== 0) {
      this._q1.setFromAxisAngle(ctrl.parentZAxis, rollZ);
      q.premultiply(this._q1);
    }
    if (pitchX !== 0) {
      this._q2.setFromAxisAngle(ctrl.parentXAxis, pitchX);
      q.premultiply(this._q2);
    }
    if (yawY !== 0) {
      this._q1.setFromAxisAngle(ctrl.parentYAxis, yawY);
      q.premultiply(this._q1);
    }
  }

  public updateLocomotion(
    dt: number,
    worldPos: THREE.Vector3,
    yaw: number,
    speed: number,
    maxSpeed: number,
    idleSeed = 0
  ) {
    if (dt <= 0) return;

    const groundY = getTerrainHeight(worldPos.x, worldPos.z);
    if (!this.footInitialized) {
      this.smoothHipY = groundY;
      this.prevYaw = yaw;
      this.footInitialized = true;
    }

    this.smoothHipY = THREE.MathUtils.lerp(this.smoothHipY, groundY, Math.min(1, dt * 16));
    this.root.position.set(worldPos.x, this.smoothHipY, worldPos.z);
    this.root.rotation.y = yaw;

    if (this.appearance === 'pet') {
      this.gaitPhase += dt * 4.5;
      this.modelAnchor.position.y = Math.abs(Math.sin(this.gaitPhase)) * 0.04;
      this.modelAnchor.rotation.z = Math.sin(this.gaitPhase * 0.5) * 0.05;
      return;
    }

    // Turn lean + acceleration pitch
    let dYaw = yaw - this.prevYaw;
    while (dYaw > Math.PI) dYaw -= Math.PI * 2;
    while (dYaw < -Math.PI) dYaw += Math.PI * 2;
    const angVel = dYaw / dt;
    const accel = (speed - this.prevSpeed) / dt;
    this.prevYaw = yaw;
    this.prevSpeed = speed;

    const tPitch = THREE.MathUtils.clamp(speed * 0.02 + accel * 0.008, -0.12, 0.16);
    const tRoll = THREE.MathUtils.clamp(-angVel * 0.028 * Math.min(1, speed / 2), -0.15, 0.15);
    this.smoothLeanPitch = THREE.MathUtils.lerp(this.smoothLeanPitch, tPitch, Math.min(1, dt * 10));
    this.smoothLeanRoll = THREE.MathUtils.lerp(this.smoothLeanRoll, tRoll, Math.min(1, dt * 10));
    if (!this.isSitting && !this.isSwimming) {
      this.modelAnchor.rotation.x = this.smoothLeanPitch;
      this.modelAnchor.rotation.z = this.smoothLeanRoll;
    }

    if (this.appearance === 'player') {
      this.shadowDisc.visible = !this.isSwimming;
      if (this.swimRipple) {
        this.swimRipple.visible = this.isSwimming;
      }
      if (this.isSwimming) {
        // Horizontal prone swimming in the water (flat at ~85 deg)
        const movingInWater = speed > 0.35;
        this.gaitPhase += dt * (movingInWater ? 4.8 : 2.0);
        const swimBob = Math.sin(this.gaitPhase * 1.5) * 0.02;
        this.root.position.y = WATER_LEVEL + swimBob;

        if (this.swimRipple) {
          const rCycle = (this.gaitPhase * (movingInWater ? 0.55 : 0.25)) % 1;
          this.swimRipple.position.set(0, 0.03 - swimBob, 0);
          this.swimRipple.scale.setScalar(0.85 + rCycle * 0.95);
          (this.swimRipple.material as THREE.MeshBasicMaterial).opacity = 0.6 * (1 - rCycle);
        }

        // Disable asymmetric idle/run clips while swimming so body stays level & symmetric
        if (this.idleAction) this.idleAction.setEffectiveWeight(0);
        if (this.runAction) this.runAction.setEffectiveWeight(0);
        this.mixer?.update(dt);

        const targetPitch = movingInWater ? 1.48 : 1.32;
        this.smoothSwimPitch = THREE.MathUtils.lerp(this.smoothSwimPitch, targetPitch, Math.min(1, dt * 10));
        this.modelAnchor.position.y = THREE.MathUtils.lerp(this.modelAnchor.position.y, -0.10, Math.min(1, dt * 10));
        this.modelAnchor.position.z = THREE.MathUtils.lerp(this.modelAnchor.position.z, -0.85, Math.min(1, dt * 10));
        this.modelAnchor.rotation.x = this.smoothSwimPitch;
        this.modelAnchor.rotation.z = 0;

        // Lift head straight up above water surface (overrideRest=true for symmetric centering)
        this.addCharSpaceRot('neck_joint_065', -0.78, 0, 0, true);

        // Precise 4-phase breaststroke in modelAnchor X-Y plane (from T-pose: +X left, -X right, +Y head)
        const strokeAmp = movingInWater ? 1.0 : 0.35;
        const phase = this.gaitPhase % (Math.PI * 2);
        const u = phase / (Math.PI * 2); // 0..1 stroke cycle
        // 0.0-0.2: glide forward; 0.2-0.6: wide outsweep pull; 0.6-1.0: insweep & shoot forward
        let sweep = 0;
        let elbowCurl = 0;
        let dip = 0.15;
        if (u < 0.2) {
          sweep = 0;
          elbowCurl = 0.1;
          dip = 0.12;
        } else if (u < 0.6) {
          const k = (u - 0.2) / 0.4; // 0..1 outsweep
          sweep = Math.sin(k * Math.PI * 0.5);
          elbowCurl = 0.45 * sweep;
          dip = 0.12 + 0.22 * Math.sin(k * Math.PI);
        } else {
          const k = (u - 0.6) / 0.4; // 0..1 recovery
          sweep = 1 - k;
          elbowCurl = 0.95 * Math.sin(k * Math.PI);
          dip = 0.12;
        }

        const lArmSweep = (1.22 - 1.95 * sweep) * strokeAmp + (1 - strokeAmp) * -0.5;
        this.addCharSpaceRot('l_shoulder_joint_054', dip, 0, lArmSweep, true);
        this.addCharSpaceRot('r_shoulder_joint_080', dip, 0, -lArmSweep, true);
        // +Z bends left elbow forward/inward toward chest; -Z bends right elbow forward/inward
        this.addCharSpaceRot('l_elbow_joint_061', 0, -0.22 * sweep * strokeAmp, elbowCurl * strokeAmp, true);
        this.addCharSpaceRot('r_elbow_joint_089', 0, 0.22 * sweep * strokeAmp, -elbowCurl * strokeAmp, true);

        const kick = Math.sin(this.gaitPhase * 2.0) * (movingInWater ? 0.26 : 0.12);
        this.addCharSpaceRot('l_leg1_ik_joint_07', kick, 0, 0, true);
        this.addCharSpaceRot('r_leg1_ik_joint_022', -kick, 0, 0, true);
        this.addCharSpaceRot('l_leg2_ik_joint_08', Math.max(0, -kick) * 0.9, 0, 0, true);
        this.addCharSpaceRot('r_leg2_ik_joint_023', Math.max(0, kick) * 0.9, 0, 0, true);
        return;
      }
      this.smoothSwimPitch = 0;
      this.modelAnchor.position.z = 0;
      if (this.isSitting) {
        // Upright seated pose: lower modelAnchor so hips rest flush on the 0.50m bench seat
        this.root.position.y = groundY;
        this.modelAnchor.position.y = 0.57 - this.luffyHipHeight;
        this.modelAnchor.rotation.set(0, 0, 0);
        if (this.idleAction) this.idleAction.setEffectiveWeight(1);
        if (this.runAction) this.runAction.setEffectiveWeight(0);
        this.mixer?.update(dt);

        // Pose legs in character-space sagittal plane on top of idle pose
        this.addCharSpaceRot('l_leg1_ik_joint_07', -Math.PI * 0.48, 0, 0, false);
        this.addCharSpaceRot('l_leg2_ik_joint_08', Math.PI * 0.48, 0, 0, false);
        this.addCharSpaceRot('r_leg1_ik_joint_022', -Math.PI * 0.48, 0, 0, false);
        this.addCharSpaceRot('r_leg2_ik_joint_023', Math.PI * 0.48, 0, 0, false);
        return;
      }
      this.modelAnchor.position.y = 0;
      const runW = THREE.MathUtils.clamp(speed / 3.8, 0, 1);
      if (this.idleAction) this.idleAction.setEffectiveWeight(1 - runW);
      if (this.runAction) {
        this.runAction.setEffectiveWeight(runW);
        this.runAction.setEffectiveTimeScale(THREE.MathUtils.clamp((speed / Math.max(1, maxSpeed)) * 1.15, 0.75, 1.35));
      }
      this.mixer?.update(dt);
      return;
    }

    // Anime NPCs: blend native Idle clip when standing with natural procedural walk when strolling
    const active = THREE.MathUtils.clamp(speed / 1.1, 0, 1);
    if (this.idleAction) {
      this.idleAction.setEffectiveWeight(1 - active);
    }
    this.mixer?.update(dt);

    const speedRatio = THREE.MathUtils.clamp(speed / Math.max(0.1, maxSpeed), 0, 1.2);
    const cadence = speed > 0.12 ? 6.5 + speedRatio * 4.5 : 1.6;
    this.gaitPhase += dt * cadence;
    const idleTime = this.gaitPhase + idleSeed * 1.9;

    const swingSin = Math.sin(this.gaitPhase);
    const swingCos = Math.cos(this.gaitPhase);

    if (active > 0.05) {
      // Walking patrol: procedural leg, arm, hip, spine & head motion
      this.modelAnchor.position.y = Math.abs(swingSin) * 0.025 * active;
      this.addCharSpaceRot('Hips', 0, swingSin * 0.08 * active, swingCos * 0.02 * active, true);
      this.addCharSpaceRot('Spine1', 0.04 * active, -swingSin * 0.1 * active, 0, true);
      this.addCharSpaceRot('Head', 0, Math.sin(idleTime * 0.5) * 0.08, 0, true);

      const armAmp = 0.36 * active;
      this.addCharSpaceRot('LeftArm', -swingSin * armAmp, 0, -0.15, true);
      this.addCharSpaceRot('RightArm', swingSin * armAmp, 0, 0.15, true);
      this.addCharSpaceRot('LeftForeArm', -0.2 - Math.max(0, -swingSin) * 0.25 * active, 0, 0, true);
      this.addCharSpaceRot('RightForeArm', -0.2 - Math.max(0, swingSin) * 0.25 * active, 0, 0, true);

      getTerrainNormal(worldPos.x, worldPos.z, this._tmpN);
      const slopePitch = Math.asin(
        THREE.MathUtils.clamp(this._tmpN.x * Math.sin(yaw) + this._tmpN.z * Math.cos(yaw), -0.5, 0.5)
      );
      const legAmp = 0.42 * active;
      const lKnee = Math.max(0, -swingCos) * 0.55 * active;
      const rKnee = Math.max(0, swingCos) * 0.55 * active;
      this.addCharSpaceRot('LeftUpLeg', -swingSin * legAmp, 0, 0, true);
      this.addCharSpaceRot('LeftLeg', lKnee, 0, 0, true);
      this.addCharSpaceRot('LeftFoot', -lKnee * 0.4 - slopePitch * 0.5, 0, 0, true);
      this.addCharSpaceRot('RightUpLeg', swingSin * legAmp, 0, 0, true);
      this.addCharSpaceRot('RightLeg', rKnee, 0, 0, true);
      this.addCharSpaceRot('RightFoot', -rKnee * 0.4 - slopePitch * 0.5, 0, 0, true);
    } else {
      // Standing Idle: layer subtle head look-around & conversational hand motion onto native Idle clip
      this.modelAnchor.position.y = 0;
      this.addCharSpaceRot('Head', Math.sin(idleTime * 0.65) * 0.04, Math.sin(idleTime * 0.4) * 0.18, 0, false);
      this.addCharSpaceRot('LeftForeArm', Math.sin(idleTime * 0.85) * 0.08, 0, 0, false);
    }
  }
}
