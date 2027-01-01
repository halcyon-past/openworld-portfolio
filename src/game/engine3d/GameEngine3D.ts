import * as THREE from 'three';
import confetti from 'canvas-confetti';
import { Direction, GameState, BuildingTrigger, Entity } from '../engine/types';
import { tileMap } from '../engine/TileMap';
import { SHOWCASE_PROJECTS, ShowcaseProject } from '../../data/portfolioData';
import {
  recordBuildingVisit,
  recordNpcTalk,
  recordGoalScored,
  recordTvClick,
  recordTimeMode,
} from '../../data/explorerQuests';
import { soundManager } from '../audio/SoundManager';
import {
  TILE_SIZE_3D,
  WATER_LEVEL,
  GraphicsSettings,
  DEFAULT_GRAPHICS_SETTINGS,
  getTerrainHeight,
  tileToWorld,
  worldToTile,
} from './constants';
import { CollisionWorld } from './CollisionWorld';
import { buildEnvironment, BuiltEnvironment } from './EnvironmentBuilder';
import { CharacterRig, CharacterAppearance } from './CharacterRig';
import { CameraController } from './CameraController';
import { PostProcessingPipeline } from './PostProcessing';
import { RoamingPokemonManager } from './RoamingPokemon';

const DIR_TO_YAW: Record<Direction, number> = {
  down: 0,
  right: Math.PI / 2,
  up: Math.PI,
  left: -Math.PI / 2,
};

function yawToDirection(yaw: number): Direction {
  const norm = Math.atan2(Math.sin(yaw), Math.cos(yaw));
  if (norm >= -Math.PI / 4 && norm < Math.PI / 4) return 'down';
  if (norm >= Math.PI / 4 && norm < (3 * Math.PI) / 4) return 'right';
  if (norm >= -(3 * Math.PI) / 4 && norm < -Math.PI / 4) return 'left';
  return 'up';
}

export class GameEngine3D {
  public state: GameState;
  public isDialogueActive = false;
  public isModalActive = false;
  public hasKickedFootball = false;
  public tvIndex = 0;
  public tvTimer = 0;
  public showcaseProjects: ShowcaseProject[] = SHOWCASE_PROJECTS;
  public graphicsSettings: GraphicsSettings = { ...DEFAULT_GRAPHICS_SETTINGS };

  public onModalOpen?: (modal: string) => void;
  public onDialogue?: (dialogue: { speaker: string; lines: string[]; avatar?: string }) => void;
  public onWildEncounter?: (text: string) => void;
  public onNearbyPrompt?: (prompt: string | null) => void;
  public onTourChange?: (active: boolean) => void;
  public onGoalChange?: (goals: number) => void;
  public onCharactersReady?: () => void;
  public isSwimming = false;

  public isTourActive = false;
  private tourStep = 0;
  private tourPauseTimer = 0;
  private tourStuckTimer = 0;
  private tourLastDist = Infinity;
  private goalCooldown = 0;
  public goalCount = 0;

  private canvas: HTMLCanvasElement | null = null;
  private renderer: THREE.WebGLRenderer | null = null;
  private scene: THREE.Scene | null = null;
  private camera: THREE.PerspectiveCamera | null = null;
  private env: BuiltEnvironment | null = null;
  private post: PostProcessingPipeline | null = null;
  private collisionWorld = new CollisionWorld();
  private cameraController = new CameraController();

  private playerRig: CharacterRig | null = null;
  private npcRigs: Map<string, { rig: CharacterRig; npc: Entity; pos: THREE.Vector3; yaw: number }> = new Map();
  private roamingPokemon = new RoamingPokemonManager();
  private swimIdleTimer = 0;
  private wasActiveSwimmer = false;

  private playerPos = new THREE.Vector3();
  private playerYaw = 0;
  private playerSpeed = 0;
  private seatedReturnPos: THREE.Vector3 | null = null;
  private ballPos = new THREE.Vector3();
  private ballVel = new THREE.Vector3();
  private clickTarget: THREE.Vector3 | null = null;

  private keysPressed = new Set<string>();
  private virtualDirection: Direction | null = null;
  private virtualSprint = false;
  private animFrameId: number | null = null;
  private lastTime = 0;
  private elapsed = 0;
  private lastBumpTime = 0;
  private lastPromptText: string | null = null;
  private grassStepAccum = 0;
  private footstepAccum = 0;
  private kickCooldown = 0;
  private readonly _tmpVec2 = new THREE.Vector2();
  private readonly _tmpVec3 = new THREE.Vector3();
  private readonly _tmpAxis = new THREE.Vector3();

  // Pointer orbit state
  private isDragging = false;
  private dragMoved = false;
  private lastPointerX = 0;
  private lastPointerY = 0;

