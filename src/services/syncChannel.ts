import { ScoreboardState } from '../types/scoreboard';

const CHANNEL_NAME = 'placar-bjj-family-sync';
const STORAGE_KEY = 'placar-bjj-family-state-v3';

let broadcastChannel: BroadcastChannel | null = null;

function getChannel(): BroadcastChannel | null {
  if (typeof BroadcastChannel === 'undefined') return null;
  if (!broadcastChannel) {
    broadcastChannel = new BroadcastChannel(CHANNEL_NAME);
  }
  return broadcastChannel;
}

export function broadcastScoreboardState(state: ScoreboardState): void {
  if (window.placarAPI) {
    window.placarAPI.sendScoreboardState(state);
  }

  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // ignore quota errors
  }

  const channel = getChannel();
  if (channel) {
    try {
      channel.postMessage({ type: 'STATE_UPDATE', payload: state });
    } catch {
      // ignore closed channel
    }
  }
}

export function subscribeScoreboardState(
  onState: (state: ScoreboardState) => void
): () => void {
  const unsubscribers: Array<() => void> = [];

  if (window.placarAPI) {
    const unsubIpc = window.placarAPI.onScoreboardState(onState);
    unsubscribers.push(unsubIpc);

    window.placarAPI.getScoreboardState().then((initial) => {
      if (initial) onState(initial);
    });
  } else {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) {
        onState(JSON.parse(saved) as ScoreboardState);
      }
    } catch {
      // ignore parse error
    }

    const onStorage = (ev: StorageEvent) => {
      if (ev.key === STORAGE_KEY && ev.newValue) {
        try {
          onState(JSON.parse(ev.newValue) as ScoreboardState);
        } catch {
          // ignore
        }
      }
    };
    window.addEventListener('storage', onStorage);
    unsubscribers.push(() => window.removeEventListener('storage', onStorage));

    const channel = getChannel();
    if (channel) {
      const onMessage = (ev: MessageEvent) => {
        if (ev.data?.type === 'STATE_UPDATE' && ev.data.payload) {
          onState(ev.data.payload as ScoreboardState);
        }
      };
      channel.addEventListener('message', onMessage);
      unsubscribers.push(() => channel.removeEventListener('message', onMessage));
    }
  }

  return () => {
    unsubscribers.forEach((fn) => fn());
  };
}

export async function loadPersistedData(): Promise<Partial<ScoreboardState> | null> {
  if (window.placarAPI) {
    const persisted = await window.placarAPI.loadPersistedData();
    if (persisted) return persisted;
  }

  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) return JSON.parse(raw) as Partial<ScoreboardState>;
  } catch {
    // ignore
  }
  return null;
}

export async function persistChampionshipState(state: ScoreboardState): Promise<void> {
  const payload: Partial<ScoreboardState> = {
    championshipTitle: state.championshipTitle,
    brackets: state.brackets,
    activeBracketId: state.activeBracketId,
    activeBracketMatch: state.activeBracketMatch,
    selectedMinutes: state.selectedMinutes,
    autoAdvanceOnReset: state.autoAdvanceOnReset,
  };

  if (window.placarAPI) {
    await window.placarAPI.savePersistedData(payload);
  }
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // ignore
  }
}
