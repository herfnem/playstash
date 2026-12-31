import {
  ArrowDown,
  ArrowUpRight,
  CaretDown,
  CheckCircle,
  FilmSlate,
  LockSimple,
  Play,
  Playlist as PlaylistIcon,
  Plus,
  Shuffle,
  SquaresFour,
  X,
} from '@phosphor-icons/react';
import { browser } from 'wxt/browser';
import { useCallback, useEffect, useRef, useState } from 'react';
import { LogoMark } from '../../components/logo';
import { PlaylistCover } from '../../components/playlist-cover';
import { PlayerToolsToggle } from '../../components/player-tools-toggle';
import { NewPlaylistInlineForm, PlaylistSaveList, VideoPreviewCard } from '../../components/save-controls';
import { ThemeToggle } from '../../components/theme-toggle';
import { ToastProvider, useToast } from '../../components/toast';
import { Button, FormError, Spinner } from '../../components/ui';
import { cx, errorMessage, shadowRootOf } from '../../lib/cx';
import { PlayerTab } from './player-panel';
import { formatRelativeTime, formatTotalDuration, pluralize, stripYoutubeSuffix } from '../../lib/format';
import {
  addVideo,
  importPlaylist as saveImportedPlaylist,
  removeVideo,
} from '../../lib/library';
import { importPlaylistFromYouTube, openLibraryTab, resolveVideo } from '../../lib/messages';
import { THEME_STORAGE_KEY, type Theme } from '../../lib/theme';
import { useLibrary } from '../../lib/use-library';
import { usePlayerToolsEnabled } from '../../lib/use-player-tools-enabled';
import type { ImportedPlaylist, Playlist, Video } from '../../lib/types';
import {
  buildQueueUrl,
  MAX_QUEUE_SIZE,
  parseVideoId,
  parseYouTubeContext,
  thumbnailUrl,
  watchUrl,
  type YouTubeContext,
} from '../../lib/youtube';

export const PANEL_OPEN_EVENT = 'playstash:open-panel';
const SAVE_PREVIEW_LIMIT = 8;

const videoCache = new Map<string, Video>();

function pageFallbackVideo(videoId: string): Video {
  if (parseVideoId(location.href) !== videoId) return { videoId, title: 'YouTube video', channel: 'YouTube' };
  const titleEl = document.querySelector(
    'ytd-watch-metadata h1 yt-formatted-string, ytd-watch-metadata h1, ytd-video-primary-info-renderer h1',
  );
  const channelEl = document.querySelector(
    'ytd-watch-metadata #owner #channel-name a, ytd-video-owner-renderer #channel-name a, #owner #channel-name yt-formatted-string a',
  );
  const title = titleEl?.textContent?.trim() || stripYoutubeSuffix(document.title) || 'YouTube video';
  const channel = channelEl?.textContent?.trim() || 'YouTube';
  return { videoId, title: title.slice(0, 300), channel: channel.slice(0, 120) };
}

function pagePlaylistTitle(): string {
  const meta = document.querySelector<HTMLMetaElement>('meta[property="og:title"], meta[name="title"]')?.content?.trim();
  if (meta && meta !== 'YouTube') return meta;
  const fromDocumentTitle = stripYoutubeSuffix(document.title);
  return fromDocumentTitle && fromDocumentTitle !== 'YouTube' ? fromDocumentTitle : '';
}

function playlistSourceUrl(playlistId: string): string {
  return `https://www.youtube.com/playlist?list=${playlistId}`;
}

function openYouTubeTab(url: string): void {
  window.open(url, '_blank', 'noopener,noreferrer');
}

function usePanelTheme(initialTheme: Theme) {
  const [theme, setTheme] = useState<Theme>(initialTheme);

  useEffect(() => {
    const listener: Parameters<typeof browser.storage.onChanged.addListener>[0] = (changes, areaName) => {
      if (areaName !== 'local') return;
      const next = changes[THEME_STORAGE_KEY]?.newValue;
      if (next === 'light' || next === 'dark') setTheme(next);
    };
    browser.storage.onChanged.addListener(listener);
    return () => browser.storage.onChanged.removeListener(listener);
  }, []);

  const toggleTheme = useCallback(() => {
    setTheme((current) => {
      const next: Theme = current === 'dark' ? 'light' : 'dark';
      try {
        localStorage.setItem(THEME_STORAGE_KEY, next);
      } catch {
        // The panel and extension storage still update if localStorage is blocked.
      }
      void browser.storage.local.set({ [THEME_STORAGE_KEY]: next }).catch(() => undefined);
      return next;
    });
  }, []);

  return { theme, toggleTheme };
}

