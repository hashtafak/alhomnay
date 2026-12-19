import { registerSW } from 'virtual:pwa-register';

export type InstallMode = 'installed' | 'prompt' | 'ios-manual' | 'unsupported';

export interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>;
}

interface StandaloneCheckEnv {
  matchMedia?: (query: string) => { matches: boolean };
  navigator?: { standalone?: boolean };
}

export function isStandaloneDisplay(env?: StandaloneCheckEnv): boolean {
  const target =
    env ?? (typeof window !== 'undefined' ? (window as unknown as StandaloneCheckEnv) : undefined);
  if (!target) return false;
  if (target.navigator?.standalone === true) return true;
  if (typeof target.matchMedia === 'function') {
    return target.matchMedia('(display-mode: standalone)').matches;
  }
  return false;
}

export function isIosSafari(userAgent: string, maxTouchPoints = 0): boolean {
  if (!userAgent) return false;
  const isIosDevice =
    /iPad|iPhone|iPod/i.test(userAgent) ||
    (/Macintosh/i.test(userAgent) && maxTouchPoints > 1);
  if (!isIosDevice) return false;
  const isSafari = /Safari/i.test(userAgent);
  const isOtherBrowser = /CriOS|FxiOS|EdgiOS|OPiOS|DuckDuckGo/i.test(userAgent);
  return isSafari && !isOtherBrowser;
}

export interface PwaController {
  getMode: () => InstallMode;
  promptInstall: () => Promise<'accepted' | 'dismissed' | 'unavailable'>;
}

export function createPwaController(onChange: (mode: InstallMode) => void): PwaController {
  let deferredPrompt: BeforeInstallPromptEvent | null = null;
  let installed = isStandaloneDisplay();

  const getMode = (): InstallMode => {
    if (installed) return 'installed';
    if (deferredPrompt) return 'prompt';
    if (typeof navigator !== 'undefined' && isIosSafari(navigator.userAgent, navigator.maxTouchPoints)) {
      return 'ios-manual';
    }
    return 'unsupported';
  };

  if (typeof window !== 'undefined') {
    try {
      registerSW({ immediate: true });
    } catch {
      // Ignore SW registration issues in unsupported or test environments
    }

    window.addEventListener('beforeinstallprompt', (e) => {
      e.preventDefault();
      deferredPrompt = e as BeforeInstallPromptEvent;
      onChange(getMode());
    });

    window.addEventListener('appinstalled', () => {
      deferredPrompt = null;
      installed = true;
      onChange(getMode());
    });
  }

  return {
    getMode,
    async promptInstall() {
      if (!deferredPrompt) return 'unavailable';
      const current = deferredPrompt;
      await current.prompt();
      const { outcome } = await current.userChoice;
      if (outcome === 'accepted') {
        deferredPrompt = null;
        installed = true;
        onChange(getMode());
      }
      return outcome;
    }
  };
}
