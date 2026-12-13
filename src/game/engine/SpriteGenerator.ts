/**
 * Pixel-Perfect Sprite & Tile Canvas Generator
 * Generates authentic GBA FireRed/Emerald style 16x16 / 32x32 pixel art in memory.
 */

export const TILE_SIZE = 32; // Scaled for modern crisp displays (native 16px rendered at 2x)

export class SpriteGenerator {
  private cache: Map<string, HTMLCanvasElement> = new Map();

  private createCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    const ctx = c.getContext('2d')!;
    ctx.imageSmoothingEnabled = false;
    return [c, ctx];
  }

  // --- Rich Stylized HD Tiles ---

  public getGrassTile(): HTMLCanvasElement {
    const key = 'tile_grass_anime';
    if (this.cache.has(key)) return this.cache.get(key)!;

    const [c, ctx] = this.createCanvas(TILE_SIZE, TILE_SIZE);
    // Vibrant Studio Ghibli meadow green
    ctx.fillStyle = '#22c55e';
    ctx.fillRect(0, 0, TILE_SIZE, TILE_SIZE);

    // Soft cel-shaded meadow bands
    ctx.fillStyle = '#16a34a';
    ctx.fillRect(0, 0, TILE_SIZE, 3);
    ctx.fillRect(0, 16, TILE_SIZE, 2);

    // Layered anime grass blade tufts
    const darkBlades = [
      [2, 6], [3, 5], [6, 18], [7, 17], [14, 8], [15, 7],
      [22, 12], [23, 11], [18, 24], [19, 23], [26, 4], [27, 3],
      [10, 26], [11, 25], [28, 22], [29, 21], [4, 12], [12, 14]
    ];
    ctx.fillStyle = '#15803d';
    for (const [x, y] of darkBlades) {
      ctx.fillRect(x, y, 2, 4);
      ctx.fillRect(x + 1, y - 1, 2, 3);
    }

    // Sunlit cel highlights
    const brightBlades = [
      [3, 4], [7, 16], [15, 6], [23, 10], [19, 22], [27, 2],
      [11, 24], [29, 20], [8, 8], [24, 18], [16, 16]
    ];
    ctx.fillStyle = '#86efac';
    for (const [x, y] of brightBlades) {
      ctx.fillRect(x, y, 2, 2);
    }

    // Delicate fallen sakura petals on the meadow
    ctx.fillStyle = '#fbcfe8';
    ctx.fillRect(6, 9, 2, 1);
    ctx.fillRect(21, 21, 2, 1);
    ctx.fillStyle = '#f472b6';
    ctx.fillRect(26, 13, 1, 2);

    this.cache.set(key, c);
    return c;
  }

  public getTallGrassTile(frame: number = 0): HTMLCanvasElement {
    const key = `tile_tallgrass_anime_${frame % 2}`;
    if (this.cache.has(key)) return this.cache.get(key)!;

    const [c, ctx] = this.createCanvas(TILE_SIZE, TILE_SIZE);
    ctx.drawImage(this.getGrassTile(), 0, 0);

    const sway = (frame % 2 === 1) ? 1 : -1;

    // Palette: Vibrant anime wild grass with sakura blossom accents
    const cShadow = '#0f3c1a';
    const cMid    = '#22af4e';
    const cLight  = '#54e082';
    const cMint   = '#bbf7d0';
    const cSakura = '#f9a8d4';

    const drawCluster = (cx: number, baseY: number, heights: number[], swayOffset: number) => {
      ctx.fillStyle = cShadow;
      ctx.beginPath();
      ctx.ellipse(cx, baseY - 1, 8, 3, 0, 0, Math.PI * 2);
      ctx.fill();

      const blades = [
        { ox: -6, oy: -2, h: heights[0], lean: -2 },
        { ox: -3, oy: -1, h: heights[1], lean: -1 },
        { ox: 0, oy: 0, h: heights[2], lean: 0 },
        { ox: 3, oy: -1, h: heights[3], lean: 1 },
        { ox: 6, oy: -2, h: heights[4], lean: 2 },
      ];

      for (const b of blades) {
        const bx = cx + b.ox;
        const by = baseY + b.oy;
        const tx = bx + b.lean * 2 + swayOffset;
        const ty = by - b.h;
        const w = Math.abs(b.ox) <= 3 ? 2 : 1;

        ctx.fillStyle = cShadow;
        ctx.beginPath();
        ctx.moveTo(bx - w, by);
        ctx.lineTo(tx - 1, ty);
        ctx.lineTo(tx + 1, ty);
        ctx.lineTo(bx + w, by);
        ctx.closePath();
        ctx.fill();

        ctx.fillStyle = cMid;
        ctx.beginPath();
        ctx.moveTo(bx - w + 1, by);
        ctx.lineTo(tx, ty);
        ctx.lineTo(bx + w - 1, by);
        ctx.closePath();
        ctx.fill();

        ctx.fillStyle = cLight;
        ctx.fillRect(tx, ty + 1, 1, Math.max(2, Math.floor(b.h * 0.6)));

        ctx.fillStyle = cMint;
        ctx.fillRect(tx, ty, 1, 1);
      }
    };

    drawCluster(7, 15, [7, 10, 13, 11, 8], sway);
    drawCluster(23, 15, [8, 11, 14, 10, 7], -sway);
    drawCluster(9, 31, [9, 13, 16, 12, 8], sway);
    drawCluster(24, 31, [8, 12, 16, 13, 9], -sway);

    ctx.fillStyle = cShadow;
    ctx.fillRect(0, 7, 2, 10);
    ctx.fillRect(TILE_SIZE - 2, 6, 2, 10);
    ctx.fillRect(0, 20, 2, 11);
    ctx.fillRect(TILE_SIZE - 2, 19, 2, 11);

    ctx.fillStyle = cLight;
    ctx.fillRect(0, 8 + sway, 1, 6);
    ctx.fillRect(TILE_SIZE - 1, 7 - sway, 1, 6);
    ctx.fillRect(0, 21 + sway, 1, 7);
    ctx.fillRect(TILE_SIZE - 1, 20 - sway, 1, 7);

    // Drifting pink sakura petals & sunlit dewdrops
    ctx.fillStyle = cSakura;
    if (frame % 2 === 0) {
      ctx.fillRect(15, 8, 2, 2);
      ctx.fillRect(16, 24, 2, 2);
    } else {
      ctx.fillRect(16, 8, 2, 2);
      ctx.fillRect(15, 24, 2, 2);
    }
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(frame % 2 === 0 ? 15 : 16, 8, 1, 1);

    this.cache.set(key, c);
    return c;
  }

  public getPathTile(): HTMLCanvasElement {
    const key = 'tile_path_anime';
    if (this.cache.has(key)) return this.cache.get(key)!;

    const [c, ctx] = this.createCanvas(TILE_SIZE, TILE_SIZE);
    // Warm Japanese anime stone-paved town walkway
    ctx.fillStyle = '#57534e'; // Mortar groove base
    ctx.fillRect(0, 0, TILE_SIZE, TILE_SIZE);

    const stones = [
      { x: 1, y: 1, w: 14, h: 9 },
      { x: 17, y: 1, w: 14, h: 9 },
      { x: 1, y: 11, w: 9, h: 9 },
      { x: 12, y: 11, w: 12, h: 9 },
      { x: 26, y: 11, w: 5, h: 9 },
      { x: 1, y: 21, w: 14, h: 10 },
      { x: 17, y: 21, w: 14, h: 10 },
    ];

    for (const s of stones) {
      // Warm cream-sandstone body
      ctx.fillStyle = '#e7e5e4';
      ctx.fillRect(s.x, s.y, s.w, s.h);

      // Sunlit top/left bevel highlight
      ctx.fillStyle = '#fafaf9';
      ctx.fillRect(s.x, s.y, s.w, 1);
      ctx.fillRect(s.x, s.y, 1, s.h);

      // Soft warm shadow
      ctx.fillStyle = '#a8a29e';
      ctx.fillRect(s.x, s.y + s.h - 1, s.w, 1);
      ctx.fillRect(s.x + s.w - 1, s.y, 1, s.h);

      // Subtle mineral flecks
      ctx.fillStyle = '#d6d3d1';
      ctx.fillRect(s.x + 3, s.y + 3, 2, 2);
      ctx.fillRect(s.x + s.w - 4, s.y + s.h - 4, 2, 2);
    }

    // Tiny fallen sakura petal on stone path
    ctx.fillStyle = '#f9a8d4';
    ctx.fillRect(14, 14, 2, 1);

    this.cache.set(key, c);
    return c;
  }

  public getWaterTile(frame: number = 0): HTMLCanvasElement {
    const key = `tile_water_anime_${frame % 4}`;
    if (this.cache.has(key)) return this.cache.get(key)!;

    const [c, ctx] = this.createCanvas(TILE_SIZE, TILE_SIZE);
    // Makoto Shinkai style vibrant anime azure water
    ctx.fillStyle = '#0284c7';
    ctx.fillRect(0, 0, TILE_SIZE, TILE_SIZE);

    ctx.fillStyle = '#0369a1';
    ctx.fillRect(0, 4, TILE_SIZE, 8);
    ctx.fillRect(0, 20, TILE_SIZE, 8);

    const offset1 = (frame % 4) * 8;
    const offset2 = ((frame + 2) % 4) * 8;

    ctx.fillStyle = '#38bdf8';
    ctx.fillRect((offset1) % TILE_SIZE, 6, 12, 3);
    ctx.fillRect((offset1 + 18) % TILE_SIZE, 10, 10, 2);
    ctx.fillRect((offset2) % TILE_SIZE, 22, 14, 3);
    ctx.fillRect((offset2 + 16) % TILE_SIZE, 18, 8, 2);

    // Crisp diamond anime water sparkles
    ctx.fillStyle = '#ffffff';
    ctx.fillRect((offset1 + 4) % TILE_SIZE, 7, 3, 1);
    ctx.fillRect((offset2 + 5) % TILE_SIZE, 23, 4, 1);
    ctx.fillRect((offset1 + 22) % TILE_SIZE, 11, 2, 1);

    // Floating pink sakura petal on water
    ctx.fillStyle = '#fbcfe8';
    ctx.fillRect((offset2 + 11) % TILE_SIZE, 15, 2, 1);

    ctx.fillStyle = 'rgba(125, 211, 252, 0.45)';
    ctx.fillRect(0, 0, TILE_SIZE, 2);
    ctx.fillRect(0, TILE_SIZE - 2, TILE_SIZE, 2);

    this.cache.set(key, c);
    return c;
  }

  public getFenceTile(): HTMLCanvasElement {
    const key = 'tile_fence_anime';
    if (this.cache.has(key)) return this.cache.get(key)!;

    const [c, ctx] = this.createCanvas(TILE_SIZE, TILE_SIZE);
    ctx.drawImage(this.getGrassTile(), 0, 0);

    // Ground cast shadow
    ctx.fillStyle = 'rgba(15, 23, 42, 0.35)';
    ctx.fillRect(2, 28, 10, 3);
    ctx.fillRect(20, 28, 10, 3);

    // Traditional Japanese Bamboo & Dark-Cedar Fence
    const posts = [4, 22];
    for (const px of posts) {
      ctx.fillStyle = '#65a30d'; // Greenish-gold bamboo post
      ctx.fillRect(px, 4, 7, 24);
      ctx.fillStyle = '#a3e635';
      ctx.fillRect(px, 4, 2, 24);
      ctx.fillStyle = '#3f6212';
      ctx.fillRect(px + 5, 4, 2, 24);

      // Bamboo node rings
      ctx.fillStyle = '#1e293b';
      ctx.fillRect(px, 12, 7, 1);
      ctx.fillRect(px, 22, 7, 1);

      // Black iron cap
      ctx.fillStyle = '#1e293b';
      ctx.fillRect(px + 1, 2, 5, 2);
    }

    // Horizontal bamboo rails with dark cord knots
    const rails = [10, 20];
    for (const ry of rails) {
      ctx.fillStyle = 'rgba(0,0,0,0.3)';
      ctx.fillRect(0, ry + 4, TILE_SIZE, 2);
      ctx.fillStyle = '#84cc16';
      ctx.fillRect(0, ry, TILE_SIZE, 4);
      ctx.fillStyle = '#d9f99d';
      ctx.fillRect(0, ry, TILE_SIZE, 1);
      ctx.fillStyle = '#4d7c0f';
      ctx.fillRect(0, ry + 3, TILE_SIZE, 1);

      // Black rope lashing at posts
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(5, ry, 5, 4);
      ctx.fillRect(23, ry, 5, 4);
    }

    this.cache.set(key, c);
    return c;
  }

  public getSignTile(): HTMLCanvasElement {
    const key = 'tile_sign_anime';
    if (this.cache.has(key)) return this.cache.get(key)!;

    const [c, ctx] = this.createCanvas(TILE_SIZE, TILE_SIZE);
    ctx.drawImage(this.getGrassTile(), 0, 0);

    // Shadow
    ctx.fillStyle = 'rgba(15, 23, 42, 0.35)';
    ctx.fillRect(10, 28, 12, 3);

    // Dark cedar post
    ctx.fillStyle = '#451a03';
    ctx.fillRect(13, 14, 6, 16);
    ctx.fillStyle = '#78350f';
    ctx.fillRect(13, 14, 2, 16);

    // Japanese Kōsatsu Notice Board with tiny pitched slate roof
    ctx.fillStyle = '#1e293b'; // Slate roof cap
    ctx.fillRect(1, 1, 30, 4);
    ctx.fillStyle = '#475569';
    ctx.fillRect(2, 1, 28, 1);

    // Cedar frame
    ctx.fillStyle = '#451a03';
    ctx.fillRect(2, 5, 28, 15);
    ctx.fillStyle = '#b45309';
    ctx.fillRect(4, 6, 24, 13);

    // Washi paper notice
    ctx.fillStyle = '#fef3c7';
    ctx.fillRect(6, 8, 20, 9);
    ctx.fillStyle = '#dc2626'; // Red hanko seal stamp
    ctx.fillRect(22, 14, 2, 2);

    // Vertical/horizontal ink brush lines
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(8, 10, 14, 1);
    ctx.fillRect(8, 12, 12, 1);
    ctx.fillRect(8, 14, 9, 1);

    this.cache.set(key, c);
    return c;
  }

  public getFlowerTile(type: 'red' | 'blue' | 'yellow'): HTMLCanvasElement {
    const key = `tile_flower_anime_${type}`;
    if (this.cache.has(key)) return this.cache.get(key)!;

    const [c, ctx] = this.createCanvas(TILE_SIZE, TILE_SIZE);
    ctx.drawImage(this.getGrassTile(), 0, 0);

    const petals = {
      red: { base: '#ec4899', light: '#fbcfe8', center: '#fef08a' },    // Sakura Pink Camellia
      blue: { base: '#3b82f6', light: '#bfdbfe', center: '#ffffff' },   // Ajisai Hydrangea Blue
      yellow: { base: '#f59e0b', light: '#fef08a', center: '#ffffff' }, // Sunflower Gold
    }[type];

    const clusters = [
      { cx: 9, cy: 11 },
      { cx: 23, cy: 19 },
      { cx: 14, cy: 23 },
    ];

    for (const cl of clusters) {
      ctx.fillStyle = '#15803d';
      ctx.fillRect(cl.cx - 1, cl.cy + 3, 2, 4);
      ctx.fillRect(cl.cx + 1, cl.cy + 4, 3, 2);

      ctx.fillStyle = petals.base;
      ctx.fillRect(cl.cx - 3, cl.cy - 1, 7, 4);
      ctx.fillRect(cl.cx - 1, cl.cy - 3, 4, 7);

      ctx.fillStyle = petals.light;
      ctx.fillRect(cl.cx - 2, cl.cy - 2, 2, 2);
      ctx.fillRect(cl.cx + 1, cl.cy - 2, 2, 2);

      ctx.fillStyle = petals.center;
      ctx.fillRect(cl.cx, cl.cy, 2, 2);
    }

    this.cache.set(key, c);
    return c;
  }

  // --- 2.5D Terrain Elevation & Cliff Tiles ---

  public getCliffTile(part: 'top' | 'middle' | 'corner_left' | 'corner_right'): HTMLCanvasElement {
    const key = `tile_cliff_anime_${part}`;
    if (this.cache.has(key)) return this.cache.get(key)!;

    const [c, ctx] = this.createCanvas(TILE_SIZE, TILE_SIZE);
    ctx.fillStyle = '#22c55e';
    ctx.fillRect(0, 0, TILE_SIZE, 8);
    ctx.fillStyle = '#86efac';
    ctx.fillRect(0, 7, TILE_SIZE, 2);

    // Warm anime mountain slate/stone cliff face
    ctx.fillStyle = '#57534e';
    ctx.fillRect(0, 9, TILE_SIZE, TILE_SIZE - 9);
    ctx.fillStyle = '#78716c';
    ctx.fillRect(0, 10, TILE_SIZE, 8);
    ctx.fillRect(0, 22, TILE_SIZE, 6);

    // Mossy crevices
    ctx.fillStyle = '#44403c';
    ctx.fillRect(4, 12, 6, 4);
    ctx.fillRect(18, 14, 8, 3);
    ctx.fillRect(10, 24, 6, 4);
    ctx.fillStyle = '#22c55e';
    ctx.fillRect(2, 9, 5, 2);
    ctx.fillRect(20, 9, 4, 2);

    ctx.fillStyle = 'rgba(0, 0, 0, 0.35)';
    ctx.fillRect(0, TILE_SIZE - 4, TILE_SIZE, 4);

    this.cache.set(key, c);
    return c;
  }

  public getStairsTile(): HTMLCanvasElement {
    const key = 'tile_stairs_anime';
    if (this.cache.has(key)) return this.cache.get(key)!;

    const [c, ctx] = this.createCanvas(TILE_SIZE, TILE_SIZE);
    ctx.fillStyle = '#d6d3d1';
    ctx.fillRect(0, 0, TILE_SIZE, TILE_SIZE);

    // Japanese Shrine Stone Steps with vermilion side-rails
    for (let y = 0; y < TILE_SIZE; y += 8) {
      ctx.fillStyle = '#57534e';
      ctx.fillRect(0, y, TILE_SIZE, 3);
      ctx.fillStyle = '#e7e5e4';
      ctx.fillRect(0, y + 3, TILE_SIZE, 5);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, y + 3, TILE_SIZE, 1);
    }

    // Subtle vermilion shrine rail borders
    ctx.fillStyle = '#dc2626';
    ctx.fillRect(0, 0, 2, TILE_SIZE);
    ctx.fillRect(TILE_SIZE - 2, 0, 2, TILE_SIZE);

    this.cache.set(key, c);
    return c;
  }

  public getTreeTile(): HTMLCanvasElement {
    const key = 'tile_tree_64_sakura';
    if (this.cache.has(key)) return this.cache.get(key)!;

    // Lush Anime Sakura (Cherry Blossom) Tree (64x64 = 2x2 tiles)
    const [c, ctx] = this.createCanvas(64, 64);

    // 1. Directional Ground Cast Shadow
    ctx.fillStyle = 'rgba(15, 23, 42, 0.38)';
    ctx.beginPath();
    ctx.ellipse(36, 56, 26, 7, 0.15, 0, Math.PI * 2);
    ctx.fill();

    // 2. Dark Sakura Wood Trunk & Roots
    ctx.fillStyle = '#3b1d0e';
    ctx.fillRect(20, 52, 24, 6);
    ctx.fillStyle = '#5c2d16';
    ctx.fillRect(22, 50, 20, 8);

    ctx.fillStyle = '#5c2d16';
    ctx.fillRect(25, 34, 14, 22);
    ctx.fillStyle = '#854d0e';
    ctx.fillRect(25, 34, 3, 22);
    ctx.fillStyle = '#3b1d0e';
    ctx.fillRect(35, 34, 4, 22);
    ctx.fillRect(30, 38, 2, 14);

    // 3. Multi-Layered Anime Cherry Blossom Canopy
    // Deep under-canopy magenta/rose shadow
    const darkSpheres = [
      { x: 22, y: 28, r: 16 },
      { x: 42, y: 28, r: 16 },
      { x: 32, y: 32, r: 17 },
      { x: 32, y: 18, r: 18 },
    ];
    ctx.fillStyle = '#be185d';
    for (const s of darkSpheres) {
      ctx.beginPath();
      ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
      ctx.fill();
    }

    // Mid-tone Sakura Rose
    const midSpheres = [
      { x: 21, y: 26, r: 14 },
      { x: 41, y: 26, r: 14 },
      { x: 32, y: 16, r: 16 },
      { x: 25, y: 14, r: 13 },
      { x: 39, y: 14, r: 13 },
    ];
    ctx.fillStyle = '#ec4899';
    for (const s of midSpheres) {
      ctx.beginPath();
      ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
      ctx.fill();
    }

    // Upper Sunlit Soft Pink Blossoms
    const litSpheres = [
      { x: 19, y: 23, r: 11 },
      { x: 38, y: 22, r: 10 },
      { x: 29, y: 13, r: 13 },
      { x: 24, y: 10, r: 9 },
    ];
    ctx.fillStyle = '#f472b6';
    for (const s of litSpheres) {
      ctx.beginPath();
      ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
      ctx.fill();
    }

    // Luminous Pastel Sakura Crest Highlights
    const topHighlights = [
      { x: 27, y: 8, r: 7 },
      { x: 18, y: 20, r: 6 },
      { x: 36, y: 19, r: 5 },
    ];
    ctx.fillStyle = '#fbcfe8';
    for (const s of topHighlights) {
      ctx.beginPath();
      ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
      ctx.fill();
    }

    // Crisp White Blossom Glints & Fallen Petals
    ctx.fillStyle = '#fff1f2';
    ctx.fillRect(26, 6, 3, 2);
    ctx.fillRect(16, 18, 3, 2);
    ctx.fillRect(34, 17, 3, 2);
    ctx.fillStyle = '#f9a8d4';
    ctx.fillRect(14, 54, 2, 2);
    ctx.fillRect(46, 56, 2, 2);
    ctx.fillRect(22, 59, 2, 1);

    this.cache.set(key, c);
    return c;
  }

  public getFootballTile(): HTMLCanvasElement {
    const key = 'tile_football';
    if (this.cache.has(key)) return this.cache.get(key)!;

    // 48x48 Retina canvas for ultra-crisp display at 24x24 world size
    const [c, ctx] = this.createCanvas(48, 48);
    ctx.imageSmoothingEnabled = true;

    const cx = 24;
    const cy = 24;
    const r = 20;

    // 1. Clip to circular sphere boundary
    ctx.save();
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.clip();

    // 2. Base sphere surface with realistic spherical gradient
    const sphereGrad = ctx.createRadialGradient(cx - 6, cy - 6, 2, cx, cy, r);
    sphereGrad.addColorStop(0, '#ffffff');
    sphereGrad.addColorStop(0.65, '#f1f5f9');
    sphereGrad.addColorStop(0.88, '#cbd5e1');
    sphereGrad.addColorStop(1, '#94a3b8');
    ctx.fillStyle = sphereGrad;
    ctx.fillRect(0, 0, 48, 48);

    // 3. Authentic Truncated Icosahedron (Telstar) Soccer Ball Panel Geometry
    const rot = -Math.PI / 2;
    const r_center = 7.2; // Central pentagon radius

    // 5 vertices of central black pentagon
    const pentagon_pts: Array<{ x: number; y: number }> = [];
    for (let i = 0; i < 5; i++) {
      const a = rot + i * (2 * Math.PI / 5);
      pentagon_pts.push({ x: cx + r_center * Math.cos(a), y: cy + r_center * Math.sin(a) });
    }

    // Outer black pentagons centered along vertex rays
    const r_outer_center = 17.2;
    const r_outer_size = 5.2;
    const outer_pentagons: Array<Array<{ x: number; y: number }>> = [];

    for (let i = 0; i < 5; i++) {
      const a_v = rot + i * (2 * Math.PI / 5);
      const ocx = cx + r_outer_center * Math.cos(a_v);
      const ocy = cy + r_outer_center * Math.sin(a_v);
      const opts: Array<{ x: number; y: number }> = [];
      for (let j = 0; j < 5; j++) {
        const aj = a_v + Math.PI + j * (2 * Math.PI / 5);
        opts.push({ x: ocx + r_outer_size * Math.cos(aj), y: ocy + r_outer_size * Math.sin(aj) });
      }
      outer_pentagons.push(opts);
    }

    // Draw panel stitching seams
    ctx.strokeStyle = '#94a3b8';
    ctx.lineWidth = 1.4;
    for (let i = 0; i < 5; i++) {
      ctx.beginPath();
      ctx.moveTo(pentagon_pts[i].x, pentagon_pts[i].y);
      ctx.lineTo(outer_pentagons[i][0].x, outer_pentagons[i][0].y);
      ctx.stroke();

      const p_curr = outer_pentagons[i];
      const p_next = outer_pentagons[(i + 1) % 5];
      ctx.beginPath();
      ctx.moveTo(p_curr[2].x, p_curr[2].y);
      ctx.lineTo(p_next[3].x, p_next[3].y);
      ctx.stroke();
    }

    // Draw outer black pentagons
    ctx.fillStyle = '#0f172a';
    ctx.strokeStyle = '#1e293b';
    ctx.lineWidth = 1.2;
    for (const opts of outer_pentagons) {
      ctx.beginPath();
      ctx.moveTo(opts[0].x, opts[0].y);
      for (let j = 1; j < opts.length; j++) {
        ctx.lineTo(opts[j].x, opts[j].y);
      }
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }

    // Draw central black pentagon
    ctx.beginPath();
    ctx.moveTo(pentagon_pts[0].x, pentagon_pts[0].y);
    for (let i = 1; i < pentagon_pts.length; i++) {
      ctx.lineTo(pentagon_pts[i].x, pentagon_pts[i].y);
    }
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // 4. Specular spherical highlight on top-left
    const shineGrad = ctx.createRadialGradient(cx - 7, cy - 7, 0, cx - 7, cy - 7, 12);
    shineGrad.addColorStop(0, 'rgba(255, 255, 255, 0.65)');
    shineGrad.addColorStop(0.5, 'rgba(255, 255, 255, 0.25)');
    shineGrad.addColorStop(1, 'rgba(255, 255, 255, 0)');
    ctx.fillStyle = shineGrad;
    ctx.fillRect(0, 0, 48, 48);

    ctx.restore();

    // 5. Outer sphere rim border
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.stroke();

    this.cache.set(key, c);
    return c;
  }

  /**
   * Generates a cute retro pixel-art swimming duck Pokémon (Psyduck / Farfetch'd) with water ripple
   */
  public getDuckSprite(direction: 'left' | 'right', frame: number = 0, variant: 'yellow' | 'mallard' = 'yellow'): HTMLCanvasElement {
    const key = `duck_poke_${variant}_${direction}_${frame % 2}`;
    if (this.cache.has(key)) return this.cache.get(key)!;

    const [c, ctx] = this.createCanvas(24, 20);
    const bob = (frame % 2 === 1) ? 1 : 0;
    const isRight = direction === 'right';

    ctx.save();
    if (isRight) {
      ctx.translate(24, 0);
      ctx.scale(-1, 1);
    }

    // 1. Water wake / ripple underneath Pokémon
    ctx.strokeStyle = 'rgba(224, 242, 254, 0.65)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.ellipse(12, 16, 8 + (frame % 2), 3, 0, 0, Math.PI * 2);
    ctx.stroke();

    if (variant === 'mallard') {
      // Farfetch'd (Brown duck Pokémon with white belly, V-brow, and green leek!)
      ctx.fillStyle = '#78350f'; // Warm brown plumage
      ctx.beginPath();
      ctx.ellipse(13, 11 + bob, 6.5, 4.8, 0, 0, Math.PI * 2);
      ctx.fill();

      // Cream/white breast
      ctx.fillStyle = '#fef3c7';
      ctx.fillRect(8, 11 + bob, 4, 4);

      // Wing & green leek stalk tucked under wing
      ctx.fillStyle = '#451a03';
      ctx.fillRect(11, 10 + bob, 5, 3);
      ctx.fillStyle = '#22c55e'; // Green leek stalk
      ctx.fillRect(10, 7 + bob, 2, 5);
      ctx.fillStyle = '#f8fafc'; // White leek bulb end
      ctx.fillRect(10, 12 + bob, 2, 2);

      // Brown Head with spiky crest & black V-mark
      ctx.fillStyle = '#78350f';
      ctx.beginPath();
      ctx.arc(7, 7 + bob, 4.3, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillRect(7, 2 + bob, 2, 2); // Crest feathers

      // Black V-marking on forehead
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(5, 4 + bob, 3, 1.5);

      // Yellow-orange duck bill
      ctx.fillStyle = '#f59e0b';
      ctx.fillRect(1, 7 + bob, 4, 2.5);

      // Sharp determined eye
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(5, 6 + bob, 2.5, 2);
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(5, 6 + bob, 1.5, 1.5);

      // Tail feathers
      ctx.fillStyle = '#451a03';
      ctx.beginPath();
      ctx.moveTo(18, 10 + bob);
      ctx.lineTo(22, 6 + bob);
      ctx.lineTo(20, 12 + bob);
      ctx.closePath();
      ctx.fill();
    } else {
      // Psyduck (Vibrant yellow duck Pokémon with 3 black head hairs & wide cream bill)
      ctx.fillStyle = '#facc15';
      ctx.beginPath();
      ctx.ellipse(13, 11 + bob, 6.5, 4.8, 0, 0, Math.PI * 2);
      ctx.fill();

      // Stubby yellow wing holding head / swimming
      ctx.fillStyle = '#eab308';
      ctx.fillRect(11, 10 + bob, 5, 3);
      ctx.fillStyle = '#fef08a';
      ctx.fillRect(11, 9 + bob, 4, 1.5);

      // Round yellow Psyduck head
      ctx.fillStyle = '#facc15';
      ctx.beginPath();
      ctx.arc(7, 7 + bob, 4.8, 0, Math.PI * 2);
      ctx.fill();

      // 3 spiky black hairs on top of head
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(6, 1 + bob, 1, 2);
      ctx.fillRect(8, 1 + bob, 1, 2);
      ctx.fillRect(10, 2 + bob, 1, 1.5);

      // Wide flat cream/tan duck bill
      ctx.fillStyle = '#fde68a';
      ctx.fillRect(0, 7 + bob, 4.5, 3);
      ctx.fillStyle = '#d97706';
      ctx.fillRect(0, 8 + bob, 4, 1);

      // Classic blank Psyduck white eyes with tiny pinpoint pupil
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(4, 5 + bob, 3, 2.5);
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(5, 6 + bob, 1, 1);

      // Yellow tail
      ctx.fillStyle = '#eab308';
      ctx.beginPath();
      ctx.moveTo(18, 10 + bob);
      ctx.lineTo(22, 7 + bob);
      ctx.lineTo(20, 12 + bob);
      ctx.closePath();
      ctx.fill();
    }

    ctx.restore();

    this.cache.set(key, c);
    return c;
  }

  // --- Character Sprites (Player & NPCs) ---

  /**
   * Generates a high-detail stylized 2.5D anime character sprite in 4 directions with natural walk animation:
   * - player: Monkey D. Luffy (One Piece)
   * - scientist: Naruto Uzumaki (Naruto)
   * - nurse: Tsunade (Naruto)
   * - clerk: Makima (Chainsaw Man)
   * - gymleader: Ichigo Kurosaki (Bleach)
   * - arcade: Satoru Gojo (Jujutsu Kaisen)
   */
  public getCharacterSprite(
    type: string,
    direction: 'down' | 'up' | 'left' | 'right',
    stepFrame: number
  ): HTMLCanvasElement {
    if (type === 'pet') {
      return this.getPetSprite(direction, stepFrame);
    }

    const key = `char_anime_${type}_${direction}_${stepFrame % 4}`;
    if (this.cache.has(key)) return this.cache.get(key)!;

    const [c, ctx] = this.createCanvas(32, 36);
    const palette = this.getCharacterPalette(type);

    // Step cycle: 0=idle, 1=left foot forward, 2=idle, 3=right foot forward
    const frame = stepFrame % 4;
    const legOffset = frame === 1 ? -2 : frame === 3 ? 2 : 0;
    const bob = frame === 1 || frame === 3 ? -1 : 0;
    const armSwing = frame === 1 ? 2 : frame === 3 ? -2 : 0;

    // 1. Soft Elliptical Ground Contact Shadow
    ctx.fillStyle = 'rgba(15, 23, 42, 0.42)';
    ctx.beginPath();
    ctx.ellipse(16, 32, 10, 4, 0.15, 0, Math.PI * 2);
    ctx.fill();

    if (direction === 'down') {
      this.drawAnimeLegsDown(ctx, type, palette, legOffset, bob);
      this.drawAnimeTorsoDown(ctx, type, palette, bob, armSwing);
      this.drawAnimeHeadDown(ctx, type, palette, bob);
    } else if (direction === 'up') {
      this.drawAnimeLegsUp(ctx, type, palette, legOffset, bob);
      this.drawAnimeTorsoUp(ctx, type, palette, bob, armSwing);
      this.drawAnimeHeadUp(ctx, type, palette, bob);
    } else if (direction === 'left') {
      this.drawAnimeSide(ctx, type, palette, 'left', legOffset, bob, armSwing);
    } else {
      this.drawAnimeSide(ctx, type, palette, 'right', legOffset, bob, armSwing);
    }

    this.cache.set(key, c);
    return c;
  }

  private drawAnimeLegsDown(
    ctx: CanvasRenderingContext2D,
    type: string,
    palette: ReturnType<SpriteGenerator['getCharacterPalette']>,
    legOffset: number,
    bob: number
  ) {
    if (type === 'player') {
      // Luffy: Blue denim shorts with white furled cuffs & bare shins + sandals
      ctx.fillStyle = palette.pants;
      ctx.fillRect(10 + legOffset, 20 + bob, 5, 5);
      ctx.fillRect(17 - legOffset, 20 + bob, 5, 5);
      ctx.fillStyle = '#f8fafc'; // White cuff
      ctx.fillRect(10 + legOffset, 24 + bob, 5, 2);
      ctx.fillRect(17 - legOffset, 24 + bob, 5, 2);
      ctx.fillStyle = palette.skin; // Lower legs
      ctx.fillRect(11 + legOffset, 26 + bob, 3, 2);
      ctx.fillRect(18 - legOffset, 26 + bob, 3, 2);
      // Brown sandals
      ctx.fillStyle = palette.shoes;
      ctx.fillRect(10 + legOffset, 28 + bob, 5, 3);
      ctx.fillRect(17 - legOffset, 28 + bob, 5, 3);
      return;
    }

    // Standard anime pants/hakama
    ctx.fillStyle = palette.pants;
    ctx.fillRect(10 + legOffset, 20 + bob, 5, 8);
    ctx.fillRect(17 - legOffset, 20 + bob, 5, 8);
    ctx.fillStyle = 'rgba(0, 0, 0, 0.25)';
    ctx.fillRect(13 + legOffset, 20 + bob, 2, 8);
    ctx.fillRect(17 - legOffset, 20 + bob, 2, 8);

    // Naruto white shin bandage on right leg
    if (type === 'scientist') {
      ctx.fillStyle = '#f8fafc';
      ctx.fillRect(18 - legOffset, 23 + bob, 4, 3);
    }

    // Shoes / Sandals
    ctx.fillStyle = palette.shoes;
    ctx.fillRect(9 + legOffset, 27 + bob, 6, 4);
    ctx.fillRect(17 - legOffset, 27 + bob, 6, 4);
    if (type === 'gymleader') {
      // Ichigo white tabi socks
      ctx.fillStyle = '#f8fafc';
      ctx.fillRect(10 + legOffset, 27 + bob, 4, 2);
      ctx.fillRect(18 - legOffset, 27 + bob, 4, 2);
    }
  }

  private drawAnimeTorsoDown(
    ctx: CanvasRenderingContext2D,
    type: string,
    palette: ReturnType<SpriteGenerator['getCharacterPalette']>,
    bob: number,
    armSwing: number
  ) {
    // Ichigo Zangetsu sword hilt peeking over left shoulder
    if (type === 'gymleader') {
      ctx.fillStyle = '#334155';
      ctx.fillRect(21, 5 + bob, 3, 9);
      ctx.fillStyle = '#cbd5e1';
      ctx.fillRect(22, 6 + bob, 1, 7);
    }

    // Outer coat / vest / shirt
    ctx.fillStyle = palette.shirt;
    ctx.fillRect(8, 13 + bob, 16, 8);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.16)';
    ctx.fillRect(9, 13 + bob, 4, 8);
    ctx.fillStyle = 'rgba(0, 0, 0, 0.22)';
    ctx.fillRect(20, 13 + bob, 4, 8);

    if (type === 'player') {
      // Luffy: Open red vest showing chest + X-scar + yellow waist sash
      ctx.fillStyle = palette.skin;
      ctx.fillRect(13, 13 + bob, 6, 6);
      ctx.fillStyle = '#b45309'; // X scar hint
      ctx.fillRect(15, 15 + bob, 2, 2);
      ctx.fillStyle = palette.accent; // Yellow waist sash
      ctx.fillRect(8, 19 + bob, 16, 2);
    } else if (type === 'scientist') {
      // Naruto: Black upper chest & orange lower tracksuit + zipper
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(8, 13 + bob, 16, 4);
      ctx.fillStyle = '#cbd5e1';
      ctx.fillRect(15, 13 + bob, 2, 7);
    } else if (type === 'nurse') {
      // Tsunade: Green haori open over grey kimono & navy obi sash
      ctx.fillStyle = '#475569';
      ctx.fillRect(12, 13 + bob, 8, 7);
      ctx.fillStyle = '#1e293b';
      ctx.fillRect(11, 18 + bob, 10, 3);
    } else if (type === 'clerk') {
      // Makima: Crisp white shirt + black tie + dark trench coat sides
      ctx.fillStyle = '#f8fafc';
      ctx.fillRect(12, 13 + bob, 8, 8);
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(15, 14 + bob, 2, 6);
    } else if (type === 'gymleader') {
      // Ichigo: White kimono collar + diagonal red/white strap
      ctx.fillStyle = '#f8fafc';
      ctx.fillRect(14, 13 + bob, 4, 2);
      ctx.fillStyle = '#dc2626';
      ctx.fillRect(10, 14 + bob, 3, 2);
      ctx.fillRect(13, 16 + bob, 3, 2);
      ctx.fillRect(16, 18 + bob, 3, 2);
      ctx.fillStyle = '#f8fafc';
      ctx.fillRect(9, 19 + bob, 14, 2);
    } else if (type === 'arcade') {
      // Gojo: Sleek high-collar dark jujutsu jacket + gold button
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(12, 12 + bob, 8, 2);
      ctx.fillStyle = '#facc15';
      ctx.fillRect(15, 15 + bob, 2, 2);
    }

    // Swinging Arms & Hands
    ctx.fillStyle = type === 'player' ? palette.skin : palette.shirt;
    ctx.fillRect(6, 14 + bob - armSwing, 3, 5);
    ctx.fillRect(23, 14 + bob + armSwing, 3, 5);
    ctx.fillStyle = palette.skin;
    ctx.fillRect(6, 19 + bob - armSwing, 3, 3);
    ctx.fillRect(23, 19 + bob + armSwing, 3, 3);
  }

  private drawAnimeHeadDown(
    ctx: CanvasRenderingContext2D,
    type: string,
    palette: ReturnType<SpriteGenerator['getCharacterPalette']>,
    bob: number
  ) {
    // Neck & Face base
    ctx.fillStyle = palette.skin;
    ctx.fillRect(14, 12 + bob, 4, 2);
    ctx.fillRect(9, 6 + bob, 14, 8);

    // Eyes / Blindfold
    if (type === 'arcade') {
      // Gojo's iconic pitch-black blindfold
      ctx.fillStyle = '#090d16';
      ctx.fillRect(9, 7 + bob, 14, 4);
      ctx.fillStyle = '#1e293b';
      ctx.fillRect(10, 8 + bob, 12, 1);
    } else {
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(11, 8 + bob, 3, 3);
      ctx.fillRect(18, 8 + bob, 3, 3);
      ctx.fillStyle = palette.eyeColor;
      ctx.fillRect(12, 9 + bob, 2, 2);
      ctx.fillRect(19, 9 + bob, 2, 2);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(12, 8 + bob, 1, 1);
      ctx.fillRect(19, 8 + bob, 1, 1);
    }

    // Character-specific facial marks
    if (type === 'player') {
      // Luffy scar under left eye + big grin
      ctx.fillStyle = '#9a3412';
      ctx.fillRect(18, 11 + bob, 2, 1);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(14, 12 + bob, 4, 1);
    } else if (type === 'scientist') {
      // Naruto's 3 whisker marks per cheek
      ctx.fillStyle = '#9a3412';
      ctx.fillRect(9, 10 + bob, 2, 1);
      ctx.fillRect(9, 12 + bob, 2, 1);
      ctx.fillRect(21, 10 + bob, 2, 1);
      ctx.fillRect(21, 12 + bob, 2, 1);
    } else if (type === 'nurse') {
      // Tsunade's purple Byakugo diamond seal on forehead
      ctx.fillStyle = '#9333ea';
      ctx.fillRect(15, 6 + bob, 2, 2);
    } else {
      ctx.fillStyle = '#9a3412';
      ctx.fillRect(15, 12 + bob, 2, 1);
    }

    // Side locks / hair framing face
    ctx.fillStyle = palette.hair;
    ctx.fillRect(8, 7 + bob, 2, 6);
    ctx.fillRect(22, 7 + bob, 2, 6);
    if (type === 'nurse' || type === 'clerk') {
      // Longer side hair for Tsunade & Makima
      ctx.fillRect(7, 9 + bob, 2, 7);
      ctx.fillRect(23, 9 + bob, 2, 7);
    }

    // Hair & Headgear
    if (type === 'player') {
      // Luffy's Straw Hat with red band
      ctx.fillStyle = palette.hat; // Straw yellow
      ctx.fillRect(8, 2 + bob, 16, 4);
      ctx.fillRect(10, 1 + bob, 12, 2);
      ctx.fillStyle = palette.accent; // Red ribbon
      ctx.fillRect(8, 4 + bob, 16, 2);
      ctx.fillStyle = palette.hatBrim; // Wide brim
      ctx.fillRect(5, 5 + bob, 22, 2);
      // Black bangs peeking under hat
      ctx.fillStyle = palette.hair;
      ctx.fillRect(10, 6 + bob, 3, 2);
      ctx.fillRect(15, 6 + bob, 3, 2);
      ctx.fillRect(19, 6 + bob, 3, 2);
    } else if (type === 'scientist') {
      // Naruto spiky yellow hair + Konoha forehead protector
      ctx.fillStyle = palette.hair;
      ctx.fillRect(7, 1 + bob, 4, 4);
      ctx.fillRect(11, 0 + bob, 4, 4);
      ctx.fillRect(16, 0 + bob, 4, 4);
      ctx.fillRect(21, 1 + bob, 4, 4);
      // Navy headband + silver plate
      ctx.fillStyle = '#1e3a8a';
      ctx.fillRect(8, 4 + bob, 16, 3);
      ctx.fillStyle = '#cbd5e1';
      ctx.fillRect(12, 4 + bob, 8, 2);
    } else if (type === 'nurse') {
      // Tsunade blonde hair crown + center part
      ctx.fillStyle = palette.hair;
      ctx.fillRect(8, 2 + bob, 16, 5);
      ctx.fillRect(10, 1 + bob, 12, 2);
      ctx.fillRect(9, 6 + bob, 4, 2);
      ctx.fillRect(19, 6 + bob, 4, 2);
    } else if (type === 'clerk') {
      // Makima coral-red hair with neat bangs
      ctx.fillStyle = palette.hair;
      ctx.fillRect(8, 2 + bob, 16, 5);
      ctx.fillRect(10, 1 + bob, 12, 2);
      ctx.fillRect(9, 6 + bob, 14, 2);
    } else if (type === 'gymleader') {
      // Ichigo's unmistakable spiky orange hair
      ctx.fillStyle = palette.hair;
      ctx.fillRect(8, 2 + bob, 16, 5);
      ctx.fillRect(7, 0 + bob, 4, 4);
      ctx.fillRect(12, 0 + bob, 3, 3);
      ctx.fillRect(16, 0 + bob, 4, 3);
      ctx.fillRect(21, 1 + bob, 4, 4);
      ctx.fillRect(10, 6 + bob, 3, 2);
      ctx.fillRect(18, 6 + bob, 3, 2);
    } else if (type === 'arcade') {
      // Gojo's tall spiky snow-white hair
      ctx.fillStyle = palette.hair;
      ctx.fillRect(8, 1 + bob, 16, 6);
      ctx.fillRect(7, 0 + bob, 3, 3);
      ctx.fillRect(11, 0 + bob, 4, 2);
      ctx.fillRect(16, 0 + bob, 4, 2);
      ctx.fillRect(21, 0 + bob, 4, 3);
    }
  }

  private drawAnimeLegsUp(
    ctx: CanvasRenderingContext2D,
    type: string,
    palette: ReturnType<SpriteGenerator['getCharacterPalette']>,
    legOffset: number,
    bob: number
  ) {
    ctx.fillStyle = palette.pants;
    ctx.fillRect(10 - legOffset, 20 + bob, 5, 8);
    ctx.fillRect(17 + legOffset, 20 + bob, 5, 8);
    if (type === 'player') {
      ctx.fillStyle = '#f8fafc';
      ctx.fillRect(10 - legOffset, 24 + bob, 5, 2);
      ctx.fillRect(17 + legOffset, 24 + bob, 5, 2);
      ctx.fillStyle = palette.skin;
      ctx.fillRect(11 - legOffset, 26 + bob, 3, 2);
      ctx.fillRect(18 + legOffset, 26 + bob, 3, 2);
    }
    ctx.fillStyle = palette.shoes;
    ctx.fillRect(9 - legOffset, 27 + bob, 6, 4);
    ctx.fillRect(17 + legOffset, 27 + bob, 6, 4);
  }

  private drawAnimeTorsoUp(
    ctx: CanvasRenderingContext2D,
    type: string,
    palette: ReturnType<SpriteGenerator['getCharacterPalette']>,
    bob: number,
    armSwing: number
  ) {
    // Torso
    ctx.fillStyle = palette.shirt;
    ctx.fillRect(8, 13 + bob, 16, 8);

    if (type === 'player') {
      // Luffy yellow waist sash
      ctx.fillStyle = palette.accent;
      ctx.fillRect(8, 19 + bob, 16, 2);
    } else if (type === 'scientist') {
      // Naruto black upper + Uzumaki red swirl on back
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(8, 13 + bob, 16, 4);
      ctx.fillStyle = '#ef4444';
      ctx.fillRect(14, 15 + bob, 4, 4);
      ctx.fillStyle = '#f8fafc';
      ctx.fillRect(15, 16 + bob, 2, 2);
    } else if (type === 'nurse') {
      // Tsunade's green coat with dark gamble mark on back
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(14, 15 + bob, 4, 4);
      ctx.fillStyle = '#f8fafc';
      ctx.fillRect(15, 16 + bob, 2, 2);
    } else if (type === 'gymleader') {
      // Ichigo's Zangetsu blade diagonally across back
      ctx.fillStyle = '#334155';
      ctx.fillRect(20, 4 + bob, 3, 6);
      ctx.fillStyle = '#1e293b';
      ctx.fillRect(17, 10 + bob, 4, 6);
      ctx.fillRect(13, 15 + bob, 5, 6);
      ctx.fillRect(10, 19 + bob, 4, 5);
      ctx.fillStyle = '#cbd5e1'; // Blade edge glint
      ctx.fillRect(18, 10 + bob, 1, 5);
      ctx.fillRect(14, 15 + bob, 1, 5);
    }

    // Arms swinging
    ctx.fillStyle = type === 'player' ? palette.skin : palette.shirt;
    ctx.fillRect(6, 14 + bob + armSwing, 3, 6);
    ctx.fillRect(23, 14 + bob - armSwing, 3, 6);
  }

  private drawAnimeHeadUp(
    ctx: CanvasRenderingContext2D,
    type: string,
    palette: ReturnType<SpriteGenerator['getCharacterPalette']>,
    bob: number
  ) {
    if (type === 'player') {
      // Back of Luffy's Straw Hat & black hair
      ctx.fillStyle = palette.hair;
      ctx.fillRect(9, 8 + bob, 14, 5);
      ctx.fillStyle = palette.hat;
      ctx.fillRect(8, 2 + bob, 16, 4);
      ctx.fillRect(10, 1 + bob, 12, 2);
      ctx.fillStyle = palette.accent;
      ctx.fillRect(8, 4 + bob, 16, 2);
      ctx.fillStyle = palette.hatBrim;
      ctx.fillRect(5, 5 + bob, 22, 2);
      return;
    }

    // Back of hair
    ctx.fillStyle = palette.hair;
    ctx.fillRect(8, 2 + bob, 16, 11);
    ctx.fillRect(10, 1 + bob, 12, 2);

    if (type === 'scientist') {
      // Naruto spikes + headband tie on back
      ctx.fillRect(7, 0 + bob, 4, 4);
      ctx.fillRect(21, 0 + bob, 4, 4);
      ctx.fillStyle = '#1e3a8a';
      ctx.fillRect(8, 5 + bob, 16, 2);
      ctx.fillRect(14, 7 + bob, 4, 4);
    } else if (type === 'nurse') {
      // Tsunade twin low blonde ponytails
      ctx.fillStyle = palette.hair;
      ctx.fillRect(7, 10 + bob, 3, 6);
      ctx.fillRect(22, 10 + bob, 3, 6);
    } else if (type === 'clerk') {
      // Makima long red braided ponytail down the back
      ctx.fillStyle = palette.hair;
      ctx.fillRect(14, 12 + bob, 4, 10);
      ctx.fillStyle = '#9f1239';
      ctx.fillRect(15, 14 + bob, 2, 2);
      ctx.fillRect(15, 18 + bob, 2, 2);
    } else if (type === 'gymleader') {
      // Ichigo spiky orange back
      ctx.fillRect(7, 0 + bob, 4, 4);
      ctx.fillRect(12, 0 + bob, 4, 3);
      ctx.fillRect(21, 0 + bob, 4, 4);
    } else if (type === 'arcade') {
      // Gojo tall white spikes + black blindfold strap
      ctx.fillRect(7, 0 + bob, 4, 3);
      ctx.fillRect(21, 0 + bob, 4, 3);
      ctx.fillStyle = '#090d16';
      ctx.fillRect(8, 7 + bob, 16, 3);
    }
  }

  private drawAnimeSide(
    ctx: CanvasRenderingContext2D,
    type: string,
    palette: ReturnType<SpriteGenerator['getCharacterPalette']>,
    side: 'left' | 'right',
    legOffset: number,
    bob: number,
    armSwing: number
  ) {
    ctx.save();
    if (side === 'right') {
      ctx.translate(32, 0);
      ctx.scale(-1, 1);
    }

    // --- Drawn facing LEFT, mirrored for RIGHT ---
    // Legs & Shoes
    ctx.fillStyle = palette.pants;
    ctx.fillRect(12 + legOffset, 20 + bob, 6, 8);
    if (type === 'player') {
      ctx.fillStyle = '#f8fafc';
      ctx.fillRect(12 + legOffset, 24 + bob, 6, 2);
      ctx.fillStyle = palette.skin;
      ctx.fillRect(13 + legOffset, 26 + bob, 4, 2);
    }
    ctx.fillStyle = palette.shoes;
    ctx.fillRect(9 + legOffset, 27 + bob, 8, 4);

    // Ichigo Zangetsu sword on back (right side when facing left)
    if (type === 'gymleader') {
      ctx.fillStyle = '#334155';
      ctx.fillRect(20, 5 + bob, 3, 14);
      ctx.fillStyle = '#cbd5e1';
      ctx.fillRect(21, 6 + bob, 1, 12);
    }

    // Torso
    ctx.fillStyle = palette.shirt;
    ctx.fillRect(11, 13 + bob, 10, 8);
    if (type === 'player') {
      ctx.fillStyle = palette.accent;
      ctx.fillRect(11, 19 + bob, 10, 2);
    } else if (type === 'scientist') {
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(11, 13 + bob, 10, 4);
    } else if (type === 'clerk') {
      ctx.fillStyle = '#f8fafc';
      ctx.fillRect(11, 13 + bob, 4, 7);
    }

    // Arm
    ctx.fillStyle = type === 'player' ? palette.skin : palette.shirt;
    ctx.fillRect(12, 14 + bob + armSwing, 4, 5);
    ctx.fillStyle = palette.skin;
    ctx.fillRect(12, 19 + bob + armSwing, 3, 3);

    // Head & Eye
    ctx.fillStyle = palette.skin;
    ctx.fillRect(10, 6 + bob, 10, 8);

    if (type === 'arcade') {
      ctx.fillStyle = '#090d16';
      ctx.fillRect(10, 7 + bob, 10, 4);
    } else {
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(11, 8 + bob, 2, 3);
      ctx.fillStyle = palette.eyeColor;
      ctx.fillRect(11, 9 + bob, 2, 2);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(11, 8 + bob, 1, 1);
    }

    // Hair / Hat in profile
    if (type === 'player') {
      ctx.fillStyle = palette.hair;
      ctx.fillRect(15, 7 + bob, 5, 6);
      ctx.fillStyle = palette.hat;
      ctx.fillRect(9, 2 + bob, 12, 4);
      ctx.fillStyle = palette.accent;
      ctx.fillRect(9, 4 + bob, 12, 2);
      ctx.fillStyle = palette.hatBrim;
      ctx.fillRect(5, 5 + bob, 17, 2);
    } else {
      ctx.fillStyle = palette.hair;
      ctx.fillRect(14, 2 + bob, 7, 11);
      ctx.fillRect(10, 2 + bob, 10, 4);
      if (type === 'scientist') {
        ctx.fillRect(12, 0 + bob, 6, 3);
        ctx.fillStyle = '#1e3a8a';
        ctx.fillRect(10, 4 + bob, 11, 3);
        ctx.fillStyle = '#cbd5e1';
        ctx.fillRect(10, 4 + bob, 4, 2);
      } else if (type === 'gymleader' || type === 'arcade') {
        ctx.fillRect(11, 0 + bob, 7, 3);
      } else if (type === 'clerk') {
        // Makima braided ponytail in back
        ctx.fillRect(19, 11 + bob, 3, 9);
      } else if (type === 'nurse') {
        // Tsunade ponytail
        ctx.fillRect(19, 10 + bob, 3, 6);
      }
    }

    ctx.restore();
  }

  /**
   * Generates a cute 4-legged Growlithe Pokémon companion sprite
   * Featuring warm orange-amber fur, black tiger stripes, fluffy cream chest/head-tuft, and wagging tail
   */
  public getPetSprite(
    direction: 'down' | 'up' | 'left' | 'right',
    stepFrame: number
  ): HTMLCanvasElement {
    const frame = stepFrame % 4;
    const key = `char_poke_growlithe_${direction}_${frame}`;
    if (this.cache.has(key)) return this.cache.get(key)!;

    const [c, ctx] = this.createCanvas(32, 36);

    const bob = frame === 1 || frame === 3 ? -1 : 0;
    const pawOffset = frame === 1 ? -2 : frame === 3 ? 2 : 0;
    const tailWag = frame === 1 ? -2 : frame === 3 ? 2 : 0;

    // 1. Soft Ground Contact Shadow
    ctx.fillStyle = 'rgba(15, 23, 42, 0.45)';
    ctx.beginPath();
    ctx.ellipse(16, 32, 10, 4, 0, 0, Math.PI * 2);
    ctx.fill();

    // Growlithe Color Palette
    const furMain = '#f97316';      // Vibrant orange-amber coat
    const furHighlight = '#fb923c'; // Light coat highlight
    const furDark = '#c2410c';      // Deep burnt-orange shading
    const furCream = '#fef3c7';     // Fluffy cream mane, head-tuft & tail
    const stripeBlack = '#1e293b';  // Signature black tiger stripes
    const noseBlack = '#0f172a';    // Dark nose & eyes

    if (direction === 'down') {
      // Fluffy cream tail wagging behind
      ctx.fillStyle = furCream;
      ctx.fillRect(14 + tailWag, 15, 4, 5);

      // Back paws
      ctx.fillStyle = furDark;
      ctx.fillRect(8, 27 + bob, 4, 4);
      ctx.fillRect(20, 27 + bob, 4, 4);

      // Torso with black tiger stripes
      ctx.fillStyle = furMain;
      ctx.beginPath();
      ctx.roundRect(9, 18 + bob, 14, 11, 4);
      ctx.fill();
      ctx.fillStyle = stripeBlack;
      ctx.fillRect(9, 21 + bob, 3, 2);
      ctx.fillRect(20, 21 + bob, 3, 2);

      // Fluffy Cream Mane / Chest Ruff
      ctx.fillStyle = furCream;
      ctx.beginPath();
      ctx.roundRect(11, 17 + bob, 10, 9, 4);
      ctx.fill();

      // Front 2 Paws
      ctx.fillStyle = furHighlight;
      ctx.fillRect(10 + pawOffset, 27 + bob, 4, 4);
      ctx.fillRect(18 - pawOffset, 27 + bob, 4, 4);

      // Growlithe Head
      ctx.fillStyle = furMain;
      ctx.beginPath();
      ctx.roundRect(8, 8 + bob, 16, 11, 5);
      ctx.fill();

      // Fluffy Cream Head Tuft (Signature Growlithe crest)
      ctx.fillStyle = furCream;
      ctx.beginPath();
      ctx.roundRect(11, 5 + bob, 10, 5, 3);
      ctx.fill();

      // Rounded Alert Ears with dark interior
      ctx.fillStyle = furDark;
      ctx.fillRect(7, 8 + bob, 3, 5);
      ctx.fillRect(22, 8 + bob, 3, 5);

      // Snout & Cute Black Nose
      ctx.fillStyle = furCream;
      ctx.beginPath();
      ctx.roundRect(12, 13 + bob, 8, 4, 2);
      ctx.fill();
      ctx.fillStyle = noseBlack;
      ctx.fillRect(15, 13 + bob, 2, 2);

      // Sparkling Eyes
      ctx.fillStyle = noseBlack;
      ctx.fillRect(11, 11 + bob, 3, 3);
      ctx.fillRect(18, 11 + bob, 3, 3);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(11, 11 + bob, 1, 1);
      ctx.fillRect(18, 11 + bob, 1, 1);
    } else if (direction === 'up') {
      // Fluffy Cream Tail
      ctx.fillStyle = furCream;
      ctx.beginPath();
      ctx.roundRect(13 + tailWag, 12, 6, 8, 3);
      ctx.fill();

      // Rear Body with Tiger Stripes
      ctx.fillStyle = furMain;
      ctx.beginPath();
      ctx.roundRect(9, 18 + bob, 14, 10, 4);
      ctx.fill();
      ctx.fillStyle = stripeBlack;
      ctx.fillRect(10, 20 + bob, 4, 2);
      ctx.fillRect(18, 20 + bob, 4, 2);
      ctx.fillRect(12, 24 + bob, 8, 2);

      // Paws
      ctx.fillStyle = furHighlight;
      ctx.fillRect(8 - pawOffset, 27 + bob, 4, 4);
      ctx.fillRect(20 + pawOffset, 27 + bob, 4, 4);

      // Back of Head & Cream Head Tuft
      ctx.fillStyle = furMain;
      ctx.beginPath();
      ctx.roundRect(8, 7 + bob, 16, 11, 5);
      ctx.fill();
      ctx.fillStyle = furCream;
      ctx.fillRect(12, 5 + bob, 8, 4);
      ctx.fillStyle = furDark;
      ctx.fillRect(7, 8 + bob, 3, 5);
      ctx.fillRect(22, 8 + bob, 3, 5);
    } else {
      ctx.save();
      if (direction === 'right') {
        ctx.translate(32, 0);
        ctx.scale(-1, 1);
      }

      // Fluffy Cream Tail pointing back
      ctx.fillStyle = furCream;
      ctx.beginPath();
      ctx.roundRect(22, 14 + bob + tailWag, 6, 6, 3);
      ctx.fill();

      // Horizontal Body with Tiger Stripes
      ctx.fillStyle = furMain;
      ctx.beginPath();
      ctx.roundRect(10, 17 + bob, 13, 9, 3);
      ctx.fill();
      ctx.fillStyle = stripeBlack;
      ctx.fillRect(14, 18 + bob, 2, 5);
      ctx.fillRect(18, 18 + bob, 2, 5);

      // Fluffy Cream Chest Ruff
      ctx.fillStyle = furCream;
      ctx.fillRect(8, 17 + bob, 5, 7);

      // 4 Paws in profile
      ctx.fillStyle = furDark;
      ctx.fillRect(10 - pawOffset, 26 + bob, 3, 5);
      ctx.fillRect(20 + pawOffset, 26 + bob, 3, 5);
      ctx.fillStyle = furHighlight;
      ctx.fillRect(8 + pawOffset, 27 + bob, 4, 4);
      ctx.fillRect(19 - pawOffset, 27 + bob, 4, 4);

      // Head facing left
      ctx.fillStyle = furMain;
      ctx.beginPath();
      ctx.roundRect(6, 9 + bob, 12, 10, 4);
      ctx.fill();
      // Cream Head Tuft & Ear
      ctx.fillStyle = furCream;
      ctx.fillRect(7, 6 + bob, 8, 4);
      ctx.fillStyle = furDark;
      ctx.fillRect(14, 9 + bob, 3, 6);

      // Snout & Black Nose
      ctx.fillStyle = furCream;
      ctx.fillRect(3, 14 + bob, 4, 4);
      ctx.fillStyle = noseBlack;
      ctx.fillRect(2, 13 + bob, 3, 2);

      // Eye
      ctx.fillStyle = noseBlack;
      ctx.fillRect(7, 11 + bob, 3, 3);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(7, 11 + bob, 1, 1);

      ctx.restore();
    }

    this.cache.set(key, c);
    return c;
  }

  private getCharacterPalette(type: string) {
    switch (type) {
      case 'player': // Monkey D. Luffy (One Piece)
        return {
          hat: '#facc15',      // Straw Hat yellow
          hatBrim: '#eab308',  // Straw Hat brim
          hair: '#0f172a',     // Jet black hair
          skin: '#fed7aa',
          shirt: '#dc2626',    // Red open vest
          accent: '#facc15',   // Yellow waist sash
          pants: '#1d4ed8',    // Blue denim shorts
          shoes: '#92400e',    // Brown sandals
          eyeColor: '#0f172a',
        };
      case 'scientist': // Naruto Uzumaki (Naruto)
        return {
          hat: '#1e3a8a',
          hatBrim: '#cbd5e1',
          hair: '#facc15',     // Spiky golden hair
          skin: '#fed7aa',
          shirt: '#f97316',    // Shippuden orange jumpsuit
          accent: '#0f172a',   // Black shoulders
          pants: '#f97316',
          shoes: '#1e3a8a',    // Blue ninja sandals
          eyeColor: '#38bdf8', // Blue eyes
        };
      case 'nurse': // Tsunade (Naruto)
        return {
          hat: '#22c55e',
          hatBrim: '#16a34a',
          hair: '#fde047',     // Blonde twin ponytails
          skin: '#ffedd5',
          shirt: '#22c55e',    // Lime-green haori coat
          accent: '#475569',   // Grey kimono
          pants: '#475569',
          shoes: '#1e293b',
          eyeColor: '#b45309', // Warm amber eyes
        };
      case 'clerk': // Makima (Chainsaw Man)
        return {
          hat: '#e11d48',
          hatBrim: '#9f1239',
          hair: '#e11d48',     // Coral-red braided hair
          skin: '#ffedd5',
          shirt: '#1e293b',    // Dark trench coat
          accent: '#f8fafc',   // White dress shirt
          pants: '#0f172a',    // Black suit trousers
          shoes: '#0f172a',
          eyeColor: '#facc15', // Golden ringed eyes
        };
      case 'gymleader': // Ichigo Kurosaki (Bleach)
        return {
          hat: '#0f172a',
          hatBrim: '#f97316',
          hair: '#f97316',     // Spiky vibrant orange hair
          skin: '#fed7aa',
          shirt: '#0f172a',    // Black Shihakusho robes
          accent: '#dc2626',   // Red Zangetsu strap
          pants: '#0f172a',    // Wide black hakama
          shoes: '#92400e',    // Straw sandals
          eyeColor: '#b45309', // Brown-amber eyes
        };
      case 'arcade': // Satoru Gojo (Jujutsu Kaisen)
        return {
          hat: '#090d16',
          hatBrim: '#1e293b',
          hair: '#f8fafc',     // Snow-white spiky hair
          skin: '#ffedd5',
          shirt: '#1e293b',    // Dark navy jujutsu uniform
          accent: '#facc15',   // Gold uniform button
          pants: '#0f172a',
          shoes: '#090d16',
          eyeColor: '#38bdf8',
        };
      default:
        return {
          hat: '#64748b',
          hatBrim: '#475569',
          hair: '#334155',
          skin: '#fed7aa',
          shirt: '#0ea5e9',
          accent: '#38bdf8',
          pants: '#1e293b',
          shoes: '#0f172a',
          eyeColor: '#38bdf8',
        };
    }
  }

  // --- Buildings ---

  // --- 2.5D Volumetric Oblique Buildings ---

  // --- Ultra-Detailed Stylized 2.5D Buildings ---

  /**
   * Generates an Anime-Inspired 4x3 tile Sakura Healing Pavilion (Pokédex Center)
   * Width: 128px, Height: 96px
   */
  public getPokemonCenter(): HTMLCanvasElement {
    const key = 'bld_25d_poke_center_anime';
    if (this.cache.has(key)) return this.cache.get(key)!;

    const [c, ctx] = this.createCanvas(128, 96);

    // 1. Soft Ambient Ground Shadow
    ctx.fillStyle = 'rgba(15, 23, 42, 0.45)';
    ctx.beginPath();
    ctx.ellipse(64, 92, 62, 10, 0, 0, Math.PI * 2);
    ctx.fill();

    // 2. Right Lateral Wall (shadow depth)
    ctx.fillStyle = '#94a3b8';
    ctx.fillRect(116, 36, 8, 56);
    ctx.fillStyle = '#64748b';
    ctx.fillRect(116, 76, 8, 16);

    // 3. Front Washi-Plaster & Cedar Timber Facade
    ctx.fillStyle = '#fefce8';
    ctx.fillRect(8, 36, 108, 56);
    ctx.fillStyle = '#78350f'; // Dark timber beams
    ctx.fillRect(8, 36, 4, 56);
    ctx.fillRect(112, 36, 4, 56);
    ctx.fillRect(8, 74, 108, 2);

    // Lower granite foundation
    ctx.fillStyle = '#cbd5e1';
    ctx.fillRect(8, 76, 108, 16);
    ctx.fillStyle = '#94a3b8';
    ctx.fillRect(8, 76, 108, 2);

    // 4. Curved Japanese Vermilion Kawara Roof with Upturned Eaves
    ctx.fillStyle = '#991b1b';
    ctx.beginPath();
    ctx.moveTo(0, 38);
    ctx.lineTo(22, 6);
    ctx.lineTo(106, 6);
    ctx.lineTo(128, 38);
    ctx.closePath();
    ctx.fill();

    const shingleRows = [
      { y: 8, x1: 21, x2: 107, h: 5 },
      { y: 14, x1: 17, x2: 111, h: 5 },
      { y: 20, x1: 13, x2: 115, h: 5 },
      { y: 26, x1: 9, x2: 119, h: 5 },
      { y: 32, x1: 4, x2: 124, h: 5 },
    ];
    for (const r of shingleRows) {
      ctx.fillStyle = '#dc2626';
      ctx.fillRect(r.x1, r.y, r.x2 - r.x1, r.h);
      ctx.fillStyle = '#f87171';
      ctx.fillRect(r.x1, r.y, r.x2 - r.x1, 1);
      ctx.fillStyle = '#7f1d1d';
      for (let sx = r.x1 + 8; sx < r.x2 - 4; sx += 10) {
        ctx.fillRect(sx, r.y, 1, r.h);
      }
    }

    // White ornamental ridge beam & upturned eave tips
    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(22, 5, 84, 3);
    ctx.fillRect(0, 36, 128, 4);
    ctx.fillStyle = '#f59e0b'; // Gold roof finials
    ctx.fillRect(20, 4, 4, 4);
    ctx.fillRect(104, 4, 4, 4);

    // 5. Glowing Gold-Framed Pokéball Crest
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    ctx.beginPath();
    ctx.arc(64, 23, 15, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#facc15';
    ctx.beginPath();
    ctx.arc(64, 21, 14, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ef4444';
    ctx.beginPath();
    ctx.arc(64, 21, 12, Math.PI, 0);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(64, 21, 12, 0, Math.PI);
    ctx.fill();
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(52, 20, 24, 2);
    ctx.beginPath();
    ctx.arc(64, 21, 4.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#38bdf8';
    ctx.beginPath();
    ctx.arc(64, 21, 2.5, 0, Math.PI * 2);
    ctx.fill();

    // 6. Sliding Shoji-Glass Entrance Doors + Hanging Paper Lanterns
    ctx.fillStyle = '#451a03';
    ctx.fillRect(45, 48, 38, 46);
    ctx.fillStyle = '#7dd3fc';
    ctx.fillRect(48, 51, 32, 43);
    ctx.fillStyle = '#78350f'; // Shoji lattice
    ctx.fillRect(63, 51, 2, 43);
    ctx.fillRect(48, 66, 32, 2);
    ctx.fillRect(48, 80, 32, 2);

    // Flanking glowing Chōchin paper lanterns
    for (const lx of [39, 84]) {
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(lx + 1, 41, 3, 2);
      ctx.fillStyle = '#fef08a';
      ctx.fillRect(lx, 43, 5, 8);
      ctx.fillStyle = '#ef4444';
      ctx.fillRect(lx, 43, 5, 2);
      ctx.fillRect(lx, 49, 5, 2);
    }

    // 7. Shoji Timber Windows
    const windows = [14, 88];
    for (const wx of windows) {
      ctx.fillStyle = '#451a03';
      ctx.fillRect(wx - 1, 45, 26, 26);
      ctx.fillStyle = '#bae6fd';
      ctx.fillRect(wx, 46, 24, 24);
      ctx.fillStyle = '#78350f';
      ctx.fillRect(wx + 11, 46, 2, 24);
      ctx.fillRect(wx, 57, 24, 2);
    }

    this.cache.set(key, c);
    return c;
  }

  /**
   * Generates an Anime-Inspired 4x3 tile Japanese Konbini / Tech Mart
   * Width: 128px, Height: 96px
   */
  public getPokeMart(): HTMLCanvasElement {
    const key = 'bld_25d_poke_mart_anime';
    if (this.cache.has(key)) return this.cache.get(key)!;

    const [c, ctx] = this.createCanvas(128, 96);

    ctx.fillStyle = 'rgba(15, 23, 42, 0.45)';
    ctx.beginPath();
    ctx.ellipse(64, 92, 62, 10, 0, 0, Math.PI * 2);
    ctx.fill();

    // Right Lateral Wall
    ctx.fillStyle = '#64748b';
    ctx.fillRect(116, 36, 8, 56);
    ctx.fillStyle = '#475569';
    ctx.fillRect(116, 76, 8, 16);

    // Front Wall (Warm cream plaster & wood trim)
    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(8, 36, 108, 56);
    ctx.fillStyle = '#cbd5e1';
    ctx.fillRect(8, 76, 108, 16);

    // Cobalt-Blue Japanese Kawara Roof
    ctx.fillStyle = '#1e3a8a';
    ctx.beginPath();
    ctx.moveTo(0, 38);
    ctx.lineTo(22, 6);
    ctx.lineTo(106, 6);
    ctx.lineTo(128, 38);
    ctx.closePath();
    ctx.fill();

    const martShingleRows = [
      { y: 8, x1: 21, x2: 107, h: 5 },
      { y: 14, x1: 17, x2: 111, h: 5 },
      { y: 20, x1: 13, x2: 115, h: 5 },
      { y: 26, x1: 9, x2: 119, h: 5 },
      { y: 32, x1: 4, x2: 124, h: 5 },
    ];
    for (const r of martShingleRows) {
      ctx.fillStyle = '#2563eb';
      ctx.fillRect(r.x1, r.y, r.x2 - r.x1, r.h);
      ctx.fillStyle = '#60a5fa';
      ctx.fillRect(r.x1, r.y, r.x2 - r.x1, 1);
      ctx.fillStyle = '#1d4ed8';
      for (let sx = r.x1 + 8; sx < r.x2 - 4; sx += 10) {
        ctx.fillRect(sx, r.y, 1, r.h);
      }
    }

    // Gold Eave & Ridge Trim
    ctx.fillStyle = '#facc15';
    ctx.fillRect(0, 36, 128, 4);
    ctx.fillStyle = '#a16207';
    ctx.fillRect(0, 40, 128, 2);

    // Neon Anime "MART" Signboard
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    ctx.fillRect(40, 14, 48, 20);
    ctx.fillStyle = '#1e3a8a';
    ctx.fillRect(38, 12, 48, 20);
    ctx.fillStyle = '#3b82f6';
    ctx.fillRect(40, 14, 44, 16);
    ctx.fillStyle = '#fef08a';
    ctx.fillRect(40, 14, 44, 1);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 10px monospace';
    ctx.fillText('MART', 48, 26);

    // Entrance with Hanging Blue Japanese Noren Curtain
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(48, 48, 32, 46);
    ctx.fillStyle = '#93c5fd';
    ctx.fillRect(50, 51, 28, 43);
    ctx.fillStyle = '#1d4ed8';
    ctx.fillRect(63, 51, 2, 43);

    // 3-panel blue Noren curtain above door
    for (let nx = 49; nx < 78; nx += 10) {
      ctx.fillStyle = '#1d4ed8';
      ctx.fillRect(nx, 48, 9, 10);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(nx + 3, 51, 3, 3);
    }

    // Showcase Displays
    const martWindows = [14, 86];
    for (const wx of martWindows) {
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(wx - 1, 47, 26, 26);
      ctx.fillStyle = '#bfdbfe';
      ctx.fillRect(wx, 48, 24, 24);
      ctx.fillStyle = '#ef4444';
      ctx.fillRect(wx + 3, 62, 5, 5);
      ctx.fillStyle = '#8b5cf6';
      ctx.fillRect(wx + 10, 60, 4, 7);
      ctx.fillStyle = '#f59e0b';
      ctx.fillRect(wx + 16, 62, 5, 5);
    }

    this.cache.set(key, c);
    return c;
  }

  /**
   * Generates a Grand 5x4 tile Anime Dojo / Castle Arena (Silicon Gym)
   * Width: 160px, Height: 128px
   */
  public getSiliconGym(): HTMLCanvasElement {
    const key = 'bld_25d_silicon_gym_anime';
    if (this.cache.has(key)) return this.cache.get(key)!;

    const [c, ctx] = this.createCanvas(160, 128);

    // 1. Ground Shadow
    ctx.fillStyle = 'rgba(15, 23, 42, 0.5)';
    ctx.beginPath();
    ctx.ellipse(80, 124, 78, 12, 0, 0, Math.PI * 2);
    ctx.fill();

    // 2. Lateral Wall
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(146, 38, 10, 86);

    // 3. Dark Slate & Plaster Dojo Wall
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(8, 38, 138, 86);
    ctx.fillStyle = '#334155';
    for (let y = 42; y < 120; y += 12) {
      ctx.fillRect(8, y, 138, 1);
    }

    // 4. Majestic Upturned Japanese Dojo Castle Roof
    ctx.fillStyle = '#090d16';
    ctx.beginPath();
    ctx.moveTo(0, 40);
    ctx.lineTo(24, 14);
    ctx.lineTo(80, 2);
    ctx.lineTo(136, 14);
    ctx.lineTo(160, 40);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = '#1e293b';
    ctx.beginPath();
    ctx.moveTo(10, 38);
    ctx.lineTo(80, 8);
    ctx.lineTo(150, 38);
    ctx.closePath();
    ctx.fill();

    // Golden Shachihoko / Dojo Ridge Trim
    ctx.fillStyle = '#f59e0b';
    ctx.fillRect(0, 38, 160, 4);
    ctx.fillRect(26, 2, 4, 6);
    ctx.fillRect(130, 2, 4, 6);
    ctx.fillStyle = '#fef08a';
    ctx.fillRect(0, 38, 160, 1);

    // 5. Four Vermilion-Crimson Shrine/Dojo Pillars
    const gymPillars = [14, 44, 102, 132];
    for (const px of gymPillars) {
      ctx.fillStyle = 'rgba(0,0,0,0.4)';
      ctx.fillRect(px + 4, 46, 20, 78);

      ctx.fillStyle = '#b91c1c';
      ctx.fillRect(px, 46, 16, 78);
      ctx.fillStyle = '#ef4444';
      ctx.fillRect(px + 2, 46, 4, 78);
      ctx.fillStyle = '#7f1d1d';
      ctx.fillRect(px + 12, 46, 4, 78);

      // Gold & black pillar caps
      ctx.fillStyle = '#f59e0b';
      ctx.fillRect(px - 2, 44, 20, 4);
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(px - 2, 120, 20, 4);
    }

    // 6. Gold Embossed "BMS" Dojo Crest
    ctx.fillStyle = 'rgba(0,0,0,0.45)';
    ctx.beginPath();
    ctx.arc(80, 24, 16, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#b45309';
    ctx.beginPath();
    ctx.arc(80, 22, 15, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#f59e0b';
    ctx.beginPath();
    ctx.arc(80, 22, 13, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#fef08a';
    ctx.beginPath();
    ctx.arc(77, 18, 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#1e293b';
    ctx.font = 'bold 11px monospace';
    ctx.fillText('BMS', 71, 26);

    // 7. Heavy Dojo Double Doors & Glowing Lanterns
    ctx.fillStyle = '#020617';
    ctx.fillRect(66, 72, 28, 52);
    ctx.fillStyle = '#78350f';
    ctx.fillRect(68, 74, 24, 50);
    ctx.fillStyle = '#f59e0b';
    ctx.fillRect(72, 80, 4, 4);
    ctx.fillRect(84, 80, 4, 4);
    ctx.fillRect(72, 98, 4, 10);
    ctx.fillRect(84, 98, 4, 10);

    // Hanging Paper Lanterns beside Dojo Door
    for (const lx of [58, 97]) {
      ctx.fillStyle = '#fef08a';
      ctx.fillRect(lx, 68, 5, 9);
      ctx.fillStyle = '#dc2626';
      ctx.fillRect(lx, 68, 5, 2);
      ctx.fillRect(lx, 75, 5, 2);
    }

    this.cache.set(key, c);
    return c;
  }

  /**
   * Generates an Anime Cyber-Lab / Capsule-Tech 5x3 tile Research Lab
   * Width: 160px, Height: 96px
   */
  public getResearchLab(): HTMLCanvasElement {
    const key = 'bld_25d_research_lab_anime';
    if (this.cache.has(key)) return this.cache.get(key)!;

    const [c, ctx] = this.createCanvas(160, 96);

    ctx.fillStyle = 'rgba(15, 23, 42, 0.45)';
    ctx.beginPath();
    ctx.ellipse(80, 92, 76, 10, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#64748b';
    ctx.fillRect(146, 32, 10, 60);

    // Clean White & Cyan Anime Sci-Fi Facade
    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(8, 32, 138, 60);
    ctx.fillStyle = '#0ea5e9';
    ctx.fillRect(8, 34, 138, 2);
    ctx.fillStyle = '#cbd5e1';
    for (let x = 8; x < 146; x += 18) {
      ctx.fillRect(x, 36, 1, 56);
    }

    // Rooftop with Solar Array & Communications Mast
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(4, 20, 150, 14);
    ctx.fillStyle = '#0284c7';
    ctx.fillRect(4, 31, 150, 3);

    for (let x = 16; x < 60; x += 14) {
      ctx.fillStyle = '#1e3a8a';
      ctx.fillRect(x, 8, 12, 12);
      ctx.fillStyle = '#38bdf8';
      ctx.fillRect(x + 1, 9, 10, 1);
      ctx.fillRect(x + 5, 8, 1, 12);
    }

    ctx.fillStyle = '#94a3b8';
    ctx.fillRect(130, 2, 4, 20);
    ctx.fillStyle = '#cbd5e1';
    ctx.beginPath();
    ctx.arc(126, 12, 8, -Math.PI / 2, Math.PI / 2);
    ctx.fill();
    ctx.fillStyle = '#ef4444';
    ctx.fillRect(129, 0, 6, 5);
    ctx.fillStyle = '#fca5a5';
    ctx.fillRect(131, 1, 2, 2);

    // Glowing Neon "AI LAB" Sign
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    ctx.fillRect(58, 25, 44, 16);
    ctx.fillStyle = '#0284c7';
    ctx.fillRect(56, 23, 44, 16);
    ctx.fillStyle = '#38bdf8';
    ctx.fillRect(57, 24, 42, 1);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 10px monospace';
    ctx.fillText('AI LAB', 62, 35);

    // Sliding Air-Lock Doors
    ctx.fillStyle = '#020617';
    ctx.fillRect(66, 48, 28, 44);
    ctx.fillStyle = '#38bdf8';
    ctx.fillRect(68, 50, 24, 42);
    ctx.fillStyle = '#0284c7';
    ctx.fillRect(79, 50, 2, 42);

    // Server Bays
    const serverBays = [16, 104];
    for (const bx of serverBays) {
      ctx.fillStyle = '#020617';
      ctx.fillRect(bx, 44, 38, 28);
      ctx.fillStyle = '#1e293b';
      ctx.fillRect(bx + 2, 46, 34, 24);
      for (let y = 48; y < 68; y += 4) {
        ctx.fillStyle = '#22c55e';
        ctx.fillRect(bx + 4, y, 16, 2);
        ctx.fillStyle = '#38bdf8';
        ctx.fillRect(bx + 22, y, 12, 2);
      }
    }

    this.cache.set(key, c);
    return c;
  }

  /**
   * Generates an Akihabara-Inspired 4x3 tile Anime Arcade Center
   * Width: 128px, Height: 96px
   */
  public getArcadeBuilding(): HTMLCanvasElement {
    const key = 'bld_25d_arcade_anime';
    if (this.cache.has(key)) return this.cache.get(key)!;

    const [c, ctx] = this.createCanvas(128, 96);

    ctx.fillStyle = 'rgba(15, 23, 42, 0.45)';
    ctx.beginPath();
    ctx.ellipse(64, 92, 62, 10, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#0f172a';
    ctx.fillRect(116, 32, 8, 60);

    // Akihabara Dark Indigo Wall with Neon Trim
    ctx.fillStyle = '#1e1b4b';
    ctx.fillRect(8, 32, 108, 60);

    // Striped Neon Awning
    ctx.fillStyle = '#8b5cf6';
    ctx.fillRect(2, 20, 124, 16);
    ctx.fillStyle = '#ec4899';
    for (let x = 2; x < 124; x += 16) {
      ctx.fillRect(x, 20, 8, 16);
    }
    ctx.fillStyle = '#f472b6';
    ctx.fillRect(2, 35, 124, 2);
    ctx.fillStyle = 'rgba(0,0,0,0.45)';
    ctx.fillRect(2, 37, 124, 4);

    // Glowing "ARCADE" Marquee
    ctx.fillStyle = 'rgba(0,0,0,0.45)';
    ctx.fillRect(36, 8, 56, 16);
    ctx.fillStyle = '#831843';
    ctx.fillRect(34, 6, 56, 16);
    ctx.fillStyle = '#f43f5e';
    ctx.fillRect(35, 7, 54, 14);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 10px monospace';
    ctx.fillText('ARCADE', 42, 18);

    // Neon Entrance Portal
    ctx.fillStyle = '#020617';
    ctx.fillRect(48, 48, 32, 44);
    ctx.fillStyle = '#a855f7';
    ctx.fillRect(50, 50, 28, 42);
    ctx.fillStyle = '#c084fc';
    ctx.fillRect(53, 53, 22, 2);

    // Retro CRT Cabinet Showcases
    const arcadeWindows = [14, 88];
    for (const wx of arcadeWindows) {
      ctx.fillStyle = '#020617';
      ctx.fillRect(wx, 46, 26, 28);
      ctx.fillStyle = '#312e81';
      ctx.fillRect(wx + 3, 50, 20, 22);
      ctx.fillStyle = '#f59e0b';
      ctx.fillRect(wx + 5, 51, 16, 4);
      ctx.fillStyle = '#38bdf8';
      ctx.fillRect(wx + 5, 57, 16, 10);
      ctx.fillStyle = '#ef4444';
      ctx.fillRect(wx + 9, 69, 3, 3);
    }

    this.cache.set(key, c);
    return c;
  }

  /**
   * Generates a Traditional Anime Japanese Machiya Residence (Aritro's House)
   * Width: 128px, Height: 96px
   */
  public getHouseBuilding(): HTMLCanvasElement {
    const key = 'bld_25d_house_anime';
    if (this.cache.has(key)) return this.cache.get(key)!;

    const [c, ctx] = this.createCanvas(128, 96);

    // 1. Soft Ground Shadow
    ctx.fillStyle = 'rgba(15, 23, 42, 0.45)';
    ctx.beginPath();
    ctx.ellipse(64, 92, 62, 10, 0, 0, Math.PI * 2);
    ctx.fill();

    // 2. Right Lateral Wall
    ctx.fillStyle = '#94a3b8';
    ctx.fillRect(116, 36, 8, 56);

    // 3. Warm Cream Washi Plaster & Cedar Timber Facade
    ctx.fillStyle = '#fef3c7';
    ctx.fillRect(8, 36, 108, 56);

    // Cedar vertical beams & lower dark-wood kōshi lattice
    ctx.fillStyle = '#78350f';
    ctx.fillRect(8, 36, 4, 56);
    ctx.fillRect(112, 36, 4, 56);
    ctx.fillRect(8, 72, 108, 2);
    ctx.fillStyle = '#451a03';
    ctx.fillRect(8, 74, 108, 18);
    ctx.fillStyle = '#92400e';
    for (let lx = 12; lx < 112; lx += 6) {
      ctx.fillRect(lx, 74, 2, 18);
    }

    // 4. Curved Dark Charcoal Kawara Tiled Roof
    ctx.fillStyle = '#1e293b';
    ctx.beginPath();
    ctx.moveTo(0, 38);
    ctx.lineTo(22, 6);
    ctx.lineTo(106, 6);
    ctx.lineTo(128, 38);
    ctx.closePath();
    ctx.fill();

    const houseShingleRows = [
      { y: 8, x1: 21, x2: 107, h: 5 },
      { y: 14, x1: 17, x2: 111, h: 5 },
      { y: 20, x1: 13, x2: 115, h: 5 },
      { y: 26, x1: 9, x2: 119, h: 5 },
      { y: 32, x1: 4, x2: 124, h: 5 },
    ];
    for (const r of houseShingleRows) {
      ctx.fillStyle = '#334155';
      ctx.fillRect(r.x1, r.y, r.x2 - r.x1, r.h);
      ctx.fillStyle = '#64748b';
      ctx.fillRect(r.x1, r.y, r.x2 - r.x1, 1);
      ctx.fillStyle = '#0f172a';
      for (let sx = r.x1 + 8; sx < r.x2 - 4; sx += 10) {
        ctx.fillRect(sx, r.y, 1, r.h);
      }
    }

    // White Roof Ridge & Upturned Eave Trim
    ctx.fillStyle = '#e2e8f0';
    ctx.fillRect(22, 5, 84, 3);
    ctx.fillRect(0, 36, 128, 4);
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(0, 40, 128, 2);

    // 5. Traditional Chimneystack
    ctx.fillStyle = '#78350f';
    ctx.fillRect(92, 2, 12, 18);
    ctx.fillStyle = '#451a03';
    ctx.fillRect(100, 2, 4, 18);
    ctx.fillStyle = '#cbd5e1';
    ctx.fillRect(90, 0, 16, 3);

    // 6. Japanese Sliding Cedar Door with Warm Noren & Lantern
    ctx.fillStyle = '#020617';
    ctx.fillRect(50, 52, 28, 40);
    ctx.fillStyle = '#78350f';
    ctx.fillRect(52, 54, 24, 38);
    ctx.fillStyle = '#fef08a'; // Warm shoji door panels
    ctx.fillRect(55, 58, 7, 14);
    ctx.fillRect(66, 58, 7, 14);

    // Crimson Noren banner above door
    ctx.fillStyle = '#dc2626';
    ctx.fillRect(51, 50, 12, 8);
    ctx.fillRect(65, 50, 12, 8);

    // Glowing paper lantern on porch
    ctx.fillStyle = '#fef08a';
    ctx.fillRect(43, 52, 5, 8);
    ctx.fillStyle = '#ef4444';
    ctx.fillRect(43, 52, 5, 2);
    ctx.fillRect(43, 58, 5, 2);

    // 7. Warm Glowing Shoji Windows
    const houseWindows = [16, 88];
    for (const wx of houseWindows) {
      ctx.fillStyle = '#451a03';
      ctx.fillRect(wx - 1, 45, 26, 26);
      ctx.fillStyle = '#fef08a';
      ctx.fillRect(wx, 46, 24, 24);
      ctx.fillStyle = '#78350f';
      ctx.fillRect(wx + 11, 46, 2, 24);
      ctx.fillRect(wx, 57, 24, 2);
      ctx.fillRect(wx + 5, 46, 1, 24);
      ctx.fillRect(wx + 18, 46, 1, 24);
    }

    this.cache.set(key, c);
    return c;
  }

  /**
   * Generates a 2.5D Mega Jumbotron Outdoor Town Screen (128x96 px)
   * High-definition 4-tile wide stadium display showing live rotating project showcases
   */
  public getMegaJumbotronTV(): HTMLCanvasElement {
    const key = 'bldg_jumbotron_frame_hd_128';
    if (this.cache.has(key)) return this.cache.get(key)!;

    const [c, ctx] = this.createCanvas(128, 96);

    // 1. Heavy Industrial Ground Shadow (grounded at y: 88..94)
    ctx.fillStyle = 'rgba(15, 23, 42, 0.45)';
    ctx.beginPath();
    ctx.ellipse(64, 90, 58, 6, 0, 0, Math.PI * 2);
    ctx.fill();

    // 2. Heavy Dual Support Steel Pillars (row 14: y: 64..92)
    // Left Pillar (x: 24..38)
    ctx.fillStyle = '#334155';
    ctx.fillRect(24, 66, 14, 26);
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(32, 66, 6, 26);
    // Steel base plate & bolts
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(22, 88, 18, 4);
    ctx.fillStyle = '#94a3b8';
    ctx.fillRect(25, 76, 3, 3);
    ctx.fillRect(33, 76, 3, 3);

    // Right Pillar (x: 90..104)
    ctx.fillStyle = '#334155';
    ctx.fillRect(90, 66, 14, 26);
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(98, 66, 6, 26);
    // Steel base plate & bolts
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(88, 88, 18, 4);
    ctx.fillStyle = '#94a3b8';
    ctx.fillRect(91, 76, 3, 3);
    ctx.fillRect(99, 76, 3, 3);

    // Cross-truss support beam between pillars
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(38, 72, 52, 4);
    ctx.fillStyle = '#334155';
    ctx.fillRect(38, 73, 52, 2);

    // 3. Main Monitor Chassis / Heavy Metallic Bezel (124x68 px, y: 2..70)
    ctx.fillStyle = '#090d16';
    ctx.beginPath();
    ctx.roundRect(2, 2, 124, 68, 5);
    ctx.fill();

    // Metallic Outer Bezel highlight
    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 1.5;
    ctx.stroke();

    // Top Header Banner: "⚡ PALLET CLOUD TV • LIVE SHOWCASE ⚡"
    ctx.fillStyle = '#0284c7';
    ctx.fillRect(5, 4, 118, 7);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 5.5px monospace';
    ctx.fillText('⚡ PALLET CLOUD TV • LIVE SHOWCASE ⚡', 12, 10);

    // Live ON-AIR blinking LED housing
    ctx.fillStyle = '#ef4444';
    ctx.beginPath();
    ctx.arc(116, 7.5, 2.5, 0, Math.PI * 2);
    ctx.fill();

    // Inner Display Recess Housing (Screen area: x: 6, y: 12, w: 116, h: 52)
    ctx.fillStyle = '#000000';
    ctx.fillRect(6, 12, 116, 52);

    // Dual stereo speakers underneath display (y: 65)
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(6, 65, 116, 3);
    for (let x = 10; x < 118; x += 4) {
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(x, 65, 2, 3);
    }

    this.cache.set(key, c);
    return c;
  }

  /**
   * Generates a 2.5D Anime Shrine Spirit-Lotus Fountain (64x52 px)
   */
  public getTownFountain(): HTMLCanvasElement {
    const key = 'scenery_fountain_anime';
    if (this.cache.has(key)) return this.cache.get(key)!;

    const [c, ctx] = this.createCanvas(64, 52);

    // 1. Circular Ground Shadow
    ctx.fillStyle = 'rgba(15, 23, 42, 0.4)';
    ctx.beginPath();
    ctx.ellipse(32, 44, 28, 7, 0, 0, Math.PI * 2);
    ctx.fill();

    // 2. Dark Granite Shrine Basin Ring
    ctx.fillStyle = '#475569';
    ctx.beginPath();
    ctx.ellipse(32, 36, 28, 14, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#94a3b8';
    ctx.beginPath();
    ctx.ellipse(32, 34, 26, 12, 0, 0, Math.PI * 2);
    ctx.fill();

    // Glowing Spirit Azure Water
    ctx.fillStyle = '#0284c7';
    ctx.beginPath();
    ctx.ellipse(32, 35, 23, 10, 0, 0, Math.PI * 2);
    ctx.fill();

    // Floating Pink Sakura / Lotus Petals on Water
    ctx.fillStyle = '#f472b6';
    ctx.fillRect(16, 34, 4, 2);
    ctx.fillRect(43, 37, 4, 2);
    ctx.fillStyle = '#fbcfe8';
    ctx.fillRect(22, 39, 3, 2);

    // 3. Central Shrine Pedestal with Gold Band
    ctx.fillStyle = '#334155';
    ctx.fillRect(28, 18, 8, 16);
    ctx.fillStyle = '#64748b';
    ctx.fillRect(28, 18, 3, 16);
    ctx.fillStyle = '#f59e0b';
    ctx.fillRect(27, 25, 10, 2);

    // Upper Lotus Stone Basin
    ctx.fillStyle = '#cbd5e1';
    ctx.beginPath();
    ctx.ellipse(32, 18, 12, 5, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#38bdf8';
    ctx.beginPath();
    ctx.ellipse(32, 17, 10, 3.5, 0, 0, Math.PI * 2);
    ctx.fill();

    // Luminous Spirit Orb at Apex
    ctx.fillStyle = '#38bdf8';
    ctx.beginPath();
    ctx.arc(32, 10, 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(31, 8, 2, 2);

    this.cache.set(key, c);
    return c;
  }

  /**
   * Generates a Japanese Tea-Garden Cedar Bench with Crimson Cloth (32x24 px)
   */
  public getParkBench(): HTMLCanvasElement {
    const key = 'tile_park_bench_anime';
    if (this.cache.has(key)) return this.cache.get(key)!;

    const [c, ctx] = this.createCanvas(32, 24);

    // Shadow
    ctx.fillStyle = 'rgba(15, 23, 42, 0.35)';
    ctx.fillRect(2, 18, 28, 4);

    // Dark Cedar Legs
    ctx.fillStyle = '#451a03';
    ctx.fillRect(4, 10, 3, 11);
    ctx.fillRect(25, 10, 3, 11);

    // Wooden Cedar Backrest
    ctx.fillStyle = '#78350f';
    ctx.fillRect(2, 4, 28, 3);
    ctx.fillRect(2, 8, 28, 3);
    ctx.fillStyle = '#b45309';
    ctx.fillRect(2, 4, 28, 1);
    ctx.fillRect(2, 8, 28, 1);

    // Traditional Crimson Tea-House Seat Cushion Runner
    ctx.fillStyle = '#b91c1c';
    ctx.fillRect(2, 12, 28, 4);
    ctx.fillStyle = '#ef4444';
    ctx.fillRect(2, 12, 28, 1);
    ctx.fillStyle = '#facc15'; // Gold edge trim
    ctx.fillRect(2, 15, 28, 1);

    this.cache.set(key, c);
    return c;
  }
}

export const spriteGenerator = new SpriteGenerator();
