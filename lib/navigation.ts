import { browser } from 'wxt/browser';
import { watchUrl } from './youtube';

export function libraryUrl(playlistId?: string): string {
  const base = browser.runtime.getURL('/library.html');
  return playlistId ? `${base}?playlist=${encodeURIComponent(playlistId)}` : base;
}

export function openLibrary(playlistId?: string): Promise<unknown> {
  return browser.tabs.create({ url: libraryUrl(playlistId) });
}

export function openWatch(videoId: string): Promise<unknown> {
  return browser.tabs.create({ url: watchUrl(videoId) });
}

export function openExternal(url: string): Promise<unknown> {
  return browser.tabs.create({ url });
}
