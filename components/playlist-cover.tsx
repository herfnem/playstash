import { Play } from '@phosphor-icons/react';
import type { CSSProperties } from 'react';
import { accentFor } from '../lib/accents';
import { cx } from '../lib/cx';
import type { Playlist } from '../lib/types';
import { thumbnailUrl } from '../lib/youtube';

function CoverThumb({
  videoId,
  lazy,
  className,
  roundedClassName,
}: {
  videoId: string;
  lazy: boolean;
  className?: string;
  roundedClassName?: string;
}) {
  return (
    <div className={cx('cover-grid relative overflow-hidden', roundedClassName, className)}>
      <img
        src={thumbnailUrl(videoId)}
        alt=""
        loading={lazy ? 'lazy' : 'eager'}
        decoding="async"
        className="h-full w-full object-cover"
        onError={(event) => {
          event.currentTarget.style.opacity = '0';
        }}
      />
    </div>
  );
}

export function PlaylistCover({
  playlist,
  className,
  iconClassName = 'size-5',
  lazy = true,
}: {
  playlist: Pick<Playlist, 'accent' | 'videos'>;
  className?: string;
  iconClassName?: string;
  lazy?: boolean;
}) {
  const accent = accentFor(playlist.accent);
  const style = {
    '--accent-from': accent.from,
    '--accent-to': accent.to,
  } as CSSProperties;
  const videos = playlist.videos.slice(0, 4);
  const count = videos.length;

  let content;
  if (count === 0) {
    content = (
      <div className="flex h-full w-full items-center justify-center bg-[radial-gradient(circle_at_28%_18%,rgba(255,255,255,0.38),transparent_55%)]">
        <Play weight="fill" className={cx('text-white drop-shadow-[0_2px_8px_rgba(0,0,0,0.22)]', iconClassName)} />
      </div>
    );
  } else if (count === 1) {
    content = <CoverThumb videoId={videos[0].videoId} lazy={lazy} className="h-full w-full" />;
  } else if (count === 2) {
    content = (
      <div className="grid h-full w-full grid-rows-2 gap-[3%] p-[3%]">
        {videos.map((video) => (
          <CoverThumb key={video.videoId} videoId={video.videoId} lazy={lazy} className="h-full w-full" roundedClassName="rounded-[10%]" />
        ))}
      </div>
    );
  } else if (count === 3) {
    content = (
      <div className="grid h-full w-full grid-cols-2 grid-rows-2 gap-[3%] p-[3%]">
        <CoverThumb
          videoId={videos[0].videoId}
          lazy={lazy}
          className="col-span-2 h-full w-full"
          roundedClassName="rounded-[9%]"
        />
        <CoverThumb videoId={videos[1].videoId} lazy={lazy} className="h-full w-full" roundedClassName="rounded-[14%]" />
        <CoverThumb videoId={videos[2].videoId} lazy={lazy} className="h-full w-full" roundedClassName="rounded-[14%]" />
      </div>
    );
  } else {
    content = (
      <div className="grid h-full w-full grid-cols-2 grid-rows-2 gap-[3%] p-[3%]">
        {videos.map((video) => (
          <CoverThumb key={video.videoId} videoId={video.videoId} lazy={lazy} className="h-full w-full" roundedClassName="rounded-[16%]" />
        ))}
      </div>
    );
  }

  return (
    <div
      style={style}
      aria-hidden="true"
      className={cx('cover-grid relative isolate aspect-square shrink-0 overflow-hidden ring-1 ring-inset ring-black/10', className)}
    >
      {content}
    </div>
  );
}
