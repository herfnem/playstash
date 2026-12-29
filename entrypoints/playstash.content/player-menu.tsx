import {
  ArrowClockwise,
  ArrowCounterClockwise,
  ArrowsClockwise,
  CaretDown,
  EyeSlash,
  FlipHorizontal,
  FlipVertical,
  MoonStars,
  PictureInPicture,
  Repeat,
  X,
  type Icon,
} from '@phosphor-icons/react';
import { useEffect, useRef, useState } from 'react';
import { LogoMark } from '../../components/logo';
import { cx } from '../../lib/cx';
import { formatClock } from '../../lib/format';
import { usePlayerToolsEnabled } from '../../lib/use-player-tools-enabled';
import {
  PLAYER_MENU_SOURCE,
  QUALITY_OPTIONS,
  SPEED_MAX,
  SPEED_MIN,
  SPEED_PRESETS,
  formatSpeed,
  isPlayerMenuToggleMessage,
  isValidAbLoop,
  qualityLabel,
  type PlayerMenuStateMessage,
  type PlayerSettings,
  type PlayerState,
  type QualitySetting,
  type Rotation,
  type PlayerCommand,
  sendPlayerCommand,
} from '../../lib/player';
import { qualityStatus, SwitchButton, TimeRangeField, usePlayerState } from './player-panel';

function MenuIconButton({
  icon: IconComponent,
  label,
  active = false,
  disabled = false,
  onClick,
}: {
  icon: Icon;
  label: string;
  active?: boolean;
  disabled?: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      aria-pressed={active || undefined}
      disabled={disabled}
      onClick={onClick}
      className={cx(
        'grid size-8 shrink-0 place-items-center rounded-lg border transition-colors disabled:opacity-30',
        active
          ? 'border-brand bg-brand-soft text-ink'
          : 'border-line-strong bg-canvas text-ink-soft hover:bg-sunken hover:text-ink',
      )}
    >
      <IconComponent size={15} weight="bold" />
    </button>
  );
}

function MenuToggle({
  icon: IconComponent,
  label,
  checked,
  onChange,
}: {
  icon: Icon;
  label: string;
  checked: boolean;
  onChange: () => void;
}) {
  return (
    <div className="flex items-center justify-between gap-3 py-1.5">
      <span className="inline-flex items-center gap-2 text-xs font-medium text-ink">
        <IconComponent size={15} weight="bold" className="text-ink-soft" />
        {label}
      </span>
      <SwitchButton checked={checked} onChange={onChange} label={label} />
    </div>
  );
}

function AbLoopSection({ state, run }: { state: PlayerState; run: (command: PlayerCommand) => void }) {
  const { ab } = state;
  const validAb = isValidAbLoop(ab.a, ab.b);
  const abTouched = ab.active || ab.a > 0 || ab.b > 0;

  return (
    <section className="border-b border-line px-3.5 py-3">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-xs font-semibold text-ink">A-B loop</p>
          <p className="mt-0.5 text-[10.5px] leading-snug text-muted">Jump back to A at B.</p>
        </div>
        <SwitchButton
          checked={ab.active}
          disabled={!validAb}
          label="A-B loop"
          onChange={() => run({ type: 'set-ab', patch: { active: !ab.active, barVisible: true } })}
        />
      </div>
      <div className="mt-2.5 flex flex-wrap items-end gap-3">
        <TimeRangeField
          label="Start"
          total={ab.a}
          invalid={abTouched && !validAb}
          onChange={(a) => run({ type: 'set-ab', patch: { a, barVisible: true } })}
        />
        <TimeRangeField
          label="End"
          total={ab.b}
          invalid={abTouched && !validAb}
          onChange={(b) => run({ type: 'set-ab', patch: { b, barVisible: true } })}
        />
      </div>
      <div className="mt-2 flex gap-1.5">
        <button
          type="button"
          onClick={() => run({ type: 'mark-ab', edge: 'a' })}
          className="inline-flex h-7 flex-1 items-center justify-center gap-1 whitespace-nowrap rounded-full border border-line-strong bg-canvas px-2 text-[10.5px] font-semibold text-ink-soft transition-colors hover:bg-sunken hover:text-ink"
        >
          Set A · <span className="font-mono">{formatClock(state.currentTime)}</span>
        </button>
        <button
          type="button"
          onClick={() => run({ type: 'mark-ab', edge: 'b' })}
          className="inline-flex h-7 flex-1 items-center justify-center gap-1 whitespace-nowrap rounded-full border border-line-strong bg-canvas px-2 text-[10.5px] font-semibold text-ink-soft transition-colors hover:bg-sunken hover:text-ink"
        >
          Set B · <span className="font-mono">{formatClock(state.currentTime)}</span>
        </button>
        <button
          type="button"
          onClick={() => run({ type: 'set-ab', patch: { barVisible: !ab.barVisible } })}
          className="h-7 shrink-0 whitespace-nowrap rounded-full px-2 text-[10.5px] font-semibold text-ink-soft underline decoration-line-strong underline-offset-2 transition-colors hover:text-ink"
        >
          {ab.barVisible ? 'Hide bar' : 'Show bar'}
        </button>
      </div>
      {abTouched && !validAb ? (
        <p role="alert" className="mt-1.5 text-[10.5px] font-medium text-danger">
          End must be after start.
        </p>
      ) : null}
    </section>
  );
}

