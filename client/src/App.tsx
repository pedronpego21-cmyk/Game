import React, { useEffect, useState } from 'react';
import { HomePage } from './pages/HomePage';
import { TvScreen } from './pages/TvScreen';
import { PhoneScreen } from './pages/PhoneScreen';

export const App: React.FC = () => {
  const [path, setPath] = useState(() => window.location.pathname);

  useEffect(() => {
    const onPop = () => setPath(window.location.pathname);
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, []);

  const navigate = (nextPath: string) => {
    window.history.pushState(null, '', nextPath);
    setPath(nextPath);
  };

  if (path.startsWith('/tv')) {
    const parts = path.split('/').filter(Boolean);
    // O modo Fazenda foi desativado; URLs antigas /tv/fazenda não iniciam esse cenário.
    const initialRoomCode = parts[1] === 'fazenda' ? undefined : parts[1];
    return <TvScreen initialRoomCode={initialRoomCode} initialGameMode="firma" onNavigate={navigate} />;
  }

  if (path.startsWith('/play')) {
    const parts = path.split('/').filter(Boolean);
    return <PhoneScreen initialRoomCode={parts[1]} onNavigate={navigate} />;
  }

  return <HomePage onNavigate={navigate} />;
};

export default App;
