import React, { useEffect, useRef, useState } from 'react';
import {
  Check,
  ChevronRight,
  Clock,
  GitBranch,
  ListOrdered,
  Maximize2,
  Monitor,
  Pause,
  Play,
  Trophy,
} from 'lucide-react';
import {
  BJJ_LOGO_ORANGE,
  TIMER_PRESETS,
  TIMER_PRESET_SECONDS,
  TimerPresetMinutes,
} from '../types/scoreboard';
import { useScoreboardController } from '../hooks/useScoreboardController';
import {
  findNextIncompleteBracket,
  getNextReadyMatch,
} from '../services/bracketEngine';
import { ScoreCard } from './ScoreCard';
import { TimerDigits } from './TimerDigits';
import { BracketModal } from './BracketModal';
import { PrintChampionshipModal } from './PrintChampionshipModal';

const POSITIVE_POINTS = [2, 3, 4] as const;
const NEGATIVE_POINTS = [-2, -3, -4] as const;

export const ControlScreen: React.FC = () => {
  const {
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
  } = useScoreboardController();

  const [timerMenuOpen, setTimerMenuOpen] = useState(false);
  const [bracketModalOpen, setBracketModalOpen] = useState(false);
  const [bracketModalView, setBracketModalView] = useState<'view' | 'create' | 'absoluto'>('view');
  const [printModalOpen, setPrintModalOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    document.title = 'Placar BJJ Family — Controle do Juiz';
  }, []);

  useEffect(() => {
    if (!timerMenuOpen) return;
    const onPointerDown = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setTimerMenuOpen(false);
      }
    };
    window.addEventListener('mousedown', onPointerDown);
    return () => window.removeEventListener('mousedown', onPointerDown);
  }, [timerMenuOpen]);

  const isScoreLocked = !state.matchActive && !state.canEditScore;
  const scoreButtonBase = isScoreLocked
    ? 'opacity-30 cursor-not-allowed bg-neutral-700'
    : 'bg-neutral-800 hover:bg-white/10 active:scale-95';

  const handleToggleFullscreen = () => {
    if (window.placarAPI) {
      void window.placarAPI.toggleFullscreen();
      return;
    }
    if (!document.fullscreenElement) {
      void document.documentElement.requestFullscreen?.();
    } else {
      void document.exitFullscreen?.();
    }
  };

  const handleOpenDisplay = () => {
    if (window.placarAPI) {
      void window.placarAPI.openDisplayWindow();
    } else {
      window.open(`${window.location.origin}${window.location.pathname}#/display`, '_blank');
    }
  };

  const handleSelectTime = (minutes: TimerPresetMinutes) => {
    setTime(minutes);
    setTimerMenuOpen(false);
  };

  const hasBrackets = state.brackets.length > 0;
  const currentBracket =
    state.brackets.find((b) => b.id === state.activeBracketId) ?? state.brackets[0] ?? null;
  const nextBracketReady = currentBracket ? getNextReadyMatch(currentBracket) : null;
  const activeMatchObj =
    currentBracket && state.activeBracketMatch
      ? currentBracket.matches.find((m) => m.id === state.activeBracketMatch?.matchId) ?? null
      : null;

  const nextBracketObj = currentBracket
    ? findNextIncompleteBracket(state.brackets, currentBracket.id)
    : null;

  const activePhaseLabel = activeMatchObj ? activeMatchObj.roundTitle : 'Luta';
  const isCurrentMatchDecided =
    state.winnerSide !== null || activeMatchObj?.status === 'done';

  const isOneWinner = state.winnerSide === 1;
  const isTwoWinner = state.winnerSide === 2;

  return (
    <main className="h-screen w-screen bg-neutral-900 overflow-hidden flex flex-col">
      {/* Barra superior limpa e unificada do Juiz */}
      <header className="w-full bg-neutral-950/90 border-b border-neutral-800 px-5 py-2 flex items-center justify-between gap-3 shrink-0">
        <div className="flex items-center gap-2.5 flex-wrap min-w-0">
          {/* Ver Chave / Montar Chave (mesmo padrão limpo e escuro) */}
          <button
            type="button"
            onClick={() => {
              setBracketModalView('view');
              setBracketModalOpen(true);
            }}
            data-testid="open-bracket-btn"
            className="flex items-center gap-2 px-3.5 py-1.5 rounded-lg bg-neutral-800 hover:bg-white/10 text-white text-sm uppercase tracking-wide transition"
          >
            <GitBranch className="w-4 h-4 text-[#FF6A0D]" />
            <span>{hasBrackets ? 'Ver Chave' : 'Montar Chave'}</span>
          </button>

          {/* Seletor rápido de Chaves */}
          {hasBrackets && currentBracket && (
            <div className="flex items-center gap-2">
              <div className="flex items-center gap-1.5 bg-neutral-900 border border-neutral-700 rounded-lg px-2 py-1">
                <ListOrdered className="w-4 h-4 text-[#FF6A0D] shrink-0" />
                <select
                  data-testid="bracket-selector"
                  aria-label="Selecionar chave"
                  value={currentBracket.id}
                  onChange={(e) => selectBracket(e.target.value)}
                  className="bg-neutral-900 text-white text-sm uppercase tracking-wide pr-2 focus:outline-none max-w-[260px]"
                >
                  {state.brackets.map((br) => (
                    <option key={br.id} value={br.id} className="bg-neutral-900 text-white">
                      {br.isComplete ? '✓ ' : ''}
                      {br.isAbsoluto ? '★ ' : ''}
                      {br.name} ({br.competitors.length} atletas)
                    </option>
                  ))}
                </select>
              </div>
            </div>
          )}
        </div>

        {/* Controles de janela */}
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={handleOpenDisplay}
            title="Abrir / Focar Tela 2 (Placar TV)"
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-neutral-800 hover:bg-white/10 text-neutral-200 text-xs uppercase tracking-wide transition"
          >
            <Monitor className="w-4 h-4" />
            <span className="hidden sm:inline">Tela 2</span>
          </button>

          <button
            type="button"
            onClick={handleToggleFullscreen}
            title="Tela Cheia (F11)"
            className="p-1.5 rounded-lg bg-neutral-800 hover:bg-white/10 text-neutral-200 transition"
          >
            <Maximize2 className="w-4 h-4" />
          </button>
        </div>
      </header>

      {/* CORPO PRINCIPAL — ESPAÇAMENTO IGUAL ENTRE NOME <-> BOTÕES <-> PLACAR */}
      <section className="flex-1 min-h-0 w-full grid grid-cols-3 px-[3vw]">
        {/* =========================
             ATLETA 1 (ESQUERDA)
        ========================== */}
        <div className="flex flex-col justify-center items-start h-full py-[2vh] min-w-0">
          <div className="flex flex-col items-center gap-[clamp(28px,4.8vh,58px)] w-[20vw] min-w-[230px]">
            <div className="flex flex-col items-center w-full">
              <div className="h-[clamp(22px,2.5vh,34px)] flex items-center justify-center mb-0.5">
                {isOneWinner && (
                  <div
                    data-testid="control-winner-label-1"
                    className="winner-label-pop flex items-center gap-1.5 uppercase font-bold tracking-[0.2em] text-[clamp(14px,1.3vw,24px)]"
                    style={{ color: BJJ_LOGO_ORANGE }}
                  >
                    <Trophy className="w-[1.05em] h-[1.05em]" />
                    <span>VENCEDOR</span>
                  </div>
                )}
              </div>

              <h2
                data-testid="control-athlete-one-name"
                style={isOneWinner ? { color: BJJ_LOGO_ORANGE } : undefined}
                className={`uppercase font-bold tracking-wide text-center w-full text-[clamp(22px,2.4vw,52px)] leading-tight line-clamp-2 transition-colors ${
                  isOneWinner ? '' : isTwoWinner ? 'text-white/55' : 'text-white'
                }`}
                title={state.athleteOneName}
              >
                {state.athleteOneName}
              </h2>
            </div>

            <div className="flex flex-col items-center">
              <ul className="flex gap-5 xl:gap-7 justify-center">
                {POSITIVE_POINTS.map((pts) => (
                  <li key={`a1-plus-${pts}`}>
                    <button
                      type="button"
                      data-testid={`a1-plus-${pts}`}
                      disabled={!state.canEditScore}
                      onClick={() => adjustScore(1, pts)}
                      className={`${scoreButtonBase} w-12 h-14 text-white text-lg font-medium rounded-[5px] transition flex items-center justify-center`}
                    >
                      +{pts}
                    </button>
                  </li>
                ))}
              </ul>

              <ul className="flex gap-5 xl:gap-7 mt-3.5 justify-center">
                {NEGATIVE_POINTS.map((pts) => (
                  <li key={`a1-minus-${Math.abs(pts)}`}>
                    <button
                      type="button"
                      data-testid={`a1-minus-${Math.abs(pts)}`}
                      disabled={!state.canEditScore}
                      onClick={() => adjustScore(1, pts)}
                      className={`${scoreButtonBase} w-12 h-14 text-white text-lg font-medium rounded-[5px] transition flex items-center justify-center`}
                    >
                      {pts}
                    </button>
                  </li>
                ))}
              </ul>
            </div>

            <ScoreCard score={state.athleteOneScore} variant="one" testId="control-score-one" />
          </div>
        </div>

        {/* =========================
             CENTRO: LOGO + RELÓGIO + FASE DA LUTA + CHECKS COMPACTOS DE VENCEDOR
        ========================== */}
        <div className="flex flex-col items-center justify-center h-full py-[2vh] gap-[clamp(14px,3vh,40px)]">
          <div className="flex justify-center items-center">
            <img
              src="./img/logo-bjj-family-white-sem-fundo.png"
              alt="Logo BJJ Family"
              className="object-contain w-[clamp(220px,22vw,390px)] max-h-[38vh]"
            />
          </div>

          <div className="rounded-xl flex flex-col items-center p-7 shadow-xl w-[20vw] min-w-[260px]">
            <TimerDigits
              remainingTime={state.remainingTime}
              fontSize="clamp(74px, 7.6vw, 240px)"
            />

            <div className="flex flex-col items-center gap-3.5 w-full mt-4">
              <button
                type="button"
                data-testid="timer-toggle-btn"
                onClick={toggleTimer}
                aria-label={state.isRunning ? 'Pausar cronômetro' : 'Iniciar cronômetro'}
                className="text-white hover:text-neutral-300 active:scale-95 transition p-1.5"
              >
                {state.isRunning ? (
                  <Pause className="w-9 h-9 fill-white" />
                ) : (
                  <Play className="w-9 h-9 fill-white" />
                )}
              </button>

              <div className="relative" ref={menuRef}>
                <button
                  type="button"
                  data-testid="timer-menu-btn"
                  aria-label="Selecionar tempo de luta"
                  onClick={() => setTimerMenuOpen((open) => !open)}
                  className="text-white bg-neutral-900 px-4 py-2 rounded-lg hover:bg-white/10 transition flex items-center justify-center"
                >
                  <Clock className="w-7 h-7" />
                </button>

                {timerMenuOpen && (
                  <div
                    data-testid="timer-menu-popover"
                    className="absolute bottom-14 left-1/2 -translate-x-1/2 bg-neutral-950 border border-neutral-800 rounded-xl shadow-2xl flex gap-2 p-4 z-30 whitespace-nowrap"
                  >
                    {TIMER_PRESETS.map((minutes) => {
                      const secs = TIMER_PRESET_SECONDS[minutes];
                      const isTestMode = minutes === 2 && secs !== 120;
                      return (
                        <button
                          key={minutes}
                          type="button"
                          data-testid={`set-time-${minutes}`}
                          onClick={() => handleSelectTime(minutes)}
                          className={`px-5 py-2 rounded-lg text-white text-lg transition ${
                            state.selectedMinutes === minutes
                              ? 'bg-green-800 text-yellow-300 hover:bg-green-700'
                              : 'bg-neutral-800 hover:bg-white/10'
                          }`}
                        >
                          {isTestMode ? `2 min (${secs}s teste)` : `${minutes} minutos`}
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Linha compacta abaixo da seleção de tempo: [Check Atleta 1]  FASE DA LUTA  [Check Atleta 2] */}
              <div className="flex items-center justify-center gap-3 pt-1">
                <button
                  type="button"
                  data-testid="quick-winner-1"
                  disabled={!state.canEditScore}
                  onClick={() => declareWinner(1)}
                  title={
                    !state.canEditScore
                      ? 'Inicie a luta (Play) para declarar o vencedor'
                      : isOneWinner
                        ? 'Clique novamente para desmarcar vencedor'
                        : `Declarar ${state.athleteOneName} vencedor (empate / finalização)`
                  }
                  className={`w-6 h-6 rounded-md flex items-center justify-center transition ${
                    !state.canEditScore
                      ? 'opacity-30 cursor-not-allowed bg-neutral-800 text-neutral-500'
                      : isOneWinner
                        ? 'bg-[#FF6A0D] text-white'
                        : 'bg-neutral-800 hover:bg-[#FF6A0D] text-neutral-400 hover:text-white'
                  }`}
                >
                  <Check className="w-3.5 h-3.5 stroke-[2.6]" />
                </button>

                <span
                  data-testid="active-phase-label"
                  className="text-xs uppercase tracking-[0.2em] text-neutral-400 font-semibold whitespace-nowrap"
                >
                  {activePhaseLabel}
                </span>

                <button
                  type="button"
                  data-testid="quick-winner-2"
                  disabled={!state.canEditScore}
                  onClick={() => declareWinner(2)}
                  title={
                    !state.canEditScore
                      ? 'Inicie a luta (Play) para declarar o vencedor'
                      : isTwoWinner
                        ? 'Clique novamente para desmarcar vencedor'
                        : `Declarar ${state.athleteTwoName} vencedor (empate / finalização)`
                  }
                  className={`w-6 h-6 rounded-md flex items-center justify-center transition ${
                    !state.canEditScore
                      ? 'opacity-30 cursor-not-allowed bg-neutral-800 text-neutral-500'
                      : isTwoWinner
                        ? 'bg-[#FF6A0D] text-white'
                        : 'bg-neutral-800 hover:bg-[#FF6A0D] text-neutral-400 hover:text-white'
                  }`}
                >
                  <Check className="w-3.5 h-3.5 stroke-[2.6]" />
                </button>
              </div>

              {/* Botão dinâmico embaixo da fase: Próxima Luta OU Próxima Chave (quando a atual acabar) */}
              <div className="h-8 flex items-center justify-center">
                {currentBracket?.isComplete && nextBracketObj ? (
                  <button
                    type="button"
                    data-testid="next-bracket-btn"
                    onClick={() => selectBracket(nextBracketObj.id)}
                    className="px-3 py-1 rounded-md bg-neutral-800 hover:bg-[#FF6A0D] text-neutral-300 hover:text-white text-xs font-semibold uppercase tracking-wider flex items-center gap-1 transition"
                  >
                    <span>Próxima Chave</span>
                    <ChevronRight className="w-3.5 h-3.5" />
                  </button>
                ) : isCurrentMatchDecided &&
                  nextBracketReady &&
                  nextBracketReady.id !== state.activeBracketMatch?.matchId ? (
                  <button
                    type="button"
                    data-testid="next-bracket-match-btn"
                    onClick={nextBracketMatch}
                    className="px-3 py-1 rounded-md bg-neutral-800 hover:bg-[#FF6A0D] text-neutral-300 hover:text-white text-xs font-semibold uppercase tracking-wider flex items-center gap-1 transition"
                  >
                    <span>Próxima Luta</span>
                    <ChevronRight className="w-3.5 h-3.5" />
                  </button>
                ) : null}
              </div>
            </div>
          </div>
        </div>

        {/* =========================
             ATLETA 2 (DIREITA)
        ========================== */}
        <div className="flex flex-col justify-center items-end h-full py-[2vh] min-w-0">
          <div className="flex flex-col items-center gap-[clamp(28px,4.8vh,58px)] w-[20vw] min-w-[230px]">
            <div className="flex flex-col items-center w-full">
              <div className="h-[clamp(22px,2.5vh,34px)] flex items-center justify-center mb-0.5">
                {isTwoWinner && (
                  <div
                    data-testid="control-winner-label-2"
                    className="winner-label-pop flex items-center gap-1.5 uppercase font-bold tracking-[0.2em] text-[clamp(14px,1.3vw,24px)]"
                    style={{ color: BJJ_LOGO_ORANGE }}
                  >
                    <Trophy className="w-[1.05em] h-[1.05em]" />
                    <span>VENCEDOR</span>
                  </div>
                )}
              </div>

              <h2
                data-testid="control-athlete-two-name"
                style={isTwoWinner ? { color: BJJ_LOGO_ORANGE } : undefined}
                className={`uppercase font-bold tracking-wide text-center w-full text-[clamp(22px,2.4vw,52px)] leading-tight line-clamp-2 transition-colors ${
                  isTwoWinner ? '' : isOneWinner ? 'text-white/55' : 'text-white'
                }`}
                title={state.athleteTwoName}
              >
                {state.athleteTwoName}
              </h2>
            </div>

            <div className="flex flex-col items-center">
              <ul className="flex gap-5 xl:gap-7 justify-center">
                {POSITIVE_POINTS.map((pts) => (
                  <li key={`a2-plus-${pts}`}>
                    <button
                      type="button"
                      data-testid={`a2-plus-${pts}`}
                      disabled={!state.canEditScore}
                      onClick={() => adjustScore(2, pts)}
                      className={`${scoreButtonBase} w-12 h-14 text-white text-lg font-medium rounded-[5px] transition flex items-center justify-center`}
                    >
                      +{pts}
                    </button>
                  </li>
                ))}
              </ul>

              <ul className="flex gap-5 xl:gap-7 mt-3.5 justify-center">
                {NEGATIVE_POINTS.map((pts) => (
                  <li key={`a2-minus-${Math.abs(pts)}`}>
                    <button
                      type="button"
                      data-testid={`a2-minus-${Math.abs(pts)}`}
                      disabled={!state.canEditScore}
                      onClick={() => adjustScore(2, pts)}
                      className={`${scoreButtonBase} w-12 h-14 text-white text-lg font-medium rounded-[5px] transition flex items-center justify-center`}
                    >
                      {pts}
                    </button>
                  </li>
                ))}
              </ul>
            </div>

            <ScoreCard score={state.athleteTwoScore} variant="two" testId="control-score-two" />
          </div>
        </div>
      </section>

      <BracketModal
        isOpen={bracketModalOpen}
        initialView={bracketModalView}
        championshipTitle={state.championshipTitle}
        brackets={state.brackets}
        activeBracketId={state.activeBracketId}
        activeBracketMatch={state.activeBracketMatch}
        onClose={() => setBracketModalOpen(false)}
        onSelectBracket={selectBracket}
        onUpsertBracket={upsertBracket}
        onDeleteBracket={deleteBracket}
        onLoadMatch={loadBracketMatch}
        onSetWinner={setBracketMatchWinnerManual}
        onOpenPrint={() => setPrintModalOpen(true)}
        onImportBrackets={importBrackets}
      />

      <PrintChampionshipModal
        isOpen={printModalOpen}
        championshipTitle={state.championshipTitle}
        brackets={state.brackets}
        onChangeTitle={setChampionshipTitle}
        onClose={() => setPrintModalOpen(false)}
      />
    </main>
  );
};
