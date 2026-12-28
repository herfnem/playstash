import { describe, expect, it } from 'vitest';
import { nextAccent } from '../lib/accents';
import { formatClock, formatRelativeTime, formatTotalDuration, pluralize, stripYoutubeSuffix } from '../lib/format';

describe('formatClock', () => {
  it('formats durations', () => {
    expect(formatClock(0)).toBe('0:00');
    expect(formatClock(5)).toBe('0:05');
    expect(formatClock(213)).toBe('3:33');
    expect(formatClock(3723)).toBe('1:02:03');
    expect(formatClock(-3)).toBe('0:00');
  });
});

describe('formatTotalDuration', () => {
  it('formats totals in hours and minutes', () => {
    expect(formatTotalDuration(0)).toBe('');
    expect(formatTotalDuration(20)).toBe('1 min');
    expect(formatTotalDuration(59 * 60)).toBe('59 min');
    expect(formatTotalDuration(60 * 60)).toBe('1 hr');
    expect(formatTotalDuration(83 * 60)).toBe('1 hr 23 min');
  });
});

describe('formatRelativeTime', () => {
  const now = Date.UTC(2026, 5, 15, 12, 0, 0);

  it('formats recent timestamps', () => {
    expect(formatRelativeTime(now - 20_000, now)).toBe('just now');
    expect(formatRelativeTime(now - 5 * 60_000, now)).toBe('5 min ago');
    expect(formatRelativeTime(now - 3 * 3_600_000, now)).toBe('3 hr ago');
    expect(formatRelativeTime(now - 26 * 3_600_000, now)).toBe('yesterday');
    expect(formatRelativeTime(now - 3 * 86_400_000, now)).toBe('3 days ago');
  });

  it('falls back to a date for older timestamps', () => {
    expect(formatRelativeTime(Date.UTC(2026, 0, 2, 12), now)).toMatch(/Jan\s+2/);
    expect(formatRelativeTime(Date.UTC(2025, 0, 2, 12), now)).toMatch(/Jan\s+2,\s+2025/);
  });
});

describe('small helpers', () => {
  it('strips YouTube suffixes and pluralizes', () => {
    expect(stripYoutubeSuffix('A video - YouTube')).toBe('A video');
    expect(stripYoutubeSuffix('A video — YouTube')).toBe('A video');
    expect(stripYoutubeSuffix('Title with YouTube inside')).toBe('Title with YouTube inside');
    expect(pluralize(1, 'video')).toBe('1 video');
    expect(pluralize(12, 'video')).toBe('12 videos');
    expect(pluralize(0, 'playlist')).toBe('0 playlists');
  });
});

describe('nextAccent', () => {
  it('picks the least-used accent in palette order', () => {
    expect(nextAccent([])).toBe('coral');
    expect(nextAccent([{ accent: 'coral' }])).toBe('cobalt');
    expect(nextAccent([{ accent: 'coral' }, { accent: 'cobalt' }])).toBe('moss');
    expect(nextAccent([{ accent: 'coral' }, { accent: 'cobalt' }, { accent: 'coral' }])).toBe('moss');
  });
});
