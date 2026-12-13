import React, { useState } from 'react';
import { CheckCircle2, FileDown, Loader2, Printer, X } from 'lucide-react';
import { Bracket } from '../types/scoreboard';
import { buildChampionshipPdfHtml } from '../services/championshipPdfBuilder';

interface PrintChampionshipModalProps {
  isOpen: boolean;
  championshipTitle: string;
  brackets: Bracket[];
  onChangeTitle: (title: string) => void;
  onClose: () => void;
}

export const PrintChampionshipModal: React.FC<PrintChampionshipModalProps> = ({
  isOpen,
  championshipTitle,
  brackets,
  onChangeTitle,
  onClose,
}) => {
  const [generating, setGenerating] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  if (!isOpen) return null;

  const handleGeneratePdf = async () => {
    setGenerating(true);
    setFeedback(null);
    setError(null);

    try {
      const html = await buildChampionshipPdfHtml(championshipTitle, brackets);
      const safeFile = (championshipTitle.trim() || 'Campeonato-BJJ-Family')
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .replace(/[^a-zA-Z0-9\s-_]/g, '')
        .trim()
        .replace(/\s+/g, '-');

      if (window.placarAPI) {
        const result = await window.placarAPI.exportChampionshipPdf({
          html,
          defaultFileName: `${safeFile || 'Campeonato-BJJ-Family'}.pdf`,
        });

        if (result.saved) {
          setFeedback(`PDF salvo com sucesso em: ${result.filePath}`);
        } else if (result.error) {
          setError(`Erro ao gerar PDF: ${result.error}`);
        }
      } else {
        // Fallback navegador
        const win = window.open('', '_blank', 'width=900,height=1100');
        if (win) {
          win.document.open();
          win.document.write(html);
          win.document.close();
          setTimeout(() => win.print(), 400);
          setFeedback('Janela de impressão aberta! Escolha "Salvar como PDF".');
        }
      }
    } catch (err) {
      console.error('Erro ao exportar PDF do campeonato:', err);
      setError('Não foi possível gerar o PDF do campeonato.');
    } finally {
      setGenerating(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-[60] bg-black/85 backdrop-blur-sm flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Imprimir Campeonato em PDF"
    >
      <div className="bg-neutral-900 border border-neutral-700 rounded-xl w-full max-w-2xl shadow-2xl overflow-hidden text-white">
        <div className="flex items-center justify-between px-6 py-4 border-b border-neutral-800 bg-neutral-950">
          <div className="flex items-center gap-3">
            <Printer className="w-6 h-6 text-[#FF6A0D]" />
            <div>
              <h2 className="text-2xl font-bold uppercase tracking-wide">
                Imprimir Campeonato (PDF)
              </h2>
              <p className="text-sm text-neutral-400">
                Gera o PDF oficial com logo, orientações, chaves em ordem, regras de W.O./conduta e
                marca d&apos;água.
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
          <div>
            <label className="block text-sm uppercase tracking-wide text-neutral-400 mb-2">
              Nome do Campeonato (aparece no cabeçalho do PDF)
            </label>
            <input
              type="text"
              data-testid="championship-title-input"
              value={championshipTitle}
              onChange={(e) => onChangeTitle(e.target.value)}
              placeholder="Ex: Campeonato Interno BJJ Family — 3ª Edição"
              className="w-full bg-neutral-950 border border-neutral-700 rounded-lg px-4 py-3 text-lg text-white focus:outline-none focus:border-[#FF6A0D]"
            />
          </div>

          <div className="bg-neutral-950 border border-neutral-800 rounded-lg p-4 space-y-2">
            <div className="text-xs uppercase tracking-wider text-neutral-400 font-bold">
              Chaves que serão incluídas no PDF ({brackets.length})
            </div>
            {brackets.length === 0 ? (
              <p className="text-sm text-yellow-400">
                Nenhuma chave criada ainda — você pode montar suas chaves antes ou gerar o PDF
                apenas com o regulamento e cabeçalho.
              </p>
            ) : (
              <ul className="max-h-40 overflow-y-auto space-y-1.5 custom-scrollbar">
                {brackets.map((br, idx) => (
                  <li
                    key={br.id}
                    className="flex items-center justify-between text-sm px-2.5 py-1.5 rounded bg-neutral-900"
                  >
                    <span className="uppercase font-semibold">
                      {String(idx + 1).padStart(2, '0')}. {br.name}
                    </span>
                    <span className="text-xs text-neutral-400 uppercase">
                      {br.competitors.length} atletas{br.isAbsoluto ? ' • Absoluto' : ''}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </div>

          {feedback && (
            <div className="flex items-center gap-2 px-4 py-3 rounded-lg bg-green-950/70 border border-green-700 text-green-200 text-sm">
              <CheckCircle2 className="w-5 h-5 shrink-0 text-green-400" />
              <span>{feedback}</span>
            </div>
          )}

          {error && (
            <div className="px-4 py-3 rounded-lg bg-red-950/70 border border-red-700 text-red-200 text-sm">
              {error}
            </div>
          )}
        </div>

        <div className="px-6 py-4 border-t border-neutral-800 bg-neutral-950 flex justify-end gap-3">
          <button
            type="button"
            onClick={onClose}
            className="px-5 py-2.5 rounded-lg bg-neutral-800 hover:bg-neutral-700 text-neutral-200 uppercase text-sm"
          >
            Fechar
          </button>
          <button
            type="button"
            data-testid="generate-pdf-btn"
            disabled={generating}
            onClick={handleGeneratePdf}
            className="flex items-center gap-2 px-6 py-2.5 rounded-lg bg-[#FF6A0D] hover:bg-[#e55d08] disabled:opacity-50 text-white font-bold uppercase tracking-wide transition"
          >
            {generating ? (
              <Loader2 className="w-5 h-5 animate-spin" />
            ) : (
              <FileDown className="w-5 h-5" />
            )}
            <span>{generating ? 'Gerando PDF...' : 'Gerar PDF do Campeonato'}</span>
          </button>
        </div>
      </div>
    </div>
  );
};
