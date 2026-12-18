import { useCallback, useEffect, useState } from 'react';
import { loadUiPreferences, saveUiPreferences } from '../core/storage';
import type { UiPreferences } from '../core/types';

function detectDefaultPlatform(): 'ios' | 'windows' {
  if (typeof navigator === 'undefined') return 'windows';
  const ua = navigator.userAgent || '';
  if (/iPhone|iPad|iPod/i.test(ua)) return 'ios';
  if (/Macintosh/i.test(ua) && navigator.maxTouchPoints > 1) return 'ios';
  return 'windows';
}

function detectSystemTheme(): 'light' | 'dark' {
  if (typeof window === 'undefined' || !window.matchMedia) return 'light';
  return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
}

export function usePlatformTheme() {
  const [prefs, setPrefs] = useState<UiPreferences>({ platform: 'auto', theme: 'system' });
  const [systemTheme, setSystemTheme] = useState<'light' | 'dark'>(detectSystemTheme);
  const [isOnline, setIsOnline] = useState<boolean>(
    typeof navigator !== 'undefined' ? navigator.onLine : true,
  );

  useEffect(() => {
    void loadUiPreferences().then(setPrefs);
  }, []);

  useEffect(() => {
    const onOnline = () => setIsOnline(true);
    const onOffline = () => setIsOnline(false);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);

    const mq = window.matchMedia?.('(prefers-color-scheme: dark)');
    const onThemeChange = (e: MediaQueryListEvent) =>
      setSystemTheme(e.matches ? 'dark' : 'light');
    mq?.addEventListener?.('change', onThemeChange);

    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
      mq?.removeEventListener?.('change', onThemeChange);
    };
  }, []);

  const resolvedPlatform: 'ios' | 'windows' =
    prefs.platform === 'auto' ? detectDefaultPlatform() : prefs.platform;
  const resolvedTheme: 'light' | 'dark' =
    prefs.theme === 'system' ? systemTheme : prefs.theme;

  useEffect(() => {
    document.documentElement.setAttribute('data-platform', resolvedPlatform);
    document.documentElement.setAttribute('data-theme', resolvedTheme);
    const metaTheme = document.querySelector('meta[name="theme-color"]');
    if (metaTheme) {
      metaTheme.setAttribute(
        'content',
        resolvedTheme === 'dark' ? '#1c1c1e' : resolvedPlatform === 'ios' ? '#f2f2f7' : '#0067c0',
      );
    }
  }, [resolvedPlatform, resolvedTheme]);

  const updatePrefs = useCallback((patch: Partial<UiPreferences>) => {
    setPrefs((prev) => {
      const next = { ...prev, ...patch };
      void saveUiPreferences(next);
      return next;
    });
  }, []);

  return { prefs, updatePrefs, resolvedPlatform, resolvedTheme, isOnline };
}
