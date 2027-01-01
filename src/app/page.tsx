'use client';

import React, { useState, useCallback, useEffect } from 'react';
import dynamic from 'next/dynamic';
import Link from 'next/link';
import { GameCanvas } from '@/components/game/GameCanvas';
import { LoadingScreen } from '@/components/game/LoadingScreen';
import { DialogueBox } from '@/components/ui/DialogueBox';
import { StartMenu } from '@/components/ui/StartMenu';
import { TopHUD } from '@/components/ui/TopHUD';
import { VirtualGamepad } from '@/components/ui/VirtualGamepad';
import { gameEngine } from '@/game/engine3d';
import { soundManager } from '@/game/audio/SoundManager';
import { Direction } from '@/game/engine/types';

const PokedexModal = dynamic(() => import('@/components/modals/PokedexModal').then((m) => m.PokedexModal), { ssr: false });
const TrainerCardModal = dynamic(() => import('@/components/modals/TrainerCardModal').then((m) => m.TrainerCardModal), { ssr: false });
const BagModal = dynamic(() => import('@/components/modals/BagModal').then((m) => m.BagModal), { ssr: false });
const TownMapModal = dynamic(() => import('@/components/modals/TownMapModal').then((m) => m.TownMapModal), { ssr: false });
const SaveModal = dynamic(() => import('@/components/modals/SaveModal').then((m) => m.SaveModal), { ssr: false });
const SettingsModal = dynamic(() => import('@/components/modals/SettingsModal').then((m) => m.SettingsModal), { ssr: false });
const ContactModal = dynamic(() => import('@/components/modals/ContactModal').then((m) => m.ContactModal), { ssr: false });
const DeveloperArcadeModal = dynamic(() => import('@/components/arcade/DeveloperArcadeModal').then((m) => m.DeveloperArcadeModal), { ssr: false });
const GymBattleModal = dynamic(() => import('@/components/battle/GymBattleModal').then((m) => m.GymBattleModal), { ssr: false });
const RecruiterDossierView = dynamic(() => import('@/components/recruiter/RecruiterDossierView').then((m) => m.RecruiterDossierView), { ssr: false });

