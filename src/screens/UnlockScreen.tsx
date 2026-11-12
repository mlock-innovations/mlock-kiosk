import { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import jsQR from 'jsqr';
import { sendOtp, verifyOtpAndGetBooking, unlockLocker } from '../api/client';
import { OTP_LENGTH } from '../config';
import type { Booking } from '../types';

type Method = 'select' | 'otp-phone' | 'otp-code' | 'nfc' | 'qr' | 'unlocking' | 'success' | 'error';

export default function UnlockScreen() {
  const navigate = useNavigate();
  const [method, setMethod] = useState<Method>('select');
  const [phoneInput, setPhoneInput] = useState('');
  const [otpInput, setOtpInput] = useState('');
  const [booking, setBooking] = useState<Booking | null>(null);
  const [errorMsg, setErrorMsg] = useState('');
  const [loading, setLoading] = useState(false);
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const qrScanRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const streamRef = useRef<MediaStream | null>(null);

  // Clean up camera on unmount or method change
  useEffect(() => {
    return () => {
      stopCamera();
    };
  }, []);

  function stopCamera() {
    if (qrScanRef.current) clearInterval(qrScanRef.current);
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
  }

  // Start camera for QR scanning
  async function startQrCamera() {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'environment', width: 640, height: 480 },
      });
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        videoRef.current.play();
      }
      // Scan every 200ms
      qrScanRef.current = setInterval(() => {
        scanQrFrame();
      }, 200);
    } catch {
      setErrorMsg('Camera not available. Use OTP instead.');
      setMethod('error');
    }
  }

  function scanQrFrame() {
    const video = videoRef.current;
    const canvas = canvasRef.current;
    if (!video || !canvas || video.readyState !== video.HAVE_ENOUGH_DATA) return;

    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
    const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
    const code = jsQR(imageData.data, imageData.width, imageData.height);

    if (code && code.data) {
      stopCamera();
      handleQrUnlock(code.data);
    }
  }

  async function handleQrUnlock(qrData: string) {
    setMethod('unlocking');
    try {
      // QR data format: bookingId:lockerId
      const [bookingId, lockerId] = qrData.split(':');
      if (!bookingId || !lockerId) throw new Error('Invalid QR code');
      await unlockLocker(bookingId, lockerId, 'qr');
      setMethod('success');
    } catch {
      setErrorMsg('Invalid or expired QR code. Please try OTP instead.');
      setMethod('error');
    }
  }

  async function handleOtpSend() {
    if (phoneInput.length !== 10) return;
    setLoading(true);
    setErrorMsg('');
    try {
      await sendOtp('+91' + phoneInput);
      setMethod('otp-code');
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
      setMethod('unlocking');
      await unlockLocker(activeBooking.id, activeBooking.locker_id, 'otp');
      setMethod('success');
    } catch {
      setErrorMsg('Incorrect OTP or no active booking found.');
      setLoading(false);
    }
  }

  function handleDigit(input: string, setInput: (v: string) => void, maxLen: number) {
    return (digit: string) => {
      if (input.length < maxLen) setInput(input + digit);
    };
  }

  function handleBackspace(input: string, setInput: (v: string) => void) {
    return () => setInput(input.slice(0, -1));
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
      background: '#15803d', border: 'none', borderRadius: '12px',
      color: '#ffffff', fontSize: '18px', fontWeight: 700,
      padding: '18px', cursor: 'pointer',
      maxWidth: '360px', margin: '0 auto', width: '100%',
    },
  };

  const digits = ['1','2','3','4','5','6','7','8','9','','0','⌫'];

  // ── Method selection ──────────────────────────────────────────────────────
  if (method === 'select') {
    return (
      <div style={s.container}>
        <div style={s.header}>
          <button style={s.backBtn} onClick={() => navigate('/')}>← Back</button>
          <div style={s.title}>Unlock My Locker</div>
        </div>
        <div style={{ color: '#94a3b8', fontSize: '15px' }}>How would you like to identify yourself?</div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: '16px', flex: 1, justifyContent: 'center' }}>
          {[
            { label: 'Phone Number + OTP', icon: '📱', desc: 'We send a code to your phone', m: 'otp-phone' as Method },
            { label: 'NFC Card', icon: '📡', desc: 'Tap your NFC card on the reader', m: 'nfc' as Method },
            { label: 'Scan QR from App', icon: '📷', desc: 'Show the QR code from your MLock app', m: 'qr' as Method },
          ].map((opt) => (
            <button
              key={opt.m}
              onClick={() => {
                setMethod(opt.m);
                if (opt.m === 'qr') setTimeout(startQrCamera, 100);
              }}
              style={{
                background: '#1e293b', border: '2px solid #334155',
                borderRadius: '16px', color: '#f8fafc', cursor: 'pointer',
                padding: '24px 28px', display: 'flex', alignItems: 'center', gap: '20px',
                textAlign: 'left',
              }}
            >
              <div style={{ fontSize: '36px' }}>{opt.icon}</div>
              <div>
                <div style={{ fontSize: '18px', fontWeight: 700 }}>{opt.label}</div>
                <div style={{ fontSize: '13px', color: '#64748b', marginTop: '4px' }}>{opt.desc}</div>
              </div>
            </button>
          ))}
        </div>
      </div>
    );
  }

  // ── OTP: Phone entry ──────────────────────────────────────────────────────
  if (method === 'otp-phone') {
    return (
      <div style={s.container}>
        <div style={s.header}>
          <button style={s.backBtn} onClick={() => setMethod('select')}>← Back</button>
          <div style={s.title}>Enter your phone number</div>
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

  // ── OTP: Code entry ───────────────────────────────────────────────────────
  if (method === 'otp-code') {
    return (
      <div style={s.container}>
        <div style={s.header}>
          <button style={s.backBtn} onClick={() => setMethod('otp-phone')}>← Back</button>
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
          {loading ? 'Verifying...' : 'Unlock Locker 🔓'}
        </button>
      </div>
    );
  }

  // ── NFC waiting ───────────────────────────────────────────────────────────
  if (method === 'nfc') {
    return (
      <div style={{ ...s.container, alignItems: 'center', justifyContent: 'center' }}>
        <div style={{ fontSize: '80px' }}>📡</div>
        <div style={s.title}>Tap your NFC card</div>
        <div style={{ color: '#94a3b8', fontSize: '16px', textAlign: 'center' }}>
          Hold your NFC card near the reader on the kiosk
        </div>
        <div style={{ color: '#475569', fontSize: '13px' }}>
          NFC reading is handled by the kiosk hardware
        </div>
        <button style={s.backBtn} onClick={() => setMethod('select')}>← Back</button>
      </div>
    );
  }

  // ── QR scanning ───────────────────────────────────────────────────────────
  if (method === 'qr') {
    return (
      <div style={{ ...s.container, alignItems: 'center' }}>
        <div style={s.header}>
          <button style={s.backBtn} onClick={() => { stopCamera(); setMethod('select'); }}>← Back</button>
          <div style={s.title}>Scan QR from App</div>
        </div>
        <div style={{ color: '#94a3b8', fontSize: '15px' }}>
          Open the MLock app, go to your active booking, and show the QR code to the camera
        </div>
        <video
          ref={videoRef}
          style={{ width: '100%', maxWidth: '480px', borderRadius: '16px', background: '#000' }}
          muted
          playsInline
        />
        <canvas ref={canvasRef} style={{ display: 'none' }} />
        <div style={{ color: '#64748b', fontSize: '13px' }}>Scanning for QR code...</div>
      </div>
    );
  }

  // ── Unlocking ─────────────────────────────────────────────────────────────
  if (method === 'unlocking') {
    return (
      <div style={{ ...s.container, alignItems: 'center', justifyContent: 'center', gap: '24px' }}>
        <div style={{ fontSize: '64px' }}>⏳</div>
        <div style={s.title}>Opening locker...</div>
        {booking && (
          <div style={{ color: '#94a3b8', fontSize: '16px' }}>
            Locker {booking.locker_number}
          </div>
        )}
      </div>
    );
  }

  // ── Success ───────────────────────────────────────────────────────────────
  if (method === 'success') {
    return (
      <div style={{ ...s.container, alignItems: 'center', justifyContent: 'center', gap: '24px' }}>
        <div style={{ fontSize: '80px' }}>✅</div>
        <div style={{ fontSize: '28px', fontWeight: 800, color: '#22c55e' }}>Locker Unlocked!</div>
        {booking && (
          <div style={{ fontSize: '48px', fontWeight: 900, color: '#f8fafc' }}>
            {booking.locker_number}
          </div>
        )}
        <div style={{ color: '#94a3b8', fontSize: '16px' }}>Your locker is now open. Please collect your items.</div>
        <button onClick={() => navigate('/')} style={{ ...s.primaryBtn, marginTop: '16px' }}>
          Done
        </button>
      </div>
    );
  }

  // ── Error ─────────────────────────────────────────────────────────────────
  if (method === 'error') {
    return (
      <div style={{ ...s.container, alignItems: 'center', justifyContent: 'center', gap: '24px' }}>
        <div style={{ fontSize: '64px' }}>❌</div>
        <div style={s.title}>Something went wrong</div>
        <div style={s.error}>{errorMsg}</div>
        <button onClick={() => setMethod('select')} style={s.backBtn}>Try Again</button>
        <button onClick={() => navigate('/')} style={{ ...s.backBtn, background: '#1e293b' }}>Go Home</button>
      </div>
    );
  }

  return null;
}
