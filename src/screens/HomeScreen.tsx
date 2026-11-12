import { useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { getLockerAvailability } from '../api/client';
import { AVAILABILITY_POLL_INTERVAL_MS, STATION_ID } from '../config';

interface Props {
  isOnline: boolean;
}

interface MenuButton {
  label: string;
  sublabel: string;
  icon: string;
  color: string;
  route: string;
  disabledWhenOffline: boolean;
}

const MENU_BUTTONS: MenuButton[] = [
  {
    label: 'Book a Locker',
    sublabel: 'Reserve a locker and pay via UPI',
    icon: '🔒',
    color: '#1d4ed8',
    route: '/book',
    disabledWhenOffline: true,
  },
  {
    label: 'Unlock My Locker',
    sublabel: 'Access your active booking',
    icon: '🔓',
    color: '#15803d',
    route: '/unlock',
    disabledWhenOffline: false,
  },
  {
    label: 'Extend My Booking',
    sublabel: 'Add more time to your booking',
    icon: '⏱️',
    color: '#c2410c',
    route: '/extend',
    disabledWhenOffline: true,
  },
  {
    label: 'Get Help',
    sublabel: 'FAQ and emergency contact',
    icon: '❓',
    color: '#475569',
    route: '/help',
    disabledWhenOffline: false,
  },
];

export default function HomeScreen({ isOnline }: Props) {
  const navigate = useNavigate();

  const { data: availability } = useQuery({
    queryKey: ['availability', STATION_ID],
    queryFn: getLockerAvailability,
    refetchInterval: AVAILABILITY_POLL_INTERVAL_MS,
  });

  const totalAvailable = availability
    ? availability.small.available + availability.medium.available + availability.large.available
    : null;

  const totalLockers = availability
    ? availability.small.total + availability.medium.total + availability.large.total
    : null;

  return (
    <div
      style={{
        width: '100%',
        height: '100%',
        display: 'flex',
        flexDirection: 'column',
        padding: '24px',
        gap: '24px',
        boxSizing: 'border-box',
      }}
    >
      {/* Header */}
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          flexShrink: 0,
        }}
      >
        <div>
          <div style={{ fontSize: '28px', fontWeight: 800, color: '#f8fafc' }}>
            M<span style={{ color: '#1d4ed8' }}>Lock</span> Station
          </div>
          <div style={{ fontSize: '14px', color: '#64748b', marginTop: '2px' }}>
            Indore Central
          </div>
        </div>
        {totalAvailable !== null && totalLockers !== null && (
          <div style={{ textAlign: 'right' }}>
            <div style={{ fontSize: '32px', fontWeight: 800, color: '#22c55e' }}>
              {totalAvailable}
            </div>
            <div style={{ fontSize: '13px', color: '#64748b' }}>
              of {totalLockers} lockers available
            </div>
          </div>
        )}
      </div>

      {/* Size availability pills */}
      {availability && (
        <div style={{ display: 'flex', gap: '12px', flexShrink: 0 }}>
          {(['small', 'medium', 'large'] as const).map((size) => (
            <div
              key={size}
              style={{
                backgroundColor: '#1e293b',
                borderRadius: '8px',
                padding: '8px 20px',
                fontSize: '14px',
                color: availability[size].available > 0 ? '#22c55e' : '#ef4444',
                fontWeight: 600,
              }}
            >
              {availability[size].available} {size}
            </div>
          ))}
        </div>
      )}

      {/* Main menu buttons */}
      <div
        style={{
          flex: 1,
          display: 'grid',
          gridTemplateColumns: '1fr 1fr',
          gridTemplateRows: '1fr 1fr',
          gap: '16px',
        }}
      >
        {MENU_BUTTONS.map((btn) => {
          const disabled = btn.disabledWhenOffline && !isOnline;
          return (
            <button
              key={btn.route}
              onClick={() => !disabled && navigate(btn.route)}
              aria-label={btn.label}
              style={{
                backgroundColor: disabled ? '#1e293b' : btn.color,
                border: 'none',
                borderRadius: '20px',
                padding: '32px',
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'flex-start',
                justifyContent: 'flex-end',
                cursor: disabled ? 'not-allowed' : 'pointer',
                opacity: disabled ? 0.5 : 1,
                transition: 'transform 0.1s, opacity 0.2s',
                minHeight: '60px',
                textAlign: 'left',
              }}
              onTouchStart={(e) => {
                if (!disabled) (e.currentTarget as HTMLElement).style.transform = 'scale(0.97)';
              }}
              onTouchEnd={(e) => {
                (e.currentTarget as HTMLElement).style.transform = 'scale(1)';
              }}
            >
              <div style={{ fontSize: '48px', marginBottom: '12px' }}>{btn.icon}</div>
              <div style={{ fontSize: '22px', fontWeight: 800, color: '#ffffff', lineHeight: 1.2 }}>
                {btn.label}
              </div>
              <div style={{ fontSize: '14px', color: 'rgba(255,255,255,0.7)', marginTop: '6px' }}>
                {disabled ? 'Unavailable in offline mode' : btn.sublabel}
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
}
