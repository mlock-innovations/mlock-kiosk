import { useState, useCallback } from 'react';
import { BrowserRouter, Routes, Route, useNavigate } from 'react-router-dom';
import { useIdleTimer } from './hooks/useIdleTimer';
import { useOnlineStatus } from './hooks/useOnlineStatus';
import AttractScreen from './screens/AttractScreen';
import HomeScreen from './screens/HomeScreen';
import BookScreen from './screens/BookScreen';
import UnlockScreen from './screens/UnlockScreen';
import ExtendScreen from './screens/ExtendScreen';
import HelpScreen from './screens/HelpScreen';

function KioskApp() {
  const [attractMode, setAttractMode] = useState(false);
  const isOnline = useOnlineStatus();
  const navigate = useNavigate();

  const handleIdle = useCallback(() => {
    setAttractMode(true);
    navigate('/');
  }, [navigate]);

  const handleWake = useCallback(() => {
    setAttractMode(false);
  }, []);

  useIdleTimer(handleIdle, !attractMode);

  if (attractMode) {
    return <AttractScreen onWake={handleWake} />;
  }

  return (
    <div
      style={{
        width: '100vw',
        height: '100vh',
        backgroundColor: '#0f172a',
        color: '#f8fafc',
        fontFamily: "'Inter', 'Segoe UI', system-ui, sans-serif",
        overflow: 'hidden',
        display: 'flex',
        flexDirection: 'column',
      }}
    >
      {!isOnline && (
        <div
          style={{
            backgroundColor: '#854d0e',
            color: '#fef9c3',
            padding: '12px 24px',
            textAlign: 'center',
            fontSize: '16px',
            fontWeight: 600,
            flexShrink: 0,
          }}
        >
          ⚠️ Offline Mode — New bookings temporarily unavailable. Existing bookings can still be accessed.
        </div>
      )}
      <div style={{ flex: 1, overflow: 'hidden' }}>
        <Routes>
          <Route path="/" element={<HomeScreen isOnline={isOnline} />} />
          <Route path="/book" element={<BookScreen />} />
          <Route path="/unlock" element={<UnlockScreen />} />
          <Route path="/extend" element={<ExtendScreen />} />
          <Route path="/help" element={<HelpScreen />} />
        </Routes>
      </div>
    </div>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <KioskApp />
    </BrowserRouter>
  );
}
