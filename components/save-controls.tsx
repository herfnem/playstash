import { Check, Plus, X } from '@phosphor-icons/react';
import { useEffect, useRef, useState, type FormEvent } from 'react';
import { cx, errorMessage } from '../lib/cx';
import { formatClock, pluralize } from '../lib/format';
import { createPlaylist } from '../lib/library';
import type { Playlist, Video } from '../lib/types';
import { thumbnailUrl } from '../lib/youtube';
import { PlaylistCover } from './playlist-cover';
import { useToast } from './toast';
import { Spinner } from './ui';

export function VideoPreviewCard({
  video,
  size = 'sm',
  onPlay,
}: {
  video: Video;
  size?: 'sm' | 'md';
  onPlay?: () => void;
}) {
  const thumbWidth = size === 'sm' ? 'w-28' : 'w-36';
  const titleSize = size === 'sm' ? 'text-[13px]' : 'text-sm';

  const thumbnail = (
    <>
      <img
        src={thumbnailUrl(video.videoId)}
        alt=""
        className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.04]"
        onError={(event) => {
          event.currentTarget.style.opacity = '0';
        }}
      />
      {video.duration ? (
        <span className="absolute bottom-1 right-1 rounded-md bg-black/80 px-1.5 py-0.5 font-mono text-[10px] font-medium leading-none text-white">
          {formatClock(video.duration)}
        </span>
      ) : null}
    </>
  );

  const thumbClass = cx('group relative aspect-video shrink-0 overflow-hidden rounded-xl bg-sunken ring-1 ring-inset ring-black/10', thumbWidth);

  return (
    <div className="flex items-center gap-3 rounded-2xl border border-line bg-surface p-2.5 shadow-card">
      {onPlay ? (
        <button type="button" onClick={onPlay} aria-label={`Play ${video.title} on YouTube`} className={thumbClass}>
          {thumbnail}
        </button>
      ) : (
        <div className={thumbClass}>{thumbnail}</div>
      )}
      <div className="min-w-0 flex-1">
        <p className={cx('line-clamp-2 font-semibold leading-snug text-ink', titleSize)} title={video.title}>
          {video.title}
        </p>
        <p className="mt-1 truncate text-xs text-muted">{video.channel}</p>
      </div>
    </div>
  );
}

export function PlaylistSaveList({
  playlists,
  video,
  busyPlaylistId,
  onToggle,
}: {
  playlists: Playlist[];
  video: Video;
  busyPlaylistId: string | null;
  onToggle: (playlist: Playlist, saved: boolean) => void;
}) {
  return (
    <ul className="space-y-0.5">
      {playlists.map((playlist) => {
        const saved = playlist.videos.some((item) => item.videoId === video.videoId);
        const busy = busyPlaylistId === playlist.id;
        return (
          <li key={playlist.id}>
            <button
              type="button"
              onClick={() => onToggle(playlist, saved)}
              disabled={busyPlaylistId !== null}
              aria-pressed={saved}
              aria-label={`${saved ? 'Remove from' : 'Save to'} ${playlist.title}`}
              className={cx(
                'group flex w-full items-center gap-3 rounded-2xl border px-2.5 py-2 text-left transition-colors disabled:opacity-60',
                saved ? 'border-mint bg-mint/20 hover:border-mint' : 'border-transparent hover:border-line hover:bg-surface',
              )}
            >
              <PlaylistCover playlist={playlist} className="size-10 rounded-xl" iconClassName="size-3.5" />
              <span className="min-w-0 flex-1">
                <span className="block truncate text-[13px] font-semibold text-ink">{playlist.title}</span>
                <span className="block text-xs text-muted">{pluralize(playlist.videos.length, 'video')}</span>
              </span>
              <span
                aria-hidden="true"
                className={cx(
                  'grid size-8 shrink-0 place-items-center rounded-full border transition-colors',
                  saved
                    ? 'border-transparent bg-mint text-mint-ink'
                    : 'border-line-strong text-ink-soft group-hover:border-ink group-hover:bg-ink group-hover:text-on-ink',
                )}
              >
                {busy ? <Spinner className="size-3.5" /> : saved ? <Check size={14} weight="bold" /> : <Plus size={14} weight="bold" />}
              </span>
            </button>
          </li>
        );
      })}
    </ul>
  );
}

export function NewPlaylistInlineForm({
  draftVideo,
  onCreated,
  onCancel,
}: {
  draftVideo?: Video | null;
  onCreated: (playlist: Playlist) => void;
  onCancel: () => void;
}) {
  const [title, setTitle] = useState('');
  const [busy, setBusy] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const toast = useToast();

  useEffect(() => {
    inputRef.current?.focus();
  }, []);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const cleanTitle = title.trim();
    if (!cleanTitle) {
      inputRef.current?.focus();
      return;
    }
    if (busy) return;

    setBusy(true);
    try {
      const playlist = await createPlaylist({ title: cleanTitle, videos: draftVideo ? [draftVideo] : [] });
      toast.show(draftVideo ? `Saved to ${playlist.title}` : `Created ${playlist.title}`);
      onCreated(playlist);
    } catch (cause) {
      toast.show(errorMessage(cause));
      setBusy(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="rounded-2xl border border-line-strong bg-surface p-2 shadow-card">
      <label htmlFor="playstash-new-playlist" className="sr-only">
        New playlist name
      </label>
      <div className="flex items-center gap-1.5">
        <input
          ref={inputRef}
          id="playstash-new-playlist"
          value={title}
          onChange={(event) => setTitle(event.target.value)}
          placeholder="Playlist name"
          maxLength={80}
          autoComplete="off"
          className="h-9 min-w-0 flex-1 rounded-xl border border-transparent bg-canvas px-3 text-[13px] text-ink placeholder:text-muted focus:border-brand"
        />
        <button
          type="submit"
          disabled={busy || !title.trim()}
          aria-label={draftVideo ? 'Create playlist and save video' : 'Create playlist'}
          title={draftVideo ? 'Create playlist and save this video' : 'Create playlist'}
          className="grid size-9 shrink-0 place-items-center rounded-xl bg-ink text-on-ink transition-opacity hover:opacity-90 disabled:opacity-35"
        >
          {busy ? <Spinner className="size-3.5" /> : <Check size={15} weight="bold" />}
        </button>
        <button
          type="button"
          onClick={onCancel}
          disabled={busy}
          aria-label="Cancel new playlist"
          className="grid size-9 shrink-0 place-items-center rounded-xl text-muted transition-colors hover:bg-sunken hover:text-ink disabled:opacity-40"
        >
          <X size={15} weight="bold" />
        </button>
      </div>
    </form>
  );
}
