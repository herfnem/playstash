import type { Video } from './types';

export const MAX_QUEUE_SIZE = 50;
export const MAX_IMPORT_VIDEOS = 2000;

const VIDEO_ID_RE = /^[A-Za-z0-9_-]{11}$/;
const PLAYLIST_ID_RE = /^[A-Za-z0-9_-]{10,}$/;
const SCHEME_RE = /^[a-z][a-z0-9+.-]*:\/\//i;

function toUrl(raw: string): URL | null {
  try {
    return new URL(SCHEME_RE.test(raw) ? raw : `https://${raw}`);
  } catch {
    return null;
  }
}

function youtubeHost(url: URL): string | null {
  const host = url.hostname.toLowerCase().replace(/^www\./, '');
  if (host === 'youtube.com' || host === 'm.youtube.com' || host === 'music.youtube.com' || host === 'youtube-nocookie.com') {
    return 'youtube';
  }
  if (host === 'youtu.be') return 'short';
  return null;
}

export function parseVideoId(input: string): string | null {
  const raw = input.trim();
  if (!raw) return null;
  if (VIDEO_ID_RE.test(raw)) return raw;

  const url = toUrl(raw);
  if (!url) return null;
  const host = youtubeHost(url);

  if (host === 'short') {
    const id = url.pathname.split('/').filter(Boolean)[0] ?? '';
    return VIDEO_ID_RE.test(id) ? id : null;
  }
  if (host !== 'youtube') return null;

  const parts = url.pathname.split('/').filter(Boolean);
  let id: string | null = null;
  if (parts.length === 0 || parts[0] === 'watch') {
    id = url.searchParams.get('v');
  } else if (['shorts', 'embed', 'live', 'v'].includes(parts[0])) {
    id = parts[1] ?? null;
  }
  return id && VIDEO_ID_RE.test(id) ? id : null;
}

export function parsePlaylistId(input: string): string | null {
  const raw = input.trim();
  if (!raw) return null;
  if (!raw.includes('/') && !raw.includes('.') && PLAYLIST_ID_RE.test(raw)) {
    return raw === 'WL' ? null : raw;
  }

  const url = toUrl(raw);
  if (!url || youtubeHost(url) !== 'youtube') return null;

  const list = url.searchParams.get('list');
  if (list && PLAYLIST_ID_RE.test(list) && list !== 'WL') return list;

  const parts = url.pathname.split('/').filter(Boolean);
  if (parts[0] === 'playlist' && parts[1] && PLAYLIST_ID_RE.test(parts[1])) return parts[1];
  return null;
}

export type YouTubeContext =
  | { kind: 'video'; videoId: string; playlistId: string | null }
  | { kind: 'playlist'; playlistId: string }
  | { kind: 'other' };

export function parseYouTubeContext(input: string): YouTubeContext {
  const url = toUrl(input.trim());
  if (!url || youtubeHost(url) !== 'youtube') return { kind: 'other' };

  const videoId = parseVideoId(url.href);
  if (videoId) {
    const list = url.searchParams.get('list');
    const playlistId = list && PLAYLIST_ID_RE.test(list) && list !== 'WL' ? list : null;
    return { kind: 'video', videoId, playlistId };
  }

  const parts = url.pathname.split('/').filter(Boolean);
  if (parts[0] === 'playlist') {
    const list = url.searchParams.get('list');
    if (list && PLAYLIST_ID_RE.test(list) && list !== 'WL') return { kind: 'playlist', playlistId: list };
  }
  return { kind: 'other' };
}

function decodeHtmlEntities(value: string): string {
  const named: Record<string, string> = { amp: '&', quot: '"', apos: "'", lt: '<', gt: '>', nbsp: ' ' };
  return value.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (match, entity: string) => {
    if (entity[0] === '#') {
      const hex = entity[1]?.toLowerCase() === 'x';
      const code = Number.parseInt(entity.slice(hex ? 2 : 1), hex ? 16 : 10);
      return Number.isFinite(code) && code > 0 && code <= 0x10ffff ? String.fromCodePoint(code) : match;
    }
    return named[entity.toLowerCase()] ?? match;
  });
}

