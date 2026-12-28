import { X } from '@phosphor-icons/react';
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';

interface ToastOptions {
  actionLabel?: string;
  onAction?: () => void;
}

interface ToastApi {
  show: (message: string, options?: ToastOptions) => void;
}

interface ToastState extends ToastOptions {
  id: number;
  message: string;
}

const ToastContext = createContext<ToastApi | null>(null);

export function useToast(): ToastApi {
  const context = useContext(ToastContext);
  if (!context) throw new Error('useToast must be used inside ToastProvider.');
  return context;
}

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toast, setToast] = useState<ToastState | null>(null);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const clearTimer = useCallback(() => {
    if (timerRef.current) clearTimeout(timerRef.current);
    timerRef.current = null;
  }, []);

  const dismiss = useCallback(() => {
    clearTimer();
    setToast(null);
  }, [clearTimer]);

  const show = useCallback(
    (message: string, options: ToastOptions = {}) => {
      clearTimer();
      const id = Date.now() + Math.random();
      setToast({ id, message, ...options });
      timerRef.current = setTimeout(
        () => setToast((current) => (current?.id === id ? null : current)),
        options.actionLabel ? 6500 : 3400,
      );
    },
    [clearTimer],
  );

  useEffect(() => clearTimer, [clearTimer]);

  const api = useMemo(() => ({ show }), [show]);

  return (
    <ToastContext.Provider value={api}>
      {children}
      <div aria-live="polite" aria-atomic="true" className="pointer-events-none fixed inset-x-0 bottom-4 z-[100] flex justify-center px-4">
        {toast ? (
          <div
            key={toast.id}
            className="animate-toast pointer-events-auto flex max-w-full items-center gap-2 rounded-full border border-white/10 bg-ink py-2 pl-4 pr-1.5 text-sm font-medium text-on-ink shadow-pop"
          >
            <span className="min-w-0 break-words">{toast.message}</span>
            {toast.actionLabel ? (
              <button
                type="button"
                onClick={() => {
                  const action = toast.onAction;
                  dismiss();
                  action?.();
                }}
                className="shrink-0 rounded-full bg-on-ink/15 px-3 py-1.5 text-xs font-semibold text-on-ink transition-colors hover:bg-on-ink/25"
              >
                {toast.actionLabel}
              </button>
            ) : null}
            <button
              type="button"
              onClick={dismiss}
              aria-label="Dismiss notification"
              className="grid size-7 shrink-0 place-items-center rounded-full text-on-ink/75 transition-colors hover:bg-on-ink/10 hover:text-on-ink"
            >
              <X size={13} weight="bold" />
            </button>
          </div>
        ) : null}
      </div>
    </ToastContext.Provider>
  );
}
