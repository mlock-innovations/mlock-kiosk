import { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import QRCode from 'qrcode';
import {
  getLockersBySize,
  createBooking,
  getPaymentStatus,
} from '../api/client';
import {
  LOCKER_DIMENSIONS,
  DURATION_OPTIONS,
  PAYMENT_POLL_INTERVAL_MS,
  PAYMENT_POLL_MAX_MS,
  STATION_ID,
} from '../config';
import type { LockerSize, Locker, Booking } from '../types';

type Step = 'size' | 'locker' | 'duration' | 'phone' | 'payment' | 'confirm';

export default function BookScreen() {
  const navigate = useNavigate();
  const [step, setStep] = useState<Step>('size');
  const [selectedSize, setSelectedSize] = useState<LockerSize | null>(null);
  const [selectedLocker, setSelectedLocker] = useState<Locker | null>(null);
  const [selectedDuration, setSelectedDuration] = useState<number>(1);
  const [phoneNumber, setPhoneNumber] = useState('');
  const [phoneInput, setPhoneInput] = useState('');
  const [orderId, setOrderId] = useState<string | null>(null);
  const [qrDataUrl, setQrDataUrl] = useState<string | null>(null);
  const [confirmedBooking, setConfirmedBooking] = useState<Booking | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [paymentElapsed, setPaymentElapsed] = useState(0);
  const pollRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const { data: lockers, isLoading: lockersLoading } = useQuery({
    queryKey: ['lockers', selectedSize, STATION_ID],
    queryFn: () => getLockersBySize(selectedSize!),
    enabled: !!selectedSize && step === 'locker',
  });

  // Payment polling
  useEffect(() => {
    if (step !== 'payment' || !orderId) return;

    let elapsed = 0;
    pollRef.current = setInterval(async () => {
      elapsed += PAYMENT_POLL_INTERVAL_MS;
      setPaymentElapsed(elapsed);

      if (elapsed >= PAYMENT_POLL_MAX_MS) {
        clearInterval(pollRef.current!);
        setError('Payment timed out. Please try again.');
        setStep('size');
        return;
      }

      try {
        const result = await getPaymentStatus(orderId);
        if (result.status === 'captured' && result.booking) {
          clearInterval(pollRef.current!);
          setConfirmedBooking(result.booking);
          setStep('confirm');
        }
      } catch {
        // Keep polling on transient errors
      }
    }, PAYMENT_POLL_INTERVAL_MS);

    return () => {
      if (pollRef.current) clearInterval(pollRef.current);
    };
  }, [step, orderId]);

  async function handleProceedToPayment() {
    if (!selectedLocker || !selectedDuration || !phoneNumber) return;
    setLoading(true);
    setError(null);
    try {
      const { booking, paymentOrder } = await createBooking(
        selectedLocker.id,
        selectedDuration,
        phoneNumber,
      );
      setOrderId(paymentOrder.razorpay_order_id);
      // Generate UPI QR code from the UPI string returned by payment service
      const dataUrl = await QRCode.toDataURL(paymentOrder.upi_qr_string, {
        width: 280,
        margin: 2,
        color: { dark: '#000000', light: '#ffffff' },
      });
      setQrDataUrl(dataUrl);
      setConfirmedBooking(booking);
      setStep('payment');
    } catch (err) {
      setError('Failed to create booking. Please try again.');
    } finally {
      setLoading(false);
    }
  }

  function handlePhoneDigit(digit: string) {
    if (phoneInput.length < 10) setPhoneInput((p) => p + digit);
  }

  function handlePhoneBackspace() {
    setPhoneInput((p) => p.slice(0, -1));
  }

  function handlePhoneConfirm() {
    if (phoneInput.length !== 10) return;
    setPhoneNumber('+91' + phoneInput);
    setStep('duration');
  }

  const s: Record<string, React.CSSProperties> = {
    container: {
      width: '100%',
      height: '100%',
      display: 'flex',
      flexDirection: 'column',
      padding: '24px',
      boxSizing: 'border-box',
      gap: '20px',
    },
    header: {
      display: 'flex',
      alignItems: 'center',
      gap: '16px',
      flexShrink: 0,
    },
    backBtn: {
      background: '#1e293b',
      border: 'none',
      borderRadius: '10px',
      color: '#f8fafc',
      fontSize: '18px',
      padding: '10px 18px',
      cursor: 'pointer',
    },
    title: { fontSize: '24px', fontWeight: 800, color: '#f8fafc' },
    error: {
      backgroundColor: '#7f1d1d',
      color: '#fecaca',
      padding: '12px 20px',
      borderRadius: '10px',
      fontSize: '15px',
    },
  };

  // ── Step: Size selection ──────────────────────────────────────────────────
  if (step === 'size') {
    return (
      <div style={s.container}>
        <div style={s.header}>
          <button style={s.backBtn} onClick={() => navigate('/')}>← Back</button>
          <div style={s.title}>Choose Locker Size</div>
        </div>
        {error && <div style={s.error}>{error}</div>}
        <div style={{ display: 'flex', gap: '16px', flex: 1 }}>
          {(['small', 'medium', 'large'] as LockerSize[]).map((size) => {
            const dim = LOCKER_DIMENSIONS[size];
            return (
              <button
                key={size}
                onClick={() => { setSelectedSize(size); setStep('locker'); }}
                style={{
                  flex: 1,
                  background: '#1e293b',
                  border: '2px solid #334155',
                  borderRadius: '16px',
                  color: '#f8fafc',
                  cursor: 'pointer',
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: '12px',
                  padding: '24px',
                }}
              >
                <div style={{ fontSize: '48px' }}>{dim.icon}</div>
                <div style={{ fontSize: '22px', fontWeight: 700 }}>{dim.label}</div>
                <div style={{ fontSize: '14px', color: '#94a3b8' }}>{dim.dimensions}</div>
              </button>
            );
          })}
        </div>
      </div>
    );
  }

  // ── Step: Locker grid ─────────────────────────────────────────────────────
  if (step === 'locker') {
    return (
      <div style={s.container}>
        <div style={s.header}>
          <button style={s.backBtn} onClick={() => setStep('size')}>← Back</button>
          <div style={s.title}>Select a {selectedSize} locker</div>
        </div>
        {lockersLoading && <div style={{ color: '#94a3b8' }}>Loading lockers...</div>}
        <div style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fill, minmax(120px, 1fr))',
          gap: '12px',
          flex: 1,
          overflowY: 'auto',
        }}>
          {lockers?.map((locker) => (
            <button
              key={locker.id}
              disabled={locker.status !== 'available'}
              onClick={() => { setSelectedLocker(locker); setStep('phone'); }}
              style={{
                background: locker.status === 'available' ? '#15803d' : '#1e293b',
                border: 'none',
                borderRadius: '12px',
                color: locker.status === 'available' ? '#ffffff' : '#475569',
                fontSize: '18px',
                fontWeight: 700,
                padding: '24px 12px',
                cursor: locker.status === 'available' ? 'pointer' : 'not-allowed',
                minHeight: '80px',
              }}
            >
              {locker.locker_number}
              <div style={{ fontSize: '11px', fontWeight: 400, marginTop: '4px' }}>
                {locker.status === 'available' ? 'Available' : 'Occupied'}
              </div>
            </button>
          ))}
        </div>
      </div>
    );
  }

  // ── Step: Phone number ────────────────────────────────────────────────────
  if (step === 'phone') {
    const digits = ['1','2','3','4','5','6','7','8','9','','0','⌫'];
    return (
      <div style={s.container}>
        <div style={s.header}>
          <button style={s.backBtn} onClick={() => setStep('locker')}>← Back</button>
          <div style={s.title}>Enter your phone number</div>
        </div>
        <div style={{ textAlign: 'center', color: '#94a3b8', fontSize: '15px' }}>
          We will send your booking details to this number
        </div>
        <div style={{ textAlign: 'center', fontSize: '32px', fontWeight: 700, letterSpacing: '6px', color: '#f8fafc' }}>
          +91 {phoneInput.padEnd(10, '·')}
        </div>
        <div style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(3, 1fr)',
          gap: '12px',
          maxWidth: '360px',
          margin: '0 auto',
          width: '100%',
        }}>
          {digits.map((d, i) => (
            <button
              key={i}
              onClick={() => {
                if (d === '⌫') handlePhoneBackspace();
                else if (d !== '') handlePhoneDigit(d);
              }}
              style={{
                background: d === '' ? 'transparent' : '#1e293b',
                border: 'none',
                borderRadius: '12px',
                color: '#f8fafc',
                fontSize: '24px',
                fontWeight: 600,
                padding: '20px',
                cursor: d === '' ? 'default' : 'pointer',
                minHeight: '70px',
              }}
            >
              {d}
            </button>
          ))}
        </div>
        <button
          onClick={handlePhoneConfirm}
          disabled={phoneInput.length !== 10}
          style={{
            background: phoneInput.length === 10 ? '#1d4ed8' : '#1e293b',
            border: 'none',
            borderRadius: '12px',
            color: '#ffffff',
            fontSize: '18px',
            fontWeight: 700,
            padding: '18px',
            cursor: phoneInput.length === 10 ? 'pointer' : 'not-allowed',
            maxWidth: '360px',
            margin: '0 auto',
            width: '100%',
          }}
        >
          Continue →
        </button>
      </div>
    );
  }

  // ── Step: Duration ────────────────────────────────────────────────────────
  if (step === 'duration') {
    return (
      <div style={s.container}>
        <div style={s.header}>
          <button style={s.backBtn} onClick={() => setStep('phone')}>← Back</button>
          <div style={s.title}>How long do you need it?</div>
        </div>
        <div style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(4, 1fr)',
          gap: '12px',
          flex: 1,
        }}>
          {DURATION_OPTIONS.map((hours) => (
            <button
              key={hours}
              onClick={() => setSelectedDuration(hours)}
              style={{
                background: selectedDuration === hours ? '#1d4ed8' : '#1e293b',
                border: selectedDuration === hours ? '2px solid #3b82f6' : '2px solid transparent',
                borderRadius: '16px',
                color: '#f8fafc',
                fontSize: '20px',
                fontWeight: 700,
                cursor: 'pointer',
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                justifyContent: 'center',
                gap: '4px',
              }}
            >
              {hours}
              <span style={{ fontSize: '13px', fontWeight: 400, color: '#94a3b8' }}>
                {hours === 1 ? 'hour' : 'hours'}
              </span>
            </button>
          ))}
        </div>
        <button
          onClick={handleProceedToPayment}
          disabled={loading}
          style={{
            background: '#1d4ed8',
            border: 'none',
            borderRadius: '12px',
            color: '#ffffff',
            fontSize: '18px',
            fontWeight: 700,
            padding: '18px',
            cursor: loading ? 'wait' : 'pointer',
            flexShrink: 0,
          }}
        >
          {loading ? 'Creating booking...' : `Pay & Confirm →`}
        </button>
        {error && <div style={s.error}>{error}</div>}
      </div>
    );
  }

  // ── Step: Payment ─────────────────────────────────────────────────────────
  if (step === 'payment') {
    const secondsLeft = Math.max(0, Math.floor((PAYMENT_POLL_MAX_MS - paymentElapsed) / 1000));
    return (
      <div style={{ ...s.container, alignItems: 'center', justifyContent: 'center' }}>
        <div style={s.title}>Scan to Pay</div>
        <div style={{ color: '#94a3b8', fontSize: '15px' }}>
          Open any UPI app and scan this QR code
        </div>
        {qrDataUrl && (
          <img
            src={qrDataUrl}
            alt="UPI Payment QR"
            style={{ width: 280, height: 280, borderRadius: '12px' }}
          />
        )}
        <div style={{ color: '#64748b', fontSize: '14px' }}>
          Waiting for payment · {secondsLeft}s remaining
        </div>
        <button
          onClick={() => { setStep('size'); setError('Payment cancelled.'); }}
          style={{
            background: '#1e293b',
            border: 'none',
            borderRadius: '10px',
            color: '#94a3b8',
            fontSize: '15px',
            padding: '12px 24px',
            cursor: 'pointer',
          }}
        >
          Cancel
        </button>
      </div>
    );
  }

  // ── Step: Confirmation ────────────────────────────────────────────────────
  if (step === 'confirm' && confirmedBooking) {
    return (
      <div style={{ ...s.container, alignItems: 'center', justifyContent: 'center', gap: '24px' }}>
        <div style={{ fontSize: '64px' }}>✅</div>
        <div style={{ fontSize: '28px', fontWeight: 800, color: '#22c55e' }}>Booking Confirmed!</div>
        <div style={{
          background: '#1e293b',
          borderRadius: '16px',
          padding: '32px 48px',
          textAlign: 'center',
        }}>
          <div style={{ color: '#94a3b8', fontSize: '14px', marginBottom: '8px' }}>Your locker</div>
          <div style={{ fontSize: '56px', fontWeight: 900, color: '#f8fafc' }}>
            {confirmedBooking.locker_number}
          </div>
          <div style={{ color: '#64748b', fontSize: '13px', marginTop: '8px', textTransform: 'capitalize' }}>
            {confirmedBooking.locker_size} locker
          </div>
        </div>
        <div style={{ color: '#94a3b8', fontSize: '15px', textAlign: 'center', maxWidth: '400px' }}>
          Walk to your locker and tap <strong>Unlock My Locker</strong> on this screen or use your app.
        </div>
        <div style={{ color: '#64748b', fontSize: '13px' }}>
          Expires: {new Date(confirmedBooking.expires_at).toLocaleString('en-IN')}
        </div>
        <button
          onClick={() => navigate('/')}
          style={{
            background: '#1d4ed8',
            border: 'none',
            borderRadius: '12px',
            color: '#ffffff',
            fontSize: '18px',
            fontWeight: 700,
            padding: '16px 48px',
            cursor: 'pointer',
          }}
        >
          Done
        </button>
      </div>
    );
  }

  return null;
}
