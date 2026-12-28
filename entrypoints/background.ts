import { browser } from 'wxt/browser';
import { defineBackground } from 'wxt/utils/define-background';
import { Innertube, Log } from 'youtubei.js/web';
import {
  MESSAGE_IMPORT_PLAYLIST,
  MESSAGE_OPEN_LIBRARY,
  MESSAGE_RESOLVE_VIDEO,
  type BackgroundRequest,
  type BackgroundResponse,
} from '../lib/messages';
import type { ImportedPlaylist, Video } from '../lib/types';
import {
  extractHtmlTitle,
  looksLikePlaylistLink,
  MAX_IMPORT_VIDEOS,
  normalizePlaylistItem,
  parseItemCount,
  parsePlaylistId,
  parseVideoId,
  readYoutubeText,
} from '../lib/youtube';

Log.setLevel(Log.Level.NONE);

const REQUEST_TIMEOUT_MS = 15_000;
const IMPORT_TIMEOUT_MS = 25_000;

let clientPromise: Promise<Innertube> | null = null;

function getClient(): Promise<Innertube> {
  if (!clientPromise) {
    clientPromise = Innertube.create({
      retrieve_player: false,
      generate_session_locally: false,
      lang: 'en',
      location: 'US',
      // youtubei.js keeps an unbound fetch reference that throws in service workers.
      fetch: (input, init) => globalThis.fetch(input, init),
    }).catch((error) => {
      clientPromise = null;
      throw error;
    });
  }
  return clientPromise;
}

function withTimeout<T>(promise: Promise<T>, ms: number, label: string): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error(`${label} timed out`)), ms);
    promise.then(
      (value) => {
        clearTimeout(timer);
        resolve(value);
      },
      (error) => {
        clearTimeout(timer);
        reject(error);
      },
    );
  });
}

function friendlyError(error: unknown, fallback: string): string {
  const message = error instanceof Error ? error.message : '';
  if (/timed out/i.test(message)) return 'YouTube took too long to answer. Try again.';
  if (/failed to fetch|network|load failed/i.test(message)) {
    return "Couldn't reach YouTube. Check your connection and try again.";
  }
  return fallback;
}

async function resolveVideo(input: string): Promise<Video> {
  const videoId = parseVideoId(input);
  if (!videoId) {
    if (looksLikePlaylistLink(input)) {
      throw new Error("That's a playlist link. Use Import playlist in the library instead.");
    }
    throw new Error("That doesn't look like a YouTube video link or ID.");
  }

  try {
    const client = await getClient();
    const info = await withTimeout(client.getBasicInfo(videoId), REQUEST_TIMEOUT_MS, 'Video lookup');
    const basic = info.basic_info;
    const title = readYoutubeText(basic.title) || 'Untitled video';
    const channel = readYoutubeText(basic.author) || 'YouTube';
    const duration =
      typeof basic.duration === 'number' && Number.isFinite(basic.duration) && basic.duration > 0
        ? Math.round(basic.duration)
        : undefined;
    return { videoId, title, channel, ...(duration ? { duration } : {}) };
  } catch {
    try {
      const response = await fetch(
        `https://www.youtube.com/oembed?url=${encodeURIComponent(`https://www.youtube.com/watch?v=${videoId}`)}&format=json`,
        { credentials: 'omit' },
      );
      if (!response.ok) throw new Error(`oEmbed returned ${response.status}`);
      const data = (await response.json()) as { title?: unknown; author_name?: unknown };
      const title = readYoutubeText(data.title);
      if (!title) throw new Error('Missing title');
      return { videoId, title, channel: readYoutubeText(data.author_name) || 'YouTube' };
    } catch {
      throw new Error("Couldn't load that video. It may be private, removed, or age-restricted.");
    }
  }
}

async function fetchPlaylistPageTitle(playlistId: string): Promise<string> {
  try {
    const response = await withTimeout(
      fetch(`https://www.youtube.com/playlist?list=${encodeURIComponent(playlistId)}&hl=en`, { credentials: 'omit' }),
      REQUEST_TIMEOUT_MS,
      'Playlist title lookup',
    );
    if (!response.ok) return '';
    const title = extractHtmlTitle(await response.text());
    return title === 'YouTube' ? '' : title;
  } catch {
    return '';
  }
}

