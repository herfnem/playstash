import { describe, expect, it } from 'vitest';
import {
  buildQueueUrl,
  extractHtmlTitle,
  MAX_QUEUE_SIZE,
  normalizePlaylistItem,
  parseItemCount,
  parsePlaylistId,
  parseVideoId,
  parseYouTubeContext,
  thumbnailUrl,
  watchUrl,
} from '../lib/youtube';

const ID = 'dQw4w9WgXcQ';
const ID2 = '9bZkp7q19f0';
const PLAYLIST = 'PLFgquLnL59alCl_2TQvOiD5Vgm1hCaGSI';

describe('parseVideoId', () => {
  it.each([
    ID,
    `https://www.youtube.com/watch?v=${ID}`,
    `https://youtube.com/watch?v=${ID}&list=${PLAYLIST}&index=2`,
    `youtube.com/watch?v=${ID}`,
    `https://youtu.be/${ID}?si=abc`,
    `https://www.youtube.com/shorts/${ID}`,
    `https://m.youtube.com/watch?v=${ID}`,
    `https://music.youtube.com/watch?v=${ID}`,
    `https://www.youtube.com/embed/${ID}`,
    `https://www.youtube.com/live/${ID}?feature=share`,
    `https://www.youtube-nocookie.com/embed/${ID}`,
  ])('reads %s', (input) => {
    expect(parseVideoId(input)).toBe(ID);
  });

  it.each([
    '',
    'not a link',
    `https://example.com/watch?v=${ID}`,
    `https://www.youtube.com/watch?v=short`,
    `https://www.youtube.com/playlist?list=${PLAYLIST}`,
    'https://www.youtube.com/watch?v=abcdefghijkl',
    'https://notyoutube.com/watch?v=dQw4w9WgXcQ',
  ])('rejects %s', (input) => {
    expect(parseVideoId(input)).toBeNull();
  });
});

describe('parsePlaylistId', () => {
  it.each([
    PLAYLIST,
    `https://www.youtube.com/playlist?list=${PLAYLIST}`,
    `https://www.youtube.com/watch?v=${ID}&list=${PLAYLIST}`,
    `https://m.youtube.com/playlist?list=${PLAYLIST}`,
    `https://music.youtube.com/playlist?list=OLAK5uy_abcdefghijklmnop`,
    `youtube.com/playlist?list=${PLAYLIST}`,
    `https://www.youtube.com/playlist?list=${PLAYLIST}&si=xyz`,
  ])('reads %s', (input) => {
    expect(parsePlaylistId(input)).toMatch(/^(PL|OLAK5uy_)/);
  });

  it.each([
    '',
    `https://www.youtube.com/watch?v=${ID}`,
    'https://example.com/playlist?list=PL1234567890abcdef',
    'WL',
    'short',
    'https://www.youtube.com/playlist?list=WL',
  ])('rejects %s', (input) => {
    expect(parsePlaylistId(input)).toBeNull();
  });
});

describe('parseYouTubeContext', () => {
  it('detects watch pages and their playlist parameter', () => {
    expect(parseYouTubeContext(`https://www.youtube.com/watch?v=${ID}`)).toEqual({
      kind: 'video',
      videoId: ID,
      playlistId: null,
    });
    expect(parseYouTubeContext(`https://www.youtube.com/watch?v=${ID}&list=${PLAYLIST}&index=4`)).toEqual({
      kind: 'video',
      videoId: ID,
      playlistId: PLAYLIST,
    });
    expect(parseYouTubeContext(`https://www.youtube.com/shorts/${ID}`)).toEqual({
      kind: 'video',
      videoId: ID,
      playlistId: null,
    });
  });

  it('detects playlist pages', () => {
    expect(parseYouTubeContext(`https://www.youtube.com/playlist?list=${PLAYLIST}`)).toEqual({
      kind: 'playlist',
      playlistId: PLAYLIST,
    });
    expect(parseYouTubeContext('https://www.youtube.com/playlist?list=WL')).toEqual({ kind: 'other' });
  });

  it('ignores other pages and hosts', () => {
    expect(parseYouTubeContext('https://www.youtube.com/')).toEqual({ kind: 'other' });
    expect(parseYouTubeContext('https://www.youtube.com/@channel')).toEqual({ kind: 'other' });
    expect(parseYouTubeContext(`https://example.com/watch?v=${ID}`)).toEqual({ kind: 'other' });
    expect(parseYouTubeContext('not a url')).toEqual({ kind: 'other' });
  });
});

