import { ArrowDown, DownloadSimple, Trash, UploadSimple } from '@phosphor-icons/react';
import { useRef, useState, type ChangeEvent, type FormEvent } from 'react';
import { Dialog } from '../../components/dialog';
import { ImportDestinationPicker } from '../../components/import-destination';
import { useToast } from '../../components/toast';
import { AccentPicker, Button, Field, FormError, Input, Spinner, Textarea } from '../../components/ui';
import type { AccentId } from '../../lib/accents';
import { BackupError, makeBackup, parseBackup } from '../../lib/backup';
import { errorMessage } from '../../lib/cx';
import { pluralize } from '../../lib/format';
import { importYouTubePlaylist, type ImportDestination } from '../../lib/import-playlist';
import {
  addVideo,
  createPlaylist,
  deletePlaylist,
  restoreBackup,
  updatePlaylist,
} from '../../lib/library';
import { resolveVideo } from '../../lib/messages';
import type { Playlist } from '../../lib/types';
import { parsePlaylistId, parseVideoId } from '../../lib/youtube';

export function PlaylistEditorDialog({
  playlist,
  suggestedAccent,
  onClose,
  onSaved,
}: {
  playlist?: Playlist;
  suggestedAccent: AccentId;
  onClose: () => void;
  onSaved: (playlist: Playlist, created: boolean) => void;
}) {
  const editing = Boolean(playlist);
  const [title, setTitle] = useState(playlist?.title ?? '');
  const [description, setDescription] = useState(playlist?.description ?? '');
  const [accent, setAccent] = useState<AccentId>(playlist?.accent ?? suggestedAccent);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const titleRef = useRef<HTMLInputElement>(null);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const cleanTitle = title.trim();
    if (!cleanTitle) {
      setError('Give this playlist a name.');
      titleRef.current?.focus();
      return;
    }
    if (busy) return;

    setBusy(true);
    setError('');
    try {
      const saved = playlist
        ? await updatePlaylist(playlist.id, { title: cleanTitle, description, accent })
        : await createPlaylist({ title: cleanTitle, description, accent });
      onSaved(saved, !playlist);
    } catch (cause) {
      setError(errorMessage(cause));
    } finally {
      setBusy(false);
    }
  }

  return (
    <Dialog
      open
      onClose={onClose}
      title={editing ? 'Edit playlist' : 'New playlist'}
      description={editing ? 'Rename it, add a note, or change the cover color.' : 'Give it a name now. You can add videos right after.'}
      initialFocusRef={titleRef}
    >
      <form onSubmit={handleSubmit} noValidate className="space-y-4">
        <Field label="Name" htmlFor="playlist-title" hint={`${title.length}/120`}>
          <Input
            ref={titleRef}
            id="playlist-title"
            value={title}
            onChange={(event) => {
              setTitle(event.target.value);
              if (error) setError('');
            }}
            placeholder="e.g. Weekend queue"
            maxLength={120}
            autoComplete="off"
            aria-invalid={error ? true : undefined}
          />
        </Field>

        <Field label="Note" htmlFor="playlist-description" hint="Optional">
          <Textarea
            id="playlist-description"
            value={description}
            onChange={(event) => setDescription(event.target.value)}
            placeholder="What is this collection for?"
            maxLength={500}
            rows={3}
          />
        </Field>

        <div>
          <span className="mb-2.5 block text-xs font-semibold text-ink-soft">Cover color</span>
          <AccentPicker value={accent} onChange={setAccent} />
        </div>

        {error ? <FormError>{error}</FormError> : null}

        <div className="flex justify-end gap-2 pt-1">
          <Button variant="ghost" onClick={onClose} disabled={busy}>
            Cancel
          </Button>
          <Button type="submit" disabled={busy || !title.trim()}>
            {busy ? <Spinner /> : null}
            {editing ? 'Save changes' : 'Create playlist'}
          </Button>
        </div>
      </form>
    </Dialog>
  );
}

