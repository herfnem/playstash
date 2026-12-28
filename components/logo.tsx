import type { SVGProps } from 'react';
import { cx } from '../lib/cx';

export function LogoMark({ className, ...props }: SVGProps<SVGSVGElement>) {
  return (
    <svg viewBox="0 0 32 32" fill="none" aria-hidden="true" className={cx('shrink-0', className)} {...props}>
      <rect x="9" y="3.5" width="19.5" height="19.5" rx="6" stroke="currentColor" strokeWidth="2.2" />
      <rect x="3.5" y="9" width="21" height="19.5" rx="6" fill="var(--brand)" />
      <path
        d="M11.3 14.8c0-.9 1-1.5 1.8-1l7 4.1c.8.5.8 1.6 0 2.1l-7 3.9c-.8.4-1.8-.1-1.8-1v-8.1Z"
        fill="var(--brand-ink)"
      />
    </svg>
  );
}

export function Wordmark({ compact = false, className }: { compact?: boolean; className?: string }) {
  return (
    <span className={cx('inline-flex items-center gap-2.5 text-ink', className)}>
      <LogoMark className={compact ? 'size-7' : 'size-8'} />
      <span className={cx('font-display font-bold tracking-[-0.045em]', compact ? 'text-[21px]' : 'text-[24px]')}>
        Playstash
      </span>
    </span>
  );
}
