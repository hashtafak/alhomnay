import { describe, expect, it, vi } from 'vitest';
import {
  GOOGLE_APPS_SCRIPT_MANIFEST,
  GOOGLE_APPS_SCRIPT_TEMPLATE,
  pullFromDrive,
  pushToDrive,
  validateDriveSyncConfig,
  verifyDriveSyncConfig
} from './driveSync';
import type { MemorialEvent } from './types';

describe('Google Apps Script Drive Sync', () => {
  const validConfig = {
    scriptUrl: 'https://script.google.com/macros/s/AKfycbxTestScriptId/exec',
    token: 'my-secret-123'
  };

  it('validates Google Apps Script URLs and tokens', () => {
    expect(validateDriveSyncConfig(validConfig.scriptUrl, validConfig.token)).toBeNull();
    expect(validateDriveSyncConfig('https://example.com/exec', validConfig.token)).toContain('script.google.com');
    expect(validateDriveSyncConfig(validConfig.scriptUrl, '123')).toContain('4 ký tự');
  });

  it('pulls and validates memorial events from Drive', async () => {
    const mockFetch = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({
        ok: true,
        exists: true,
        data: {
          version: 1,
          events: [{ id: '1', name: 'Giỗ Ông Nội', lunarDay: 15, lunarMonth: 11 }]
        }
      })
    });

    const result = await pullFromDrive(validConfig, mockFetch as unknown as typeof fetch);
    expect(mockFetch).toHaveBeenCalledWith(
      'https://script.google.com/macros/s/AKfycbxTestScriptId/exec?token=my-secret-123',
      { method: 'GET' }
    );
    expect(result.exists).toBe(true);
    expect(result.events).toHaveLength(1);
    expect(result.events[0].name).toBe('Giỗ Ông Nội');
  });

  it('handles non-existent file on Drive cleanly', async () => {
    const mockFetch = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ ok: true, exists: false, data: null })
    });

    const result = await pullFromDrive(validConfig, mockFetch as unknown as typeof fetch);
    expect(result).toEqual({ events: [], exists: false });
  });

  it('throws friendly errors on wrong token or HTTP failure', async () => {
    const wrongTokenFetch = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ ok: false, error: 'Sai mã bí mật.' })
    });
    await expect(pullFromDrive(validConfig, wrongTokenFetch as unknown as typeof fetch)).rejects.toThrow('Sai mã bí mật');

    const httpErrorFetch = vi.fn().mockResolvedValue({ ok: false, status: 500 });
    await expect(pullFromDrive(validConfig, httpErrorFetch as unknown as typeof fetch)).rejects.toThrow('HTTP 500');
  });

  it('pushes memorial events with text/plain Content-Type to avoid CORS preflight', async () => {
    const events: MemorialEvent[] = [
      { id: '1', name: 'Giỗ Bà Nội', lunarDay: 4, lunarMonth: 3 }
    ];
    const mockFetch = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ ok: true, fileName: 'ngay-gio.json' })
    });

    const res = await pushToDrive(validConfig, events, mockFetch as unknown as typeof fetch);
    expect(res.fileName).toBe('ngay-gio.json');
    expect(mockFetch).toHaveBeenCalledTimes(1);
    const [url, init] = mockFetch.mock.calls[0];
    expect(url).toBe(validConfig.scriptUrl);
    expect(init.method).toBe('POST');
    expect(init.headers).toEqual({ 'Content-Type': 'text/plain;charset=utf-8' });
    expect(JSON.parse(init.body)).toEqual({
      token: validConfig.token,
      data: { version: 1, events }
    });
  });

  it('uses least-privilege drive.file OAuth scope without DriveApp', () => {
    const manifest = JSON.parse(GOOGLE_APPS_SCRIPT_MANIFEST) as {
      oauthScopes: string[];
      dependencies?: {
        enabledAdvancedServices?: Array<{
          userSymbol: string;
          version: string;
          serviceId: string;
        }>;
      };
    };
    expect(manifest.oauthScopes).toContain('https://www.googleapis.com/auth/drive.file');
    expect(manifest.oauthScopes).not.toContain('https://www.googleapis.com/auth/drive');
    expect(manifest.dependencies?.enabledAdvancedServices).toContainEqual({
      userSymbol: 'Drive',
      version: 'v3',
      serviceId: 'drive'
    });
    expect(GOOGLE_APPS_SCRIPT_TEMPLATE).not.toContain('DriveApp');
    expect(GOOGLE_APPS_SCRIPT_TEMPLATE).toContain('AmLichHomNay');
  });

  it('verifies Drive config against Apps Script before saving', async () => {
    const okFetch = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ ok: true, exists: false, data: null })
    });
    await expect(
      verifyDriveSyncConfig(
        { scriptUrl: ` ${validConfig.scriptUrl} `, token: ` ${validConfig.token} ` },
        okFetch as unknown as typeof fetch
      )
    ).resolves.toBeUndefined();
    expect(okFetch).toHaveBeenCalledWith(
      `${validConfig.scriptUrl}?token=${validConfig.token}`,
      { method: 'GET' }
    );

    const wrongTokenFetch = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ ok: false, error: 'Sai mã bí mật.' })
    });
    await expect(
      verifyDriveSyncConfig(validConfig, wrongTokenFetch as unknown as typeof fetch)
    ).rejects.toThrow('Sai mã bí mật');

    const uncalledFetch = vi.fn();
    await expect(
      verifyDriveSyncConfig({ scriptUrl: 'https://example.com/exec', token: '1234' }, uncalledFetch as unknown as typeof fetch)
    ).rejects.toThrow('script.google.com');
    expect(uncalledFetch).not.toHaveBeenCalled();
  });
});
