import * as THREE from 'three';
import { MAP_WIDTH, MAP_HEIGHT } from '../engine/TileMap';
import { TILE_SIZE_3D, WORLD_WIDTH, WORLD_HEIGHT, getTerrainHeight } from './constants';

export interface AABB2D {
  id: string;
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  maxY: number;
  kind: 'building' | 'water' | 'cliff' | 'tree' | 'prop' | 'border';
}

export class CollisionWorld {
  public boxes: AABB2D[] = [];
  private spatialCells: Map<string, AABB2D[]> = new Map();
  private readonly cellSize = 6.0;

  constructor() {
    this.buildColliders();
  }

  private addBox(box: AABB2D) {
    this.boxes.push(box);
    const cx0 = Math.floor(box.minX / this.cellSize);
    const cx1 = Math.floor(box.maxX / this.cellSize);
    const cz0 = Math.floor(box.minZ / this.cellSize);
    const cz1 = Math.floor(box.maxZ / this.cellSize);
    for (let cx = cx0; cx <= cx1; cx++) {
      for (let cz = cz0; cz <= cz1; cz++) {
        const key = `${cx},${cz}`;
        let list = this.spatialCells.get(key);
        if (!list) {
          list = [];
          this.spatialCells.set(key, list);
        }
        list.push(box);
      }
    }
  }

  private addTileBox(id: string, tx: number, ty: number, tw: number, th: number, maxY: number, kind: AABB2D['kind'], pad = 0.05) {
    this.addBox({
      id,
      minX: tx * TILE_SIZE_3D + pad,
      maxX: (tx + tw) * TILE_SIZE_3D - pad,
      minZ: ty * TILE_SIZE_3D + pad,
      maxZ: (ty + th) * TILE_SIZE_3D - pad,
      maxY,
      kind,
    });
  }

  private buildColliders() {
    // 1. World perimeter border (1 tile thick)
    this.addBox({ id: 'border_n', minX: -2, maxX: WORLD_WIDTH + 2, minZ: -2, maxZ: TILE_SIZE_3D, maxY: 6, kind: 'border' });
    this.addBox({ id: 'border_s', minX: -2, maxX: WORLD_WIDTH + 2, minZ: (MAP_HEIGHT - 1) * TILE_SIZE_3D, maxZ: WORLD_HEIGHT + 2, maxY: 6, kind: 'border' });
    this.addBox({ id: 'border_w', minX: -2, maxX: TILE_SIZE_3D, minZ: -2, maxZ: WORLD_HEIGHT + 2, maxY: 6, kind: 'border' });
    this.addBox({ id: 'border_e', minX: (MAP_WIDTH - 1) * TILE_SIZE_3D, maxX: WORLD_WIDTH + 2, minZ: -2, maxZ: WORLD_HEIGHT + 2, maxY: 6, kind: 'border' });

    // 2. 6 Buildings (organic staggered layout matching TileMap.ts footprints)
    this.addTileBox('bldg_house', 1, 2, 4, 3, 5.2, 'building');
    this.addTileBox('bldg_lab', 20, 3, 5, 3, 5.8, 'building');
    this.addTileBox('bldg_center', 4, 12, 3, 4, 5.5, 'building');
    this.addTileBox('bldg_mart', 19, 13, 4, 3, 5.2, 'building');
    this.addTileBox('bldg_arcade', 31, 13, 3, 4, 5.4, 'building');
    // Gym (5x4, pushed back to y: 23..26, facing North toward city)
    this.addTileBox('bldg_gym', 14, 23, 5, 4, 6.2, 'building');

    // 3. South-West Lake water border (tx: 1..4, ty: 21..28 -> z: 42..58)
    this.addTileBox('lake_sw', 1, 21, 4, 8, 0.2, 'water', 0.08);

    // 4. North-East Cliff face (ty: 2, tx: 25..34 except stairs at 27..28)
    this.addTileBox('cliff_ne_left', 25, 2, 2, 1, 2.4, 'cliff', 0.02);
    this.addTileBox('cliff_ne_right', 29, 2, 6, 1, 2.4, 'cliff', 0.02);

    // 5. Interactive Scenery Props
    // Mega Jumbotron TV (x: 11..13, y: 14)
    this.addTileBox('prop_tv', 11, 14, 3, 1, 4.8, 'prop', 0.15);
    // Wishing Fountain (x: 11..12, y: 6)
    this.addTileBox('prop_fountain', 11, 6, 2, 1, 2.0, 'prop', 0.12);
    // Benches
    this.addTileBox('prop_bench_town', 9, 13, 1, 1, 1.1, 'prop', 0.2);
    this.addTileBox('prop_bench_garden', 14, 5, 1, 1, 1.1, 'prop', 0.2);
    this.addTileBox('prop_bench_lake', 5, 23, 1, 1, 1.1, 'prop', 0.2);

    // Sleeping Snorlax on top of North-East Cliff (tx=31, ty=0.9 -> x=63.0, z=2.8)
    this.addBox({ id: 'prop_snorlax_cliff', minX: 61.9, maxX: 64.1, minZ: 1.5, maxZ: 4.1, maxY: 3.6, kind: 'prop' });

    // Mini Soccer Goalpost uprights & back net (centered at x=21.5, z=7.6, w=2.6, d=0.95)
    this.addBox({ id: 'goal_post_l', minX: 20.12, maxX: 20.28, minZ: 6.65, maxZ: 7.68, maxY: 1.5, kind: 'prop' });
    this.addBox({ id: 'goal_post_r', minX: 22.72, maxX: 22.88, minZ: 6.65, maxZ: 7.68, maxY: 1.5, kind: 'prop' });
    this.addBox({ id: 'goal_net_back', minX: 20.15, maxX: 22.85, minZ: 6.57, maxZ: 6.73, maxY: 1.5, kind: 'prop' });

    // 6. Signposts
    const signs: [number, number][] = [
      [5, 7], [15, 8], [10, 18], [22, 18], [14, 21]
    ];
    signs.forEach(([sx, sy], i) => {
      this.addTileBox(`sign_${i}`, sx, sy, 1, 1, 1.8, 'prop', 0.45);
    });

    // 7. Decorative trees (matching EnvironmentBuilder.ts — clear of buildings & roads)
    const decorativeTrees: [number, number][] = [
      [9, 3], [15, 3], [25, 3],
      [2, 13], [24, 13],
      [9, 22], [22, 22], [25, 24]
    ];
    decorativeTrees.forEach(([tx, ty], i) => {
      this.addTileBox(`tree_${i}`, tx, ty, 1, 1, 5.0, 'tree', 0.35);
    });
  }

