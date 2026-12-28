import { Check, CircleNotch } from '@phosphor-icons/react';
import { forwardRef, type ButtonHTMLAttributes, type InputHTMLAttributes, type ReactNode, type TextareaHTMLAttributes } from 'react';
import { ACCENTS, type AccentId } from '../lib/accents';
import { cx } from '../lib/cx';

type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'danger';
type ButtonSize = 'sm' | 'md' | 'lg';

const BUTTON_BASE =
  'inline-flex shrink-0 items-center justify-center gap-2 whitespace-nowrap rounded-full font-semibold transition-[background-color,border-color,color,box-shadow,transform,filter] duration-150 active:translate-y-px disabled:opacity-45 disabled:shadow-none disabled:active:translate-y-0';

const BUTTON_VARIANTS: Record<ButtonVariant, string> = {
  primary:
    'bg-brand text-brand-ink shadow-[inset_0_1px_0_rgba(255,255,255,0.22),0_10px_22px_-14px_var(--brand)] hover:bg-brand-hover',
  secondary: 'border border-line-strong bg-surface text-ink hover:bg-sunken',
  ghost: 'text-ink-soft hover:bg-sunken hover:text-ink',
  danger: 'bg-danger text-danger-ink hover:brightness-95',
};

const BUTTON_SIZES: Record<ButtonSize, string> = {
  sm: 'h-9 px-3.5 text-xs',
  md: 'h-11 px-5 text-sm',
  lg: 'h-12 px-6 text-[15px]',
};

export function Button({
  variant = 'primary',
  size = 'md',
  className,
  children,
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: ButtonVariant; size?: ButtonSize }) {
  return (
    <button type="button" className={cx(BUTTON_BASE, BUTTON_VARIANTS[variant], BUTTON_SIZES[size], className)} {...props}>
      {children}
    </button>
  );
}

export function IconButton({
  label,
  tone = 'default',
  size = 'md',
  className,
  children,
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & { label: string; tone?: 'default' | 'danger'; size?: 'sm' | 'md' }) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      className={cx(
        'grid shrink-0 place-items-center rounded-full border border-transparent text-ink-soft transition-colors hover:bg-sunken hover:text-ink disabled:opacity-25 disabled:hover:bg-transparent disabled:hover:text-ink-soft',
        size === 'sm' ? 'size-9' : 'size-10',
        tone === 'danger' && 'hover:bg-danger-soft hover:text-danger',
        className,
      )}
      {...props}
    >
      {children}
    </button>
  );
}

const FIELD_BASE =
  'w-full rounded-2xl border border-line-strong bg-canvas/70 px-4 text-sm text-ink transition-colors placeholder:text-muted hover:border-ink-soft focus:border-brand focus:bg-surface disabled:opacity-55';

export const Input = forwardRef<HTMLInputElement, InputHTMLAttributes<HTMLInputElement>>(function Input(
  { className, ...props },
  ref,
) {
  return <input ref={ref} className={cx(FIELD_BASE, 'h-11', className)} {...props} />;
});

export const Textarea = forwardRef<HTMLTextAreaElement, TextareaHTMLAttributes<HTMLTextAreaElement>>(function Textarea(
  { className, ...props },
  ref,
) {
  return <textarea ref={ref} className={cx(FIELD_BASE, 'min-h-[92px] resize-none py-3 leading-relaxed', className)} {...props} />;
});

export function Field({
  label,
  htmlFor,
  hint,
  children,
}: {
  label: string;
  htmlFor: string;
  hint?: string;
  children: ReactNode;
}) {
  return (
    <div>
      <label htmlFor={htmlFor} className="mb-1.5 flex items-baseline justify-between gap-3 text-xs font-semibold text-ink-soft">
        <span>{label}</span>
        {hint ? <span className="font-normal text-muted">{hint}</span> : null}
      </label>
      {children}
    </div>
  );
}

export function FormError({ children }: { children: ReactNode }) {
  return (
    <p role="alert" className="mt-2.5 rounded-xl bg-danger-soft px-3.5 py-2.5 text-xs font-medium leading-relaxed text-danger">
      {children}
    </p>
  );
}

export function Spinner({ className }: { className?: string }) {
  return <CircleNotch aria-hidden="true" weight="bold" className={cx('size-4 shrink-0 animate-spin', className)} />;
}

export function AccentPicker({ value, onChange }: { value: AccentId; onChange: (accent: AccentId) => void }) {
  return (
    <div role="radiogroup" aria-label="Cover color" className="flex flex-wrap gap-2.5">
      {ACCENTS.map((accent) => {
        const selected = accent.id === value;
        return (
          <button
            key={accent.id}
            type="button"
            role="radio"
            aria-checked={selected}
            aria-label={accent.label}
            title={accent.label}
            onClick={() => onChange(accent.id)}
            className={cx(
              'relative grid size-9 place-items-center rounded-full transition-transform hover:scale-105',
              selected && 'ring-2 ring-ink ring-offset-2 ring-offset-surface',
            )}
            style={{ backgroundImage: `linear-gradient(135deg, ${accent.from}, ${accent.to})` }}
          >
            {selected ? <Check size={15} weight="bold" className="text-white drop-shadow-[0_1px_3px_rgba(0,0,0,0.35)]" /> : null}
          </button>
        );
      })}
    </div>
  );
}
