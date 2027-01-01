'use client';

import React, { useState, useEffect } from 'react';
import Image from 'next/image';
import { soundManager } from '@/game/audio/SoundManager';
import { gameEngine, TimeOfDay } from '@/game/engine3d';
import {
  getExplorerProgress,
  getExplorerQuests,
  subscribeExplorerProgress,
  ExplorerProgress,
} from '@/data/explorerQuests';
import {
  Settings,
  FileText,
  Menu,
  BookOpen,
  User,
  Briefcase,
  Gamepad2,
  Zap,
  Sun,
  Sunset,
  Moon,
  Compass,
  Camera,
  Trophy,
  CheckCircle2,
} from 'lucide-react';

interface TopHUDProps {
  onOpenModal: (modal: string) => void;
  onToggleRecruiter: () => void;
  onTogglePhotoMode: () => void;
  playerCoords: { x: number; y: number };
}

export const TopHUD: React.FC<TopHUDProps> = ({
  onOpenModal,
  onToggleRecruiter,
  onTogglePhotoMode,
  playerCoords,
}) => {
  const [timeOfDay, setTimeOfDay] = useState<TimeOfDay>(() => gameEngine.graphicsSettings.timeOfDay);
  const [tourActive, setTourActive] = useState(() => gameEngine.isTourActive);
  const [questsOpen, setQuestsOpen] = useState(false);
  const [progress, setProgress] = useState<ExplorerProgress>(() => getExplorerProgress());

  useEffect(() => {
    const unsub = subscribeExplorerProgress((next) => setProgress({ ...next }));
    const id = window.setInterval(() => {
      setTimeOfDay(gameEngine.graphicsSettings.timeOfDay);
      setTourActive(gameEngine.isTourActive);
    }, 500);
    return () => {
      unsub();
      window.clearInterval(id);
    };
  }, []);

  const quests = getExplorerQuests(progress);
  const completedCount = quests.filter((q) => q.done).length;

  const cycleTimeOfDay = (e: React.MouseEvent<HTMLButtonElement>) => {
    e.currentTarget.blur();
    soundManager.playSelect();
    const order: TimeOfDay[] = ['day', 'sunset', 'night'];
    const current = gameEngine.graphicsSettings.timeOfDay;
    const idx = order.indexOf(current);
    const next = order[(idx >= 0 ? idx + 1 : 0) % order.length];
    gameEngine.updateGraphicsSettings({ timeOfDay: next });
    setTimeOfDay(next);
  };

  const toggleTour = (e: React.MouseEvent<HTMLButtonElement>) => {
    e.currentTarget.blur();
    soundManager.playSelect();
    if (gameEngine.isTourActive) {
      gameEngine.stopGuidedTour();
      setTourActive(false);
    } else {
      gameEngine.startGuidedTour();
      setTourActive(true);
    }
  };

  const playerPctX = Math.max(4, Math.min(96, (playerCoords.x / 35) * 100));
  const playerPctY = Math.max(4, Math.min(96, (playerCoords.y / 29) * 100));

  return (
    <>
      <header className="fixed top-2 left-2 right-2 md:top-3 md:left-4 md:right-4 z-30 flex items-start justify-between gap-2 pointer-events-none font-pixel">
      
      {/* Left: Player Badge, Live Minimap Radar & Coordinates */}
      <div className="flex items-center gap-1.5 sm:gap-2.5 pointer-events-auto bg-[#1e2530]/90 border-2 border-slate-700 backdrop-blur-xs px-2 py-1 sm:px-2.5 sm:py-1.5 rounded-md shadow-lg text-white min-w-0 max-w-full">
        <div className="w-5 h-5 sm:w-6 sm:h-6 rounded bg-slate-900 border border-amber-400/50 p-0.5 shrink-0 flex items-center justify-center">
          <Image src="/logo.webp" alt="Logo" width={20} height={20} className="w-full h-full object-contain" />
        </div>
        <div className="flex flex-col min-w-0">
          <span className="text-[9px] sm:text-[10px] md:text-xs font-bold text-amber-300 truncate">ARITRO SAHA</span>
          <span className="text-[7px] sm:text-[8px] text-slate-400 font-silk truncate">
            PALLET CLOUD ({playerCoords.x},{playerCoords.y})
          </span>
        </div>

        {/* Compact Live SVG Minimap Radar (36x30 exact world layout) */}
        <button
          onClick={() => {
            soundManager.playSelect();
            onOpenModal('townmap');
          }}
          title="Open Full Town Map"
          className="hidden sm:block relative w-[76px] h-[56px] rounded bg-[#0f2218] border-2 border-slate-600/90 hover:border-amber-400 overflow-hidden cursor-pointer transition-colors shrink-0 shadow-inner"
        >
          <svg
            viewBox="0 0 36 30"
            className="w-full h-full block"
            shapeRendering="crispEdges"
            aria-hidden="true"
          >
            {/* Base grass */}
            <rect x="0" y="0" width="36" height="30" fill="#132a1e" />

            {/* Tall grass patches */}
            <rect x="30" y="3" width="5" height="6" fill="#1d442b" />
            <rect x="30" y="22" width="5" height="6" fill="#1d442b" />

            {/* North-East Cliff Plateau */}
            <rect x="25" y="0" width="11" height="2.4" fill="#5c4033" />
            <rect x="27" y="1.6" width="2" height="1.4" fill="#94a3b8" />

            {/* Cobblestone Avenues (synced with TileMap.ts) */}
            <rect x="7" y="5" width="2" height="22" fill="#475569" opacity="0.75" />
            <rect x="3" y="5" width="5" height="2" fill="#475569" opacity="0.75" />
            <rect x="16" y="4" width="2" height="19" fill="#475569" opacity="0.75" />
            <rect x="27" y="4" width="2" height="23" fill="#475569" opacity="0.75" />
            <rect x="7" y="10" width="22" height="2" fill="#475569" opacity="0.75" />
            <rect x="7" y="19" width="22" height="2" fill="#475569" opacity="0.75" />
            <rect x="21" y="6" width="2" height="4" fill="#475569" opacity="0.75" />
            <rect x="20" y="16" width="2" height="3" fill="#475569" opacity="0.75" />
            <rect x="28" y="14" width="3" height="2" fill="#475569" opacity="0.75" />

            {/* South-West Lake with sandy bank */}
            <rect x="0.8" y="20.8" width="4.6" height="8.4" rx="2.1" fill="#856d4d" opacity="0.65" />
            <rect x="1.1" y="21.1" width="4" height="7.8" rx="1.8" fill="#0ea5e9" opacity="0.82" />

            {/* 6 Buildings (organic staggered layout) */}
            {/* House (extreme NW corner) */}
            <rect x="1" y="2" width="4" height="3" fill="#dc2626" stroke="#fca5a5" strokeWidth="0.35" />
            {/* AI Lab */}
            <rect x="20" y="3" width="5" height="3" fill="#0284c7" stroke="#7dd3fc" strokeWidth="0.35" />
            {/* Innovation Center (facing East) */}
            <rect x="4" y="12" width="3" height="4" fill="#db2777" stroke="#f9a8d4" strokeWidth="0.35" />
            {/* Tech Mart */}
            <rect x="19" y="13" width="4" height="3" fill="#2563eb" stroke="#93c5fd" strokeWidth="0.35" />
            {/* Arcade (extreme East facing West) */}
            <rect x="31" y="13" width="3" height="4" fill="#7c3aed" stroke="#c4b5fd" strokeWidth="0.35" />
            {/* Silicon Gym (pushed back to y: 23..26, facing North) */}
            <rect x="14" y="23" width="5" height="4" fill="#ea580c" stroke="#fdba74" strokeWidth="0.35" />

            {/* Fountain & Giant TV landmarks */}
            <circle cx="12" cy="6.5" r="0.9" fill="#38bdf8" />
            <rect x="11" y="14" width="3" height="1" fill="#e2e8f0" />
          </svg>

          {/* Live Player Ping */}
          <span
            className="absolute w-2.5 h-2.5 -ml-1.25 -mt-1.25 rounded-full bg-amber-300/40 animate-ping pointer-events-none"
            style={{ left: `${playerPctX}%`, top: `${playerPctY}%` }}
          />
          <span
            className="absolute w-2 h-2 -ml-1 -mt-1 rounded-full bg-amber-300 border border-slate-950 shadow-[0_0_6px_#fbbf24] pointer-events-none"
            style={{ left: `${playerPctX}%`, top: `${playerPctY}%` }}
          />
        </button>
      </div>

      {/* Right: Quick Action Controls */}
      <div className="flex items-center justify-end gap-0.5 sm:gap-1.5 pointer-events-auto bg-[#1e2530]/90 border-2 border-slate-700 backdrop-blur-xs p-0.5 sm:p-1 rounded-md shadow-lg text-slate-200 shrink-0 ml-auto">

        {/* Guided Tour Toggle */}
        <button
          onClick={toggleTour}
          title={tourActive ? 'Stop Guided Tour' : 'Start 1-Click Guided Portfolio Tour'}
          className={`px-1.5 sm:px-2 py-1 rounded text-[9px] font-bold flex items-center gap-1 transition-all cursor-pointer shrink-0 ${
            tourActive
              ? 'bg-emerald-500 text-slate-950 animate-pulse'
              : 'bg-slate-700/80 hover:bg-slate-600 text-emerald-300'
          }`}
        >
          <Compass className="w-3 h-3" />
          <span className="hidden md:inline">{tourActive ? 'STOP' : 'TOUR'}</span>
        </button>

        {/* Explorer Quests Popover Toggle */}
        <div className="relative shrink-0">
          <button
            onClick={() => {
              soundManager.playSelect();
              setQuestsOpen((v) => !v);
            }}
            title="World Explorer Quests"
            className="px-1.5 sm:px-2 py-1 rounded bg-slate-700/80 hover:bg-slate-600 text-amber-300 text-[9px] font-bold flex items-center gap-1 transition-all cursor-pointer"
          >
            <Trophy className="w-3 h-3" />
            <span>{completedCount}/{quests.length}</span>
          </button>

          {questsOpen && (
            <div className="fixed top-14 left-2 right-2 sm:absolute sm:top-auto sm:left-auto sm:right-0 sm:mt-2 sm:w-64 bg-[#161c26]/95 border-2 border-amber-400/60 rounded-lg shadow-2xl p-3 z-50 text-left max-h-[75dvh] overflow-y-auto">
              <div className="flex items-center justify-between border-b border-slate-700 pb-1.5 mb-2">
                <span className="text-[10px] font-bold text-amber-300 flex items-center gap-1">
                  <Trophy className="w-3 h-3" /> WORLD EXPLORER QUESTS
                </span>
                <span className="text-[9px] text-slate-400">{completedCount}/{quests.length}</span>
              </div>
              <div className="space-y-2">
                {quests.map((q) => (
                  <div key={q.id} className="text-[9px] flex items-start justify-between gap-2">
                    <div>
                      <div className={`font-bold flex items-center gap-1 ${q.done ? 'text-emerald-400' : 'text-slate-200'}`}>
                        {q.done && <CheckCircle2 className="w-2.5 h-2.5 shrink-0" />}
                        <span>{q.title}</span>
                      </div>
                      <div className="text-[8px] text-slate-400 font-silk">{q.description}</div>
                    </div>
                    <span className={`shrink-0 font-mono text-[9px] ${q.done ? 'text-emerald-400' : 'text-amber-300'}`}>
                      {q.current}/{q.target}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Photo Mode Toggle */}
        <button
          onClick={() => {
            soundManager.playSelect();
            onTogglePhotoMode();
          }}
          title="Photo Mode (Hide HUD & Capture)"
          className="p-1.5 rounded bg-slate-700/80 hover:bg-slate-600 text-sky-300 transition-all cursor-pointer"
        >
          <Camera className="w-3.5 h-3.5" />
        </button>

        {/* Time of Day Cycle */}
        <button
          onClick={cycleTimeOfDay}
          title={`Time of Day: ${timeOfDay.toUpperCase()} (Click to cycle)`}
          className="p-1.5 rounded bg-slate-700/80 hover:bg-slate-600 text-amber-300 transition-all cursor-pointer"
        >
          {timeOfDay === 'day' && <Sun className="w-3.5 h-3.5" />}
          {timeOfDay === 'sunset' && <Sunset className="w-3.5 h-3.5 text-orange-400" />}
          {timeOfDay === 'night' && <Moon className="w-3.5 h-3.5 text-sky-300" />}
        </button>

        {/* Recruiter Dossier Button */}
        <button
          onClick={() => {
            soundManager.playSelect();
            onToggleRecruiter();
          }}
          title="Recruiter Fast View"
          className="px-1.5 sm:px-2.5 py-1 rounded bg-indigo-600 hover:bg-indigo-500 text-white text-[9px] font-bold flex items-center gap-1 transition-all cursor-pointer shadow-xs shrink-0"
        >
          <FileText className="w-3.5 h-3.5 sm:w-3 sm:h-3" />
          <span className="hidden sm:inline">RECRUITER VIEW</span>
        </button>

        {/* Settings Menu Button */}
        <button
          onClick={() => {
            soundManager.playSelect();
            onOpenModal('settings');
          }}
          title="Game & Audio Settings"
          className="p-1.5 rounded bg-slate-700/80 hover:bg-slate-600 text-slate-200 transition-all cursor-pointer"
        >
          <Settings className="w-3.5 h-3.5" />
        </button>

        {/* Start Menu trigger */}
        <button
          onClick={() => {
            soundManager.playSelect();
            onOpenModal('startmenu');
          }}
          title="Open Start Menu (Esc/X)"
          className="p-1.5 rounded bg-red-600 hover:bg-red-500 text-white transition-all cursor-pointer"
        >
          <Menu className="w-3.5 h-3.5" />
        </button>

      </div>

    </header>

    {/* Responsive Location Nav Dock (Desktop only; hidden on mobile/tablet where VirtualGamepad is used) */}
    <nav
      aria-label="Portfolio Locations"
      className="hidden lg:flex fixed bottom-3 left-1/2 -translate-x-1/2 z-30 items-center justify-center pointer-events-none font-pixel"
    >
      <div className="pointer-events-auto flex items-center gap-0.5 sm:gap-1 md:gap-1.5 bg-[#1e2530]/90 border-2 border-slate-700 backdrop-blur-xs p-1 md:p-1.5 rounded-lg shadow-2xl max-w-full md:max-w-[calc(100vw-290px)] lg:max-w-none overflow-x-auto">
        <button
          onClick={() => {
            soundManager.playSelect();
            onOpenModal('pokedex');
          }}
          className="px-1.5 py-1 sm:px-2 md:px-2.5 md:py-1.5 rounded bg-red-600/85 hover:bg-red-500 text-white text-[7px] sm:text-[8px] md:text-[9px] font-bold flex items-center gap-1 transition-all cursor-pointer shrink-0 whitespace-nowrap"
        >
          <BookOpen className="w-2.5 h-2.5 md:w-3 md:h-3 shrink-0" />
          <span>PROJECTS</span>
        </button>

        <button
          onClick={() => {
            soundManager.playSelect();
            onOpenModal('trainercard');
          }}
          className="px-1.5 py-1 sm:px-2 md:px-2.5 md:py-1.5 rounded bg-blue-600/85 hover:bg-blue-500 text-white text-[7px] sm:text-[8px] md:text-[9px] font-bold flex items-center gap-1 transition-all cursor-pointer shrink-0 whitespace-nowrap"
        >
          <User className="w-2.5 h-2.5 md:w-3 md:h-3 shrink-0" />
          <span>AI LAB</span>
        </button>

        <button
          onClick={() => {
            soundManager.playWildAlert();
            onOpenModal('gymbattle');
          }}
          className="px-1.5 py-1 sm:px-2 md:px-2.5 md:py-1.5 rounded bg-amber-500/90 hover:bg-amber-400 text-slate-950 text-[7px] sm:text-[8px] md:text-[9px] font-bold flex items-center gap-1 transition-all cursor-pointer shadow-sm shrink-0 whitespace-nowrap"
        >
          <Zap className="w-2.5 h-2.5 md:w-3 md:h-3 text-slate-950 shrink-0" />
          <span className="lg:hidden">GYM</span>
          <span className="hidden lg:inline">SILICON GYM</span>
        </button>

        <button
          onClick={() => {
            soundManager.playSelect();
            onOpenModal('bag');
          }}
          className="px-1.5 py-1 sm:px-2 md:px-2.5 md:py-1.5 rounded bg-amber-600/85 hover:bg-amber-500 text-white text-[7px] sm:text-[8px] md:text-[9px] font-bold flex items-center gap-1 transition-all cursor-pointer shrink-0 whitespace-nowrap"
        >
          <Briefcase className="w-2.5 h-2.5 md:w-3 md:h-3 shrink-0" />
          <span>SKILLS</span>
        </button>

        <button
          onClick={() => {
            soundManager.playSelect();
            onOpenModal('arcade');
          }}
          className="px-1.5 py-1 sm:px-2 md:px-2.5 md:py-1.5 rounded bg-purple-600/85 hover:bg-purple-500 text-white text-[7px] sm:text-[8px] md:text-[9px] font-bold flex items-center gap-1 transition-all cursor-pointer shrink-0 whitespace-nowrap"
        >
          <Gamepad2 className="w-2.5 h-2.5 md:w-3 md:h-3 shrink-0" />
          <span>ARCADE</span>
        </button>
      </div>
    </nav>
    </>
  );
};