  private queryNearby(x: number, z: number, radius: number): AABB2D[] {
    const cx0 = Math.floor((x - radius) / this.cellSize);
    const cx1 = Math.floor((x + radius) / this.cellSize);
    const cz0 = Math.floor((z - radius) / this.cellSize);
    const cz1 = Math.floor((z + radius) / this.cellSize);
    const seen = new Set<AABB2D>();
    for (let cx = cx0; cx <= cx1; cx++) {
      for (let cz = cz0; cz <= cz1; cz++) {
        const list = this.spatialCells.get(`${cx},${cz}`);
        if (list) {
          for (const b of list) seen.add(b);
        }
      }
    }
    return Array.from(seen);
  }

  /**
   * Resolves 2D circle-vs-AABB + NPC capsule collisions with smooth wall sliding.
   * Returns true if any collision occurred.
   */
  public resolvePlayerMovement(
    pos: THREE.Vector3,
    radius = 0.42,
    npcPositions?: Array<{ x: number; z: number; radius: number }>
  ): boolean {
    let hit = false;
    const candidates = this.queryNearby(pos.x, pos.z, radius + 0.5);

    for (let pass = 0; pass < 2; pass++) {
      for (const b of candidates) {
        const closestX = Math.max(b.minX, Math.min(pos.x, b.maxX));
        const closestZ = Math.max(b.minZ, Math.min(pos.z, b.maxZ));
        const dx = pos.x - closestX;
        const dz = pos.z - closestZ;
        const distSq = dx * dx + dz * dz;

        if (distSq < radius * radius) {
          hit = true;
          const dist = Math.sqrt(distSq);
          if (dist > 0.0001) {
            const overlap = radius - dist;
            pos.x += (dx / dist) * overlap;
            pos.z += (dz / dist) * overlap;
          } else {
            // Inside box: push out along shallowest axis
            const penLeft = Math.abs(pos.x - b.minX);
            const penRight = Math.abs(b.maxX - pos.x);
            const penTop = Math.abs(pos.z - b.minZ);
            const penBot = Math.abs(b.maxZ - pos.z);
            const minPen = Math.min(penLeft, penRight, penTop, penBot);
            if (minPen === penLeft) pos.x = b.minX - radius;
            else if (minPen === penRight) pos.x = b.maxX + radius;
            else if (minPen === penTop) pos.z = b.minZ - radius;
            else pos.z = b.maxZ + radius;
          }
        }
      }

      if (npcPositions) {
        for (const npc of npcPositions) {
          const dx = pos.x - npc.x;
          const dz = pos.z - npc.z;
          const minDist = radius + npc.radius;
          const distSq = dx * dx + dz * dz;
          if (distSq < minDist * minDist && distSq > 0.00001) {
            hit = true;
            const dist = Math.sqrt(distSq);
            const overlap = minDist - dist;
            pos.x += (dx / dist) * overlap;
            pos.z += (dz / dist) * overlap;
          }
        }
      }
    }

    // Clamp to world bounds
    pos.x = Math.max(TILE_SIZE_3D + radius, Math.min(WORLD_WIDTH - TILE_SIZE_3D - radius, pos.x));
    pos.z = Math.max(TILE_SIZE_3D + radius, Math.min(WORLD_HEIGHT - TILE_SIZE_3D - radius, pos.z));
    return hit;
  }

