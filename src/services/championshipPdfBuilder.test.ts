import { describe, it, expect } from 'vitest';
import { buildChampionshipPdfHtml } from './championshipPdfBuilder';
import { createBracket, recordBracketMatchWinner } from './bracketEngine';

describe('championshipPdfBuilder', () => {
  it('gera HTML completo do PDF sempre com a chave inicial limpa mesmo apos lutas concluidas', async () => {
    let ch1 = createBracket('Chave 01', ['Vinicius', 'Ronaldo', 'Rivaldo']);
    // Simula lutas ja realizadas na chave
    ch1 = recordBracketMatchWinner(ch1, 'm1', 1, 10, 2);
    ch1 = recordBracketMatchWinner(ch1, 'm2', 1, 6, 0);

    const abs = createBracket('Absoluto Livre', ['A', 'B', 'C', 'D'], {
      isAbsoluto: true,
      absolutoClass: 'livre',
    });

    const html = await buildChampionshipPdfHtml(
      'Campeonato Interno BJJ Family — 3ª Edição',
      [ch1, abs]
    );

    expect(html).toContain('Campeonato Interno BJJ Family — 3ª Edição');
    expect(html).toContain('Orientações aos Atletas');
    expect(html).toContain('Orientações aos Pais e Convidados');
    expect(html).toContain('Chave 01');
    expect(html).toContain('Vinicius');
    expect(html).toContain('Absoluto Livre');
    expect(html).toContain('10 minutos');
    expect(html).toContain('NÃO APLIQUE GOLPES PROIBIDOS');
    expect(html).toContain(
      'Dê tudo de si pela vitória, mas nunca faça qualquer coisa para conquistá-la.'
    );
    expect(html).toContain('Conduta e Espírito Esportivo');
    expect(html).toContain('Abraão Falcão');
    expect(html).toContain('Faixa Preta 2º Grau');
    expect(html).toContain('CBJJE');
    expect(html).toContain('IBJJF');

    // Garante que placares/vencedores ocorridos NAO sao gravados no PDF (chave inicial limpa)
    expect(html).not.toContain('class="slot-score"');
    expect(html).not.toContain('class="slot winner-slot"');
  });

  it('Bug 9: aplica layout A4 paisagem (@page landscape-page) para chaves grandes (9 a 16 atletas)', async () => {
    const abs12 = createBracket(
      'Absoluto Livre 12',
      ['A1', 'A2', 'A3', 'A4', 'A5', 'A6', 'A7', 'A8', 'A9', 'A10', 'A11', 'A12'],
      { isAbsoluto: true, absolutoClass: 'livre' }
    );
    const html = await buildChampionshipPdfHtml('Teste Paisagem', [abs12]);

    expect(html).toContain('@page landscape-page');
    expect(html).toContain('size: A4 landscape');
    expect(html).toContain('bracket-landscape');
  });

  it('Bug H: chave de 2 atletas aplica classe bracket-single centralizada e PDF suporta todos os tamanhos 2 a 16', async () => {
    const allSizes = [2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16].map((n) =>
      createBracket(
        `Chave ${n}`,
        Array.from({ length: n }, (_, i) => `Lutador ${i + 1}`),
        { isAbsoluto: n > 8 }
      )
    );

    const html = await buildChampionshipPdfHtml('Stress Test PDF', allSizes);
    expect(html).toContain('bracket-single');
    expect(html).toContain('max-width: 340px');
    expect(html).toContain('bracket-landscape');
    expect(html).toContain('Chave 2');
    expect(html).toContain('Chave 16');
    expect(html).not.toContain('class="slot-score"');
  });
});
