import React, { useEffect, useState } from 'react';
import { Trophy } from 'lucide-react';
import { BJJ_LOGO_ORANGE, ScoreboardState } from '../types/scoreboard';
import { createInitialScoreboardState } from '../hooks/useScoreboardController';
import { subscribeScoreboardState } from '../services/syncChannel';
import { ScoreCard } from './ScoreCard';
import { TimerDigits } from './TimerDigits';

export const DisplayScreen: React.FC = () => {
  const [state, setState] = useState<ScoreboardState>(createInitialScoreboardState);

  useEffect(() => {
    document.title = 'Placar BJJ Family — Placar';
    const unsubscribe = subscribeScoreboardState((incoming) => {
      setState(incoming);
    });
    return unsubscribe;
  }, []);

  const isOneWinner = state.winnerSide === 1;
  const isTwoWinner = state.winnerSide === 2;

  const activeBracket =
    state.brackets.find((b) => b.id === state.activeBracketId) ?? state.brackets[0] ?? null;
  const activeMatchObj =
    activeBracket && state.activeBracketMatch
      ? activeBracket.matches.find((m) => m.id === state.activeBracketMatch?.matchId) ?? null
      : null;
  const activePhaseLabel = activeMatchObj ? activeMatchObj.roundTitle : null;

  return (
    <main className="w-screen h-screen bg-neutral-900 overflow-hidden flex items-center justify-center">
      <section className="w-full h-full grid grid-cols-3 px-[3vw]">
        {/* ATLETA 1 (ESQUERDA — placar fixo na altura original, nome mais alto com mais espaço) */}
        <div className="flex flex-col justify-end items-start h-full pb-[14vh] min-w-0">
          <div className="flex flex-col items-center gap-[clamp(76px,13vh,155px)] w-[20vw] min-w-[220px]">
            <div className="flex flex-col items-center w-full">
              <div className="h-[clamp(26px,2.8vh,42px)] flex items-center justify-center mb-1">
                {isOneWinner && (
                  <div
                    data-testid="display-winner-label-1"
                    className="winner-label-pop flex items-center gap-2 uppercase font-bold tracking-[0.2em] text-[clamp(16px,1.6vw,30px)]"
                    style={{ color: BJJ_LOGO_ORANGE }}
                  >
                    <Trophy className="w-[1.05em] h-[1.05em]" />
                    <span>VENCEDOR</span>
                  </div>
                )}
              </div>

              <h2
                data-testid="display-athlete-one-name"
                style={isOneWinner ? { color: BJJ_LOGO_ORANGE } : undefined}
                className={`uppercase font-bold tracking-wide text-center w-full text-[clamp(26px,2.8vw,68px)] leading-tight line-clamp-2 transition-colors ${
                  isOneWinner ? '' : isTwoWinner ? 'text-white/55' : 'text-white'
                }`}
                title={state.athleteOneName}
              >
                {state.athleteOneName}
              </h2>
            </div>

            <ScoreCard score={state.athleteOneScore} variant="one" testId="display-score-one" />
          </div>
        </div>

        {/* CENTRO: LOGO BEM GRANDE E CHEIO + TIMER COMPACTO EMBAIXO + FASE DA LUTA */}
        <div className="flex flex-col items-center justify-end h-full pt-[1vh] pb-[5vh] gap-[clamp(8px,1.8vh,24px)]">
          <div className="flex-1 flex items-center justify-center w-full min-h-0">
            <img
              src="./img/logo-bjj-family-white-sem-fundo.png"
              alt="Logo BJJ Family"
              className="object-contain w-[clamp(440px,42vw,820px)] max-h-[68vh]"
            />
          </div>

          <div className="rounded-xl flex flex-col items-center px-6 py-4 shadow-xl w-[20vw] min-w-[240px]">
            <TimerDigits
              remainingTime={state.remainingTime}
              fontSize="clamp(68px, 7.2vw, 230px)"
            />
            {activePhaseLabel && (
              <span
                data-testid="display-phase-label"
                className="mt-2.5 text-xs uppercase tracking-[0.2em] text-neutral-400 font-semibold whitespace-nowrap"
              >
                {activePhaseLabel}
              </span>
            )}
          </div>
        </div>

        {/* ATLETA 2 (DIREITA — placar fixo na altura original, nome mais alto com mais espaço) */}
        <div className="flex flex-col justify-end items-end h-full pb-[14vh] min-w-0">
          <div className="flex flex-col items-center gap-[clamp(76px,13vh,155px)] w-[20vw] min-w-[220px]">
            <div className="flex flex-col items-center w-full">
              <div className="h-[clamp(26px,2.8vh,42px)] flex items-center justify-center mb-1">
                {isTwoWinner && (
                  <div
                    data-testid="display-winner-label-2"
                    className="winner-label-pop flex items-center gap-2 uppercase font-bold tracking-[0.2em] text-[clamp(16px,1.6vw,30px)]"
                    style={{ color: BJJ_LOGO_ORANGE }}
                  >
                    <Trophy className="w-[1.05em] h-[1.05em]" />
                    <span>VENCEDOR</span>
                  </div>
                )}
              </div>

              <h2
                data-testid="display-athlete-two-name"
                style={isTwoWinner ? { color: BJJ_LOGO_ORANGE } : undefined}
                className={`uppercase font-bold tracking-wide text-center w-full text-[clamp(26px,2.8vw,68px)] leading-tight line-clamp-2 transition-colors ${
                  isTwoWinner ? '' : isOneWinner ? 'text-white/55' : 'text-white'
                }`}
                title={state.athleteTwoName}
              >
                {state.athleteTwoName}
              </h2>
            </div>

            <ScoreCard score={state.athleteTwoScore} variant="two" testId="display-score-two" />
          </div>
        </div>
      </section>
    </main>
  );
};