  /**
   * Rigid-body-like bounce and grass friction for the kickable football.
   */
  public stepFootball(
    ballPos: THREE.Vector3,
    ballVel: THREE.Vector3,
    dt: number,
    ballRadius = 0.24
  ): number {
    const horizSpeed = Math.hypot(ballVel.x, ballVel.z);
    const groundY = getTerrainHeight(ballPos.x, ballPos.z) + ballRadius;
    const isAirborne = ballPos.y > groundY + 0.015 || Math.abs(ballVel.y) > 0.15;

    if (horizSpeed < 0.03 && !isAirborne) {
      ballVel.set(0, 0, 0);
      ballPos.y = groundY;
      return 0;
    }

    ballPos.x += ballVel.x * dt;
    ballPos.z += ballVel.z * dt;

    // 3D arc gravity + ground bounce
    ballVel.y -= 15.0 * dt;
    ballPos.y += ballVel.y * dt;
    const nextGroundY = getTerrainHeight(ballPos.x, ballPos.z) + ballRadius;
    if (ballPos.y <= nextGroundY) {
      ballPos.y = nextGroundY;
      if (ballVel.y < -1.1) {
        ballVel.y = -ballVel.y * 0.52;
      } else {
        ballVel.y = 0;
      }
    }

    // Bounce off AABBs (buildings, posts, benches, borders)
    const candidates = this.queryNearby(ballPos.x, ballPos.z, ballRadius + 0.5);
    for (const b of candidates) {
      if (ballPos.y - ballRadius > b.maxY) continue;
      const closestX = Math.max(b.minX, Math.min(ballPos.x, b.maxX));
      const closestZ = Math.max(b.minZ, Math.min(ballPos.z, b.maxZ));
      const dx = ballPos.x - closestX;
      const dz = ballPos.z - closestZ;
      const distSq = dx * dx + dz * dz;
      if (distSq < ballRadius * ballRadius && distSq > 0.00001) {
        const dist = Math.sqrt(distSq);
        const nx = dx / dist;
        const nz = dz / dist;
        ballPos.x += nx * (ballRadius - dist);
        ballPos.z += nz * (ballRadius - dist);
        const dot = ballVel.x * nx + ballVel.z * nz;
        if (dot < 0) {
          ballVel.x = (ballVel.x - 2 * dot * nx) * 0.72;
          ballVel.z = (ballVel.z - 2 * dot * nz) * 0.72;
        }
      }
    }

    // Clamp inside world borders
    ballPos.x = Math.max(TILE_SIZE_3D + ballRadius, Math.min(WORLD_WIDTH - TILE_SIZE_3D - ballRadius, ballPos.x));
    ballPos.z = Math.max(TILE_SIZE_3D + ballRadius, Math.min(WORLD_HEIGHT - TILE_SIZE_3D - ballRadius, ballPos.z));

    // Lighter air drag when airborne, natural grass rolling friction on ground
    const onGround = ballPos.y <= nextGroundY + 0.02;
    const damping = Math.exp((onGround ? -2.2 : -0.45) * dt);
    ballVel.x *= damping;
    ballVel.z *= damping;

    return horizSpeed * dt;
  }

  /**
   * Ray-AABB intersection for third-person camera collision push-in.
   * Returns clamped distance along ray (origin -> dir * maxDist).
   */
  public clipCameraRay(origin: THREE.Vector3, dir: THREE.Vector3, maxDist: number): number {
    let bestT = maxDist;
    const invX = Math.abs(dir.x) > 1e-6 ? 1 / dir.x : 1e6;
    const invY = Math.abs(dir.y) > 1e-6 ? 1 / dir.y : 1e6;
    const invZ = Math.abs(dir.z) > 1e-6 ? 1 / dir.z : 1e6;

    for (const b of this.boxes) {
      if (b.kind === 'water' || b.kind === 'border') continue;
      const t1 = (b.minX - origin.x) * invX;
      const t2 = (b.maxX - origin.x) * invX;
      const t3 = (0 - origin.y) * invY;
      const t4 = (b.maxY - origin.y) * invY;
      const t5 = (b.minZ - origin.z) * invZ;
      const t6 = (b.maxZ - origin.z) * invZ;

      const tmin = Math.max(Math.min(t1, t2), Math.min(t3, t4), Math.min(t5, t6));
      const tmax = Math.min(Math.max(t1, t2), Math.max(t3, t4), Math.max(t5, t6));

      if (tmax >= 0 && tmin <= tmax && tmin > 0.2 && tmin < bestT) {
        bestT = Math.max(1.8, tmin - 0.35);
      }
    }

    // Also prevent camera from going below terrain
    const testX = origin.x + dir.x * bestT;
    const testZ = origin.z + dir.z * bestT;
    const groundY = getTerrainHeight(testX, testZ) + 0.65;
    if (origin.y + dir.y * bestT < groundY && dir.y < -0.01) {
      const tGround = (groundY - origin.y) / dir.y;
      if (tGround > 0.5 && tGround < bestT) {
        bestT = tGround;
      }
    }

    return bestT;
  }
}
