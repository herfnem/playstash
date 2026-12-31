import { describe, expect, it } from 'vitest';
import { BackupError, BACKUP_APP, BACKUP_VERSION, makeBackup, parseBackup } from '../lib/backup';
import { dedupeVideos, sanitizeLibrary, sanitizePlaylist, sanitizeVideo } from '../lib/schema';
import type { Playlist, Video } from '../lib/types';

const video: Video = {
  videoId: 'dQw4w9WgXcQ',
  title: 'Never Gonna Give You Up',
  channel: 'Rick Astley',
  duration: 213,
};

const playlist: Playlist = {
  id: 'original-id',
  title: 'Road trip',
  description: 'Windows down.',
  accent: 'cobalt',
  videos: [video],
  createdAt: 1_700_000_000_000,
  updatedAt: 1_700_000_100_000,
  sourceUrl: 'https://www.youtube.com/playlist?list=PL1234567890abcdef',
};

describe('sanitizeVideo', () => {
  it('accepts valid videos and drops bad optional fields', () => {
    expect(sanitizeVideo(video)).toEqual(video);
    expect(sanitizeVideo({ videoId: video.videoId, title: '  Hi   there  ', channel: '', duration: -5 })).toEqual({
      videoId: video.videoId,
      title: 'Hi there',
      channel: 'YouTube',
    });
  });

  it.each([null, {}, { videoId: 'short' }, { videoId: 'dQw4w9WgXcQ<script>' }])('rejects %j', (input) => {
    expect(sanitizeVideo(input)).toBeNull();
  });
});

describe('dedupeVideos', () => {
  it('keeps the first copy of each video and skips invalid entries', () => {
    const result = dedupeVideos([
      video,
      { ...video, title: 'Duplicate with a new title' },
      { videoId: 'bad' },
      { videoId: '9bZkp7q19f0', title: 'Second' },
    ]);
    expect(result).toHaveLength(2);
    expect(result[0].title).toBe(video.title);
    expect(result[1].videoId).toBe('9bZkp7q19f0');
  });
});

describe('sanitizePlaylist and sanitizeLibrary', () => {
  it('fills defaults and clamps invalid values', () => {
    const result = sanitizePlaylist(
      {
        id: 'p1',
        title: '  My   list  ',
        accent: 'neon',
        description: 'x'.repeat(900),
        videos: [video, { ...video }, null],
        createdAt: 'nope',
        updatedAt: 100,
        sourceUrl: 'javascript:alert(1)',
      },
      { now: 500 },
    );
    expect(result).toMatchObject({
      id: 'p1',
      title: 'My list',
      accent: 'coral',
      description: 'x'.repeat(500),
      createdAt: 500,
      updatedAt: 500,
    });
    expect(result?.videos).toHaveLength(1);
    expect(result?.sourceUrl).toBeUndefined();
  });

  it('preserves addedAt and valid pre-sort order snapshots', () => {
    const videos = [
      { ...video, addedAt: 1_700_000_000_000 },
      { videoId: '9bZkp7q19f0', title: 'Second', channel: 'YouTube', addedAt: 1_700_000_001_000 },
    ];
    const result = sanitizePlaylist({
      ...playlist,
      videos,
      preSortOrder: ['9bZkp7q19f0', 'dQw4w9WgXcQ'],
    });
    expect(result?.videos[0].addedAt).toBe(1_700_000_000_000);
    expect(result?.preSortOrder).toEqual(['9bZkp7q19f0', 'dQw4w9WgXcQ']);
    expect(sanitizePlaylist({ ...playlist, videos, preSortOrder: ['missing', 'dQw4w9WgXcQ'] })?.preSortOrder).toBeUndefined();
  });

  it('backfills missing date-added values for legacy videos without changing list order', () => {
    const migrated = sanitizePlaylist(
      {
        id: 'p1',
        title: 'Legacy',
        videos: [video, { ...video, videoId: '9bZkp7q19f0', title: 'Second' }],
        createdAt: 1000,
        updatedAt: 1000,
      },
      { now: 1000 },
    );
    expect(migrated?.videos.map((item) => item.addedAt)).toEqual([1000, 1000]);
  });

  it('returns an empty library for corrupt storage', () => {
    expect(sanitizeLibrary(null)).toEqual({ playlists: [] });
    expect(sanitizeLibrary({ playlists: 'nope' })).toEqual({ playlists: [] });
    expect(
      sanitizeLibrary({
        playlists: [
          { ...playlist, id: 'same' },
          { ...playlist, id: 'same', title: 'Second' },
          { id: 'broken' },
        ],
      }).playlists,
    ).toHaveLength(2);
    const library = sanitizeLibrary({ playlists: [{ ...playlist, id: 'same' }, { ...playlist, id: 'same' }] });
    expect(library.playlists[0].id).not.toBe(library.playlists[1].id);
  });
});

describe('backup files', () => {
  it('round-trips playlists while assigning fresh ids', () => {
    const raw = makeBackup([playlist], Date.UTC(2026, 0, 2));
    const parsedRaw = JSON.parse(raw);
    expect(parsedRaw).toMatchObject({ app: BACKUP_APP, version: BACKUP_VERSION, exportedAt: '2026-01-02T00:00:00.000Z' });

    const restored = parseBackup(raw);
    expect(restored).toHaveLength(1);
    expect(restored[0].id).not.toBe(playlist.id);
    expect(restored[0]).toMatchObject({
      title: playlist.title,
      description: playlist.description,
      accent: playlist.accent,
      videos: playlist.videos,
      sourceUrl: playlist.sourceUrl,
    });
  });

  it('sanitizes imported playlists', () => {
    const backup = JSON.stringify({
      app: BACKUP_APP,
      version: 1,
      playlists: [
        { title: 'Good', videos: [video, video, { videoId: 'bad' }], accent: 'plum' },
        { title: '', videos: [] },
        'nope',
      ],
    });
    const restored = parseBackup(backup);
    expect(restored).toHaveLength(1);
    expect(restored[0].title).toBe('Good');
    expect(restored[0].videos).toHaveLength(1);
    expect(restored[0].accent).toBe('plum');
  });

  it('accepts an empty backup', () => {
    const backup = JSON.stringify({ app: BACKUP_APP, version: 1, playlists: [] });
    expect(parseBackup(backup)).toEqual([]);
  });

  it.each([
    ['not json', "That file isn't valid JSON. Pick a Playstash backup file."],
    ['[]', "That file isn't a Playstash backup."],
    [JSON.stringify({ app: 'other', version: 1, playlists: [] }), "That file isn't a Playstash backup."],
    [JSON.stringify({ app: BACKUP_APP, version: 99, playlists: [] }), 'That backup was made with a newer version of Playstash.'],
    [JSON.stringify({ app: BACKUP_APP, version: 1, playlists: [{ title: '' }] }), 'That backup has no readable playlists.'],
  ])('rejects bad backup %s', (input, message) => {
    expect(() => parseBackup(input)).toThrow(BackupError);
    expect(() => parseBackup(input)).toThrow(message);
  });
});
