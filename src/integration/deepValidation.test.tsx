import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { render, screen, fireEvent, act } from '@testing-library/react';
import { ControlScreen } from '../components/ControlScreen';
import { DisplayScreen } from '../components/DisplayScreen';
import {
  createBracket,
  recordBracketMatchWinner,
  clearBracketMatchWinner,
} from '../services/bracketEngine';
import {
  parseChampionshipArchive,
  prepareImportedBrackets,
  serializeChampionshipArchive,
} from '../services/championshipArchive';
import { buildChampionshipPdfHtml } from '../services/championshipPdfBuilder';
import { PlacarElectronAPI, ScoreboardState } from '../types/scoreboard';

describe('Validação Profunda — Integração 2 Telas, Cascatas, Bordas e Segurança', () => {
  beforeEach(() => {
    localStorage.clear();
    vi.useFakeTimers();
  });

  afterEach(() => {
    delete window.placarAPI;
    vi.useRealTimers();
  });

  it('sincroniza Tela 1 e Tela 2 em tempo real via IPC Electron (nomes, pontos, pause/resume, fim de luta e avanço)', async () => {
    const listeners = new Set<(s: ScoreboardState) => void>();
    const ipcStore: {
      latestState: ScoreboardState | null;
      persisted: Partial<ScoreboardState> | null;
    } = {
      latestState: null,
      persisted: null,
    };

    const mockApi: PlacarElectronAPI = {
      isElectron: true,
      sendScoreboardState: (s) => {
        ipcStore.latestState = s;
        listeners.forEach((cb) => cb(s));
      },
      getScoreboardState: async () => ipcStore.latestState,
      onScoreboardState: (cb) => {
        listeners.add(cb);
        return () => listeners.delete(cb);
      },
      loadPersistedData: async () => ipcStore.persisted,
      savePersistedData: async (payload) => {
        ipcStore.persisted = payload;
        return true;
      },
      toggleFullscreen: async () => true,
      openDisplayWindow: async () => true,
      toggleDisplayFullscreen: async () => true,
      isDisplayOpen: async () => true,
      exportChampionshipPdf: async () => ({ saved: true, filePath: 'C:/tmp/test.pdf' }),
      exportChampionshipFile: async () => ({ saved: true, filePath: 'C:/tmp/test.bjjfamily' }),
      importChampionshipFile: async () => ({ loaded: false, canceled: true }),
    };

    window.placarAPI = mockApi;

    render(
      <>
        <ControlScreen />
        <DisplayScreen />
      </>
    );
    await act(async () => {
      await Promise.resolve();
    });

    // Cria chave de 3 atletas na Tela 1 -> Tela 2 sincroniza nomes e fase "Semifinal 1"
    fireEvent.click(screen.getByTestId('open-bracket-btn'));
    fireEvent.click(screen.getByTestId('new-bracket-btn'));
    fireEvent.click(screen.getByTestId('competitor-count-3'));
    fireEvent.change(screen.getByTestId('competitor-input-0'), { target: { value: 'João' } });
    fireEvent.change(screen.getByTestId('competitor-input-1'), { target: { value: 'Pedro' } });
    fireEvent.change(screen.getByTestId('competitor-input-2'), { target: { value: 'Lucas' } });
    fireEvent.click(screen.getByTestId('save-bracket-btn'));
    fireEvent.click(screen.getByTestId('bracket-match-m1'));

    expect(screen.getByTestId('display-athlete-one-name')).toHaveTextContent('João');
    expect(screen.getByTestId('display-athlete-two-name')).toHaveTextContent('Pedro');
    expect(screen.getByTestId('display-phase-label')).toHaveTextContent('Semifinal 1');

    // Seleciona 2 minutos (120s), inicia, pontua, pausa no meio, despausa e conclui
    fireEvent.click(screen.getByTestId('timer-menu-btn'));
    fireEvent.click(screen.getByTestId('set-time-2'));
    fireEvent.click(screen.getByTestId('timer-toggle-btn'));
    fireEvent.click(screen.getByTestId('a1-plus-4'));
    fireEvent.click(screen.getByTestId('a2-plus-2'));

    act(() => {
      vi.advanceTimersByTime(3000);
    });
    // Pausa aos 01:57
    fireEvent.click(screen.getByTestId('timer-toggle-btn'));
    act(() => {
      vi.advanceTimersByTime(5000); // pausado: tempo nao pode cair
    });
    expect(screen.getByTestId('display-score-one')).toHaveTextContent('4');
    expect(screen.getByTestId('display-score-two')).toHaveTextContent('2');
    // Score continua editavel pausado
    fireEvent.click(screen.getByTestId('a1-plus-3'));
    expect(screen.getByTestId('display-score-one')).toHaveTextContent('7');

    // Retoma e vai ate 00:00 (117s restantes)
    fireEvent.click(screen.getByTestId('timer-toggle-btn'));
    act(() => {
      vi.advanceTimersByTime(117000);
    });

    expect(screen.getByTestId('display-winner-label-1')).toHaveTextContent('VENCEDOR');
    expect(screen.getByTestId('display-athlete-one-name')).toHaveStyle({
      color: 'rgb(255, 106, 13)',
    });

    // Clicar Play com tempo em 00:00 nao pode gerar tempo negativo
    fireEvent.click(screen.getByTestId('timer-toggle-btn'));
    act(() => {
      vi.advanceTimersByTime(3000);
    });
    expect(screen.getAllByTestId('timer-display')[1]).toHaveAttribute('aria-label', '00:00');

    // Trocar tempo apos vencedor avanca automaticamente para Semifinal 2 nas duas telas
    fireEvent.click(screen.getByTestId('timer-menu-btn'));
    fireEvent.click(screen.getByTestId('set-time-2'));
    expect(screen.getByTestId('display-athlete-one-name')).toHaveTextContent('Pedro');
    expect(screen.getByTestId('display-athlete-two-name')).toHaveTextContent('Lucas');
    expect(screen.getByTestId('display-phase-label')).toHaveTextContent('Semifinal 2');
    expect(screen.getByTestId('display-score-one')).toHaveTextContent('0');
    expect(screen.getByTestId('display-score-two')).toHaveTextContent('0');

    // Persistencia em disco foi chamada corretamente
    expect(ipcStore.persisted?.brackets).toHaveLength(1);
  });

  it('nunca permite placar negativo e suporta placar de 3 digitos (>= 100) sem quebrar layout', async () => {
    render(<ControlScreen />);
    await act(async () => {
      await Promise.resolve();
    });

    fireEvent.click(screen.getByTestId('timer-toggle-btn'));
    // Tenta subtrair com placar 0 -> permanece 0
    fireEvent.click(screen.getByTestId('a1-minus-4'));
    fireEvent.click(screen.getByTestId('a1-minus-2'));
    expect(screen.getByTestId('control-score-one')).toHaveTextContent('0');

    // Soma +2 e subtrai -4 -> trava em 0 (nunca -2)
    fireEvent.click(screen.getByTestId('a1-plus-2'));
    fireEvent.click(screen.getByTestId('a1-minus-4'));
    expect(screen.getByTestId('control-score-one')).toHaveTextContent('0');

    // Soma ate 104 pontos (26 cliques em +4) -> ativa largura de 3 digitos (w-[20vw])
    for (let i = 0; i < 26; i++) {
      fireEvent.click(screen.getByTestId('a2-plus-4'));
    }
    const scoreTwo = screen.getByTestId('control-score-two');
    expect(scoreTwo).toHaveTextContent('104');
    expect(scoreTwo.className).toContain('w-[20vw]');
  });

  it('efeito cascata em chave de 8 atletas: alterar qf1 invalida apenas o ramo esquerdo/final e preserva o ramo direito', () => {
    let b8 = createBracket('Chave 8', ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H']);
    b8 = recordBracketMatchWinner(b8, 'qf1', 1, 4, 0); // A
    b8 = recordBracketMatchWinner(b8, 'qf2', 1, 4, 0); // C
    b8 = recordBracketMatchWinner(b8, 'qf3', 1, 4, 0); // E
    b8 = recordBracketMatchWinner(b8, 'qf4', 1, 4, 0); // G
    b8 = recordBracketMatchWinner(b8, 'sf1', 1, 2, 0); // A vence C
    b8 = recordBracketMatchWinner(b8, 'sf2', 1, 2, 0); // E vence G
    b8 = recordBracketMatchWinner(b8, 'third', 1, 2, 0); // C vence G
    b8 = recordBracketMatchWinner(b8, 'final', 1, 6, 0); // A vence E
    expect(b8.isComplete).toBe(true);
    expect(b8.podium.gold).toBe('A');

    // Juiz corrige qf1: B venceu A!
    b8 = recordBracketMatchWinner(b8, 'qf1', 2, 2, 4);
    expect(b8.isComplete).toBe(false);
    // Ramo esquerdo recalculado: sf1 volta para ready (B x C)
    const sf1 = b8.matches.find((m) => m.id === 'sf1')!;
    expect(sf1.status).toBe('ready');
    expect(sf1.athleteOne).toBe('B');
    expect(sf1.athleteTwo).toBe('C');
    expect(sf1.winnerSide).toBeNull();

    // Final e 3o lugar voltam para waiting (porque sf1 ainda nao acabou)
    expect(b8.matches.find((m) => m.id === 'final')?.status).toBe('waiting');
    expect(b8.matches.find((m) => m.id === 'third')?.status).toBe('waiting');

    // Ramo direito permanece 100% intacto!
    const sf2 = b8.matches.find((m) => m.id === 'sf2')!;
    expect(sf2.status).toBe('done');
    expect(sf2.winnerSide).toBe(1);
    expect(b8.matches.find((m) => m.id === 'final')?.athleteTwo).toBe('E');
  });

  it('reversao completa na chave de 3 atletas: transita corretamente entre Final skipped, Final ready e Semifinal 2 ready', () => {
    let b3 = createBracket('Chave 3', ['Vinicius', 'Ronaldo', 'Rivaldo']);
    b3 = recordBracketMatchWinner(b3, 'm1', 1, 4, 0); // Vinicius vence Ronaldo
    b3 = recordBracketMatchWinner(b3, 'm2', 1, 2, 0); // Ronaldo vence Rivaldo -> final skipped
    expect(b3.isComplete).toBe(true);
    expect(b3.matches.find((m) => m.id === 'final')?.status).toBe('skipped');

    // Inverte m2 para Rivaldo -> Final deve voltar a ficar ready (Vinicius x Rivaldo)!
    b3 = recordBracketMatchWinner(b3, 'm2', 2, 0, 2);
    expect(b3.isComplete).toBe(false);
    const finalMatch = b3.matches.find((m) => m.id === 'final')!;
    expect(finalMatch.status).toBe('ready');
    expect(finalMatch.athleteOne).toBe('Vinicius');
    expect(finalMatch.athleteTwo).toBe('Rivaldo');
    expect(b3.podium.bronze).toEqual(['Ronaldo']);

    // Desmarca m1 -> m2 e final voltam para waiting
    b3 = clearBracketMatchWinner(b3, 'm1');
    expect(b3.matches.find((m) => m.id === 'm1')?.status).toBe('ready');
    expect(b3.matches.find((m) => m.id === 'm2')?.status).toBe('waiting');
    expect(b3.matches.find((m) => m.id === 'final')?.status).toBe('waiting');
    expect(b3.podium).toEqual({ gold: null, silver: null, bronze: [] });
  });

  it('escapa HTML/XSS e preserva caracteres acentuados no PDF oficial', async () => {
    const xssBracket = createBracket('Chave <script>alert(1)</script> & "A"', [
      '<b>João</b> Conceição',
      'André & "Silva" \'Jr\'',
    ]);
    const html = await buildChampionshipPdfHtml(
      'Campeonato <img src=x onerror=alert(1)> — 3ª Edição',
      [xssBracket]
    );

    expect(html).not.toContain('<script>alert(1)</script>');
    expect(html).not.toContain('<img src=x onerror=alert(1)>');
    expect(html).not.toContain('<b>João</b>');
    expect(html).toContain('&lt;script&gt;alert(1)&lt;/script&gt;');
    expect(html).toContain('Conceição');
    expect(html).toContain('3ª Edição');
  });

  it('valida arquivos .bjjfamily extremos (vazio, sem IDs, IDs duplicados) e preserva titulo ao adicionar chaves', async () => {
    // Arquivo com array vazio deve lancar erro claro
    expect(() =>
      parseChampionshipArchive(
        JSON.stringify({ format: 'bjj-family-championship', version: 1, brackets: [] })
      )
    ).toThrow(/nenhuma chave de luta válida/i);

    // Arquivo com chaves sem id ou com id repetido deve normalizar IDs unicos
    const parsed = parseChampionshipArchive(
      JSON.stringify({
        championshipTitle: 'Importado',
        brackets: [
          { name: 'Chave A', competitors: ['X', 'Y'] },
          { id: 'dup', name: 'Chave B', competitors: ['M', 'N'] },
          { id: 'dup', name: 'Chave C', competitors: ['P', 'Q'] },
        ],
      })
    );
    expect(parsed.brackets).toHaveLength(3);
    const ids = parsed.brackets.map((b) => b.id);
    expect(new Set(ids).size).toBe(3);

    // Garante tambem round-trip de serialize -> parse -> prepareImportedBrackets sem perder competidores
    const serialized = serializeChampionshipArchive('Meu Camp', parsed.brackets);
    const reparsed = parseChampionshipArchive(serialized);
    const prepared = prepareImportedBrackets(reparsed.brackets, true);
    expect(prepared.map((b) => b.name)).toEqual(['Chave A', 'Chave B', 'Chave C']);
    expect(new Set(prepared.map((b) => b.id)).size).toBe(3);
  });
});
