import React, { useEffect, useState } from 'react';
import { ControlScreen } from './components/ControlScreen';
import { DisplayScreen } from './components/DisplayScreen';

function getRouteMode(): 'control' | 'display' {
  const hash = window.location.hash.replace(/^#\/?/, '').toLowerCase();
  return hash === 'display' ? 'display' : 'control';
}

export const App: React.FC = () => {
  const [mode, setMode] = useState<'control' | 'display'>(getRouteMode);

  useEffect(() => {
    const onHashChange = () => setMode(getRouteMode());
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);

  return mode === 'display' ? <DisplayScreen /> : <ControlScreen />;
};

export default App;
