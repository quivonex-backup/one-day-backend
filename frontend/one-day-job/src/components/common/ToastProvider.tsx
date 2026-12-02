import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type KeyboardEvent as ReactKeyboardEvent,
  type ReactNode,
} from "react";
import { AlertCircle, CheckCircle2, Info, TriangleAlert, X } from "lucide-react";

/**
 * GLOBAL POPUP MESSAGES FOR THE WHOLE WEBSITE
 *
 * Put this file at: src/components/common/ToastProvider.tsx
 *
 * 1) Wrap your app ONCE (src/main.tsx):
 *
 *      <ToastProvider>
 *        <App />
 *      </ToastProvider>
 *
 * 2) Use it on any page / component:
 *
 *      const toast = useToast();
 *      toast.success("Applied to the job successfully.");
 *      toast.error("Invalid phone number.");
 *
 *    Optional settings (all are optional):
 *
 *      toast.success("Job posted.", {
 *        title: "Job posted",
 *        duration: 6000,
 *        actionLabel: "View jobs",
 *        onAction: () => navigate("/contractor/manage-jobs"),
 *      });
 *
 * 3) Anywhere WITHOUT a hook (services, axios interceptors, utils):
 *
 *      import { toast } from "../components/common/ToastProvider";
 *      toast.error("Session expired. Please log in again.");
 *
 * How the popup behaves:
 *  - Slides in, closes by itself, and shows a time bar.
 *  - Hover (or focus) pauses the timer, so users can finish reading.
 *  - Click anywhere on it, press the X, or press Esc to close.
 *  - Optional action button (for example "View jobs", "Undo").
 *  - "Clear all" appears when several popups are open.
 */

// ==========================================
// TYPES
// ==========================================

type ToastKind = "success" | "error" | "warning" | "info";

interface ToastOptions {
  /** Replaces the default title ("Success", "Error"...). */
  title?: string;
  /** Time on screen in milliseconds. */
  duration?: number;
  /** Text of an optional action button. */
  actionLabel?: string;
  /** Runs when the action button is clicked (the popup then closes). */
  onAction?: () => void;
}

interface ToastItem extends ToastOptions {
  id: number;
  kind: ToastKind;
  message: string;
  duration: number;
}

interface ToastApi {
  success: (message: string, options?: ToastOptions) => void;
  error: (message: string, options?: ToastOptions) => void;
  warning: (message: string, options?: ToastOptions) => void;
  info: (message: string, options?: ToastOptions) => void;
}

// ==========================================
// GLOBAL EMITTER (lets non-React code show toasts)
// ==========================================

type Listener = (
  kind: ToastKind,
  message: string,
  options?: ToastOptions,
) => void;

let listener: Listener | null = null;

function emit(kind: ToastKind, message: string, options?: ToastOptions): void {
  if (!message) return;
  listener?.(kind, message, options);
}

export const toast: ToastApi = {
  success: (message, options) => emit("success", message, options),
  error: (message, options) => emit("error", message, options),
  warning: (message, options) => emit("warning", message, options),
  info: (message, options) => emit("info", message, options),
};

// ==========================================
// CONFIG
// ==========================================

const MAX_VISIBLE = 4;
const EXIT_MS = 180;

const DEFAULT_DURATION: Record<ToastKind, number> = {
  success: 4500,
  info: 5000,
  warning: 6000,
  error: 6000,
};

const STYLES: Record<
  ToastKind,
  {
    title: string;
    box: string;
    icon: string;
    text: string;
    bar: string;
    action: string;
  }
> = {
  success: {
    title: "Success",
    box: "border-status-success/25",
    icon: "bg-status-success-light text-status-success",
    text: "text-status-success",
    bar: "bg-status-success",
    action: "text-status-success hover:bg-status-success-light",
  },
  error: {
    title: "Something went wrong",
    box: "border-status-danger/25",
    icon: "bg-status-danger-light text-status-danger",
    text: "text-status-danger",
    bar: "bg-status-danger",
    action: "text-status-danger hover:bg-status-danger-light",
  },
  warning: {
    title: "Please check",
    box: "border-status-warning/25",
    icon: "bg-status-warning-light text-status-warning",
    text: "text-status-warning",
    bar: "bg-status-warning",
    action: "text-status-warning hover:bg-status-warning-light",
  },
  info: {
    title: "Information",
    box: "border-status-info/25",
    icon: "bg-status-info-light text-status-info",
    text: "text-status-info",
    bar: "bg-status-info",
    action: "text-status-info hover:bg-status-info-light",
  },
};

function KindIcon({ kind }: { kind: ToastKind }) {
  if (kind === "success") return <CheckCircle2 size={18} />;
  if (kind === "warning") return <TriangleAlert size={18} />;
  if (kind === "info") return <Info size={18} />;
  return <AlertCircle size={18} />;
}

// ==========================================
// ANIMATIONS
// ==========================================

const ANIMATION_CSS = `
@keyframes toast-in {
  from { opacity: 0; transform: translateY(-12px) scale(0.98); }
  to   { opacity: 1; transform: translateY(0) scale(1); }
}
@keyframes toast-out {
  from { opacity: 1; transform: translateY(0) scale(1); }
  to   { opacity: 0; transform: translateY(-8px) scale(0.98); }
}
@keyframes toast-progress {
  from { transform: scaleX(1); }
  to   { transform: scaleX(0); }
}
@media (prefers-reduced-motion: reduce) {
  .toast-card, .toast-bar { animation-duration: 1ms !important; }
}
`;