function openLibraryAndClose(setOpen: (open: boolean) => void, toast: ReturnType<typeof useToast>, playlistId?: string) {
  setOpen(false);
  void openLibraryTab(playlistId).catch((cause: unknown) => {
    toast.show(errorMessage(cause, "Couldn't open the library tab."));
  });
}

function VideoSaveFlow({
  videoId,
  playlists,
  loadingLibrary,
  libraryError,
  onShowInLibrary,
}: {
  videoId: string;
  playlists: Playlist[];
  loadingLibrary: boolean;
  libraryError: string | null;
  onShowInLibrary: (playlistId: string) => void;
}) {
  const toast = useToast();
  const [video, setVideo] = useState<Video | null>(() => videoCache.get(videoId) ?? null);
  const [loading, setLoading] = useState(() => !videoCache.has(videoId));
  const [busyPlaylistId, setBusyPlaylistId] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);

  useEffect(() => {
    const cached = videoCache.get(videoId);
    if (cached) {
      setVideo(cached);
      setLoading(false);
      return;
    }

    let alive = true;
    setVideo(null);
    setLoading(true);
    resolveVideo(videoId)
      .then((resolved) => {
        videoCache.set(videoId, resolved);
        if (alive) {
          setVideo(resolved);
          setLoading(false);
        }
      })
      .catch(() => {
        const fallback = pageFallbackVideo(videoId);
        if (alive) {
          setVideo(fallback);
          setLoading(false);
        }
      });

    return () => {
      alive = false;
    };
  }, [videoId]);

  async function togglePlaylist(playlist: Playlist, saved: boolean) {
    if (!video || busyPlaylistId) return;
    setBusyPlaylistId(playlist.id);
    try {
      if (saved) {
        await removeVideo(playlist.id, video.videoId);
        toast.show(`Removed from ${playlist.title}`);
      } else {
        const result = await addVideo(playlist.id, video);
        if (result === 'added') {
          toast.show(`Saved to ${playlist.title}`, {
            actionLabel: 'View',
            onAction: () => onShowInLibrary(playlist.id),
          });
        } else {
          toast.show(`Already in ${playlist.title}`);
        }
      }
    } catch (cause) {
      toast.show(errorMessage(cause));
    } finally {
      setBusyPlaylistId(null);
    }
  }

  return (
    <div>
      <div className="mb-1.5 flex items-center justify-between gap-2 px-1">
        <span className="eyebrow text-muted">On this page</span>
        <span className="text-[11px] font-medium text-muted">No login needed</span>
      </div>

      {loading || !video ? (
        <div aria-label="Loading video details" className="flex items-center gap-3 rounded-2xl border border-line bg-surface p-2.5 shadow-card">
          <div className="aspect-video w-36 shrink-0 animate-pulse rounded-xl bg-sunken" />
          <div className="min-w-0 flex-1 space-y-2">
            <div className="h-2.5 w-20 animate-pulse rounded-full bg-sunken" />
            <div className="h-3.5 w-full animate-pulse rounded-full bg-sunken" />
            <div className="h-3.5 w-3/4 animate-pulse rounded-full bg-sunken" />
            <div className="h-2.5 w-24 animate-pulse rounded-full bg-sunken" />
          </div>
        </div>
      ) : (
        <VideoPreviewCard video={video} size="md" />
      )}

      <div className="mt-5 flex items-center justify-between px-1">
        <h3 className="eyebrow text-muted">Save to</h3>
        <span className="font-mono text-[10px] uppercase tracking-[0.08em] text-muted">
          {loadingLibrary ? 'Loading' : pluralize(playlists.length, 'playlist')}
        </span>
      </div>

      {libraryError ? (
        <p role="alert" className="mt-2 rounded-2xl border border-line bg-surface p-3 text-xs leading-relaxed text-muted">
          {libraryError}
        </p>
      ) : loadingLibrary ? (
        <div className="mt-2 space-y-1.5" aria-label="Loading playlists">
          {[0, 1, 2].map((row) => (
            <div key={row} className="flex items-center gap-3 rounded-2xl px-2.5 py-2">
              <div className="size-10 animate-pulse rounded-xl bg-sunken" />
              <div className="min-w-0 flex-1 space-y-1.5">
                <div className="h-3 w-1/2 animate-pulse rounded-full bg-sunken" />
                <div className="h-2.5 w-1/4 animate-pulse rounded-full bg-sunken" />
              </div>
            </div>
          ))}
        </div>
      ) : !video ? null : playlists.length === 0 ? (
        <p className="mt-2 rounded-2xl border border-dashed border-line-strong px-3 py-3 text-xs leading-relaxed text-muted">
          No playlists yet. Make your first one below.
        </p>
      ) : (
        <div className="mt-1.5">
          <PlaylistSaveList
            playlists={playlists}
            video={video}
            busyPlaylistId={busyPlaylistId}
            onToggle={(playlist, saved) => void togglePlaylist(playlist, saved)}
          />
        </div>
      )}

      {!libraryError ? (
        <div className="mt-1.5">
          {creating && video ? (
            <NewPlaylistInlineForm
              draftVideo={video}
              onCreated={() => setCreating(false)}
              onCancel={() => setCreating(false)}
            />
          ) : (
            <button
              type="button"
              onClick={() => setCreating(true)}
              disabled={loadingLibrary || loading || !video}
              className="flex w-full items-center gap-3 rounded-2xl px-2.5 py-2 text-left text-[13px] font-semibold text-ink-soft transition-colors hover:bg-sunken hover:text-ink disabled:opacity-50"
            >
              <span className="grid size-10 shrink-0 place-items-center rounded-xl border border-dashed border-line-strong text-ink-soft">
                <Plus size={15} weight="bold" />
              </span>
              New playlist
            </button>
          )}
        </div>
      ) : null}
    </div>
  );
}

