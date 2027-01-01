import * as THREE from 'three';
import { TILE_SIZE_3D } from './constants';
import {
  createRoofTileTextures,
  createSignTexture,
  createBrickTextures,
  createSteelPanelTextures,
  createVineTexture,
  PBRTextureSet,
} from './ProceduralTextures';

export function createBeveledBox(w: number, h: number, d: number, bevel = 0.04, segs = 2): THREE.ExtrudeGeometry {
  const hw = Math.max(0.01, w / 2 - bevel);
  const hh = Math.max(0.01, h / 2 - bevel);
  const shape = new THREE.Shape();
  shape.moveTo(-hw, -hh);
  shape.lineTo(hw, -hh);
  shape.lineTo(hw, hh);
  shape.lineTo(-hw, hh);
  shape.closePath();

  const geom = new THREE.ExtrudeGeometry(shape, {
    depth: Math.max(0.01, d - bevel * 2),
    bevelEnabled: true,
    bevelThickness: bevel,
    bevelSize: bevel,
    bevelSegments: segs,
  });
  geom.center();
  return geom;
}

function createGabledRoof(width: number, height: number, depth: number, bevel = 0.05): THREE.ExtrudeGeometry {
  const hd = depth / 2;
  const shape = new THREE.Shape();
  shape.moveTo(-hd, 0);
  shape.lineTo(hd, 0);
  shape.lineTo(0, height);
  shape.closePath();

  const geom = new THREE.ExtrudeGeometry(shape, {
    depth: width,
    bevelEnabled: true,
    bevelThickness: bevel,
    bevelSize: bevel,
    bevelSegments: 2,
  });
  geom.rotateY(Math.PI / 2);
  geom.center();
  return geom;
}

