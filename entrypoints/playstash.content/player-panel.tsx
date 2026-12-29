import {
  ArrowClockwise,
  ArrowCounterClockwise,
  CaretDown,
  EyeSlash,
  FlipHorizontal,
  FlipVertical,
  LockSimple,
  MoonStars,
  PictureInPicture,
  Repeat,
  type Icon,
} from '@phosphor-icons/react';
import { useEffect, useRef, useState } from 'react';
import { cx } from '../../lib/cx';
import { formatClock } from '../../lib/format';
import {
  QUALITY_OPTIONS,
  SPEED_MAX,
  SPEED_MIN,
  SPEED_PRESETS,
  formatSpeed,
  fromMinutesSeconds,
  isPlayerStateMessage,
  isValidAbLoop,
  qualityLabel,
  sendPlayerCommand,
  toMinutesSeconds,
  type PlayerCommand,
  type PlayerSettings,
  type PlayerState,
  type QualitySetting,
  type Rotation,
} from '../../lib/player';

export function usePlayerState(): { state: PlayerState | null; timedOut: boolean } {
  const [state, setState] = useState<PlayerState | null>(null);
  const [timedOut, setTimedOut] = useState(false);

  useEffect(() => {
    const onMessage = (event: MessageEvent) => {
      if (!isPlayerStateMessage(event.data)) return;
      setState(event.data.state);
    };
    window.addEventListener('message', onMessage);
    sendPlayerCommand({ type: 'request-state' });
    const retry = window.setTimeout(() => sendPlayerCommand({ type: 'request-state' }), 450);
    const timeout = window.setTimeout(() => setTimedOut(true), 1800);
    return () => {
      window.removeEventListener('message', onMessage);
      window.clearTimeout(retry);
      window.clearTimeout(timeout);
    };
  }, []);

  return { state, timedOut };
}

export function SwitchButton({
  checked,
  onChange,
  label,
  disabled = false,
}: {
  checked: boolean;
  onChange: () => void;
  label: string;
  disabled?: boolean;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      disabled={disabled}
      onClick={onChange}
      className={cx(
        'relative h-6 w-11 shrink-0 rounded-full transition-colors disabled:cursor-not-allowed disabled:opacity-35',
        checked ? 'bg-brand' : 'bg-line-strong',
      )}
    >
      <span
        aria-hidden="true"
        className={cx(
          'absolute left-0.5 top-0.5 size-5 rounded-full bg-white shadow-sm transition-transform duration-200',
          checked && 'translate-x-5',
        )}
      />
    </button>
  );
}

function TimePartInput({
  value,
  max,
  label,
  invalid,
  onCommit,
}: {
  value: number;
  max: number;
  label: string;
  invalid: boolean;
  onCommit: (value: number) => void;
}) {
  const [draft, setDraft] = useState(String(value));
  const focused = useRef(false);

  useEffect(() => {
    if (!focused.current) setDraft(String(value));
  }, [value]);

  return (
    <input
      type="number"
      min={0}
      max={max}
      step={1}
      inputMode="numeric"
      aria-label={label}
      value={draft}
      onFocus={(event) => {
        focused.current = true;
        event.currentTarget.select();
      }}
      onChange={(event) => {
        const next = event.target.value;
        setDraft(next);
        if (next === '') return;
        const parsed = Number.parseInt(next, 10);
        if (!Number.isFinite(parsed)) return;
        onCommit(Math.max(0, Math.min(max, parsed)));
      }}
      onBlur={() => {
        focused.current = false;
        setDraft(String(value));
      }}
      className={cx(
        'h-9 w-12 rounded-xl border bg-canvas px-1 text-center font-mono text-xs font-semibold text-ink transition-colors hover:border-ink-soft focus:bg-surface',
        invalid ? 'border-danger' : 'border-line-strong',
      )}
    />
  );
}

export function TimeRangeField({
  label,
  total,
  invalid,
  onChange,
}: {
  label: string;
  total: number;
  invalid: boolean;
  onChange: (total: number) => void;
}) {
  const { minutes, seconds } = toMinutesSeconds(total);
  return (
    <div className="min-w-0">
      <span className="mb-1.5 block text-[10px] font-semibold uppercase tracking-[0.08em] text-muted">{label}</span>
      <div className="flex items-center gap-1.5">
        <TimePartInput
          value={minutes}
          max={999}
          label={`${label} minutes`}
          invalid={invalid}
          onCommit={(nextMinutes) => onChange(fromMinutesSeconds(nextMinutes, seconds))}
        />
        <span className="font-display text-lg font-bold text-muted" aria-hidden="true">
          :
        </span>
        <TimePartInput
          value={seconds}
          max={59}
          label={`${label} seconds`}
          invalid={invalid}
          onCommit={(nextSeconds) => onChange(fromMinutesSeconds(minutes, nextSeconds))}
        />
      </div>
    </div>
  );
}

