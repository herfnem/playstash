import type { Video } from './types';

export type VideoSortKey =
  | 'title-asc'
  | 'title-desc'
  | 'channel-asc'
  | 'channel-desc'
  | 'duration-asc'
  | 'duration-desc'
  | 'date-asc'
  | 'date-desc';

export const VIDEO_SORT_OPTIONS: readonly { value: VideoSortKey; label: string }[] = [
  { value: 'title-asc', label: 'Title A–Z' },
  { value: 'title-desc', label: 'Title Z–A' },
  { value: 'channel-asc', label: 'Channel A–Z' },
  { value: 'channel-desc', label: 'Channel Z–A' },
  { value: 'duration-asc', label: 'Duration: shortest' },
  { value: 'duration-desc', label: 'Duration: longest' },
  { value: 'date-desc', label: 'Date added: newest' },
  { value: 'date-asc', label: 'Date added: oldest' },
];

export function sortVideos(videos: readonly Video[], key: VideoSortKey): Video[] {
  const direction = key.endsWith('-desc') ? -1 : 1;
  const field = key.slice(0, key.lastIndexOf('-')) as 'title' | 'channel' | 'duration' | 'date';

  return [...videos].sort((a, b) => {
    if (field === 'duration') {
      if (a.duration === undefined && b.duration === undefined) return 0;
      if (a.duration === undefined) return 1;
      if (b.duration === undefined) return -1;
      return (a.duration - b.duration) * direction;
    }
    if (field === 'date') {
      return ((a.addedAt ?? 0) - (b.addedAt ?? 0)) * direction;
    }
    return a[field].localeCompare(b[field], undefined, { numeric: true, sensitivity: 'base' }) * direction;
  });
}
