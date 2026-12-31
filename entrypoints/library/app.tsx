import {
  ArrowCounterClockwise,
  ArrowDown,
  ArrowUpRight,
  ArrowsDownUp,
  CaretDown,
  Clock,
  FilmSlate,
  LockSimple,
  MagnifyingGlass,
  PencilSimple,
  Play,
  Plus,
  Shuffle,
  Trash,
  X,
} from '@phosphor-icons/react';
import { useEffect, useRef, useState, type DragEvent } from 'react';
import { Wordmark } from '../../components/logo';
import { PlaylistCover } from '../../components/playlist-cover';
import { ThemeToggle } from '../../components/theme-toggle';
import { ToastProvider, useToast } from '../../components/toast';
import { Button, IconButton } from '../../components/ui';
import { nextAccent } from '../../lib/accents';
import { cx, errorMessage } from '../../lib/cx';
import { formatRelativeTime, formatTotalDuration, pluralize } from '../../lib/format';
import {
  moveVideo,
  removeVideo,
  restorePreSortOrder,
  restoreVideo,
  setVideoOrder,
  sortPlaylistVideos,
} from '../../lib/library';
import { openExternal, openWatch } from '../../lib/navigation';
import { VIDEO_SORT_OPTIONS, type VideoSortKey } from '../../lib/sort';
import { useTheme } from '../../lib/theme';
import { useLibrary } from '../../lib/use-library';
import { buildQueueUrl, MAX_QUEUE_SIZE } from '../../lib/youtube';
import {
  AddVideoDialog,
  BackupDialog,
  DeletePlaylistDialog,
  ImportPlaylistDialog,
  PlaylistEditorDialog,
} from './dialogs';
import { EmptyLibrary } from './empty-library';
import { VideoRow } from './video-row';

type Modal =
  | { kind: 'create' }
  | { kind: 'edit'; playlistId: string }
  | { kind: 'add-video'; playlistId: string }
  | { kind: 'import' }
  | { kind: 'delete'; playlistId: string }
  | { kind: 'backup' }
  | null;

function initialPlaylistId(): string | null {
  return new URLSearchParams(window.location.search).get('playlist');
}

function syncPlaylistParam(playlistId: string | null) {
  const url = new URL(window.location.href);
  if (playlistId) url.searchParams.set('playlist', playlistId);
  else url.searchParams.delete('playlist');
  window.history.replaceState(null, '', url);
}