function PlaylistImportFlow({
  playlistId,
  playlists,
  loadingLibrary,
  onShowInLibrary,
  onOpenLibrary,
}: {
  playlistId: string;
  playlists: Playlist[];
  loadingLibrary: boolean;
  onShowInLibrary: (playlistId: string) => void;
  onOpenLibrary: (playlistId: string) => void;
}) {
  const toast = useToast();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [imported, setImported] = useState<Playlist | null>(null);

  const sourceUrl = playlistSourceUrl(playlistId);
  const existing = playlists.find((playlist) => playlist.sourceUrl === sourceUrl) ?? null;
  const saved =
    (imported && (playlists.find((playlist) => playlist.id === imported.id) ?? imported)) || existing;
  const title = imported?.title || pagePlaylistTitle() || 'YouTube playlist';

  async function handleImport() {
    if (busy) return;
    setBusy(true);
    setError('');
    try {
      const sourceTitle = pagePlaylistTitle();
      const data: ImportedPlaylist = await importPlaylistFromYouTube(playlistId);
      const playlist = await saveImportedPlaylist({ ...data, title: sourceTitle || data.title });
      setImported(playlist);
      toast.show(
        data.truncated
          ? `Imported the first ${pluralize(playlist.videos.length, 'video')} of “${playlist.title}”`
          : `Imported “${playlist.title}” · ${pluralize(playlist.videos.length, 'video')}`,
      );
    } catch (cause) {
      setError(errorMessage(cause, "Couldn't import that playlist."));
    } finally {
      setBusy(false);
    }
  }

  if (saved) {
    return (
      <div className="animate-rise rounded-[24px] border border-line bg-surface p-4 shadow-card">
        <div className="flex flex-col items-center text-center">
          <span className="grid size-12 place-items-center rounded-2xl bg-mint text-mint-ink">
            <CheckCircle size={26} weight="fill" />
          </span>
          <h3 className="mt-3 font-display text-[24px] font-bold leading-tight tracking-[-0.035em]">In your library</h3>
          <p className="mt-1.5 max-w-[19rem] text-sm font-semibold leading-snug text-ink">{saved.title}</p>
          <p className="mt-1 text-xs text-muted">
            {pluralize(saved.videos.length, 'video')}
            {saved.videos.length > 0 ? ` · updated ${formatRelativeTime(saved.updatedAt)}` : ''}
          </p>
        </div>
        <div className="mt-4 grid gap-2">
          <Button onClick={() => onShowInLibrary(saved.id)}>
            <SquaresFour size={16} weight="bold" />
            View in Playstash
          </Button>
          <Button variant="secondary" onClick={() => onOpenLibrary(saved.id)}>
            Open full library
            <ArrowUpRight size={15} weight="bold" />
          </Button>
        </div>
        <p className="mt-3 text-center text-[11px] leading-relaxed text-muted">
          Local copy only. Your YouTube playlist stays as it is.
        </p>
      </div>
    );
  }

  return (
    <div>
      <div className="mb-1.5 px-1">
        <span className="eyebrow text-muted">On this page</span>
      </div>
      <div className="rounded-2xl border border-line bg-surface p-2.5 shadow-card">
        <div className="flex items-center gap-3">
          <span className="cover-grid grid size-14 shrink-0 place-items-center rounded-2xl text-white ring-1 ring-inset ring-black/10 [--accent-from:#FF9A6C] [--accent-to:#D9431D]">
            <PlaylistIcon size={24} weight="bold" />
          </span>
          <div className="min-w-0 flex-1">
            <p className="eyebrow text-muted">YouTube playlist</p>
            <p className="mt-1 line-clamp-2 text-sm font-semibold leading-snug text-ink" title={title}>
              {title}
            </p>
          </div>
        </div>
      </div>

      <div className="mt-4 rounded-2xl border border-line bg-surface p-4 shadow-card">
        <div className="flex items-start gap-3">
          <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-brand-soft text-brand">
            <LockSimple size={18} weight="bold" />
          </span>
          <div>
            <h3 className="text-sm font-semibold text-ink">Make a local copy</h3>
            <p className="mt-1 text-xs leading-relaxed text-muted">
              Import this playlist as an editable collection in Playstash. Public playlists only. No sign-in, and your YouTube
              account is never touched.
            </p>
          </div>
        </div>

        <Button className="mt-4 w-full" onClick={() => void handleImport()} disabled={busy || loadingLibrary}>
          {busy ? <Spinner /> : <ArrowDown size={16} weight="bold" />}
          {busy ? 'Importing videos…' : 'Import this playlist'}
        </Button>

        {busy ? (
          <p role="status" className="mt-2.5 text-center text-[11px] leading-relaxed text-muted">
            Reading videos from YouTube. Long playlists can take a few seconds.
          </p>
        ) : null}
        {error ? <FormError>{error}</FormError> : null}
      </div>

      <p className="mt-3 px-2 text-center text-[11px] leading-relaxed text-muted">
        Up to 1,000 videos per playlist. Everything stays in this browser.
      </p>
    </div>
  );
}

