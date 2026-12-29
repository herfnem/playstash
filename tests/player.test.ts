import { describe, expect, it } from 'vitest';
import {
  DEFAULT_PLAYER_SETTINGS,
  PLAYER_MENU_SOURCE,
  PLAYER_MESSAGE_SOURCE,
  formatSpeed,
  fromMinutesSeconds,
  isPlayerCommandMessage,
  isPlayerMenuStateMessage,
  isPlayerMenuToggleMessage,
  isPlayerStateMessage,
  isValidAbLoop,
  pickPlayerElement,
  qualityLabel,
  resolveQualityTarget,
  sanitizePlayerSettings,
  toMinutesSeconds,
} from '../lib/player';

describe('resolveQualityTarget', () => {
  const available = ['hd2160', 'hd1440', 'hd1080', 'hd720', 'large', 'medium', 'small', 'tiny', 'auto'];

  it('picks an exact level', () => {
    expect(resolveQualityTarget(available, 'hd1080')).toBe('hd1080');
    expect(resolveQualityTarget(available, 'large')).toBe('large');
  });

  it('picks the highest available level', () => {
    expect(resolveQualityTarget(available, 'highest')).toBe('hd2160');
    expect(resolveQualityTarget(['hd1080', 'hd720', 'auto'], 'highest')).toBe('hd1080');
  });

  it('falls back to the best available lower level', () => {
    expect(resolveQualityTarget(['hd720', 'large', 'medium'], 'hd2160')).toBe('hd720');
    expect(resolveQualityTarget(['hd2160', 'hd1080', 'tiny'], 'hd720')).toBe('tiny');
    expect(resolveQualityTarget(['hd1080', 'hd2160'], 'hd720')).toBe('hd1080');
  });

  it('returns null for auto or empty lists', () => {
    expect(resolveQualityTarget(available, 'auto')).toBeNull();
    expect(resolveQualityTarget([], 'highest')).toBeNull();
    expect(resolveQualityTarget(['auto'], 'hd1080')).toBeNull();
  });

  it('sorts unknown hd levels by their number', () => {
    expect(resolveQualityTarget(['hd2880', 'hd4320'], 'highest')).toBe('hd4320');
  });
});

describe('sanitizePlayerSettings', () => {
  it('fills defaults from invalid input', () => {
    expect(sanitizePlayerSettings(null)).toEqual(DEFAULT_PLAYER_SETTINGS);
    expect(sanitizePlayerSettings('nope')).toEqual(DEFAULT_PLAYER_SETTINGS);
    expect(sanitizePlayerSettings({ quality: 'ultra', speed: 'fast', rotation: 45, loop: 'yes' })).toEqual(DEFAULT_PLAYER_SETTINGS);
  });

  it('clamps speed and accepts valid fields', () => {
    expect(sanitizePlayerSettings({ speed: 10 })).toMatchObject({ speed: 3 });
    expect(sanitizePlayerSettings({ speed: 0.01 })).toMatchObject({ speed: 0.25 });
    expect(
      sanitizePlayerSettings({
        quality: 'hd1080',
        speed: 1.5,
        loop: true,
        flipX: true,
        flipY: false,
        rotation: 270,
        cinema: true,
        focus: true,
      }),
    ).toEqual({
      quality: 'hd1080',
      speed: 1.5,
      loop: true,
      flipX: true,
      flipY: false,
      rotation: 270,
      cinema: true,
      focus: true,
    });
  });
});

