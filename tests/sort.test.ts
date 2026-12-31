import { describe, expect, it } from 'vitest';
import { sortVideos } from '../lib/sort';
import type { Video } from '../lib/types';

const videos: Video[] = [
  { videoId: 'aaaaaaaaaaa', title: 'Beta', channel: 'Zed', duration: 300, addedAt: 300 },
  { videoId: 'bbbbbbbbbbb', title: 'alpha', channel: 'Amy' },
  { videoId: 'ccccccccccc', title: 'Gamma 10', channel: 'Amy', duration: 60, addedAt: 100 },
  { videoId: 'ddddddddddd', title: 'Gamma 2', channel: 'Bob', duration: 120, addedAt: 200 },
];

function ids(list: readonly Video[]): string[] {
  return list.map((video) => video.videoId);
}

describe('sortVideos', () => {
  it('sorts titles both directions, case-insensitively and numerically', () => {
    expect(ids(sortVideos(videos, 'title-asc'))).toEqual([
      'bbbbbbbbbbb',
      'aaaaaaaaaaa',
      'ddddddddddd',
      'ccccccccccc',
    ]);
    expect(ids(sortVideos(videos, 'title-desc'))).toEqual([
      'ccccccccccc',
      'ddddddddddd',
      'aaaaaaaaaaa',
      'bbbbbbbbbbb',
    ]);
  });

  it('sorts channels both directions and stays stable on ties', () => {
    expect(ids(sortVideos(videos, 'channel-asc'))).toEqual([
      'bbbbbbbbbbb',
      'ccccccccccc',
      'ddddddddddd',
      'aaaaaaaaaaa',
    ]);
    expect(ids(sortVideos(videos, 'channel-desc'))).toEqual([
      'aaaaaaaaaaa',
      'ddddddddddd',
      'bbbbbbbbbbb',
      'ccccccccccc',
    ]);
  });

  it('sorts durations with missing durations last in both directions', () => {
    expect(ids(sortVideos(videos, 'duration-asc'))).toEqual([
      'ccccccccccc',
      'ddddddddddd',
      'aaaaaaaaaaa',
      'bbbbbbbbbbb',
    ]);
    expect(ids(sortVideos(videos, 'duration-desc'))).toEqual([
      'aaaaaaaaaaa',
      'ddddddddddd',
      'ccccccccccc',
      'bbbbbbbbbbb',
    ]);
  });

  it('sorts by date added, treating legacy videos without a date as oldest', () => {
    expect(ids(sortVideos(videos, 'date-asc'))).toEqual([
      'bbbbbbbbbbb',
      'ccccccccccc',
      'ddddddddddd',
      'aaaaaaaaaaa',
    ]);
    expect(ids(sortVideos(videos, 'date-desc'))).toEqual([
      'aaaaaaaaaaa',
      'ddddddddddd',
      'ccccccccccc',
      'bbbbbbbbbbb',
    ]);
  });

  it('keeps original order for videos with the same date added', () => {
    const sameDay: Video[] = [
      { videoId: 'aaaaaaaaaaa', title: 'First', channel: 'A', addedAt: 500 },
      { videoId: 'bbbbbbbbbbb', title: 'Second', channel: 'B', addedAt: 500 },
      { videoId: 'ccccccccccc', title: 'Third', channel: 'C', addedAt: 500 },
    ];
    expect(ids(sortVideos(sameDay, 'date-asc'))).toEqual(['aaaaaaaaaaa', 'bbbbbbbbbbb', 'ccccccccccc']);
    expect(ids(sortVideos(sameDay, 'date-desc'))).toEqual(['aaaaaaaaaaa', 'bbbbbbbbbbb', 'ccccccccccc']);
  });

  it('does not mutate the input', () => {
    const before = ids(videos);
    sortVideos(videos, 'title-desc');
    expect(ids(videos)).toEqual(before);
  });
});
