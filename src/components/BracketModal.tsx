import React, { useEffect, useRef, useState } from 'react';
import {
  Award,
  CheckCircle2,
  Download,
  GitBranch,
  Medal,
  Plus,
  Printer,
  Shuffle,
  Trash2,
  Trophy,
  Upload,
  Users,
  X,
} from 'lucide-react';
import {
  AbsolutoClass,
  ActiveBracketRef,
  Bracket,
  BracketMatch,
} from '../types/scoreboard';
import {
  bracketHasProgress,
  buildMirroredLayout,
  collectMedalistsFromBrackets,
  createBracket,
  shuffleCompetitors,
  updateBracketPreservingResults,
} from '../services/bracketEngine';
import {
  ChampionshipArchive,
  buildSafeArchiveFileName,
  parseChampionshipArchive,
  serializeChampionshipArchive,
} from '../services/championshipArchive';
import { ImportChampionshipModal } from './ImportChampionshipModal';

interface BracketModalProps {
  isOpen: boolean;
  initialView?: 'view' | 'create' | 'absoluto';
  championshipTitle: string;
  brackets: Bracket[];
  activeBracketId: string | null;
  activeBracketMatch: ActiveBracketRef | null;
  onClose: () => void;
  onSelectBracket: (bracketId: string) => void;
  onUpsertBracket: (bracket: Bracket) => void;
  onDeleteBracket: (bracketId: string) => void;
  onLoadMatch: (bracketId: string, matchId: string) => void;
  onSetWinner: (bracketId: string, matchId: string, winnerSide: 1 | 2) => void;
  onOpenPrint: () => void;
  onImportBrackets: (payload: {
    brackets: Bracket[];
    championshipTitle: string;
    replaceExisting: boolean;
  }) => void;
}

const STANDARD_COUNTS = [2, 3, 4, 5, 6, 7, 8] as const;
const ABSOLUTO_COUNTS = [2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16] as const;