export default function Home() {
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [isRecruiterMode, setIsRecruiterMode] = useState(false);
  const [showScanlines, setShowScanlines] = useState(false);
  const [activeModal, setActiveModal] = useState<string | null>(null);
  const [playerCoords, setPlayerCoords] = useState<{ x: number; y: number }>({ x: 6, y: 8 });
  const [wildEncounterText, setWildEncounterText] = useState<string | null>(null);
  const [nearbyPrompt, setNearbyPrompt] = useState<string | null>(null);
  const [photoMode, setPhotoMode] = useState(false);
  const [photoFov, setPhotoFov] = useState<number>(48);
  const [tourActive, setTourActive] = useState(false);
  const [goalCount, setGoalCount] = useState(0);
  const [charactersReady, setCharactersReady] = useState(false);
  const [showSwimPrompt, setShowSwimPrompt] = useState(false);

  const handleCharactersReady = useCallback(() => setCharactersReady(true), []);

  useEffect(() => {
    gameEngine.onTourChange = (active) => setTourActive(active);
    gameEngine.onGoalChange = (goals) => setGoalCount(goals);
    return () => {
      gameEngine.onTourChange = undefined;
      gameEngine.onGoalChange = undefined;
    };
  }, []);

  const [activeDialogue, setActiveDialogue] = useState<{
    speaker: string;
    lines: string[];
    avatar?: string;
  } | null>(null);

  const [recruiterOrigin, setRecruiterOrigin] = useState<'home' | 'game'>('game');

  // Sync Overlay State from URL Hash
  // URL Hash is natively supported across all mobile browsers on Back button/gesture
  // and does NOT cause Next.js App Router to reset or re-mount the component!
  const syncOverlaysFromHash = useCallback(() => {
    if (typeof window === 'undefined') return;
    const rawHash = window.location.hash.replace(/^#/, '').trim();

    if (!rawHash) {
      // Back button navigated to base URL -> close any open overlays!
      soundManager.playCancel();
      setActiveModal(null);
      gameEngine.isModalActive = false;
      setActiveDialogue(null);
      gameEngine.isDialogueActive = false;
      setIsRecruiterMode(false);
    } else if (rawHash === 'recruiter') {
      soundManager.playSelect();
      setIsRecruiterMode(true);
    } else if (rawHash === 'dialogue') {
      gameEngine.isDialogueActive = true;
    } else {
      // Modal name (startmenu, pokedex, trainercard, bag, townmap, save, settings, contact, arcade)
      soundManager.playSelect();
      setActiveModal(rawHash);
      gameEngine.isModalActive = true;
    }
  }, []);

  useEffect(() => {
    if (typeof window === 'undefined') return;

    window.addEventListener('hashchange', syncOverlaysFromHash);
    window.addEventListener('popstate', syncOverlaysFromHash);

    // Check if game was already started in this session (avoids SSR hydration mismatch)
    try {
      if (sessionStorage.getItem('openworld_game_started') === 'true') {
        queueMicrotask(() => setIsLoading(false));
      }
    } catch {
      // ignore
    }

    // Initial check if page loaded with a modal hash
    if (window.location.hash) {
      queueMicrotask(syncOverlaysFromHash);
    }

    return () => {
      window.removeEventListener('hashchange', syncOverlaysFromHash);
      window.removeEventListener('popstate', syncOverlaysFromHash);
    };
  }, [syncOverlaysFromHash]);

  const handleStartGame = () => {
    if (typeof window !== 'undefined') {
      try {
        sessionStorage.setItem('openworld_game_started', 'true');
      } catch {
        // ignore
      }
    }
    setIsLoading(false);
    setIsRecruiterMode(false);
  };

  const handleOpenRecruiter = useCallback((origin: 'home' | 'game' = 'game') => {
    // Cleanly close any modal and dialogue states
    gameEngine.isModalActive = false;
    gameEngine.isDialogueActive = false;
    setActiveModal(null);
    setActiveDialogue(null);

    setRecruiterOrigin(origin);
    setIsLoading(false);
    setIsRecruiterMode(true);
    if (origin === 'game' && typeof window !== 'undefined') {
      if (window.location.hash !== '#recruiter') {
        window.location.hash = 'recruiter';
      }
    }
  }, []);

  const handleCloseRecruiter = useCallback(() => {
    setIsRecruiterMode(false);
    if (typeof window !== 'undefined' && window.location.hash) {
      window.history.replaceState(window.history.state, '', window.location.pathname + window.location.search);
    }
    if (recruiterOrigin === 'home') {
      if (typeof window !== 'undefined') {
        try {
          sessionStorage.removeItem('openworld_game_started');
        } catch {
          // ignore
        }
      }
      setIsLoading(true);
      soundManager.stopBGM();
    } else {
      soundManager.startBGM();
    }
  }, [recruiterOrigin]);

  const handleToggleScanlines = () => {
    setShowScanlines((prev) => !prev);
  };

  const handleOpenModal = useCallback((modal: string) => {
    gameEngine.isModalActive = true;
    setActiveModal(modal);
    if (typeof window !== 'undefined') {
      if (window.location.hash !== `#${modal}`) {
        window.location.hash = modal;
      }
    }
  }, []);

  const handleCloseModal = useCallback(() => {
    gameEngine.isModalActive = false;
    setActiveModal(null);
    if (typeof window !== 'undefined' && window.location.hash) {
      window.history.replaceState(window.history.state, '', window.location.pathname + window.location.search);
    }
  }, []);

  useEffect(() => {
    gameEngine.onSwimPrompt = () => {
      gameEngine.isModalActive = true;
      setShowSwimPrompt(true);
      soundManager.playSelect();
    };
    return () => {
      gameEngine.onSwimPrompt = undefined;
    };
  }, []);

  const handleConfirmSwim = useCallback(() => {
    setShowSwimPrompt(false);
    gameEngine.isModalActive = false;
    gameEngine.enterPond();
  }, []);

  const handleCancelSwim = useCallback(() => {
    soundManager.playCancel();
    setShowSwimPrompt(false);
    gameEngine.isModalActive = false;
  }, []);

  useEffect(() => {
    if (!showSwimPrompt) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Enter' || e.key === ' ' || e.key.toLowerCase() === 'y') {
        e.preventDefault();
        e.stopPropagation();
        handleConfirmSwim();
      } else if (e.key === 'Escape' || e.key.toLowerCase() === 'n') {
        e.preventDefault();
        e.stopPropagation();
        handleCancelSwim();
      }
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [showSwimPrompt, handleConfirmSwim, handleCancelSwim]);

  // Global Escape support for Photo Mode and all modals
  useEffect(() => {
    const onEsc = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      if (photoMode) {
        soundManager.playCancel();
        gameEngine.setCameraFov(48);
        setPhotoMode(false);
        return;
      }
      if (
        activeModal &&
        activeModal !== 'contact' &&
        activeModal !== 'settings' &&
        activeModal !== 'startmenu'
      ) {
        soundManager.playCancel();
        handleCloseModal();
      }
    };
    window.addEventListener('keydown', onEsc);
    return () => window.removeEventListener('keydown', onEsc);
  }, [photoMode, activeModal, handleCloseModal]);

  const handleDialogue = useCallback(
    (dialogue: { speaker: string; lines: string[]; avatar?: string }) => {
      gameEngine.isDialogueActive = true;
      setActiveDialogue(dialogue);
      if (typeof window !== 'undefined') {
        if (window.location.hash !== '#dialogue') {
          window.location.hash = 'dialogue';
        }
      }
    },
    []
  );

  const handleCloseDialogue = useCallback(() => {
    gameEngine.isDialogueActive = false;
    setActiveDialogue(null);
    if (typeof window !== 'undefined' && window.location.hash) {
      window.history.replaceState(window.history.state, '', window.location.pathname + window.location.search);
    }
  }, []);

  const handleWildEncounter = useCallback((text: string) => {
    setWildEncounterText(text);
    setTimeout(() => {
      setWildEncounterText(null);
    }, 4500);
  }, []);

  const handleWarp = useCallback((tileX: number, tileY: number) => {
    gameEngine.warpPlayer(tileX, tileY);
    setPlayerCoords({ x: tileX, y: tileY });
  }, []);

  const handleVirtualDirection = (dir: Direction | null) => {
    gameEngine.handleVirtualDirection(dir);
  };

  const handleVirtualAction = (action: 'A' | 'B' | 'START') => {
    gameEngine.handleVirtualAction(action);
  };

  return (
    <>
      {/* 1. If Loading Screen is active */}
      {isLoading && (
        <LoadingScreen
          onStartGame={handleStartGame}
          onOpenRecruiter={() => handleOpenRecruiter('home')}
        />
      )}

      {/* 2. If Recruiter Dossier View is active */}
      {!isLoading && isRecruiterMode && (
        <RecruiterDossierView
          returnLabel={recruiterOrigin === 'home' ? 'RETURN TO HOME SCREEN' : 'RETURN TO 3D OPEN WORLD'}
          onReturn={handleCloseRecruiter}
        />
      )}

      {/* 3. Main Open World RPG Game Screen */}
      {!isLoading && !isRecruiterMode && (
        <div className={`relative w-full h-full overflow-hidden ${showScanlines ? 'crt-scanlines' : ''}`}>
      
      {/* HTML5 Canvas Game Engine */}
      <GameCanvas
        onModalOpen={handleOpenModal}
        onDialogue={handleDialogue}
        onWildEncounter={handleWildEncounter}
        onCoordUpdate={setPlayerCoords}
        onNearbyPrompt={setNearbyPrompt}
        onCharactersReady={handleCharactersReady}
      />

      {/* Hold clean overlay until 3D characters finish decoding on cold-cache devices */}
      {!charactersReady && (
        <div className="fixed inset-0 z-50 bg-[#0d131a]/95 backdrop-blur-xs flex flex-col items-center justify-center gap-3 font-pixel text-amber-300">
          <div className="w-8 h-8 rounded-full border-2 border-amber-400 border-t-transparent animate-spin" />
          <span className="text-xs tracking-wider">SPAWNING 3D CHARACTERS...</span>
        </div>
      )}

      {/* Top HUD with Quick Links & Preferences */}
      {!photoMode && (
        <TopHUD
          onOpenModal={handleOpenModal}
          onToggleRecruiter={() => {
            soundManager.stopBGM();
            handleOpenRecruiter('game');
          }}
          onTogglePhotoMode={() => {
            setPhotoFov(48);
            gameEngine.setCameraFov(48);
            setPhotoMode(true);
          }}
          playerCoords={playerCoords}
        />
      )}

      {/* Football Scoreboard Pill (shown after scoring on the lawn) */}
      {!photoMode && goalCount > 0 && (
        <div className="fixed top-16 right-4 z-30 px-3 py-1 rounded-full bg-slate-900/90 border border-emerald-400/60 text-emerald-300 text-[10px] font-pixel shadow-lg">
          ⚽ GOALS: {goalCount}
        </div>
      )}

      {/* Floating Guided Tour Quick-Jump Controls */}
      {!photoMode && tourActive && !activeModal && !activeDialogue && (
        <div className="fixed top-16 left-1/2 -translate-x-1/2 z-40 flex items-center gap-1.5 bg-slate-950/90 border-2 border-emerald-400/70 px-3 py-1.5 rounded-full shadow-2xl font-pixel text-[9px] text-white">
          <span className="text-emerald-300 mr-1">GUIDED TOUR</span>
          <button
            onClick={() => gameEngine.tourPrev()}
            className="px-2 py-0.5 rounded bg-slate-800 hover:bg-slate-700 cursor-pointer"
          >
            PREV
          </button>
          <button
            onClick={() => gameEngine.tourNext()}
            className="px-2 py-0.5 rounded bg-emerald-600 hover:bg-emerald-500 text-slate-950 font-bold cursor-pointer"
          >
            NEXT
          </button>
          <button
            onClick={() => gameEngine.stopGuidedTour()}
            className="px-2 py-0.5 rounded bg-red-600/80 hover:bg-red-500 cursor-pointer"
          >
            STOP
          </button>
        </div>
      )}

      {/* Photo Mode Floating Bar */}
      {photoMode && (
        <div className="fixed bottom-6 left-1/2 -translate-x-1/2 z-50 flex items-center gap-2 bg-slate-950/90 border-2 border-sky-400/70 px-3.5 py-2 rounded-full shadow-2xl font-pixel text-[9px] text-white">
          <span className="text-sky-300 hidden sm:inline">PHOTO MODE</span>
          {[
            { label: '24MM', fov: 64 },
            { label: '50MM', fov: 48 },
            { label: '85MM', fov: 28 },
          ].map((lens) => (
            <button
              key={lens.label}
              onClick={() => {
                soundManager.playSelect();
                setPhotoFov(lens.fov);
                gameEngine.setCameraFov(lens.fov);
              }}
              className={`px-2 py-1 rounded cursor-pointer transition-colors ${
                photoFov === lens.fov ? 'bg-sky-500 text-slate-950 font-bold' : 'bg-slate-800 hover:bg-slate-700'
              }`}
            >
              {lens.label}
            </button>
          ))}
          <button
            onClick={() => {
              soundManager.playSelect();
              const url = gameEngine.capturePhoto();
              if (url) {
                const a = document.createElement('a');
                a.href = url;
                a.download = `aritro-3d-portfolio-${Date.now()}.png`;
                a.click();
              }
            }}
            className="px-2.5 py-1 rounded bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold cursor-pointer"
          >
            CAPTURE
          </button>
          <button
            onClick={() => {
              soundManager.playCancel();
              gameEngine.setCameraFov(48);
              setPhotoMode(false);
            }}
            className="px-2 py-1 rounded bg-red-600/80 hover:bg-red-500 cursor-pointer"
          >
            EXIT
          </button>
        </div>
      )}

      {/* Interactive Prompt Pill (Enter building / Talk / Sit / Kick) */}
      {!photoMode && nearbyPrompt && !activeModal && !activeDialogue && (
        <button
          onClick={() => handleVirtualAction('A')}
          className="fixed bottom-24 md:bottom-16 left-1/2 -translate-x-1/2 z-40 px-4 py-2 rounded-full bg-slate-950/90 border-2 border-amber-400 text-amber-200 shadow-2xl text-[11px] md:text-xs font-pixel tracking-wide cursor-pointer hover:bg-slate-900 transition-all animate-pulse"
        >
          {nearbyPrompt}
        </button>
      )}

      {/* Wild Encounter / Tour Toast Banner */}
      {wildEncounterText && (
        <div className="fixed top-28 left-4 right-4 md:left-1/2 md:-translate-x-1/2 md:w-[600px] z-40 pointer-events-none bg-slate-900/95 border-2 border-amber-400 text-amber-300 p-3 rounded-lg shadow-2xl text-xs font-pixel text-center animate-bounce">
          {wildEncounterText}
        </div>
      )}

      {/* Interactive GBA Dialogue Box */}
      {activeDialogue && (
        <DialogueBox
          speaker={activeDialogue.speaker}
          lines={activeDialogue.lines}
          avatar={activeDialogue.avatar}
          onClose={handleCloseDialogue}
        />
      )}

      {/* Start Menu */}
      {activeModal === 'startmenu' && (
        <StartMenu
          onSelect={(item) => {
            handleOpenModal(item);
          }}
          onClose={handleCloseModal}
        />
      )}

      {/* Pokédex Modal (Projects) */}
      {activeModal === 'pokedex' && (
        <PokedexModal onClose={handleCloseModal} />
      )}

      {/* Trainer Card Modal (About Me & Badges) */}
      {activeModal === 'trainercard' && (
        <TrainerCardModal onClose={handleCloseModal} />
      )}

      {/* Bag Modal (Skills & Tech Stack) */}
      {activeModal === 'bag' && (
        <BagModal onClose={handleCloseModal} />
      )}

      {/* Town Map Modal (Fast Travel) */}
      {activeModal === 'townmap' && (
        <TownMapModal
          onWarp={handleWarp}
          onClose={handleCloseModal}
        />
      )}

      {/* Save Modal */}
      {activeModal === 'save' && (
        <SaveModal
          playerX={playerCoords.x}
          playerY={playerCoords.y}
          onClose={handleCloseModal}
        />
      )}

      {/* Settings & Audio Channels Modal */}
      {activeModal === 'settings' && (
        <SettingsModal
          showScanlines={showScanlines}
          onToggleScanlines={handleToggleScanlines}
          onClose={handleCloseModal}
        />
      )}

      {/* Contact / House Modal */}
      {activeModal === 'contact' && (
        <ContactModal onClose={handleCloseModal} />
      )}

      {/* Developer Arcade Modal */}
      {activeModal === 'arcade' && (
        <DeveloperArcadeModal onClose={handleCloseModal} />
      )}

      {/* Silicon Gym Boss Battle Modal */}
      {activeModal === 'gymbattle' && (
        <GymBattleModal
          onClose={handleCloseModal}
          onOpenRecruiter={() => handleOpenRecruiter('game')}
        />
      )}

      {/* Swim Confirmation Prompt */}
      {showSwimPrompt && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4 font-pixel">
          <div className="bg-[#fcf8f2] text-slate-900 border-4 border-[#2b3340] rounded-lg p-5 max-w-sm w-full shadow-[0_12px_36px_rgba(0,0,0,0.65)]">
            <h3 className="text-xs sm:text-sm font-bold text-sky-700 mb-2">
              SWIM IN THE POND?
            </h3>
            <p className="text-[10px] sm:text-xs text-slate-700 leading-relaxed mb-4">
              Do you want to jump into the pond and swim? Return to this south dock whenever you want to climb out.
            </p>
            <div className="flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={handleCancelSwim}
                className="px-3 py-2 text-[10px] bg-slate-200 hover:bg-slate-300 text-slate-800 border-2 border-slate-400 rounded cursor-pointer"
              >
                NO (ESC)
              </button>
              <button
                type="button"
                onClick={handleConfirmSwim}
                className="px-3 py-2 text-[10px] bg-sky-600 hover:bg-sky-500 text-white border-2 border-sky-900 rounded cursor-pointer shadow-sm"
              >
                YES, SWIM!
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Virtual On-Screen Gamepad for Mobile */}
      <VirtualGamepad
        onDirection={handleVirtualDirection}
        onAction={handleVirtualAction}
      />
        </div>
      )}

      {/* Semantic Crawlable Content for Search Engines (Googlebot), AI Crawlers & Assistive Technologies */}
      <article className="sr-only">
        <header>
          <h1>Aritro Saha | Software Engineer 1 at Bristol Myers Squibb & Full-Stack AI Developer</h1>
          <p>
            Official portfolio and interactive 3D open-world experience of Aritro Saha (Megh). Software Engineer 1 at Bristol Myers Squibb (BMS), Hack4Bengal 3.0 Winner, LeetCode Knight (Peak Rating: 1868, Top 6% globally), and Electronics and Computer Engineering graduate from Vellore Institute of Technology (VIT Chennai, CGPA: 8.53/10.0).
          </p>
          <nav>
            <a href="/dossier">View Full Text Resume & Professional Engineering Dossier</a>
            <Link href="/">Explore Interactive 3D Open-World Portfolio</Link>
            <a href="/llms.txt">LLM Summary Index (llms.txt)</a>
            <a href="/llms-full.txt">Complete Technical Knowledge Base for AI & LLMs (llms-full.txt)</a>
            <a href="/ai.txt">AI Crawler Policy & Identity (ai.txt)</a>
          </nav>
        </header>

        <section>
          <h2>Core Specialties & Technical Domains</h2>
          <p>
            Specialized in resilient backend systems, distributed Python architectures, native macOS utilities (Swift 6.0, AppKit, Apple Vision), LLM workflow automation (LangGraph, Gemini, Bedrock), high-throughput data engineering (AWS Lambda, Glue, Databricks Spark, DynamoDB), and interactive web experiences (Next.js, TypeScript, Three.js).
          </p>
        </section>

        <section>
          <h2>Featured Engineering Projects</h2>
          <ul>
            <li>
              <h3>Byakugan Scan — Instant In-Memory Screen OCR, QR Code & Barcode Recognition Utility for macOS</h3>
              <p>
                Native macOS menu bar utility built with Swift 6.0, AppKit, SwiftUI, and Apple Vision Framework. Captures screen regions straight into NSPasteboard memory and runs OCR and barcode recognition on the Apple Neural Engine in under 50ms with zero temporary files, zero network calls, and zero external dependencies.
              </p>
              <a href="https://byakugan-scan.aritro.cloud">Byakugan Scan Official Website</a>
              <a href="https://byakugan-scan.aritro.cloud/support">Byakugan Scan Documentation & Support</a>
              <a href="https://github.com/halcyon-past/byakugan-scan">Byakugan Scan GitHub Source Code</a>
            </li>
            <li>
              <h3>SutraKey — Instant Shift+Select Radial Pie Menu for Media & Clean Document Actions on macOS</h3>
              <p>
                Native macOS utility in Swift 6.0 summoning an under-cursor radial pie menu on Shift+Select to download videos, extract high-bitrate audio, pull clean subtitles, or generate ad-free reader-mode PDFs directly into ~/Downloads with 0% idle CPU and zero background bloat.
              </p>
              <a href="https://sutrakey.aritro.cloud">SutraKey Official Website</a>
              <a href="https://github.com/halcyon-past/SutraKey">SutraKey GitHub Source Code</a>
            </li>
            <li>
              <h3>Quarantine — Python Exception Isolation & Fault-Tolerant Loop Library</h3>
              <p>
                Published open-source library on PyPI and Conda-Forge. Zero external dependencies, thread-safe execution isolation, dead-letter queue diagnostics, and resilient batch data pipelines.
              </p>
              <a href="https://pypi.org/project/quarantine-py/">Quarantine on PyPI</a>
              <a href="https://quarantine-py.aritro.cloud">Quarantine Documentation</a>
              <a href="https://github.com/halcyon-past/quarantine">Quarantine GitHub Source Code</a>
            </li>
            <li>
              <h3>tldextract-rs — Rust-Powered Public Suffix &amp; URL Domain Extraction for Python</h3>
              <p>
                Zero-dependency Rust drop-in replacement for Python&apos;s tldextract built with PyO3, maturin, and rayon. Compiles the Public Suffix List into a static binary trie (~0.83 ms cold start, 106x faster) with GIL-free multi-core batching at 7.15M+ URLs/sec and zero unsafe Rust code.
              </p>
              <a href="https://tldextract-rs.aritro.cloud/">tldextract-rs Official Website</a>
              <a href="https://pypi.org/project/tldextract-rs/">tldextract-rs on PyPI</a>
              <a href="https://github.com/halcyon-past/tldextract-rs">tldextract-rs GitHub Source Code</a>
            </li>
            <li>
              <h3>Structurify — Scalable Document to Relational AI Pipeline</h3>
              <p>
                Production cloud pipeline transforming unstructured PDF/Docx files into relational SQL schemas via GCP Cloud Run, Pub/Sub, LangGraph, Gemini multimodal parsing, DuckDB, and Next.js.
              </p>
              <a href="https://structurify.aritro.cloud">Structurify Web Application</a>
              <a href="https://github.com/halcyon-past/Structurify">Structurify GitHub Source Code</a>
            </li>
            <li>
              <h3>Luffy Laser Dodge — Real-Time 3D Browser Reflex Game</h3>
              <p>
                Computer vision web game with Google MediaPipe WASM head tracking and Three.js custom rigged animations running at 60 FPS in browser.
              </p>
              <a href="https://onepiece.aritro.cloud/">Luffy Laser Dodge Web Game</a>
              <a href="https://github.com/halcyon-past/Luffy-Laser-Dodge">Luffy Laser Dodge GitHub Source Code</a>
            </li>
            <li>
              <h3>KrishnaVision: Contactless Multimodal Virtual Interface (Published Research)</h3>
              <p>
                Published research paper in IJIRT (International Journal of Innovative Research in Technology, Paper ID: 180711). Contactless human-computer interface achieving 97.3% gesture classification accuracy at 22ms latency with Google Gemini multimodal agent integration.
              </p>
              <a href="https://ijirt.org/article?manuscript=180711">IJIRT Research Publication (Paper ID: 180711)</a>
              <a href="https://github.com/halcyon-past/Glide-Connect">KrishnaVision GitHub Source Code</a>
            </li>
            <li>
              <h3>PAWsitive — Hack4Bengal 3.0 Grand Champion</h3>
              <p>
                1st Place Overall Champion among 400+ developers at Hack4Bengal 3.0. Emergency blood donor coordination network and real-time medical clinic locator for animal healthcare.
              </p>
              <a href="https://www.bepawsitive.xyz">PAWsitive Platform</a>
              <a href="https://github.com/halcyon-past/PAW-sitive">PAWsitive GitHub Source Code</a>
            </li>
            <li>
              <h3>SiliconSync & Veripyed</h3>
              <p>Daily AI research publications and systems engineering video walkthroughs.</p>
              <a href="https://siliconsync.aritro.cloud/">SiliconSync AI Research</a>
              <a href="https://www.youtube.com/@veripyed">Veripyed on YouTube</a>
            </li>
          </ul>
        </section>

        <section>
          <h2>Professional Work Experience</h2>
          <ul>
            <li>
              <strong>Bristol Myers Squibb (BMS) — Software Engineer 1</strong> (July 2025 – Present | Hyderabad, India)
              <p>
                Architected internal medical diagnostic assistant for Non-Small Cell Lung Cancer (NSCLC) accelerating clinician review throughput by 30%. Streamlined Databricks ETL/ELT pipelines cutting release cycles by 40+ engineering hours. Delivered self-service enterprise LLM marketplace microservice adopted across 20+ functional groups. Scaled data ingestion pipelines to 5M+ events/hour using AWS Lambda, Glue, and DynamoDB.
              </p>
            </li>
            <li>
              <strong>Bajaj Finserv Health — Data Science Engineer Intern</strong> (February 2025 – June 2025 | Pune, India)
              <p>
                Engineered distributed vision NER pipeline processing 40,000+ daily OPD claims with a 60% failure rate reduction. Built in-house ICD-10 medical ontology mapping service boosting throughput by 98%. Reduced P99 backend response latency by 35% across high-load microservices.
              </p>
            </li>
            <li>
              <strong>Wipro — Software Engineering Intern</strong> (October 2023 – December 2023 | Kolkata, India)
              <p>
                Developed high-performance 3D visualization components in Three.js and accelerated deployment velocity by 50% using Dockerized Azure DevOps CI/CD pipelines.
              </p>
            </li>
          </ul>
        </section>

        <section>
          <h2>Academic Background & Certifications</h2>
          <p>
            Bachelor of Technology (B.Tech) in Electronics and Computer Engineering from Vellore Institute of Technology, Chennai (VIT Chennai, 2021–2025, CGPA: 8.53 / 10.0).
          </p>
          <p>
            Competitive Programming: LeetCode Knight Badge (Max Rating: 1868, 630+ algorithmic problems solved, Top 6% worldwide).
          </p>
        </section>

        <section>
          <h2>Full Technology Stack</h2>
          <p>Languages: Python, TypeScript, JavaScript, Swift 6.0, Rust, SQL, C++, C, HTML5, CSS3.</p>
          <p>Web, macOS & Backend: Next.js, React, FastAPI, Node.js, Express, AppKit, SwiftUI, Three.js, Tailwind CSS, WebSockets, REST APIs.</p>
          <p>AI & Data Science: LangGraph, Google Gemini API, Apple Vision Framework, Apple Neural Engine, PyTorch, MediaPipe, Pandas, NumPy, OpenCV, RAG Pipelines.</p>
          <p>Cloud & DevOps: Amazon Web Services (AWS Lambda, S3, DynamoDB, Glue, Bedrock, SageMaker), Google Cloud Platform (Cloud Run, Pub/Sub), Databricks Apache Spark, Docker, Git, GitHub Actions, CI/CD, Azure DevOps.</p>
        </section>

        <section>
          <h2>Contact & Professional Links</h2>
          <p>Email: <a href="mailto:aritrosaha2025@gmail.com">aritrosaha2025@gmail.com</a></p>
          <p>Wikidata Entity: <a href="https://www.wikidata.org/wiki/Q141715213">https://www.wikidata.org/wiki/Q141715213</a></p>
          <p>Primary Website: <a href="https://www.aritro.cloud/">https://www.aritro.cloud/</a></p>
          <p>LinkedIn: <a href="https://linkedin.com/in/aritro-saha">https://linkedin.com/in/aritro-saha</a></p>
          <p>GitHub: <a href="https://github.com/halcyon-past">https://github.com/halcyon-past</a></p>
          <p>LeetCode: <a href="https://leetcode.com/u/AritroSaha/">https://leetcode.com/u/AritroSaha/</a></p>
          <p>YouTube: <a href="https://www.youtube.com/@veripyed">https://www.youtube.com/@veripyed</a></p>
        </section>
      </article>
    </>
  );
}
