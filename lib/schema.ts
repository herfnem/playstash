import { isAccentId, type AccentId } from './accents';
import type { Library, Playlist, Video } from './types';

export const LIMITS = {
  playlists: 500,
  videosPerPlaylist: 2000,
  title: 120,
  description: 500,
  channel: 120,
  videoTitle: 300,
} as const;

const VIDEO_ID_RE = /^[A-Za-z0-9_-]{11}$/;
const HTTP_URL_RE = /^https?:\/\//i;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function cleanText(value: unknown, maxLength: number): string {
  if (typeof value !== 'string') return '';
  return value.replace(/\s+/g, ' ').trim().slice(0, maxLength);
}

function cleanDescription(value: unknown): string {
  if (typeof value !== 'string') return '';
  return value.replace(/\r\n/g, '\n').trim().slice(0, LIMITS.description);
}

function timestamp(value: unknown, fallback: number): number {
  return typeof value === 'number' && Number.isFinite(value) && value > 0 ? value : fallback;
}

export function sanitizeVideo(raw: unknown): Video | null {
  if (!isRecord(raw)) return null;
  const videoId = typeof raw.videoId === 'string' ? raw.videoId.trim() : '';
  if (!VIDEO_ID_RE.test(videoId)) return null;

  const duration =
    typeof raw.duration === 'number' && Number.isFinite(raw.duration) && raw.duration > 0
      ? Math.round(raw.duration)
      : undefined;
  const addedAt =
    typeof raw.addedAt === 'number' && Number.isFinite(raw.addedAt) && raw.addedAt > 0 ? Math.round(raw.addedAt) : undefined;

  return {
    videoId,
    title: cleanText(raw.title, LIMITS.videoTitle) || 'Untitled video',
    channel: cleanText(raw.channel, LIMITS.channel) || 'YouTube',
    ...(duration ? { duration } : {}),
    ...(addedAt ? { addedAt } : {}),
  };
}

export function dedupeVideos(rawVideos: readonly unknown[]): Video[] {
  const videos: Video[] = [];
  const seen = new Set<string>();
  for (const raw of rawVideos) {
    if (videos.length >= LIMITS.videosPerPlaylist) break;
    const video = sanitizeVideo(raw);
    if (!video || seen.has(video.videoId)) continue;
    seen.add(video.videoId);
    videos.push(video);
  }
  return videos;
}

export function mergeVideos(
  existing: readonly Video[],
  incoming: readonly unknown[],
  limit: number = LIMITS.videosPerPlaylist,
): { videos: Video[]; added: number; duplicates: number; full: number } {
  const videos = existing.slice();
  const seen = new Set(videos.map((video) => video.videoId));
  let added = 0;
  let duplicates = 0;
  let full = 0;
  for (const raw of incoming) {
    const video = sanitizeVideo(raw);
    if (!video) continue;
    if (seen.has(video.videoId)) {
      duplicates += 1;
      continue;
    }
    if (videos.length >= limit) {
      full += 1;
      continue;
    }
    seen.add(video.videoId);
    videos.push(video);
    added += 1;
  }
  return { videos, added, duplicates, full };
}

export function sanitizePlaylist(
  raw: unknown,
  options: { regenerateId?: boolean; now?: number } = {},
): Playlist | null {
  if (!isRecord(raw)) return null;

  const title = cleanText(raw.title, LIMITS.title);
  if (!title) return null;

  const now = options.now ?? Date.now();
  const createdAt = timestamp(raw.createdAt, now);
  const updatedAt = Math.max(createdAt, timestamp(raw.updatedAt, createdAt));
  const accent: AccentId = isAccentId(raw.accent) ? raw.accent : 'coral';

  let id =
    typeof raw.id === 'string' && raw.id.trim().length > 0 && raw.id.length <= 100
      ? raw.id.trim()
      : crypto.randomUUID();
  if (options.regenerateId) id = crypto.randomUUID();

  const sourceUrl =
    typeof raw.sourceUrl === 'string' && HTTP_URL_RE.test(raw.sourceUrl) && raw.sourceUrl.length <= 500
      ? raw.sourceUrl
      : undefined;

  const videos = dedupeVideos(Array.isArray(raw.videos) ? raw.videos : []).map((video) =>
    video.addedAt ? video : { ...video, addedAt: createdAt },
  );
  let preSortOrder: string[] | undefined;
  if (Array.isArray(raw.preSortOrder)) {
    const ids = raw.preSortOrder.filter((id): id is string => typeof id === 'string');
    const videoIds = new Set(videos.map((video) => video.videoId));
    if (
      ids.length > 0 &&
      ids.length === videos.length &&
      new Set(ids).size === ids.length &&
      ids.every((id) => videoIds.has(id))
    ) {
      preSortOrder = ids;
    }
  }

  return {
    id,
    title,
    description: cleanDescription(raw.description),
    accent,
    videos,
    ...(preSortOrder ? { preSortOrder } : {}),
    createdAt,
    updatedAt,
    ...(sourceUrl ? { sourceUrl } : {}),
  };
}

export function sanitizeLibrary(raw: unknown): Library {
  if (!isRecord(raw) || !Array.isArray(raw.playlists)) return { playlists: [] };

  const playlists: Playlist[] = [];
  const ids = new Set<string>();
  for (const item of raw.playlists.slice(0, LIMITS.playlists)) {
    const playlist = sanitizePlaylist(item);
    if (!playlist) continue;
    if (ids.has(playlist.id)) playlist.id = crypto.randomUUID();
    ids.add(playlist.id);
    playlists.push(playlist);
  }
  return { playlists };
}
