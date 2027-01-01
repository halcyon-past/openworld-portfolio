# 🌐 Aritro Saha — 3D Open-World Portfolio

[![Next.js](https://img.shields.io/badge/Next.js-16.3-black?style=flat-square&logo=next.js)](https://nextjs.org/)
[![React](https://img.shields.io/badge/React-19-blue?style=flat-square&logo=react)](https://react.dev/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.0-blue?style=flat-square&logo=typescript)](https://www.typescriptlang.org/)
[![Three.js](https://img.shields.io/badge/Three.js-WebGL_3D-000000?style=flat-square&logo=three.js)](https://threejs.org/)
[![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-4.0-38bdf8?style=flat-square&logo=tailwindcss)](https://tailwindcss.com/)
[![Web Audio API](https://img.shields.io/badge/Audio-Web_Audio_API-orange?style=flat-square)](https://developer.mozilla.org/en-US/docs/Web/API/Web_Audio_API)

An interactive **3D open-world developer portfolio** set in **Pallet Cloud**, built with **Three.js**, **Next.js 16**, **React 19**, and **TypeScript**. Explore a full PBR-lit 3D town as **Monkey D. Luffy**, interact with anime NPCs (**Minato Namikaze**, **Sakura Haruno**, **Hinata Hyuga**, **Naruto Uzumaki**, **Aritro Saha**, and **Pikachu**), view live projects on the `1024×600` **Mega Jumbotron TV**, enter buildings via interactive `[ENTER / SPACE]` prompts, kick a physics-driven football, sit on park benches, play retro minigames in the **Developer Arcade**, or switch in one click to the executive **Recruiter Dossier**.

---

## 🌟 Key Highlights & 3D Architecture

### 🎮 3D Three.js Open-World Engine (`src/game/engine3d/`)
- **PBR Environment & ACES Filmic Pipeline**:
  - `EffectComposer` with conditional MSAA (`4x` on High, bypassed when Bloom is off), `UnrealBloomPass`, and `ACESFilmicToneMapping` (`OutputPass`).
  - Dynamic **Day / Sunset (default) / Night** lighting cycle with procedural sky dome, PMREM environment IBL, `PCFSoftShadowMap` directional sunlight, night starfield, 6 plaza streetlamps + cliff-top lantern, warm building porch lights, self-lit signboards, Sunset/Night fireflies, `360m × 360m` valley & mountain horizon, and soft-fading volumetric sun shafts.
  - Per-pixel terrain texture splatting (multi-scale meadow grass blades & clover, cobblestone paths with mortar relief, cliff rock, wet shoreline sheen) with PBR roughness modulation, plus alpha-cutout foliage cards for trees, bushes, and swaying wildflowers.
  - Custom PBR buildings with terracotta brick masonry, corrugated steel cladding, climbing ivy vines, framed double-leaf doors, and location-specific corkboard **Notice Boards**.
- **Planar-Reflected Pond, Flowing Fountain & Cliff Waterfall**:
  - South-West Pond with `Reflector` planar reflections, organic rough shoreline noise, directional current streaks, subtle shallow caustics, and swimming ducks.
  - Wishing Fountain on a travertine stone plaza pad with 4 parabolic flowing water arcs and animated cascade curtains, plus a curved 3D North-East cliff waterfall with a stone-rimmed plunge pool and damp shoreline collar.
- **Rigged 3D Characters & Procedural Locomotion**:
  - Playable **Luffy** (`luffy.glb`) with `idle`/`run` animation blending, upright bench-sitting leg IK, turn banking, and terrain slope alignment.
  - Anime NPCs (`minato.glb`, `sakura.glb`, `hinata.glb`, `naruto.glb`, `kakashi.glb`, `pikachu.glb`) with native idle clips, conversational gestures, and gentle local patrol.
- **Collision, Physics & Controls**:
  - Spatial-hashed AABB/capsule sliding collision for buildings, trees, water borders, cliffs, props, and NPCs, plus walkable North-East cliff stairs.
  - Physics-driven kickable football (`football.glb`) with 3D arc/bounce physics, goal-assist aim, goalpost upright bounce, goal detection + confetti, and live goal scoreboard.
  - **1-Click Guided Tour** (`TOUR` with floating `PREV` / `NEXT` / `STOP` controls), **Photo Mode** (`24mm` / `50mm` / `85mm` lens presets + PNG export with retro-pixel watermark), **World Explorer Quests**, centered bottom location dock, and a live `36×30` **SVG Minimap Radar**.
  - Desktop (`WASD`/Arrows + `Shift` sprint + `Q/E` or mouse-drag camera orbit + wheel zoom + `Enter`/`Space` interact + `Escape` close) and mobile (`VirtualGamepad` + tappable bottom prompt pill).

---

### 🗺️ Interactive 3D World Map (`36×30` Grid, `2.0m`/Tile)

| Landmark | Tile Coordinates | Description |
| :--- | :--- | :--- |
| **🏠 Aritro's Residence** | `x: 1..4, y: 2..4` | Covered porch house in the NW corner with dormer & chimney; opens Contact terminal, SiliconSync blog & beatboxing studio. |
| **🔬 AI Research Lab** | `x: 20..24, y: 3..5` | Glass-and-steel lab with solar panels & radar; opens Trainer Card, research papers & achievements. |
| **🏥 Innovation Projects Center** | `x: 4..6, y: 12..15` | Domed crimson center facing Town Square; opens full project showcase (*Byakugan Scan*, *SutraKey*, *Quarantine*, *Structurify*, *PAWsitive*, *GlideConnect*, *Luffy Laser Dodge*, *EduHelper*). |
| **🛒 Tech Stack Mart** | `x: 19..22, y: 13..15` | Interactive skills & tech stack requisition cart with email dispatch. |
| **🕹️ Developer Arcade Corner** | `x: 31..33, y: 13..16` | Neon-trimmed arcade facing the East avenue; play **Developer Speed Typing** and **Minimalist Python Snake**. |
| **🏟️ Silicon Gym (BMS Arena)** | `x: 14..18, y: 23..26` | 6-column arena facing the plaza with floodlights; challenge **Aritro Saha** & inspect 8 Engineering Badges. |
| **📺 Town Square Mega Jumbotron** | `x: 11..13, y: 14` | `1024×600` anti-glare display cycling live project previews (click screen directly or press `Enter`/`Space`). |
| **⛲ Wishing Fountain & 🪑 Benches** | `x: 11..12, y: 6` & benches | Flowing fountain streams + sit down on any park bench by pressing `Enter`/`Space` in front of it. |

---

### 🔊 Multi-Channel Audio & 3D Graphics Settings (`SettingsModal`)
- **Independent Audio Channels**: Volume sliders & mutes for **BGM** (Web Audio API), **SFX** (including surface-aware footsteps across grass, cobblestone, stairs, and water), and **Character Voices** (ElevenLabs studio `.mp3` clips via `VOICE_MANIFEST` + Web Speech API fallback).
- **3D Graphics & FX Quality**: Presets (`Low` / `Medium` / `High`), **Time of Day** selector (`Day` / `Sunset` / `Night`), plus individual toggles for **Bloom & Glow**, **Dynamic Shadows**, **Sun Shafts**, and **Water Reflections**.

---

## 🚀 Getting Started

```bash
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) in your browser, or visit [http://localhost:3000/dossier](http://localhost:3000/dossier) for the Executive Recruiter Dossier.

## 🛠️ Tech Stack
- **Framework**: Next.js 16.3 (App Router, Turbopack), React 19, TypeScript 5
- **3D Engine**: Three.js (`WebGLRenderer`, `EffectComposer`, `Reflector`, `GLTFLoader`, `SkeletonUtils`)
- **Styling**: Tailwind CSS v4, Lucide Icons
- **Audio**: Web Audio API + ElevenLabs TTS (`src/data/voiceManifest.ts`)
