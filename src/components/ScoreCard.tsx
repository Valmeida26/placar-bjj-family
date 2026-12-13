import React from 'react';

interface ScoreCardProps {
  score: number;
  variant: 'one' | 'two';
  testId?: string;
}

export const ScoreCard: React.FC<ScoreCardProps> = ({ score, variant, testId }) => {
  const isThreeDigits = score >= 100;

  const colorClasses =
    variant === 'one'
      ? 'bg-neutral-800/80 text-neutral-100'
      : 'bg-green-800 text-yellow-400';

  const sizeClasses = isThreeDigits
    ? 'w-[20vw] h-[36vh] text-[clamp(100px,12vw,380px)]'
    : 'w-[16vw] h-[36vh] text-[clamp(110px,14vw,400px)]';

  return (
    <div
      data-testid={testId}
      className={`${colorClasses} ${sizeClasses} flex items-center justify-center font-bold rounded-lg leading-none select-none transition-all duration-150`}
    >
      <span>{score}</span>
    </div>
  );
};
