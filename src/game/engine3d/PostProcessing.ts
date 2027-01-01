import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { GraphicsSettings } from './constants';

export class PostProcessingPipeline {
  private composer: EffectComposer;
  private renderTarget: THREE.WebGLRenderTarget;
  private bloomPass: UnrealBloomPass;
  private outputPass: OutputPass;
  private bloomEnabled = false;

  constructor(
    renderer: THREE.WebGLRenderer,
    scene: THREE.Scene,
    camera: THREE.PerspectiveCamera,
    width: number,
    height: number,
    settings: GraphicsSettings
  ) {
    this.renderTarget = new THREE.WebGLRenderTarget(width, height, {
      type: THREE.HalfFloatType,
      samples: settings.quality === 'high' ? 4 : 0,
    });

    this.composer = new EffectComposer(renderer, this.renderTarget);
    this.composer.addPass(new RenderPass(scene, camera));

    this.bloomPass = new UnrealBloomPass(
      new THREE.Vector2(width, height),
      0.16,
      0.4,
      0.95
    );
    this.bloomEnabled = settings.enableBloom && settings.quality !== 'low';
    this.bloomPass.enabled = this.bloomEnabled;
    this.composer.addPass(this.bloomPass);

    this.outputPass = new OutputPass();
    this.composer.addPass(this.outputPass);
  }

  public isActive(): boolean {
    return this.bloomEnabled;
  }

  public applySettings(settings: GraphicsSettings) {
    this.bloomEnabled = settings.enableBloom && settings.quality !== 'low';
    this.bloomPass.enabled = this.bloomEnabled;
  }

  public setSize(width: number, height: number) {
    this.composer.setSize(width, height);
  }

  public render() {
    this.composer.render();
  }

  public dispose() {
    this.renderTarget.dispose();
    this.bloomPass.dispose();
    this.outputPass.dispose();
    this.composer.dispose();
  }
}
