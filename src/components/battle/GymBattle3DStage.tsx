'use client';

import React, { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/examples/jsm/loaders/DRACOLoader.js';
import * as SkeletonUtils from 'three/examples/jsm/utils/SkeletonUtils.js';

export interface GymBattle3DStageProps {
  playerAttackAnim: boolean;
  leaderAttackAnim: boolean;
  shakeTarget: 'none' | 'opponent' | 'player';
  isSuckingAritro: boolean;
  hideOpponent: boolean;
}

function normalizeHeight(model: THREE.Object3D, targetHeight: number) {
  model.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(model);
  const size = new THREE.Vector3();
  box.getSize(size);
  if (size.y > 0.001) {
    model.scale.setScalar(targetHeight / size.y);
    model.updateMatrixWorld(true);
    const box2 = new THREE.Box3().setFromObject(model);
    model.position.y -= box2.min.y;
  }
}

function normalizeLitMaterials(root: THREE.Object3D) {
  root.traverse((obj) => {
    if (!(obj as THREE.Mesh).isMesh) return;
    const mesh = obj as THREE.Mesh;
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
    mats.forEach((m) => {
      const std = m as THREE.MeshStandardMaterial;
      if (std && std.isMeshStandardMaterial) {
        if (std.emissive && !std.emissiveMap) {
          std.emissive.setScalar(0);
          std.emissiveIntensity = 0;
        }
        std.roughness = Math.max(std.roughness ?? 0.7, 0.55);
        std.metalness = Math.min(std.metalness ?? 0.1, 0.15);
        std.needsUpdate = true;
      }
    });
  });
}

export const GymBattle3DStage: React.FC<GymBattle3DStageProps> = ({
  playerAttackAnim,
  leaderAttackAnim,
  shakeTarget,
  isSuckingAritro,
  hideOpponent,
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const stateRef = useRef({
    playerAttackAnim,
    leaderAttackAnim,
    shakeTarget,
    isSuckingAritro,
    hideOpponent,
  });

  useEffect(() => {
    stateRef.current = {
      playerAttackAnim,
      leaderAttackAnim,
      shakeTarget,
      isSuckingAritro,
      hideOpponent,
    };
  }, [playerAttackAnim, leaderAttackAnim, shakeTarget, isSuckingAritro, hideOpponent]);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const width = container.clientWidth || 640;
    const height = container.clientHeight || 340;

    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(width, height, false);
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.1;
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    renderer.domElement.style.display = 'block';
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(36, width / height, 0.1, 50);
    camera.position.set(-2.6, 2.25, 4.9);
    camera.lookAt(0.2, 0.95, -0.2);

    // Stadium lighting
    const hemi = new THREE.HemisphereLight('#93c5fd', '#0f172a', 1.15);
    const keyLight = new THREE.DirectionalLight('#fff7ed', 2.4);
    keyLight.position.set(3.5, 6.5, 4.5);
    const rimLeft = new THREE.PointLight('#10b981', 2.8, 9);
    rimLeft.position.set(-3.0, 2.2, 2.8);
    const rimRight = new THREE.PointLight('#f59e0b', 3.2, 9);
    rimRight.position.set(3.0, 2.5, -2.8);
    scene.add(hemi, keyLight, rimLeft, rimRight);

    // Two glowing arena pedestals
    const disposables: Array<{ dispose: () => void }> = [];
    const pedGeom = new THREE.CylinderGeometry(1.05, 1.18, 0.18, 32);
    const ringGeom = new THREE.TorusGeometry(1.08, 0.04, 10, 36);
    disposables.push(pedGeom, ringGeom);

    const playerPedMat = new THREE.MeshStandardMaterial({ color: '#064e3b', roughness: 0.45, metalness: 0.35 });
    const playerRingMat = new THREE.MeshBasicMaterial({ color: '#34d399' });
    const oppPedMat = new THREE.MeshStandardMaterial({ color: '#1e3a8a', roughness: 0.45, metalness: 0.35 });
    const oppRingMat = new THREE.MeshBasicMaterial({ color: '#fbbf24' });
    disposables.push(playerPedMat, playerRingMat, oppPedMat, oppRingMat);

    const playerPed = new THREE.Mesh(pedGeom, playerPedMat);
    playerPed.position.set(-1.35, -0.09, 1.35);
    const playerRing = new THREE.Mesh(ringGeom, playerRingMat);
    playerRing.rotation.x = Math.PI / 2;
    playerRing.position.set(-1.35, 0.01, 1.35);

    const oppPed = new THREE.Mesh(pedGeom, oppPedMat);
    oppPed.position.set(1.55, -0.09, -1.55);
    const oppRing = new THREE.Mesh(ringGeom, oppRingMat);
    oppRing.rotation.x = Math.PI / 2;
    oppRing.position.set(1.55, 0.01, -1.55);

    scene.add(playerPed, playerRing, oppPed, oppRing);

    const playerAnchor = new THREE.Group();
    playerAnchor.position.set(-1.35, 0, 1.35);
    playerAnchor.rotation.y = Math.PI * 0.75; // face toward Leader Aritro

    const oppAnchor = new THREE.Group();
    oppAnchor.position.set(1.55, 0, -1.55);
    oppAnchor.rotation.y = -Math.PI * 0.25; // face toward Challenger Luffy

    scene.add(playerAnchor, oppAnchor);

    const draco = new DRACOLoader();
    draco.setDecoderPath('/draco/');
    const loader = new GLTFLoader();
    loader.setDRACOLoader(draco);

    const mixers: THREE.AnimationMixer[] = [];
    let disposed = false;

    const hiddenLuffyNodes = new Set([
      'Object_8', 'Object_9', 'Object_14', 'Object_15',
      'Object_17', 'Object_20', 'Object_21', 'Object_24',
    ]);

    loader.load('/models/luffy.glb', (gltf) => {
      if (disposed) return;
      const luffy = SkeletonUtils.clone(gltf.scene);
      luffy.traverse((obj) => {
        if ((obj as THREE.Mesh).isMesh && hiddenLuffyNodes.has(obj.name)) {
          obj.visible = false;
        }
      });
      normalizeLitMaterials(luffy);
      normalizeHeight(luffy, 1.65);
      playerAnchor.add(luffy);
      const mixer = new THREE.AnimationMixer(luffy);
      const idle = THREE.AnimationClip.findByName(gltf.animations, 'pl_luffy_2yaf01_idle_a') || gltf.animations[0];
      if (idle) mixer.clipAction(idle).play();
      mixers.push(mixer);
    });

    loader.load('/models/kakashi.glb', (gltf) => {
      if (disposed) return;
      const aritro = SkeletonUtils.clone(gltf.scene);
      normalizeLitMaterials(aritro);
      normalizeHeight(aritro, 1.78);
      oppAnchor.add(aritro);
      const mixer = new THREE.AnimationMixer(aritro);
      const idle = gltf.animations.find((a) => /idle/i.test(a.name)) || gltf.animations[0];
      if (idle) mixer.clipAction(idle).play();
      mixers.push(mixer);
    });

    const handleResize = () => {
      if (!container) return;
      const w = container.clientWidth || 640;
      const h = container.clientHeight || 340;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h, false);
    };
    window.addEventListener('resize', handleResize);

    let rafId = 0;
    let lastTime = performance.now();
    let elapsed = 0;
    let playerLunge = 0;
    let oppLunge = 0;
    let suckScale = 1;

    const tick = (now: number) => {
      const dt = Math.min(0.05, (now - lastTime) / 1000);
      lastTime = now;
      elapsed += dt;

      for (const m of mixers) m.update(dt);

      const st = stateRef.current;

      // Lunge animations along the diagonal between the two pedestals
      playerLunge = THREE.MathUtils.lerp(playerLunge, st.playerAttackAnim ? 0.65 : 0, Math.min(1, dt * 14));
      oppLunge = THREE.MathUtils.lerp(oppLunge, st.leaderAttackAnim ? 0.65 : 0, Math.min(1, dt * 14));

      const pShake = st.shakeTarget === 'player' ? Math.sin(elapsed * 55) * 0.11 : 0;
      const oShake = st.shakeTarget === 'opponent' ? Math.sin(elapsed * 55) * 0.11 : 0;

      playerAnchor.position.set(-1.35 + playerLunge + pShake, 0, 1.35 - playerLunge);
      oppAnchor.position.set(1.55 - oppLunge + oShake, 0, -1.55 + oppLunge);

      if (st.hideOpponent) {
        oppAnchor.visible = false;
      } else {
        oppAnchor.visible = true;
        suckScale = THREE.MathUtils.lerp(suckScale, st.isSuckingAritro ? 0.05 : 1, Math.min(1, dt * 8));
        oppAnchor.scale.setScalar(suckScale);
      }

      // Subtle stadium camera breathing
      camera.position.x = -2.6 + Math.sin(elapsed * 0.65) * 0.12;
      camera.position.y = 2.25 + Math.cos(elapsed * 0.5) * 0.05;
      camera.lookAt(0.1, 0.95, -0.1);

      renderer.render(scene, camera);
      rafId = requestAnimationFrame(tick);
    };
    rafId = requestAnimationFrame(tick);

    return () => {
      disposed = true;
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', handleResize);
      draco.dispose();
      disposables.forEach((d) => d.dispose());
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, []);

  return <div ref={containerRef} className="absolute inset-0 z-0 pointer-events-none" />;
};
