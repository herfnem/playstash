import { browser } from 'wxt/browser';
import type { ImportedPlaylist, Video } from './types';

export const MESSAGE_RESOLVE_VIDEO = 'playstash:resolve-video';
export const MESSAGE_IMPORT_PLAYLIST = 'playstash:import-playlist';
export const MESSAGE_OPEN_LIBRARY = 'playstash:open-library';

export type BackgroundRequest =
  | { type: typeof MESSAGE_RESOLVE_VIDEO; input: string }
  | { type: typeof MESSAGE_IMPORT_PLAYLIST; input: string }
  | { type: typeof MESSAGE_OPEN_LIBRARY; playlistId?: string };

export type BackgroundResponse<T> = { ok: true; data: T } | { ok: false; error: string };

export async function requestBackground<T>(request: BackgroundRequest): Promise<T> {
  let response: BackgroundResponse<T> | undefined;
  try {
    response = (await browser.runtime.sendMessage(request)) as BackgroundResponse<T> | undefined;
  } catch {
    throw new Error('The extension background is not responding. Reload the extension and try again.');
  }
  if (!response) throw new Error('The extension background did not reply. Reload the extension and try again.');
  if (!response.ok) throw new Error(response.error);
  return response.data;
}

export function resolveVideo(input: string): Promise<Video> {
  return requestBackground<Video>({ type: MESSAGE_RESOLVE_VIDEO, input });
}

export function importPlaylistFromYouTube(input: string): Promise<ImportedPlaylist> {
  return requestBackground<ImportedPlaylist>({ type: MESSAGE_IMPORT_PLAYLIST, input });
}

export function openLibraryTab(playlistId?: string): Promise<void> {
  return requestBackground<{ opened: boolean }>({
    type: MESSAGE_OPEN_LIBRARY,
    ...(playlistId ? { playlistId } : {}),
  }).then(() => undefined);
}