describe('extractHtmlTitle', () => {
  it('prefers og:title or name=title meta tags', () => {
    expect(extractHtmlTitle('<html><head><title>Fallback - YouTube</title><meta property="og:title" content="Rock &amp; Roll"></head></html>')).toBe(
      'Rock & Roll',
    );
    expect(extractHtmlTitle('<meta content="Two &quot;quotes&quot;" name="title">')).toBe('Two "quotes"');
    expect(extractHtmlTitle('<meta content="Reversed &amp; fine" property="og:title">')).toBe('Reversed & fine');
  });

  it('falls back to the document title and decodes entities', () => {
    expect(extractHtmlTitle('<title>  My   playlist - YouTube</title>')).toBe('My playlist');
    expect(extractHtmlTitle('<title>It&#39;s a list &#x2713; - YouTube</title>')).toBe("It's a list ✓");
    expect(extractHtmlTitle('<title>No suffix</title>')).toBe('No suffix');
  });

  it('returns an empty string when there is no title', () => {
    expect(extractHtmlTitle('<html><body>nope</body></html>')).toBe('');
    expect(extractHtmlTitle('')).toBe('');
  });
});

describe('buildQueueUrl', () => {
  it('returns null without valid ids', () => {
    expect(buildQueueUrl([])).toBeNull();
    expect(buildQueueUrl(['nope'])).toBeNull();
  });

  it('keeps order and caps the queue', () => {
    const ids = Array.from({ length: 70 }, (_, index) => `video${String(index).padStart(6, '0')}`);
    const url = buildQueueUrl(ids);
    expect(url).not.toBeNull();
    const queued = new URL(url!).searchParams.get('video_ids')!.split(',');
    expect(queued).toHaveLength(MAX_QUEUE_SIZE);
    expect(queued[0]).toBe(ids[0]);
    expect(queued[49]).toBe(ids[49]);
  });

  it('shuffles without mutating or losing videos', () => {
    const ids = [ID, ID2, 'aaaaaaaaaaa', 'bbbbbbbbbbb'];
    const snapshot = [...ids];
    const url = buildQueueUrl(ids, { shuffle: true, random: () => 0 });
    expect(ids).toEqual(snapshot);
    const queued = new URL(url!).searchParams.get('video_ids')!.split(',');
    expect([...queued].sort()).toEqual([...ids].sort());
    expect(queued).not.toEqual(ids);
  });

  it('builds watch and thumbnail URLs', () => {
    expect(watchUrl(ID)).toBe(`https://www.youtube.com/watch?v=${ID}`);
    expect(thumbnailUrl(ID)).toBe(`https://i.ytimg.com/vi/${ID}/mqdefault.jpg`);
  });
});

describe('normalizePlaylistItem', () => {
  it('reads the current LockupView shape', () => {
    const video = normalizePlaylistItem({
      type: 'LockupView',
      content_id: ID,
      content_type: 'VIDEO',
      duration: { text: '3:55', seconds: 235 },
      metadata: {
        title: { text: 'A title', toString: () => 'A title' },
        metadata: {
          metadata_rows: [
            { metadata_parts: [{ text: { text: 'Channel Name' } }] },
            { metadata_parts: [{ text: { text: '1.2M views' } }] },
          ],
        },
      },
    });
    expect(video).toEqual({ videoId: ID, title: 'A title', channel: 'Channel Name', duration: 235 });
  });

  it('reads the classic PlaylistVideo shape', () => {
    const video = normalizePlaylistItem({
      id: ID2,
      title: { toString: () => '  Old   shape  ' },
      author: { name: 'PSY' },
      duration: { text: '4:12', seconds: 252 },
    });
    expect(video).toEqual({ videoId: ID2, title: 'Old shape', channel: 'PSY', duration: 252 });
  });

  it('derives duration from text when seconds are missing and falls back for missing fields', () => {
    expect(
      normalizePlaylistItem({ content_id: ID, title: 'No channel', duration: { text: '1:02:03' } }),
    ).toEqual({ videoId: ID, title: 'No channel', channel: 'YouTube', duration: 3723 });
    expect(normalizePlaylistItem({ content_id: ID })).toEqual({
      videoId: ID,
      title: 'Untitled video',
      channel: 'YouTube',
    });
  });

  it.each([null, 'x', {}, { content_id: 'bad' }, { id: 'too-short', title: 'x' }])('skips invalid item %j', (item) => {
    expect(normalizePlaylistItem(item)).toBeNull();
  });
});

describe('parseItemCount', () => {
  it('parses counts from YouTube metadata', () => {
    expect(parseItemCount('182 videos')).toBe(182);
    expect(parseItemCount('1,234 videos')).toBe(1234);
    expect(parseItemCount(7)).toBe(7);
    expect(parseItemCount('no count')).toBeNull();
    expect(parseItemCount(null)).toBeNull();
  });
});
