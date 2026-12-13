import { describe, it, expect } from 'vitest';
import {
  buildMirroredLayout,
  clearBracketMatchWinner,
  collectMedalistsFromBrackets,
  createBracket,
  findNextIncompleteBracket,
  getNextReadyMatch,
  recomputeBracket,
  recordBracketMatchWinner,
  updateBracketPreservingResults,
} from './bracketEngine';

describe('bracketEngine — Regras CBJJE / IBJJF e Absoluto', () => {
  it('chave de 2 lutadores: final direta com Ouro e Prata', () => {
    let bracket = createBracket('Chave 01', ['Roger', 'Buchecha']);
    expect(bracket.mode).toBe('single-match');
    bracket = recordBracketMatchWinner(bracket, 'final', 1, 4, 2);
    expect(bracket.isComplete).toBe(true);
    expect(bracket.podium).toEqual({
      gold: 'Roger',
      silver: 'Buchecha',
      bronze: [],
    });
  });

  it('chave de 3 lutadores (Cenario 1): Rivaldo vence Ronaldo -> Final Vinicius x Rivaldo', () => {
    let bracket = createBracket('Chave 01', ['Vinicius', 'Ronaldo', 'Rivaldo']);
    expect(bracket.mode).toBe('three-way-bjj');
    expect(getNextReadyMatch(bracket)?.id).toBe('m1');

    bracket = recordBracketMatchWinner(bracket, 'm1', 1, 6, 2);
    const m2 = bracket.matches.find((m) => m.id === 'm2')!;
    expect(m2.status).toBe('ready');
    expect(m2.athleteOne).toBe('Ronaldo');
    expect(m2.athleteTwo).toBe('Rivaldo');

    bracket = recordBracketMatchWinner(bracket, 'm2', 2, 0, 4);
    expect(bracket.isComplete).toBe(false);
    expect(bracket.podium.bronze).toEqual(['Ronaldo']);

    const finalMatch = bracket.matches.find((m) => m.id === 'final')!;
    expect(finalMatch.status).toBe('ready');
    expect(finalMatch.athleteOne).toBe('Vinicius');
    expect(finalMatch.athleteTwo).toBe('Rivaldo');

    bracket = recordBracketMatchWinner(bracket, 'final', 1, 4, 2);
    expect(bracket.isComplete).toBe(true);
    expect(bracket.podium).toEqual({
      gold: 'Vinicius',
      silver: 'Rivaldo',
      bronze: ['Ronaldo'],
    });
  });

  it('chave de 3 lutadores (Cenario 2): Ronaldo vence Rivaldo -> acaba direto com Vinicius Ouro, Ronaldo Prata, Rivaldo Bronze', () => {
    let bracket = createBracket('Chave 01', ['Vinicius', 'Ronaldo', 'Rivaldo']);
    bracket = recordBracketMatchWinner(bracket, 'm1', 1, 8, 0);
    bracket = recordBracketMatchWinner(bracket, 'm2', 1, 4, 0);

    expect(bracket.isComplete).toBe(true);
    expect(bracket.matches.find((m) => m.id === 'final')?.status).toBe('skipped');
    expect(bracket.podium).toEqual({
      gold: 'Vinicius',
      silver: 'Ronaldo',
      bronze: ['Rivaldo'],
    });
  });

  it('chaves de 5, 6, 7 e 8 atletas aplicam BYEs CBJJE/IBJJF corretamente e geram dois bronzes', () => {
    // 4 atletas: 2 terceiros lugares automaticos, SEM luta de 3o lugar
    const b4 = createBracket('Chave 4', ['A', 'B', 'C', 'D']);
    expect(b4.matches.find((m) => m.id === 'third')).toBeUndefined();

    // 5 atletas -> 1 Quartas + 3 BYEs + Disputa de 3o lugar
    const b5 = createBracket('Chave 5', ['A', 'B', 'C', 'D', 'E']);
    expect(b5.matches.filter((m) => m.round === 1)).toHaveLength(1);
    expect(b5.matches.find((m) => m.id === 'third')).toBeDefined();

    // 6 atletas -> 2 Quartas + 2 BYEs + Disputa de 3o lugar
    const b6 = createBracket('Chave 6', ['A', 'B', 'C', 'D', 'E', 'F']);
    expect(b6.matches.filter((m) => m.round === 1)).toHaveLength(2);
    expect(b6.matches.find((m) => m.id === 'third')).toBeDefined();

    // 7 atletas -> 3 Quartas + 1 BYE
    const b7 = createBracket('Chave 7', ['A', 'B', 'C', 'D', 'E', 'F', 'G']);
    expect(b7.matches.filter((m) => m.round === 1)).toHaveLength(3);

    // 8 atletas -> 4 Quartas + 0 BYEs + Disputa de 3o lugar
    let b8 = createBracket('Chave 8', ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H']);
    expect(b8.matches.filter((m) => m.round === 1)).toHaveLength(4);
    b8 = recordBracketMatchWinner(b8, 'qf1', 1);
    b8 = recordBracketMatchWinner(b8, 'qf2', 1);
    b8 = recordBracketMatchWinner(b8, 'qf3', 1);
    b8 = recordBracketMatchWinner(b8, 'qf4', 1);
    b8 = recordBracketMatchWinner(b8, 'sf1', 1); // A vence C (C vai pro 3o)
    b8 = recordBracketMatchWinner(b8, 'sf2', 2); // G vence E (E vai pro 3o)
    b8 = recordBracketMatchWinner(b8, 'third', 1); // C vence E na disputa de 3o
    b8 = recordBracketMatchWinner(b8, 'final', 1); // A vence G
    expect(b8.isComplete).toBe(true);
    expect(b8.podium).toEqual({ gold: 'A', silver: 'G', bronze: ['C', 'E'] });
  });

  it('Absoluto CBJJE suporta 10 atletas (Oitavas com BYEs -> Quartas -> Semis -> Final + 3o lugar) e coleta medalhistas', () => {
    const w1 = recordBracketMatchWinner(
      createBracket('Chave 01', ['Carlos', 'Pedro']),
      'final',
      1
    );
    expect(collectMedalistsFromBrackets([w1])).toEqual(['Carlos', 'Pedro']);

    const abs = createBracket(
      'Absoluto Livre Azul',
      ['A1', 'A2', 'A3', 'A4', 'A5', 'A6', 'A7', 'A8', 'A9', 'A10'],
      { isAbsoluto: true, absolutoClass: 'livre', absolutoBelt: 'Azul' }
    );
    expect(abs.isAbsoluto).toBe(true);
    expect(abs.absolutoClass).toBe('livre');
    // 10 atletas = 2 lutas de oitavas + 6 BYEs nas quartas + Final e 3o lugar na rodada 4
    expect(abs.matches.filter((m) => m.round === 1)).toHaveLength(2);
    expect(abs.matches.filter((m) => m.round === 2)).toHaveLength(4);
    expect(abs.matches.filter((m) => m.round === 3)).toHaveLength(2);
    expect(abs.matches.filter((m) => m.round === 4)).toHaveLength(2);
  });

  it('Bug 1: chave de 3 atletas usa Semifinal 1 e Semifinal 2 (incluindo retrocompatibilidade com chaves antigas)', () => {
    const b3 = createBracket('Chave 3', ['Vinicius', 'Ronaldo', 'Rivaldo']);
    expect(b3.matches.find((m) => m.id === 'm1')?.roundTitle).toBe('Semifinal 1');
    expect(b3.matches.find((m) => m.id === 'm2')?.roundTitle).toBe('Semifinal 2');

    const mirrored = buildMirroredLayout(b3);
    expect(mirrored.leftColumns[0].title).toBe('Semifinal 1');
    expect(mirrored.rightColumns[0].title).toBe('Semifinal 2');

    // Retrocompatibilidade: chave antiga salva como "Luta 1"/"Luta 2" eh normalizada no recomputeBracket
    const legacy = {
      ...b3,
      matches: b3.matches.map((m) =>
        m.id === 'm1'
          ? { ...m, roundTitle: 'Luta 1' }
          : m.id === 'm2'
            ? { ...m, roundTitle: 'Luta 2' }
            : m
      ),
    };
    const normalized = recomputeBracket(legacy);
    expect(normalized.matches.find((m) => m.id === 'm1')?.roundTitle).toBe('Semifinal 1');
    expect(normalized.matches.find((m) => m.id === 'm2')?.roundTitle).toBe('Semifinal 2');
  });

  it('Bug 3: distribui BYEs simetricamente entre esquerda e direita em 6, 10 e 12 atletas', () => {
    // 6 atletas: 1 Quartas na esquerda (sf1) e 1 Quartas na direita (sf2)
    const b6 = createBracket('Chave 6', ['A', 'B', 'C', 'D', 'E', 'F']);
    const layout6 = buildMirroredLayout(b6);
    expect(layout6.leftColumns[0].title).toBe('Quartas');
    expect(layout6.leftColumns[0].matches).toHaveLength(1);
    expect(layout6.rightColumns[1].title).toBe('Quartas');
    expect(layout6.rightColumns[1].matches).toHaveLength(1);

    // 10 atletas: 1 Oitava na esquerda e 1 Oitava na direita
    const b10 = createBracket(
      'Abs 10',
      ['1', '2', '3', '4', '5', '6', '7', '8', '9', '10'],
      { isAbsoluto: true }
    );
    const layout10 = buildMirroredLayout(b10);
    expect(layout10.leftColumns[0].title).toBe('Oitavas');
    expect(layout10.leftColumns[0].matches).toHaveLength(1);
    expect(layout10.rightColumns[2].title).toBe('Oitavas');
    expect(layout10.rightColumns[2].matches).toHaveLength(1);

    // 12 atletas: 2 Oitavas na esquerda (1 em qf1, 1 em qf2) e 2 na direita (1 em qf3, 1 em qf4)
    const b12 = createBracket(
      'Abs 12',
      ['1', '2', '3', '4', '5', '6', '7', '8', '9', '10', '11', '12'],
      { isAbsoluto: true }
    );
    const layout12 = buildMirroredLayout(b12);
    expect(layout12.leftColumns[0].matches).toHaveLength(2);
    expect(layout12.rightColumns[2].matches).toHaveLength(2);
    // Cada uma das 4 quartas deve ter 1 source (vencedor de oitavas) e 1 atleta de BYE
    for (const qfId of ['qf1', 'qf2', 'qf3', 'qf4']) {
      const qf = b12.matches.find((m) => m.id === qfId)!;
      expect(qf.sourceOne).toBeDefined();
      expect(qf.sourceTwo).toBeUndefined();
      expect(qf.athleteTwo).toBeTruthy();
    }
  });

  it('Bug 5: updateBracketPreservingResults preserva placares e vencedores ao corrigir nomes com mesma contagem', () => {
    let b4 = createBracket('Chave 01', ['Vinicius', 'Ronaldo', 'Carlos', 'Pedro']);
    b4 = recordBracketMatchWinner(b4, 'sf1', 1, 6, 2);
    b4 = recordBracketMatchWinner(b4, 'sf2', 2, 0, 4);
    b4 = recordBracketMatchWinner(b4, 'final', 1, 8, 2);
    expect(b4.podium.gold).toBe('Vinicius');

    // Corrige nome do vencedor e nome da chave sem mudar numero de competidores
    const edited = updateBracketPreservingResults(
      b4,
      'Chave 01 - Adulto',
      ['Vinicius Silva', 'Ronaldo', 'Carlos', 'Pedro Lima']
    );
    expect(edited.id).toBe(b4.id);
    expect(edited.name).toBe('Chave 01 - Adulto');
    expect(edited.isComplete).toBe(true);
    expect(edited.podium.gold).toBe('Vinicius Silva');
    expect(edited.podium.silver).toBe('Pedro Lima');
    expect(edited.matches.find((m) => m.id === 'final')?.scoreOne).toBe(8);

    // Se mudar quantidade de competidores, recria estrutura limpa
    const resized = updateBracketPreservingResults(b4, 'Chave 01', ['A', 'B', 'C']);
    expect(resized.competitors).toHaveLength(3);
    expect(resized.isComplete).toBe(false);
  });

  it('Bug 6: clearBracketMatchWinner revoga promocao na rodada seguinte e limpa podio', () => {
    let b4 = createBracket('Chave 4', ['A', 'B', 'C', 'D']);
    b4 = recordBracketMatchWinner(b4, 'sf1', 1, 4, 0);
    expect(b4.matches.find((m) => m.id === 'final')?.athleteOne).toBe('A');

    b4 = clearBracketMatchWinner(b4, 'sf1');
    expect(b4.matches.find((m) => m.id === 'sf1')?.status).toBe('ready');
    expect(b4.matches.find((m) => m.id === 'sf1')?.winnerSide).toBeNull();
    expect(b4.matches.find((m) => m.id === 'final')?.athleteOne).toBeNull();
    expect(b4.matches.find((m) => m.id === 'final')?.status).toBe('waiting');
  });

  it('Bug 11: findNextIncompleteBracket busca proxima pendente e faz wrap-around se necessario', () => {
    const b1 = recordBracketMatchWinner(createBracket('Chave 01', ['A', 'B']), 'final', 1);
    const b2 = createBracket('Chave 02', ['C', 'D']);
    const b3 = recordBracketMatchWinner(createBracket('Chave 03', ['E', 'F']), 'final', 1);

    // Estando na Chave 03 (ultima), deve fazer wrap-around e achar a Chave 02 pendente
    expect(findNextIncompleteBracket([b1, b2, b3], b3.id)?.id).toBe(b2.id);
    // Se todas estiverem concluidas, retorna null
    const b2Done = recordBracketMatchWinner(b2, 'final', 1);
    expect(findNextIncompleteBracket([b1, b2Done, b3], b3.id)).toBeNull();
  });

  it('Stress test completo: todas as chaves de 2 a 8 (padrao) e 2 a 16 (Absoluto) completam sem travar, com podio valido e simetria', () => {
    const scenarios: Array<{ count: number; isAbsoluto: boolean }> = [
      ...[2, 3, 4, 5, 6, 7, 8].map((count) => ({ count, isAbsoluto: false })),
      ...[2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16].map((count) => ({
        count,
        isAbsoluto: true,
      })),
    ];

    for (const { count, isAbsoluto } of scenarios) {
      const athletes = Array.from({ length: count }, (_, i) => `Atleta_${count}_${i + 1}`);

      // Testa com vencedores alternados (1 e 2) para cobrir ramos diferentes (ex: 3 atletas com e sem final)
      for (const winnerPattern of ['always1', 'always2', 'alternate'] as const) {
        let bracket = createBracket(`Chave ${count}`, athletes, {
          isAbsoluto,
          absolutoClass: isAbsoluto ? 'livre' : undefined,
        });

        // Verifica simetria do layout espelhado (diferenca maxima de 1 luta entre esquerda e direita)
        const mirrored = buildMirroredLayout(bracket);
        const leftQfs = mirrored.leftColumns.find((c) => c.title === 'Quartas')?.matches.length ?? 0;
        const rightQfs =
          mirrored.rightColumns.find((c) => c.title === 'Quartas')?.matches.length ?? 0;
        const leftR16 = mirrored.leftColumns.find((c) => c.title === 'Oitavas')?.matches.length ?? 0;
        const rightR16 =
          mirrored.rightColumns.find((c) => c.title === 'Oitavas')?.matches.length ?? 0;
        expect(Math.abs(leftQfs - rightQfs)).toBeLessThanOrEqual(1);
        expect(Math.abs(leftR16 - rightR16)).toBeLessThanOrEqual(1);

        let safetySteps = 0;
        while (!bracket.isComplete && safetySteps < count * 2) {
          const next = getNextReadyMatch(bracket);
          expect(next).not.toBeNull();
          const side: 1 | 2 =
            winnerPattern === 'always1'
              ? 1
              : winnerPattern === 'always2'
                ? 2
                : safetySteps % 2 === 0
                  ? 1
                  : 2;
          bracket = recordBracketMatchWinner(bracket, next!.id, side, side === 1 ? 6 : 2, side === 2 ? 6 : 2);
          safetySteps++;
        }

        expect(bracket.isComplete).toBe(true);
        expect(getNextReadyMatch(bracket)).toBeNull();
        expect(bracket.podium.gold).toBeTruthy();
        expect(bracket.podium.silver).toBeTruthy();
        expect(bracket.podium.gold).not.toBe(bracket.podium.silver);

        if (count === 2) {
          expect(bracket.podium.bronze).toHaveLength(0);
        } else if (count === 3) {
          expect(bracket.podium.bronze).toHaveLength(1);
        } else {
          expect(bracket.podium.bronze).toHaveLength(2);
        }

        // Nenhum medalhista duplicado no podio
        const allMedalists = [
          bracket.podium.gold,
          bracket.podium.silver,
          ...bracket.podium.bronze,
        ];
        expect(new Set(allMedalists).size).toBe(allMedalists.length);
      }
    }
  });
});
