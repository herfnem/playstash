import { browser } from 'wxt/browser';
import { isAccentId, nextAccent } from './accents';
import { dedupeVideos, LIMITS, sanitizeLibrary, sanitizePlaylist, sanitizeVideo } from './schema';
import type { ImportedPlaylist, Library, Playlist, Video } from './types';

export const STORAGE_KEY = 'playstash:library:v1';

export async function loadLibrary(): Promise<Library> {
  const stored = await browser.storage.local.get(STORAGE_KEY);
  return sanitizeLibrary(stored[STORAGE_KEY]);
}

export async function saveLibrary(library: Library): Promise<void> {
  await browser.storage.local.set({ [STORAGE_KEY]: library });
}

export function onLibraryChange(callback: (library: Library) => void): () => void {
  const listener: Parameters<typeof browser.storage.onChanged.addListener>[0] = (changes, areaName) => {
    if (areaName !== 'local' || !(STORAGE_KEY in changes)) return;
    callback(sanitizeLibrary(changes[STORAGE_KEY]?.newValue));
  };
  browser.storage.onChanged.addListener(listener);
  return () => browser.storage.onChanged.removeListener(listener);
}

let writeChain: Promise<void> = Promise.resolve();

export function mutateLibrary<T>(mutation: (draft: Library) => T | Promise<T>): Promise<T> {
  const run = async () => {
    const current = await loadLibrary();
    const draft = structuredClone(current);
    const result = await mutation(draft);
    await saveLibrary(draft);
    return result;
  };
  const next = writeChain.then(run, run);
  writeChain = next.then(
    () => undefined,
    () => undefined,
  );
  return next;
}

function cleanTitle(value: string): string {
  return value.replace(/\s+/g, ' ').trim().slice(0, LIMITS.title);
}

function findPlaylist(library: Library, playlistId: string): Playlist {
  const playlist = library.playlists.find((item) => item.id === playlistId);
  if (!playlist) throw new Error('That playlist no longer exists.');
  return playlist;
}

export async function createPlaylist(input: {
  title: string;
  description?: string;
  accent?: Playlist['accent'];
  videos?: readonly unknown[];
  sourceUrl?: string;
}): Promise<Playlist> {
  const title = cleanTitle(input.title);
  if (!title) throw new Error('Give your playlist a name.');

  return mutateLibrary((draft) => {
    const now = Date.now();
    const playlist: Playlist = {
      id: crypto.randomUUID(),
      title,
      description: (input.description ?? '').trim().slice(0, LIMITS.description),
      accent: input.accent && isAccentId(input.accent) ? input.accent : nextAccent(draft.playlists),
      videos: dedupeVideos(input.videos ?? []),
      createdAt: now,
      updatedAt: now,
      ...(input.sourceUrl ? { sourceUrl: input.sourceUrl } : {}),
    };
    draft.playlists.push(playlist);
    return playlist;
  });
}

export async function updatePlaylist(
  playlistId: string,
  patch: { title?: string; description?: string; accent?: Playlist['accent'] },
): Promise<Playlist> {
  if (patch.title !== undefined && !cleanTitle(patch.title)) {
    throw new Error('Give your playlist a name.');
  }

  return mutateLibrary((draft) => {
    const playlist = findPlaylist(draft, playlistId);
    if (patch.title !== undefined) playlist.title = cleanTitle(patch.title);
    if (patch.description !== undefined) playlist.description = patch.description.trim().slice(0, LIMITS.description);
    if (patch.accent !== undefined && isAccentId(patch.accent)) playlist.accent = patch.accent;
    playlist.updatedAt = Date.now();
    return playlist;
  });
}

export async function deletePlaylist(playlistId: string): Promise<void> {
  await mutateLibrary((draft) => {
    const index = draft.playlists.findIndex((playlist) => playlist.id === playlistId);
    if (index >= 0) draft.playlists.splice(index, 1);
  });
}

export async function addVideo(playlistId: string, video: Video): Promise<'added' | 'exists'> {
  const clean = sanitizeVideo(video);
  if (!clean) throw new Error("That doesn't look like a valid YouTube video.");

  return mutateLibrary((draft) => {
    const playlist = findPlaylist(draft, playlistId);
    if (playlist.videos.some((item) => item.videoId === clean.videoId)) return 'exists';
    if (playlist.videos.length >= LIMITS.videosPerPlaylist) {
      throw new Error(`A playlist can hold up to ${LIMITS.videosPerPlaylist} videos.`);
    }
    playlist.videos.push(clean);
    playlist.updatedAt = Date.now();
    return 'added';
  });
}

export async function removeVideo(
  playlistId: string,
  videoId: string,
): Promise<{ video: Video; index: number } | null> {
  return mutateLibrary((draft) => {
    const playlist = draft.playlists.find((item) => item.id === playlistId);
    if (!playlist) return null;
    const index = playlist.videos.findIndex((video) => video.videoId === videoId);
    if (index < 0) return null;
    const [video] = playlist.videos.splice(index, 1);
    playlist.updatedAt = Date.now();
    return { video, index };
  });
}

export async function restoreVideo(playlistId: string, video: Video, index: number): Promise<void> {
  await mutateLibrary((draft) => {
    const playlist = draft.playlists.find((item) => item.id === playlistId);
    if (!playlist || playlist.videos.some((item) => item.videoId === video.videoId)) return;
    if (playlist.videos.length >= LIMITS.videosPerPlaylist) return;
    playlist.videos.splice(Math.min(Math.max(index, 0), playlist.videos.length), 0, video);
    playlist.updatedAt = Date.now();
  });
}

export async function moveVideo(playlistId: string, from: number, to: number): Promise<void> {
  await mutateLibrary((draft) => {
    const playlist = findPlaylist(draft, playlistId);
    if (from === to || from < 0 || to < 0 || from >= playlist.videos.length || to >= playlist.videos.length) return;
    const [video] = playlist.videos.splice(from, 1);
    playlist.videos.splice(to, 0, video);
    playlist.updatedAt = Date.now();
  });
}

export async function importPlaylist(data: ImportedPlaylist): Promise<Playlist> {
  return createPlaylist({
    title: data.title || 'Imported playlist',
    description: data.description,
    videos: data.videos,
    sourceUrl: data.sourceUrl,
  });
}

export async function restoreBackup(playlists: readonly Playlist[]): Promise<Playlist[]> {
  return mutateLibrary((draft) => {
    const existingIds = new Set(draft.playlists.map((playlist) => playlist.id));
    const added: Playlist[] = [];
    for (const raw of playlists) {
      if (draft.playlists.length >= LIMITS.playlists) break;
      const playlist = sanitizePlaylist(raw, { regenerateId: true });
      if (!playlist) continue;
      while (existingIds.has(playlist.id)) playlist.id = crypto.randomUUID();
      existingIds.add(playlist.id);
      draft.playlists.push(playlist);
      added.push(playlist);
    }
    return added;
  });
}