export function AddVideoDialog({ playlist, onClose }: { playlist: Playlist; onClose: () => void }) {
  const [value, setValue] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const toast = useToast();

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const input = value.trim();
    if (!input) {
      setError('Paste a YouTube video link or ID.');
      inputRef.current?.focus();
      return;
    }
    if (busy) return;

    setBusy(true);
    setError('');
    try {
      const video = await resolveVideo(input);
      const result = await addVideo(playlist.id, video);
      toast.show(result === 'exists' ? `Already in ${playlist.title}` : `Added to ${playlist.title}`);
      onClose();
    } catch (cause) {
      setError(errorMessage(cause, "Couldn't add that video."));
    } finally {
      setBusy(false);
    }
  }

  return (
    <Dialog
      open
      onClose={onClose}
      title="Add a video"
      description={`Paste a YouTube link to add it to “${playlist.title}”.`}
      initialFocusRef={inputRef}
    >
      <form onSubmit={handleSubmit} noValidate>
        <Field label="YouTube video link or ID" htmlFor="add-video-input">
          <Input
            ref={inputRef}
            id="add-video-input"
            type="text"
            inputMode="url"
            autoComplete="off"
            spellCheck={false}
            placeholder="https://www.youtube.com/watch?v=…"
            value={value}
            onChange={(event) => {
              setValue(event.target.value);
              if (error) setError('');
            }}
            aria-invalid={error ? true : undefined}
            aria-describedby={error ? 'add-video-error' : 'add-video-hint'}
            disabled={busy}
          />
        </Field>
        <p id="add-video-hint" className="mt-2 text-xs leading-relaxed text-muted">
          Works with public and unlisted videos. No login needed.
        </p>
        {error ? (
          <div id="add-video-error">
            <FormError>{error}</FormError>
          </div>
        ) : null}
        <div className="mt-5 flex justify-end gap-2">
          <Button variant="ghost" onClick={onClose} disabled={busy}>
            Cancel
          </Button>
          <Button type="submit" disabled={busy || !value.trim()}>
            {busy ? <Spinner /> : null}
            Add video
          </Button>
        </div>
      </form>
    </Dialog>
  );
}

export function ImportPlaylistDialog({
  playlists,
  onClose,
  onImported,
}: {
  playlists: Playlist[];
  onClose: () => void;
  onImported: (playlistId: string) => void;
}) {
  const [value, setValue] = useState('');
  const [destination, setDestination] = useState<ImportDestination>({ kind: 'new' });
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const toast = useToast();

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const input = value.trim();
    if (!input) {
      setError('Paste a YouTube playlist link or ID.');
      inputRef.current?.focus();
      return;
    }
    if (!parsePlaylistId(input)) {
      setError(
        parseVideoId(input)
          ? "That's a video link. Close this and use Add video instead."
          : "Paste a YouTube playlist link (youtube.com/playlist?list=…) or a playlist ID.",
      );
      inputRef.current?.focus();
      return;
    }
    if (destination.kind === 'existing' && !playlists.some((playlist) => playlist.id === destination.playlistId)) {
      setError('Choose a playlist to add to.');
      return;
    }
    if (busy) return;

    setBusy(true);
    setError('');
    try {
      const outcome = await importYouTubePlaylist(input, destination);
      toast.show(outcome.message);
      onImported(outcome.playlist.id);
      onClose();
    } catch (cause) {
      setError(errorMessage(cause, "Couldn't import that playlist."));
    } finally {
      setBusy(false);
    }
  }

  return (
    <Dialog
      open
      onClose={onClose}
      title="Import from YouTube"
      description="Bring every video from a YouTube playlist into a new local playlist or an existing one."
      initialFocusRef={inputRef}
    >
      <form onSubmit={handleSubmit} noValidate>
        <Field label="YouTube playlist link or ID" htmlFor="import-playlist-input">
          <Input
            ref={inputRef}
            id="import-playlist-input"
            type="text"
            inputMode="url"
            autoComplete="off"
            spellCheck={false}
            placeholder="https://www.youtube.com/playlist?list=…"
            value={value}
            onChange={(event) => {
              setValue(event.target.value);
              if (error) setError('');
            }}
            aria-invalid={error ? true : undefined}
            aria-describedby={error ? 'import-playlist-error' : 'import-playlist-hint'}
            disabled={busy}
          />
        </Field>
        <p id="import-playlist-hint" className="mt-2 text-xs leading-relaxed text-muted">
          Public, unlisted, and private playlists you can open. Up to 2,000 videos per playlist.
        </p>
        <div className="mt-4">
          <ImportDestinationPicker
            idPrefix="library-import"
            playlists={playlists}
            value={destination}
            onChange={setDestination}
            disabled={busy}
          />
        </div>
        {error ? (
          <div id="import-playlist-error">
            <FormError>{error}</FormError>
          </div>
        ) : null}
        <div className="mt-5 flex justify-end gap-2">
          <Button variant="ghost" onClick={onClose} disabled={busy}>
            Cancel
          </Button>
          <Button type="submit" disabled={busy || !value.trim()}>
            {busy ? <Spinner /> : <ArrowDown size={16} weight="bold" />}
            {busy ? 'Importing…' : 'Import playlist'}
          </Button>
        </div>
      </form>
    </Dialog>
  );
}