export function PlayerMenuApp() {
  const { state } = usePlayerState();
  const { enabled: playerToolsEnabled } = usePlayerToolsEnabled();
  const [open, setOpen] = useState(false);
  const panelRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!playerToolsEnabled) setOpen(false);
  }, [playerToolsEnabled]);

  useEffect(() => {
    const onMessage = (event: MessageEvent) => {
      if (!isPlayerMenuToggleMessage(event.data)) return;
      setOpen((current) => !current);
    };
    window.addEventListener('message', onMessage);
    const host = document.querySelector('playstash-player-menu');
    host?.setAttribute('data-playstash-menu-ready', '1');
    return () => {
      window.removeEventListener('message', onMessage);
      host?.removeAttribute('data-playstash-menu-ready');
    };
  }, []);

  useEffect(() => {
    window.postMessage({ source: PLAYER_MENU_SOURCE, action: 'state', open } satisfies PlayerMenuStateMessage, '*');
  }, [open]);

  useEffect(() => {
    if (state && !state.hasVideo) setOpen(false);
  }, [state]);

  useEffect(() => {
    if (!open) return;
    const frame = window.requestAnimationFrame(() => panelRef.current?.focus({ preventScroll: true }));
    const rootNode = panelRef.current?.getRootNode();
    const host = rootNode instanceof ShadowRoot ? rootNode.host : null;

    const onPointerDown = (event: PointerEvent) => {
      const path = event.composedPath();
      if (host && path.includes(host)) return;
      if (path.some((node) => node instanceof HTMLElement && node.classList.contains('playstash-ytp-button'))) return;
      setOpen(false);
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      event.preventDefault();
      event.stopPropagation();
      setOpen(false);
    };

    document.addEventListener('pointerdown', onPointerDown, true);
    document.addEventListener('keydown', onKeyDown, true);
    return () => {
      window.cancelAnimationFrame(frame);
      document.removeEventListener('pointerdown', onPointerDown, true);
      document.removeEventListener('keydown', onKeyDown, true);
    };
  }, [open]);

  const run = (command: PlayerCommand) => sendPlayerCommand(command);
  const patchSettings = (patch: Partial<PlayerSettings>) => run({ type: 'set-settings', patch });

  const content = (() => {
    if (!state) {
      return <p className="px-3.5 py-4 text-xs text-muted">Connecting to the player…</p>;
    }
    if (!state.hasVideo) {
      return <p className="px-3.5 py-4 text-xs leading-relaxed text-muted">Open a video to use player tools.</p>;
    }

    const { settings } = state;
    const badge =
      settings.quality === 'auto' ? 'Auto' : qualityLabel(state.targetQuality ?? settings.quality);
    const isIdentityFrame = settings.rotation === 0 && !settings.flipX && !settings.flipY;
    const rotateBy = (delta: 90 | -90) => {
      const next = (((settings.rotation + delta) % 360) + 360) % 360;
      patchSettings({ rotation: next as Rotation });
    };

    return (
      <>
        <AbLoopSection state={state} run={run} />

        <section className="border-b border-line px-3.5 py-3">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-semibold text-ink">Speed</span>
            <span className="rounded-full bg-sunken px-2 py-0.5 font-mono text-[10px] font-semibold leading-none text-ink-soft">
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
            className="mt-1.5 h-1.5 w-full cursor-pointer accent-[var(--brand)]"
          />
          <div className="mt-2 flex items-center gap-1">
            {SPEED_PRESETS.map((preset) => {
              const active = Math.abs(settings.speed - preset) < 0.011;
              return (
                <button
                  key={preset}
                  type="button"
                  aria-pressed={active}
                  onClick={() => patchSettings({ speed: preset })}
                  className={cx(
                    'h-6 flex-1 rounded-full text-[10.5px] font-semibold tabular-nums transition-colors',
                    active ? 'bg-ink text-on-ink' : 'border border-line bg-canvas text-ink-soft hover:bg-sunken hover:text-ink',
                  )}
                >
                  {formatSpeed(preset)}
                </button>
              );
            })}
          </div>

          <div className="my-2.5 h-px bg-line" />

          <div className="flex items-center justify-between gap-2">
            <label htmlFor="playstash-menu-quality" className="text-xs font-semibold text-ink">
              Quality
            </label>
            <div className="flex items-center gap-1.5">
              <div className="relative">
                <select
                  id="playstash-menu-quality"
                  value={settings.quality}
                  onChange={(event) => patchSettings({ quality: event.target.value as QualitySetting })}
                  className="h-8 w-[176px] appearance-none rounded-lg border border-line-strong bg-canvas pl-2.5 pr-7 text-[11px] font-medium text-ink transition-colors hover:border-ink-soft focus:bg-surface"
                >
                  {QUALITY_OPTIONS.map((option) => (
                    <option key={option.value} value={option.value}>
                      {option.label}
                    </option>
                  ))}
                </select>
                <CaretDown
                  size={13}
                  weight="bold"
                  aria-hidden="true"
                  className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 text-muted"
                />
              </div>
              <span
                className={cx(
                  'inline-flex min-w-[46px] items-center justify-center rounded-full px-2 py-1 font-mono text-[10px] font-semibold leading-none',
                  settings.quality === 'auto' ? 'bg-sunken text-ink-soft' : 'bg-brand-soft text-ink',
                )}
              >
                {badge}
              </span>
            </div>
          </div>
          <p className="mt-1.5 text-[10.5px] leading-snug text-muted">{qualityStatus(state)}</p>
        </section>

        <section className="flex items-center justify-between gap-2 border-b border-line px-3.5 py-2.5">
          <span className="text-xs font-semibold text-ink">Frame</span>
          <div className="flex items-center gap-1">
            <MenuIconButton icon={ArrowCounterClockwise} label="Rotate left" onClick={() => rotateBy(-90)} />
            <MenuIconButton icon={ArrowClockwise} label="Rotate right" onClick={() => rotateBy(90)} />
            <span className="mx-0.5 h-5 w-px bg-line" aria-hidden="true" />
            <MenuIconButton
              icon={FlipHorizontal}
              label="Flip horizontal"
              active={settings.flipX}
              onClick={() => patchSettings({ flipX: !settings.flipX })}
            />
            <MenuIconButton
              icon={FlipVertical}
              label="Flip vertical"
              active={settings.flipY}
              onClick={() => patchSettings({ flipY: !settings.flipY })}
            />
            <MenuIconButton
              icon={ArrowsClockwise}
              label="Reset frame"
              disabled={isIdentityFrame}
              onClick={() => patchSettings({ rotation: 0, flipX: false, flipY: false })}
            />
          </div>
        </section>

        <section className="px-3.5 pb-2 pt-1.5">
          <MenuToggle
            icon={Repeat}
            label="Loop video"
            checked={settings.loop}
            onChange={() => patchSettings({ loop: !settings.loop })}
          />
          <MenuToggle
            icon={MoonStars}
            label="Dim page"
            checked={settings.cinema}
            onChange={() => patchSettings({ cinema: !settings.cinema })}
          />
          <MenuToggle
            icon={EyeSlash}
            label="Focus mode"
            checked={settings.focus}
            onChange={() => patchSettings({ focus: !settings.focus })}
          />
          <div className="flex items-center justify-between gap-3 py-1.5">
            <span className="inline-flex items-center gap-2 text-xs font-medium text-ink">
              <PictureInPicture size={15} weight="bold" className="text-ink-soft" />
              Picture-in-picture
            </span>
            <button
              type="button"
              onClick={() => run({ type: 'toggle-pip' })}
              className="inline-flex h-7 shrink-0 items-center rounded-full border border-line-strong bg-canvas px-2.5 text-[10.5px] font-semibold text-ink-soft transition-colors hover:bg-sunken hover:text-ink"
            >
              {state.pip ? 'Exit' : 'Open'}
            </button>
          </div>
        </section>
      </>
    );
  })();

  return (
    <div className="playstash-scale theme-dark pointer-events-none absolute inset-0 z-[60] font-sans text-ink">
      {playerToolsEnabled && open ? (
        <div
          ref={panelRef}
          role="dialog"
          aria-label="Playstash player tools"
          tabIndex={-1}
          style={{ width: 'min(340px, calc(100% - 16px))', maxHeight: 'min(516px, calc(100% - 68px))' }}
          className="pointer-events-auto absolute bottom-[56px] right-3 flex flex-col overflow-hidden rounded-[20px] border border-line bg-surface/95 text-ink shadow-pop outline-none backdrop-blur-xl"
        >
          <header className="flex shrink-0 items-center justify-between gap-2 border-b border-line px-3.5 py-2.5">
            <div className="flex items-center gap-2">
              <LogoMark className="size-5 text-ink" />
              <span className="font-display text-[17px] font-bold tracking-[-0.035em] text-ink">Player tools</span>
            </div>
            <button
              type="button"
              onClick={() => setOpen(false)}
              aria-label="Close player tools"
              title="Close"
              className="grid size-8 place-items-center rounded-full text-ink-soft transition-colors hover:bg-sunken hover:text-ink"
            >
              <X size={15} weight="bold" />
            </button>
          </header>
          <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain">{content}</div>
        </div>
      ) : null}
    </div>
  );
}
