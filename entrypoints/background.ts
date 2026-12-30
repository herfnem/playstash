import { browser } from 'wxt/browser';
import { defineBackground } from 'wxt/utils/define-background';
import {
  MESSAGE_IMPORT_PLAYLIST,
  MESSAGE_OPEN_LIBRARY,
  MESSAGE_RESOLVE_VIDEO,
  type BackgroundRequest,
  type BackgroundResponse,
} from '../lib/messages';
import { importPlaylist, resolveVideo } from '../lib/youtube-service';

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
