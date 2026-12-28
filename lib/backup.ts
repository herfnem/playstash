import { LIMITS, sanitizePlaylist } from './schema';
import type { Playlist } from './types';

export const BACKUP_APP = 'playstash';
export const BACKUP_VERSION = 1;

export class BackupError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'BackupError';
  }
}

export function makeBackup(playlists: readonly Playlist[], exportedAt = Date.now()): string {
  return JSON.stringify(
    {
      app: BACKUP_APP,
      version: BACKUP_VERSION,
      exportedAt: new Date(exportedAt).toISOString(),
      playlists,
    },
    null,
    2,
  );
}

export function parseBackup(text: string): Playlist[] {
  let data: unknown;
  try {
    data = JSON.parse(text);
  } catch {
    throw new BackupError("That file isn't valid JSON. Pick a Playstash backup file.");
  }

  if (!data || typeof data !== 'object' || Array.isArray(data)) {
    throw new BackupError("That file isn't a Playstash backup.");
  }

  const record = data as Record<string, unknown>;
  if (record.app !== BACKUP_APP) {
    throw new BackupError("That file isn't a Playstash backup.");
  }
  if (typeof record.version !== 'number' || record.version > BACKUP_VERSION) {
    throw new BackupError('That backup was made with a newer version of Playstash.');
  }
  if (!Array.isArray(record.playlists)) {
    throw new BackupError("That file isn't a Playstash backup.");
  }
  if (record.playlists.length > LIMITS.playlists) {
    throw new BackupError(`That backup has more than ${LIMITS.playlists} playlists, which is more than Playstash can hold.`);
  }

  const playlists: Playlist[] = [];
  for (const raw of record.playlists) {
    const playlist = sanitizePlaylist(raw, { regenerateId: true });
    if (playlist) playlists.push(playlist);
  }
  if (record.playlists.length > 0 && playlists.length === 0) {
    throw new BackupError('That backup has no readable playlists.');
  }
  return playlists;
}
