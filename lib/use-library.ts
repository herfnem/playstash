import { useEffect, useState } from 'react';
import { loadLibrary, onLibraryChange } from './library';
import type { Library } from './types';

export function useLibrary() {
  const [library, setLibrary] = useState<Library | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    loadLibrary()
      .then((loaded) => {
        if (active) setLibrary(loaded);
      })
      .catch((cause: unknown) => {
        if (active) setError(cause instanceof Error ? cause.message : 'Could not open your library.');
      });

    const unsubscribe = onLibraryChange((next) => {
      if (active) setLibrary(next);
    });

    return () => {
      active = false;
      unsubscribe();
    };
  }, []);

  return { library, loading: library === null && error === null, error };
}
