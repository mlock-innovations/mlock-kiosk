import { useEffect, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { getLockerAvailability } from '../api/client';
import { AVAILABILITY_POLL_INTERVAL_MS, STATION_ID } from '../config';

interface Props {
  onWake: () => void;
}

export default function AttractScreen({ onWake }: Props) {
  const [time, setTime] = useState(new Date());

  const { data: availability } = useQuery({
    queryKey: ['availability', STATION_ID],
    queryFn: getLockerAvailability,
    refetchInterval: AVAILABILITY_POLL_INTERVAL_MS,
  });

  useEffect(() => {
    const interval = setInterval(() => setTime(new Date()), 1000);
    return () => clearInterval(interval);
  }, []);

  const timeString = time.toLocaleTimeString('en-IN', {
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
  });

  const dateString = time.toLocaleDateString('en-IN', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });

  return (
    <div
      onClick={onWake}
      onTouchStart={onWake}
      style={{
        width: '100vw',
        height: '100vh',
        backgroundColor: '#0f172a',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        cursor: 'pointer',
        userSelect: 'none',
        gap: '32px',
      }}
    >
      {/* Logo and branding */}
      <div style={{ textAlign: 'center' }}>
        <div
          style={{
            fontSize: '72px',
            fontWeight: 900,
            color: '#1d4ed8',
            letterSpacing: '-2px',
            lineHeight: 1,
          }}
        >
          M<span style={{ color: '#f8fafc' }}>Lock</span>
        </div>
        <div style={{ fontSize: '20px', color: '#94a3b8', marginTop: '8px' }}>
          Smart Locker Station
        </div>
      </div>

      {/* Clock */}
      <div style={{ textAlign: 'center' }}>
        <div style={{ fontSize: '64px', fontWeight: 700, color: '#f8fafc', lineHeight: 1 }}>
          {timeString}
        </div>
        <div style={{ fontSize: '18px', color: '#64748b', marginTop: '4px' }}>
          {dateString}
        </div>
      </div>

      {/* Availability */}
      {availability && (
        <div style={{ display: 'flex', gap: '24px' }}>
          {(['small', 'medium', 'large'] as const).map((size) => (
            <div
              key={size}
              style={{
                backgroundColor: '#1e293b',
                borderRadius: '16px',
                padding: '20px 32px',
                textAlign: 'center',
                minWidth: '140px',
              }}
            >
              <div
                style={{
                  fontSize: '40px',
                  fontWeight: 800,
                  color: availability[size].available > 0 ? '#22c55e' : '#ef4444',
                }}
              >
                {availability[size].available}
              </div>
              <div style={{ fontSize: '14px', color: '#94a3b8', marginTop: '4px', textTransform: 'capitalize' }}>
                {size} available
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Touch to start */}
      <div
        style={{
          marginTop: '16px',
          padding: '16px 48px',
          backgroundColor: '#1d4ed8',
          borderRadius: '50px',
          fontSize: '22px',
          fontWeight: 700,
          color: '#ffffff',
          animation: 'pulse 2s infinite',
        }}
      >
        Touch anywhere to start
      </div>

      {/* App download prompt */}
      <div style={{ textAlign: 'center', color: '#475569', fontSize: '14px' }}>
        Scan QR code on the MLock app to book faster
      </div>

      <style>{`
        @keyframes pulse {
          0%, 100% { opacity: 1; transform: scale(1); }
          50% { opacity: 0.8; transform: scale(0.97); }
        }
      `}</style>
    </div>
  );
}