export function DeletePlaylistDialog({
  playlist,
  onClose,
  onDeleted,
}: {
  playlist: Playlist;
  onClose: () => void;
  onDeleted: () => void;
}) {
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const toast = useToast();

  async function handleDelete() {
    if (busy) return;
    setBusy(true);
    setError('');
    try {
      await deletePlaylist(playlist.id);
      toast.show(`Deleted “${playlist.title}”`);
      onDeleted();
      onClose();
    } catch (cause) {
      setError(errorMessage(cause, "Couldn't delete that playlist."));
    } finally {
      setBusy(false);
    }
  }

  return (
    <Dialog
      open
      onClose={onClose}
      title={`Delete “${playlist.title}”?`}
      description={`${pluralize(playlist.videos.length, 'video')} will be removed from this browser. Your YouTube account is not touched.`}
      widthClassName="max-w-md"
    >
      {error ? <FormError>{error}</FormError> : null}
      <div className="mt-5 flex justify-end gap-2">
        <Button variant="ghost" onClick={onClose} disabled={busy}>
          Cancel
        </Button>
        <Button variant="danger" onClick={() => void handleDelete()} disabled={busy}>
          {busy ? <Spinner /> : <Trash size={16} weight="bold" />}
          Delete playlist
        </Button>
      </div>
    </Dialog>
  );
}

const MAX_BACKUP_BYTES = 10 * 1024 * 1024;

export function BackupDialog({
  playlists,
  onClose,
  onRestored,
}: {
  playlists: Playlist[];
  onClose: () => void;
  onRestored: (playlistId: string) => void;
}) {
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);
  const toast = useToast();

  function handleExport() {
    setError('');
    try {
      const blob = new Blob([makeBackup(playlists)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `playstash-backup-${new Date().toISOString().slice(0, 10)}.json`;
      document.body.append(link);
      link.click();
      link.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      toast.show(`Backup downloaded · ${pluralize(playlists.length, 'playlist')}`);
    } catch {
      setError("Couldn't create the backup file.");
    }
  }

  async function handleFile(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file || busy) return;
    if (file.size > MAX_BACKUP_BYTES) {
      setError('That backup is larger than 10 MB.');
      return;
    }

    setBusy(true);
    setError('');
    try {
      const incoming = parseBackup(await file.text());
      if (incoming.length === 0) throw new BackupError('That backup has no playlists to restore.');
      const added = await restoreBackup(incoming);
      if (added.length === 0) throw new Error('Your library is full. Remove a playlist before restoring.');
      toast.show(`Restored ${pluralize(added.length, 'playlist')}`);
      onRestored(added[0].id);
      onClose();
    } catch (cause) {
      setError(errorMessage(cause, "Couldn't restore that backup."));
    } finally {
      setBusy(false);
    }
  }

  return (
    <Dialog
      open
      onClose={busy ? () => undefined : onClose}
      title="Backup & restore"
      description="Your library lives in this browser. A backup is the only copy that leaves it."
    >
      <div className="space-y-3">
        <div className="flex flex-col gap-3 rounded-2xl border border-line bg-canvas/60 p-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-3">
            <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-brand-soft text-brand">
              <DownloadSimple size={18} weight="bold" />
            </span>
            <div>
              <h3 className="text-sm font-semibold text-ink">Save a backup</h3>
              <p className="mt-0.5 text-xs leading-relaxed text-muted">Download every playlist as one JSON file.</p>
            </div>
          </div>
          <Button variant="secondary" size="sm" onClick={handleExport} disabled={busy} className="shrink-0 self-start sm:self-auto">
            Export backup
          </Button>
        </div>

        <div className="flex flex-col gap-3 rounded-2xl border border-line bg-canvas/60 p-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-3">
            <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-sunken text-ink-soft">
              <UploadSimple size={18} weight="bold" />
            </span>
            <div>
              <h3 className="text-sm font-semibold text-ink">Restore a backup</h3>
              <p className="mt-0.5 text-xs leading-relaxed text-muted">Add playlists from a Playstash backup file.</p>
            </div>
          </div>
          <input
            ref={fileRef}
            type="file"
            accept="application/json,.json"
            className="sr-only"
            onChange={(event) => void handleFile(event)}
            tabIndex={-1}
            aria-hidden="true"
          />
          <Button
            variant="secondary"
            size="sm"
            onClick={() => fileRef.current?.click()}
            disabled={busy}
            className="shrink-0 self-start sm:self-auto"
          >
            {busy ? <Spinner /> : null}
            {busy ? 'Restoring…' : 'Choose file'}
          </Button>
        </div>

        {error ? <FormError>{error}</FormError> : null}
      </div>

      <div className="mt-5 flex justify-end">
        <Button variant="ghost" onClick={onClose} disabled={busy}>
          Close
        </Button>
      </div>
    </Dialog>
  );
}
