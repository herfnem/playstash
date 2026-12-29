import { useCallback, useEffect, useState } from 'react';
import { browser } from 'wxt/browser';
import { PLAYER_TOOLS_ENABLED_KEY } from './player';

export function usePlayerToolsEnabled() {
  const [enabled, setEnabledState] = useState(false);

  useEffect(() => {
    let active = true;
    browser.storage.local
      .get(PLAYER_TOOLS_ENABLED_KEY)
      .then((stored) => {
        if (active) setEnabledState(stored[PLAYER_TOOLS_ENABLED_KEY] === true);
      })
      .catch(() => undefined);

    const listener: Parameters<typeof browser.storage.onChanged.addListener>[0] = (changes, areaName) => {
      if (areaName !== 'local') return;
      const change = changes[PLAYER_TOOLS_ENABLED_KEY];
      if (change) setEnabledState(change.newValue === true);
    };
    browser.storage.onChanged.addListener(listener);
    return () => {
      active = false;
      browser.storage.onChanged.removeListener(listener);
    };
  }, []);

  const setEnabled = useCallback((next: boolean) => {
    setEnabledState(next);
    void browser.storage.local.set({ [PLAYER_TOOLS_ENABLED_KEY]: next }).catch(() => undefined);
  }, []);

  return { enabled, setEnabled };
}
