import { describe, it, expect, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import { DisplayScreen } from './DisplayScreen';
import { createInitialScoreboardState } from '../hooks/useScoreboardController';
import { createBracket } from '../services/bracketEngine';

describe('DisplayScreen (Tela 2 - Placar TV)', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it('exibe ATLETA 1, ATLETA 2, logo e tempo 05:00 por padrao sem texto de chave', () => {
    render(<DisplayScreen />);
    expect(screen.getByTestId('display-athlete-one-name')).toHaveTextContent('ATLETA 1');
    expect(screen.getByTestId('display-athlete-two-name')).toHaveTextContent('ATLETA 2');
    expect(screen.getByTestId('display-score-one')).toHaveTextContent('0');
    expect(screen.getByTestId('display-score-two')).toHaveTextContent('0');
    expect(screen.getByTestId('timer-display')).toHaveAttribute('aria-label', '05:00');
    expect(screen.getByAltText('Logo BJJ Family')).toBeInTheDocument();
    expect(screen.queryByTestId('display-bout-badge')).not.toBeInTheDocument();
    expect(screen.queryByTestId('display-phase-label')).not.toBeInTheDocument();
  });

  it('exibe texto VENCEDOR acima do nome, pinta o nome em #FF6A0D e mostra fase da luta abaixo do relogio', () => {
    const ch = createBracket('Chave 01', ['VINICIUS', 'RONALDO', 'A', 'B']);
    const state = {
      ...createInitialScoreboardState(),
      athleteOneName: 'VINICIUS',
      athleteTwoName: 'RONALDO',
      athleteOneScore: 10,
      athleteTwoScore: 8,
      remainingTime: 0,
      matchFinished: true,
      winnerSide: 1 as const,
      brackets: [ch],
      activeBracketId: ch.id,
      activeBracketMatch: { bracketId: ch.id, matchId: 'sf1' },
    };
    localStorage.setItem('placar-bjj-family-state-v3', JSON.stringify(state));

    render(<DisplayScreen />);
    expect(screen.getByTestId('display-winner-label-1')).toHaveTextContent('VENCEDOR');
    expect(screen.queryByTestId('display-winner-label-2')).not.toBeInTheDocument();
    expect(screen.getByTestId('display-athlete-one-name')).toHaveStyle({
      color: 'rgb(255, 106, 13)',
    });
    expect(screen.getByTestId('display-phase-label')).toHaveTextContent('Semifinal 1');
  });

  it('em caso de empate nao exibe efeito de vencedor', () => {
    const state = {
      ...createInitialScoreboardState(),
      athleteOneScore: 4,
      athleteTwoScore: 4,
      remainingTime: 0,
      matchFinished: true,
      winnerSide: null,
    };
    localStorage.setItem('placar-bjj-family-state-v3', JSON.stringify(state));

    render(<DisplayScreen />);
    expect(screen.queryByTestId('display-winner-label-1')).not.toBeInTheDocument();
    expect(screen.queryByTestId('display-winner-label-2')).not.toBeInTheDocument();
  });
});