function LibrarySkeleton() {
  return (
    <div aria-label="Loading library" className="pt-10">
      <div className="flex flex-col gap-6 sm:flex-row sm:items-start">
        <div className="size-32 shrink-0 animate-pulse rounded-[26px] bg-sunken sm:size-40" />
        <div className="flex-1 space-y-3.5">
          <div className="h-3 w-24 animate-pulse rounded-full bg-sunken" />
          <div className="h-11 w-3/4 animate-pulse rounded-2xl bg-sunken" />
          <div className="h-3 w-52 animate-pulse rounded-full bg-sunken" />
          <div className="flex gap-2.5 pt-3">
            <div className="h-11 w-28 animate-pulse rounded-full bg-sunken" />
            <div className="h-11 w-28 animate-pulse rounded-full bg-sunken" />
          </div>
        </div>
      </div>
      <div className="mt-12 space-y-2.5 border-t border-line pt-8">
        {[0, 1, 2].map((row) => (
          <div key={row} className="flex items-center gap-4 rounded-[22px] border border-line bg-surface p-3">
            <div className="aspect-video w-32 shrink-0 animate-pulse rounded-xl bg-sunken" />
            <div className="flex-1 space-y-2.5">
              <div className="h-3.5 w-2/3 animate-pulse rounded-full bg-sunken" />
              <div className="h-3 w-1/4 animate-pulse rounded-full bg-sunken" />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

function LibraryApp() {
  const { library, loading, error } = useLibrary();
  const { theme, toggleTheme } = useTheme();
  const toast = useToast();

  const [selectedId, setSelectedId] = useState<string | null>(initialPlaylistId);
  const [modal, setModal] = useState<Modal>(null);
  const [sidebarQuery, setSidebarQuery] = useState('');
  const [videoQuery, setVideoQuery] = useState('');
  const [dragIndex, setDragIndex] = useState<number | null>(null);
  const [overIndex, setOverIndex] = useState<number | null>(null);
  const mainRef = useRef<HTMLElement>(null);

  const playlists = library?.playlists ?? [];
  const active = playlists.find((playlist) => playlist.id === selectedId) ?? playlists[0] ?? null;
  const activeId = active?.id ?? null;

  useEffect(() => {
    if (!library) return;
    if (selectedId && library.playlists.some((playlist) => playlist.id === selectedId)) return;
    const next = library.playlists[0]?.id ?? null;
    setSelectedId(next);
    syncPlaylistParam(next);
    setVideoQuery('');
  }, [library, selectedId]);

  function selectPlaylist(playlistId: string) {
    setSelectedId(playlistId);
    syncPlaylistParam(playlistId);
    setVideoQuery('');
    setDragIndex(null);
    setOverIndex(null);
    mainRef.current?.scrollTo({ top: 0 });
  }

  const normalizedSidebarQuery = sidebarQuery.trim().toLowerCase();
  const filteredPlaylists = normalizedSidebarQuery
    ? playlists.filter((playlist) => playlist.title.toLowerCase().includes(normalizedSidebarQuery))
    : playlists;

  const normalizedVideoQuery = videoQuery.trim().toLowerCase();
  const videoEntries = active
    ? active.videos
        .map((video, index) => ({ video, index }))
        .filter(
          ({ video }) =>
            !normalizedVideoQuery ||
            video.title.toLowerCase().includes(normalizedVideoQuery) ||
            video.channel.toLowerCase().includes(normalizedVideoQuery),
        )
    : [];
  const canReorder = Boolean(active) && normalizedVideoQuery.length === 0 && (active?.videos.length ?? 0) > 1;
  const totalDuration = active ? active.videos.reduce((total, video) => total + (video.duration ?? 0), 0) : 0;

  const modalPlaylist = modal && 'playlistId' in modal ? playlists.find((playlist) => playlist.id === modal.playlistId) ?? null : null;
  const suggestedAccent = nextAccent(playlists);

  function handlePlayAll(shuffle: boolean) {
    if (!active || active.videos.length === 0) return;
    const url = buildQueueUrl(
      active.videos.map((video) => video.videoId),
      { shuffle },
    );
    if (!url) return;
    void openExternal(url);
    if (active.videos.length > MAX_QUEUE_SIZE) {
      toast.show(
        shuffle
          ? `YouTube queues ${MAX_QUEUE_SIZE} shuffled videos from this playlist.`
          : `YouTube queues the first ${MAX_QUEUE_SIZE} videos.`,
      );
    }
  }

  async function handleMove(index: number, direction: -1 | 1) {
    if (!activeId) return;
    const target = index + direction;
    try {
      await moveVideo(activeId, index, target);
    } catch (cause) {
      toast.show(errorMessage(cause));
    }
  }

  async function handleMoveToEdge(index: number, edge: 'start' | 'end') {
    if (!active || !activeId) return;
    const target = edge === 'start' ? 0 : active.videos.length - 1;
    if (index === target) return;
    try {
      await moveVideo(activeId, index, target);
    } catch (cause) {
      toast.show(errorMessage(cause, "Couldn't reorder that video."));
    }
  }

  async function handleSort(key: VideoSortKey) {
    if (!active || active.videos.length < 2) return;
    const playlistId = active.id;
    setDragIndex(null);
    setOverIndex(null);
    try {
      const result = await sortPlaylistVideos(playlistId, key);
      if (!result.sorted) {
        if (key.startsWith('date-') && new Set(active.videos.map((video) => video.addedAt ?? 0)).size <= 1) {
          toast.show('All videos have the same date added');
        } else {
          toast.show('Already in that order');
        }
        return;
      }
      const label = VIDEO_SORT_OPTIONS.find((option) => option.value === key)?.label ?? 'Sorted';
      toast.show(`Sorted: ${label}`, {
        actionLabel: 'Undo',
        onAction: () => {
          void setVideoOrder(playlistId, result.previousIds).catch((cause: unknown) => {
            toast.show(errorMessage(cause, "Couldn't undo that."));
          });
        },
      });
    } catch (cause) {
      toast.show(errorMessage(cause, "Couldn't sort that playlist."));
    }
  }

  async function handleRestoreOrder() {
    if (!activeId) return;
    try {
      const restored = await restorePreSortOrder(activeId);
      toast.show(restored ? 'Restored original order' : 'Original order is no longer available');
    } catch (cause) {
      toast.show(errorMessage(cause, "Couldn't restore the original order."));
    }
  }

  async function handleRemove(videoId: string) {
    if (!active) return;
    const playlistId = active.id;
    const playlistTitle = active.title;
    try {
      const removed = await removeVideo(playlistId, videoId);
      if (!removed) return;
      toast.show(`Removed from “${playlistTitle}”`, {
        actionLabel: 'Undo',
        onAction: () => {
          void restoreVideo(playlistId, removed.video, removed.index).catch((cause: unknown) => {
            toast.show(errorMessage(cause, "Couldn't undo that."));
          });
        },
      });
    } catch (cause) {
      toast.show(errorMessage(cause));
    }
  }

  function handleDragStart(event: DragEvent<HTMLSpanElement>, index: number) {
    if (!canReorder) {
      event.preventDefault();
      return;
    }
    event.dataTransfer.effectAllowed = 'move';
    event.dataTransfer.setData('text/plain', String(index));
    const row = event.currentTarget.closest('li');
    if (row) event.dataTransfer.setDragImage(row, 28, 28);
    setDragIndex(index);
    setOverIndex(index);
  }

  function handleDragOver(event: DragEvent<HTMLLIElement>, index: number) {
    if (dragIndex === null) return;
    event.preventDefault();
    event.dataTransfer.dropEffect = 'move';
    if (overIndex !== index) setOverIndex(index);
    const container = mainRef.current;
    if (!container) return;
    const rect = container.getBoundingClientRect();
    const edge = 90;
    if (event.clientY < rect.top + edge) {
      const intensity = Math.min((rect.top + edge - event.clientY) / edge, 1);
      container.scrollBy({ top: -Math.ceil(18 * intensity) });
    } else if (event.clientY > rect.bottom - edge) {
      const intensity = Math.min((event.clientY - (rect.bottom - edge)) / edge, 1);
      container.scrollBy({ top: Math.ceil(18 * intensity) });
    }
  }

  function handleDrop(event: DragEvent<HTMLLIElement>, index: number) {
    event.preventDefault();
    const from = dragIndex;
    setDragIndex(null);
    setOverIndex(null);
    if (from === null || from === index || !activeId) return;
    void moveVideo(activeId, from, index).catch((cause: unknown) => {
      toast.show(errorMessage(cause, "Couldn't reorder that video."));
    });
  }

  function handleDragEnd() {
    setDragIndex(null);
    setOverIndex(null);
  }

  function handleSaved(playlist: NonNullable<typeof active>, created: boolean) {
    setModal(null);
    if (created) {
      selectPlaylist(playlist.id);
      toast.show(`Created “${playlist.title}”`);
    } else {
      toast.show('Playlist updated');
    }
  }

  function handleImported(playlistId: string) {
    selectPlaylist(playlistId);
    setModal(null);
  }

  function handleRestored(playlistId: string) {
    selectPlaylist(playlistId);
    setModal(null);
  }

  return (
    <div className="min-h-dvh bg-canvas text-ink lg:flex lg:h-dvh lg:overflow-hidden">
      <aside className="hidden w-[304px] shrink-0 flex-col border-r border-line bg-surface lg:flex">
        <div className="px-5 pb-4 pt-5">
          <Wordmark />
          <p className="mt-1.5 text-xs text-muted">Your local video shelf</p>
        </div>

        <div className="px-4">
          <Button onClick={() => setModal({ kind: 'create' })} className="w-full">
            <Plus size={17} weight="bold" />
            New playlist
          </Button>
        </div>

        <div className="mt-6 flex items-center justify-between px-5">
          <h2 className="eyebrow text-muted">Playlists</h2>
          <span className="font-mono text-[11px] tabular-nums text-muted">{playlists.length}</span>
        </div>

        {playlists.length > 5 ? (
          <div className="relative mt-2.5 px-4">
            <MagnifyingGlass
              size={15}
              weight="bold"
              aria-hidden="true"
              className="pointer-events-none absolute left-7 top-1/2 -translate-y-1/2 text-muted"
            />
            <input
              value={sidebarQuery}
              onChange={(event) => setSidebarQuery(event.target.value)}
              placeholder="Filter playlists"
              aria-label="Filter playlists"
              className="h-9 w-full rounded-full border border-line bg-canvas pl-8 pr-8 text-xs text-ink placeholder:text-muted transition-colors hover:border-line-strong focus:border-brand"
            />
            {sidebarQuery ? (
              <button
                type="button"
                onClick={() => setSidebarQuery('')}
                aria-label="Clear playlist filter"
                className="absolute right-6 top-1/2 grid size-6 -translate-y-1/2 place-items-center rounded-full text-muted hover:bg-sunken hover:text-ink"
              >
                <X size={12} weight="bold" />
              </button>
            ) : null}
          </div>
        ) : null}

        <nav aria-label="Playlists" className="mt-2.5 min-h-0 flex-1 overflow-y-auto px-3 pb-4">
          {loading ? (
            <div className="space-y-1.5 px-1 pt-1" aria-label="Loading playlists">
              {[0, 1, 2, 3].map((row) => (
                <div key={row} className="flex items-center gap-3 rounded-2xl px-1.5 py-2">
                  <div className="size-10 animate-pulse rounded-xl bg-sunken" />
                  <div className="flex-1 space-y-2">
                    <div className="h-3 w-3/4 animate-pulse rounded-full bg-sunken" />
                    <div className="h-2.5 w-1/3 animate-pulse rounded-full bg-sunken" />
                  </div>
                </div>
              ))}
            </div>
          ) : filteredPlaylists.length > 0 ? (
            <ul className="space-y-1">
              {filteredPlaylists.map((playlist) => {
                const isActive = playlist.id === activeId;
                return (
                  <li key={playlist.id}>
                    <button
                      type="button"
                      onClick={() => selectPlaylist(playlist.id)}
                      aria-current={isActive ? 'page' : undefined}
                      className={cx(
                        'group flex w-full items-center gap-3 rounded-2xl px-2.5 py-2 text-left transition-colors',
                        isActive ? 'bg-brand-soft text-ink shadow-card ring-1 ring-inset ring-brand/20' : 'text-ink hover:bg-sunken',
                      )}
                    >
                      <PlaylistCover playlist={playlist} className="size-10 rounded-xl" iconClassName="size-3.5" />
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-[13.5px] font-semibold">{playlist.title}</span>
                        <span className="block text-xs text-muted">{pluralize(playlist.videos.length, 'video')}</span>
                      </span>
                      {isActive ? <span className="mr-1 size-1.5 shrink-0 rounded-full bg-brand" aria-hidden="true" /> : null}
                    </button>
                  </li>
                );
              })}
            </ul>
          ) : playlists.length === 0 ? (
            <p className="px-2 pt-3 text-xs leading-relaxed text-muted">Nothing here yet. Start with a new playlist.</p>
          ) : (
            <p className="px-2 pt-3 text-xs leading-relaxed text-muted">No playlists match “{sidebarQuery.trim()}”.</p>
          )}
        </nav>

        <div className="border-t border-line p-4">
          <div className="rounded-2xl border border-line bg-canvas p-3.5">
            <div className="flex items-center gap-2 text-xs font-semibold text-ink">
              <LockSimple size={15} weight="bold" className="text-brand" />
              Local & private
            </div>
            <p className="mt-1.5 text-xs leading-relaxed text-muted">Everything stays in this browser. No account, no cloud.</p>
            <button
              type="button"
              onClick={() => setModal({ kind: 'backup' })}
              className="mt-3 inline-flex items-center gap-1.5 text-xs font-semibold text-ink underline decoration-line-strong underline-offset-4 transition-colors hover:decoration-ink"
            >
              Backup & restore
              <ArrowUpRight size={13} weight="bold" />
            </button>
          </div>
        </div>
      </aside>

      <div className="flex min-h-dvh min-w-0 flex-1 flex-col lg:h-dvh lg:min-h-0 lg:overflow-hidden">
        <div className="border-b border-line bg-surface lg:hidden">
          <div className="flex items-center justify-between px-4 py-3 sm:px-6">
            <Wordmark compact />
            <div className="flex items-center gap-0.5">
              <button
                type="button"
                onClick={() => setModal({ kind: 'backup' })}
                aria-label="Backup and restore"
                title="Backup & restore"
                className="grid size-9 place-items-center rounded-full text-ink-soft transition-colors hover:bg-sunken hover:text-ink"
              >
                <LockSimple size={17} weight="bold" />
              </button>
              <ThemeToggle theme={theme} onToggle={toggleTheme} />
            </div>
          </div>
          <div className="no-scrollbar flex items-center gap-2 overflow-x-auto px-4 pb-3 sm:px-6">
            {playlists.map((playlist) => {
              const isActive = playlist.id === activeId;
              return (
                <button
                  key={playlist.id}
                  type="button"
                  onClick={() => selectPlaylist(playlist.id)}
                  aria-current={isActive ? 'page' : undefined}
                  className={cx(
                    'inline-flex shrink-0 items-center gap-2 rounded-full border py-1 pl-1 pr-3.5 text-xs font-semibold transition-colors',
                    isActive
                      ? 'border-brand/30 bg-brand-soft text-ink'
                      : 'border-line bg-canvas text-ink-soft hover:border-line-strong hover:text-ink',
                  )}
                >
                  <PlaylistCover playlist={playlist} className="size-7 rounded-full" iconClassName="size-3" />
                  <span className="max-w-[9.5rem] truncate">{playlist.title}</span>
                </button>
              );
            })}
            <button
              type="button"
              onClick={() => setModal({ kind: 'create' })}
              className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-full border border-dashed border-line-strong px-3.5 text-xs font-semibold text-ink-soft transition-colors hover:border-ink hover:text-ink"
            >
              <Plus size={14} weight="bold" />
              New
            </button>
          </div>
        </div>

        <main ref={mainRef} className="min-h-0 min-w-0 flex-1 overflow-y-auto">
          <div className="mx-auto w-full max-w-[1160px] px-5 pb-24 pt-6 sm:px-8 lg:px-10 lg:pt-8">
            <header className="flex items-center justify-between gap-3">
              <div className="flex min-w-0 items-center gap-2.5 text-xs">
                <span className="eyebrow hidden text-muted sm:inline">Library</span>
                {active ? (
                  <>
                    <span className="hidden text-line-strong sm:inline" aria-hidden="true">
                      /
                    </span>
                    <span className="truncate font-medium text-ink-soft">{active.title}</span>
                  </>
                ) : null}
              </div>
              <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
                <div className="hidden lg:block">
                  <ThemeToggle theme={theme} onToggle={toggleTheme} />
                </div>
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => setModal({ kind: 'import' })}
                  title="Import a public YouTube playlist"
                >
                  <ArrowDown size={15} weight="bold" />
                  Import
                </Button>
                {active ? (
                  <Button size="sm" onClick={() => setModal({ kind: 'add-video', playlistId: active.id })}>
                    <Plus size={15} weight="bold" />
                    Add video
                  </Button>
                ) : null}
              </div>
            </header>

            {loading ? (
              <LibrarySkeleton />
            ) : error ? (
              <div role="alert" className="mt-10 rounded-[28px] border border-line bg-surface p-8 text-center shadow-card">
                <h1 className="font-display text-3xl font-bold tracking-[-0.04em]">Couldn’t open your library</h1>
                <p className="mx-auto mt-2 max-w-md text-sm leading-relaxed text-muted">{error}</p>
                <Button className="mt-6" onClick={() => window.location.reload()}>
                  Try again
                </Button>
              </div>
            ) : !active ? (
              <EmptyLibrary onCreate={() => setModal({ kind: 'create' })} onImport={() => setModal({ kind: 'import' })} />
            ) : (
              <>
                <section className="animate-rise pt-8 sm:pt-10">
                  <div className="flex flex-col gap-6 sm:flex-row sm:items-start sm:gap-7 lg:gap-8">
                    <PlaylistCover
                      playlist={active}
                      lazy={false}
                      iconClassName="size-12"
                      className="size-32 rounded-[26px] shadow-pop sm:size-40 lg:size-44"
                    />

                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
                        <span className="eyebrow text-muted">{active.sourceUrl ? 'Imported playlist' : 'Playlist'}</span>
                        {active.sourceUrl ? (
                          <a
                            href={active.sourceUrl}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-1 text-xs font-medium text-ink-soft underline decoration-line-strong underline-offset-2 transition-colors hover:text-ink"
                          >
                            View on YouTube
                            <ArrowUpRight size={12} weight="bold" />
                          </a>
                        ) : null}
                      </div>

                      <h1 className="mt-2 break-words font-display text-[clamp(2.3rem,5vw,4rem)] font-extrabold leading-[0.96] tracking-[-0.05em] text-balance">
                        {active.title}
                      </h1>

                      {active.description ? (
                        <p className="mt-3 line-clamp-3 max-w-2xl whitespace-pre-line text-sm leading-relaxed text-ink-soft">
                          {active.description}
                        </p>
                      ) : null}

                      <div className="mt-4 flex flex-wrap items-center gap-x-3 gap-y-1.5 text-xs text-muted">
                        <span className="inline-flex items-center gap-1.5">
                          <FilmSlate size={14} weight="bold" />
                          {pluralize(active.videos.length, 'video')}
                        </span>
                        {totalDuration > 0 ? (
                          <>
                            <span className="text-line-strong" aria-hidden="true">
                              /
                            </span>
                            <span className="inline-flex items-center gap-1.5">
                              <Clock size={14} weight="bold" />
                              {formatTotalDuration(totalDuration)}
                            </span>
                          </>
                        ) : null}
                        <span className="text-line-strong" aria-hidden="true">
                          /
                        </span>
                        <span>Updated {formatRelativeTime(active.updatedAt)}</span>
                      </div>

                      <div className="mt-5 flex flex-wrap items-center gap-2">
                        <Button onClick={() => handlePlayAll(false)} disabled={active.videos.length === 0}>
                          <Play size={16} weight="fill" />
                          Play all
                        </Button>
                        <Button variant="secondary" onClick={() => handlePlayAll(true)} disabled={active.videos.length === 0}>
                          <Shuffle size={16} weight="bold" />
                          Shuffle
                        </Button>
                        <span className="mx-1 hidden h-6 w-px bg-line sm:block" aria-hidden="true" />
                        <IconButton label="Edit playlist" onClick={() => setModal({ kind: 'edit', playlistId: active.id })}>
                          <PencilSimple size={18} />
                        </IconButton>
                        <IconButton label="Delete playlist" tone="danger" onClick={() => setModal({ kind: 'delete', playlistId: active.id })}>
                          <Trash size={18} />
                        </IconButton>
                      </div>
                    </div>
                  </div>
                </section>

                <section aria-labelledby="video-list-heading" className="mt-9 border-t border-line pt-5 sm:mt-11">
                  <div className="sticky top-0 z-20 -mx-2 flex flex-col gap-3 rounded-2xl border border-line bg-canvas/95 px-3 py-2.5 shadow-card backdrop-blur sm:flex-row sm:items-center sm:justify-between">
                    <div className="flex items-baseline gap-2.5">
                      <h2 id="video-list-heading" className="eyebrow text-ink-soft">
                        Videos
                      </h2>
                      <span className="font-mono text-[11px] tabular-nums text-muted">
                        {normalizedVideoQuery ? `${videoEntries.length} of ${active.videos.length}` : active.videos.length}
                      </span>
                    </div>

                    {active.videos.length > 0 ? (
                      <div className="flex flex-wrap items-center gap-2 sm:justify-end">
                        <span className="hidden max-w-[15rem] text-right text-[11px] leading-snug text-muted xl:inline">
                          {normalizedVideoQuery
                            ? 'Clear the filter to reorder.'
                            : active.videos.length > 1
                              ? 'Drag rows, use arrows, or sort the list.'
                              : ''}
                        </span>
                        {active.preSortOrder?.length ? (
                          <button
                            type="button"
                            onClick={() => void handleRestoreOrder()}
                            title="Restore the order from before sorting"
                            className="inline-flex h-9 shrink-0 items-center justify-center gap-1.5 rounded-full border border-line bg-surface px-3 text-xs font-medium text-ink-soft transition-colors hover:border-line-strong hover:text-ink"
                          >
                            <ArrowCounterClockwise size={14} weight="bold" />
                            Restore order
                          </button>
                        ) : null}
                        <div className="relative w-full sm:w-36">
                          <span
                            aria-hidden="true"
                            className="pointer-events-none absolute inset-y-0 left-3 flex items-center text-muted"
                          >
                            <ArrowsDownUp size={15} weight="bold" />
                          </span>
                          <select
                            aria-label="Sort playlist"
                            title={normalizedVideoQuery ? 'Clear the filter to sort' : 'Sort playlist'}
                            value=""
                            disabled={active.videos.length < 2 || normalizedVideoQuery.length > 0}
                            onChange={(event) => {
                              const key = event.target.value as VideoSortKey;
                              if (key) void handleSort(key);
                            }}
                            className="h-9 w-full appearance-none rounded-full border border-line bg-surface pl-9 pr-9 text-xs font-medium text-ink transition-colors hover:border-line-strong focus:border-brand disabled:cursor-not-allowed disabled:opacity-45"
                          >
                            <option value="" disabled>
                              Sort
                            </option>
                            {VIDEO_SORT_OPTIONS.map((option) => (
                              <option key={option.value} value={option.value}>
                                {option.label}
                              </option>
                            ))}
                          </select>
                          <span
                            aria-hidden="true"
                            className="pointer-events-none absolute inset-y-0 right-3 flex items-center text-muted"
                          >
                            <CaretDown size={13} weight="bold" />
                          </span>
                        </div>
                        <div className="relative w-full sm:w-56">
                          <span
                            aria-hidden="true"
                            className="pointer-events-none absolute inset-y-0 left-3 flex items-center text-muted"
                          >
                            <MagnifyingGlass size={15} weight="bold" />
                          </span>
                          <input
                            value={videoQuery}
                            onChange={(event) => {
                              setVideoQuery(event.target.value);
                              setDragIndex(null);
                              setOverIndex(null);
                            }}
                            placeholder="Filter videos"
                            aria-label="Filter videos in this playlist"
                            className="h-9 w-full rounded-full border border-line bg-surface pl-9 pr-9 text-xs text-ink placeholder:text-muted transition-colors hover:border-line-strong focus:border-brand"
                          />
                          {videoQuery ? (
                            <button
                              type="button"
                              onClick={() => setVideoQuery('')}
                              aria-label="Clear video filter"
                              className="absolute right-2.5 top-1/2 grid size-6 -translate-y-1/2 place-items-center rounded-full text-muted hover:bg-sunken hover:text-ink"
                            >
                              <X size={12} weight="bold" />
                            </button>
                          ) : null}
                        </div>
                      </div>
                    ) : null}
                  </div>

                  {active.videos.length === 0 ? (
                    <div className="mt-5 rounded-[28px] border border-dashed border-line-strong bg-surface/60 px-6 py-14 text-center">
                      <div className="mx-auto grid size-16 place-items-center rounded-2xl bg-sunken text-ink-soft">
                        <FilmSlate size={28} />
                      </div>
                      <h3 className="mt-4 font-display text-2xl font-bold tracking-[-0.035em]">This shelf is empty</h3>
                      <p className="mx-auto mt-2 max-w-sm text-sm leading-relaxed text-muted">
                        Add a YouTube video by link, or bring in a playlist in one go.
                      </p>
                      <div className="mt-6 flex flex-wrap justify-center gap-2.5">
                        <Button onClick={() => setModal({ kind: 'add-video', playlistId: active.id })}>
                          <Plus size={16} weight="bold" />
                          Add video
                        </Button>
                        <Button variant="secondary" onClick={() => setModal({ kind: 'import' })}>
                          <ArrowDown size={16} weight="bold" />
                          Import playlist
                        </Button>
                      </div>
                    </div>
                  ) : videoEntries.length === 0 ? (
                    <div className="mt-5 rounded-[28px] border border-dashed border-line-strong px-6 py-12 text-center">
                      <div className="mx-auto grid size-12 place-items-center rounded-2xl bg-sunken text-ink-soft">
                        <MagnifyingGlass size={22} />
                      </div>
                      <h3 className="mt-3.5 font-display text-xl font-bold tracking-[-0.03em]">No videos match “{videoQuery.trim()}”</h3>
                      <p className="mt-1.5 text-sm text-muted">Try a different title or channel.</p>
                      <Button variant="secondary" size="sm" className="mt-5" onClick={() => setVideoQuery('')}>
                        Clear filter
                      </Button>
                    </div>
                  ) : (
                    <>
                      <ol className="mt-4 space-y-2.5" aria-label={`Videos in ${active.title}`}>
                        {videoEntries.map(({ video, index }, displayIndex) => (
                          <VideoRow
                            key={video.videoId}
                            video={video}
                            index={index}
                            displayIndex={displayIndex}
                            total={active.videos.length}
                            canReorder={canReorder}
                            dragging={dragIndex === index}
                            dropTarget={dragIndex !== null && overIndex === index && dragIndex !== index}
                            onPlay={() => void openWatch(video.videoId)}
                            onMove={(direction) => void handleMove(index, direction)}
                            onMoveToStart={() => void handleMoveToEdge(index, 'start')}
                            onMoveToEnd={() => void handleMoveToEdge(index, 'end')}
                            onRemove={() => void handleRemove(video.videoId)}
                            onDragStart={(event) => handleDragStart(event, index)}
                            onDragOver={(event) => handleDragOver(event, index)}
                            onDrop={(event) => handleDrop(event, index)}
                            onDragEnd={handleDragEnd}
                          />
                        ))}
                      </ol>
                      <p className="mt-7 text-center font-mono text-[10px] uppercase tracking-[0.16em] text-muted">
                        End of shelf · {pluralize(active.videos.length, 'video')}
                      </p>
                    </>
                  )}
                </section>
              </>
            )}
          </div>
        </main>
      </div>

      {modal?.kind === 'create' ? (
        <PlaylistEditorDialog
          suggestedAccent={suggestedAccent}
          onClose={() => setModal(null)}
          onSaved={handleSaved}
        />
      ) : null}

      {modal?.kind === 'edit' && modalPlaylist ? (
        <PlaylistEditorDialog
          key={modalPlaylist.id}
          playlist={modalPlaylist}
          suggestedAccent={suggestedAccent}
          onClose={() => setModal(null)}
          onSaved={handleSaved}
        />
      ) : null}

      {modal?.kind === 'add-video' && modalPlaylist ? (
        <AddVideoDialog playlist={modalPlaylist} onClose={() => setModal(null)} />
      ) : null}

      {modal?.kind === 'import' ? (
        <ImportPlaylistDialog playlists={playlists} onClose={() => setModal(null)} onImported={handleImported} />
      ) : null}

      {modal?.kind === 'delete' && modalPlaylist ? (
        <DeletePlaylistDialog playlist={modalPlaylist} onClose={() => setModal(null)} onDeleted={() => setModal(null)} />
      ) : null}

      {modal?.kind === 'backup' ? (
        <BackupDialog playlists={playlists} onClose={() => setModal(null)} onRestored={handleRestored} />
      ) : null}
    </div>
  );
}

export default function App() {
  return (
    <ToastProvider>
      <LibraryApp />
    </ToastProvider>
  );
}
