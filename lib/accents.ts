export const ACCENTS = [
  { id: 'coral', label: 'Persimmon', from: '#FF9A6C', to: '#D9431D' },
  { id: 'cobalt', label: 'Cobalt', from: '#78A4FF', to: '#2F52D9' },
  { id: 'moss', label: 'Moss', from: '#C2DA85', to: '#5F843B' },
  { id: 'gold', label: 'Marigold', from: '#FFD978', to: '#DE8E12' },
  { id: 'plum', label: 'Plum', from: '#DC9BEE', to: '#8244AD' },
  { id: 'teal', label: 'Tidal', from: '#6EDBD0', to: '#1A857D' },
] as const;

export type AccentId = (typeof ACCENTS)[number]['id'];

export function isAccentId(value: unknown): value is AccentId {
  return ACCENTS.some((accent) => accent.id === value);
}

export function accentFor(id: AccentId) {
  return ACCENTS.find((accent) => accent.id === id) ?? ACCENTS[0];
}

export function nextAccent(playlists: ReadonlyArray<{ accent: AccentId }>): AccentId {
  const counts = new Map<AccentId, number>(ACCENTS.map((accent) => [accent.id, 0]));
  for (const playlist of playlists) {
    counts.set(playlist.accent, (counts.get(playlist.accent) ?? 0) + 1);
  }
  let best: AccentId = ACCENTS[0].id;
  for (const accent of ACCENTS) {
    if ((counts.get(accent.id) ?? 0) < (counts.get(best) ?? 0)) best = accent.id;
  }
  return best;
}