describe('A-B loop and time helpers', () => {
  it('validates loop ranges', () => {
    expect(isValidAbLoop(0, 10)).toBe(true);
    expect(isValidAbLoop(10, 10)).toBe(false);
    expect(isValidAbLoop(10, 5)).toBe(false);
    expect(isValidAbLoop(-1, 5)).toBe(false);
    expect(isValidAbLoop(Number.NaN, 5)).toBe(false);
  });

  it('round-trips minutes and seconds', () => {
    expect(toMinutesSeconds(255)).toEqual({ minutes: 4, seconds: 15 });
    expect(toMinutesSeconds(-5)).toEqual({ minutes: 0, seconds: 0 });
    expect(fromMinutesSeconds(4, 15)).toBe(255);
    expect(fromMinutesSeconds(2, 75)).toBe(179);
    expect(fromMinutesSeconds(-2, 5)).toBe(5);
  });

  it('formats labels and speed', () => {
    expect(qualityLabel('hd1080')).toBe('1080p');
    expect(qualityLabel('tiny')).toBe('144p');
    expect(qualityLabel('highres')).toBe('4K+');
    expect(qualityLabel(null)).toBe('Auto');
    expect(qualityLabel('unknown')).toBe('Auto');
    expect(qualityLabel('weird')).toBe('WEIRD');
    expect(formatSpeed(1.25)).toBe('1.25×');
    expect(formatSpeed(1)).toBe('1×');
    expect(formatSpeed(1.3333)).toBe('1.33×');
  });
});

describe('pickPlayerElement', () => {
  const make = (width: number, height: number) =>
    ({ getBoundingClientRect: () => ({ width, height }) }) as unknown as HTMLElement;
  const makeDoc = (shorts: HTMLElement | null, movie: HTMLElement | null) =>
    ({
      querySelector: (selector: string) => (selector === '#shorts-player' ? shorts : selector === '#movie_player' ? movie : null),
    }) as unknown as Document;

  it('prefers the visible player', () => {
    const shortPlayer = make(509, 904);
    const hiddenShort = make(0, 0);
    const watchPlayer = make(996, 560);
    const hiddenWatch = make(0, 0);
    expect(pickPlayerElement(makeDoc(hiddenShort, watchPlayer), '/watch')).toBe(watchPlayer);
    expect(pickPlayerElement(makeDoc(shortPlayer, hiddenWatch), '/shorts/abc')).toBe(shortPlayer);
    expect(pickPlayerElement(makeDoc(shortPlayer, watchPlayer), '/shorts/abc')).toBe(shortPlayer);
    expect(pickPlayerElement(makeDoc(shortPlayer, watchPlayer), '/watch')).toBe(watchPlayer);
  });

  it('falls back to the preferred element and null when absent', () => {
    const hiddenShort = make(0, 0);
    const hiddenWatch = make(0, 0);
    expect(pickPlayerElement(makeDoc(hiddenShort, hiddenWatch), '/shorts/abc')).toBe(hiddenShort);
    expect(pickPlayerElement(makeDoc(hiddenShort, hiddenWatch), '/watch')).toBe(hiddenWatch);
    expect(pickPlayerElement(makeDoc(null, null), '/watch')).toBeNull();
  });
});

describe('player bridge guards', () => {
  it('recognizes command and state messages', () => {
    expect(isPlayerCommandMessage({ source: PLAYER_MESSAGE_SOURCE, direction: 'command', command: { type: 'request-state' } })).toBe(true);
    expect(isPlayerCommandMessage({ source: 'other', direction: 'command', command: { type: 'request-state' } })).toBe(false);
    expect(isPlayerCommandMessage({ source: PLAYER_MESSAGE_SOURCE, direction: 'state', state: {} })).toBe(false);
    expect(isPlayerStateMessage({ source: PLAYER_MESSAGE_SOURCE, direction: 'state', state: {} })).toBe(true);
    expect(isPlayerStateMessage({ source: PLAYER_MESSAGE_SOURCE, direction: 'command', command: {} })).toBe(false);
    expect(isPlayerStateMessage(null)).toBe(false);
  });

  it('recognizes in-player menu messages', () => {
    expect(isPlayerMenuToggleMessage({ source: PLAYER_MENU_SOURCE, action: 'toggle' })).toBe(true);
    expect(isPlayerMenuToggleMessage({ source: PLAYER_MESSAGE_SOURCE, action: 'toggle' })).toBe(false);
    expect(isPlayerMenuToggleMessage({ source: PLAYER_MENU_SOURCE, action: 'state', open: true })).toBe(false);
    expect(isPlayerMenuStateMessage({ source: PLAYER_MENU_SOURCE, action: 'state', open: false })).toBe(true);
    expect(isPlayerMenuStateMessage({ source: PLAYER_MENU_SOURCE, action: 'state', open: 'yes' })).toBe(false);
    expect(isPlayerMenuStateMessage(null)).toBe(false);
  });
});
