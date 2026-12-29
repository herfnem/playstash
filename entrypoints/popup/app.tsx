import { ArrowRight, LinkSimple, Plus, SquaresFour } from '@phosphor-icons/react';
import { browser } from 'wxt/browser';
import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Wordmark } from '../../components/logo';
import { PlaylistCover } from '../../components/playlist-cover';
import { PlayerToolsToggle } from '../../components/player-tools-toggle';
import { NewPlaylistInlineForm, PlaylistSaveList, VideoPreviewCard } from '../../components/save-controls';
import { ThemeToggle } from '../../components/theme-toggle';
import { ToastProvider, useToast } from '../../components/toast';
import { Button, Input, Spinner } from '../../components/ui';
import { cx, errorMessage } from '../../lib/cx';
import { pluralize, stripYoutubeSuffix } from '../../lib/format';
import { addVideo, removeVideo } from '../../lib/library';
import { resolveVideo } from '../../lib/messages';
import { openLibrary, openWatch } from '../../lib/navigation';
import { useTheme } from '../../lib/theme';
import { useLibrary } from '../../lib/use-library';
import type { Playlist, Video } from '../../lib/types';
import { parseVideoId } from '../../lib/youtube';

type Phase = 'checking' | 'resolving' | 'ready';

interface Draft {
  video: Video;
  source: 'tab' | 'link';
}

