export type LockerSize = 'small' | 'medium' | 'large';
export type LockerStatus = 'available' | 'occupied' | 'maintenance' | 'reserved';
export type BookingStatus = 'pending' | 'confirmed' | 'active' | 'completed' | 'cancelled' | 'expired';

export interface Locker {
  id: string;
  locker_number: string;
  size: LockerSize;
  status: LockerStatus;
}

export interface LockerAvailability {
  small: { total: number; available: number };
  medium: { total: number; available: number };
  large: { total: number; available: number };
}

export interface PricingRule {
  size: LockerSize;
  price_per_hour_paise: number;
}

export interface Booking {
  id: string;
  locker_id: string;
  locker_number: string;
  locker_size: LockerSize;
  station_id: string;
  status: BookingStatus;
  started_at: string;
  expires_at: string;
  total_amount_paise: number;
  phone_number?: string;
}

export interface Station {
  id: string;
  name: string;
  address_line1: string;
  address_line2?: string;
  area?: string;
}

export interface ApiResponse<T> {
  success: boolean;
  data: T;
  message?: string;
}

export interface BookingCreateRequest {
  locker_id: string;
  station_id: string;
  duration_hours: number;
  phone_number: string;
}

export interface PaymentOrder {
  order_id: string;
  amount_paise: number;
  upi_qr_string: string;
  razorpay_order_id: string;
}

export interface UnlockRequest {
  locker_id: string;
  booking_id: string;
  method: 'otp' | 'nfc' | 'qr';
}

export interface OtpSendRequest {
  phone_number: string;
}

export interface OtpVerifyRequest {
  phone_number: string;
  otp: string;
}

export interface ExtendRequest {
  booking_id: string;
  additional_hours: number;
}