function OtherSavePanel({ onBrowse, onOpenLibrary }: { onBrowse: () => void; onOpenLibrary: () => void }) {
  return (
    <div className="rounded-[24px] border border-line bg-surface p-5 text-center shadow-card">
      <div className="mx-auto grid size-14 place-items-center rounded-2xl bg-sunken text-ink-soft">
        <FilmSlate size={26} />
      </div>
      <h3 className="mt-3.5 font-display text-[23px] font-bold leading-tight tracking-[-0.035em]">Open a video or playlist</h3>
      <p className="mx-auto mt-2 max-w-[19rem] text-xs leading-relaxed text-muted">
        Playstash appears on YouTube watch pages and public playlist pages. Until then, you can browse what you have already
        stashed.
      </p>
      <div className="mt-5 flex flex-col gap-2">
        <Button onClick={onBrowse}>
          <SquaresFour size={16} weight="bold" />
          Browse your library
        </Button>
        <Button variant="secondary" onClick={onOpenLibrary}>
          Open full library
          <ArrowUpRight size={15} weight="bold" />
        </Button>
      </div>
    </div>
  );
}

function LibraryTab({
  playlists,
  loading,
  error,
  expandedId,
  setExpandedId,
  creating,
  setCreating,
  onOpenLibrary,
}: {
  playlists: Playlist[];
  loading: boolean;
  error: string | null;
  expandedId: string | null;
  setExpandedId: (playlistId: string | null) => void;
  creating: boolean;
  setCreating: (creating: boolean) => void;
  onOpenLibrary: (playlistId: string) => void;
}) {
  const toast = useToast();

  function playQueue(playlist: Playlist, shuffle: boolean) {
    const url = buildQueueUrl(
      playlist.videos.map((video) => video.videoId),
      { shuffle },
    );
    if (!url) return;
    openYouTubeTab(url);
    if (playlist.videos.length > MAX_QUEUE_SIZE) {
      toast.show(
        shuffle ? `YouTube queues ${MAX_QUEUE_SIZE} shuffled videos.` : `YouTube queues the first ${MAX_QUEUE_SIZE} videos.`,
      );
    }
  }

  if (loading) {
    return (
      <div className="space-y-2.5" aria-label="Loading playlists">
        {[0, 1, 2].map((row) => (
          <div key={row} className="flex items-center gap-3 rounded-[22px] border border-line bg-surface p-3">
            <div className="size-12 animate-pulse rounded-[14px] bg-sunken" />
            <div className="flex-1 space-y-2">
              <div className="h-3.5 w-1/2 animate-pulse rounded-full bg-sunken" />
              <div className="h-2.5 w-1/4 animate-pulse rounded-full bg-sunken" />
            </div>
          </div>
        ))}
      </div>
    );
  }

  if (error) {
    return (
      <p role="alert" className="rounded-2xl border border-line bg-surface p-4 text-xs leading-relaxed text-muted">
        {error}
      </p>
    );
  }

  const totalVideos = playlists.reduce((total, playlist) => total + playlist.videos.length, 0);

  return (
    <div>
      <div className="flex items-end justify-between gap-3">
        <div>
          <h3 className="font-display text-[24px] font-bold leading-none tracking-[-0.04em]">Your playlists</h3>
          <p className="mt-1.5 text-xs text-muted">
            {pluralize(playlists.length, 'playlist')} · {pluralize(totalVideos, 'video')} stashed
          </p>
        </div>
        {!creating && playlists.length > 0 ? (
          <Button size="sm" variant="secondary" onClick={() => setCreating(true)}>
            <Plus size={14} weight="bold" />
            New
          </Button>
        ) : null}
      </div>

      {creating ? (
        <div className="mt-3">
          <NewPlaylistInlineForm
            onCreated={(playlist) => {
              setCreating(false);
              setExpandedId(playlist.id);
            }}
            onCancel={() => setCreating(false)}
          />
        </div>
      ) : null}

      {playlists.length === 0 && !creating ? (
        <div className="mt-4 rounded-[24px] border border-dashed border-line-strong px-5 py-8 text-center">
          <div className="mx-auto grid size-14 place-items-center rounded-2xl bg-sunken text-ink-soft">
            <PlaylistIcon size={26} />
          </div>
          <h4 className="mt-3 font-display text-xl font-bold tracking-[-0.03em]">No playlists yet</h4>
          <p className="mx-auto mt-1.5 max-w-[18rem] text-xs leading-relaxed text-muted">
            Make a playlist here, then save videos to it right from YouTube.
          </p>
          <Button className="mt-4" size="sm" onClick={() => setCreating(true)}>
            <Plus size={14} weight="bold" />
            New playlist
          </Button>
        </div>
      ) : null}

      {playlists.length > 0 ? (
        <ul className="mt-3 space-y-2.5">
          {playlists.map((playlist) => {
            const expanded = expandedId === playlist.id;
            const totalDuration = playlist.videos.reduce((total, video) => total + (video.duration ?? 0), 0);
            const previewVideos = playlist.videos.slice(0, SAVE_PREVIEW_LIMIT);
            const remaining = playlist.videos.length - previewVideos.length;
            const panelId = `playstash-playlist-${playlist.id}`;

            return (
              <li key={playlist.id} className="overflow-hidden rounded-[22px] border border-line bg-surface shadow-card">
                <button
                  type="button"
                  aria-expanded={expanded}
                  aria-controls={panelId}
                  onClick={() => setExpandedId(expanded ? null : playlist.id)}
                  className="flex w-full items-center gap-3 p-3 text-left transition-colors hover:bg-sunken/60"
                >
                  <PlaylistCover playlist={playlist} className="size-12 rounded-[14px]" iconClassName="size-4" />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-semibold text-ink">{playlist.title}</span>
                    <span className="mt-0.5 block truncate text-xs text-muted">
                      {pluralize(playlist.videos.length, 'video')}
                      {totalDuration > 0 ? ` · ${formatTotalDuration(totalDuration)}` : ''}
                    </span>
                  </span>
                  <CaretDown
                    size={16}
                    weight="bold"
                    aria-hidden="true"
                    className={cx('shrink-0 text-muted transition-transform duration-200', expanded && 'rotate-180')}
                  />
                </button>

                {expanded ? (
                  <div id={panelId} className="border-t border-line px-3 pb-3 pt-3">
                    {playlist.videos.length === 0 ? (
                      <div className="py-3 text-center">
                        <p className="text-xs text-muted">No videos in this playlist yet.</p>
                        <button
                          type="button"
                          onClick={() => onOpenLibrary(playlist.id)}
                          className="mt-2.5 inline-flex items-center gap-1.5 text-xs font-semibold text-ink underline decoration-line-strong underline-offset-4 hover:decoration-ink"
                        >
                          Open in library
                          <ArrowUpRight size={13} weight="bold" />
                        </button>
                      </div>
                    ) : (
                      <>
                        <div className="flex flex-wrap items-center gap-2">
                          <Button size="sm" onClick={() => playQueue(playlist, false)}>
                            <Play size={13} weight="fill" />
                            Play all
                          </Button>
                          <Button size="sm" variant="secondary" onClick={() => playQueue(playlist, true)}>
                            <Shuffle size={13} weight="bold" />
                            Shuffle
                          </Button>
                          <button
                            type="button"
                            onClick={() => onOpenLibrary(playlist.id)}
                            className="ml-auto inline-flex items-center gap-1 text-xs font-semibold text-ink-soft underline decoration-line-strong underline-offset-4 transition-colors hover:text-ink"
                          >
                            Manage
                            <ArrowUpRight size={12} weight="bold" />
                          </button>
                        </div>

                        <ol className="mt-2.5 space-y-0.5">
                          {previewVideos.map((video) => (
                            <li key={video.videoId}>
                              <button
                                type="button"
                                onClick={() => openYouTubeTab(watchUrl(video.videoId))}
                                title={`Play ${video.title} on YouTube`}
                                className="group flex w-full items-center gap-2.5 rounded-xl p-1.5 text-left transition-colors hover:bg-sunken"
                              >
                                <span className="relative aspect-video w-[4.5rem] shrink-0 overflow-hidden rounded-lg bg-sunken ring-1 ring-inset ring-black/10">
                                  <img
                                    src={thumbnailUrl(video.videoId)}
                                    alt=""
                                    loading="lazy"
                                    decoding="async"
                                    className="h-full w-full object-cover"
                                    onError={(event) => {
                                      event.currentTarget.style.opacity = '0';
                                    }}
                                  />
                                </span>
                                <span className="min-w-0 flex-1">
                                  <span className="line-clamp-2 text-xs font-medium leading-snug text-ink">{video.title}</span>
                                  <span className="mt-0.5 block truncate text-[11px] text-muted">{video.channel}</span>
                                </span>
                                <Play
                                  size={14}
                                  weight="fill"
                                  aria-hidden="true"
                                  className="mr-1 shrink-0 text-muted transition-colors group-hover:text-ink"
                                />
                              </button>
                            </li>
                          ))}
                        </ol>

                        {remaining > 0 ? (
                          <p className="mt-2 px-1.5 text-[11px] text-muted">
                            + {remaining} more {remaining === 1 ? 'video' : 'videos'} in the full library.
                          </p>
                        ) : null}
                      </>
                    )}
                  </div>
                ) : null}
              </li>
            );
          })}
        </ul>
      ) : null}
    </div>
  );
}