export function extractHtmlTitle(html: string): string {
  const metaPatterns = [
    /<meta[^>]+(?:property|name)=["'](?:og:title|title)["'][^>]+content=["']([^"']+)["']/i,
    /<meta[^>]+content=["']([^"']+)["'][^>]+(?:property|name)=["'](?:og:title|title)["']/i,
  ];
  for (const pattern of metaPatterns) {
    const match = html.match(pattern);
    if (match?.[1]) return decodeHtmlEntities(match[1]).replace(/\s+/g, ' ').trim();
  }
  const title = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i)?.[1];
  if (!title) return '';
  return decodeHtmlEntities(title)
    .replace(/\s+/g, ' ')
    .replace(/\s*[-–—]\s*YouTube\s*$/i, '')
    .trim();
}

export function thumbnailUrl(videoId: string): string {
  return `https://i.ytimg.com/vi/${videoId}/mqdefault.jpg`;
}

export function watchUrl(videoId: string): string {
  return `https://www.youtube.com/watch?v=${videoId}`;
}

export function buildQueueUrl(
  videoIds: readonly string[],
  options: { shuffle?: boolean; random?: () => number } = {},
): string | null {
  const valid = videoIds.filter((id) => VIDEO_ID_RE.test(id));
  if (valid.length === 0) return null;

  let ids = valid.slice();
  if (options.shuffle) {
    const random = options.random ?? Math.random;
    for (let i = ids.length - 1; i > 0; i--) {
      const j = Math.floor(random() * (i + 1));
      [ids[i], ids[j]] = [ids[j], ids[i]];
    }
  }
  ids = ids.slice(0, MAX_QUEUE_SIZE);
  return `https://www.youtube.com/watch_videos?video_ids=${ids.join(',')}`;
}

export function readYoutubeText(value: unknown): string {
  if (typeof value === 'string') return value.replace(/\s+/g, ' ').trim();
  if (!value || typeof value !== 'object') return '';

  const record = value as { text?: unknown; toString?: () => string };
  if (typeof record.text === 'string') return record.text.replace(/\s+/g, ' ').trim();
  if (typeof record.toString === 'function') {
    const text = record.toString();
    if (typeof text === 'string' && text !== '[object Object]') return text.replace(/\s+/g, ' ').trim();
  }
  return '';
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

export function normalizePlaylistItem(item: unknown): Video | null {
  if (!isRecord(item)) return null;

  const rawId = item.content_id ?? item.id ?? item.entity_id;
  if (typeof rawId !== 'string' || !VIDEO_ID_RE.test(rawId)) return null;

  const metadata = isRecord(item.metadata) ? item.metadata : null;
  const title =
    readYoutubeText(metadata?.title) ||
    readYoutubeText(item.title) ||
    readYoutubeText(isRecord(item.overlay_metadata) ? item.overlay_metadata.primary_text : null) ||
    'Untitled video';

  let channel = '';
  const contentMetadata = metadata && isRecord(metadata.metadata) ? metadata.metadata : null;
  const rows = Array.isArray(contentMetadata?.metadata_rows) ? contentMetadata.metadata_rows : [];
  const firstRow = isRecord(rows[0]) ? rows[0] : null;
  const parts = Array.isArray(firstRow?.metadata_parts) ? firstRow.metadata_parts : [];
  const firstPart = isRecord(parts[0]) ? parts[0] : null;
  channel = readYoutubeText(firstPart?.text);
  if (!channel && isRecord(item.author)) channel = readYoutubeText(item.author.name);
  if (!channel) channel = 'YouTube';

  let duration: number | undefined;
  if (isRecord(item.duration) && typeof item.duration.seconds === 'number' && Number.isFinite(item.duration.seconds)) {
    duration = Math.round(item.duration.seconds);
  }
  if ((!duration || duration <= 0) && isRecord(item.duration) && typeof item.duration.text === 'string') {
    duration = parseClock(item.duration.text);
  }

  return {
    videoId: rawId,
    title: title.slice(0, 300),
    channel: channel.slice(0, 120),
    ...(duration && duration > 0 ? { duration } : {}),
  };
}

function parseClock(text: string): number | undefined {
  const parts = text.split(':').map(Number);
  if (parts.length < 2 || parts.some((part) => !Number.isFinite(part))) return undefined;
  return parts.reduce((total, part) => total * 60 + part, 0);
}

export function parseItemCount(value: unknown): number | null {
  if (typeof value === 'number' && Number.isFinite(value)) return value;
  if (typeof value !== 'string') return null;
  const match = value.replace(/,/g, '').match(/\d+/);
  return match ? Number(match[0]) : null;
}

export function looksLikePlaylistLink(input: string): boolean {
  return parsePlaylistId(input) !== null && parseVideoId(input) === null;
}
