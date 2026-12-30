import {
  MESSAGE_IMPORT_PLAYLIST,
  MESSAGE_OPEN_LIBRARY,
  MESSAGE_RESOLVE_VIDEO,
  type BackgroundRequest,
  type BackgroundResponse,
} from '../lib/messages';
import { importPlaylist, resolveVideo } from '../lib/youtube-service';

type StorageChange = { oldValue?: unknown; newValue?: unknown };
type StorageListener = (changes: Record<string, StorageChange>, areaName: string) => void;

const STORAGE_KEY = 'playstash:userscript:storage:v1';

function clone<T>(value: T): T {
  return value === undefined ? value : structuredClone(value);
}

function readStore(): Record<string, unknown> {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return {};
    const parsed: unknown = JSON.parse(raw);
    return parsed && typeof parsed === 'object' && !Array.isArray(parsed)
      ? (parsed as Record<string, unknown>)
      : {};
  } catch {
    return {};
  }
}

let store = readStore();
const listeners = new Set<StorageListener>();

function emit(changes: Record<string, StorageChange>): void {
  if (Object.keys(changes).length === 0) return;
  queueMicrotask(() => {
    for (const listener of listeners) listener(changes, 'local');
  });
}

window.addEventListener('storage', (event) => {
  if (event.key !== STORAGE_KEY) return;
  const next = readStore();
  const keys = new Set([...Object.keys(store), ...Object.keys(next)]);
  const changes: Record<string, StorageChange> = {};
  for (const key of keys) {
    const oldValue = store[key];
    const newValue = next[key];
    if (JSON.stringify(oldValue) !== JSON.stringify(newValue)) {
      changes[key] = { oldValue: clone(oldValue), newValue: clone(newValue) };
    }
  }
  store = next;
  emit(changes);
});

async function getItems(keys?: unknown): Promise<Record<string, unknown>> {
  if (typeof keys === 'string') {
    return keys in store ? { [keys]: clone(store[keys]) } : {};
  }
  if (Array.isArray(keys)) {
    return Object.fromEntries(keys.filter((key) => key in store).map((key) => [key, clone(store[key])]));
  }
  if (keys && typeof keys === 'object') {
    const defaults = keys as Record<string, unknown>;
    return Object.fromEntries(
      Object.entries(defaults).map(([key, fallback]) => [key, key in store ? clone(store[key]) : clone(fallback)]),
    );
  }
  return clone(store);
}

async function setItems(items: Record<string, unknown>): Promise<void> {
  const previous = store;
  const next = { ...store, ...clone(items) };
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  } catch {
    store = previous;
    throw new Error('Storage is full. Remove a playlist or clear extension data and try again.');
  }
  const changes: Record<string, StorageChange> = {};
  for (const [key, value] of Object.entries(items)) {
    changes[key] = { oldValue: clone(previous[key]), newValue: clone(next[key]) };
  }
  store = next;
  emit(changes);
}

function isRequest(value: unknown): value is BackgroundRequest {
  if (!value || typeof value !== 'object') return false;
  const candidate = value as { type?: unknown; input?: unknown; playlistId?: unknown };
  if (candidate.type === MESSAGE_OPEN_LIBRARY) {
    return candidate.playlistId === undefined || typeof candidate.playlistId === 'string';
  }
  return (
    (candidate.type === MESSAGE_RESOLVE_VIDEO || candidate.type === MESSAGE_IMPORT_PLAYLIST) &&
    typeof candidate.input === 'string'
  );
}

async function handleRequest(request: BackgroundRequest): Promise<unknown> {
  switch (request.type) {
    case MESSAGE_RESOLVE_VIDEO:
      return resolveVideo(request.input);
    case MESSAGE_IMPORT_PLAYLIST:
      return importPlaylist(request.input);
    case MESSAGE_OPEN_LIBRARY: {
      const base = `${window.location.origin}/playstash`;
      const url = request.playlistId ? `${base}?playlist=${encodeURIComponent(request.playlistId)}` : base;
      window.open(url, '_blank', 'noopener,noreferrer');
      return { opened: true };
    }
    default:
      throw new Error('Unknown request.');
  }
}

async function sendMessage(message: unknown): Promise<BackgroundResponse<unknown>> {
  try {
    if (!isRequest(message)) throw new Error('Unknown request.');
    return { ok: true, data: await handleRequest(message) };
  } catch (error) {
    return {
      ok: false,
      error: error instanceof Error ? error.message : 'Something went wrong.',
    };
  }
}

const browserShim = {
  storage: {
    local: {
      get: getItems,
      set: setItems,
    },
    onChanged: {
      addListener: (listener: StorageListener) => listeners.add(listener),
      removeListener: (listener: StorageListener) => listeners.delete(listener),
    },
  },
  runtime: {
    getURL: (path: string) => {
      if (path.includes('library.html')) return `${window.location.origin}/playstash`;
      return `${window.location.origin}/${path.replace(/^\/+/, '')}`;
    },
    sendMessage,
    onMessage: {
      addListener: () => undefined,
      removeListener: () => undefined,
    },
  },
  tabs: {
    create: async ({ url }: { url: string }) => {
      window.open(url, '_blank', 'noopener,noreferrer');
      return {};
    },
    query: async () => [],
  },
};

export const browser = browserShim as unknown as typeof import('wxt/browser').browser;