// ==========================================
// ONE POPUP CARD
// ==========================================

function ToastCard({
  item,
  onDismiss,
}: {
  item: ToastItem;
  onDismiss: (id: number) => void;
}) {
  const style = STYLES[item.kind];
  const urgent = item.kind === "error" || item.kind === "warning";

  const [paused, setPaused] = useState(false);
  const [leaving, setLeaving] = useState(false);

  const remaining = useRef(item.duration);
  const startedAt = useRef(0);

  const close = useCallback(() => {
    setLeaving(true);
    window.setTimeout(() => onDismiss(item.id), EXIT_MS);
  }, [item.id, onDismiss]);

  // Auto close. The timer stops while the user hovers or focuses the popup
  // and continues with the time that was left.
  useEffect(() => {
    if (paused || leaving) return;

    startedAt.current = Date.now();
    const timer = window.setTimeout(close, remaining.current);

    return () => {
      window.clearTimeout(timer);
      remaining.current = Math.max(
        0,
        remaining.current - (Date.now() - startedAt.current),
      );
    };
  }, [paused, leaving, close]);

  function handleKeyDown(event: ReactKeyboardEvent<HTMLDivElement>): void {
    if (event.key === "Escape") {
      event.stopPropagation();
      close();
    }
  }

  return (
    <div
      role={urgent ? "alert" : "status"}
      tabIndex={0}
      onClick={close}
      onKeyDown={handleKeyDown}
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onFocus={() => setPaused(true)}
      onBlur={() => setPaused(false)}
      style={{
        animation: `${leaving ? "toast-out" : "toast-in"} ${EXIT_MS + 70}ms ease-out forwards`,
      }}
      className={`toast-card pointer-events-auto relative cursor-pointer overflow-hidden rounded-xl border bg-surface-card text-brand-dark shadow-ui-hover outline-none transition-shadow hover:shadow-2xl focus-visible:ring-2 focus-visible:ring-brand-primary ${style.box}`}
    >
      <div className="flex items-start gap-2.5 px-3 py-3">
        <span
          className={`mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full ${style.icon}`}
        >
          <KindIcon kind={item.kind} />
        </span>

        <div className="min-w-0 flex-1">
          <p className={`text-sm font-semibold leading-5 ${style.text}`}>
            {item.title || style.title}
          </p>

          <p className="mt-1 break-words text-[13px] leading-5 text-content-secondary">
            {item.message}
          </p>

          {item.actionLabel && item.onAction && (
            <button
              type="button"
              onClick={(event) => {
                event.stopPropagation();
                item.onAction?.();
                close();
              }}
              className={`mt-2 rounded-md px-2 py-1 text-xs font-semibold transition ${style.action}`}
            >
              {item.actionLabel}
            </button>
          )}
        </div>

        <button
          type="button"
          onClick={(event) => {
            event.stopPropagation();
            close();
          }}
          aria-label="Close message"
          className="shrink-0 rounded-md p-1.5 text-content-muted transition hover:bg-surface-muted hover:text-brand-dark"
        >
          <X size={18} />
        </button>
      </div>

      {/* time bar: shows how long the popup stays, pauses on hover */}
      <div className="h-1 w-full bg-surface-muted">
        <div
          className={`toast-bar h-full origin-left ${style.bar}`}
          style={{
            animation: `toast-progress ${item.duration}ms linear forwards`,
            animationPlayState: paused ? "paused" : "running",
          }}
        />
      </div>
    </div>
  );
}

// ==========================================
// CONTEXT + PROVIDER
// ==========================================

const ToastContext = createContext<ToastApi>(toast);

export function useToast(): ToastApi {
  return useContext(ToastContext);
}

export function ToastProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<ToastItem[]>([]);
  const nextId = useRef(1);

  const dismiss = useCallback((id: number) => {
    setItems((current) => current.filter((item) => item.id !== id));
  }, []);

  useEffect(() => {
    listener = (kind, message, options) => {
      setItems((current) => {
        // The same message already on screen is not shown twice.
        if (current.some((item) => item.kind === kind && item.message === message)) {
          return current;
        }

        const next: ToastItem = {
          ...options,
          id: nextId.current++,
          kind,
          message,
          duration: options?.duration ?? DEFAULT_DURATION[kind],
        };

        return [...current, next].slice(-MAX_VISIBLE);
      });
    };

    return () => {
      listener = null;
    };
  }, []);

  return (
    <ToastContext.Provider value={toast}>
      {children}

      <style>{ANIMATION_CSS}</style>

      <div
        aria-live="polite"
        className="pointer-events-none fixed inset-x-0 top-[max(0.75rem,env(safe-area-inset-top))] z-[1000] flex flex-col gap-2 px-3 sm:left-auto sm:right-4 sm:w-[24rem] sm:px-0"
      >
        {items.map((item) => (
          <ToastCard key={item.id} item={item} onDismiss={dismiss} />
        ))}

        {items.length > 1 && (
          <button
            type="button"
            onClick={() => setItems([])}
            className="pointer-events-auto self-end rounded-full bg-brand-dark/90 px-3 py-1 text-xs font-medium text-white shadow transition hover:bg-brand-hover"
          >
            Clear all
          </button>
        )}
      </div>
    </ToastContext.Provider>
  );
}