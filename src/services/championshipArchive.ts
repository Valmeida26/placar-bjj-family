import { Bracket, DEFAULT_CHAMPIONSHIP_TITLE } from '../types/scoreboard';
import { createBracket, recomputeBracket } from './bracketEngine';

export interface ChampionshipArchive {
  format: 'bjj-family-championship';
  version: 1;
  exportedAt: string;
  championshipTitle: string;
  brackets: Bracket[];
}

export function serializeChampionshipArchive(
  championshipTitle: string,
  brackets: Bracket[]
): string {
  const archive: ChampionshipArchive = {
    format: 'bjj-family-championship',
    version: 1,
    exportedAt: new Date().toISOString(),
    championshipTitle: championshipTitle.trim() || DEFAULT_CHAMPIONSHIP_TITLE,
    brackets,
  };
  return JSON.stringify(archive, null, 2);
}

export function parseChampionshipArchive(rawJson: string): ChampionshipArchive {
  let parsed: unknown;
  try {
    parsed = JSON.parse(rawJson);
  } catch {
    throw new Error('Arquivo inválido: não é um arquivo .bjjfamily válido.');
  }

  if (!parsed || typeof parsed !== 'object') {
    throw new Error('Formato de arquivo não reconhecido.');
  }

  const obj = parsed as Partial<ChampionshipArchive>;
  if (!Array.isArray(obj.brackets)) {
    throw new Error('O arquivo selecionado não contém chaves de luta.');
  }

  const seenIds = new Set<string>();
  const normalizedBrackets: Bracket[] = obj.brackets
    .filter((b): b is Bracket => Boolean(b && typeof b === 'object' && Array.isArray(b.competitors)))
    .map((b, idx) => {
      const safeName =
        typeof b.name === 'string' && b.name.trim()
          ? b.name.trim()
          : `Chave ${String(idx + 1).padStart(2, '0')}`;
      let safeId =
        typeof b.id === 'string' && b.id.trim()
          ? b.id.trim()
          : `parsed-${Date.now()}-${idx}`;
      if (seenIds.has(safeId)) {
        safeId = `${safeId}-${idx}`;
      }
      seenIds.add(safeId);

      if (Array.isArray(b.matches) && b.matches.length > 0) {
        return recomputeBracket({
          ...b,
          id: safeId,
          name: safeName,
        });
      }
      return createBracket(safeName, b.competitors, {
        customId: safeId,
        isAbsoluto: b.isAbsoluto,
        absolutoClass: b.absolutoClass,
      });
    });

  if (normalizedBrackets.length === 0) {
    throw new Error('O arquivo selecionado não contém nenhuma chave de luta válida.');
  }

  return {
    format: 'bjj-family-championship',
    version: 1,
    exportedAt: typeof obj.exportedAt === 'string' ? obj.exportedAt : new Date().toISOString(),
    championshipTitle:
      typeof obj.championshipTitle === 'string' && obj.championshipTitle.trim()
        ? obj.championshipTitle.trim()
        : DEFAULT_CHAMPIONSHIP_TITLE,
    brackets: normalizedBrackets,
  };
}

/**
 * Reseta as chaves importadas para o estado inicial limpo (sem resultados de lutas anteriores)
 * ou mantém o andamento se resetResults = false.
 */
export function prepareImportedBrackets(
  brackets: Bracket[],
  resetResults: boolean
): Bracket[] {
  const batchStamp = Date.now();
  if (!resetResults) {
    return brackets.map((b, idx) =>
      recomputeBracket({
        ...b,
        id: `imp-${batchStamp}-${idx}-${Math.random().toString(36).slice(2, 6)}`,
      })
    );
  }
  return brackets.map((b, idx) =>
    createBracket(b.name, b.competitors, {
      customId: `imp-${batchStamp}-${idx}-${Math.random().toString(36).slice(2, 6)}`,
      isAbsoluto: b.isAbsoluto,
      absolutoClass: b.absolutoClass,
    })
  );
}

export function buildSafeArchiveFileName(championshipTitle: string): string {
  const safe = (championshipTitle.trim() || 'Campeonato-BJJ-Family')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-zA-Z0-9\s-_]/g, '')
    .trim()
    .replace(/\s+/g, '-');
  return `${safe || 'Campeonato-BJJ-Family'}.bjjfamily`;
}
