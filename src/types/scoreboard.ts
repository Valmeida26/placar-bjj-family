export const DEFAULT_ATHLETE_ONE_NAME = 'ATLETA 1';
export const DEFAULT_ATHLETE_TWO_NAME = 'ATLETA 2';
export const DEFAULT_CHAMPIONSHIP_TITLE = 'Campeonato Interno BJJ Family — 3ª Edição';

/** Cor laranja oficial extraída do logo BJJ Family */
export const BJJ_LOGO_ORANGE = '#FF6A0D';

export type TimerPresetMinutes = 2 | 3 | 5;
export const TIMER_PRESETS: readonly TimerPresetMinutes[] = [2, 3, 5] as const;

/** Durações oficiais selecionáveis no cronômetro (em segundos) */
export const TIMER_PRESET_SECONDS: Record<TimerPresetMinutes, number> = {
  2: 120,
  3: 180,
  5: 300,
};

export type BracketMatchStatus = 'waiting' | 'ready' | 'done' | 'skipped';

export interface BracketMatch {
  id: string;
  round: number;
  roundTitle: string;
  slotIndex: number;
  athleteOne: string | null;
  athleteTwo: string | null;
  winnerSide: 1 | 2 | null;
  scoreOne?: number;
  scoreTwo?: number;
  status: BracketMatchStatus;
  /** Fontes internas para propagar vencedores/perdedores automaticamente */
  sourceOne?: { matchId: string; outcome: 'winner' | 'loser' };
  sourceTwo?: { matchId: string; outcome: 'winner' | 'loser' };
}

export interface BracketPodium {
  gold: string | null;
  silver: string | null;
  bronze: string[];
}

export type AbsolutoClass = 'livre' | 'cruzador';
export type BeltDivision = 'Azul' | 'Roxa' | 'Marrom' | 'Preta' | 'Branca';

export interface Bracket {
  id: string;
  name: string;
  competitors: string[];
  mode: 'single-match' | 'three-way-bjj' | 'elimination';
  isAbsoluto?: boolean;
  absolutoClass?: AbsolutoClass;
  absolutoBelt?: BeltDivision;
  matches: BracketMatch[];
  podium: BracketPodium;
  isComplete: boolean;
}

export interface ActiveBracketRef {
  bracketId: string;
  matchId: string;
}

export interface ScoreboardState {
  athleteOneScore: number;
  athleteTwoScore: number;
  athleteOneName: string;
  athleteTwoName: string;
  remainingTime: number;
  selectedMinutes: TimerPresetMinutes;
  isRunning: boolean;
  matchActive: boolean;
  canEditScore: boolean;
  matchFinished: boolean;
  winnerSide: 1 | 2 | null;
  championshipTitle: string;
  brackets: Bracket[];
  activeBracketId: string | null;
  activeBracketMatch: ActiveBracketRef | null;
  autoAdvanceOnReset: boolean;
}

export interface PrintPdfResult {
  saved: boolean;
  canceled?: boolean;
  filePath?: string;
  error?: string;
}

export interface ExportArchiveResult {
  saved: boolean;
  canceled?: boolean;
  filePath?: string;
  error?: string;
}

export interface ImportArchiveResult {
  loaded: boolean;
  canceled?: boolean;
  fileName?: string;
  content?: string;
  error?: string;
}

export interface PlacarElectronAPI {
  isElectron: boolean;
  sendScoreboardState: (state: ScoreboardState) => void;
  getScoreboardState: () => Promise<ScoreboardState | null>;
  onScoreboardState: (callback: (state: ScoreboardState) => void) => () => void;
  loadPersistedData: () => Promise<Partial<ScoreboardState> | null>;
  savePersistedData: (payload: Partial<ScoreboardState>) => Promise<boolean>;
  toggleFullscreen: () => Promise<boolean>;
  openDisplayWindow: () => Promise<boolean>;
  toggleDisplayFullscreen: () => Promise<boolean>;
  isDisplayOpen: () => Promise<boolean>;
  exportChampionshipPdf: (payload: {
    html: string;
    defaultFileName: string;
  }) => Promise<PrintPdfResult>;
  exportChampionshipFile: (payload: {
    content: string;
    defaultFileName: string;
  }) => Promise<ExportArchiveResult>;
  importChampionshipFile: () => Promise<ImportArchiveResult>;
}

declare global {
  interface Window {
    placarAPI?: PlacarElectronAPI;
  }
}
