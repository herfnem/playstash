import { describe, expect, it } from 'vitest';
import { mergeVideos } from '../lib/schema';
import type { Video } from '../lib/types';

function video(id: string, title = id): Video {
  return { videoId: `vid${id.padStart(8, '0')}`, title, channel: 'Channel', duration: 60 };
}

describe('mergeVideos', () => {
  it('appends new videos and skips duplicates from existing and incoming lists', () => {
    const existing = [video('1'), video('2')];
    const result = mergeVideos(existing, [video('2'), video('3'), { ...video('3'), title: 'Duplicate incoming' }, video('4')]);
    expect(result.videos.map((item) => item.videoId)).toEqual([
      'vid00000001',
      'vid00000002',
      'vid00000003',
      'vid00000004',
    ]);
    expect(result).toMatchObject({ added: 2, duplicates: 2, full: 0 });
    expect(existing).toHaveLength(2);
  });

  it('respects the local video limit and reports overflow', () => {
    const existing = [video('1'), video('2')];
    const result = mergeVideos(existing, [video('3'), video('4'), video('5')], 3);
    expect(result.videos.map((item) => item.videoId)).toEqual(['vid00000001', 'vid00000002', 'vid00000003']);
    expect(result).toMatchObject({ added: 1, duplicates: 0, full: 2 });
  });

  it('ignores invalid incoming videos', () => {
    const result = mergeVideos([], [{ videoId: 'bad' }, video('1')]);
    expect(result.videos).toHaveLength(1);
    expect(result.added).toBe(1);
  });
});