export function buildAllTownBuildings(
  scene: THREE.Scene,
  track: <T extends { dispose: () => void }>(d: T) => T,
  woodTex: PBRTextureSet,
  darkWoodTex: PBRTextureSet,
  metalTex: PBRTextureSet,
  plasterTex: PBRTextureSet
) {
  const roofRedTex = createRoofTileTextures('#a81d1d', 5, 3);
  const roofTealTex = createRoofTileTextures('#0f766e', 5, 3);
  const roofBlueTex = createRoofTileTextures('#0284c7', 5, 3);
  const brickTex = createBrickTextures('#9b422d', '#cbd5e1', 5, 3);
  const houseBrickTex = createBrickTextures('#7c3a2d', '#d6d3d1', 4, 2);
  const steelPanelTex = createSteelPanelTextures('#334155', 5, 2);
  const arcadePanelTex = createSteelPanelTextures('#1e293b', 4, 2);
  const vineTex = track(createVineTexture());
  [roofRedTex, roofTealTex, roofBlueTex, brickTex, houseBrickTex, steelPanelTex, arcadePanelTex].forEach((r) => {
    track(r.map);
    track(r.bumpMap);
    track(r.roughnessMap);
  });

  const gymBrickMat = track(
    new THREE.MeshStandardMaterial({
      map: brickTex.map,
      bumpMap: brickTex.bumpMap,
      bumpScale: 0.06,
      roughnessMap: brickTex.roughnessMap,
      roughness: 0.85,
      metalness: 0.04,
    })
  );
  const houseBrickMat = track(
    new THREE.MeshStandardMaterial({
      map: houseBrickTex.map,
      bumpMap: houseBrickTex.bumpMap,
      bumpScale: 0.05,
      roughnessMap: houseBrickTex.roughnessMap,
      roughness: 0.86,
      metalness: 0.03,
    })
  );
  const labSteelWallMat = track(
    new THREE.MeshStandardMaterial({
      map: steelPanelTex.map,
      bumpMap: steelPanelTex.bumpMap,
      bumpScale: 0.045,
      roughnessMap: steelPanelTex.roughnessMap,
      color: '#cbd5e1',
      roughness: 0.42,
      metalness: 0.65,
    })
  );
  const arcadeSteelWallMat = track(
    new THREE.MeshStandardMaterial({
      map: arcadePanelTex.map,
      bumpMap: arcadePanelTex.bumpMap,
      bumpScale: 0.045,
      roughnessMap: arcadePanelTex.roughnessMap,
      color: '#94a3b8',
      roughness: 0.38,
      metalness: 0.72,
    })
  );
  const vineMat = track(
    new THREE.MeshStandardMaterial({
      map: vineTex,
      bumpMap: vineTex,
      bumpScale: 0.04,
      alphaTest: 0.42,
      side: THREE.DoubleSide,
      roughness: 0.75,
      metalness: 0.0,
    })
  );
  const vineGeom = track(new THREE.PlaneGeometry(0.95, 2.4));

  const addVine = (parent: THREE.Group, x: number, y: number, z: number, rotY = 0, scaleY = 1.0) => {
    const v = new THREE.Mesh(vineGeom, vineMat);
    v.position.set(x, y, z);
    v.rotation.y = rotY;
    v.scale.set(1, scaleY, 1);
    v.castShadow = true;
    parent.add(v);
  };

  const warmPlasterMat = track(
    new THREE.MeshStandardMaterial({
      map: plasterTex.map,
      bumpMap: plasterTex.bumpMap,
      bumpScale: 0.025,
      roughnessMap: plasterTex.roughnessMap,
      color: '#f8efe0',
      roughness: 0.84,
    })
  );
  const coolPlasterMat = track(
    new THREE.MeshStandardMaterial({
      map: plasterTex.map,
      bumpMap: plasterTex.bumpMap,
      bumpScale: 0.02,
      roughnessMap: plasterTex.roughnessMap,
      color: '#eef2f6',
      roughness: 0.78,
    })
  );
  const stoneMat = track(
    new THREE.MeshStandardMaterial({
      map: plasterTex.map,
      bumpMap: plasterTex.bumpMap,
      bumpScale: 0.04,
      color: '#8a94a0',
      roughness: 0.88,
    })
  );
  const darkStoneMat = track(
    new THREE.MeshStandardMaterial({
      map: plasterTex.map,
      bumpMap: plasterTex.bumpMap,
      bumpScale: 0.04,
      color: '#475569',
      roughness: 0.85,
    })
  );
  const timberMat = track(
    new THREE.MeshStandardMaterial({
      map: woodTex.map,
      bumpMap: woodTex.bumpMap,
      bumpScale: 0.025,
      roughnessMap: woodTex.roughnessMap,
      color: '#9a5b2e',
      roughness: 0.72,
    })
  );
  const darkTimberMat = track(
    new THREE.MeshStandardMaterial({
      map: darkWoodTex.map,
      bumpMap: darkWoodTex.bumpMap,
      roughnessMap: darkWoodTex.roughnessMap,
      color: '#3f2616',
      roughness: 0.65,
    })
  );
  const steelMat = track(
    new THREE.MeshStandardMaterial({
      map: metalTex.map,
      bumpMap: metalTex.bumpMap,
      roughnessMap: metalTex.roughnessMap,
      color: '#64748b',
      metalness: 0.78,
      roughness: 0.32,
    })
  );
  const darkSteelMat = track(
    new THREE.MeshStandardMaterial({
      map: metalTex.map,
      roughnessMap: metalTex.roughnessMap,
      color: '#1e293b',
      metalness: 0.82,
      roughness: 0.28,
    })
  );
  const goldMat = track(
    new THREE.MeshStandardMaterial({
      color: '#eab308',
      metalness: 0.88,
      roughness: 0.22,
    })
  );
  const warmWindowMat = track(
    new THREE.MeshStandardMaterial({
      color: '#fde68a',
      emissive: '#f59e0b',
      emissiveIntensity: 0.38,
      roughness: 0.14,
      metalness: 0.25,
    })
  );
  const glassBayMat = track(
    new THREE.MeshStandardMaterial({
      color: '#bae6fd',
      emissive: '#0ea5e9',
      emissiveIntensity: 0.24,
      roughness: 0.08,
      metalness: 0.35,
      transparent: true,
      opacity: 0.72,
    })
  );
  const neonPurpleMat = track(
    new THREE.MeshStandardMaterial({
      color: '#e879f9',
      emissive: '#c026d3',
      emissiveIntensity: 0.85,
      roughness: 0.2,
    })
  );
  const neonCyanMat = track(
    new THREE.MeshStandardMaterial({
      color: '#38bdf8',
      emissive: '#0284c7',
      emissiveIntensity: 0.8,
      roughness: 0.2,
    })
  );

  const addWindow = (
    parent: THREE.Group,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    glassMat: THREE.Material,
    withShutters = false,
    rotY = 0
  ) => {
    const wg = new THREE.Group();
    const frame = new THREE.Mesh(track(createBeveledBox(w + 0.2, h + 0.2, 0.16, 0.02, 1)), darkTimberMat);
    frame.castShadow = true;
    const glass = new THREE.Mesh(track(new THREE.BoxGeometry(w, h, 0.18)), glassMat);
    glass.position.set(0, 0, 0.01);
    const vMullion = new THREE.Mesh(track(new THREE.BoxGeometry(0.055, h, 0.20)), darkTimberMat);
    vMullion.position.set(0, 0, 0.02);
    const hMullion = new THREE.Mesh(track(new THREE.BoxGeometry(w, 0.055, 0.20)), darkTimberMat);
    hMullion.position.set(0, 0, 0.02);
    const sill = new THREE.Mesh(track(createBeveledBox(w + 0.32, 0.11, 0.28, 0.02, 1)), stoneMat);
    sill.position.set(0, -h / 2 - 0.08, 0.07);
    sill.castShadow = true;
    wg.add(frame, glass, vMullion, hMullion, sill);

    if (withShutters) {
      const shutterGeom = track(createBeveledBox(0.32, h + 0.06, 0.08, 0.015, 1));
      const sL = new THREE.Mesh(shutterGeom, timberMat);
      sL.position.set(-w / 2 - 0.24, 0, 0.05);
      const sR = new THREE.Mesh(shutterGeom, timberMat);
      sR.position.set(w / 2 + 0.24, 0, 0.05);
      sL.castShadow = true;
      sR.castShadow = true;
      wg.add(sL, sR);
    }

    wg.position.set(x, y, z);
    wg.rotation.y = rotY;
    parent.add(wg);
  };

  const addWelcomeMat = (parent: THREE.Group, x: number, z: number, colorHex: string, stepY = 0.04) => {
    const step = new THREE.Mesh(track(createBeveledBox(2.2, 0.08, 0.95, 0.02, 1)), stoneMat);
    step.position.set(x, stepY, z);
    step.receiveShadow = true;
    const mat = new THREE.Mesh(
      track(createBeveledBox(1.65, 0.03, 0.68, 0.01, 1)),
      track(new THREE.MeshStandardMaterial({ color: colorHex, roughness: 0.88, metalness: 0.02 }))
    );
    mat.position.set(x, stepY + 0.05, z + 0.04);
    mat.receiveShadow = true;
    parent.add(step, mat);
  };

  const addDoor = (
    parent: THREE.Group,
    x: number,
    baseY: number,
    z: number,
    w: number,
    h: number,
    style: 'wood' | 'glass' | 'arcade' | 'gym'
  ) => {
    const dg = new THREE.Group();
    const frameMat = style === 'wood' ? darkTimberMat : style === 'gym' ? stoneMat : darkSteelMat;
    const handleMat = style === 'wood' || style === 'gym' ? goldMat : steelMat;

    // Outer door casing (left jamb, right jamb, top lintel)
    const jambW = 0.13;
    const jambL = new THREE.Mesh(track(createBeveledBox(jambW, h + 0.06, 0.22, 0.02, 1)), frameMat);
    jambL.position.set(-w / 2 - jambW / 2 + 0.02, h / 2, 0.02);
    const jambR = new THREE.Mesh(track(createBeveledBox(jambW, h + 0.06, 0.22, 0.02, 1)), frameMat);
    jambR.position.set(w / 2 + jambW / 2 - 0.02, h / 2, 0.02);
    const lintel = new THREE.Mesh(track(createBeveledBox(w + jambW * 2 + 0.08, 0.16, 0.26, 0.02, 1)), frameMat);
    lintel.position.set(0, h + 0.06, 0.03);
    jambL.castShadow = true;
    jambR.castShadow = true;
    lintel.castShadow = true;
    dg.add(jambL, jambR, lintel);

    if (style === 'wood') {
      // Residential wood door with upper glass window & brass knob
      const leaf = new THREE.Mesh(track(createBeveledBox(w, h, 0.12, 0.02, 1)), timberMat);
      leaf.position.set(0, h / 2, 0);
      const upperPane = new THREE.Mesh(track(new THREE.BoxGeometry(w * 0.62, h * 0.34, 0.14)), warmWindowMat);
      upperPane.position.set(0, h * 0.68, 0.01);
      const kick = new THREE.Mesh(track(new THREE.BoxGeometry(w * 0.88, 0.18, 0.14)), goldMat);
      kick.position.set(0, 0.11, 0.01);
      const knob = new THREE.Mesh(track(new THREE.SphereGeometry(0.055, 8, 8)), goldMat);
      knob.position.set(w * 0.34, h * 0.46, 0.09);
      dg.add(leaf, upperPane, kick, knob);
    } else {
      // Double commercial/arena doors with center mullion, glass inserts & vertical pull bars
      const leafMat =
        style === 'arcade' ? darkSteelMat : style === 'gym' ? darkTimberMat : darkSteelMat;
      const paneMat =
        style === 'arcade' ? neonPurpleMat : style === 'gym' ? warmWindowMat : glassBayMat;

      const backing = new THREE.Mesh(track(createBeveledBox(w, h, 0.10, 0.02, 1)), leafMat);
      backing.position.set(0, h / 2, -0.01);
      const paneL = new THREE.Mesh(track(new THREE.BoxGeometry(w * 0.38, h * 0.72, 0.12)), paneMat);
      paneL.position.set(-w * 0.24, h * 0.54, 0.01);
      const paneR = new THREE.Mesh(track(new THREE.BoxGeometry(w * 0.38, h * 0.72, 0.12)), paneMat);
      paneR.position.set(w * 0.24, h * 0.54, 0.01);
      const centerBar = new THREE.Mesh(track(new THREE.BoxGeometry(0.07, h, 0.15)), frameMat);
      centerBar.position.set(0, h / 2, 0.02);
      const kick = new THREE.Mesh(track(new THREE.BoxGeometry(w * 0.94, 0.18, 0.14)), handleMat);
      kick.position.set(0, 0.10, 0.02);
      const pullL = new THREE.Mesh(track(new THREE.CylinderGeometry(0.024, 0.024, 0.52, 8)), handleMat);
      pullL.position.set(-0.14, h * 0.48, 0.11);
      const pullR = new THREE.Mesh(track(new THREE.CylinderGeometry(0.024, 0.024, 0.52, 8)), handleMat);
      pullR.position.set(0.14, h * 0.48, 0.11);
      dg.add(backing, paneL, paneR, centerBar, kick, pullL, pullR);
    }

    dg.position.set(x, baseY, z);
    parent.add(dg);
  };

  const addPokeballCrest = (parent: THREE.Group, x: number, y: number, z: number, r = 0.42) => {
    const top = new THREE.Mesh(
      track(new THREE.SphereGeometry(r, 18, 10, 0, Math.PI * 2, 0, Math.PI * 0.5)),
      track(new THREE.MeshStandardMaterial({ color: '#dc2626', roughness: 0.25, metalness: 0.15 }))
    );
    const bot = new THREE.Mesh(
      track(new THREE.SphereGeometry(r, 18, 10, 0, Math.PI * 2, Math.PI * 0.5, Math.PI * 0.5)),
      coolPlasterMat
    );
    const band = new THREE.Mesh(
      track(new THREE.CylinderGeometry(r + 0.015, r + 0.015, r * 0.22, 18)),
      darkSteelMat
    );
    const btn = new THREE.Mesh(track(new THREE.CylinderGeometry(r * 0.28, r * 0.28, r * 0.3, 14)), warmWindowMat);
    btn.rotation.x = Math.PI / 2;
    btn.position.z = r * 0.88;
    const crest = new THREE.Group();
    crest.add(top, bot, band, btn);
    crest.position.set(x, y, z);
    parent.add(crest);
  };

  const signMaterials: THREE.MeshStandardMaterial[] = [];

  const addSignboard = (
    parent: THREE.Group,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    title: string,
    sub: string,
    bg: string,
    fg: string,
    accent: string
  ) => {
    const tex = track(createSignTexture(title, sub, bg, fg, accent));
    const frame = new THREE.Mesh(track(createBeveledBox(w + 0.14, h + 0.14, 0.14, 0.02, 1)), darkSteelMat);
    frame.position.set(x, y, z);
    frame.castShadow = true;
    const boardMat = track(
      new THREE.MeshStandardMaterial({
        map: tex,
        emissiveMap: tex,
        emissive: new THREE.Color('#ffffff'),
        emissiveIntensity: 0.45,
        roughness: 0.35,
        metalness: 0.08,
      })
    );
    signMaterials.push(boardMat);
    const board = new THREE.Mesh(track(new THREE.PlaneGeometry(w, h)), boardMat);
    board.position.set(x, y, z + 0.075);
    parent.add(frame, board);
  };

  // =========================================================================
  // 1. ARITRO'S RESIDENCE (Covered Porch, Timber Framing, Dormer, Chimney)
  // =========================================================================
  {
    const g = new THREE.Group();
    const w = 7.4;
    const d = 5.2;

    // Stone foundation + lower wainscoting
    const plinth = new THREE.Mesh(track(createBeveledBox(w + 0.4, 0.36, d + 0.4, 0.04, 1)), stoneMat);
    plinth.position.y = 0.18;
    plinth.receiveShadow = true;
    const wainscot = new THREE.Mesh(track(createBeveledBox(w + 0.08, 0.95, d + 0.08, 0.04, 1)), darkStoneMat);
    wainscot.position.y = 0.36 + 0.47;
    wainscot.castShadow = true;
    wainscot.receiveShadow = true;
    g.add(plinth, wainscot);

    // Main upper plaster body
    const body = new THREE.Mesh(track(createBeveledBox(w, 2.2, d, 0.06, 2)), warmPlasterMat);
    body.position.y = 0.36 + 0.95 + 1.1;
    body.castShadow = true;
    body.receiveShadow = true;
    g.add(body);

    // Corner timber pilasters & horizontal belt beam
    [
      [-w / 2 + 0.1, -d / 2 + 0.1],
      [w / 2 - 0.1, -d / 2 + 0.1],
      [-w / 2 + 0.1, d / 2 - 0.1],
      [w / 2 - 0.1, d / 2 - 0.1],
    ].forEach(([px, pz]) => {
      const post = new THREE.Mesh(track(createBeveledBox(0.24, 3.15, 0.24, 0.02, 1)), darkTimberMat);
      post.position.set(px, 0.36 + 1.57, pz);
      post.castShadow = true;
      g.add(post);
    });
    const belt = new THREE.Mesh(track(createBeveledBox(w + 0.2, 0.14, d + 0.2, 0.02, 1)), darkTimberMat);
    belt.position.y = 0.36 + 3.08;
    g.add(belt);

    // Pitched tiled roof + rafter tails + dormer window
    const roofMat = track(
      new THREE.MeshStandardMaterial({
        map: roofRedTex.map,
        bumpMap: roofRedTex.bumpMap,
        bumpScale: 0.05,
        roughnessMap: roofRedTex.roughnessMap,
        roughness: 0.62,
      })
    );
    const roof = new THREE.Mesh(track(createGabledRoof(w + 1.0, 2.0, d + 1.2, 0.06)), roofMat);
    roof.position.y = 0.36 + 3.15 + 1.0;
    roof.castShadow = true;
    roof.receiveShadow = true;
    g.add(roof);

    // Roof dormer
    const dormerBody = new THREE.Mesh(track(createBeveledBox(1.5, 1.0, 1.2, 0.03, 1)), warmPlasterMat);
    dormerBody.position.set(-1.3, 4.35, 1.45);
    const dormerRoof = new THREE.Mesh(track(createGabledRoof(1.75, 0.55, 1.45, 0.03)), roofMat);
    dormerRoof.position.set(-1.3, 5.1, 1.45);
    const dormerWin = new THREE.Mesh(track(new THREE.BoxGeometry(0.85, 0.62, 0.12)), warmWindowMat);
    dormerWin.position.set(-1.3, 4.35, 2.02);
    g.add(dormerBody, dormerRoof, dormerWin);

    // Brick chimney with stone cap
    const chimney = new THREE.Mesh(track(createBeveledBox(0.76, 2.2, 0.76, 0.04, 1)), houseBrickMat);
    chimney.position.set(2.1, 4.5, -1.0);
    chimney.castShadow = true;
    const chimCap = new THREE.Mesh(track(createBeveledBox(0.92, 0.14, 0.92, 0.03, 1)), darkStoneMat);
    chimCap.position.set(2.1, 5.65, -1.0);
    g.add(chimney, chimCap);

    // Covered Front Veranda Porch + Columns + Railing + Door (at x=+1.0)
    const porchDeck = new THREE.Mesh(track(createBeveledBox(w + 0.2, 0.28, 1.35, 0.03, 1)), timberMat);
    porchDeck.position.set(0, 0.14, d / 2 + 0.62);
    porchDeck.receiveShadow = true;
    const porchRoof = new THREE.Mesh(track(createBeveledBox(w + 0.4, 0.18, 1.5, 0.03, 1)), roofMat);
    porchRoof.position.set(0, 2.65, d / 2 + 0.65);
    porchRoof.castShadow = true;
    g.add(porchDeck, porchRoof);

    [-3.3, -0.3, 2.3, 3.3].forEach((cx) => {
      const col = new THREE.Mesh(track(createBeveledBox(0.16, 2.4, 0.16, 0.02, 1)), darkTimberMat);
      col.position.set(cx, 1.45, d / 2 + 1.18);
      col.castShadow = true;
      g.add(col);
    });
    const rail = new THREE.Mesh(track(createBeveledBox(3.1, 0.12, 0.12, 0.02, 1)), darkTimberMat);
    rail.position.set(-1.8, 1.05, d / 2 + 1.18);
    g.add(rail);

    addDoor(g, 1.0, 0.28, d / 2 + 0.02, 1.25, 2.1, 'wood');

    addWindow(g, -1.7, 1.85, d / 2 + 0.02, 1.35, 1.05, warmWindowMat, true);
    addWindow(g, -1.7, 1.85, -d / 2 - 0.02, 1.35, 1.05, warmWindowMat, true, Math.PI);
    addWindow(g, 1.7, 1.85, -d / 2 - 0.02, 1.35, 1.05, warmWindowMat, true, Math.PI);
    addWindow(g, -w / 2 - 0.02, 1.85, 0, 1.35, 1.05, warmWindowMat, false, -Math.PI / 2);
    addWindow(g, w / 2 + 0.02, 1.85, 0, 1.35, 1.05, warmWindowMat, false, Math.PI / 2);
    // Climbing ivy on porch posts & side wall + window flowerbox
    addVine(g, -3.3, 1.45, d / 2 + 1.28, 0, 0.95);
    addVine(g, w / 2 + 0.08, 1.5, 1.4, Math.PI / 2, 1.0);
    const flowerBox = new THREE.Mesh(track(createBeveledBox(1.4, 0.24, 0.3, 0.02, 1)), timberMat);
    flowerBox.position.set(-1.7, 1.2, d / 2 + 0.18);
    g.add(flowerBox);
    addWelcomeMat(g, 1.5, d / 2 + 0.55, '#b91c1c', 0.05);
    addSignboard(g, -1.6, 3.05, d / 2 + 0.14, 2.8, 0.65, "ARITRO'S HOUSE", 'SILICONSYNC • STUDIO', '#451a03', '#fef3c7', '#f59e0b');

    g.position.set(3.0 * TILE_SIZE_3D, 0, 3.5 * TILE_SIZE_3D);
    scene.add(g);
  }

  // =========================================================================
  // 2. ARITRO'S AI RESEARCH LAB (Glass Curtain Wall, Server Racks, Solar Array)
  // =========================================================================
  let radarDish: THREE.Group | null = null;
  {
    const g = new THREE.Group();
    const w = 9.4;
    const d = 5.4;
    const plinth = new THREE.Mesh(track(createBeveledBox(w + 0.5, 0.36, d + 0.5, 0.04, 1)), darkStoneMat);
    plinth.position.y = 0.18;
    plinth.receiveShadow = true;
    g.add(plinth);

    const body = new THREE.Mesh(track(createBeveledBox(w, 3.4, d, 0.06, 2)), labSteelWallMat);
    body.position.y = 0.36 + 1.7;
    body.castShadow = true;
    body.receiveShadow = true;
    g.add(body);

    // Rooftop HVAC vent unit for industrial lab realism
    const hvac = new THREE.Mesh(track(createBeveledBox(1.3, 0.55, 1.0, 0.03, 1)), steelMat);
    hvac.position.set(-2.9, 4.35, -1.4);
    hvac.castShadow = true;
    g.add(hvac);

    // Interior glowing server racks visible behind glass curtain wall
    const interior = new THREE.Mesh(track(new THREE.BoxGeometry(w - 1.2, 2.4, 0.4)), darkSteelMat);
    interior.position.set(0, 1.8, d / 2 - 0.35);
    g.add(interior);
    [-3.2, -2.0, 2.0, 3.2].forEach((rx) => {
      const led = new THREE.Mesh(track(new THREE.BoxGeometry(0.18, 1.6, 0.1)), neonCyanMat);
      led.position.set(rx, 1.8, d / 2 - 0.12);
      g.add(led);
    });

    // Steel structural fins along facade
    [-4.2, -1.3, 1.3, 4.2].forEach((fx) => {
      const fin = new THREE.Mesh(track(createBeveledBox(0.24, 3.45, 0.35, 0.02, 1)), darkSteelMat);
      fin.position.set(fx, 0.36 + 1.72, d / 2 + 0.06);
      fin.castShadow = true;
      g.add(fin);
    });

    const labRoofMat = track(
      new THREE.MeshStandardMaterial({
        map: roofTealTex.map,
        bumpMap: roofTealTex.bumpMap,
        bumpScale: 0.03,
        roughness: 0.45,
        metalness: 0.25,
      })
    );
    const roof = new THREE.Mesh(track(createBeveledBox(w + 0.8, 0.42, d + 0.8, 0.06, 2)), labRoofMat);
    roof.position.y = 0.36 + 3.4 + 0.21;
    roof.castShadow = true;
    g.add(roof);

    // Clerestory + Solar Panels + Radar Dish
    const monitor = new THREE.Mesh(track(createBeveledBox(4.8, 0.85, 2.4, 0.05, 2)), steelMat);
    monitor.position.y = 4.6;
    monitor.castShadow = true;
    g.add(monitor);

    const solarMat = track(new THREE.MeshStandardMaterial({ color: '#0f172a', metalness: 0.8, roughness: 0.18 }));
    [-3.4, 3.4].forEach((sx) => {
      const panel = new THREE.Mesh(track(createBeveledBox(1.5, 0.08, 1.2, 0.02, 1)), solarMat);
      panel.position.set(sx, 4.45, 0);
      panel.rotation.x = 0.35;
      panel.castShadow = true;
      g.add(panel);
    });

    const dishPole = new THREE.Mesh(track(new THREE.CylinderGeometry(0.08, 0.1, 1.1, 10)), steelMat);
    dishPole.position.set(3.2, 4.6, -1.3);
    radarDish = new THREE.Group();
    const dish = new THREE.Mesh(track(new THREE.SphereGeometry(0.65, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.4)), steelMat);
    dish.rotation.x = 0.65;
    radarDish.add(dish);
    radarDish.position.set(3.2, 5.2, -1.3);
    g.add(dishPole, radarDish);

    addDoor(g, 0, 0.36, d / 2 + 0.02, 1.9, 2.3, 'glass');
    const canopy = new THREE.Mesh(track(createBeveledBox(3.0, 0.18, 1.3, 0.03, 1)), darkSteelMat);
    canopy.position.set(0, 2.85, d / 2 + 0.58);
    canopy.castShadow = true;
    g.add(canopy);

    addWindow(g, -2.75, 2.0, d / 2 + 0.04, 2.2, 1.35, glassBayMat);
    addWindow(g, 2.75, 2.0, d / 2 + 0.04, 2.2, 1.35, glassBayMat);
    addWindow(g, -w / 2 - 0.04, 2.0, 0, 2.2, 1.35, glassBayMat, false, -Math.PI / 2);
    addWindow(g, w / 2 + 0.04, 2.0, 0, 2.2, 1.35, glassBayMat, false, Math.PI / 2);
    addWelcomeMat(g, 0, d / 2 + 0.55, '#0f766e', 0.05);
    addSignboard(g, 0, 3.55, d / 2 + 0.36, 4.6, 0.72, 'AI RESEARCH LAB', 'LANGGRAPH • GEMINI • TRAINER CARD', '#042f2e', '#f0fdfa', '#2dd4bf');

    g.position.set(22.5 * TILE_SIZE_3D, 0, 4.5 * TILE_SIZE_3D);
    scene.add(g);
  }

  // =========================================================================
  // 3. INNOVATION POKÉDEX CENTER (Curved Atrium, Ribbed Crimson Dome, Pokéball Crest)
  // =========================================================================
  {
    const gCenter = new THREE.Group();
    const cw = 7.6;
    const cd = 5.4;
    const plinth = new THREE.Mesh(track(createBeveledBox(cw + 0.5, 0.36, cd + 0.5, 0.04, 1)), darkStoneMat);
    plinth.position.y = 0.18;
    plinth.receiveShadow = true;
    gCenter.add(plinth);

    const body = new THREE.Mesh(track(createBeveledBox(cw, 3.1, cd, 0.1, 2)), coolPlasterMat);
    body.position.y = 0.36 + 1.55;
    body.castShadow = true;
    body.receiveShadow = true;
    gCenter.add(body);

    const domeMat = track(
      new THREE.MeshStandardMaterial({
        map: roofRedTex.map,
        bumpMap: roofRedTex.bumpMap,
        bumpScale: 0.03,
        color: '#dc2626',
        roughness: 0.35,
        metalness: 0.18,
      })
    );
    const roofBase = new THREE.Mesh(track(createBeveledBox(cw + 0.7, 0.44, cd + 0.7, 0.08, 2)), domeMat);
    roofBase.position.y = 0.36 + 3.1 + 0.22;
    roofBase.castShadow = true;
    const dome = new THREE.Mesh(track(new THREE.SphereGeometry(2.6, 24, 14, 0, Math.PI * 2, 0, Math.PI * 0.46)), domeMat);
    dome.scale.set(1.22, 0.58, 0.92);
    dome.position.y = 0.36 + 3.3;
    dome.castShadow = true;
    gCenter.add(roofBase, dome);

    // Projecting curved entry vestibule at x=+1.0
    const vestibule = new THREE.Mesh(track(createBeveledBox(2.4, 2.55, 0.85, 0.06, 2)), coolPlasterMat);
    vestibule.position.set(1.0, 0.36 + 1.27, cd / 2 + 0.32);
    vestibule.castShadow = true;
    gCenter.add(vestibule);
    addDoor(gCenter, 1.0, 0.36, cd / 2 + 0.72, 1.6, 2.15, 'glass');

    addWindow(gCenter, -1.8, 1.9, cd / 2 + 0.02, 2.2, 1.25, glassBayMat);
    addWindow(gCenter, -cw / 2 - 0.02, 1.9, 0, 2.0, 1.25, glassBayMat, false, -Math.PI / 2);
    addWindow(gCenter, cw / 2 + 0.02, 1.9, 0, 2.0, 1.25, glassBayMat, false, Math.PI / 2);
    addWelcomeMat(gCenter, 1.0, cd / 2 + 1.12, '#be123c', 0.05);
    addPokeballCrest(gCenter, 0, 4.45, cd / 2 + 0.42, 0.48);
    addSignboard(gCenter, 0, 3.4, cd / 2 + 0.44, 4.2, 0.7, 'POKÉDEX CENTER', 'PROJECTS • DEMOS • TERMINAL', '#4c0519', '#fff1f2', '#fb7185');

    // Face East (+X) toward Town Square & Giant TV
    gCenter.rotation.y = Math.PI / 2;
    gCenter.position.set(5.5 * TILE_SIZE_3D, 0, 14.0 * TILE_SIZE_3D);
    scene.add(gCenter);
  }

  // =========================================================================
  // 4. SKILL & TECH STACK MART (Flagship Storefront, Striped Awning, Pylon)
  // =========================================================================
  {
    const g = new THREE.Group();
    const w = 7.4;
    const d = 5.4;
    const plinth = new THREE.Mesh(track(createBeveledBox(w + 0.4, 0.34, d + 0.4, 0.04, 1)), darkStoneMat);
    plinth.position.y = 0.17;
    plinth.receiveShadow = true;
    g.add(plinth);

    const body = new THREE.Mesh(track(createBeveledBox(w, 3.0, d, 0.06, 2)), coolPlasterMat);
    body.position.y = 0.34 + 1.5;
    body.castShadow = true;
    body.receiveShadow = true;
    g.add(body);

    const blueRoofMat = track(
      new THREE.MeshStandardMaterial({
        map: roofBlueTex.map,
        bumpMap: roofBlueTex.bumpMap,
        bumpScale: 0.03,
        color: '#0284c7',
        roughness: 0.35,
        metalness: 0.2,
      })
    );
    const roof = new THREE.Mesh(track(createBeveledBox(w + 0.7, 0.65, d + 0.7, 0.08, 2)), blueRoofMat);
    roof.position.y = 0.34 + 3.0 + 0.32;
    roof.castShadow = true;
    g.add(roof);

    // Corner pilasters
    [-w / 2 + 0.15, w / 2 - 0.15].forEach((px) => {
      const pil = new THREE.Mesh(track(createBeveledBox(0.35, 3.05, d + 0.16, 0.03, 1)), stoneMat);
      pil.position.set(px, 0.34 + 1.52, 0);
      pil.castShadow = true;
      g.add(pil);
    });

    addDoor(g, 1.0, 0.34, d / 2 + 0.02, 1.55, 2.15, 'glass');
    const awning = new THREE.Mesh(track(createBeveledBox(w + 0.2, 0.24, 1.05, 0.03, 1)), blueRoofMat);
    awning.position.set(0, 2.6, d / 2 + 0.48);
    awning.castShadow = true;
    g.add(awning);
    // White awning trim ribs for storefront detail
    [-2.8, -1.4, 0, 1.4, 2.8].forEach((ax) => {
      const rib = new THREE.Mesh(track(new THREE.BoxGeometry(0.14, 0.26, 1.07)), coolPlasterMat);
      rib.position.set(ax, 2.6, d / 2 + 0.48);
      g.add(rib);
    });

    addWindow(g, -1.7, 1.65, d / 2 + 0.02, 2.3, 1.35, glassBayMat);
    addWindow(g, -w / 2 - 0.02, 1.65, 0, 2.0, 1.3, glassBayMat, false, -Math.PI / 2);
    addWindow(g, w / 2 + 0.02, 1.65, 0, 2.0, 1.3, glassBayMat, false, Math.PI / 2);
    addWelcomeMat(g, 1.0, d / 2 + 0.55, '#0284c7', 0.05);
    addSignboard(g, 0, 3.55, d / 2 + 0.46, 3.9, 0.68, 'TECH STACK MART', 'SKILLS • BAG • TOOLS', '#0c4a6e', '#f0f9ff', '#38bdf8');

    g.position.set(21.0 * TILE_SIZE_3D, 0, 14.5 * TILE_SIZE_3D);
    scene.add(g);
  }

  // =========================================================================
  // 5. DEVELOPER ARCADE CORNER (Neon Marquee, Stepped Parapet, Cyber Glass)
  // =========================================================================
  {
    const g = new THREE.Group();
    const w = 7.4;
    const d = 5.4;
    const body = new THREE.Mesh(track(createBeveledBox(w, 3.3, d, 0.06, 2)), arcadeSteelWallMat);
    body.position.y = 1.65;
    body.castShadow = true;
    body.receiveShadow = true;
    g.add(body);

    const parapet = new THREE.Mesh(track(createBeveledBox(w + 0.5, 0.55, d + 0.5, 0.08, 2)), darkSteelMat);
    parapet.position.y = 3.55;
    parapet.castShadow = true;
    const neonTrim = new THREE.Mesh(track(new THREE.BoxGeometry(w + 0.58, 0.14, d + 0.58)), neonPurpleMat);
    neonTrim.position.y = 3.35;
    g.add(parapet, neonTrim);

    const marquee = new THREE.Mesh(track(createBeveledBox(3.4, 0.3, 1.1, 0.03, 1)), darkSteelMat);
    marquee.position.set(-1.0, 2.65, d / 2 + 0.5);
    const marqueeNeon = new THREE.Mesh(track(new THREE.BoxGeometry(3.48, 0.1, 1.16)), neonCyanMat);
    marqueeNeon.position.set(-1.0, 2.65, d / 2 + 0.5);
    g.add(marquee, marqueeNeon);
    addDoor(g, -1.0, 0.02, d / 2 + 0.02, 1.55, 2.2, 'arcade');

    addWindow(g, 1.6, 1.75, d / 2 + 0.02, 2.2, 1.3, neonPurpleMat);
    addWindow(g, -w / 2 - 0.02, 1.75, 0, 2.0, 1.25, neonCyanMat, false, -Math.PI / 2);
    addWindow(g, w / 2 + 0.02, 1.75, 0, 2.0, 1.25, neonCyanMat, false, Math.PI / 2);
    addWelcomeMat(g, -1.0, d / 2 + 0.55, '#9333ea', 0.04);
    addSignboard(g, 0, 3.55, d / 2 + 0.42, 4.3, 0.72, 'DEV ARCADE CORNER', 'SNAKE • SPEED TYPING', '#2e1065', '#fae8ff', '#e879f9');

    // Push to extreme East with back toward right border and door facing West toward street
    g.rotation.y = -Math.PI / 2;
    g.position.set(32.5 * TILE_SIZE_3D, 0, 15.0 * TILE_SIZE_3D);
    scene.add(g);
  }

  // =========================================================================
  // 6. SILICON GYM - BMS ARENA (Grand Podium, 6 Columns, Pediment, Floodlights)
  // =========================================================================
  {
    const g = new THREE.Group();
    const w = 9.5;
    const d = 7.4;

    // 2-stepped stone podium
    const step1 = new THREE.Mesh(track(createBeveledBox(w + 1.0, 0.28, d + 1.4, 0.04, 1)), darkStoneMat);
    step1.position.y = 0.14;
    step1.receiveShadow = true;
    const step2 = new THREE.Mesh(track(createBeveledBox(w + 0.5, 0.28, d + 0.8, 0.04, 1)), stoneMat);
    step2.position.y = 0.42;
    step2.receiveShadow = true;
    g.add(step1, step2);

    const body = new THREE.Mesh(track(createBeveledBox(w, 3.85, d, 0.08, 2)), gymBrickMat);
    body.position.y = 0.56 + 1.92;
    body.castShadow = true;
    body.receiveShadow = true;
    g.add(body);

    // Stone cornice trim belt + climbing ivy vines on columns & brick walls
    const cornice = new THREE.Mesh(track(createBeveledBox(w + 0.3, 0.24, d + 0.3, 0.03, 1)), stoneMat);
    cornice.position.y = 0.56 + 3.78;
    cornice.castShadow = true;
    g.add(cornice);
    addVine(g, -4.0, 2.1, d / 2 + 0.66, 0, 1.15);
    addVine(g, 4.0, 2.0, d / 2 + 0.66, 0, 1.05);
    addVine(g, -w / 2 - 0.08, 2.1, -1.6, -Math.PI / 2, 1.2);
    addVine(g, w / 2 + 0.08, 2.0, 1.5, Math.PI / 2, 1.1);

    // 6 Classical Arena Columns
    const colGeom = track(new THREE.CylinderGeometry(0.24, 0.28, 3.8, 16));
    [-4.0, -2.5, -1.2, 1.2, 2.5, 4.0].forEach((cx) => {
      const col = new THREE.Mesh(colGeom, stoneMat);
      col.position.set(cx, 0.56 + 1.9, d / 2 + 0.36);
      col.castShadow = true;
      g.add(col);
    });

    const gymRoofMat = track(new THREE.MeshStandardMaterial({ color: '#b45309', metalness: 0.55, roughness: 0.34 }));
    const roof = new THREE.Mesh(track(createGabledRoof(w + 1.1, 2.0, d + 1.5, 0.06)), gymRoofMat);
    roof.position.y = 0.56 + 3.85 + 1.0;
    roof.castShadow = true;
    g.add(roof);

    // Twin Stadium Floodlight Masts
    [-4.1, 4.1].forEach((lx) => {
      const mast = new THREE.Mesh(track(new THREE.CylinderGeometry(0.08, 0.1, 1.6, 8)), darkSteelMat);
      mast.position.set(lx, 5.2, d / 2 - 0.5);
      const lamp = new THREE.Mesh(track(createBeveledBox(0.75, 0.35, 0.22, 0.02, 1)), warmWindowMat);
      lamp.position.set(lx, 6.0, d / 2 - 0.4);
      lamp.rotation.x = 0.35;
      g.add(mast, lamp);
    });

    addDoor(g, 0, 0.56, d / 2 + 0.02, 2.1, 2.6, 'gym');

    addWindow(g, -w / 2 - 0.02, 2.2, 0, 2.4, 1.4, warmWindowMat, false, -Math.PI / 2);
    addWindow(g, w / 2 + 0.02, 2.2, 0, 2.4, 1.4, warmWindowMat, false, Math.PI / 2);
    addWelcomeMat(g, 0, d / 2 + 0.85, '#b45309', 0.06);
    addPokeballCrest(g, 0, 5.25, d / 2 + 0.78, 0.52);
    addSignboard(g, 0, 4.15, d / 2 + 0.80, 4.9, 0.78, 'SILICON GYM • BMS', '8 BADGES • BOSS BATTLE', '#451a03', '#fef3c7', '#f59e0b');

    // Face North (-Z) toward Town Square and push back 1 tile (y: 23..26)
    g.rotation.y = Math.PI;
    g.position.set(16.5 * TILE_SIZE_3D, 0, 25.0 * TILE_SIZE_3D);
    scene.add(g);
  }

  return { warmWindowMat, glassBayMat, neonPurpleMat, neonCyanMat, signMaterials, radarDish };
}
