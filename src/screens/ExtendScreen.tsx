import { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import QRCode from 'qrcode';
import { sendOtp, verifyOtpAndGetBooking, extendBooking, getPaymentStatus } from '../api/client';
import { OTP_LENGTH, DURATION_OPTIONS, PAYMENT_POLL_INTERVAL_MS, PAYMENT_POLL_MAX_MS } from '../config';
import type { Booking } from '../types';

type Step = 'phone' | 'otp' | 'duration' | 'payment' | 'confirm' | 'error';

export default function ExtendScreen() {
  const navigate = useNavigate();
  const [step, setStep] = useState<Step>('phone');
  const [phoneInput, setPhoneInput] = useState('');
  const [otpInput, setOtpInput] = useState('');
  const [booking, setBooking] = useState<Booking | null>(null);
  const [additionalHours, setAdditionalHours] = useState(1);
  const [qrDataUrl, setQrDataUrl] = useState<string | null>(null);
  const [orderId, setOrderId] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState('');
  const [loading, setLoading] = useState(false);
  const [paymentElapsed, setPaymentElapsed] = useState(0);
  const pollRef = useRef<ReturnType<typeof setInterval> | null>(null);

  useEffect(() => {
    if (step !== 'payment' || !orderId) return;
    let elapsed = 0;
    pollRef.current = setInterval(async () => {
      elapsed += PAYMENT_POLL_INTERVAL_MS;
      setPaymentElapsed(elapsed);
      if (elapsed >= PAYMENT_POLL_MAX_MS) {
        clearInterval(pollRef.current!);
        setErrorMsg('Payment timed out. Please try again.');
        setStep('error');
        return;
      }
      try {
        const result = await getPaymentStatus(orderId);
        if (result.status === 'captured') {
          clearInterval(pollRef.current!);
          setStep('confirm');
        }
      } catch {
        // Keep polling
      }
    }, PAYMENT_POLL_INTERVAL_MS);
    return () => { if (pollRef.current) clearInterval(pollRef.current); };
  }, [step, orderId]);

  async function handleOtpSend() {
    if (phoneInput.length !== 10) return;
    setLoading(true);
    setErrorMsg('');
    try {
      await sendOtp('+91' + phoneInput);
      setStep('otp');
    } catch {
      setErrorMsg('Failed to send OTP. Please try again.');
    } finally {
      setLoading(false);
    }
  }

  async function handleOtpVerify() {
    if (otpInput.length !== OTP_LENGTH) return;
    setLoading(true);
    setErrorMsg('');
    try {
      const activeBooking = await verifyOtpAndGetBooking({
        phone_number: '+91' + phoneInput,
        otp: otpInput,
      });
      setBooking(activeBooking);
      setStep('duration');
    } catch {
      setErrorMsg('Incorrect OTP or no active booking found.');
    } finally {
      setLoading(false);
    }
  }

  async function handleProceedToPayment() {
    if (!booking) return;
    setLoading(true);
    setErrorMsg('');
    try {
      const { paymentOrder } = await extendBooking({
        booking_id: booking.id,
        additional_hours: additionalHours,
      });
      setOrderId(paymentOrder.razorpay_order_id);
      const dataUrl = await QRCode.toDataURL(paymentOrder.upi_qr_string, {
        width: 280, margin: 2,
        color: { dark: '#000000', light: '#ffffff' },
      });
      setQrDataUrl(dataUrl);
      setStep('payment');
    } catch {
      setErrorMsg('Failed to create extension. Please try again.');
    } finally {
      setLoading(false);
    }
  }

  function handleDigit(input: string, setInput: (v: string) => void, maxLen: number) {
    return (digit: string) => { if (input.length < maxLen) setInput(input + digit); };
  }

  function handleBackspace(input: string, setInput: (v: string) => void) {
    return () => setInput(input.slice(0, -1));
  }

  const s: Record<string, React.CSSProperties> = {
    container: {
      width: '100%', height: '100%', display: 'flex', flexDirection: 'column',
      padding: '24px', boxSizing: 'border-box', gap: '20px',
    },
    header: { display: 'flex', alignItems: 'center', gap: '16px', flexShrink: 0 },
    backBtn: {
      background: '#1e293b', border: 'none', borderRadius: '10px',
      color: '#f8fafc', fontSize: '18px', padding: '10px 18px', cursor: 'pointer',
    },
    title: { fontSize: '24px', fontWeight: 800, color: '#f8fafc' },
    error: {
      backgroundColor: '#7f1d1d', color: '#fecaca',
      padding: '12px 20px', borderRadius: '10px', fontSize: '15px',
    },
    numpad: {
      display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)',
      gap: '12px', maxWidth: '360px', margin: '0 auto', width: '100%',
    },
    numBtn: {
      background: '#1e293b', border: 'none', borderRadius: '12px',
      color: '#f8fafc', fontSize: '24px', fontWeight: 600,
      padding: '20px', cursor: 'pointer', minHeight: '70px',
    },
    primaryBtn: {
      background: '#c2410c', border: 'none', borderRadius: '12px',
      color: '#ffffff', fontSize: '18px', fontWeight: 700, padding: '18px',
      cursor: 'pointer', maxWidth: '360px', margin: '0 auto', width: '100%',
    },
  };

  const digits = ['1','2','3','4','5','6','7','8','9','','0','⌫'];

  // ── Phone entry ───────────────────────────────────────────────────────────
  if (step === 'phone') {
    return (
      <div style={s.container}>
        <div style={s.header}>
          <button style={s.backBtn} onClick={() => navigate('/')}>← Back</button>
          <div style={s.title}>Extend My Booking</div>
        </div>
        <div style={{ color: '#94a3b8', fontSize: '15px', textAlign: 'center' }}>
          Enter the phone number used when booking
        </div>
        <div style={{ textAlign: 'center', fontSize: '32px', fontWeight: 700, letterSpacing: '6px', color: '#f8fafc' }}>
          +91 {phoneInput.padEnd(10, '·')}
        </div>
        {errorMsg && <div style={s.error}>{errorMsg}</div>}
        <div style={s.numpad}>
          {digits.map((d, i) => (
            <button key={i} style={{ ...s.numBtn, background: d === '' ? 'transparent' : '#1e293b' }}
              onClick={() => {
                if (d === '⌫') handleBackspace(phoneInput, setPhoneInput)();
                else if (d !== '') handleDigit(phoneInput, setPhoneInput, 10)(d);
              }}
            >{d}</button>
          ))}
        </div>
        <button
          onClick={handleOtpSend}
          disabled={phoneInput.length !== 10 || loading}
          style={{ ...s.primaryBtn, opacity: phoneInput.length !== 10 ? 0.5 : 1 }}
        >
          {loading ? 'Sending OTP...' : 'Send OTP →'}
        </button>
      </div>
    );
  }

  // ── OTP entry ─────────────────────────────────────────────────────────────
  if (step === 'otp') {
    return (
      <div style={s.container}>
        <div style={s.header}>
          <button style={s.backBtn} onClick={() => setStep('phone')}>← Back</button>
          <div style={s.title}>Enter OTP</div>
        </div>
        <div style={{ color: '#94a3b8', fontSize: '15px', textAlign: 'center' }}>
          OTP sent to +91 {phoneInput}
        </div>
        <div style={{ textAlign: 'center', fontSize: '40px', fontWeight: 700, letterSpacing: '12px', color: '#f8fafc' }}>
          {otpInput.padEnd(OTP_LENGTH, '·')}
        </div>
        {errorMsg && <div style={s.error}>{errorMsg}</div>}
        <div style={s.numpad}>
          {digits.map((d, i) => (
            <button key={i} style={{ ...s.numBtn, background: d === '' ? 'transparent' : '#1e293b' }}
              onClick={() => {
                if (d === '⌫') handleBackspace(otpInput, setOtpInput)();
                else if (d !== '') handleDigit(otpInput, setOtpInput, OTP_LENGTH)(d);
              }}
            >{d}</button>
          ))}
        </div>
        <button
          onClick={handleOtpVerify}
          disabled={otpInput.length !== OTP_LENGTH || loading}
          style={{ ...s.primaryBtn, opacity: otpInput.length !== OTP_LENGTH ? 0.5 : 1 }}
        >
          {loading ? 'Verifying...' : 'Verify OTP →'}
        </button>
      </div>
    );
  }

  // ── Duration selection ────────────────────────────────────────────────────
  if (step === 'duration' && booking) {
    return (
      <div style={s.container}>
        <div style={s.header}>
          <button style={s.backBtn} onClick={() => setStep('otp')}>← Back</button>
          <div style={s.title}>Extend Booking</div>
        </div>
        <div style={{
          background: '#1e293b', borderRadius: '12px', padding: '16px 20px',
          display: 'flex', justifyContent: 'space-between', alignItems: 'center',
        }}>
          <div>
            <div style={{ fontSize: '13px', color: '#64748b' }}>Current booking</div>
            <div style={{ fontSize: '20px', fontWeight: 700, color: '#f8fafc' }}>
              Locker {booking.locker_number}
            </div>
          </div>
          <div style={{ textAlign: 'right' }}>
            <div style={{ fontSize: '13px', color: '#64748b' }}>Expires</div>
            <div style={{ fontSize: '15px', color: '#f59e0b' }}>
              {new Date(booking.expires_at).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' })}
            </div>
          </div>
        </div>
        <div style={{ fontSize: '16px', color: '#94a3b8' }}>How many additional hours?</div>
        <div style={{
          display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)',
          gap: '12px', flex: 1,
        }}>
          {DURATION_OPTIONS.map((hours) => (
            <button
              key={hours}
              onClick={() => setAdditionalHours(hours)}
              style={{
                background: additionalHours === hours ? '#c2410c' : '#1e293b',
                border: additionalHours === hours ? '2px solid #f97316' : '2px solid transparent',
                borderRadius: '16px', color: '#f8fafc', fontSize: '20px',
                fontWeight: 700, cursor: 'pointer', display: 'flex',
                flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: '4px',
              }}
            >
              {hours}
              <span style={{ fontSize: '13px', fontWeight: 400, color: '#94a3b8' }}>
                {hours === 1 ? 'hour' : 'hours'}
              </span>
            </button>
          ))}
        </div>
        {errorMsg && <div style={s.error}>{errorMsg}</div>}
        <button
          onClick={handleProceedToPayment}
          disabled={loading}
          style={s.primaryBtn}
        >
          {loading ? 'Processing...' : 'Pay & Extend →'}
        </button>
      </div>
    );
  }

  // ── Payment ───────────────────────────────────────────────────────────────
  if (step === 'payment') {
    const secondsLeft = Math.max(0, Math.floor((PAYMENT_POLL_MAX_MS - paymentElapsed) / 1000));
    return (
      <div style={{ ...s.container, alignItems: 'center', justifyContent: 'center' }}>
        <div style={s.title}>Scan to Pay</div>
        <div style={{ color: '#94a3b8', fontSize: '15px' }}>
          Open any UPI app and scan this QR code
        </div>
        {qrDataUrl && (
          <img src={qrDataUrl} alt="UPI Payment QR"
            style={{ width: 280, height: 280, borderRadius: '12px' }} />
        )}
        <div style={{ color: '#64748b', fontSize: '14px' }}>
          Waiting for payment · {secondsLeft}s remaining
        </div>
        <button
          onClick={() => { setStep('duration'); }}
          style={{ ...s.backBtn, marginTop: '8px' }}
        >
          Cancel
        </button>
      </div>
    );
  }

  // ── Confirmation ──────────────────────────────────────────────────────────
  if (step === 'confirm' && booking) {
    return (
      <div style={{ ...s.container, alignItems: 'center', justifyContent: 'center', gap: '24px' }}>
        <div style={{ fontSize: '64px' }}>✅</div>
        <div style={{ fontSize: '28px', fontWeight: 800, color: '#22c55e' }}>Booking Extended!</div>
        <div style={{ background: '#1e293b', borderRadius: '16px', padding: '24px 40px', textAlign: 'center' }}>
          <div style={{ color: '#94a3b8', fontSize: '14px' }}>Locker</div>
          <div style={{ fontSize: '48px', fontWeight: 900, color: '#f8fafc' }}>{booking.locker_number}</div>
          <div style={{ color: '#64748b', fontSize: '13px', marginTop: '8px' }}>
            Extended by {additionalHours} {additionalHours === 1 ? 'hour' : 'hours'}
          </div>
        </div>
        <button onClick={() => navigate('/')} style={{ ...s.primaryBtn, marginTop: '8px' }}>
          Done
        </button>
      </div>
    );
  }

  // ── Error ─────────────────────────────────────────────────────────────────
  if (step === 'error') {
    return (
      <div style={{ ...s.container, alignItems: 'center', justifyContent: 'center', gap: '24px' }}>
        <div style={{ fontSize: '64px' }}>❌</div>
        <div style={s.title}>Something went wrong</div>
        <div style={s.error}>{errorMsg}</div>
        <button onClick={() => setStep('phone')} style={s.backBtn}>Try Again</button>
        <button onClick={() => navigate('/')} style={{ ...s.backBtn, marginTop: '8px' }}>Go Home</button>
      </div>
    );
  }

  return null;
}