function Panel({
  theme,
  onToggleTheme,
  showPlayerToolsToggle = false,
}: {
  theme: Theme;
  onToggleTheme: () => void;
  showPlayerToolsToggle?: boolean;
}) {
  const { library, loading: libraryLoading, error: libraryError } = useLibrary();
  const toast = useToast();
  const { enabled: playerToolsEnabled } = usePlayerToolsEnabled();

  const [open, setOpen] = useState(false);
  const [tab, setTab] = useState<'save' | 'library' | 'player'>('save');
  const [href, setHref] = useState(() => location.href);
  const [targetVideoId, setTargetVideoId] = useState<string | null>(null);
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);
  const panelRef = useRef<HTMLElement>(null);

  useEffect(() => {
    if (!playerToolsEnabled && tab === 'player') setTab('save');
  }, [playerToolsEnabled, tab]);

  useEffect(() => {
    const handleOpen = (event: Event) => {
      const detail = event instanceof CustomEvent ? (event.detail as { videoId?: unknown } | null) : null;
      const requestedId = typeof detail?.videoId === 'string' ? parseVideoId(detail.videoId) : null;
      const context = requestedId
        ? ({ kind: 'video', videoId: requestedId, playlistId: null } satisfies YouTubeContext)
        : parseYouTubeContext(location.href);
      setTargetVideoId(requestedId);
      setHref(location.href);
      setTab(context.kind === 'other' ? 'library' : 'save');
      setCreating(false);
      setOpen(true);
    };
    window.addEventListener(PANEL_OPEN_EVENT, handleOpen);
    return () => window.removeEventListener(PANEL_OPEN_EVENT, handleOpen);
  }, []);

  useEffect(() => {
    const updateLocation = () => setHref(location.href);
    window.addEventListener('yt-navigate-finish', updateLocation);
    window.addEventListener('yt-page-data-updated', updateLocation);
    window.addEventListener('wxt:locationchange', updateLocation);
    window.addEventListener('popstate', updateLocation);
    const title = document.querySelector('title');
    const observer = title ? new MutationObserver(updateLocation) : null;
    if (title) observer?.observe(title, { childList: true, subtree: true, characterData: true });
    return () => {
      window.removeEventListener('yt-navigate-finish', updateLocation);
      window.removeEventListener('yt-page-data-updated', updateLocation);
      window.removeEventListener('wxt:locationchange', updateLocation);
      window.removeEventListener('popstate', updateLocation);
      observer?.disconnect();
    };
  }, []);

  useEffect(() => {
    if (!open) return;
    const frame = requestAnimationFrame(() => panelRef.current?.focus());
    const host = shadowRootOf(panelRef.current)?.host;
    const onPointerDown = (event: PointerEvent) => {
      if (host && event.composedPath().includes(host)) return;
      setOpen(false);
      setCreating(false);
    };
    document.addEventListener('pointerdown', onPointerDown, true);
    return () => {
      cancelAnimationFrame(frame);
      document.removeEventListener('pointerdown', onPointerDown, true);
    };
  }, [open]);

  const context: YouTubeContext = targetVideoId
    ? { kind: 'video', videoId: targetVideoId, playlistId: null }
    : parseYouTubeContext(href);
  const playlists = library ? [...library.playlists].sort((a, b) => b.createdAt - a.createdAt) : [];

  function close() {
    setOpen(false);
    setCreating(false);
  }

  function showInLibrary(playlistId: string) {
    setExpandedId(playlistId);
    setTab('library');
  }

  function openLibraryAndClosePanel(playlistId?: string) {
    openLibraryAndClose(setOpen, toast, playlistId);
  }

  if (!open) return null;

  return (
    <div className="pointer-events-none fixed inset-0 font-sans text-ink">
      <aside
        ref={panelRef}
        role="dialog"
        aria-labelledby="playstash-panel-title"
        tabIndex={-1}
        onKeyDown={(event) => {
          if (event.key === 'Escape') {
            event.stopPropagation();
            close();
            return;
          }
          if (event.key !== 'Tab') return;

          const panel = panelRef.current;
          const root = shadowRootOf(panel);
          if (!panel || !root) return;
          const focusable = Array.from(
            panel.querySelectorAll<HTMLElement>(
              'a[href], button:not([disabled]), input:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])',
            ),
          ).filter((element) => element.getClientRects().length > 0);
          if (focusable.length === 0) {
            event.preventDefault();
            return;
          }
          const first = focusable[0];
          const last = focusable[focusable.length - 1];
          const current = root.activeElement;
          if (event.shiftKey && (current === first || current === panel)) {
            event.preventDefault();
            last.focus();
          } else if (!event.shiftKey && current === last) {
            event.preventDefault();
            first.focus();
          }
        }}
        className="animate-pop pointer-events-auto absolute bottom-3 right-3 flex h-[calc(100dvh_-_24px)] max-h-[760px] w-[min(420px,calc(100vw_-_24px))] flex-col overflow-hidden rounded-[28px] border border-line bg-canvas text-ink shadow-pop outline-none sm:bottom-4 sm:right-4 sm:h-[calc(100dvh_-_32px)]"
      >
        <header className="flex shrink-0 items-center justify-between gap-3 border-b border-line px-4 py-3.5">
          <div className="flex items-center gap-2.5">
            <LogoMark className="size-7 text-ink" />
            <span id="playstash-panel-title" className="font-display text-[21px] font-bold tracking-[-0.04em] text-ink">
              Playstash
            </span>
          </div>
          <div className="flex items-center gap-0.5">
            <ThemeToggle theme={theme} onToggle={onToggleTheme} />
            <button
              type="button"
              onClick={() => openLibraryAndClosePanel()}
              aria-label="Open full library in a new tab"
              title="Open full library in a new tab"
              className="grid size-9 place-items-center rounded-full text-ink-soft transition-colors hover:bg-sunken hover:text-ink"
            >
              <ArrowUpRight size={18} weight="bold" />
            </button>
            <button
              type="button"
              onClick={close}
              aria-label="Close Playstash"
              title="Close"
              className="grid size-9 place-items-center rounded-full text-ink-soft transition-colors hover:bg-sunken hover:text-ink"
            >
              <X size={18} weight="bold" />
            </button>
          </div>
        </header>

        <div role="tablist" aria-label="Playstash views" className="flex shrink-0 gap-0.5 border-b border-line px-3 pt-1.5">
          <button
            type="button"
            role="tab"
            id="playstash-tab-save"
            aria-selected={tab === 'save'}
            aria-controls="playstash-tabpanel"
            onClick={() => setTab('save')}
            className={cx(
              'relative px-3 pb-2.5 pt-1.5 text-xs font-semibold transition-colors',
              tab === 'save' ? 'text-ink' : 'text-muted hover:text-ink',
            )}
          >
            Save
            {tab === 'save' ? <span className="absolute inset-x-3 -bottom-px h-0.5 rounded-full bg-ink" aria-hidden="true" /> : null}
          </button>
          <button
            type="button"
            role="tab"
            id="playstash-tab-library"
            aria-selected={tab === 'library'}
            aria-controls="playstash-tabpanel"
            onClick={() => setTab('library')}
            className={cx(
              'relative inline-flex items-center gap-1.5 px-3 pb-2.5 pt-1.5 text-xs font-semibold transition-colors',
              tab === 'library' ? 'text-ink' : 'text-muted hover:text-ink',
            )}
          >
            Library
            <span
              className={cx(
                'rounded-full px-1.5 py-0.5 font-mono text-[10px] leading-none tabular-nums',
                tab === 'library' ? 'bg-ink text-on-ink' : 'bg-sunken text-ink-soft',
              )}
            >
              {playlists.length}
            </span>
            {tab === 'library' ? <span className="absolute inset-x-3 -bottom-px h-0.5 rounded-full bg-ink" aria-hidden="true" /> : null}
          </button>
          {playerToolsEnabled ? (
            <button
              type="button"
              role="tab"
              id="playstash-tab-player"
              aria-selected={tab === 'player'}
              aria-controls="playstash-tabpanel"
              onClick={() => setTab('player')}
              className={cx(
                'relative px-3 pb-2.5 pt-1.5 text-xs font-semibold transition-colors',
                tab === 'player' ? 'text-ink' : 'text-muted hover:text-ink',
              )}
            >
              Player
              {tab === 'player' ? <span className="absolute inset-x-3 -bottom-px h-0.5 rounded-full bg-ink" aria-hidden="true" /> : null}
            </button>
          ) : null}
        </div>

        <div
          role="tabpanel"
          id="playstash-tabpanel"
          aria-labelledby={
            tab === 'save'
              ? 'playstash-tab-save'
              : tab === 'library'
                ? 'playstash-tab-library'
                : playerToolsEnabled
                  ? 'playstash-tab-player'
                  : 'playstash-tab-save'
          }
          className="min-h-0 flex-1 overflow-y-auto px-4 pb-8 pt-4"
        >
          {tab === 'save' && context.kind === 'video' ? (
            <VideoSaveFlow
              key={context.videoId}
              videoId={context.videoId}
              playlists={playlists}
              loadingLibrary={libraryLoading}
              libraryError={libraryError}
              onShowInLibrary={showInLibrary}
            />
          ) : null}

          {tab === 'save' && context.kind === 'playlist' ? (
            <PlaylistImportFlow
              key={context.playlistId}
              playlistId={context.playlistId}
              playlists={playlists}
              loadingLibrary={libraryLoading}
              onShowInLibrary={showInLibrary}
              onOpenLibrary={openLibraryAndClosePanel}
            />
          ) : null}

          {tab === 'save' && context.kind === 'other' ? (
            <OtherSavePanel onBrowse={() => setTab('library')} onOpenLibrary={() => openLibraryAndClosePanel()} />
          ) : null}

          {tab === 'library' ? (
            <LibraryTab
              playlists={playlists}
              loading={libraryLoading}
              error={libraryError}
              expandedId={expandedId}
              setExpandedId={setExpandedId}
              creating={creating}
              setCreating={setCreating}
              onOpenLibrary={openLibraryAndClosePanel}
            />
          ) : null}

          {tab === 'player' && playerToolsEnabled ? <PlayerTab /> : null}
        </div>

        {showPlayerToolsToggle ? (
          <footer className="shrink-0 border-t border-line bg-surface px-4 py-2.5">
            <PlayerToolsToggle />
          </footer>
        ) : null}
      </aside>
    </div>
  );
}

export default function ContentApp({
  initialTheme,
  showPlayerToolsToggle = false,
}: {
  initialTheme: Theme;
  showPlayerToolsToggle?: boolean;
}) {
  const { theme, toggleTheme } = usePanelTheme(initialTheme);
  return (
    <div
      className={cx(
        'playstash-scale pointer-events-none fixed inset-0 z-[2147483000] font-sans text-ink',
        theme === 'dark' && 'theme-dark',
      )}
      data-theme={theme}
    >
      <ToastProvider>
        <Panel theme={theme} onToggleTheme={toggleTheme} showPlayerToolsToggle={showPlayerToolsToggle} />
      </ToastProvider>
    </div>
  );
}
