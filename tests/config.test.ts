import { describe, expect, it } from 'vitest';
import { loadConfig } from '../src/config';

describe('loadConfig', () => {
  it('reads and trims the support phone number', () => {
    expect(loadConfig({ VITE_SUPPORT_PHONE: '  +91 98765 43210 ' })).toEqual({ supportPhone: '+91 98765 43210', appLandingUrl: null });
  });

  it('has no support phone when it is not set', () => {
    expect(loadConfig({})).toEqual({ supportPhone: null, appLandingUrl: null });
  });

  it('has no support phone when it is blank', () => {
    expect(loadConfig({ VITE_SUPPORT_PHONE: '' })).toEqual({ supportPhone: null, appLandingUrl: null });
    expect(loadConfig({ VITE_SUPPORT_PHONE: '   ' })).toEqual({ supportPhone: null, appLandingUrl: null });
  });

  it('reads and trims the address the idle screen QR code opens', () => {
    expect(loadConfig({ VITE_APP_LANDING_URL: '  https://mlock.example/get-app ' })).toEqual({ supportPhone: null, appLandingUrl: 'https://mlock.example/get-app' });
  });

  it('accepts a plain http address, so a phone on the same Wi-Fi can try it during development', () => {
    expect(loadConfig({ VITE_APP_LANDING_URL: 'http://192.168.1.20:3100/get-app' }).appLandingUrl).toBe('http://192.168.1.20:3100/get-app');
  });

  it('has no QR address when it is missing, blank, too long or not a web address', () => {
    const bad = ['', '   ', 'not a url', 'javascript:alert(1)', 'ftp://mlock.example/get-app', `https://mlock.example/${'a'.repeat(600)}`];
    for (const value of bad) {
      expect(loadConfig({ VITE_APP_LANDING_URL: value }).appLandingUrl).toBeNull();
    }
    expect(loadConfig({}).appLandingUrl).toBeNull();
  });

  it('judges each setting on its own, so one bad value never removes the other', () => {
    expect(loadConfig({ VITE_SUPPORT_PHONE: '1800 100 100', VITE_APP_LANDING_URL: 'junk' })).toEqual({ supportPhone: '1800 100 100', appLandingUrl: null });
    expect(loadConfig({ VITE_SUPPORT_PHONE: 'x'.repeat(31), VITE_APP_LANDING_URL: 'https://mlock.example/get-app' })).toEqual({
      supportPhone: null,
      appLandingUrl: 'https://mlock.example/get-app',
    });
  });
});
