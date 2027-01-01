export interface ExplorerProgress {
  buildings: string[];
  npcs: string[];
  goals: number;
  tvClicks: number;
  timeModes: string[];
}

export interface ExplorerQuest {
  id: string;
  title: string;
  description: string;
  current: number;
  target: number;
  done: boolean;
}

const STORAGE_KEY = 'openworld_explorer_progress_v1';

const DEFAULT_PROGRESS: ExplorerProgress = {
  buildings: [],
  npcs: [],
  goals: 0,
  tvClicks: 0,
  timeModes: ['sunset'],
};

type Listener = (progress: ExplorerProgress) => void;
const listeners = new Set<Listener>();

function loadProgress(): ExplorerProgress {
  if (typeof window === 'undefined') return { ...DEFAULT_PROGRESS };
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return { ...DEFAULT_PROGRESS };
    const parsed = JSON.parse(raw) as Partial<ExplorerProgress>;
    return {
      buildings: Array.isArray(parsed.buildings) ? parsed.buildings : [],
      npcs: Array.isArray(parsed.npcs) ? parsed.npcs : [],
      goals: typeof parsed.goals === 'number' ? parsed.goals : 0,
      tvClicks: typeof parsed.tvClicks === 'number' ? parsed.tvClicks : 0,
      timeModes: Array.isArray(parsed.timeModes) && parsed.timeModes.length > 0 ? parsed.timeModes : ['day'],
    };
  } catch {
    return { ...DEFAULT_PROGRESS };
  }
}

function saveProgress(progress: ExplorerProgress) {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(progress));
  } catch {
    // ignore storage quota errors
  }
  listeners.forEach((fn) => fn(progress));
}

export function getExplorerProgress(): ExplorerProgress {
  return loadProgress();
}

export function subscribeExplorerProgress(fn: Listener): () => void {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

export function recordBuildingVisit(buildingId: string) {
  const p = loadProgress();
  if (!p.buildings.includes(buildingId)) {
    p.buildings.push(buildingId);
    saveProgress(p);
  }
}

export function recordNpcTalk(npcId: string) {
  const p = loadProgress();
  if (!p.npcs.includes(npcId)) {
    p.npcs.push(npcId);
    saveProgress(p);
  }
}

export function recordGoalScored() {
  const p = loadProgress();
  p.goals += 1;
  saveProgress(p);
}

export function recordTvClick() {
  const p = loadProgress();
  p.tvClicks += 1;
  saveProgress(p);
}

export function recordTimeMode(mode: string) {
  const p = loadProgress();
  if (!p.timeModes.includes(mode)) {
    p.timeModes.push(mode);
    saveProgress(p);
  }
}

export function getExplorerQuests(p: ExplorerProgress): ExplorerQuest[] {
  return [
    {
      id: 'buildings',
      title: 'Town Architect',
      description: 'Enter all 6 portfolio buildings',
      current: Math.min(p.buildings.length, 6),
      target: 6,
      done: p.buildings.length >= 6,
    },
    {
      id: 'npcs',
      title: 'Friendly Neighbour',
      description: 'Chat with all 6 characters',
      current: Math.min(p.npcs.length, 6),
      target: 6,
      done: p.npcs.length >= 6,
    },
    {
      id: 'goal',
      title: 'Striker',
      description: 'Score a goal on the central lawn',
      current: Math.min(p.goals, 1),
      target: 1,
      done: p.goals >= 1,
    },
    {
      id: 'tv',
      title: 'Showcase Director',
      description: 'Click the Mega Jumbotron TV screen',
      current: Math.min(p.tvClicks, 1),
      target: 1,
      done: p.tvClicks >= 1,
    },
    {
      id: 'time',
      title: 'Sun & Stars',
      description: 'Explore Day, Sunset & Night',
      current: Math.min(p.timeModes.length, 3),
      target: 3,
      done: p.timeModes.length >= 3,
    },
  ];
}
