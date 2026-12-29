export const PLAYER_SETTINGS_KEY = 'playstash:player-settings:v1';
export const PLAYER_TOOLS_ENABLED_KEY = 'playstash:player-tools-enabled';
export const PLAYER_MESSAGE_SOURCE = 'playstash-player';
export const PLAYER_MENU_SOURCE = 'playstash-player-menu';

export const SPEED_MIN = 0.25;
export const SPEED_MAX = 3;
export const SPEED_PRESETS = [0.5, 1, 1.25, 1.5, 2] as const;

export const QUALITY_OPTIONS = [
  { value: 'auto', label: 'Auto (YouTube)' },
  { value: 'highest', label: 'Highest available' },
  { value: 'hd2160', label: '2160p (4K)' },
  { value: 'hd1440', label: '1440p' },
  { value: 'hd1080', label: '1080p' },
  { value: 'hd720', label: '720p' },
  { value: 'large', label: '480p' },
  { value: 'medium', label: '360p' },
  { value: 'small', label: '240p' },
  { value: 'tiny', label: '144p' },
] as const;

export type QualitySetting = (typeof QUALITY_OPTIONS)[number]['value'];
export type Rotation = 0 | 90 | 180 | 270;

export interface PlayerSettings {
  quality: QualitySetting;
  speed: number;
  loop: boolean;
  flipX: boolean;
  flipY: boolean;
  rotation: Rotation;
  cinema: boolean;
  focus: boolean;
}

export const DEFAULT_PLAYER_SETTINGS: Readonly<PlayerSettings> = Object.freeze({
  quality: 'auto',
  speed: 1,
  loop: false,
  flipX: false,
  flipY: false,
  rotation: 0,
  cinema: false,
  focus: false,
});

export interface AbLoopState {
  a: number;
  b: number;
  active: boolean;
  barVisible: boolean;
}

export const DEFAULT_AB_LOOP: Readonly<AbLoopState> = Object.freeze({
  a: 0,
  b: 0,
  active: false,
  barVisible: false,
});

export interface PlayerState {
  settings: PlayerSettings;
  ab: AbLoopState;
  currentTime: number;
  duration: number;
  actualQuality: string | null;
  targetQuality: string | null;
  availableQualities: string[];
  pip: boolean;
  hasVideo: boolean;
}

export type PlayerSettingPatch = Partial<PlayerSettings>;

export type PlayerCommand =
  | { type: 'request-state' }
  | { type: 'set-settings'; patch: PlayerSettingPatch }
  | { type: 'set-ab'; patch: Partial<AbLoopState> }
  | { type: 'mark-ab'; edge: 'a' | 'b' }
  | { type: 'clear-ab' }
  | { type: 'toggle-pip' }
  | { type: 'set-enabled'; enabled: boolean };

export interface PlayerCommandMessage {
  source: typeof PLAYER_MESSAGE_SOURCE;
  direction: 'command';
  command: PlayerCommand;
}

export interface PlayerStateMessage {
  source: typeof PLAYER_MESSAGE_SOURCE;
  direction: 'state';
  state: PlayerState;
}

export function isPlayerCommandMessage(value: unknown): value is PlayerCommandMessage {
  if (!value || typeof value !== 'object') return false;
  const record = value as Record<string, unknown>;
  return (
    record.source === PLAYER_MESSAGE_SOURCE &&
    record.direction === 'command' &&
    !!record.command &&
    typeof record.command === 'object' &&
    typeof (record.command as { type?: unknown }).type === 'string'
  );
}

export function isPlayerStateMessage(value: unknown): value is PlayerStateMessage {
  if (!value || typeof value !== 'object') return false;
  const record = value as Record<string, unknown>;
  return (
    record.source === PLAYER_MESSAGE_SOURCE &&
    record.direction === 'state' &&
    !!record.state &&
    typeof record.state === 'object'
  );
}

export function sendPlayerCommand(command: PlayerCommand): void {
  window.postMessage({ source: PLAYER_MESSAGE_SOURCE, direction: 'command', command } satisfies PlayerCommandMessage, '*');
}

export interface PlayerMenuToggleMessage {
  source: typeof PLAYER_MENU_SOURCE;
  action: 'toggle';
}

export interface PlayerMenuStateMessage {
  source: typeof PLAYER_MENU_SOURCE;
  action: 'state';
  open: boolean;
}

export function isPlayerMenuToggleMessage(value: unknown): value is PlayerMenuToggleMessage {
  if (!value || typeof value !== 'object') return false;
  const record = value as Record<string, unknown>;
  return record.source === PLAYER_MENU_SOURCE && record.action === 'toggle';
}

export function isPlayerMenuStateMessage(value: unknown): value is PlayerMenuStateMessage {
  if (!value || typeof value !== 'object') return false;
  const record = value as Record<string, unknown>;
  return record.source === PLAYER_MENU_SOURCE && record.action === 'state' && typeof record.open === 'boolean';
}

export function sendPlayerMenuToggle(): void {
  window.postMessage({ source: PLAYER_MENU_SOURCE, action: 'toggle' } satisfies PlayerMenuToggleMessage, '*');
}

