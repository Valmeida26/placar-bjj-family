import '@testing-library/jest-dom';

// Mock Audio para testes unitários em jsdom
class MockAudio {
  preload = 'auto';
  currentTime = 0;
  play = vi.fn().mockResolvedValue(undefined);
  pause = vi.fn();
}

Object.defineProperty(window, 'Audio', {
  writable: true,
  value: MockAudio,
});
