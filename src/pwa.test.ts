import { describe, expect, it, vi } from 'vitest';
import { createPwaController, isIosSafari, isStandaloneDisplay, type InstallMode } from './pwa';

vi.mock('virtual:pwa-register', () => ({
  registerSW: vi.fn()
}));

describe('PWA install detection & controller', () => {
  it('detects standalone mode from display-mode media query or iOS navigator.standalone', () => {
    expect(
      isStandaloneDisplay({
        matchMedia: (q) => ({ matches: q === '(display-mode: standalone)' }),
        navigator: {}
      })
    ).toBe(true);

    expect(
      isStandaloneDisplay({
        matchMedia: () => ({ matches: false }),
        navigator: { standalone: true }
      })
    ).toBe(true);

    expect(
      isStandaloneDisplay({
        matchMedia: () => ({ matches: false }),
        navigator: { standalone: false }
      })
    ).toBe(false);
  });

  it('detects iOS Safari while excluding iOS third-party browser wrappers and desktop Safari', () => {
    const iphoneSafari =
      'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1';
    const ipadOsSafari =
      'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Safari/605.1.15';
    const iphoneChrome =
      'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) CriOS/130.0.0.0 Mobile/15E148 Safari/604.1';
    const androidChrome =
      'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0.0.0 Mobile Safari/537.36';

    expect(isIosSafari(iphoneSafari, 5)).toBe(true);
    expect(isIosSafari(ipadOsSafari, 5)).toBe(true);
    expect(isIosSafari(ipadOsSafari, 0)).toBe(false);
    expect(isIosSafari(iphoneChrome, 5)).toBe(false);
    expect(isIosSafari(androidChrome, 5)).toBe(false);
  });

  it('transitions from beforeinstallprompt to installed on accepted prompt', async () => {
    const listeners = new Map<string, Array<(e: unknown) => void>>();
    const originalWindow = globalThis.window;

    Object.defineProperty(globalThis, 'window', {
      configurable: true,
      value: {
        matchMedia: () => ({ matches: false }),
        navigator: { standalone: false },
        addEventListener: (type: string, cb: (e: unknown) => void) => {
          const list = listeners.get(type) ?? [];
          list.push(cb);
          listeners.set(type, list);
        }
      }
    });

    try {
      const modes: InstallMode[] = [];
      const controller = createPwaController((mode) => modes.push(mode));
      expect(controller.getMode()).toBe('unsupported');

      const promptMock = vi.fn().mockResolvedValue(undefined);
      const fakePromptEvent = {
        preventDefault: vi.fn(),
        prompt: promptMock,
        userChoice: Promise.resolve({ outcome: 'accepted' as const, platform: 'web' })
      };

      for (const cb of listeners.get('beforeinstallprompt') ?? []) {
        cb(fakePromptEvent);
      }

      expect(fakePromptEvent.preventDefault).toHaveBeenCalledTimes(1);
      expect(controller.getMode()).toBe('prompt');

      const outcome = await controller.promptInstall();
      expect(promptMock).toHaveBeenCalledTimes(1);
      expect(outcome).toBe('accepted');
      expect(controller.getMode()).toBe('installed');
      expect(modes).toEqual(['prompt', 'installed']);
    } finally {
      Object.defineProperty(globalThis, 'window', {
        configurable: true,
        value: originalWindow
      });
    }
  });
});
