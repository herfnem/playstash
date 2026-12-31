import { pluralize } from './format';
import { addVideos, createPlaylist } from './library';
import { importPlaylistFromYouTube } from './messages';
import type { ImportedPlaylist, Playlist } from './types';

export type ImportDestination =
  | { kind: 'new' }
  | { kind: 'existing'; playlistId: string };

export interface ImportPlaylistOutcome {
  playlist: Playlist;
  imported: ImportedPlaylist;
  added: number;
  duplicates: number;
  full: number;
  message: string;
}

export async function importYouTubePlaylist(
  input: string,
  destination: ImportDestination,
  options: { title?: string } = {},
): Promise<ImportPlaylistOutcome> {
  const imported = await importPlaylistFromYouTube(input);

  if (destination.kind === 'new') {
    const title = options.title?.trim() || imported.title || 'Imported playlist';
    const playlist = await createPlaylist({
      title,
      description: imported.description,
      videos: imported.videos,
      sourceUrl: imported.sourceUrl,
    });
    const message = imported.truncated
      ? `Imported the first ${pluralize(playlist.videos.length, 'video')} of “${playlist.title}”`
      : `Imported “${playlist.title}” · ${pluralize(playlist.videos.length, 'video')}`;
    return { playlist, imported, added: playlist.videos.length, duplicates: 0, full: 0, message };
  }

  const result = await addVideos(destination.playlistId, imported.videos);
  const playlist = result.playlist;
  let message: string;
  if (result.added === 0) {
    if (imported.videos.length === 0) {
      message = 'No videos found in that playlist';
    } else if (result.full > 0 && result.duplicates > 0) {
      message = `Nothing new for “${playlist.title}” · ${pluralize(result.full, 'video')} skipped, playlist full`;
    } else if (result.full > 0) {
      message = `“${playlist.title}” is full`;
    } else {
      message = `All ${pluralize(result.duplicates, 'video')} already in “${playlist.title}”`;
    }
  } else {
    const details: string[] = [];
    if (result.duplicates > 0) details.push(`${pluralize(result.duplicates, 'duplicate')} skipped`);
    if (result.full > 0) details.push(`${pluralize(result.full, 'video')} skipped, playlist full`);
    if (imported.truncated) details.push('YouTube playlist has more videos');
    message = `Added ${pluralize(result.added, 'video')} to “${playlist.title}”${details.length > 0 ? ` · ${details.join(' · ')}` : ''}`;
  }
  return { playlist, imported, added: result.added, duplicates: result.duplicates, full: result.full, message };
}
