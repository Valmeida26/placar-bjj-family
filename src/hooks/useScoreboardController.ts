import { useCallback, useEffect, useRef, useState } from 'react';
import {
  Bracket,
  DEFAULT_ATHLETE_ONE_NAME,
  DEFAULT_ATHLETE_TWO_NAME,
  DEFAULT_CHAMPIONSHIP_TITLE,
  ScoreboardState,
  TIMER_PRESET_SECONDS,
  TimerPresetMinutes,
} from '../types/scoreboard';
import {
  broadcastScoreboardState,
  loadPersistedData,
  persistChampionshipState,
} from '../services/syncChannel';
import {
  clearBracketMatchWinner,
  findNextIncompleteBracket,
  getNextReadyMatch,
  recomputeBracket,
  recordBracketMatchWinner,
} from '../services/bracketEngine';

export function getSecondsForPreset(minutes: TimerPresetMinutes): number {
  return TIMER_PRESET_SECONDS[minutes];
}

export function createInitialScoreboardState(): ScoreboardState {
  return {
    athleteOneScore: 0,
    athleteTwoScore: 0,
    athleteOneName: DEFAULT_ATHLETE_ONE_NAME,
    athleteTwoName: DEFAULT_ATHLETE_TWO_NAME,
    remainingTime: getSecondsForPreset(5),
    selectedMinutes: 5,
    isRunning: false,
    matchActive: false,
    canEditScore: false,
    matchFinished: false,
    winnerSide: null,
    championshipTitle: DEFAULT_CHAMPIONSHIP_TITLE,
    brackets: [],
    activeBracketId: null,
    activeBracketMatch: null,
    autoAdvanceOnReset: true,
  };
}

function determineScoreWinner(scoreOne: number, scoreTwo: number): 1 | 2 | null {
  if (scoreOne > scoreTwo) return 1;
  if (scoreTwo > scoreOne) return 2;
  return null;
}

