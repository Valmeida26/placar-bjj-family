import React, { useEffect, useState } from 'react';
import { CheckSquare, FolderInput, Square, X } from 'lucide-react';
import { Bracket } from '../types/scoreboard';
import {
  ChampionshipArchive,
  prepareImportedBrackets,
} from '../services/championshipArchive';

interface ImportChampionshipModalProps {
  archive: ChampionshipArchive | null;
  fileName: string | null;
  hasExistingBrackets: boolean;
  onConfirm: (payload: {
    brackets: Bracket[];
    championshipTitle: string;
    replaceExisting: boolean;
  }) => void;
  onClose: () => void;
}

export const ImportChampionshipModal: React.FC<ImportChampionshipModalProps> = ({
  archive,
  fileName,
  hasExistingBrackets,
  onConfirm,
  onClose,
}) => {
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [replaceExisting, setReplaceExisting] = useState(true);
  const [resetResults, setResetResults] = useState(true);

  useEffect(() => {
    if (archive) {
      setSelectedIds(archive.brackets.map((b) => b.id));
      setReplaceExisting(true);
      setResetResults(true);
    }
  }, [archive]);

  if (!archive) return null;

  const allSelected = selectedIds.length === archive.brackets.length;

  const toggleAll = () => {
    if (allSelected) {
      setSelectedIds([]);
    } else {
      setSelectedIds(archive.brackets.map((b) => b.id));
    }
  };

  const toggleOne = (id: string) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const handleConfirm = () => {
    const chosen = archive.brackets.filter((b) => selectedIds.includes(b.id));
    if (chosen.length === 0) return;
    const prepared = prepareImportedBrackets(chosen, resetResults);
    onConfirm({
      brackets: prepared,
      championshipTitle: archive.championshipTitle,
      replaceExisting,
    });
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-[60] bg-black/85 backdrop-blur-sm flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Importar Campeonato (.bjjfamily)"
    >
      <div className="bg-neutral-900 border border-neutral-700 rounded-xl w-full max-w-2xl shadow-2xl overflow-hidden text-white">
        <div className="flex items-center justify-between px-6 py-4 border-b border-neutral-800 bg-neutral-950">
          <div className="flex items-center gap-3">
            <FolderInput className="w-6 h-6 text-[#FF6A0D]" />
            <div>
              <h2 className="text-2xl font-bold uppercase tracking-wide">
                Importar Campeonato (.bjjfamily)
              </h2>
              <p className="text-sm text-neutral-400">
                {fileName ? `${fileName} — ` : ''}
                {archive.championshipTitle}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-lg bg-neutral-800 hover:bg-neutral-700 text-neutral-300 hover:text-white"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 space-y-5">
          <div className="flex items-center justify-between">
            <span className="text-xs uppercase tracking-wider text-neutral-400 font-bold">
              Escolha quais chaves carregar neste computador ({selectedIds.length} de{' '}
              {archive.brackets.length})
            </span>
            <button
              type="button"
              onClick={toggleAll}
              className="text-xs uppercase text-[#FF6A0D] hover:underline font-semibold"
            >
              {allSelected ? 'Desmarcar todas' : 'Selecionar todas'}
            </button>
          </div>

          <div className="max-h-56 overflow-y-auto space-y-2 bg-neutral-950 border border-neutral-800 rounded-lg p-3 custom-scrollbar">
            {archive.brackets.map((br, idx) => {
              const checked = selectedIds.includes(br.id);
              return (
                <button
                  key={br.id}
                  type="button"
                  onClick={() => toggleOne(br.id)}
                  className={`w-full flex items-center justify-between px-3 py-2 rounded-lg border text-left transition ${
                    checked
                      ? 'bg-neutral-800 border-[#FF6A0D]/70 text-white'
                      : 'bg-neutral-900 border-neutral-800 text-neutral-400 hover:bg-neutral-800/60'
                  }`}
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    {checked ? (
                      <CheckSquare className="w-4 h-4 text-[#FF6A0D] shrink-0" />
                    ) : (
                      <Square className="w-4 h-4 text-neutral-500 shrink-0" />
                    )}
                    <span className="uppercase font-semibold text-sm truncate">
                      {String(idx + 1).padStart(2, '0')}. {br.name}
                    </span>
                  </div>
                  <span className="text-xs uppercase text-neutral-400 shrink-0 ml-2">
                    {br.competitors.length} atletas{br.isAbsoluto ? ' • Absoluto' : ''}
                  </span>
                </button>
              );
            })}
          </div>

          <div className="space-y-3 bg-neutral-950 border border-neutral-800 rounded-lg p-4 text-sm">
            {hasExistingBrackets && (
              <div className="flex flex-wrap gap-3">
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="radio"
                    name="importMode"
                    checked={replaceExisting}
                    onChange={() => setReplaceExisting(true)}
                    className="accent-[#FF6A0D]"
                  />
                  <span>Substituir chaves atuais</span>
                </label>
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="radio"
                    name="importMode"
                    checked={!replaceExisting}
                    onChange={() => setReplaceExisting(false)}
                    className="accent-[#FF6A0D]"
                  />
                  <span>Adicionar às chaves atuais</span>
                </label>
              </div>
            )}

            <label className="flex items-center gap-2 cursor-pointer text-neutral-300">
              <input
                type="checkbox"
                checked={resetResults}
                onChange={(e) => setResetResults(e.target.checked)}
                className="accent-[#FF6A0D]"
              />
              <span>Zerar placares e resultados ao importar (iniciar limpo neste tatame)</span>
            </label>
          </div>
        </div>

        <div className="px-6 py-4 border-t border-neutral-800 bg-neutral-950 flex justify-end gap-3">
          <button
            type="button"
            onClick={onClose}
            className="px-5 py-2.5 rounded-lg bg-neutral-800 hover:bg-neutral-700 text-neutral-200 uppercase text-sm"
          >
            Cancelar
          </button>
          <button
            type="button"
            data-testid="confirm-import-archive-btn"
            disabled={selectedIds.length === 0}
            onClick={handleConfirm}
            className="px-6 py-2.5 rounded-lg bg-[#FF6A0D] hover:bg-[#e55d08] disabled:opacity-40 text-white font-bold uppercase tracking-wide transition"
          >
            Carregar {selectedIds.length} Chave{selectedIds.length === 1 ? '' : 's'}
          </button>
        </div>
      </div>
    </div>
  );
};