function ToggleRow({
  icon: IconComponent,
  label,
  description,
  checked,
  onChange,
}: {
  icon: Icon;
  label: string;
  description: string;
  checked: boolean;
  onChange: () => void;
}) {
  return (
    <div className="flex items-center justify-between gap-3 py-2.5">
      <div className="flex min-w-0 items-start gap-2.5">
        <span className="mt-0.5 grid size-7 shrink-0 place-items-center rounded-lg bg-sunken text-ink-soft">
          <IconComponent size={15} weight="bold" />
        </span>
        <div className="min-w-0">
          <p className="text-xs font-semibold text-ink">{label}</p>
          <p className="mt-0.5 text-[11px] leading-snug text-muted">{description}</p>
        </div>
      </div>
      <SwitchButton checked={checked} onChange={onChange} label={label} />
    </div>
  );
}

function FrameButton({
  icon: IconComponent,
  label,
  active = false,
  onClick,
}: {
  icon: Icon;
  label: string;
  active?: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active || undefined}
      className={cx(
        'inline-flex h-9 items-center justify-center gap-1.5 rounded-xl border px-2.5 text-[11px] font-semibold transition-colors',
        active
          ? 'border-brand bg-brand-soft text-ink'
          : 'border-line-strong bg-canvas text-ink-soft hover:bg-sunken hover:text-ink',
      )}
    >
      <IconComponent size={15} weight="bold" />
      {label}
    </button>
  );
}

export function qualityStatus(state: PlayerState): string {
  const wanted = state.settings.quality;
  if (wanted === 'auto') {
    return state.actualQuality
      ? `YouTube picks the quality. Currently ${qualityLabel(state.actualQuality)}.`
      : 'YouTube picks the quality for each video.';
  }
  if (!state.targetQuality) return 'Waiting for YouTube to list the available qualities…';
  if (state.actualQuality === state.targetQuality) {
    return `Locked to ${qualityLabel(state.targetQuality)} on every video, including playlist playback.`;
  }
  if (state.actualQuality) {
    return `Requested ${qualityLabel(state.targetQuality)} · currently ${qualityLabel(state.actualQuality)}.`;
  }
  return `Locking to ${qualityLabel(state.targetQuality)}…`;
}

function PlayerSkeleton() {
  return (
    <div className="space-y-3" aria-label="Loading player controls">
      {[0, 1].map((card) => (
        <div key={card} className="space-y-3 rounded-[22px] border border-line bg-surface p-4">
          <div className="h-3.5 w-28 animate-pulse rounded-full bg-sunken" />
          <div className="h-3 w-full animate-pulse rounded-full bg-sunken" />
          <div className="h-9 w-2/3 animate-pulse rounded-xl bg-sunken" />
        </div>
      ))}
    </div>
  );
}