async function importPlaylist(input: string): Promise<ImportedPlaylist> {
  const playlistId = parsePlaylistId(input);
  if (!playlistId) {
    if (parseVideoId(input)) {
      throw new Error("That's a video link. Close this and use Add video instead.");
    }
    throw new Error("That doesn't look like a YouTube playlist link or ID.");
  }

  try {
    const client = await getClient();
    let page = await withTimeout(client.getPlaylist(playlistId), IMPORT_TIMEOUT_MS, 'Playlist import');
    const info = page.info;

    const videos: Video[] = [];
    const seen = new Set<string>();
    const absorb = (items: unknown) => {
      if (!items || typeof (items as Iterable<unknown>)[Symbol.iterator] !== 'function') return;
      for (const item of items as Iterable<unknown>) {
        if (videos.length >= MAX_IMPORT_VIDEOS) break;
        const video = normalizePlaylistItem(item);
        if (!video || seen.has(video.videoId)) continue;
        seen.add(video.videoId);
        videos.push(video);
      }
    };

    absorb(page.items);

    let pages = 0;
    while (videos.length < MAX_IMPORT_VIDEOS && page.has_continuation && pages < 40) {
      page = await withTimeout(page.getContinuation(), IMPORT_TIMEOUT_MS, 'Playlist import');
      absorb(page.items);
      pages += 1;
    }

    const totalCount = parseItemCount(info.total_items) ?? videos.length;
    if (videos.length === 0 && totalCount > 0) {
      throw new Error('No readable videos');
    }
    const truncated = videos.length >= MAX_IMPORT_VIDEOS && (page.has_continuation || totalCount > videos.length);
    const metadataTitle = readYoutubeText(info.title);
    const title = metadataTitle || (await fetchPlaylistPageTitle(playlistId));

    return {
      title: title || 'Imported playlist',
      description: readYoutubeText(info.description),
      sourceUrl: `https://www.youtube.com/playlist?list=${playlistId}`,
      videos,
      totalCount: Math.max(totalCount, videos.length),
      truncated,
    };
  } catch (error) {
    console.warn('[Playstash] Playlist import failed:', error);
    throw new Error(friendlyError(error, "Couldn't load that playlist. Make sure it's public and the link is correct."));
  }
}

async function handleRequest(request: BackgroundRequest): Promise<unknown> {
  switch (request.type) {
    case MESSAGE_RESOLVE_VIDEO:
      return resolveVideo(request.input);
    case MESSAGE_IMPORT_PLAYLIST:
      return importPlaylist(request.input);
    case MESSAGE_OPEN_LIBRARY: {
      const base = browser.runtime.getURL('/library.html');
      const url = request.playlistId ? `${base}?playlist=${encodeURIComponent(request.playlistId)}` : base;
      await browser.tabs.create({ url });
      return { opened: true };
    }
    default:
      throw new Error('Unknown request.');
  }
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

export default defineBackground(() => {
  if (import.meta.env.FIREFOX) {
    // Firefox has no modifyHeaders in DNR; strip the extension Origin so InnerTube accepts requests.
    browser.webRequest.onBeforeSendHeaders.addListener(
      (details) => ({
        requestHeaders: (details.requestHeaders ?? []).filter((header) => header.name.toLowerCase() !== 'origin'),
      }),
      { urls: ['https://www.youtube.com/youtubei/*'] },
      ['blocking', 'requestHeaders'],
    );
  }

  browser.runtime.onMessage.addListener((message, _sender, sendResponse) => {
    if (!isRequest(message)) return false;

    handleRequest(message).then(
      (data) => sendResponse({ ok: true, data } satisfies BackgroundResponse<unknown>),
      (error: unknown) =>
        sendResponse({
          ok: false,
          error: error instanceof Error ? error.message : 'Something went wrong.',
        } satisfies BackgroundResponse<unknown>),
    );
    return true;
  });
});
