import { useCallback, useEffect, useState } from 'react';

const PRIVACY_KEY = 'kopilka-privacy-mode';

interface LaunchParamsLike {
  files?: { getFile: () => Promise<File> }[];
}

interface LaunchQueueWindow extends Window {
  launchQueue?: {
    setConsumer: (consumer: (params: LaunchParamsLike) => void) => void;
  };
}

interface WindowControlsOverlayLike extends EventTarget {
  visible?: boolean;
}

interface NativeNavigatorShape {
  setAppBadge?: (count?: number) => Promise<void>;
  clearAppBadge?: () => Promise<void>;
  windowControlsOverlay?: WindowControlsOverlayLike;
}

export interface NativeIntegrationHandlers {
  unpaidBillsCount: number;
  onQuickExpense: () => void;
  onQuickIncome: () => void;
  onFileFromOs: (file: File) => void;
}

export function useNativeIntegrations({
  unpaidBillsCount,
  onQuickExpense,
  onQuickIncome,
  onFileFromOs,
}: NativeIntegrationHandlers) {
  const [privacyMode, setPrivacyMode] = useState<boolean>(() => {
    try {
      return localStorage.getItem(PRIVACY_KEY) === '1';
    } catch {
      return false;
    }
  });

  const togglePrivacyMode = useCallback(() => {
    setPrivacyMode((prev) => {
      const next = !prev;
      try {
        localStorage.setItem(PRIVACY_KEY, next ? '1' : '0');
      } catch {
        // ignore
      }
      return next;
    });
  }, []);

  // Sync data-privacy attribute for global number blur
  useEffect(() => {
    document.documentElement.dataset.privacy = privacyMode ? 'true' : 'false';
  }, [privacyMode]);

  // 1. OS App Badging API (Windows 11 Taskbar & iPhone Home Screen)
  useEffect(() => {
    const nav = navigator as unknown as NativeNavigatorShape;
    if (unpaidBillsCount > 0 && typeof nav.setAppBadge === 'function') {
      nav.setAppBadge(unpaidBillsCount).catch(() => undefined);
    } else if (typeof nav.clearAppBadge === 'function') {
      nav.clearAppBadge().catch(() => undefined);
    }
  }, [unpaidBillsCount]);

  // 2. Windows 11 Window Controls Overlay (WCO)
  useEffect(() => {
    const nav = navigator as unknown as NativeNavigatorShape;
    const wco = nav.windowControlsOverlay;
    if (!wco) {
      document.documentElement.dataset.wco = 'false';
      return;
    }
    const sync = () => {
      document.documentElement.dataset.wco = wco.visible ? 'true' : 'false';
    };
    sync();
    wco.addEventListener('geometrychange', sync);
    return () => wco.removeEventListener('geometrychange', sync);
  }, []);

  // 3. Windows / Desktop File Handling API (open .pdf / .xlsx / .json directly)
  useEffect(() => {
    const win = window as LaunchQueueWindow;
    if (!win.launchQueue || typeof win.launchQueue.setConsumer !== 'function') return;
    win.launchQueue.setConsumer((params) => {
      const first = params.files?.[0];
      if (!first) return;
      void first.getFile().then((file) => onFileFromOs(file));
    });
  }, [onFileFromOs]);

  // 4. Desktop Keyboard Shortcuts (Alt+E expense, Alt+I income, Alt+H privacy)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (!e.altKey || e.ctrlKey || e.metaKey) return;
      const target = e.target as HTMLElement | null;
      const tag = target?.tagName?.toLowerCase();
      if (tag === 'input' || tag === 'textarea' || tag === 'select' || target?.isContentEditable) {
        return;
      }
      const key = e.key.toLowerCase();
      if (key === 'e' || key === 'у') {
        e.preventDefault();
        onQuickExpense();
      } else if (key === 'i' || key === 'ш') {
        e.preventDefault();
        onQuickIncome();
      } else if (key === 'h' || key === 'р') {
        e.preventDefault();
        togglePrivacyMode();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onQuickExpense, onQuickIncome, togglePrivacyMode]);

  return {
    privacyMode,
    togglePrivacyMode,
  };
}
