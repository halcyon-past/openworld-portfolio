import * as THREE from 'three';
import { CollisionWorld } from './CollisionWorld';

export class CameraController {
  public yaw = 0; // 0 = looking from +Z toward -Z (classic top-down/behind view)
  public pitch = 0.56; // ~32 deg elevation
  public distance = 11.5;

  private smoothTarget = new THREE.Vector3();
  private smoothCamPos = new THREE.Vector3();
  private initialized = false;

  private readonly _desiredPos = new THREE.Vector3();
  private readonly _rayDir = new THREE.Vector3();
  private readonly _lookOrigin = new THREE.Vector3();

  public orbit(deltaYaw: number, deltaPitch: number) {
    this.yaw -= deltaYaw;
    this.pitch = THREE.MathUtils.clamp(this.pitch + deltaPitch, 0.22, 1.15);
  }

  public zoom(delta: number) {
    this.distance = THREE.MathUtils.clamp(this.distance + delta, 5.5, 19.0);
  }

  public reset(playerYaw = 0) {
    this.yaw = playerYaw;
    this.pitch = 0.56;
    this.distance = 11.5;
  }

  public getFocusDistance(): number {
    return this.smoothCamPos.distanceTo(this.smoothTarget);
  }

  public update(
    camera: THREE.PerspectiveCamera,
    playerPos: THREE.Vector3,
    collisionWorld: CollisionWorld,
    dt: number,
    immediate = false
  ) {
    const targetY = playerPos.y + 1.25;
    if (!this.initialized || immediate) {
      this.smoothTarget.set(playerPos.x, targetY, playerPos.z);
    } else {
      const tAlpha = Math.min(1, dt * 10);
      this.smoothTarget.x = THREE.MathUtils.lerp(this.smoothTarget.x, playerPos.x, tAlpha);
      this.smoothTarget.y = THREE.MathUtils.lerp(this.smoothTarget.y, targetY, tAlpha);
      this.smoothTarget.z = THREE.MathUtils.lerp(this.smoothTarget.z, playerPos.z, tAlpha);
    }

    const horiz = Math.cos(this.pitch) * this.distance;
    const vert = Math.sin(this.pitch) * this.distance;
    this._desiredPos.set(
      this.smoothTarget.x + Math.sin(this.yaw) * horiz,
      this.smoothTarget.y + vert,
      this.smoothTarget.z + Math.cos(this.yaw) * horiz
    );

    // Collision push-in ray from look target to desired camera position
    this._lookOrigin.copy(this.smoothTarget);
    this._rayDir.subVectors(this._desiredPos, this._lookOrigin);
    const desiredLen = this._rayDir.length();
    if (desiredLen > 0.001) {
      this._rayDir.divideScalar(desiredLen);
      const clippedDist = collisionWorld.clipCameraRay(this._lookOrigin, this._rayDir, desiredLen);
      this._desiredPos.copy(this._lookOrigin).addScaledVector(this._rayDir, clippedDist);
    }

    if (!this.initialized || immediate) {
      this.smoothCamPos.copy(this._desiredPos);
      this.initialized = true;
    } else {
      const cAlpha = Math.min(1, dt * 12);
      this.smoothCamPos.lerp(this._desiredPos, cAlpha);
    }

    camera.position.copy(this.smoothCamPos);
    camera.lookAt(this.smoothTarget);
  }
}
