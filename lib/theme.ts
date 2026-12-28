import { useCallback, useEffect, useState } from 'react';
import { browser } from 'wxt/browser';

export type Theme = 'light' | 'dark';
export const THEME_STORAGE_KEY = 'playstash:theme';
const THEME_LOCAL_KEY = 'playstash:theme';

function preferredTheme(): Theme {
  try {
    const stored = localStorage.getItem(THEME_LOCAL_KEY);
    if (stored === 'light' || stored === 'dark') return stored;
  } catch {
    // Storage can be blocked; fall back to the system preference.
  }
  return window.matchMedia?.('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
}

function applyTheme(theme: Theme): void {
  const root = document.documentElement;
  root.dataset.theme = theme;
  root.classList.toggle('theme-dark', theme === 'dark');
}

export function initTheme(): Theme {
  const theme = preferredTheme();
  applyTheme(theme);
  return theme;
}

export function useTheme() {
  const [theme, setTheme] = useState<Theme>(() => {
    const current = document.documentElement.dataset.theme;
    return current === 'light' || current === 'dark' ? current : initTheme();
  });

  useEffect(() => {
    applyTheme(theme);
    try {
      localStorage.setItem(THEME_LOCAL_KEY, theme);
    } catch {
      // The visual theme still applies for this page.
    }
    void browser.storage.local.set({ [THEME_STORAGE_KEY]: theme }).catch(() => undefined);
  }, [theme]);

  const toggleTheme = useCallback(() => {
    setTheme((current) => (current === 'dark' ? 'light' : 'dark'));
  }, []);

  return { theme, toggleTheme };
}