export function sendPlayerToolsEnabled(enabled: boolean): void {
  window.postMessage(
    {
      source: PLAYER_MESSAGE_SOURCE,
      direction: 'command',
      command: { type: 'set-enabled', enabled },
    } satisfies PlayerCommandMessage,
    '*',
  );
}

export function pickPlayerElement(doc: Document, pathname: string): HTMLElement | null {
  const shorts = doc.querySelector<HTMLElement>('#shorts-player');
  const movie = doc.querySelector<HTMLElement>('#movie_player');
  const order = pathname.startsWith('/shorts/') ? [shorts, movie] : [movie, shorts];
  for (const element of order) {
    if (!element) continue;
    const rect = element.getBoundingClientRect();
    if (rect.width > 0 && rect.height > 0) return element;
  }
  return order.find((element): element is HTMLElement => Boolean(element)) ?? null;
}

const QUALITY_VALUES = new Set<string>(QUALITY_OPTIONS.map((option) => option.value));
const ROTATIONS = new Set<number>([0, 90, 180, 270]);
const QUALITY_RANKS: Record<string, number> = {
  tiny: 144,
  small: 240,
  medium: 360,
  large: 480,
  hd720: 720,
  hd1080: 1080,
  hd1440: 1440,
  hd2160: 2160,
  hd2880: 2880,
  hd4320: 4320,
  highres: 10000,
};

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

export function qualityRank(code: string): number {
  if (code in QUALITY_RANKS) return QUALITY_RANKS[code];
  const match = /^hd(\d+)$/.exec(code);
  return match ? Number(match[1]) : 0;
}

export function qualityLabel(code: string | null | undefined): string {
  if (!code || code === 'auto' || code === 'unknown') return 'Auto';
  const labels: Record<string, string> = {
    highest: 'Highest',
    highres: '4K+',
    hd4320: '4320p',
    hd2880: '2880p',
    hd2160: '2160p',
    hd1440: '1440p',
    hd1080: '1080p',
    hd720: '720p',
    large: '480p',
    medium: '360p',
    small: '240p',
    tiny: '144p',
  };
  return labels[code] ?? code.toUpperCase();
}

export function resolveQualityTarget(available: readonly string[], setting: QualitySetting): string | null {
  const levels = Array.from(new Set(available))
    .filter((code) => code !== 'auto' && qualityRank(code) > 0)
    .sort((a, b) => qualityRank(b) - qualityRank(a));
  if (levels.length === 0 || setting === 'auto') return null;
  if (setting === 'highest') return levels[0];
  const wanted = qualityRank(setting);
  if (wanted <= 0) return null;
  return levels.find((code) => qualityRank(code) <= wanted) ?? levels[levels.length - 1];
}

export function sanitizePlayerSettings(raw: unknown): PlayerSettings {
  const record = raw && typeof raw === 'object' ? (raw as Record<string, unknown>) : {};
  const defaults = DEFAULT_PLAYER_SETTINGS;
  const quality =
    typeof record.quality === 'string' && QUALITY_VALUES.has(record.quality)
      ? (record.quality as QualitySetting)
      : defaults.quality;
  const speedValue = typeof record.speed === 'number' && Number.isFinite(record.speed) ? record.speed : defaults.speed;
  const rotationValue =
    typeof record.rotation === 'number' && ROTATIONS.has(record.rotation) ? (record.rotation as Rotation) : defaults.rotation;

  return {
    quality,
    speed: Math.round(clamp(speedValue, SPEED_MIN, SPEED_MAX) * 100) / 100,
    loop: typeof record.loop === 'boolean' ? record.loop : defaults.loop,
    flipX: typeof record.flipX === 'boolean' ? record.flipX : defaults.flipX,
    flipY: typeof record.flipY === 'boolean' ? record.flipY : defaults.flipY,
    rotation: rotationValue,
    cinema: typeof record.cinema === 'boolean' ? record.cinema : defaults.cinema,
    focus: typeof record.focus === 'boolean' ? record.focus : defaults.focus,
  };
}

export function isValidAbLoop(a: number, b: number): boolean {
  return Number.isFinite(a) && Number.isFinite(b) && a >= 0 && b > a + 0.2;
}

export function toMinutesSeconds(totalSeconds: number): { minutes: number; seconds: number } {
  const safe = Number.isFinite(totalSeconds) && totalSeconds > 0 ? Math.floor(totalSeconds) : 0;
  return { minutes: Math.floor(safe / 60), seconds: safe % 60 };
}

export function fromMinutesSeconds(minutes: number, seconds: number): number {
  const safeMinutes = Number.isFinite(minutes) ? Math.max(0, Math.floor(minutes)) : 0;
  const safeSeconds = Number.isFinite(seconds) ? clamp(Math.floor(seconds), 0, 59) : 0;
  return safeMinutes * 60 + safeSeconds;
}

export function formatSpeed(speed: number): string {
  return `${Number(speed.toFixed(2))}×`;
}