export function PlayerTab() {
  const { state, timedOut } = usePlayerState();

  const run = (command: PlayerCommand) => sendPlayerCommand(command);
  const patchSettings = (patch: Partial<PlayerSettings>) => run({ type: 'set-settings', patch });

  if (!state) {
    if (!timedOut) return <PlayerSkeleton />;
    return (
      <div className="rounded-[22px] border border-line bg-surface p-5 text-center shadow-card">
        <h3 className="font-display text-[22px] font-bold tracking-[-0.035em]">Player tools are not responding</h3>
        <p className="mx-auto mt-1.5 max-w-[288px] text-xs leading-relaxed text-muted">
          Reload the YouTube page and try again. The player bridge did not answer.
        </p>
      </div>
    );
  }

  if (!state.hasVideo) {
    return (
      <div className="rounded-[22px] border border-line bg-surface p-5 text-center shadow-card">
        <h3 className="font-display text-[22px] font-bold tracking-[-0.035em]">Open a video first</h3>
        <p className="mx-auto mt-1.5 max-w-[288px] text-xs leading-relaxed text-muted">
          Player tools appear when a YouTube video is loaded on the page.
        </p>
      </div>
    );
  }

  const { settings, ab } = state;
  const validAb = isValidAbLoop(ab.a, ab.b);
  const abInvalidInputs = ab.active || ab.a > 0 || ab.b > 0;
  const encodedQualityBadge =
    settings.quality === 'auto' ? qualityLabel(state.actualQuality) : qualityLabel(state.targetQuality ?? settings.quality);
  const isIdentityFrame = settings.rotation === 0 && !settings.flipX && !settings.flipY;
  const frameSummary = [
    settings.rotation ? `${settings.rotation}°` : null,
    settings.flipX ? 'flipped H' : null,
    settings.flipY ? 'flipped V' : null,
  ]
    .filter(Boolean)
    .join(' · ');

  const rotateBy = (delta: 90 | -90) => {
    const next = (((settings.rotation + delta) % 360) + 360) % 360;
    patchSettings({ rotation: next as Rotation });
  };

  return (
    <div className="space-y-3 pb-1">
      <section className="rounded-[22px] border border-line bg-surface p-3.5 shadow-card">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h3 className="text-sm font-semibold text-ink">A-B loop</h3>
            <p className="mt-0.5 text-[11px] leading-snug text-muted">Jump back to A whenever playback reaches B.</p>
          </div>
          <SwitchButton
            checked={ab.active}
            disabled={!validAb}
            label="A-B loop"
            onChange={() => run({ type: 'set-ab', patch: { active: !ab.active, barVisible: true } })}
          />
        </div>

        <div className="mt-3 flex flex-wrap items-end gap-4">
          <TimeRangeField
            label="Start"
            total={ab.a}
            invalid={abInvalidInputs && !validAb}
            onChange={(a) => run({ type: 'set-ab', patch: { a, barVisible: true } })}
          />
          <TimeRangeField
            label="End"
            total={ab.b}
            invalid={abInvalidInputs && !validAb}
            onChange={(b) => run({ type: 'set-ab', patch: { b, barVisible: true } })}
          />
        </div>

        {!validAb && abInvalidInputs ? (
          <p role="alert" className="mt-2 text-[11px] font-medium text-danger">
            End must be after start.
          </p>
        ) : (
          <p className="mt-2 text-[11px] leading-relaxed text-muted">Set A and B, or type the times above.</p>
        )}

        <div className="mt-3 flex flex-wrap gap-1.5">
          <button
            type="button"
            onClick={() => run({ type: 'mark-ab', edge: 'a' })}
            className="inline-flex h-8 flex-1 items-center justify-center gap-1.5 whitespace-nowrap rounded-full border border-line-strong bg-canvas px-2.5 text-[11px] font-semibold text-ink-soft transition-colors hover:bg-sunken hover:text-ink"
          >
            Set A at <span className="font-mono">{formatClock(state.currentTime)}</span>
          </button>
          <button
            type="button"
            onClick={() => run({ type: 'mark-ab', edge: 'b' })}
            className="inline-flex h-8 flex-1 items-center justify-center gap-1.5 whitespace-nowrap rounded-full border border-line-strong bg-canvas px-2.5 text-[11px] font-semibold text-ink-soft transition-colors hover:bg-sunken hover:text-ink"
          >
            Set B at <span className="font-mono">{formatClock(state.currentTime)}</span>
          </button>
        </div>
        <div className="mt-2 flex items-center justify-end">
          <button
            type="button"
            onClick={() => run({ type: 'set-ab', patch: { barVisible: !ab.barVisible } })}
            className="text-[11px] font-semibold text-ink-soft underline decoration-line-strong underline-offset-2 transition-colors hover:text-ink"
          >
            {ab.barVisible ? 'Hide bar on video' : 'Show bar on video'}
          </button>
        </div>
      </section>

      <section className="rounded-[22px] border border-line bg-surface p-3.5 shadow-card">
        <div className="flex items-center justify-between gap-3">
          <h3 className="text-sm font-semibold text-ink">Playback speed</h3>
          <span className="rounded-full bg-sunken px-2 py-1 font-mono text-[11px] font-semibold leading-none text-ink-soft">
            {formatSpeed(settings.speed)}
          </span>
        </div>
        <input
          type="range"
          min={SPEED_MIN}
          max={SPEED_MAX}
          step={0.05}
          value={settings.speed}
          onChange={(event) => patchSettings({ speed: Number(event.target.value) })}
          aria-label="Playback speed"
          className="mt-2.5 h-1.5 w-full cursor-pointer accent-[var(--brand)]"
        />
        <div className="mt-2.5 flex items-center gap-1.5">
          {SPEED_PRESETS.map((preset) => {
            const active = Math.abs(settings.speed - preset) < 0.011;
            return (
              <button
                key={preset}
                type="button"
                onClick={() => patchSettings({ speed: preset })}
                aria-pressed={active}
                className={cx(
                  'h-7 flex-1 rounded-full text-[11px] font-semibold tabular-nums transition-colors',
                  active ? 'bg-ink text-on-ink' : 'border border-line bg-canvas text-ink-soft hover:bg-sunken hover:text-ink',
                )}
              >
                {formatSpeed(preset)}
              </button>
            );
          })}
        </div>

        <div className="my-3.5 h-px bg-line" />

        <label htmlFor="playstash-player-quality" className="text-xs font-semibold text-ink">
          Video quality
        </label>
        <div className="mt-1.5 flex items-center gap-2">
          <div className="relative min-w-0 flex-1">
            <select
              id="playstash-player-quality"
              value={settings.quality}
              onChange={(event) => patchSettings({ quality: event.target.value as QualitySetting })}
              className="h-10 w-full appearance-none rounded-xl border border-line-strong bg-canvas pl-3 pr-8 text-[13px] font-medium text-ink transition-colors hover:border-ink-soft focus:bg-surface"
            >
              {QUALITY_OPTIONS.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
            <CaretDown
              size={14}
              weight="bold"
              aria-hidden="true"
              className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-muted"
            />
          </div>
          <span
            className={cx(
              'inline-flex shrink-0 items-center gap-1 rounded-full px-2.5 py-1.5 font-mono text-[11px] font-semibold leading-none',
              settings.quality === 'auto' ? 'bg-sunken text-ink-soft' : 'bg-brand-soft text-ink',
            )}
          >
            {settings.quality === 'auto' ? null : <LockSimple size={12} weight="bold" className="text-brand" />}
            {encodedQualityBadge}
          </span>
        </div>
        <p className="mt-1.5 text-[11px] leading-relaxed text-muted">{qualityStatus(state)}</p>
        <p className="mt-1 text-[11px] leading-relaxed text-muted">Speed and quality are remembered across videos.</p>
      </section>

      <section className="rounded-[22px] border border-line bg-surface p-3.5 shadow-card">
        <div className="flex items-center justify-between gap-3">
          <h3 className="text-sm font-semibold text-ink">Video frame</h3>
          <span className="font-mono text-[10px] uppercase tracking-[0.08em] text-muted">{frameSummary || 'Original'}</span>
        </div>
        <div className="mt-3 grid grid-cols-2 gap-2">
          <FrameButton icon={ArrowCounterClockwise} label="Rotate left" onClick={() => rotateBy(-90)} />
          <FrameButton icon={ArrowClockwise} label="Rotate right" onClick={() => rotateBy(90)} />
          <FrameButton
            icon={FlipHorizontal}
            label="Flip horizontal"
            active={settings.flipX}
            onClick={() => patchSettings({ flipX: !settings.flipX })}
          />
          <FrameButton
            icon={FlipVertical}
            label="Flip vertical"
            active={settings.flipY}
            onClick={() => patchSettings({ flipY: !settings.flipY })}
          />
        </div>
        <div className="mt-2 flex items-center justify-end">
          <button
            type="button"
            disabled={isIdentityFrame}
            onClick={() => patchSettings({ rotation: 0, flipX: false, flipY: false })}
            className="text-[11px] font-semibold text-ink-soft underline decoration-line-strong underline-offset-2 transition-colors hover:text-ink disabled:opacity-35"
          >
            Reset frame
          </button>
        </div>
      </section>

      <section className="rounded-[22px] border border-line bg-surface p-3.5 shadow-card">
        <h3 className="text-sm font-semibold text-ink">On screen</h3>
        <div className="mt-1 divide-y divide-line">
          <ToggleRow
            icon={Repeat}
            label="Loop this video"
            description="Restart automatically when it ends."
            checked={settings.loop}
            onChange={() => patchSettings({ loop: !settings.loop })}
          />
          <ToggleRow
            icon={MoonStars}
            label="Dim the page"
            description="Fade everything around the player."
            checked={settings.cinema}
            onChange={() => patchSettings({ cinema: !settings.cinema })}
          />
          <ToggleRow
            icon={EyeSlash}
            label="Focus mode"
            description="Hide recommendations, comments, and the guide."
            checked={settings.focus}
            onChange={() => patchSettings({ focus: !settings.focus })}
          />
          <div className="flex items-center justify-between gap-3 py-2.5">
            <div className="flex min-w-0 items-start gap-2.5">
              <span className="mt-0.5 grid size-7 shrink-0 place-items-center rounded-lg bg-sunken text-ink-soft">
                <PictureInPicture size={15} weight="bold" />
              </span>
              <div className="min-w-0">
                <p className="text-xs font-semibold text-ink">Picture-in-picture</p>
                <p className="mt-0.5 text-[11px] leading-snug text-muted">
                  {state.pip ? 'Playing in a floating window.' : 'Pop the video out while you browse.'}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => run({ type: 'toggle-pip' })}
              className="inline-flex h-8 shrink-0 items-center rounded-full border border-line-strong bg-canvas px-3 text-[11px] font-semibold text-ink-soft transition-colors hover:bg-sunken hover:text-ink"
            >
              {state.pip ? 'Exit' : 'Open'}
            </button>
          </div>
        </div>
      </section>

      <p className="px-1 text-center text-[11px] leading-relaxed text-muted">
        Player tools run on YouTube pages. A-B loop resets when the video changes.
      </p>
    </div>
  );
}