  // Raycaster for click-to-move
  private raycaster = new THREE.Raycaster();
  private groundPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);

  // Bound event listeners for clean removal
  private boundKeyDown?: (e: KeyboardEvent) => void;
  private boundKeyUp?: (e: KeyboardEvent) => void;
  private boundResize?: () => void;
  private boundPointerDown?: (e: PointerEvent) => void;
  private boundPointerMove?: (e: PointerEvent) => void;
  private boundPointerUp?: (e: PointerEvent) => void;
  private boundWheel?: (e: WheelEvent) => void;

  constructor() {
    let startX = 6;
    let startY = 8;
    if (typeof window !== 'undefined') {
      try {
        const raw =
          localStorage.getItem('openworld_portfolio_save') ||
          localStorage.getItem('pokemon_portfolio_save');
        if (raw) {
          const parsed = JSON.parse(raw) as { x?: number; y?: number; playerX?: number; playerY?: number };
          const sx = parsed.x ?? parsed.playerX;
          const sy = parsed.y ?? parsed.playerY;
          if (typeof sx === 'number' && typeof sy === 'number') {
            startX = Math.max(1, Math.min(34, Math.round(sx)));
            startY = Math.max(1, Math.min(28, Math.round(sy)));
          }
        }
      } catch {
        // ignore storage errors
      }
    }
    const startWorld = tileToWorld(startX, startY);
    this.playerPos.copy(startWorld);
    this.ballPos.set(8.5 * TILE_SIZE_3D, 0.24, 6.5 * TILE_SIZE_3D);

    this.state = {
      player: {
        x: startX,
        y: startY,
        subX: 0,
        subY: 0,
        direction: 'down',
        isMoving: false,
        isSprinting: false,
        stepFrame: 0,
        animTimer: 0,
      },
      camera: { x: 0, y: 0 },
      football: { x: this.ballPos.x, y: this.ballPos.z, vx: 0, vy: 0 },
      interactTarget: null,
      activeModal: null,
      activeDialogue: null,
    };
  }

  public init(canvas: HTMLCanvasElement) {
    this.canvas = canvas;

    // Preload showcase images
    if (typeof window !== 'undefined') {
      this.showcaseProjects.forEach((proj) => {
        if (!proj.img) {
          const img = new Image();
          img.src = proj.imageSrc;
          img.onload = () => {
            if (this.env && this.showcaseProjects[this.tvIndex] === proj) {
              this.env.updateTVScreen(proj);
            }
          };
          proj.img = img;
        }
      });
    }

    const width = canvas.clientWidth || window.innerWidth;
    const height = canvas.clientHeight || window.innerHeight;

    const renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: true,
      powerPreference: 'high-performance',
    });
    renderer.setSize(width, height, false);
    this.applyPixelRatio(renderer);
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.05;
    this.renderer = renderer;

    const scene = new THREE.Scene();
    this.scene = scene;

    const camera = new THREE.PerspectiveCamera(48, width / height, 0.2, 650);
    this.camera = camera;

    // Build 3D World
    this.env = buildEnvironment(scene, renderer, this.graphicsSettings.enableWaterReflections);
    this.env.setTimeOfDay(this.graphicsSettings.timeOfDay);
    this.env.updateTVScreen(this.showcaseProjects[this.tvIndex]);
    this.env.volumetricGroup.visible = this.graphicsSettings.enableVolumetrics;

    // Player Rig
    this.playerRig = new CharacterRig('player');
    this.playerPos.y = getTerrainHeight(this.playerPos.x, this.playerPos.z);
    scene.add(this.playerRig.root);

    // NPC Rigs (loaded immediately from preload cache so characters appear with scenery)
    this.npcRigs.clear();
    const readyPromises: Promise<void>[] = [this.playerRig.ready];
    tileMap.npcs.forEach((npc) => {
      const app = (npc.spriteType as CharacterAppearance) || 'scientist';
      const rig = new CharacterRig(app, 0);
      readyPromises.push(rig.ready);
      const wp = tileToWorld(npc.x, npc.y);
      wp.y = getTerrainHeight(wp.x, wp.z);
      const yaw = DIR_TO_YAW[npc.direction] ?? 0;
      rig.updateLocomotion(0.016, wp, yaw, 0, 4.4);
      scene.add(rig.root);
      this.npcRigs.set(npc.id, { rig, npc, pos: wp, yaw });
    });

    // Spawn lightweight roaming Pokemon at canonical scale + sleeping Snorlax on NE cliff
    this.roamingPokemon.spawnAll(scene);

    // Notify UI once all characters are ready (with a 6s safety fallback)
    let notifiedReady = false;
    const notifyReady = () => {
      if (!notifiedReady) {
        notifiedReady = true;
        this.onCharactersReady?.();
      }
    };
    Promise.allSettled(readyPromises).then(notifyReady);
    setTimeout(notifyReady, 6000);

    // Post-Processing
    this.post = new PostProcessingPipeline(renderer, scene, camera, width, height, this.graphicsSettings);

    // Snap camera immediately
    this.cameraController.update(camera, this.playerPos, this.collisionWorld, 0.016, true);

    this.setupInputs();
    this.startLoop();
  }

  private applyPixelRatio(renderer: THREE.WebGLRenderer) {
    const cap =
      this.graphicsSettings.quality === 'high'
        ? 2
        : this.graphicsSettings.quality === 'medium'
          ? 1.5
          : 1;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, cap));
  }

  public updateGraphicsSettings(next: Partial<GraphicsSettings>) {
    this.graphicsSettings = { ...this.graphicsSettings, ...next };
    if (this.renderer) {
      this.applyPixelRatio(this.renderer);
      this.renderer.shadowMap.enabled = this.graphicsSettings.enableShadows && this.graphicsSettings.quality !== 'low';
    }
    if (this.post) {
      this.post.applySettings(this.graphicsSettings);
    }
    if (this.env) {
      this.env.setTimeOfDay(this.graphicsSettings.timeOfDay);
      recordTimeMode(this.graphicsSettings.timeOfDay);
      const targetShadowSize = this.graphicsSettings.quality === 'high' ? 2048 : 1024;
      if (this.env.sunLight.shadow.mapSize.width !== targetShadowSize) {
        this.env.sunLight.shadow.mapSize.set(targetShadowSize, targetShadowSize);
        if (this.env.sunLight.shadow.map) {
          this.env.sunLight.shadow.map.dispose();
          this.env.sunLight.shadow.map = null;
        }
      }
      this.env.volumetricGroup.visible =
        this.graphicsSettings.enableVolumetrics && this.graphicsSettings.quality !== 'low';
      if (this.env.waterReflector) {
        const distPond = Math.hypot(this.playerPos.x - 6.0, this.playerPos.z - 50.0);
        this.env.waterReflector.visible =
          this.graphicsSettings.enableWaterReflections &&
          this.graphicsSettings.quality !== 'low' &&
          distPond < 28;
      }
    }
  }

  public destroy() {
    if (this.animFrameId !== null) {
      cancelAnimationFrame(this.animFrameId);
      this.animFrameId = null;
    }
    if (typeof window !== 'undefined') {
      if (this.boundKeyDown) window.removeEventListener('keydown', this.boundKeyDown);
      if (this.boundKeyUp) window.removeEventListener('keyup', this.boundKeyUp);
      if (this.boundResize) window.removeEventListener('resize', this.boundResize);
      if (this.boundPointerMove) window.removeEventListener('pointermove', this.boundPointerMove);
      if (this.boundPointerUp) window.removeEventListener('pointerup', this.boundPointerUp);
    }
    if (this.canvas) {
      if (this.boundPointerDown) this.canvas.removeEventListener('pointerdown', this.boundPointerDown);
      if (this.boundWheel) this.canvas.removeEventListener('wheel', this.boundWheel);
    }
    this.post?.dispose();
    this.env?.dispose();
    this.renderer?.dispose();
    this.renderer = null;
    this.scene = null;
    this.camera = null;
  }

  private setupInputs() {
    if (typeof window === 'undefined' || !this.canvas) return;

    this.boundKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA') return;

      const key = e.key.toLowerCase();
      this.keysPressed.add(key);

      if (key === ' ' || key === 'enter' || key === 'z') {
        e.preventDefault();
        this.handleInteract();
      } else if (key === 'r') {
        this.cameraController.reset(this.playerYaw + Math.PI);
      } else if (key === 'm' || key === 'escape') {
        if (!this.isDialogueActive && !this.isModalActive && this.onModalOpen) {
          soundManager.playSelect();
          this.onModalOpen('startmenu');
        }
      }
    };

    this.boundKeyUp = (e: KeyboardEvent) => {
      this.keysPressed.delete(e.key.toLowerCase());
    };

    this.boundResize = () => {
      if (!this.canvas || !this.renderer || !this.camera) return;
      const w = this.canvas.clientWidth || window.innerWidth;
      const h = this.canvas.clientHeight || window.innerHeight;
      this.renderer.setSize(w, h, false);
      this.applyPixelRatio(this.renderer);
      this.camera.aspect = w / h;
      this.camera.updateProjectionMatrix();
      this.post?.setSize(w, h);
    };

    this.boundPointerDown = (e: PointerEvent) => {
      this.isDragging = true;
      this.dragMoved = false;
      this.lastPointerX = e.clientX;
      this.lastPointerY = e.clientY;
    };

    this.boundPointerMove = (e: PointerEvent) => {
      if (!this.isDragging) return;
      const dx = e.clientX - this.lastPointerX;
      const dy = e.clientY - this.lastPointerY;
      if (Math.hypot(dx, dy) > 4) {
        this.dragMoved = true;
      }
      if (this.dragMoved) {
        this.cameraController.orbit(dx * 0.0055, dy * 0.0045);
      }
      this.lastPointerX = e.clientX;
      this.lastPointerY = e.clientY;
    };

    this.boundPointerUp = () => {
      this.isDragging = false;
    };

    this.boundWheel = (e: WheelEvent) => {
      if (this.isModalActive || this.isDialogueActive) return;
      e.preventDefault();
      this.cameraController.zoom(e.deltaY * 0.008);
    };

    window.addEventListener('keydown', this.boundKeyDown);
    window.addEventListener('keyup', this.boundKeyUp);
    window.addEventListener('resize', this.boundResize);
    window.addEventListener('pointermove', this.boundPointerMove);
    window.addEventListener('pointerup', this.boundPointerUp);
    this.canvas.addEventListener('pointerdown', this.boundPointerDown);
    this.canvas.addEventListener('wheel', this.boundWheel, { passive: false });
  }

  public handleVirtualDirection(dir: Direction | null) {
    this.virtualDirection = dir;
  }

  public handleVirtualAction(action: 'A' | 'B' | 'START') {
    if (action === 'A') {
      this.handleInteract();
    } else if (action === 'B') {
      this.virtualSprint = !this.virtualSprint;
    } else if (action === 'START') {
      if (!this.isDialogueActive && !this.isModalActive && this.onModalOpen) {
        soundManager.playSelect();
        this.onModalOpen('startmenu');
      }
    }
  }

  public startGuidedTour() {
    this.isTourActive = true;
    this.tourStep = 0;
    this.tourPauseTimer = 0;
    this.tourStuckTimer = 0;
    this.tourLastDist = Infinity;
    this.onTourChange?.(true);
    soundManager.playSelect();
  }

  public stopGuidedTour() {
    if (!this.isTourActive) return;
    this.isTourActive = false;
    this.clickTarget = null;
    this.onTourChange?.(false);
  }

  public tourPrev() {
    if (!this.isTourActive) return;
    const majorIndices = [0, 3, 4, 7, 9];
    const prevIdx = majorIndices.slice().reverse().find((i) => i < this.tourStep);
    this.tourStep = prevIdx !== undefined ? prevIdx : majorIndices[0];
    this.tourPauseTimer = 0;
    this.tourStuckTimer = 0;
    this.tourLastDist = Infinity;
    soundManager.playSelect();
  }

  public tourNext() {
    if (!this.isTourActive) return;
    const majorIndices = [0, 3, 4, 7, 9];
    const nextIdx = majorIndices.find((i) => i > this.tourStep);
    if (nextIdx !== undefined) {
      this.tourStep = nextIdx;
      this.tourPauseTimer = 0;
      this.tourStuckTimer = 0;
      this.tourLastDist = Infinity;
      soundManager.playSelect();
    } else {
      this.stopGuidedTour();
    }
  }

  public setCameraFov(fov: number) {
    if (this.camera) {
      this.camera.fov = fov;
      this.camera.updateProjectionMatrix();
    }
  }

  public capturePhoto(): string | null {
    if (!this.renderer || !this.scene || !this.camera) return null;
    this.render();
    try {
      const srcCanvas = this.renderer.domElement;
      const out = document.createElement('canvas');
      out.width = srcCanvas.width;
      out.height = srcCanvas.height;
      const ctx = out.getContext('2d');
      if (!ctx) return srcCanvas.toDataURL('image/png');

      ctx.drawImage(srcCanvas, 0, 0);

      // Resolve the loaded Next.js Press Start 2P / Silkscreen font families for Canvas 2D
      const bodyStyle = window.getComputedStyle(document.body);
      const pixelFont = bodyStyle.getPropertyValue('--font-pixel').trim() || '"Press Start 2P", monospace';
      const silkFont = bodyStyle.getPropertyValue('--font-silk').trim() || '"Silkscreen", monospace';

      // Scale watermark cleanly for both mobile and high-DPI desktop canvases
      const scale = Math.max(1, Math.min(2.2, out.height / 720));
      const padX = Math.round(18 * scale);
      const padY = Math.round(18 * scale);
      const titleSize = Math.round(10 * scale);
      const subSize = Math.round(11 * scale);
      const lineGap = Math.round(7 * scale);

      const line1 = "captured from Aritro's World";
      const line2 = 'openworld.aritro.cloud';

      ctx.save();
      ctx.imageSmoothingEnabled = false;
      ctx.font = `${titleSize}px ${pixelFont}`;
      const w1 = ctx.measureText(line1).width;
      ctx.font = `${subSize}px ${silkFont}`;
      const w2 = ctx.measureText(line2).width;

      const boxPadX = Math.round(12 * scale);
      const boxPadY = Math.round(9 * scale);
      const boxW = Math.ceil(Math.max(w1, w2) + boxPadX * 2);
      const boxH = Math.ceil(titleSize + lineGap + subSize + boxPadY * 2);
      const boxX = padX;
      const boxY = out.height - padY - boxH;
      const borderPx = Math.max(2, Math.round(2 * scale));

      // Translucent retro-pixel menu box matching TopHUD / StartMenu
      ctx.fillStyle = 'rgba(22, 28, 38, 0.52)';
      ctx.fillRect(boxX, boxY, boxW, boxH);
      ctx.strokeStyle = 'rgba(148, 163, 184, 0.55)';
      ctx.lineWidth = borderPx;
      ctx.strokeRect(boxX, boxY, boxW, boxH);

      // Subtle inner amber pixel accent bar on the left edge
      ctx.fillStyle = 'rgba(251, 191, 36, 0.72)';
      ctx.fillRect(boxX + borderPx, boxY + borderPx, Math.max(2, Math.round(3 * scale)), boxH - borderPx * 2);

      ctx.textBaseline = 'top';
      ctx.shadowColor = 'rgba(0, 0, 0, 0.75)';
      ctx.shadowOffsetX = Math.round(1.5 * scale);
      ctx.shadowOffsetY = Math.round(1.5 * scale);
      ctx.shadowBlur = 0;

      ctx.font = `${titleSize}px ${pixelFont}`;
      ctx.fillStyle = 'rgba(248, 250, 252, 0.88)';
      ctx.fillText(line1, boxX + boxPadX + Math.round(3 * scale), boxY + boxPadY);

      ctx.font = `${subSize}px ${silkFont}`;
      ctx.fillStyle = 'rgba(252, 211, 77, 0.88)';
      ctx.fillText(line2, boxX + boxPadX + Math.round(3 * scale), boxY + boxPadY + titleSize + lineGap);
      ctx.restore();

      return out.toDataURL('image/png');
    } catch {
      return null;
    }
  }

  public handleCanvasClick(clientX: number, clientY: number, rect: DOMRect) {
    if (this.dragMoved || this.isDialogueActive || this.isModalActive || !this.camera) {
      return;
    }
    const ndcX = ((clientX - rect.left) / rect.width) * 2 - 1;
    const ndcY = -((clientY - rect.top) / rect.height) * 2 + 1;
    this._tmpVec2.set(ndcX, ndcY);
    this.raycaster.setFromCamera(this._tmpVec2, this.camera);

    // Direct click on Gojo atop Silicon Gym toggles Hollow Purple Dark Domain!
    if (this.env?.gojoGroup) {
      const gojoHits = this.raycaster.intersectObject(this.env.gojoGroup, true);
      if (gojoHits.length > 0) {
        const active = this.env.toggleGojoDomain();
        if (active) {
          soundManager.playFanfare();
          this.onWildEncounter?.('🟣 Hollow Purple! Dark Purple Domain active — click Gojo again to revert.');
        } else {
          soundManager.playCancel();
          this.onWildEncounter?.('✨ Domain released — Pallet Cloud restored.');
        }
        return;
      }
    }

    // Direct click on Mega Jumbotron TV cycles showcased project!
    if (this.env?.tvScreenMesh) {
      const tvHits = this.raycaster.intersectObject(this.env.tvScreenMesh, false);
      if (tvHits.length > 0) {
        this.tvIndex = (this.tvIndex + 1) % this.showcaseProjects.length;
        this.tvTimer = 0;
        const proj = this.showcaseProjects[this.tvIndex];
        this.env.updateTVScreen(proj);
        recordTvClick();
        soundManager.playSelect();
        this.onWildEncounter?.(`📺 Jumbotron: ${proj.title} — ${proj.tagline}`);
        return;
      }
    }

    if (this.raycaster.ray.intersectPlane(this.groundPlane, this._tmpVec3)) {
      this.stopGuidedTour();
      this.clickTarget = this._tmpVec3.clone();
    }
  }

  public warpPlayer(tileX: number, tileY: number) {
    const wp = tileToWorld(tileX, tileY);
    wp.y = getTerrainHeight(wp.x, wp.z);
    this.playerPos.copy(wp);
    this.state.player.x = tileX;
    this.state.player.y = tileY;
    this.clickTarget = null;
    if (this.camera) {
      this.cameraController.update(this.camera, this.playerPos, this.collisionWorld, 0.016, true);
    }
    soundManager.playWarp();
  }

  private handleInteract() {
    if (this.isDialogueActive || this.isModalActive || this.isSwimming) return;

    const tile = worldToTile(this.playerPos.x, this.playerPos.z);
    const dir = this.state.player.direction;
    let frontX = tile.x;
    let frontY = tile.y;
    if (dir === 'down') frontY += 1;
    else if (dir === 'up') frontY -= 1;
    else if (dir === 'left') frontX -= 1;
    else if (dir === 'right') frontX += 1;

    // 1. Prioritize building door if player is standing directly on a door tile
    const standingDoor = tileMap.getTriggerAt(tile.x, tile.y);
    if (standingDoor && standingDoor.targetModal && standingDoor.type !== 'tv') {
      this.triggerBuilding(standingDoor);
      return;
    }

    // 2. Check nearby NPC (within 2.2m in front or adjacent)
    let bestNpc: { rig: CharacterRig; npc: Entity; pos: THREE.Vector3; yaw: number } | null = null;
    let bestDist = 2.2;
    for (const entry of this.npcRigs.values()) {
      const d = Math.hypot(entry.pos.x - this.playerPos.x, entry.pos.z - this.playerPos.z);
      if (d < bestDist) {
        bestDist = d;
        bestNpc = entry;
      }
    }
    const npcTile = tileMap.getNpcAt(frontX, frontY);
    if (npcTile && this.npcRigs.has(npcTile.id)) {
      bestNpc = this.npcRigs.get(npcTile.id)!;
    }

    if (bestNpc) {
      // Turn NPC smoothly toward player
      bestNpc.yaw = Math.atan2(this.playerPos.x - bestNpc.pos.x, this.playerPos.z - bestNpc.pos.z);
      this.triggerNpcDialogue(bestNpc.npc);
      return;
    }

    // 3. Check trigger in front or standing on
    const trigger = tileMap.getTriggerAt(frontX, frontY) || standingDoor;
    if (trigger) {
      this.triggerBuilding(trigger);
      return;
    }

    // 3. Kick football if nearby
    const distToBall = Math.hypot(this.playerPos.x - this.ballPos.x, this.playerPos.z - this.ballPos.z);
    if (distToBall <= 2.4) {
      this.kickFootball();
      return;
    }

    soundManager.playBump();
  }

  private triggerNpcDialogue(npc: Entity) {
    soundManager.playSelect();
    const dialogues: Record<string, { speaker: string; lines: string[]; avatar?: string }> = {
      dialogue_oak: {
        speaker: 'Minato Namikaze (Research Mentor)',
        lines: [
          'Hello there, traveler! Welcome to Pallet Cloud!',
          'I mentor Aritro Saha in cutting-edge distributed computing and AI architectures.',
          "He has won Hack4Bengal 3.0 and engineered tools like 'Byakugan Scan', 'SutraKey', and 'Quarantine'.",
          'Head into the Pokédex Center or Silicon Gym to inspect his achievements!',
        ],
        avatar: 'scientist',
      },
      dialogue_joy: {
        speaker: 'Sakura Haruno (Projects Center)',
        lines: [
          'Welcome to the Innovation Pokédex Center!',
          "We maintain all of Aritro's full-stack and data science creations.",
          'Inspect our main terminal to launch live demos for Byakugan Scan, SutraKey, Quarantine, and Structurify!',
        ],
        avatar: 'nurse',
      },
      dialogue_clerk: {
        speaker: 'Hinata Hyuga (Tech Mart)',
        lines: [
          'Welcome to the Tech & Skills Mart!',
          'We keep a fully stocked Bag of technical abilities.',
          'Our highest rated items include Python, TypeScript, LangGraph, and Google Gemini API!',
        ],
        avatar: 'clerk',
      },
      dialogue_gymlead: {
        speaker: 'Aritro Saha (Software Engineer 1 @ BMS)',
        lines: [
          'Welcome to the Silicon Gym!',
          "I'm a Software Engineer 1 at Bristol Myers Squibb.",
          'I specialize in bridging the gap between resilient backend logic, machine learning, and intuitive design.',
          'Check out my 8 Gym Badges of Honor on my Trainer Card!',
        ],
        avatar: 'gymleader',
      },
      dialogue_arcade: {
        speaker: 'Naruto Uzumaki (Arcade Host)',
        lines: [
          'Yo! Welcome to the Developer Game Corner!',
          'Aritro coded these retro games to test your typing speed and Python reflexes.',
          'Step right in and aim for the high score!',
        ],
        avatar: 'arcade',
      },
      dialogue_sasuke: {
        speaker: 'Sasuke Uchiha (Hiding)',
        lines: [
          'Hmph... keep your voice down. Do not tell Naruto I am here.',
          "I'm just observing Pallet Cloud from the shadows.",
        ],
        avatar: 'sasuke',
      },
      dialogue_pet: {
        speaker: 'Pikachu (PAWsitive Mascot)',
        lines: [
          'Pika-pi! Pikachu! *sparks cheeks happily*',
          "Pikachu is healthy and happy thanks to Aritro's Hack4Bengal champion project 'PAWsitive'!",
          'PAWsitive connects pet owners with emergency blood donors and verified clinics. Pika!',
        ],
        avatar: 'pet',
      },
    };

    const dialogue = dialogues[npc.dialogueId || ''] || {
      speaker: npc.name,
      lines: ['Good luck on your developer journey!'],
    };
    recordNpcTalk(npc.id);
    this.onDialogue?.(dialogue);
  }

  private triggerBuilding(trigger: BuildingTrigger) {
    if (trigger.type === 'tv') {
      this.tvIndex = (this.tvIndex + 1) % this.showcaseProjects.length;
      this.tvTimer = 0;
      const proj = this.showcaseProjects[this.tvIndex];
      this.env?.updateTVScreen(proj);
      soundManager.playFanfare();
      this.onDialogue?.({
        speaker: 'Town Square Jumbotron',
        lines: [
          `⚡ NOW BROADCASTING: ${proj.title} [${proj.badge}] ⚡`,
          `"${proj.tagline}"`,
          `Category: ${proj.category}`,
          'Press [A] to cycle channels, or enter the Pokédex Center to explore live demos and source code!',
        ],
        avatar: 'arcade',
      });
      return;
    }

    if (trigger.type === 'fountain') {
      soundManager.playFanfare();
      this.onDialogue?.({
        speaker: 'Pallet Cloud Wishing Fountain',
        lines: trigger.dialogueText || [
          'You approached the sparkling Pallet Cloud Wishing Fountain.',
          'You tossed in 100 PokéDollars and made a wish for bug-free production deployments!',
          '✨ A refreshing azure mist restored your Pokémon and coding spirit to 100%! ✨',
        ],
        avatar: 'nurse',
      });
      return;
    }

    if (trigger.type === 'bench') {
      soundManager.playSelect();
      // Sit Luffy onto the bench seat!
      const benchMap: Record<string, [number, number]> = {
        trigger_bench_town: [9, 13],
        trigger_bench_garden: [14, 5],
        trigger_bench_lake: [5, 23],
      };
      const coords = benchMap[trigger.id];
      if (coords && this.playerRig) {
        this.seatedReturnPos = this.playerPos.clone();
        const seatWp = tileToWorld(coords[0], coords[1]);
        this.playerPos.set(seatWp.x, getTerrainHeight(seatWp.x, seatWp.z), seatWp.z + 0.02);
        this.playerYaw = 0; // face forward from bench
        this.playerRig.isSitting = true;
      }
      this.onDialogue?.({
        speaker: trigger.name,
        lines: trigger.dialogueText || ['You sat down on the comfortable bench and enjoyed the serene view.'],
        avatar: 'sign',
      });
      return;
    }

    if (trigger.targetModal && this.onModalOpen) {
      soundManager.playWarp();
      recordBuildingVisit(trigger.targetModal);
      this.onModalOpen(trigger.targetModal);
    } else if (trigger.dialogueText && this.onDialogue) {
      soundManager.playSelect();
      this.onDialogue({
        speaker: trigger.name,
        lines: trigger.dialogueText,
        avatar: trigger.type === 'sign' ? 'sign' : trigger.type,
      });
    }
  }

  private kickFootball() {
    soundManager.playFanfare();
    const fx = Math.sin(this.playerYaw);
    const fz = Math.cos(this.playerYaw);

    // Normalized facing direction with subtle goal-assist when aiming near the goalpost
    let dirX = fx;
    let dirZ = fz;
    if (this.env?.goalBox) {
      const gb = this.env.goalBox;
      const gx = (gb.minX + gb.maxX) * 0.5 - this.ballPos.x;
      const gz = (gb.minZ + gb.maxZ) * 0.5 - this.ballPos.z;
      const gLen = Math.hypot(gx, gz) || 1;
      const gnx = gx / gLen;
      const gnz = gz / gLen;
      const align = fx * gnx + fz * gnz;
      if (align > 0.78) {
        dirX = fx * 0.7 + gnx * 0.3;
        dirZ = fz * 0.7 + gnz * 0.3;
      }
    }
    const dLen = Math.hypot(dirX, dirZ) || 1;
    dirX /= dLen;
    dirZ /= dLen;

    const force = 12.2;
    this.kickCooldown = 0.25;
    this.ballVel.set(dirX * force, 4.1, dirZ * force);

    if (!this.hasKickedFootball && this.onDialogue) {
      this.hasKickedFootball = true;
      this.onDialogue({
        speaker: 'Football Match',
        lines: [
          "GOOOOAL! You kicked the soccer ball across Aritro's lawn!",
          "When Aritro isn't coding enterprise pipelines, he's on the football pitch or beatboxing!",
        ],
        avatar: 'arcade',
      });
    }
  }

  private startLoop() {
    this.lastTime = performance.now();
    const tick = (now: number) => {
      const dt = Math.min(0.05, (now - this.lastTime) / 1000);
      this.lastTime = now;
      this.elapsed += dt;

      this.update(dt);
      this.render();
      this.animFrameId = requestAnimationFrame(tick);
    };
    this.animFrameId = requestAnimationFrame(tick);
  }

  private update(dt: number) {
    // Keyboard camera orbit (Q/E)
    if (!this.isModalActive && !this.isDialogueActive) {
      if (this.keysPressed.has('q')) this.cameraController.orbit(-1.8 * dt, 0);
      if (this.keysPressed.has('e')) this.cameraController.orbit(1.8 * dt, 0);
    }

    if (this.playerRig?.isSitting && !this.isDialogueActive) {
      // Stand back up cleanly in front of the bench once dialogue closes
      this.playerRig.isSitting = false;
      if (this.seatedReturnPos) {
        this.playerPos.copy(this.seatedReturnPos);
        this.seatedReturnPos = null;
      }
    }

    let actualSpeed = 0;
    const isSprinting = this.keysPressed.has('shift') || this.virtualSprint;
    const targetMaxSpeed = isSprinting ? 7.4 : 4.4;

    if (!this.playerRig?.isSitting) {
      // 1. Player Movement Input
      let moveX = 0;
      let moveZ = 0;

      if (!this.isModalActive && !this.isDialogueActive) {
        if (this.keysPressed.has('w') || this.keysPressed.has('arrowup')) moveZ -= 1;
        if (this.keysPressed.has('s') || this.keysPressed.has('arrowdown')) moveZ += 1;
        if (this.keysPressed.has('a') || this.keysPressed.has('arrowleft')) moveX -= 1;
        if (this.keysPressed.has('d') || this.keysPressed.has('arrowright')) moveX += 1;

        if (this.virtualDirection) {
          if (this.virtualDirection === 'up') moveZ = -1;
          else if (this.virtualDirection === 'down') moveZ = 1;
          else if (this.virtualDirection === 'left') moveX = -1;
          else if (this.virtualDirection === 'right') moveX = 1;
        }
      }

      let worldDirX = 0;
      let worldDirZ = 0;
      const hasInput = moveX !== 0 || moveZ !== 0;

      if (hasInput) {
        this.stopGuidedTour();
        this.clickTarget = null;
        const len = Math.hypot(moveX, moveZ);
        const nx = moveX / len;
        const nz = moveZ / len;
        // Rotate input by camera horizontal yaw
        const cosY = Math.cos(this.cameraController.yaw);
        const sinY = Math.sin(this.cameraController.yaw);
        worldDirX = nx * cosY + nz * sinY;
        worldDirZ = -nx * sinY + nz * cosY;
      } else if (this.isTourActive && !this.isModalActive && !this.isDialogueActive) {
        const tourStops: Array<{ x: number; y: number; label?: string }> = [
          { x: 3, y: 5, label: "Aritro's Residence — Contact & SiliconSync AI Blog" },
          { x: 10, y: 10 },
          { x: 10, y: 16 },
          { x: 12, y: 16, label: 'Town Square Mega Jumbotron — Live Project Showcase' },
          { x: 8, y: 14, label: 'Innovation Projects Center — Full-Stack & AI Creations' },
          { x: 15, y: 16 },
          { x: 15, y: 10 },
          { x: 22, y: 7, label: 'AI Research Lab — LangGraph, Gemini & Trainer Card' },
          { x: 15, y: 10 },
          { x: 16, y: 22, label: 'Silicon Gym (BMS Arena) — Engineering Achievements' },
        ];
        const stop = tourStops[this.tourStep % tourStops.length];
        const targetWp = tileToWorld(stop.x, stop.y);
        const dx = targetWp.x - this.playerPos.x;
        const dz = targetWp.z - this.playerPos.z;
        const dist = Math.hypot(dx, dz);
        if (this.tourPauseTimer > 0) {
          this.tourPauseTimer -= dt;
          if (this.tourPauseTimer <= 0) {
            this.tourStep++;
            if (this.tourStep >= tourStops.length) {
              this.stopGuidedTour();
            }
          }
        } else if (dist > 0.65) {
          worldDirX = dx / dist;
          worldDirZ = dz / dist;
          if (this.tourLastDist - dist < 0.08) {
            this.tourStuckTimer += dt;
            if (this.tourStuckTimer > 1.5) {
              this.tourStuckTimer = 0;
              this.tourLastDist = Infinity;
              this.tourStep++;
              if (this.tourStep >= tourStops.length) {
                this.stopGuidedTour();
              }
            }
          } else {
            this.tourStuckTimer = 0;
            this.tourLastDist = dist;
          }
        } else if (stop.label) {
          this.tourStuckTimer = 0;
          this.tourLastDist = Infinity;
          this.tourPauseTimer = 2.4;
          soundManager.playSelect();
          this.onWildEncounter?.(`🧭 Guided Tour: ${stop.label}`);
        } else {
          // Transit waypoint reached: advance immediately without pausing
          this.tourStuckTimer = 0;
          this.tourLastDist = Infinity;
          this.tourStep++;
          if (this.tourStep >= tourStops.length) {
            this.stopGuidedTour();
          }
        }
      } else if (this.clickTarget && !this.isModalActive && !this.isDialogueActive) {
        const dx = this.clickTarget.x - this.playerPos.x;
        const dz = this.clickTarget.z - this.playerPos.z;
        const dist = Math.hypot(dx, dz);
        if (dist > 0.3) {
          worldDirX = dx / dist;
          worldDirZ = dz / dist;
        } else {
          this.clickTarget = null;
        }
      }

      const isMoving = Math.hypot(worldDirX, worldDirZ) > 0.01;
      const targetSpeed = isMoving ? targetMaxSpeed : 0;
      this.playerSpeed = THREE.MathUtils.lerp(this.playerSpeed, targetSpeed, Math.min(1, dt * 14));

      if (isMoving) {
        const targetYaw = Math.atan2(worldDirX, worldDirZ);
        let diff = targetYaw - this.playerYaw;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        this.playerYaw += diff * Math.min(1, dt * 14);
      }

      const prevX = this.playerPos.x;
      const prevZ = this.playerPos.z;
      this.playerPos.x += worldDirX * this.playerSpeed * dt;
      this.playerPos.z += worldDirZ * this.playerSpeed * dt;

      // Seamless pond entry ONLY from the lower-east shore (downward right side below the lakeside bench)
      const enterFromLowerEast =
        !this.isSwimming &&
        this.playerPos.z >= 49.0 &&
        this.playerPos.z <= 57.5 &&
        prevX >= 9.8 &&
        this.playerPos.x <= 10.55 &&
        worldDirX < -0.1;

      if (enterFromLowerEast) {
        this.isSwimming = true;
        if (this.playerRig) this.playerRig.isSwimming = true;
        this.playerPos.x = 8.7;
        this.playerPos.y = WATER_LEVEL;
        soundManager.playSelect();
      }

      if (this.isSwimming) {
        // Exit seamlessly ONLY via the lower-east shore (below the lakeside bench)
        const exitLowerEast =
          this.playerPos.x >= 8.95 &&
          this.playerPos.z >= 49.0 &&
          this.playerPos.z <= 57.5 &&
          worldDirX > 0.1;

        if (exitLowerEast) {
          this.isSwimming = false;
          if (this.playerRig) this.playerRig.isSwimming = false;
          this.playerPos.x = 10.65;
          this.playerPos.y = getTerrainHeight(this.playerPos.x, this.playerPos.z);
          soundManager.playSelect();
        } else {
          // Keep player inside the full pond water; blocked at North/South/West/upper-East banks
          this.playerPos.x = THREE.MathUtils.clamp(this.playerPos.x, 2.8, 9.0);
          this.playerPos.z = THREE.MathUtils.clamp(this.playerPos.z, 43.2, 57.0);
          this.playerPos.y = WATER_LEVEL;
        }
        actualSpeed = Math.hypot(this.playerPos.x - prevX, this.playerPos.z - prevZ) / Math.max(0.001, dt);
      } else {
        const npcList = Array.from(this.npcRigs.values()).map((n) => ({
          x: n.pos.x,
          z: n.pos.z,
          radius: 0.45,
        }));
        const hitWall = this.collisionWorld.resolvePlayerMovement(this.playerPos, 0.42, npcList);
        actualSpeed = Math.hypot(this.playerPos.x - prevX, this.playerPos.z - prevZ) / Math.max(0.001, dt);

        if (hitWall && actualSpeed < 0.4 && this.elapsed - this.lastBumpTime > 0.45) {
          soundManager.playBump();
          this.lastBumpTime = this.elapsed;
        }

        this.playerPos.y = getTerrainHeight(this.playerPos.x, this.playerPos.z);
      }
    } else {
      this.playerSpeed = 0;
    }

    // Track how long Luffy stays stationary in water (ducks calm down after 3s)
    if (this.isSwimming) {
      if (actualSpeed <= 0.35) {
        this.swimIdleTimer += dt;
      } else {
        this.swimIdleTimer = 0;
      }
    } else {
      this.swimIdleTimer = 0;
    }

    // Update GameState for HUD / modals
    const tile = worldToTile(this.playerPos.x, this.playerPos.z);
    this.state.player.x = tile.x;
    this.state.player.y = tile.y;
    this.state.player.isMoving = actualSpeed > 0.35;
    this.state.player.isSprinting = isSprinting;
    this.state.player.direction = yawToDirection(this.playerYaw);

    // Surface-aware procedural footsteps synced to stride
    if (actualSpeed > 0.45 && !this.playerRig?.isSitting) {
      this.footstepAccum += actualSpeed * dt;
      if (this.footstepAccum >= 1.55) {
        this.footstepAccum = 0;
        const cell = tileMap.grid[tile.y]?.[tile.x];
        const surface =
          cell?.type === 'stairs'
            ? 'stairs'
            : cell?.type === 'path'
              ? 'path'
              : Math.hypot(this.playerPos.x - 6.0, this.playerPos.z - 50.0) < 10.2
                ? 'water'
                : 'grass';
        soundManager.playFootstep(surface);
      }
    } else {
      this.footstepAccum = 0.9;
    }

    // Compute nearby interactive prompt (building doors, NPCs, benches, signs, TV, fountain, football)
    let nextPrompt: string | null = null;
    if (!this.isModalActive && !this.isDialogueActive && !this.isSwimming) {
      const dir = this.state.player.direction;
      let frontX = tile.x;
      let frontY = tile.y;
      if (dir === 'down') frontY += 1;
      else if (dir === 'up') frontY -= 1;
      else if (dir === 'left') frontX -= 1;
      else if (dir === 'right') frontX += 1;

      const standingDoor = tileMap.getTriggerAt(tile.x, tile.y);
      const stepTrigger = standingDoor || tileMap.getTriggerAt(frontX, frontY);
      let nearNpc: Entity | null = tileMap.getNpcAt(frontX, frontY);
      if (!nearNpc) {
        let bestDist = 2.2;
        for (const entry of this.npcRigs.values()) {
          const d = Math.hypot(entry.pos.x - this.playerPos.x, entry.pos.z - this.playerPos.z);
          if (d < bestDist) {
            bestDist = d;
            nearNpc = entry.npc;
          }
        }
      }

      if (standingDoor && standingDoor.targetModal && standingDoor.type !== 'tv') {
        nextPrompt = `Press [ENTER / SPACE] to enter ${standingDoor.name}`;
      } else if (nearNpc) {
        nextPrompt = `Press [ENTER / SPACE] to talk to ${nearNpc.name}`;
      } else if (stepTrigger) {
        if (stepTrigger.targetModal && stepTrigger.type !== 'tv') {
          nextPrompt = `Press [ENTER / SPACE] to enter ${stepTrigger.name}`;
        } else if (stepTrigger.type === 'bench') {
          nextPrompt = `Press [ENTER / SPACE] to sit on ${stepTrigger.name}`;
        } else if (stepTrigger.type === 'tv') {
          nextPrompt = `Press [ENTER / SPACE] to switch ${stepTrigger.name}`;
        } else {
          nextPrompt = `Press [ENTER / SPACE] to inspect ${stepTrigger.name}`;
        }
      } else if (Math.hypot(this.playerPos.x - this.ballPos.x, this.playerPos.z - this.ballPos.z) <= 2.4) {
        nextPrompt = `Press [ENTER / SPACE] to kick Football`;
      }
    }
    if (nextPrompt !== this.lastPromptText) {
      this.lastPromptText = nextPrompt;
      this.onNearbyPrompt?.(nextPrompt);
    }

    // Tall grass particle check (wild encounters removed)
    const cell = tileMap.grid[tile.y]?.[tile.x];
    const inTallGrass = cell?.type === 'tallgrass';

    // 2. Update Player & NPC Procedural Rigs (with lively NPC idle activities & gentle patrol)
    this.playerRig?.updateLocomotion(dt, this.playerPos, this.playerYaw, actualSpeed, targetMaxSpeed);
    let npcIdx = 0;
    for (const entry of this.npcRigs.values()) {
      const baseWp = tileToWorld(entry.npc.x, entry.npc.y);
      let npcSpeed = 0;
      if (entry.npc.spriteType !== 'pet' && entry.npc.spriteType !== 'sasuke' && !this.isDialogueActive) {
        // Gentle local stroll/activity around each NPC's station
        const t = this.elapsed * 0.55 + npcIdx * 1.7;
        const cycle = t % 8.0;
        if (cycle < 3.0) {
          const targetX = baseWp.x + Math.sin(npcIdx * 2.1 + Math.floor(t / 8) * 1.3) * 0.85;
          const targetZ = baseWp.z + Math.cos(npcIdx * 1.9 + Math.floor(t / 8) * 1.3) * 0.65;
          const dx = targetX - entry.pos.x;
          const dz = targetZ - entry.pos.z;
          const dist = Math.hypot(dx, dz);
          if (dist > 0.08) {
            const step = Math.min(dist, 1.35 * dt);
            entry.pos.x += (dx / dist) * step;
            entry.pos.z += (dz / dist) * step;
            this.collisionWorld.resolvePlayerMovement(entry.pos, 0.42);
            entry.yaw = Math.atan2(dx, dz);
            npcSpeed = 1.35;
          }
        }
      }
      entry.rig.updateLocomotion(dt, entry.pos, entry.yaw, npcSpeed, 4.4, npcIdx);
      npcIdx++;
    }

    // 3. Football Physics & Responsive Dribble / Bump-Kick
    if (this.kickCooldown > 0) this.kickCooldown -= dt;
    const distBall = Math.hypot(this.playerPos.x - this.ballPos.x, this.playerPos.z - this.ballPos.z);
    if (distBall < 0.70 && actualSpeed > 0.35 && this.kickCooldown <= 0) {
      this.kickCooldown = 0.16;
      const cx = (this.ballPos.x - this.playerPos.x) / (distBall || 1);
      const cz = (this.ballPos.z - this.playerPos.z) / (distBall || 1);
      const fx = Math.sin(this.playerYaw);
      const fz = Math.cos(this.playerYaw);
      // Steer mostly along player's running direction so dribbling feels predictable
      let kx = fx * 0.68 + cx * 0.32;
      let kz = fz * 0.68 + cz * 0.32;
      const kLen = Math.hypot(kx, kz) || 1;
      kx /= kLen;
      kz /= kLen;
      const kickSpeed = isSprinting ? Math.max(7.2, actualSpeed * 1.45) : Math.max(3.6, actualSpeed * 1.15);
      const loft = isSprinting ? 1.7 : 0.35;
      this.ballVel.set(kx * kickSpeed, loft, kz * kickSpeed);
      soundManager.playSelect();
    }
    const ballDist = this.collisionWorld.stepFootball(this.ballPos, this.ballVel, dt, 0.24);
    if (this.goalCooldown > 0) this.goalCooldown -= dt;
    if (this.env) {
      this.env.footballMesh.position.copy(this.ballPos);
      if (ballDist > 0.001) {
        this._tmpAxis.set(this.ballVel.z, 0, -this.ballVel.x).normalize();
        this.env.footballMesh.rotateOnWorldAxis(this._tmpAxis, ballDist / 0.24);
      }
      // Goalpost detection!
      const gb = this.env.goalBox;
      if (
        this.goalCooldown <= 0 &&
        this.ballPos.x >= gb.minX &&
        this.ballPos.x <= gb.maxX &&
        this.ballPos.z >= gb.minZ &&
        this.ballPos.z <= gb.maxZ
      ) {
        this.goalCooldown = 3.0;
        this.goalCount += 1;
        this.onGoalChange?.(this.goalCount);
        recordGoalScored();
        this.env.triggerGoalNetRipple(this.ballPos.x, this.ballPos.y, 1.35);
        this.ballVel.set(0, 0, 0);
        soundManager.playFanfare();
        try {
          confetti({ particleCount: 55, spread: 70, origin: { y: 0.65 } });
        } catch {
          // ignore confetti errors in headless env
        }
        this.onWildEncounter?.(`⚽ GOOOAL! Score: ${this.goalCount}!`);
        setTimeout(() => {
          this.ballPos.set(8.5 * TILE_SIZE_3D, 0.24, 6.5 * TILE_SIZE_3D);
          this.ballVel.set(0, 0, 0);
        }, 1600);
      }
      this.env.updateGoalNet(dt, this.elapsed, this.ballPos, this.ballVel);
    }

    // Update lightweight roaming Pokemon + sleeping Snorlax
    this.roamingPokemon.update(dt, this.elapsed, this.playerPos, this.collisionWorld);

    // 4. Environment Animations (Sky, Foliage SSS wind, Water flow, Swimming Ducks, Jumbotron TV, Particles)
    if (this.env) {
      this.env.skyUniforms.uTime.value = this.elapsed;
      this.env.grassMaterial.userData.uTime.value = this.elapsed;
      this.env.leafMaterial.userData.uTime.value = this.elapsed;

      this.env.waterNormalTex.offset.x = (this.elapsed * 0.035) % 1;
      this.env.waterNormalTex.offset.y = (this.elapsed * 0.022) % 1;

      // Swimming Psyducks & Squirtle (start fleeing when player moves nearby; resume natural swim after 3s stationary in water)
      const activeSwimmer = this.isSwimming && this.swimIdleTimer < 3.0;
      if (this.wasActiveSwimmer && !activeSwimmer) {
        // Player has been still in the water for 3s: retarget ducks away from corners back into the pond
        for (const d of this.env.ducks) {
          d.targetX = THREE.MathUtils.clamp(this.playerPos.x + (Math.random() - 0.5) * 4.5, 3.2, 8.6);
          d.targetZ = THREE.MathUtils.clamp(this.playerPos.z + (Math.random() - 0.5) * 5.0, 44.0, 56.0);
        }
      }
      this.wasActiveSwimmer = activeSwimmer;

      for (const d of this.env.ducks) {
        const playerDist = Math.hypot(d.x - this.playerPos.x, d.z - this.playerPos.z);
        if (this.isSwimming && playerDist < 3.2 && actualSpeed > 0.35) {
          soundManager.playPokemonCry(d.variant === 'yellow' ? 'psyduck' : 'squirtle');
        }
        const shouldFlee = (activeSwimmer && playerDist < 12.5) || (!this.isSwimming && playerDist < 4.5 && actualSpeed > 0.35);
        let moveSpeed = Math.max(d.speed, 1.15);

        if (shouldFlee) {
          moveSpeed = playerDist < 5.5 ? Math.max(d.speed * 5.0, 5.2) : Math.max(d.speed * 4.2, 4.2);
          const safeDist = Math.max(0.05, playerDist);
          const awayX = (d.x - this.playerPos.x) / safeDist;
          const awayZ = (d.z - this.playerPos.z) / safeDist;
          // Add slight tangential drift so ducks don't get stuck in pond corners
          const tanX = -awayZ * 0.45;
          const tanZ = awayX * 0.45;
          d.targetX = THREE.MathUtils.clamp(d.x + (awayX + tanX) * 4.5, 2.8, 9.0);
          d.targetZ = THREE.MathUtils.clamp(d.z + (awayZ + tanZ) * 4.5, 43.2, 57.0);
        }

        const dx = d.targetX - d.x;
        const dz = d.targetZ - d.z;
        const dist = Math.hypot(dx, dz);
        if (dist < 0.4 && !shouldFlee) {
          d.targetX = 2.8 + Math.random() * 6.0;
          d.targetZ = 43.5 + Math.random() * 13.0;
        } else if (dist > 0.05) {
          d.x = THREE.MathUtils.clamp(d.x + (dx / dist) * moveSpeed * dt, 2.8, 9.0);
          d.z = THREE.MathUtils.clamp(d.z + (dz / dist) * moveSpeed * dt, 43.2, 57.0);
          const targetAngle = Math.atan2(-dz, dx);
          d.group.rotation.y = targetAngle;
        }
        // Keep fleeing ducks separated so they never overlap in corners
        for (const other of this.env.ducks) {
          if (other === d) continue;
          const ox = d.x - other.x;
          const oz = d.z - other.z;
          const od = Math.hypot(ox, oz);
          if (od < 0.75 && od > 0.001) {
            const push = (0.75 - od) * 0.5;
            d.x = THREE.MathUtils.clamp(d.x + (ox / od) * push, 2.8, 9.0);
            d.z = THREE.MathUtils.clamp(d.z + (oz / od) * push, 43.2, 57.0);
          }
        }
        d.group.position.set(d.x, WATER_LEVEL + 0.04 + Math.sin(this.elapsed * 3.2 + d.phase) * 0.015, d.z);
        const rScale = 1 + ((this.elapsed * (shouldFlee ? 2.0 : 0.9) + d.phase) % 1.4);
        d.rippleMesh.scale.setScalar(rScale);
      }

      // Mega Jumbotron TV auto-cycle every 6s
      this.tvTimer += dt;
      if (this.tvTimer >= 6.0) {
        this.tvTimer = 0;
        this.tvIndex = (this.tvIndex + 1) % this.showcaseProjects.length;
        this.env.updateTVScreen(this.showcaseProjects[this.tvIndex]);
      }

      // Distance-cull planar water reflector when far from the South-West pond
      if (this.env.waterReflector) {
        const distPond = Math.hypot(this.playerPos.x - 6.0, this.playerPos.z - 50.0);
        this.env.waterReflector.visible =
          this.graphicsSettings.enableWaterReflections &&
          this.graphicsSettings.quality !== 'low' &&
          distPond < 28;
      }

      this.env.updateParticles(dt, this.elapsed, this.playerPos, actualSpeed > 0.4, Boolean(inTallGrass));
    }

    // 5. Camera Update
    if (this.camera) {
      this.cameraController.update(this.camera, this.playerPos, this.collisionWorld, dt);
    }
  }

  private render() {
    if (this.post && this.post.isActive()) {
      this.post.render();
    } else if (this.renderer && this.scene && this.camera) {
      this.renderer.render(this.scene, this.camera);
    }
  }
}
