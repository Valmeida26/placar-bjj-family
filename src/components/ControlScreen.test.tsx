import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { render, screen, fireEvent, act } from '@testing-library/react';
import { ControlScreen } from './ControlScreen';
import { createBracket, recordBracketMatchWinner } from '../services/bracketEngine';

describe('ControlScreen (Tela 1 - Juiz)', () => {
  beforeEach(() => {
    localStorage.clear();
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  async function renderControlScreen() {
    render(<ControlScreen />);
    await act(async () => {
      await Promise.resolve();
    });
  }

  it('exibe barra inicial limpa com Montar Chave, sem Absoluto, Imprimir PDF nem Finalizar Campeonato', async () => {
    await renderControlScreen();
    expect(screen.getByTestId('control-athlete-one-name')).toHaveTextContent('ATLETA 1');
    expect(screen.getByTestId('control-athlete-two-name')).toHaveTextContent('ATLETA 2');
    expect(screen.getByTestId('open-bracket-btn')).toHaveTextContent('Montar Chave');
    expect(screen.queryByTestId('open-absoluto-btn')).not.toBeInTheDocument();
    expect(screen.queryByTestId('open-print-btn')).not.toBeInTheDocument();
    expect(screen.queryByTestId('finish-championship-btn')).not.toBeInTheDocument();
  });

  it('define vencedor automaticamente ao acabar o tempo (2 min = 02:00) e sem efeito em caso de empate', async () => {
    await renderControlScreen();

    // Seleciona 2 minutos (120s = 02:00)
    fireEvent.click(screen.getByTestId('timer-menu-btn'));
    fireEvent.click(screen.getByTestId('set-time-2'));
    expect(screen.getByTestId('timer-display')).toHaveAttribute('aria-label', '02:00');

    // Empate 2 x 2 -> ao zerar tempo, nenhum vencedor deve aparecer
    fireEvent.click(screen.getByTestId('timer-toggle-btn'));
    fireEvent.click(screen.getByTestId('a1-plus-2'));
    fireEvent.click(screen.getByTestId('a2-plus-2'));
    act(() => {
      vi.advanceTimersByTime(120000);
    });

    expect(screen.getByTestId('timer-display')).toHaveAttribute('aria-label', '00:00');
    expect(screen.queryByTestId('control-winner-label-1')).not.toBeInTheDocument();
    expect(screen.queryByTestId('control-winner-label-2')).not.toBeInTheDocument();

    // Ajuste pos-luta desempatando para Atleta 2 -> VENCEDOR aparece automaticamente em laranja
    fireEvent.click(screen.getByTestId('a2-plus-2'));
    expect(screen.getByTestId('control-winner-label-2')).toHaveTextContent('VENCEDOR');
    expect(screen.getByTestId('control-athlete-two-name')).toHaveStyle({
      color: 'rgb(255, 106, 13)',
    });
  });

  it('Bug 2: em PC zerado sem chaves, Montar Chave abre tela limpa com Importar chave de luta visivel', async () => {
    await renderControlScreen();
    fireEvent.click(screen.getByTestId('open-bracket-btn'));
    expect(screen.getByTestId('empty-brackets-state')).toBeInTheDocument();
    expect(screen.getByTestId('import-championship-btn')).toHaveTextContent(
      'Importar chave de luta'
    );
    expect(screen.getByTestId('new-bracket-btn')).toHaveTextContent('Nova Chave');
  });

  it('monta chave de 3 lutadores (Semifinal 1/2), valida checks pré-Play/toggle, edicao preservando resultados e exclusao', async () => {
    await renderControlScreen();

    fireEvent.click(screen.getByTestId('open-bracket-btn'));
    fireEvent.click(screen.getByTestId('new-bracket-btn'));
    fireEvent.click(screen.getByTestId('competitor-count-3'));

    // Verifica que a instrucao antiga foi removida, botao diz "Salvar luta",
    // e durante criacao/edicao os botoes Importar/Baixar/Absoluto ficam ocultos
    expect(screen.queryByText(/Regra oficial de 3 lutadores ativada/i)).not.toBeInTheDocument();
    expect(screen.getByTestId('save-bracket-btn')).toHaveTextContent('Salvar luta');
    expect(screen.queryByTestId('import-championship-btn')).not.toBeInTheDocument();
    expect(screen.queryByTestId('export-championship-btn')).not.toBeInTheDocument();
    expect(screen.queryByTestId('new-absoluto-btn')).not.toBeInTheDocument();

    fireEvent.change(screen.getByTestId('competitor-input-0'), {
      target: { value: 'Vinicius' },
    });
    fireEvent.change(screen.getByTestId('competitor-input-1'), {
      target: { value: 'Ronaldo' },
    });
    fireEvent.change(screen.getByTestId('competitor-input-2'), {
      target: { value: 'Rivaldo' },
    });
    fireEvent.click(screen.getByTestId('save-bracket-btn'));

    // Botao Colocar/Reabrir no placar removido; clicar no card abre a luta no placar
    expect(screen.queryByTestId('load-match-m1')).not.toBeInTheDocument();
    expect(screen.getByTestId('import-championship-btn')).toHaveTextContent(
      'Importar chave de luta'
    );
    expect(screen.getByTestId('export-championship-btn')).toHaveTextContent(
      'Baixar chave de luta'
    );
    fireEvent.click(screen.getByTestId('bracket-match-m1'));

    expect(screen.getByTestId('control-athlete-one-name')).toHaveTextContent('Vinicius');
    expect(screen.getByTestId('control-athlete-two-name')).toHaveTextContent('Ronaldo');
    // Bug 1: primeira luta de 3 atletas exibe "Semifinal 1"
    expect(screen.getByTestId('active-phase-label')).toHaveTextContent('Semifinal 1');

    // Bug 7: botoes de check rapido ficam desabilitados antes do Play
    expect(screen.getByTestId('quick-winner-1')).toBeDisabled();
    expect(screen.getByTestId('quick-winner-2')).toBeDisabled();

    // Simula fim da Semifinal 1 (Vinicius 4 x 0 Ronaldo) no tempo de 2 min -> Vinicius vence automaticamente
    fireEvent.click(screen.getByTestId('timer-menu-btn'));
    fireEvent.click(screen.getByTestId('set-time-2'));
    fireEvent.click(screen.getByTestId('timer-toggle-btn'));
    fireEvent.click(screen.getByTestId('a1-plus-4'));
    act(() => {
      vi.advanceTimersByTime(120000);
    });
    expect(screen.getByTestId('control-winner-label-1')).toHaveTextContent('VENCEDOR');

    // Bug 6: ajuste pos-luta igualando placar (4 x 4) deve revogar vencedor na tela e na chave
    fireEvent.click(screen.getByTestId('a2-plus-4'));
    expect(screen.queryByTestId('control-winner-label-1')).not.toBeInTheDocument();
    expect(screen.queryByTestId('next-bracket-match-btn')).not.toBeInTheDocument();

    // Bug 4: trocar tempo em empate NAO deve pular a luta atual
    fireEvent.click(screen.getByTestId('timer-menu-btn'));
    fireEvent.click(screen.getByTestId('set-time-2'));
    expect(screen.getByTestId('control-athlete-one-name')).toHaveTextContent('Vinicius');
    expect(screen.getByTestId('control-athlete-two-name')).toHaveTextContent('Ronaldo');

    // Inicia novamente e decide Semifinal 1 por finalizacao (check rapido)
    fireEvent.click(screen.getByTestId('timer-toggle-btn'));
    fireEvent.click(screen.getByTestId('quick-winner-1'));
    expect(screen.getByTestId('control-winner-label-1')).toHaveTextContent('VENCEDOR');

    // Bug 7: clicar no mesmo check novamente desmarca o vencedor
    fireEvent.click(screen.getByTestId('quick-winner-1'));
    expect(screen.queryByTestId('control-winner-label-1')).not.toBeInTheDocument();

    // Marca Vinicius vencedor de novo e avanca para Semifinal 2
    fireEvent.click(screen.getByTestId('quick-winner-1'));
    fireEvent.click(screen.getByTestId('next-bracket-match-btn'));
    expect(screen.getByTestId('control-athlete-one-name')).toHaveTextContent('Ronaldo');
    expect(screen.getByTestId('control-athlete-two-name')).toHaveTextContent('Rivaldo');
    // Bug 1: segunda luta de 3 atletas exibe "Semifinal 2"
    expect(screen.getByTestId('active-phase-label')).toHaveTextContent('Semifinal 2');

    // Inicia Semifinal 2 e declara Ronaldo vencedor -> chave encerrada
    fireEvent.click(screen.getByTestId('timer-toggle-btn'));
    fireEvent.click(screen.getByTestId('quick-winner-1'));
    expect(screen.getByTestId('control-winner-label-1')).toHaveTextContent('VENCEDOR');
    expect(screen.queryByTestId('view-podium-btn')).not.toBeInTheDocument();

    // Bug 5: Editar chave corrigindo nome preserva o podio (Vinicius Silva Ouro)
    fireEvent.click(screen.getByTestId('open-bracket-btn'));
    expect(screen.getByTestId('open-print-btn')).toHaveTextContent('Imprimir Campeonato');
    fireEvent.click(screen.getByTestId('edit-bracket-btn'));
    expect(screen.queryByTestId('import-championship-btn')).not.toBeInTheDocument();
    expect(screen.queryByTestId('export-championship-btn')).not.toBeInTheDocument();
    expect(screen.queryByTestId('new-absoluto-btn')).not.toBeInTheDocument();

    fireEvent.change(screen.getByTestId('competitor-input-0'), {
      target: { value: 'Vinicius Silva' },
    });
    fireEvent.click(screen.getByTestId('save-bracket-btn'));
    expect(screen.getByTestId('podium-gold')).toHaveTextContent('Vinicius Silva');

    // Exclui todas as chaves -> exibe estado vazio limpo
    fireEvent.click(screen.getByTestId('delete-bracket-btn'));
    expect(screen.getByTestId('empty-brackets-state')).toBeInTheDocument();
    expect(screen.queryByTestId('bracket-modal-selector')).not.toBeInTheDocument();
  });

  it('dentro da tela de chaves, Absoluto permite 2 competidores em diante e sem botao de faixa', async () => {
    await renderControlScreen();
    fireEvent.click(screen.getByTestId('open-bracket-btn'));
    fireEvent.click(screen.getByTestId('new-bracket-btn'));
    fireEvent.click(screen.getByTestId('save-bracket-btn'));
    fireEvent.click(screen.getByTestId('new-absoluto-btn'));
    expect(screen.getByTestId('competitor-count-2')).toBeInTheDocument();
    // Bug D: garante presenca de 11, 13, 14 e 15 no Absoluto
    expect(screen.getByTestId('competitor-count-11')).toBeInTheDocument();
    expect(screen.getByTestId('competitor-count-13')).toBeInTheDocument();
    expect(screen.getByTestId('competitor-count-14')).toBeInTheDocument();
    expect(screen.getByTestId('competitor-count-15')).toBeInTheDocument();
    expect(screen.queryByText('Azul')).not.toBeInTheDocument();
  });

  it('Bug A: ajustar pontuacao apos finalizacao (check com tempo sobrando) NAO sobrescreve o vencedor da finalizacao', async () => {
    await renderControlScreen();
    fireEvent.click(screen.getByTestId('timer-toggle-btn'));
    fireEvent.click(screen.getByTestId('a1-plus-4')); // 4 x 0 pro Atleta 1

    // Atleta 2 finaliza com tempo ainda sobrando no relogio
    fireEvent.click(screen.getByTestId('quick-winner-2'));
    expect(screen.getByTestId('control-winner-label-2')).toHaveTextContent('VENCEDOR');

    // Juiz ajusta +2 pro Atleta 2 (placar fica 4 x 2) -> Atleta 2 continua VENCEDOR (foi finalizacao!)
    fireEvent.click(screen.getByTestId('a2-plus-2'));
    expect(screen.getByTestId('control-score-one')).toHaveTextContent('4');
    expect(screen.getByTestId('control-score-two')).toHaveTextContent('2');
    expect(screen.getByTestId('control-winner-label-2')).toHaveTextContent('VENCEDOR');
    expect(screen.queryByTestId('control-winner-label-1')).not.toBeInTheDocument();
  });

  it('Bugs B, C, E e F: excluir chave para o relogio; Proxima Luta aguarda decisao; Sortear bloqueia com lutas concluidas; trofeu sincroniza nomes', async () => {
    await renderControlScreen();

    // Cria chave de 4 atletas (Semifinal 1 e Semifinal 2 prontas)
    fireEvent.click(screen.getByTestId('open-bracket-btn'));
    fireEvent.click(screen.getByTestId('new-bracket-btn'));
    fireEvent.click(screen.getByTestId('competitor-count-4'));
    fireEvent.change(screen.getByTestId('competitor-input-0'), { target: { value: 'Alpha' } });
    fireEvent.change(screen.getByTestId('competitor-input-1'), { target: { value: 'Beta' } });
    fireEvent.change(screen.getByTestId('competitor-input-2'), { target: { value: 'Gamma' } });
    fireEvent.change(screen.getByTestId('competitor-input-3'), { target: { value: 'Delta' } });
    fireEvent.click(screen.getByTestId('save-bracket-btn'));

    // Bug F: abre Semifinal 2 fora de ordem -> Proxima Luta NAO deve aparecer antes da luta terminar
    fireEvent.click(screen.getByTestId('bracket-match-sf2'));
    expect(screen.getByTestId('control-athlete-one-name')).toHaveTextContent('Gamma');
    expect(screen.queryByTestId('next-bracket-match-btn')).not.toBeInTheDocument();

    // Inicia relogio na Semifinal 2 e declara vencedor pelo trofeu dentro do modal (Bug C)
    fireEvent.click(screen.getByTestId('timer-toggle-btn'));
    act(() => {
      vi.advanceTimersByTime(3000);
    });
    fireEvent.click(screen.getByTestId('open-bracket-btn'));

    const sf2Card = screen.getByTestId('bracket-match-sf2');
    const sf2Buttons = sf2Card.querySelectorAll('button');
    fireEvent.click(sf2Buttons[0]); // Gamma vence sf2 pelo trofeu do modal

    // Bug C: relogio deve ter sido pausado (se passar 10s, tempo nao muda)
    const timeBefore = screen.getByTestId('timer-display').getAttribute('aria-label');
    act(() => {
      vi.advanceTimersByTime(10000);
    });
    expect(screen.getByTestId('timer-display')).toHaveAttribute('aria-label', timeBefore);

    // Bug E: ao editar chave com lutas ja concluidas, Sortear Ordem deve estar desabilitado
    fireEvent.click(screen.getByTestId('edit-bracket-btn'));
    expect(screen.getByTestId('shuffle-competitors-btn')).toBeDisabled();
    fireEvent.click(screen.getByText('Voltar para Chave'));

    // Bug C: fecha Semifinal 1 (Alpha vence) e carrega Final (Alpha x Gamma); depois muda sf1 para Beta -> Final atualiza nome automaticamente!
    const sf1Card = screen.getByTestId('bracket-match-sf1');
    fireEvent.click(sf1Card.querySelectorAll('button')[0]); // Alpha vence sf1
    fireEvent.click(screen.getByTestId('bracket-match-final'));
    expect(screen.getByTestId('control-athlete-one-name')).toHaveTextContent('Alpha');
    expect(screen.getByTestId('control-athlete-two-name')).toHaveTextContent('Gamma');

    fireEvent.click(screen.getByTestId('open-bracket-btn'));
    const sf1CardAgain = screen.getByTestId('bracket-match-sf1');
    fireEvent.click(sf1CardAgain.querySelectorAll('button')[1]); // Muda vencedor da sf1 para Beta
    expect(screen.getByTestId('control-athlete-one-name')).toHaveTextContent('Beta');

    // Bug B: inicia relogio e exclui a chave -> relogio para, tempo reseta e botoes voltam travados
    fireEvent.click(screen.getByTestId('bracket-match-final'));
    fireEvent.click(screen.getByTestId('timer-toggle-btn'));
    act(() => {
      vi.advanceTimersByTime(2000);
    });
    fireEvent.click(screen.getByTestId('open-bracket-btn'));
    fireEvent.click(screen.getByTestId('delete-bracket-btn'));
    expect(screen.getByTestId('timer-display')).toHaveAttribute('aria-label', '05:00');
    expect(screen.getByTestId('a1-plus-2')).toBeDisabled();
    act(() => {
      vi.advanceTimersByTime(5000);
    });
    expect(screen.getByTestId('timer-display')).toHaveAttribute('aria-label', '05:00');
  });

  it('Bugs 4, 10 e 11: reabrir app restaura placar real de luta concluida e Proxima Chave/setTime navegam para pendente (com wrap-around)', async () => {
    const ch1 = createBracket('Chave 01', ['Carlos', 'Pedro']);
    const ch2Done = recordBracketMatchWinner(
      createBracket('Chave 02', ['Lucas', 'Marcos']),
      'final',
      1,
      8,
      2
    );

    localStorage.setItem(
      'placar-bjj-family-state-v3',
      JSON.stringify({
        championshipTitle: 'Campeonato Teste',
        brackets: [ch1, ch2Done],
        activeBracketId: ch2Done.id,
        activeBracketMatch: { bracketId: ch2Done.id, matchId: 'final' },
        selectedMinutes: 2,
        autoAdvanceOnReset: true,
      })
    );

    await renderControlScreen();

    // Bug 10: restaura placar real (8 x 2) e vencedor da final ja concluida em vez de 0 x 0
    expect(screen.getByTestId('control-athlete-one-name')).toHaveTextContent('Lucas');
    expect(screen.getByTestId('control-score-one')).toHaveTextContent('8');
    expect(screen.getByTestId('control-score-two')).toHaveTextContent('2');
    expect(screen.getByTestId('control-winner-label-1')).toHaveTextContent('VENCEDOR');

    // Bug 11: mesmo estando na ultima chave (Chave 02), Proxima Chave aponta para Chave 01 pendente
    expect(screen.getByTestId('next-bracket-btn')).toHaveTextContent('Próxima Chave');

    // Bug 4: trocar o tempo no relogio com a chave encerrada avanca automaticamente para Chave 01 pendente
    fireEvent.click(screen.getByTestId('timer-menu-btn'));
    fireEvent.click(screen.getByTestId('set-time-3'));
    expect(screen.getByTestId('control-athlete-one-name')).toHaveTextContent('Carlos');
    expect(screen.getByTestId('control-athlete-two-name')).toHaveTextContent('Pedro');
    expect(screen.getByTestId('timer-display')).toHaveAttribute('aria-label', '03:00');
  });
});
