import { ArrowDown, ArrowLineDown, ArrowLineUp, ArrowUp, DotsSixVertical, Play, Trash } from '@phosphor-icons/react';
import type { DragEvent } from 'react';
import { IconButton } from '../../components/ui';
import { cx } from '../../lib/cx';
import { formatClock } from '../../lib/format';
import type { Video } from '../../lib/types';
import { thumbnailUrl } from '../../lib/youtube';

interface VideoRowProps {
  video: Video;
  index: number;
  displayIndex: number;
  total: number;
  canReorder: boolean;
  dragging: boolean;
  dropTarget: boolean;
  onPlay: () => void;
  onMove: (direction: -1 | 1) => void;
  onMoveToStart: () => void;
  onMoveToEnd: () => void;
  onRemove: () => void;
  onDragStart: (event: DragEvent<HTMLSpanElement>) => void;
  onDragOver: (event: DragEvent<HTMLLIElement>) => void;
  onDrop: (event: DragEvent<HTMLLIElement>) => void;
  onDragEnd: () => void;
}

export function VideoRow({
  video,
  index,
  displayIndex,
  total,
  canReorder,
  dragging,
  dropTarget,
  onPlay,
  onMove,
  onMoveToStart,
  onMoveToEnd,
  onRemove,
  onDragStart,
  onDragOver,
  onDrop,
  onDragEnd,
}: VideoRowProps) {
  return (
    <li
      style={{ animationDelay: `${Math.min(displayIndex, 10) * 28}ms` }}
      onDragOver={onDragOver}
      onDrop={onDrop}
      className={cx(
        'animate-rise flex flex-wrap items-center gap-x-3 gap-y-2 rounded-[22px] border border-line bg-surface p-2.5 transition-[border-color,box-shadow,opacity] duration-150 hover:border-line-strong hover:shadow-card sm:flex-nowrap sm:p-3',
        dragging && 'opacity-40',
        dropTarget && 'border-brand shadow-card ring-2 ring-brand/25',
      )}
    >
      <span
        aria-hidden="true"
        draggable={canReorder}
        title={canReorder ? 'Drag to reorder' : undefined}
        onDragStart={onDragStart}
        onDragEnd={onDragEnd}
        className={cx(
          'hidden size-8 shrink-0 place-items-center rounded-full text-muted transition-colors sm:grid',
          canReorder ? 'cursor-grab hover:bg-sunken hover:text-ink active:cursor-grabbing' : 'opacity-20',
        )}
      >
        <DotsSixVertical size={18} weight="bold" />
      </span>

      <span aria-hidden="true" className="hidden w-6 shrink-0 text-right font-mono text-[11px] font-medium tabular-nums text-muted md:block">
        {String(displayIndex + 1).padStart(2, '0')}
      </span>

      <button
        type="button"
        onClick={onPlay}
        aria-label={`Play ${video.title} on YouTube`}
        className="group/thumb relative aspect-video w-28 shrink-0 overflow-hidden rounded-xl bg-sunken ring-1 ring-inset ring-black/10 sm:w-36 xl:w-40"
      >
        <img
          src={thumbnailUrl(video.videoId)}
          alt=""
          loading="lazy"
          decoding="async"
          draggable={false}
          className="h-full w-full object-cover transition-transform duration-500 ease-out group-hover/thumb:scale-[1.04]"
          onError={(event) => {
            event.currentTarget.style.opacity = '0';
          }}
        />
        <span className="absolute inset-0 grid place-items-center bg-black/25 opacity-0 transition-opacity duration-200 group-hover/thumb:opacity-100 group-focus-visible/thumb:opacity-100">
          <span className="grid size-9 place-items-center rounded-full bg-white/95 text-[#1a1713] shadow-lg">
            <Play size={15} weight="fill" className="translate-x-px" />
          </span>
        </span>
        {video.duration ? (
          <span className="absolute bottom-1.5 right-1.5 rounded-md bg-black/80 px-1.5 py-0.5 font-mono text-[10px] font-medium leading-none text-white">
            {formatClock(video.duration)}
          </span>
        ) : null}
      </button>

      <div className="min-w-[7.5rem] flex-1 py-0.5">
        <button
          type="button"
          onClick={onPlay}
          title={video.title}
          className="line-clamp-2 text-left text-[13.5px] font-semibold leading-snug text-ink decoration-1 underline-offset-2 transition-colors hover:underline sm:text-sm"
        >
          {video.title}
        </button>
        <p className="mt-1 truncate text-xs text-muted">{video.channel}</p>
      </div>

      <div className="flex w-full items-center justify-end gap-0.5 border-t border-line/70 pt-1.5 sm:w-auto sm:border-0 sm:pt-0">
        <IconButton
          label={`Move ${video.title} to top`}
          onClick={onMoveToStart}
          disabled={!canReorder || index === 0}
          size="sm"
        >
          <ArrowLineUp size={16} weight="bold" />
        </IconButton>
        <IconButton
          label={`Move ${video.title} up`}
          onClick={() => onMove(-1)}
          disabled={!canReorder || index === 0}
          size="sm"
        >
          <ArrowUp size={16} weight="bold" />
        </IconButton>
        <IconButton
          label={`Move ${video.title} down`}
          onClick={() => onMove(1)}
          disabled={!canReorder || index === total - 1}
          size="sm"
        >
          <ArrowDown size={16} weight="bold" />
        </IconButton>
        <IconButton
          label={`Move ${video.title} to bottom`}
          onClick={onMoveToEnd}
          disabled={!canReorder || index === total - 1}
          size="sm"
        >
          <ArrowLineDown size={16} weight="bold" />
        </IconButton>
        <span className="mx-1 hidden h-5 w-px bg-line sm:block" aria-hidden="true" />
        <IconButton label={`Remove ${video.title} from playlist`} tone="danger" onClick={onRemove} size="sm">
          <Trash size={16} />
        </IconButton>
      </div>
    </li>
  );
}
