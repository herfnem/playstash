import { cx } from '../lib/cx';
import { pluralize } from '../lib/format';
import type { ImportDestination } from '../lib/import-playlist';
import type { Playlist } from '../lib/types';

export function ImportDestinationPicker({
  idPrefix,
  playlists,
  value,
  onChange,
  disabled = false,
}: {
  idPrefix: string;
  playlists: readonly Playlist[];
  value: ImportDestination;
  onChange: (destination: ImportDestination) => void;
  disabled?: boolean;
}) {
  const optionClass = (selected: boolean) =>
    cx(
      'h-10 rounded-xl border px-3 text-xs font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-45',
      selected
        ? 'border-brand bg-brand-soft text-ink'
        : 'border-line-strong bg-canvas text-ink-soft hover:bg-sunken hover:text-ink',
    );

  return (
    <div>
      <span className="mb-2 block text-xs font-semibold text-ink-soft">Destination</span>
      <div role="radiogroup" aria-label="Import destination" className="grid grid-cols-2 gap-2">
        <button
          type="button"
          role="radio"
          aria-checked={value.kind === 'new'}
          disabled={disabled}
          onClick={() => onChange({ kind: 'new' })}
          className={optionClass(value.kind === 'new')}
        >
          New playlist
        </button>
        <button
          type="button"
          role="radio"
          aria-checked={value.kind === 'existing'}
          disabled={disabled || playlists.length === 0}
          onClick={() => onChange({ kind: 'existing', playlistId: playlists[0].id })}
          className={optionClass(value.kind === 'existing')}
        >
          Existing playlist
        </button>
      </div>
      {value.kind === 'existing' ? (
        <div className="mt-2">
          <label htmlFor={`${idPrefix}-existing-playlist`} className="sr-only">
            Playstash playlist
          </label>
          <select
            id={`${idPrefix}-existing-playlist`}
            value={value.playlistId}
            onChange={(event) => onChange({ kind: 'existing', playlistId: event.target.value })}
            disabled={disabled}
            className="h-10 w-full rounded-xl border border-line-strong bg-canvas px-3 text-[13px] font-medium text-ink transition-colors hover:border-ink-soft focus:bg-surface disabled:opacity-55"
          >
            {playlists.map((playlist) => (
              <option key={playlist.id} value={playlist.id}>
                {playlist.title} · {pluralize(playlist.videos.length, 'video')}
              </option>
            ))}
          </select>
        </div>
      ) : null}
      {playlists.length === 0 ? (
        <p className="mt-1.5 text-[11px] leading-relaxed text-muted">No existing playlists yet. Start with a new one.</p>
      ) : null}
    </div>
  );
}