export const BracketModal: React.FC<BracketModalProps> = ({
  isOpen,
  initialView = 'view',
  championshipTitle,
  brackets,
  activeBracketId,
  activeBracketMatch,
  onClose,
  onSelectBracket,
  onUpsertBracket,
  onDeleteBracket,
  onLoadMatch,
  onSetWinner,
  onOpenPrint,
  onImportBrackets,
}) => {
  const [mode, setMode] = useState<'view' | 'create' | 'absoluto'>('view');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [bracketName, setBracketName] = useState('Chave 01');
  const [competitorCount, setCompetitorCount] = useState<number>(3);
  const [names, setNames] = useState<string[]>(['', '', '']);
  const [absolutoClass, setAbsolutoClass] = useState<AbsolutoClass>('livre');
  const [archiveNotice, setArchiveNotice] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);
  const [pendingArchive, setPendingArchive] = useState<{
    archive: ChampionshipArchive;
    fileName: string | null;
  } | null>(null);
  const browserImportInputRef = useRef<HTMLInputElement | null>(null);

  const currentBracket =
    brackets.find((b) => b.id === activeBracketId) ?? brackets[0] ?? null;

  useEffect(() => {
    if (!isOpen) return;
    if (initialView === 'absoluto') {
      setMode('absoluto');
      setEditingId(null);
      setAbsolutoClass('livre');
      setBracketName('Absoluto Livre');
      setCompetitorCount(4);
      setNames(['', '', '', '']);
      return;
    }

    if (initialView === 'create') {
      setMode('create');
      setEditingId(null);
      setBracketName(`Chave ${String(brackets.length + 1).padStart(2, '0')}`);
      setCompetitorCount(3);
      setNames(['', '', '']);
    } else {
      setMode('view');
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen, initialView]);

  if (!isOpen) return null;

  const handleCountChange = (count: number) => {
    setCompetitorCount(count);
    setNames((prev) => {
      const next = [...prev];
      while (next.length < count) next.push('');
      return next.slice(0, count);
    });
  };

  const startNewBracket = () => {
    setEditingId(null);
    const weightCount = brackets.filter((b) => !b.isAbsoluto).length;
    setBracketName(`Chave ${String(weightCount + 1).padStart(2, '0')}`);
    setCompetitorCount(3);
    setNames(['', '', '']);
    setMode('create');
  };

  const startNewAbsoluto = () => {
    setEditingId(null);
    setAbsolutoClass('livre');
    setBracketName('Absoluto Livre');
    setCompetitorCount(4);
    setNames(['', '', '', '']);
    setMode('absoluto');
  };

  const startEditCurrent = () => {
    if (!currentBracket) return;
    setEditingId(currentBracket.id);
    setBracketName(currentBracket.name);
    setCompetitorCount(currentBracket.competitors.length);
    setNames([...currentBracket.competitors]);
    if (currentBracket.isAbsoluto) {
      setAbsolutoClass(currentBracket.absolutoClass ?? 'livre');
      setMode('absoluto');
    } else {
      setMode('create');
    }
  };

  const handleImportMedalists = () => {
    const medalists = collectMedalistsFromBrackets(brackets);
    if (medalists.length === 0) return;
    const targetCount = Math.max(2, Math.min(16, medalists.length));
    const padded = [...medalists.slice(0, targetCount)];
    while (padded.length < targetCount) padded.push('');
    setCompetitorCount(targetCount);
    setNames(padded);
  };

  const handleShuffle = () => {
    setNames((prev) => shuffleCompetitors(prev.slice(0, competitorCount)));
  };

  const handleSaveBracket = (e: React.FormEvent) => {
    e.preventDefault();
    const isAbs = mode === 'absoluto';
    const cleanedNames = names
      .slice(0, competitorCount)
      .map((n, i) => n.trim() || `Atleta ${i + 1}`);

    const existing = editingId ? brackets.find((b) => b.id === editingId) ?? null : null;
    const built = existing
      ? updateBracketPreservingResults(existing, bracketName, cleanedNames, {
          isAbsoluto: isAbs,
          absolutoClass: isAbs ? absolutoClass : undefined,
        })
      : createBracket(bracketName, cleanedNames, {
          isAbsoluto: isAbs,
          absolutoClass: isAbs ? absolutoClass : undefined,
        });
    onUpsertBracket(built);
    setEditingId(null);
    setMode('view');
  };

  const handlePutOnScoreboard = (bracketId: string, matchId: string) => {
    onLoadMatch(bracketId, matchId);
    onClose();
  };

  const updateAbsolutoClass = (cls: AbsolutoClass) => {
    setAbsolutoClass(cls);
    if (!editingId) {
      setBracketName(cls === 'cruzador' ? 'Absoluto Cruzador' : 'Absoluto Livre');
    }
  };

  const handleExportChampionship = async () => {
    setArchiveNotice(null);
    const content = serializeChampionshipArchive(championshipTitle, brackets);
    const defaultFileName = buildSafeArchiveFileName(championshipTitle);

    if (window.placarAPI) {
      const res = await window.placarAPI.exportChampionshipFile({
        content,
        defaultFileName,
      });
      if (res.saved) {
        setArchiveNotice({
          type: 'success',
          text: `Chave de luta baixada em: ${res.filePath}`,
        });
      } else if (res.error) {
        setArchiveNotice({ type: 'error', text: `Erro ao baixar arquivo: ${res.error}` });
      }
      return;
    }

    const blob = new Blob([content], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = defaultFileName;
    a.click();
    URL.revokeObjectURL(url);
    setArchiveNotice({
      type: 'success',
      text: `Arquivo ${defaultFileName} baixado com sucesso!`,
    });
  };

  const handleImportArchiveText = (rawText: string, fileName: string | null) => {
    try {
      const parsed = parseChampionshipArchive(rawText);
      setArchiveNotice(null);
      setPendingArchive({ archive: parsed, fileName });
    } catch (err) {
      setArchiveNotice({
        type: 'error',
        text: err instanceof Error ? err.message : 'Erro ao ler arquivo .bjjfamily.',
      });
    }
  };

  const handleImportChampionship = async () => {
    setArchiveNotice(null);
    if (window.placarAPI) {
      const res = await window.placarAPI.importChampionshipFile();
      if (res.loaded && res.content) {
        handleImportArchiveText(res.content, res.fileName ?? null);
      } else if (res.error) {
        setArchiveNotice({ type: 'error', text: `Erro ao abrir arquivo: ${res.error}` });
      }
      return;
    }
    browserImportInputRef.current?.click();
  };

  const handleBrowserArchiveSelected = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      handleImportArchiveText(String(reader.result || ''), file.name);
    };
    reader.readAsText(file, 'utf-8');
    e.target.value = '';
  };

  const renderMatchBox = (
    bracketId: string,
    match: BracketMatch,
    options?: { compact?: boolean; highlightFinal?: boolean }
  ) => {
    const isOnScoreboard =
      activeBracketMatch?.bracketId === bracketId &&
      activeBracketMatch?.matchId === match.id;
    const isSkipped = match.status === 'skipped';
    const isDone = match.status === 'done';
    const canClickToLoad = Boolean(match.athleteOne && match.athleteTwo && !isSkipped);
    const compact = Boolean(options?.compact);

    const slotOneWon = match.winnerSide === 1;
    const slotTwoWon = match.winnerSide === 2;
    const slotOneLost = isDone && slotTwoWon;
    const slotTwoLost = isDone && slotOneWon;

    return (
      <div
        key={match.id}
        data-testid={`bracket-match-${match.id}`}
        onClick={() => {
          if (canClickToLoad) handlePutOnScoreboard(bracketId, match.id);
        }}
        title={canClickToLoad ? 'Clique para abrir esta luta no placar' : undefined}
        className={`rounded-xl border transition ${
          canClickToLoad ? 'cursor-pointer hover:border-[#FF6A0D]/70' : ''
        } ${compact ? 'p-2.5 w-[92%] mx-auto' : 'p-3.5 w-full'} ${
          isOnScoreboard
            ? 'bg-neutral-950 border-[#FF6A0D]'
            : isSkipped
              ? 'bg-neutral-950/60 border-neutral-800 opacity-50'
              : options?.highlightFinal
                ? 'bg-neutral-950 border-[#FF6A0D]/70'
                : 'bg-neutral-950 border-neutral-700'
        }`}
      >
        <div
          className={`flex items-center justify-between uppercase text-neutral-400 ${
            compact ? 'text-[11px] mb-1.5' : 'text-xs mb-2'
          }`}
        >
          <span className={options?.highlightFinal ? 'text-[#FF6A0D] font-bold' : ''}>
            {match.roundTitle}
          </span>
          {isOnScoreboard && (
            <span className="px-2 py-0.5 rounded bg-[#FF6A0D] text-white font-bold text-[10px]">
              No Placar
            </span>
          )}
          {isDone && !isOnScoreboard && (
            <span className="flex items-center gap-1 text-[#FF6A0D] font-semibold text-[11px]">
              <CheckCircle2 className="w-3.5 h-3.5" />
              Concluída
            </span>
          )}
          {isSkipped && (
            <span className="text-neutral-400 font-semibold text-[11px]">Encerrada</span>
          )}
        </div>

        {isSkipped ? (
          <p className="text-xs text-neutral-400 py-2">
            Final não necessária — classificação já definida.
          </p>
        ) : (
          <div className={compact ? 'space-y-1.5' : 'space-y-2'}>
            {/* Slot Atleta 1 — cinza antes da luta; laranja se venceu; cinza apagado se perdeu */}
            <div
              className={`flex items-center justify-between gap-2 rounded-lg border ${
                compact ? 'px-2.5 py-1.5' : 'px-3 py-2'
              } ${
                slotOneWon
                  ? 'bg-[#FF6A0D]/15 border-[#FF6A0D] text-[#FF6A0D]'
                  : slotOneLost
                    ? 'bg-neutral-800 border-neutral-700 text-neutral-400'
                    : 'bg-neutral-900 border-neutral-800 text-white'
              }`}
            >
              <span
                className={`uppercase font-semibold truncate ${
                  compact ? 'text-xs' : 'text-sm'
                }`}
              >
                {match.athleteOne || 'Aguardando...'}
              </span>
              <div className="flex items-center gap-1.5 shrink-0">
                {typeof match.scoreOne === 'number' && (
                  <span className="text-xs px-1.5 py-0.5 rounded bg-neutral-900/70 text-neutral-300">
                    {match.scoreOne}
                  </span>
                )}
                {match.athleteOne && match.athleteTwo && (
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onSetWinner(bracketId, match.id, 1);
                    }}
                    title={`Definir ${match.athleteOne} como vencedor`}
                    className={`p-1 rounded transition ${
                      slotOneWon
                        ? 'bg-[#FF6A0D] text-white'
                        : 'bg-neutral-700 hover:bg-[#FF6A0D] hover:text-white text-neutral-300'
                    }`}
                  >
                    <Trophy className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            </div>

            {/* Slot Atleta 2 — cinza antes da luta; laranja se venceu; cinza apagado se perdeu */}
            <div
              className={`flex items-center justify-between gap-2 rounded-lg border ${
                compact ? 'px-2.5 py-1.5' : 'px-3 py-2'
              } ${
                slotTwoWon
                  ? 'bg-[#FF6A0D]/15 border-[#FF6A0D] text-[#FF6A0D]'
                  : slotTwoLost
                    ? 'bg-neutral-800 border-neutral-700 text-neutral-400'
                    : 'bg-neutral-900 border-neutral-800 text-white'
              }`}
            >
              <span
                className={`uppercase font-semibold truncate ${
                  compact ? 'text-xs' : 'text-sm'
                }`}
              >
                {match.athleteTwo || 'Aguardando...'}
              </span>
              <div className="flex items-center gap-1.5 shrink-0">
                {typeof match.scoreTwo === 'number' && (
                  <span className="text-xs px-1.5 py-0.5 rounded bg-neutral-900/70 text-neutral-300">
                    {match.scoreTwo}
                  </span>
                )}
                {match.athleteOne && match.athleteTwo && (
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onSetWinner(bracketId, match.id, 2);
                    }}
                    title={`Definir ${match.athleteTwo} como vencedor`}
                    className={`p-1 rounded transition ${
                      slotTwoWon
                        ? 'bg-[#FF6A0D] text-white'
                        : 'bg-neutral-700 hover:bg-[#FF6A0D] hover:text-white text-neutral-300'
                    }`}
                  >
                    <Trophy className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            </div>
          </div>
        )}
      </div>
    );
  };

  const mirrored = currentBracket ? buildMirroredLayout(currentBracket) : null;
  const availableMedalists = collectMedalistsFromBrackets(brackets).length;
  const totalCols = mirrored
    ? mirrored.leftColumns.length + 1 + mirrored.rightColumns.length
    : 1;
  const isEditingOrCreating = mode === 'create' || mode === 'absoluto';
  const editingBracket = editingId ? brackets.find((b) => b.id === editingId) ?? null : null;
  const isEditingWithProgress = Boolean(editingBracket && bracketHasProgress(editingBracket));
  const willResetProgress = Boolean(
    isEditingWithProgress &&
      editingBracket &&
      (competitorCount !== editingBracket.competitors.length ||
        (mode === 'absoluto') !== Boolean(editingBracket.isAbsoluto))
  );

  return (
    <div
      className="fixed inset-0 z-50 bg-black/85 backdrop-blur-sm flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Chaveamento Visual"
    >
      <div className="bg-neutral-900 border border-neutral-700 rounded-xl w-full max-w-[94vw] h-[90vh] flex flex-col shadow-2xl overflow-hidden text-white">
        {/* Cabeçalho */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-neutral-800 bg-neutral-950">
          <div className="flex items-center gap-3">
            <GitBranch className="w-6 h-6 text-[#FF6A0D]" />
            <div>
              <h2 className="text-2xl font-bold uppercase tracking-wide">
                Chaves do Campeonato — BJJ Family
              </h2>
              <p className="text-sm text-neutral-400">
                Chaves de 2 a 8 atletas e Absoluto (2 a 16 atletas).
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            <input
              ref={browserImportInputRef}
              type="file"
              accept=".bjjfamily,.json"
              className="hidden"
              onChange={handleBrowserArchiveSelected}
            />

            {isEditingOrCreating && (
              <button
                type="button"
                onClick={() => {
                  setEditingId(null);
                  setMode('view');
                }}
                className="px-4 py-2 rounded-lg bg-neutral-800 hover:bg-neutral-700 text-sm uppercase tracking-wide"
              >
                {brackets.length > 0 ? 'Voltar para Chave' : 'Voltar'}
              </button>
            )}

            {/* Ao editar/criar uma chave, os botões Importar e Baixar não aparecem */}
            {!isEditingOrCreating && (
              <>
                <button
                  type="button"
                  onClick={handleImportChampionship}
                  data-testid="import-championship-btn"
                  className="flex items-center gap-2 px-3.5 py-1.5 rounded-lg bg-neutral-800 hover:bg-white/10 text-white text-sm uppercase tracking-wide transition"
                >
                  <Upload className="w-4 h-4 text-[#FF6A0D]" />
                  <span>Importar chave de luta</span>
                </button>
                {brackets.length > 0 && (
                  <button
                    type="button"
                    onClick={handleExportChampionship}
                    data-testid="export-championship-btn"
                    className="flex items-center gap-2 px-3.5 py-1.5 rounded-lg bg-neutral-800 hover:bg-white/10 text-white text-sm uppercase tracking-wide transition"
                  >
                    <Download className="w-4 h-4 text-[#FF6A0D]" />
                    <span>Baixar chave de luta</span>
                  </button>
                )}
              </>
            )}

            <button
              type="button"
              onClick={onClose}
              className="p-2 rounded-lg bg-neutral-800 hover:bg-neutral-700 text-neutral-300 hover:text-white"
              title="Fechar"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {archiveNotice && (
          <div
            className={`px-6 py-2.5 text-sm border-b flex items-center justify-between ${
              archiveNotice.type === 'success'
                ? 'bg-neutral-900 border-[#FF6A0D]/50 text-[#FF6A0D]'
                : 'bg-red-950/70 border-red-800 text-red-200'
            }`}
          >
            <span>{archiveNotice.text}</span>
            <button
              type="button"
              onClick={() => setArchiveNotice(null)}
              className="text-xs uppercase opacity-70 hover:opacity-100"
            >
              Fechar
            </button>
          </div>
        )}

        {/* MODO CRIAR / EDITAR CHAVE OU ABSOLUTO */}
        {isEditingOrCreating ? (
          <form
            onSubmit={handleSaveBracket}
            className="flex-1 overflow-y-auto p-6 space-y-6 custom-scrollbar"
          >
            {mode === 'absoluto' && (
              <div className="bg-neutral-950 border border-neutral-800 rounded-xl p-4">
                <label className="block text-xs uppercase tracking-wide text-neutral-400 mb-2">
                  Classe do Absoluto
                </label>
                <div className="grid grid-cols-2 gap-3 max-w-md">
                  <button
                    type="button"
                    onClick={() => updateAbsolutoClass('livre')}
                    className={`py-2.5 px-4 rounded-lg text-sm font-bold uppercase transition ${
                      absolutoClass === 'livre'
                        ? 'bg-[#FF6A0D] text-white'
                        : 'bg-neutral-800 text-neutral-300 hover:bg-neutral-700'
                    }`}
                  >
                    Absoluto Livre
                  </button>
                  <button
                    type="button"
                    onClick={() => updateAbsolutoClass('cruzador')}
                    className={`py-2.5 px-4 rounded-lg text-sm font-bold uppercase transition ${
                      absolutoClass === 'cruzador'
                        ? 'bg-[#FF6A0D] text-white'
                        : 'bg-neutral-800 text-neutral-300 hover:bg-neutral-700'
                    }`}
                  >
                    Cruzador (Galo ao Leve)
                  </button>
                </div>
              </div>
            )}

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div>
                <label className="block text-sm uppercase tracking-wide text-neutral-400 mb-2">
                  {mode === 'absoluto' ? 'Nome do Absoluto' : 'Nome da Chave'}
                </label>
                <input
                  type="text"
                  data-testid="bracket-name-input"
                  value={bracketName}
                  onChange={(e) => setBracketName(e.target.value)}
                  placeholder="Ex: Chave 01 - Infantil"
                  className="w-full bg-neutral-950 border border-neutral-700 rounded-lg px-4 py-3 text-lg uppercase text-white focus:outline-none focus:border-[#FF6A0D]"
                />
              </div>

              <div>
                <label className="block text-sm uppercase tracking-wide text-neutral-400 mb-2">
                  Quantos Competidores?
                </label>
                <div
                  className={`grid gap-2 ${
                    mode === 'absoluto' ? 'grid-cols-5 sm:grid-cols-8' : 'grid-cols-7'
                  }`}
                >
                  {(mode === 'absoluto' ? ABSOLUTO_COUNTS : STANDARD_COUNTS).map((num) => (
                    <button
                      key={num}
                      type="button"
                      data-testid={`competitor-count-${num}`}
                      onClick={() => handleCountChange(num)}
                      className={`py-3 rounded-lg text-xl font-bold transition ${
                        competitorCount === num
                          ? 'bg-[#FF6A0D] text-white shadow-lg'
                          : 'bg-neutral-800 text-white hover:bg-neutral-700'
                      }`}
                    >
                      {num}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div>
              <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
                <h3 className="text-sm uppercase tracking-wide text-neutral-400 flex items-center gap-2">
                  <Users className="w-4 h-4 text-[#FF6A0D]" />
                  Nomes dos {competitorCount} Competidores
                </h3>

                <div className="flex items-center gap-2">
                  {mode === 'absoluto' && availableMedalists > 0 && (
                    <button
                      type="button"
                      onClick={handleImportMedalists}
                      className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-neutral-800 hover:bg-neutral-700 text-xs uppercase text-yellow-300 transition"
                    >
                      <Medal className="w-3.5 h-3.5" />
                      Puxar Medalhistas ({availableMedalists})
                    </button>
                  )}
                  <button
                    type="button"
                    data-testid="shuffle-competitors-btn"
                    disabled={isEditingWithProgress}
                    onClick={handleShuffle}
                    title={
                      isEditingWithProgress
                        ? 'Não é possível sortear a ordem após lutas já concluídas'
                        : 'Sortear ordem dos atletas'
                    }
                    className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs uppercase transition ${
                      isEditingWithProgress
                        ? 'bg-neutral-800/40 text-neutral-500 cursor-not-allowed'
                        : 'bg-neutral-800 hover:bg-neutral-700 text-neutral-200'
                    }`}
                  >
                    <Shuffle className="w-3.5 h-3.5" />
                    Sortear Ordem
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {names.slice(0, competitorCount).map((name, idx) => {
                  let helper = `Competidor ${idx + 1}`;
                  if (competitorCount === 3) {
                    if (idx === 0) helper = 'Atleta 1 (Semifinal 1)';
                    else if (idx === 1) helper = 'Atleta 2 (Semifinal 1)';
                    else helper = 'Atleta 3 (Aguardando na Semifinal 2)';
                  }
                  return (
                    <div
                      key={idx}
                      className="bg-neutral-950 border border-neutral-800 rounded-lg p-3"
                    >
                      <label className="block text-xs uppercase text-neutral-400 mb-1">
                        {helper}
                      </label>
                      <input
                        type="text"
                        data-testid={`competitor-input-${idx}`}
                        value={name}
                        onChange={(e) => {
                          const val = e.target.value;
                          setNames((prev) =>
                            prev.map((item, i) => (i === idx ? val : item))
                          );
                        }}
                        placeholder={`Nome do Atleta ${idx + 1}`}
                        className="w-full bg-neutral-900 border border-neutral-700 rounded-lg px-3 py-2.5 text-base uppercase text-white focus:outline-none focus:border-[#FF6A0D]"
                      />
                    </div>
                  );
                })}
              </div>
            </div>

            {willResetProgress && (
              <div
                data-testid="edit-reset-warning"
                className="rounded-lg border border-yellow-600/60 bg-yellow-950/40 px-4 py-3 text-sm text-yellow-200"
              >
                Atenção: alterar a quantidade de competidores reiniciará os resultados já
                registrados nesta chave. Para apenas corrigir nomes, mantenha{' '}
                <strong>{editingBracket?.competitors.length} competidores</strong>.
              </div>
            )}

            <div className="flex justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={() => {
                  setEditingId(null);
                  setMode('view');
                }}
                className="px-5 py-2.5 rounded-lg bg-neutral-800 hover:bg-neutral-700 text-neutral-200 uppercase"
              >
                Cancelar
              </button>
              <button
                type="submit"
                data-testid="save-bracket-btn"
                className="px-7 py-3 rounded-lg bg-[#FF6A0D] hover:bg-[#e55d08] text-white text-lg font-bold uppercase tracking-wide transition"
              >
                Salvar luta
              </button>
            </div>
          </form>
        ) : brackets.length === 0 || !currentBracket || !mirrored ? (
          /* ESTADO VAZIO LIMPO */
          <div
            data-testid="empty-brackets-state"
            className="flex-1 flex flex-col items-center justify-center p-8 text-center gap-5"
          >
            <GitBranch className="w-14 h-14 text-neutral-600" />
            <div>
              <h3 className="text-2xl font-bold uppercase tracking-wide text-white">
                Nenhuma chave cadastrada
              </h3>
              <p className="text-sm text-neutral-400 mt-1">
                Crie uma nova chave de categoria, um Absoluto ou importe uma chave salva.
              </p>
            </div>
            <div className="flex items-center gap-3 flex-wrap justify-center">
              <button
                type="button"
                onClick={startNewBracket}
                data-testid="new-bracket-btn"
                className="flex items-center gap-2 px-4 py-2.5 rounded-lg bg-neutral-800 hover:bg-white/10 text-white text-sm uppercase tracking-wide transition"
              >
                <Plus className="w-4 h-4 text-[#FF6A0D]" />
                <span>Nova Chave</span>
              </button>
              <button
                type="button"
                onClick={startNewAbsoluto}
                className="flex items-center gap-2 px-4 py-2.5 rounded-lg bg-neutral-800 hover:bg-white/10 text-white text-sm uppercase tracking-wide transition"
              >
                <Award className="w-4 h-4 text-[#FF6A0D]" />
                <span>Absoluto</span>
              </button>
              <button
                type="button"
                onClick={handleImportChampionship}
                className="flex items-center gap-2 px-4 py-2.5 rounded-lg bg-neutral-800 hover:bg-white/10 text-white text-sm uppercase tracking-wide transition"
              >
                <Upload className="w-4 h-4 text-[#FF6A0D]" />
                <span>Importar chave de luta</span>
              </button>
            </div>
          </div>
        ) : (
          /* MODO VISUALIZAR CHAVE ESPELHADA */
          <div className="flex-1 min-h-0 flex flex-col overflow-hidden">
            <div className="px-6 py-3 border-b border-neutral-800 bg-neutral-900/70 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-3 flex-wrap">
                <span className="text-xs uppercase text-neutral-400">Selecionar Chave:</span>
                <select
                  data-testid="bracket-modal-selector"
                  value={currentBracket.id}
                  onChange={(e) => onSelectBracket(e.target.value)}
                  className="bg-neutral-950 border border-neutral-700 rounded-lg px-3 py-2 text-base uppercase text-white focus:outline-none focus:border-[#FF6A0D]"
                >
                  {brackets.map((b) => (
                    <option key={b.id} value={b.id} className="bg-neutral-950 text-white">
                      {b.isComplete ? '✓ ' : ''}
                      {b.isAbsoluto ? '★ ' : ''}
                      {b.name} ({b.competitors.length} atletas)
                    </option>
                  ))}
                </select>

                <button
                  type="button"
                  data-testid="edit-bracket-btn"
                  onClick={startEditCurrent}
                  className="px-3 py-2 rounded-lg bg-neutral-800 hover:bg-neutral-700 text-xs uppercase tracking-wide"
                >
                  Editar chave
                </button>
              </div>

              {/* Ações: Nova Chave + Absoluto (lado direito) + Imprimir Campeonato + Excluir Chave */}
              <div className="flex items-center gap-2 flex-wrap">
                <button
                  type="button"
                  onClick={startNewBracket}
                  data-testid="new-bracket-btn"
                  className="flex items-center gap-1.5 px-3 py-2 rounded-lg bg-neutral-800 hover:bg-neutral-700 text-xs uppercase text-neutral-300 hover:text-white transition"
                >
                  <Plus className="w-3.5 h-3.5 text-[#FF6A0D]" />
                  <span>Nova Chave</span>
                </button>

                <button
                  type="button"
                  onClick={startNewAbsoluto}
                  data-testid="new-absoluto-btn"
                  className="flex items-center gap-1.5 px-3 py-2 rounded-lg bg-neutral-800 hover:bg-neutral-700 text-xs uppercase text-neutral-300 hover:text-white transition"
                >
                  <Award className="w-3.5 h-3.5 text-[#FF6A0D]" />
                  <span>Absoluto</span>
                </button>

                <button
                  type="button"
                  data-testid="open-print-btn"
                  onClick={onOpenPrint}
                  className="flex items-center gap-1.5 px-3 py-2 rounded-lg bg-neutral-800 hover:bg-neutral-700 text-xs uppercase text-neutral-300 hover:text-white transition"
                >
                  <Printer className="w-3.5 h-3.5" />
                  <span>Imprimir Campeonato</span>
                </button>

                <button
                  type="button"
                  data-testid="delete-bracket-btn"
                  onClick={() => onDeleteBracket(currentBracket.id)}
                  className="flex items-center gap-1.5 px-3 py-2 rounded-lg bg-neutral-800 hover:bg-red-900/80 text-xs uppercase text-neutral-300 hover:text-white transition"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>Excluir Chave</span>
                </button>
              </div>
            </div>

            <div className="flex-1 min-h-0 overflow-auto p-6 custom-scrollbar">
              <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
                {/* CHAVE ESPELHADA */}
                <div className="xl:col-span-9 overflow-x-auto pb-2 custom-scrollbar">
                  <div
                    className={`grid gap-5 items-stretch ${
                      totalCols === 1 ? 'max-w-md mx-auto' : ''
                    }`}
                    style={{
                      gridTemplateColumns: `repeat(${totalCols}, minmax(215px, 1fr))`,
                    }}
                  >
                    {/* Colunas da Esquerda */}
                    {mirrored.leftColumns.map((col, idx) => (
                      <div key={`left-${idx}`} className="flex flex-col gap-4">
                        <div className="text-center py-2 rounded-lg bg-neutral-950 border border-neutral-800 text-sm uppercase font-bold tracking-widest text-neutral-300">
                          {col.title}
                        </div>
                        <div className="flex flex-col justify-around gap-4 flex-1">
                          {col.matches.map((m) => renderMatchBox(currentBracket.id, m))}
                        </div>
                      </div>
                    ))}

                    {/* Coluna Central: FINAL (+ 3º Lugar menor embaixo para 5+ atletas) */}
                    <div className="flex flex-col gap-4">
                      <div className="text-center py-2 rounded-lg bg-neutral-950 border border-[#FF6A0D]/60 text-sm uppercase font-bold tracking-widest text-[#FF6A0D]">
                        Final
                      </div>
                      <div className="flex flex-col justify-center gap-6 flex-1">
                        {mirrored.centerFinal &&
                          renderMatchBox(currentBracket.id, mirrored.centerFinal, {
                            highlightFinal: true,
                          })}

                        {mirrored.centerThird && (
                          <div className="pt-2 border-t border-dashed border-neutral-700">
                            <div className="text-center text-[11px] uppercase tracking-widest text-neutral-400 font-bold mb-2">
                              Disputa de 3º Lugar
                            </div>
                            {renderMatchBox(currentBracket.id, mirrored.centerThird, {
                              compact: true,
                            })}
                          </div>
                        )}
                      </div>
                    </div>

                    {/* Colunas da Direita */}
                    {mirrored.rightColumns.map((col, idx) => (
                      <div key={`right-${idx}`} className="flex flex-col gap-4">
                        <div className="text-center py-2 rounded-lg bg-neutral-950 border border-neutral-800 text-sm uppercase font-bold tracking-widest text-neutral-300">
                          {col.title}
                        </div>
                        <div className="flex flex-col justify-around gap-4 flex-1">
                          {col.matches.map((m) => renderMatchBox(currentBracket.id, m))}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Pódio Oficial da Chave */}
                <div className="xl:col-span-3 bg-neutral-950 border border-neutral-800 rounded-xl p-4 space-y-4">
                  <div className="flex items-center gap-2 text-[#FF6A0D] font-bold uppercase tracking-wider">
                    <Medal className="w-5 h-5" />
                    <span>Pódio — {currentBracket.name}</span>
                  </div>

                  <div className="space-y-3">
                    <div className="p-3 rounded-lg bg-[#FF6A0D]/10 border border-[#FF6A0D]/40">
                      <div className="text-xs uppercase text-[#FF6A0D] font-bold">
                        🥇 1º Lugar (Ouro)
                      </div>
                      <div
                        data-testid="podium-gold"
                        className="text-lg uppercase font-bold text-white mt-0.5"
                      >
                        {currentBracket.podium.gold || '—'}
                      </div>
                    </div>

                    <div className="p-3 rounded-lg bg-neutral-800/70 border border-neutral-700">
                      <div className="text-xs uppercase text-neutral-300 font-bold">
                        🥈 2º Lugar (Prata)
                      </div>
                      <div
                        data-testid="podium-silver"
                        className="text-lg uppercase font-bold text-white mt-0.5"
                      >
                        {currentBracket.podium.silver || '—'}
                      </div>
                    </div>

                    <div className="p-3 rounded-lg bg-neutral-900 border border-neutral-700">
                      <div className="text-xs uppercase text-neutral-400 font-bold">
                        🥉 3º Lugar (Bronze)
                      </div>
                      <div
                        data-testid="podium-bronze"
                        className="text-base uppercase font-bold text-white mt-0.5 space-y-1"
                      >
                        {currentBracket.podium.bronze.length > 0 ? (
                          currentBracket.podium.bronze.map((b, i) => (
                            <div key={`${b}-${i}`}>{b}</div>
                          ))
                        ) : (
                          <span>—</span>
                        )}
                      </div>
                    </div>
                  </div>

                  {currentBracket.isComplete && (
                    <div className="px-3 py-2 rounded-lg bg-[#FF6A0D]/15 border border-[#FF6A0D]/50 text-[#FF6A0D] text-xs uppercase font-bold text-center">
                      Chave Encerrada!
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>
        )}
      </div>

      <ImportChampionshipModal
        archive={pendingArchive?.archive ?? null}
        fileName={pendingArchive?.fileName ?? null}
        hasExistingBrackets={brackets.length > 0}
        onConfirm={(payload) => {
          onImportBrackets(payload);
          setMode('view');
          setArchiveNotice({
            type: 'success',
            text: `${payload.brackets.length} chave(s) carregada(s) com sucesso!`,
          });
        }}
        onClose={() => setPendingArchive(null)}
      />
    </div>
  );
};
