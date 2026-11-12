// Edge agent runs locally on the Raspberry Pi at this address.
// For local development on your Mac, this will fail and the client
// will automatically fall back to the cloud API below.
export const EDGE_AGENT_URL = import.meta.env.VITE_EDGE_AGENT_URL || 'http://localhost:8080';

// Cloud API — our API gateway running in Docker locally, or Azure in production.
export const CLOUD_API_URL = import.meta.env.VITE_CLOUD_API_URL || 'http://localhost:3000';

// The station this kiosk is installed at.
// During development we use the test station seeded in Phase 17.
export const STATION_ID = import.meta.env.VITE_STATION_ID || 'dddddddd-dddd-dddd-dddd-dddddddddddd';

// How long to wait for the edge agent before falling back to cloud (milliseconds).
export const EDGE_AGENT_TIMEOUT_MS = 2000;

// Idle timeout before attract mode activates (milliseconds). 90 seconds per architecture.
export const IDLE_TIMEOUT_MS = 90_000;

// How often to poll payment status during UPI QR flow (milliseconds). 2 seconds per architecture.
export const PAYMENT_POLL_INTERVAL_MS = 2000;

// Maximum time to wait for UPI payment before giving up (milliseconds). 5 minutes per architecture.
export const PAYMENT_POLL_MAX_MS = 300_000;

// How often to refresh locker availability in the sidebar (milliseconds).
export const AVAILABILITY_POLL_INTERVAL_MS = 10_000;

// Physical dimensions shown to users on the size selection screen.
export const LOCKER_DIMENSIONS: Record<string, { label: string; dimensions: string; icon: string }> = {
  small: {
    label: 'Small',
    dimensions: '30cm × 30cm × 45cm',
    icon: '📦',
  },
  medium: {
    label: 'Medium',
    dimensions: '40cm × 40cm × 60cm',
    icon: '🗃️',
  },
  large: {
    label: 'Large',
    dimensions: '60cm × 50cm × 90cm',
    icon: '🧳',
  },
};

// Duration options shown on the duration picker screen.
export const DURATION_OPTIONS = [1, 2, 3, 4, 6, 8, 12, 24];

// OTP length for phone number verification.
export const OTP_LENGTH = 6;
