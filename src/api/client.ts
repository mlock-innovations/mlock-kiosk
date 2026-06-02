import axios from 'axios';
import type { AxiosInstance } from 'axios';
import {
  EDGE_AGENT_URL,
  CLOUD_API_URL,
  EDGE_AGENT_TIMEOUT_MS,
  STATION_ID,
} from '../config';
import type {
  ApiResponse,
  Locker,
  LockerAvailability,
  LockerSize,
  Booking,
  PaymentOrder,
  OtpVerifyRequest,
  ExtendRequest,
} from '../types';

const edgeClient: AxiosInstance = axios.create({
  baseURL: EDGE_AGENT_URL,
  timeout: EDGE_AGENT_TIMEOUT_MS,
});

const cloudClient: AxiosInstance = axios.create({
  baseURL: CLOUD_API_URL,
  timeout: 10000,
  headers: {
    'Content-Type': 'application/json',
  },
});

let isOnline = true;

export function getOnlineStatus(): boolean {
  return isOnline;
}

async function withFallback<T>(
  edgePath: string,
  cloudPath: string,
  method: 'get' | 'post' = 'get',
  body?: unknown,
): Promise<{ data: T; fromEdge: boolean }> {
  try {
    const response = method === 'post'
      ? await edgeClient.post<ApiResponse<T>>(edgePath, body)
      : await edgeClient.get<ApiResponse<T>>(edgePath);

    if (response.data.success) {
      return { data: response.data.data, fromEdge: true };
    }
  } catch {
    // Edge agent unreachable — fall through to cloud.
  }

  try {
    const response = method === 'post'
      ? await cloudClient.post<ApiResponse<T>>(cloudPath, body)
      : await cloudClient.get<ApiResponse<T>>(cloudPath);

    isOnline = true;
    return { data: response.data.data, fromEdge: false };
  } catch (error) {
    isOnline = false;
    throw error;
  }
}

async function cloudOnly<T>(
  path: string,
  method: 'get' | 'post' = 'get',
  body?: unknown,
): Promise<T> {
  try {
    const response = method === 'post'
      ? await cloudClient.post<ApiResponse<T>>(path, body)
      : await cloudClient.get<ApiResponse<T>>(path);

    isOnline = true;

    if (!response.data.success) {
      throw new Error(response.data.message || 'Request failed');
    }

    return response.data.data;
  } catch (error) {
    isOnline = false;
    throw error;
  }
}

export async function getLockerAvailability(): Promise<LockerAvailability> {
  const { data } = await withFallback<LockerAvailability>(
    `/api/v1/stations/${STATION_ID}/availability`,
    `/api/v1/lockers/stations/${STATION_ID}/availability`,
  );
  return data;
}

export async function getLockersBySize(size: LockerSize): Promise<Locker[]> {
  const { data } = await withFallback<Locker[]>(
    `/api/v1/stations/${STATION_ID}/lockers?size=${size}`,
    `/api/v1/lockers/stations/${STATION_ID}/lockers?size=${size}`,
  );
  return data;
}

export async function createBooking(
  lockerId: string,
  durationHours: number,
  phoneNumber: string,
): Promise<{ booking: Booking; paymentOrder: PaymentOrder }> {
  return cloudOnly<{ booking: Booking; paymentOrder: PaymentOrder }>(
    '/api/v1/bookings',
    'post',
    {
      locker_id: lockerId,
      station_id: STATION_ID,
      duration_hours: durationHours,
      phone_number: phoneNumber,
    },
  );
}

export async function getPaymentStatus(orderId: string): Promise<{ status: string; booking?: Booking }> {
  return cloudOnly<{ status: string; booking?: Booking }>(
    `/api/v1/payments/orders/${orderId}/status`,
  );
}

export async function sendOtp(phoneNumber: string): Promise<void> {
  await cloudOnly<void>(
    '/api/v1/auth/otp/send',
    'post',
    { phone_number: phoneNumber },
  );
}

export async function verifyOtpAndGetBooking(
  req: OtpVerifyRequest,
): Promise<Booking> {
  return cloudOnly<Booking>(
    '/api/v1/kiosk/verify-otp',
    'post',
    req,
  );
}

export async function unlockLocker(
  bookingId: string,
  lockerId: string,
  method: 'otp' | 'nfc' | 'qr',
): Promise<void> {
  await withFallback<void>(
    `/api/v1/unlock`,
    `/api/v1/locker-control/unlock`,
    'post',
    { booking_id: bookingId, locker_id: lockerId, method, station_id: STATION_ID },
  );
}

export async function extendBooking(req: ExtendRequest): Promise<{ booking: Booking; paymentOrder: PaymentOrder }> {
  return cloudOnly<{ booking: Booking; paymentOrder: PaymentOrder }>(
    '/api/v1/bookings/extend',
    'post',
    req,
  );
}

export async function checkOnlineStatus(): Promise<boolean> {
  try {
    await cloudClient.get('/health');
    isOnline = true;
  } catch {
    isOnline = false;
  }
  return isOnline;
}
