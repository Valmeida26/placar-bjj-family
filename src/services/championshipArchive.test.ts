import { describe, it, expect } from 'vitest';
import {
  serializeChampionshipArchive,
  parseChampionshipArchive,
  prepareImportedBrackets,
} from './championshipArchive';
import { createBracket, recordBracketMatchWinner } from './bracketEngine';

describe('championshipArchive (.bjjfamily)', () => {
  it('exporta e importa chaves preservando estrutura, titulo e opcao de zerar resultados', () => {
    let ch1 = createBracket('Chave 01', ['Vinicius', 'Ronaldo', 'Rivaldo']);
    ch1 = recordBracketMatchWinner(ch1, 'm1', 1, 6, 0);

    const abs = createBracket('Absoluto Livre', ['A', 'B', 'C', 'D'], {
      isAbsoluto: true,
      absolutoClass: 'livre',
    });

    const json = serializeChampionshipArchive(
      'Campeonato Interno BJJ Family — 3ª Edição',
      [ch1, abs]
    );
    const loaded = parseChampionshipArchive(json);

    expect(loaded.format).toBe('bjj-family-championship');
    expect(loaded.championshipTitle).toBe('Campeonato Interno BJJ Family — 3ª Edição');
    expect(loaded.brackets).toHaveLength(2);
    expect(loaded.brackets[0].matches[0].status).toBe('done');

    // Com resetResults = true, zera os placares para iniciar limpo no outro PC
    const fresh = prepareImportedBrackets(loaded.brackets, true);
    expect(fresh[0].matches[0].status).toBe('ready');
    expect(fresh[0].matches[0].winnerSide).toBeNull();
    expect(fresh[0].competitors).toEqual(['Vinicius', 'Ronaldo', 'Rivaldo']);
    expect(fresh[1].isAbsoluto).toBe(true);
  });

  it('Bug 8: gera IDs unicos ao importar mantendo resultados (evita colisao ao adicionar)', () => {
    let ch1 = createBracket('Chave 01', ['A', 'B']);
    ch1 = recordBracketMatchWinner(ch1, 'final', 1, 6, 2);
    const json = serializeChampionshipArchive('Teste', [ch1]);
    const loaded = parseChampionshipArchive(json);

    const kept = prepareImportedBrackets(loaded.brackets, false);
    expect(kept[0].id).not.toBe(ch1.id);
    expect(kept[0].isComplete).toBe(true);
    expect(kept[0].podium.gold).toBe('A');
  });

  it('rejeita arquivo corrompido com mensagem clara', () => {
    expect(() => parseChampionshipArchive('nao-e-json')).toThrow(/inválido/i);
  });
});