function Popup() {
  const { library, loading, error } = useLibrary();
  const { theme, toggleTheme } = useTheme();
  const toast = useToast();

  const [phase, setPhase] = useState<Phase>('checking');
  const [draft, setDraft] = useState<Draft | null>(null);
  const [linkValue, setLinkValue] = useState('');
  const [linkError, setLinkError] = useState('');
  const [linkBusy, setLinkBusy] = useState(false);
  const linkInputRef = useRef<HTMLInputElement>(null);

  const [busyPlaylistId, setBusyPlaylistId] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);

  useEffect(() => {
    let alive = true;

    async function loadCurrentTab() {
      let activeTab: { url?: string; title?: string } | undefined;
      try {
        const tabs = await browser.tabs.query({ active: true, currentWindow: true });
        activeTab = tabs[0];
      } catch {
        activeTab = undefined;
      }
      if (!alive) return;

      const videoId = parseVideoId(activeTab?.url ?? '');
      if (!videoId) {
        setPhase('ready');
        return;
      }

      setPhase('resolving');
      try {
        const video = await resolveVideo(videoId);
        if (alive) setDraft({ video, source: 'tab' });
      } catch {
        if (!alive) return;
        setDraft({
          video: {
            videoId,
            title: stripYoutubeSuffix(activeTab?.title ?? '') || 'YouTube video',
            channel: 'YouTube',
          },
          source: 'tab',
        });
      } finally {
        if (alive) setPhase('ready');
      }
    }

    void loadCurrentTab();
    return () => {
      alive = false;
    };
  }, []);

  const playlists = library ? [...library.playlists].sort((a, b) => b.createdAt - a.createdAt) : [];

  async function handleOpenLibrary(playlistId?: string) {
    await openLibrary(playlistId);
    window.close();
  }

  async function handleLinkSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const input = linkValue.trim();
    if (!input) {
      setLinkError('Paste a YouTube video link first.');
      linkInputRef.current?.focus();
      return;
    }
    if (linkBusy) return;

    setLinkError('');
    setLinkBusy(true);
    try {
      const video = await resolveVideo(input);
      setDraft({ video, source: 'link' });
      setLinkValue('');
    } catch (cause) {
      setLinkError(errorMessage(cause, "Couldn't load that video."));
    } finally {
      setLinkBusy(false);
    }
  }

  async function togglePlaylist(playlist: Playlist, saved: boolean) {
    if (!draft || busyPlaylistId) return;
    setBusyPlaylistId(playlist.id);
    try {
      if (saved) {
        await removeVideo(playlist.id, draft.video.videoId);
        toast.show(`Removed from ${playlist.title}`);
      } else {
        const result = await addVideo(playlist.id, draft.video);
        toast.show(result === 'exists' ? `Already in ${playlist.title}` : `Saved to ${playlist.title}`);
      }
    } catch (cause) {
      toast.show(errorMessage(cause));
    } finally {
      setBusyPlaylistId(null);
    }
  }

  function useAnotherLink() {
    setDraft(null);
    requestAnimationFrame(() => linkInputRef.current?.focus());
  }

  return (
    <div className="flex max-h-[600px] w-[384px] flex-col overflow-hidden bg-canvas text-ink">
      <header className="flex shrink-0 items-center justify-between gap-2 border-b border-line px-4 py-3">
        <Wordmark compact />
        <div className="flex items-center gap-0.5">
          <button
            type="button"
            onClick={() => void handleOpenLibrary()}
            className="inline-flex h-9 items-center gap-1.5 rounded-full px-3 text-xs font-semibold text-ink-soft transition-colors hover:bg-sunken hover:text-ink"
          >
            <SquaresFour size={15} weight="bold" />
            Library
          </button>
          <ThemeToggle theme={theme} onToggle={toggleTheme} />
        </div>
      </header>

      <div className="min-h-0 flex-1 overflow-y-auto px-4 pb-4 pt-3.5">
        {phase !== 'ready' ? (
          <div aria-label="Loading current video" className="flex items-center gap-3 rounded-2xl border border-line bg-surface p-2.5 shadow-card">
            <div className="aspect-video w-28 shrink-0 animate-pulse rounded-xl bg-sunken" />
            <div className="min-w-0 flex-1 space-y-2">
              <div className="h-2.5 w-20 animate-pulse rounded-full bg-sunken" />
              <div className="h-3.5 w-full animate-pulse rounded-full bg-sunken" />
              <div className="h-3.5 w-3/4 animate-pulse rounded-full bg-sunken" />
              <div className="h-2.5 w-24 animate-pulse rounded-full bg-sunken" />
            </div>
          </div>
        ) : draft ? (
          <section aria-label="Video to save">
            <div className="mb-1.5 flex items-center justify-between gap-2 px-1">
              <span className="eyebrow text-muted">{draft.source === 'tab' ? 'On this tab' : 'From link'}</span>
              {draft.source === 'link' ? (
                <button
                  type="button"
                  onClick={useAnotherLink}
                  className="text-[11px] font-semibold text-ink-soft underline decoration-line-strong underline-offset-2 transition-colors hover:text-ink"
                >
                  Use another link
                </button>
              ) : null}
            </div>
            <VideoPreviewCard video={draft.video} onPlay={() => void openWatch(draft.video.videoId).then(() => window.close())} />
          </section>
        ) : (
          <section className="rounded-2xl border border-line bg-surface p-3 shadow-card">
            <div className="flex items-center gap-2">
              <span className="grid size-7 place-items-center rounded-lg bg-brand-soft text-brand">
                <LinkSimple size={15} weight="bold" />
              </span>
              <h2 className="text-[13px] font-semibold text-ink">Add from a link</h2>
            </div>
            <p className="mt-1.5 text-xs leading-relaxed text-muted">
              Open a YouTube video tab and reopen Playstash to save it in one click. Or paste a video link here.
            </p>
            <form onSubmit={handleLinkSubmit} noValidate className="mt-2.5">
              <label htmlFor="popup-link" className="sr-only">
                YouTube video link
              </label>
              <div className="flex gap-2">
                <Input
                  ref={linkInputRef}
                  id="popup-link"
                  type="text"
                  inputMode="url"
                  autoComplete="off"
                  spellCheck={false}
                  placeholder="youtube.com/watch?v=…"
                  value={linkValue}
                  onChange={(event) => {
                    setLinkValue(event.target.value);
                    if (linkError) setLinkError('');
                  }}
                  className="h-10 min-w-0 flex-1 rounded-xl px-3.5 text-[13px]"
                  aria-invalid={linkError ? true : undefined}
                  aria-describedby={linkError ? 'popup-link-error' : undefined}
                  disabled={linkBusy}
                />
                <Button
                  type="submit"
                  size="sm"
                  className="h-10 w-10 rounded-xl px-0"
                  aria-label="Load video from link"
                  disabled={linkBusy || !linkValue.trim()}
                >
                  {linkBusy ? <Spinner /> : <ArrowRight size={16} weight="bold" />}
                </Button>
              </div>
              {linkError ? (
                <p id="popup-link-error" role="alert" className="mt-2 text-xs font-medium leading-relaxed text-danger">
                  {linkError}
                </p>
              ) : null}
            </form>
          </section>
        )}

        <div className="mt-4 flex items-center justify-between px-1">
          <h2 className="eyebrow text-muted">{draft ? 'Save to' : 'Your library'}</h2>
          <span className="font-mono text-[10px] uppercase tracking-[0.08em] text-muted">
            {loading ? 'Loading' : pluralize(playlists.length, 'playlist')}
          </span>
        </div>

        {error ? (
          <div role="alert" className="mt-2 rounded-2xl border border-line bg-surface p-3 text-xs leading-relaxed text-muted">
            {error}{' '}
            <button type="button" onClick={() => window.location.reload()} className="font-semibold text-ink underline underline-offset-2">
              Try again
            </button>
          </div>
        ) : loading ? (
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
        ) : (
          <>
            {playlists.length === 0 ? (
              <p className="mt-2 rounded-2xl border border-dashed border-line-strong px-3 py-3 text-xs leading-relaxed text-muted">
                No playlists yet. Make your first one below.
              </p>
            ) : draft ? (
              <div className="mt-1.5">
                <PlaylistSaveList
                  playlists={playlists}
                  video={draft.video}
                  busyPlaylistId={busyPlaylistId}
                  onToggle={(playlist, saved) => void togglePlaylist(playlist, saved)}
                />
              </div>
            ) : (
              <ul className="mt-1.5 space-y-0.5">
                {playlists.map((playlist) => (
                  <li key={playlist.id}>
                    <button
                      type="button"
                      onClick={() => void handleOpenLibrary(playlist.id)}
                      aria-label={`Open ${playlist.title} in the library`}
                      className="group flex w-full items-center gap-3 rounded-2xl border border-transparent px-2.5 py-2 text-left transition-colors hover:border-line hover:bg-surface"
                    >
                      <PlaylistCover playlist={playlist} className="size-10 rounded-xl" iconClassName="size-3.5" />
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-[13px] font-semibold text-ink">{playlist.title}</span>
                        <span className="block text-xs text-muted">{pluralize(playlist.videos.length, 'video')}</span>
                      </span>
                      <ArrowRight
                        size={15}
                        weight="bold"
                        aria-hidden="true"
                        className="mr-1.5 shrink-0 text-muted transition-transform group-hover:translate-x-0.5 group-hover:text-ink"
                      />
                    </button>
                  </li>
                ))}
              </ul>
            )}

            <div className="mt-1.5">
              {creating ? (
                <NewPlaylistInlineForm
                  draftVideo={draft?.video ?? null}
                  onCreated={() => setCreating(false)}
                  onCancel={() => setCreating(false)}
                />
              ) : (
                <button
                  type="button"
                  onClick={() => setCreating(true)}
                  disabled={loading}
                  className={cx(
                    'flex w-full items-center gap-3 rounded-2xl px-2.5 py-2 text-left text-[13px] font-semibold text-ink-soft transition-colors hover:bg-sunken hover:text-ink disabled:opacity-50',
                  )}
                >
                  <span className="grid size-10 shrink-0 place-items-center rounded-xl border border-dashed border-line-strong text-ink-soft">
                    <Plus size={15} weight="bold" />
                  </span>
                  New playlist
                </button>
              )}
            </div>
          </>
        )}
      </div>

      <footer className="shrink-0 border-t border-line bg-surface px-4 py-2.5">
        <PlayerToolsToggle />
      </footer>
    </div>
  );
}

export default function App() {
  return (
    <ToastProvider>
      <Popup />
    </ToastProvider>
  );
}
