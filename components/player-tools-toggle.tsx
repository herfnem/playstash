import { SlidersHorizontal } from '@phosphor-icons/react';
import { cx } from '../lib/cx';
import { usePlayerToolsEnabled } from '../lib/use-player-tools-enabled';

export function PlayerToolsToggle() {
  const { enabled, setEnabled } = usePlayerToolsEnabled();

  return (
    <div className="flex items-center justify-between gap-3">
      <div className="flex min-w-0 items-center gap-2.5">
        <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-sunken text-ink-soft">
          <SlidersHorizontal size={15} weight="bold" />
        </span>
        <div className="min-w-0">
          <p className="text-xs font-semibold text-ink">Player tools</p>
          <p className="text-[11px] leading-snug text-muted">A-B loop, quality lock, speed, Shorts controls.</p>
        </div>
      </div>
      <button
        type="button"
        role="switch"
        aria-checked={enabled}
        aria-label="Player tools"
        onClick={() => setEnabled(!enabled)}
        className={cx(
          'relative h-6 w-11 shrink-0 rounded-full transition-colors',
          enabled ? 'bg-brand' : 'bg-line-strong',
        )}
      >
        <span
          aria-hidden="true"
          className={cx(
            'absolute left-0.5 top-0.5 size-5 rounded-full bg-white shadow-sm transition-transform duration-200',
            enabled && 'translate-x-5',
          )}
        />
      </button>
    </div>
  );
}
