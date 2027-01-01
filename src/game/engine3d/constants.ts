import * as THREE from 'three';
import { MAP_WIDTH, MAP_HEIGHT, tileMap } from '../engine/TileMap';

export const TILE_SIZE_3D = 2.0; // 2.0 meters per tile -> 72m x 60m world
export const WORLD_WIDTH = MAP_WIDTH * TILE_SIZE_3D;
export const WORLD_HEIGHT = MAP_HEIGHT * TILE_SIZE_3D;

export const CLIFF_HEIGHT = 2.2;
export const LAKE_DEPTH = -0.75;
export const WATER_LEVEL = -0.14;

export type GraphicsQuality = 'high' | 'medium' | 'low';
export type TimeOfDay = 'day' | 'sunset' | 'night';

export interface GraphicsSettings {
  quality: GraphicsQuality;
  timeOfDay: TimeOfDay;
  enableBloom: boolean;
  enableShadows: boolean;
  enableVolumetrics: boolean;
  enableWaterReflections: boolean;
}

export const DEFAULT_GRAPHICS_SETTINGS: GraphicsSettings = {
  quality: 'high',
  timeOfDay: 'sunset',
  enableBloom: true,
  enableShadows: true,
  enableVolumetrics: true,
  enableWaterReflections: true,
};

export function tileToWorld(tx: number, ty: number, out = new THREE.Vector3()): THREE.Vector3 {
  return out.set((tx + 0.5) * TILE_SIZE_3D, 0, (ty + 0.5) * TILE_SIZE_3D);
}

export function worldToTile(wx: number, wz: number): { x: number; y: number } {
  return {
    x: Math.max(0, Math.min(MAP_WIDTH - 1, Math.floor(wx / TILE_SIZE_3D))),
    y: Math.max(0, Math.min(MAP_HEIGHT - 1, Math.floor(wz / TILE_SIZE_3D))),
  };
}

/**
 * Authoritative world heightfield used by terrain mesh, foliage placement,
 * character foot-locking IK, and camera collision.
 */
export function getTerrainHeight(wx: number, wz: number): number {
  const tx = wx / TILE_SIZE_3D;
  const ty = wz / TILE_SIZE_3D;

  // 1. South-West Lake basin (tx: 1..5, ty: 21..28 in tile coords) with organic rough shoreline
  if (tx >= 0.3 && tx <= 5.9 && ty >= 20.3 && ty <= 28.6) {
    const shoreWave =
      Math.sin(wx * 0.42 + wz * 0.31) * 0.30 +
      Math.cos(wz * 0.55 - wx * 0.24) * 0.24 +
      Math.sin(wx * 1.15 + wz * 0.95) * 0.12;
    const dx = Math.min(tx - 0.75, 5.25 - tx) + shoreWave;
    const dz = Math.min(ty - 20.85, 28.0 - ty) + shoreWave;
    const minD = Math.min(dx, dz);
    if (minD > 0) {
      const edge = Math.min(1, minD / 0.75);
      return LAKE_DEPTH * smoothstep(0, 1, edge);
    }
  }

  // 2. North-East Elevated Plateau & Stairs (tx: 25..35, ty: 0..3)
  if (tx >= 24.8 && tx <= 35.2 && ty >= 0 && ty <= 3.0) {
    // Stairs at tx: 27..29 (tile 27 & 28), ty: 2..3
    if (tx >= 26.8 && tx <= 29.2 && ty >= 1.9 && ty <= 3.0) {
      const t = 1.0 - (ty - 2.0) / 1.0; // 0 at bottom (ty=3), 1 at top (ty=2)
      return CLIFF_HEIGHT * Math.max(0, Math.min(1, t));
    }
    if (ty < 2.0) {
      return CLIFF_HEIGHT;
    }
    if (ty >= 2.0 && ty <= 2.95) {
      // Cliff face slope
      const t = 1.0 - (ty - 2.0) / 0.95;
      return CLIFF_HEIGHT * Math.max(0, Math.min(1, t));
    }
  }

  // 3. Subtle organic meadow undulation outside flat paths & buildings
  const gx = Math.max(0, Math.min(MAP_WIDTH - 1, Math.floor(tx)));
  const gy = Math.max(0, Math.min(MAP_HEIGHT - 1, Math.floor(ty)));
  const cell = tileMap.grid[gy]?.[gx];
  if (cell && (cell.type === 'grass' || cell.type === 'tallgrass' || cell.type.startsWith('flower'))) {
    // Keep building aprons & fountain plaza flat
    if (isNearBuildingOrPlaza(tx, ty)) return 0;
    const wave =
      Math.sin(wx * 0.16) * Math.cos(wz * 0.14) * 0.06 +
      Math.sin(wx * 0.37 + wz * 0.29) * 0.025;
    return wave;
  }

  return 0;
}

function isNearBuildingOrPlaza(tx: number, ty: number): boolean {
  // House, Lab, Center, Mart, Arcade, Gym, Fountain, Jumbotron
  if (tx >= 2.5 && tx <= 7.5 && ty >= 3.5 && ty <= 7.5) return true;
  if (tx >= 18.5 && tx <= 24.5 && ty >= 3.5 && ty <= 7.5) return true;
  if (tx >= 4.5 && tx <= 14.5 && ty >= 12.5 && ty <= 17.5) return true;
  if (tx >= 16.5 && tx <= 21.5 && ty >= 13.5 && ty <= 17.5) return true;
  if (tx >= 25.5 && tx <= 30.5 && ty >= 13.5 && ty <= 17.5) return true;
  if (tx >= 13.5 && tx <= 19.5 && ty >= 21.5 && ty <= 26.5) return true;
  if (tx >= 10.0 && tx <= 14.0 && ty >= 4.5 && ty <= 8.0) return true;
  return false;
}

export function getTerrainNormal(wx: number, wz: number, out = new THREE.Vector3()): THREE.Vector3 {
  const eps = 0.15;
  const hL = getTerrainHeight(wx - eps, wz);
  const hR = getTerrainHeight(wx + eps, wz);
  const hD = getTerrainHeight(wx, wz - eps);
  const hU = getTerrainHeight(wx, wz + eps);
  return out.set(hL - hR, 2 * eps, hD - hU).normalize();
}

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}