export function useScoreboardController() {
  const [state, setState] = useState<ScoreboardState>(createInitialScoreboardState);
  const [hydrated, setHydrated] = useState(false);
  const alarmRef = useRef<HTMLAudioElement | null>(null);

  const playAlarm = useCallback(() => {
    try {
      if (!alarmRef.current) {
        const audioUrl = new URL('./audio/alerta_fim_luta.mp3', window.location.href).toString();
        alarmRef.current = new Audio(audioUrl);
        alarmRef.current.preload = 'auto';
      }
      alarmRef.current.currentTime = 0;
      void alarmRef.current.play();
    } catch (err) {
      console.error('Erro ao reproduzir alerta de fim de luta:', err);
    }
  }, []);

  // Carrega dados salvos localmente ao abrir o app
  useEffect(() => {
    let active = true;
    loadPersistedData().then((saved) => {
      if (!active) return;
      if (saved) {
        const selectedMinutes: TimerPresetMinutes =
          saved.selectedMinutes === 2 || saved.selectedMinutes === 3 || saved.selectedMinutes === 5
            ? saved.selectedMinutes
            : 5;

        const savedBrackets = Array.isArray(saved.brackets)
          ? saved.brackets.map((b) => recomputeBracket(b))
          : [];
        const championshipTitle =
          typeof saved.championshipTitle === 'string' && saved.championshipTitle.trim()
            ? saved.championshipTitle
            : DEFAULT_CHAMPIONSHIP_TITLE;

        if (savedBrackets.length > 0) {
          let activeBracket =
            savedBrackets.find((b) => b.id === saved.activeBracketId) ?? savedBrackets[0];
          const savedMatchObj =
            saved.activeBracketMatch &&
            saved.activeBracketMatch.bracketId === activeBracket.id
              ? activeBracket.matches.find((m) => m.id === saved.activeBracketMatch?.matchId) ??
                null
              : null;

          let match = savedMatchObj ?? getNextReadyMatch(activeBracket);

          // Se não havia luta específica salva e a chave ativa já acabou, tenta ir para a próxima chave pendente
          if (!match && activeBracket.isComplete) {
            const nextPending = findNextIncompleteBracket(savedBrackets, activeBracket.id);
            if (nextPending) {
              activeBracket = nextPending;
              match = getNextReadyMatch(nextPending);
            }
          }

          // Fallback: se todas as lutas da chave já terminaram, exibe a última concluída (ex.: Final) com seu resultado real
          if (!match) {
            const doneMatches = activeBracket.matches.filter((m) => m.status === 'done');
            match =
              activeBracket.matches.find((m) => m.id === 'final' && m.status === 'done') ??
              doneMatches[doneMatches.length - 1] ??
              activeBracket.matches[0] ??
              null;
          }

          const isRestoringDone = Boolean(match && match.status === 'done');

          setState((prev) => ({
            ...prev,
            championshipTitle,
            brackets: savedBrackets,
            activeBracketId: activeBracket.id,
            activeBracketMatch: match
              ? { bracketId: activeBracket.id, matchId: match.id }
              : null,
            athleteOneName: match?.athleteOne || DEFAULT_ATHLETE_ONE_NAME,
            athleteTwoName: match?.athleteTwo || DEFAULT_ATHLETE_TWO_NAME,
            athleteOneScore: isRestoringDone ? (match?.scoreOne ?? 0) : 0,
            athleteTwoScore: isRestoringDone ? (match?.scoreTwo ?? 0) : 0,
            selectedMinutes,
            remainingTime: isRestoringDone ? 0 : getSecondsForPreset(selectedMinutes),
            isRunning: false,
            matchActive: false,
            canEditScore: isRestoringDone,
            matchFinished: isRestoringDone,
            winnerSide: isRestoringDone ? (match?.winnerSide ?? null) : null,
            autoAdvanceOnReset:
              typeof saved.autoAdvanceOnReset === 'boolean' ? saved.autoAdvanceOnReset : true,
          }));
        } else {
          setState((prev) => ({
            ...prev,
            championshipTitle,
            selectedMinutes,
            remainingTime: getSecondsForPreset(selectedMinutes),
          }));
        }
      }
      setHydrated(true);
    });
    return () => {
      active = false;
    };
  }, []);

  // Sincronização instantânea com a Tela 2 (aguarda hidratação para não sobrescrever dados salvos no boot)
  useEffect(() => {
    if (!hydrated) return;
    broadcastScoreboardState(state);
  }, [hydrated, state]);

  // Persistência local em disco/localStorage
  useEffect(() => {
    if (!hydrated) return;
    void persistChampionshipState(state);
  }, [
    hydrated,
    state.championshipTitle,
    state.brackets,
    state.activeBracketId,
    state.activeBracketMatch,
    state.selectedMinutes,
    state.autoAdvanceOnReset,
  ]);

  // Cronômetro autoritativo da Tela 1
  useEffect(() => {
    if (!state.isRunning) return;

    const timerId = window.setInterval(() => {
      setState((prev) => {
        if (!prev.isRunning) return prev;
        if (prev.remainingTime <= 1) {
          playAlarm();
          // Vencedor 100% automático; em caso de empate, fica null (sem efeito)
          const autoWinner = determineScoreWinner(
            prev.athleteOneScore,
            prev.athleteTwoScore
          );

          let nextBrackets = prev.brackets;
          if (autoWinner && prev.activeBracketMatch) {
            const { bracketId, matchId } = prev.activeBracketMatch;
            nextBrackets = prev.brackets.map((b) =>
              b.id === bracketId
                ? recordBracketMatchWinner(
                    b,
                    matchId,
                    autoWinner,
                    prev.athleteOneScore,
                    prev.athleteTwoScore
                  )
                : b
            );
          }

          return {
            ...prev,
            remainingTime: 0,
            isRunning: false,
            matchActive: false,
            canEditScore: true, // Mantém edição pós-luta (regra V1)
            matchFinished: true,
            winnerSide: autoWinner,
            brackets: nextBrackets,
          };
        }

        return {
          ...prev,
          remainingTime: prev.remainingTime - 1,
        };
      });
    }, 1000);

    return () => window.clearInterval(timerId);
  }, [state.isRunning, playAlarm]);

  const adjustScore = useCallback((athlete: 1 | 2, delta: number) => {
    setState((prev) => {
      if (!prev.canEditScore) return prev;
      const nextOne =
        athlete === 1 ? Math.max(0, prev.athleteOneScore + delta) : prev.athleteOneScore;
      const nextTwo =
        athlete === 2 ? Math.max(0, prev.athleteTwoScore + delta) : prev.athleteTwoScore;

      // Recalcula vencedor pelos pontos somente quando a luta terminou por TEMPO ESGOTADO (remainingTime === 0).
      // Se terminou por finalização manual (✓ com tempo restante > 0), preserva o vencedor da finalização!
      const endedByTime = prev.matchFinished && prev.remainingTime === 0;
      const nextWinner = endedByTime
        ? determineScoreWinner(nextOne, nextTwo)
        : prev.winnerSide;

      let nextBrackets = prev.brackets;
      if (prev.matchFinished && prev.activeBracketMatch) {
        const { bracketId, matchId } = prev.activeBracketMatch;
        if (nextWinner) {
          nextBrackets = prev.brackets.map((b) =>
            b.id === bracketId
              ? recordBracketMatchWinner(b, matchId, nextWinner, nextOne, nextTwo)
              : b
          );
        } else {
          // Correção pós-luta voltou para empate: revoga vencedor gravado na chave
          nextBrackets = prev.brackets.map((b) =>
            b.id === bracketId ? clearBracketMatchWinner(b, matchId) : b
          );
        }
      }

      return {
        ...prev,
        athleteOneScore: nextOne,
        athleteTwoScore: nextTwo,
        winnerSide: nextWinner,
        brackets: nextBrackets,
      };
    });
  }, []);

  const toggleTimer = useCallback(() => {
    setState((prev) => {
      if (prev.isRunning) {
        return { ...prev, isRunning: false };
      }
      if (prev.remainingTime <= 0) {
        return prev;
      }
      return {
        ...prev,
        isRunning: true,
        matchActive: true,
        canEditScore: true,
        matchFinished: false,
        winnerSide: null,
      };
    });
  }, []);

  const setTime = useCallback((minutes: TimerPresetMinutes) => {
    setState((prev) => {
      const seconds = getSecondsForPreset(minutes);

      // Só avança automaticamente ao trocar o tempo se a luta atual teve VENCEDOR definido (nunca em empate!)
      if (
        prev.autoAdvanceOnReset &&
        prev.activeBracketMatch &&
        prev.winnerSide !== null
      ) {
        const currentBracket = prev.brackets.find(
          (b) => b.id === prev.activeBracketMatch?.bracketId
        );
        if (currentBracket) {
          const nextMatch = getNextReadyMatch(currentBracket);
          if (nextMatch && nextMatch.id !== prev.activeBracketMatch.matchId) {
            return {
              ...prev,
              athleteOneScore: 0,
              athleteTwoScore: 0,
              athleteOneName: nextMatch.athleteOne || DEFAULT_ATHLETE_ONE_NAME,
              athleteTwoName: nextMatch.athleteTwo || DEFAULT_ATHLETE_TWO_NAME,
              remainingTime: seconds,
              selectedMinutes: minutes,
              isRunning: false,
              matchActive: false,
              canEditScore: false,
              matchFinished: false,
              winnerSide: null,
              activeBracketMatch: {
                bracketId: currentBracket.id,
                matchId: nextMatch.id,
              },
            };
          }

          // Se a chave atual acabou, avança automaticamente para a próxima chave pendente
          if (currentBracket.isComplete) {
            const nextBracket = findNextIncompleteBracket(prev.brackets, currentBracket.id);
            if (nextBracket) {
              const nextBracketReady =
                getNextReadyMatch(nextBracket) ?? nextBracket.matches[0] ?? null;
              return {
                ...prev,
                activeBracketId: nextBracket.id,
                activeBracketMatch: nextBracketReady
                  ? { bracketId: nextBracket.id, matchId: nextBracketReady.id }
                  : null,
                athleteOneScore: 0,
                athleteTwoScore: 0,
                athleteOneName: nextBracketReady?.athleteOne || DEFAULT_ATHLETE_ONE_NAME,
                athleteTwoName: nextBracketReady?.athleteTwo || DEFAULT_ATHLETE_TWO_NAME,
                remainingTime: seconds,
                selectedMinutes: minutes,
                isRunning: false,
                matchActive: false,
                canEditScore: false,
                matchFinished: false,
                winnerSide: null,
              };
            }
          }
        }
      }

      return {
        ...prev,
        athleteOneScore: 0,
        athleteTwoScore: 0,
        remainingTime: seconds,
        selectedMinutes: minutes,
        isRunning: false,
        matchActive: false,
        canEditScore: false,
        matchFinished: false,
        winnerSide: null,
      };
    });
  }, []);

  const nextBracketMatch = useCallback(() => {
    setState((prev) => {
      if (!prev.activeBracketId) return prev;
      const currentBracket = prev.brackets.find((b) => b.id === prev.activeBracketId);
      if (!currentBracket) return prev;
      const nextMatch = getNextReadyMatch(currentBracket);
      if (!nextMatch) return prev;

      return {
        ...prev,
        athleteOneScore: 0,
        athleteTwoScore: 0,
        athleteOneName: nextMatch.athleteOne || DEFAULT_ATHLETE_ONE_NAME,
        athleteTwoName: nextMatch.athleteTwo || DEFAULT_ATHLETE_TWO_NAME,
        remainingTime: getSecondsForPreset(prev.selectedMinutes),
        isRunning: false,
        matchActive: false,
        canEditScore: false,
        matchFinished: false,
        winnerSide: null,
        activeBracketMatch: {
          bracketId: currentBracket.id,
          matchId: nextMatch.id,
        },
      };
    });
  }, []);

  const upsertBracket = useCallback((bracket: Bracket) => {
    setState((prev) => {
      const prevBracket = prev.brackets.find((b) => b.id === bracket.id);
      const exists = Boolean(prevBracket);
      const nextBrackets = exists
        ? prev.brackets.map((b) => (b.id === bracket.id ? bracket : b))
        : [...prev.brackets, bracket];

      // Se estamos editando a chave atual sem alterar o número de lutas, preserva a luta ativa no placar e só atualiza os nomes
      if (
        exists &&
        prevBracket &&
        prevBracket.competitors.length === bracket.competitors.length &&
        Boolean(prevBracket.isAbsoluto) === Boolean(bracket.isAbsoluto) &&
        prev.activeBracketMatch?.bracketId === bracket.id
      ) {
        const currentMatch = bracket.matches.find(
          (m) => m.id === prev.activeBracketMatch?.matchId
        );
        if (currentMatch && currentMatch.athleteOne && currentMatch.athleteTwo) {
          return {
            ...prev,
            brackets: nextBrackets,
            activeBracketId: bracket.id,
            athleteOneName: currentMatch.athleteOne,
            athleteTwoName: currentMatch.athleteTwo,
          };
        }
      }

      const ready = getNextReadyMatch(bracket) ?? bracket.matches[0] ?? null;

      return {
        ...prev,
        brackets: nextBrackets,
        activeBracketId: bracket.id,
        activeBracketMatch: ready ? { bracketId: bracket.id, matchId: ready.id } : null,
        athleteOneName: ready?.athleteOne || DEFAULT_ATHLETE_ONE_NAME,
        athleteTwoName: ready?.athleteTwo || DEFAULT_ATHLETE_TWO_NAME,
        athleteOneScore: 0,
        athleteTwoScore: 0,
        remainingTime: getSecondsForPreset(prev.selectedMinutes),
        isRunning: false,
        matchActive: false,
        canEditScore: false,
        matchFinished: false,
        winnerSide: null,
      };
    });
  }, []);

  const selectBracket = useCallback((bracketId: string) => {
    setState((prev) => {
      const target = prev.brackets.find((b) => b.id === bracketId);
      if (!target) return prev;

      const nextReady = getNextReadyMatch(target);
      const fallbackDone =
        target.matches.find((m) => m.id === 'final' && m.status === 'done') ??
        [...target.matches].reverse().find((m) => m.status === 'done') ??
        null;
      const chosen = nextReady ?? fallbackDone ?? target.matches[0] ?? null;
      const isDone = Boolean(!nextReady && chosen && chosen.status === 'done');

      return {
        ...prev,
        activeBracketId: target.id,
        activeBracketMatch: chosen ? { bracketId: target.id, matchId: chosen.id } : null,
        athleteOneName: chosen?.athleteOne || DEFAULT_ATHLETE_ONE_NAME,
        athleteTwoName: chosen?.athleteTwo || DEFAULT_ATHLETE_TWO_NAME,
        athleteOneScore: isDone ? (chosen?.scoreOne ?? 0) : 0,
        athleteTwoScore: isDone ? (chosen?.scoreTwo ?? 0) : 0,
        remainingTime: isDone ? 0 : getSecondsForPreset(prev.selectedMinutes),
        isRunning: false,
        matchActive: false,
        canEditScore: isDone,
        matchFinished: isDone,
        winnerSide: isDone ? (chosen?.winnerSide ?? null) : null,
      };
    });
  }, []);

  const loadBracketMatch = useCallback((bracketId: string, matchId: string) => {
    setState((prev) => {
      const target = prev.brackets.find((b) => b.id === bracketId);
      const match = target?.matches.find((m) => m.id === matchId);
      if (!target || !match || !match.athleteOne || !match.athleteTwo) return prev;

      return {
        ...prev,
        activeBracketId: target.id,
        activeBracketMatch: { bracketId: target.id, matchId: match.id },
        athleteOneName: match.athleteOne,
        athleteTwoName: match.athleteTwo,
        athleteOneScore: 0,
        athleteTwoScore: 0,
        remainingTime: getSecondsForPreset(prev.selectedMinutes),
        isRunning: false,
        matchActive: false,
        canEditScore: false,
        matchFinished: false,
        winnerSide: null,
      };
    });
  }, []);

  const setBracketMatchWinnerManual = useCallback(
    (bracketId: string, matchId: string, winnerSide: 1 | 2) => {
      setState((prev) => {
        const targetBracket = prev.brackets.find((b) => b.id === bracketId);
        const targetMatch = targetBracket?.matches.find((m) => m.id === matchId);
        if (!targetBracket || !targetMatch) return prev;

        const isCurrent =
          prev.activeBracketMatch?.bracketId === bracketId &&
          prev.activeBracketMatch?.matchId === matchId;
        const isTogglingOff = targetMatch.winnerSide === winnerSide;

        // Preserva o placar já gravado na luta (ou o placar atual da tela se for a luta no placar)
        const preservedScoreOne = isCurrent ? prev.athleteOneScore : targetMatch.scoreOne;
        const preservedScoreTwo = isCurrent ? prev.athleteTwoScore : targetMatch.scoreTwo;

        const nextBrackets = prev.brackets.map((b) =>
          b.id === bracketId
            ? isTogglingOff
              ? clearBracketMatchWinner(b, matchId)
              : recordBracketMatchWinner(
                  b,
                  matchId,
                  winnerSide,
                  preservedScoreOne,
                  preservedScoreTwo
                )
            : b
        );

        if (isCurrent) {
          return {
            ...prev,
            brackets: nextBrackets,
            isRunning: isTogglingOff ? prev.isRunning : false,
            matchActive: isTogglingOff ? prev.matchActive : false,
            canEditScore: isTogglingOff ? prev.canEditScore : true,
            winnerSide: isTogglingOff ? null : winnerSide,
            matchFinished: isTogglingOff ? prev.remainingTime === 0 : true,
          };
        }

        // Se outra luta da MESMA chave está no placar (ex.: Final) e uma rodada anterior foi alterada,
        // sincroniza imediatamente os nomes e status da luta carregada no placar!
        if (prev.activeBracketMatch?.bracketId === bracketId) {
          const updatedBracket = nextBrackets.find((b) => b.id === bracketId);
          const updatedActiveMatch = updatedBracket?.matches.find(
            (m) => m.id === prev.activeBracketMatch?.matchId
          );
          if (updatedActiveMatch) {
            const namesChanged =
              updatedActiveMatch.athleteOne !== prev.athleteOneName ||
              updatedActiveMatch.athleteTwo !== prev.athleteTwoName;
            return {
              ...prev,
              brackets: nextBrackets,
              athleteOneName: updatedActiveMatch.athleteOne || DEFAULT_ATHLETE_ONE_NAME,
              athleteTwoName: updatedActiveMatch.athleteTwo || DEFAULT_ATHLETE_TWO_NAME,
              ...(namesChanged
                ? {
                    athleteOneScore: 0,
                    athleteTwoScore: 0,
                    isRunning: false,
                    matchActive: false,
                    canEditScore: false,
                    matchFinished: false,
                    winnerSide: null,
                    remainingTime: getSecondsForPreset(prev.selectedMinutes),
                  }
                : {}),
            };
          }
        }

        return {
          ...prev,
          brackets: nextBrackets,
        };
      });
    },
    []
  );

  const deleteBracket = useCallback((bracketId: string) => {
    setState((prev) => {
      const remaining = prev.brackets.filter((b) => b.id !== bracketId);
      if (remaining.length === 0) {
        return {
          ...prev,
          brackets: [],
          activeBracketId: null,
          activeBracketMatch: null,
          athleteOneName: DEFAULT_ATHLETE_ONE_NAME,
          athleteTwoName: DEFAULT_ATHLETE_TWO_NAME,
          athleteOneScore: 0,
          athleteTwoScore: 0,
          remainingTime: getSecondsForPreset(prev.selectedMinutes),
          isRunning: false,
          matchActive: false,
          canEditScore: false,
          winnerSide: null,
          matchFinished: false,
        };
      }
      const nextActive =
        prev.activeBracketId === bracketId
          ? remaining[0]
          : prev.brackets.find((b) => b.id === prev.activeBracketId) ?? remaining[0];
      const nextReady = getNextReadyMatch(nextActive);
      const fallbackDone =
        nextActive.matches.find((m) => m.id === 'final' && m.status === 'done') ??
        [...nextActive.matches].reverse().find((m) => m.status === 'done') ??
        null;
      const chosen = nextReady ?? fallbackDone ?? nextActive.matches[0] ?? null;
      const isDone = Boolean(!nextReady && chosen && chosen.status === 'done');

      return {
        ...prev,
        brackets: remaining,
        activeBracketId: nextActive.id,
        activeBracketMatch: chosen ? { bracketId: nextActive.id, matchId: chosen.id } : null,
        athleteOneName: chosen?.athleteOne || DEFAULT_ATHLETE_ONE_NAME,
        athleteTwoName: chosen?.athleteTwo || DEFAULT_ATHLETE_TWO_NAME,
        athleteOneScore: isDone ? (chosen?.scoreOne ?? 0) : 0,
        athleteTwoScore: isDone ? (chosen?.scoreTwo ?? 0) : 0,
        remainingTime: isDone ? 0 : getSecondsForPreset(prev.selectedMinutes),
        isRunning: false,
        matchActive: false,
        canEditScore: isDone,
        winnerSide: isDone ? (chosen?.winnerSide ?? null) : null,
        matchFinished: isDone,
      };
    });
  }, []);

  const setChampionshipTitle = useCallback((title: string) => {
    setState((prev) => ({ ...prev, championshipTitle: title }));
  }, []);

  const importBrackets = useCallback(
    (payload: {
      brackets: Bracket[];
      championshipTitle: string;
      replaceExisting: boolean;
    }) => {
      setState((prev) => {
        const existingIds = new Set(
          payload.replaceExisting ? [] : prev.brackets.map((b) => b.id)
        );
        const deduplicatedIncoming = payload.brackets.map((b, idx) => {
          let nextId = b.id;
          if (existingIds.has(nextId)) {
            nextId = `imp-${Date.now()}-${idx}-${Math.random().toString(36).slice(2, 6)}`;
          }
          existingIds.add(nextId);
          return recomputeBracket({ ...b, id: nextId });
        });

        const nextBrackets = payload.replaceExisting
          ? deduplicatedIncoming
          : [...prev.brackets, ...deduplicatedIncoming];

        if (nextBrackets.length === 0) return prev;
        const target = deduplicatedIncoming[0] ?? nextBrackets[0];
        const nextReady = getNextReadyMatch(target);
        const fallbackDone =
          target.matches.find((m) => m.id === 'final' && m.status === 'done') ??
          [...target.matches].reverse().find((m) => m.status === 'done') ??
          null;
        const chosen = nextReady ?? fallbackDone ?? target.matches[0] ?? null;
        const isDone = Boolean(!nextReady && chosen && chosen.status === 'done');

        const shouldUpdateTitle = payload.replaceExisting || prev.brackets.length === 0;

        return {
          ...prev,
          championshipTitle: shouldUpdateTitle
            ? payload.championshipTitle || prev.championshipTitle
            : prev.championshipTitle,
          brackets: nextBrackets,
          activeBracketId: target.id,
          activeBracketMatch: chosen ? { bracketId: target.id, matchId: chosen.id } : null,
          athleteOneName: chosen?.athleteOne || DEFAULT_ATHLETE_ONE_NAME,
          athleteTwoName: chosen?.athleteTwo || DEFAULT_ATHLETE_TWO_NAME,
          athleteOneScore: isDone ? (chosen?.scoreOne ?? 0) : 0,
          athleteTwoScore: isDone ? (chosen?.scoreTwo ?? 0) : 0,
          remainingTime: isDone ? 0 : getSecondsForPreset(prev.selectedMinutes),
          isRunning: false,
          matchActive: false,
          canEditScore: isDone,
          matchFinished: isDone,
          winnerSide: isDone ? (chosen?.winnerSide ?? null) : null,
        };
      });
    },
    []
  );

  const declareWinner = useCallback((side: 1 | 2) => {
    setState((prev) => {
      // Trava de segurança pré-Play: só permite declarar/desmarcar vencedor depois que a luta começou
      if (!prev.canEditScore) return prev;

      const isTogglingOff = prev.winnerSide === side;
      let nextBrackets = prev.brackets;

      if (prev.activeBracketMatch) {
        const { bracketId, matchId } = prev.activeBracketMatch;
        nextBrackets = prev.brackets.map((b) =>
          b.id === bracketId
            ? isTogglingOff
              ? clearBracketMatchWinner(b, matchId)
              : recordBracketMatchWinner(
                  b,
                  matchId,
                  side,
                  prev.athleteOneScore,
                  prev.athleteTwoScore
                )
            : b
        );
      }

      if (isTogglingOff) {
        return {
          ...prev,
          winnerSide: null,
          matchFinished: prev.remainingTime === 0,
          brackets: nextBrackets,
        };
      }

      return {
        ...prev,
        isRunning: false,
        matchActive: false,
        canEditScore: true,
        matchFinished: true,
        winnerSide: side,
        brackets: nextBrackets,
      };
    });
  }, []);

  const toggleAutoAdvance = useCallback(() => {
    setState((prev) => ({
      ...prev,
      autoAdvanceOnReset: !prev.autoAdvanceOnReset,
    }));
  }, []);

  return {
    state,
    adjustScore,
    declareWinner,
    toggleTimer,
    setTime,
    nextBracketMatch,
    upsertBracket,
    selectBracket,
    loadBracketMatch,
    setBracketMatchWinnerManual,
    deleteBracket,
    setChampionshipTitle,
    importBrackets,
    toggleAutoAdvance,
  };
}
