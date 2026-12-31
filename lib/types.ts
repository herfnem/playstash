import type { AccentId } from './accents';

export interface Video {
  videoId: string;
  title: string;
  channel: string;
  duration?: number;
  addedAt?: number;
}

export interface Playlist {
  id: string;
  title: string;
  description: string;
  accent: AccentId;
  videos: Video[];
  preSortOrder?: string[];
  createdAt: number;
  updatedAt: number;
  sourceUrl?: string;
}

export interface Library {
  playlists: Playlist[];
}

export interface ImportedPlaylist {
  title: string;
  description: string;
  sourceUrl: string;
  videos: Video[];
  totalCount: number;
  truncated: boolean;
}
