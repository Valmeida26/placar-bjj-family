import React from 'react';

interface TimerDigitsProps {
  remainingTime: number;
  fontSize?: string;
}

export const TimerDigits: React.FC<TimerDigitsProps> = ({
  remainingTime,
  fontSize = 'clamp(80px, 8vw, 300px)',
}) => {
  const safeSeconds = Math.max(0, Math.floor(remainingTime));
  const minutesStr = String(Math.floor(safeSeconds / 60)).padStart(2, '0');
  const secondsStr = String(safeSeconds % 60).padStart(2, '0');

  return (
    <div
      data-testid="timer-display"
      aria-label={`${minutesStr}:${secondsStr}`}
      style={{
        display: 'flex',
        justifyContent: 'center',
        alignItems: 'center',
        whiteSpace: 'nowrap',
        color: '#ffffff',
        fontSize,
        lineHeight: 1,
      }}
    >
      <span style={{ display: 'inline-block', width: '0.52em', textAlign: 'center' }}>
        {minutesStr[0]}
      </span>
      <span style={{ display: 'inline-block', width: '0.52em', textAlign: 'center' }}>
        {minutesStr[1]}
      </span>
      <span style={{ display: 'inline-block', width: '0.28em', textAlign: 'center' }}>:</span>
      <span style={{ display: 'inline-block', width: '0.52em', textAlign: 'center' }}>
        {secondsStr[0]}
      </span>
      <span style={{ display: 'inline-block', width: '0.52em', textAlign: 'center' }}>
        {secondsStr[1]}
      </span>
    </div>
  );
};
