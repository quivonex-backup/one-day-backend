import { useEffect, useRef } from "react";
import type { GlobalError } from "../../utils/errorHandler";

interface GlobalErrorBoxProps {
  error: GlobalError;
  onClose: () => void;
}

function ErrorIcon({
  type,
}: {
  type: GlobalError["type"];
}) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      width="32"
      height="32"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {type === "network" ? (
        <>
          <path d="M2 2l20 20" />
          <path d="M8.5 16.5a5 5 0 0 1 7 0" />
          <path d="M2 8.8a15 15 0 0 1 3-2" />
          <path d="M9 4.5a15 15 0 0 1 13 4.3" />
          <path d="M16.5 12a10 10 0 0 1 2.5 1.5" />
          <circle cx="12" cy="20" r=".7" />
        </>
      ) : type === "timeout" ? (
        <>
          <circle cx="12" cy="12" r="9" />
          <path d="M12 7v5l3 2" />
        </>
      ) : type === "forbidden" ||
        type === "unauthorized" ? (
        <>
          <rect x="5" y="10" width="14" height="11" rx="2" />
          <path d="M8 10V7a4 4 0 0 1 8 0v3" />
          <path d="M12 14v3" />
        </>
      ) : type === "not-found" ? (
        <>
          <circle cx="10.5" cy="10.5" r="6.5" />
          <path d="m16 16 5 5" />
          <path d="M10.5 7.5v4" />
          <path d="M10.5 14h.01" />
        </>
      ) : (
        <>
          <path d="M10.3 3.9 2.5 18a2 2 0 0 0 1.7 3h15.6a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0Z" />
          <path d="M12 9v4" />
          <path d="M12 17h.01" />
        </>
      )}
    </svg>
  );
}

export default function GlobalErrorBox({
  error,
  onClose,
}: GlobalErrorBoxProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const dialog = dialogRef.current;

    if (dialog && !dialog.open) {
      dialog.showModal();
    }

    return () => {
      if (dialog?.open) {
        dialog.close();
      }
    };
  }, []);

  const isWarning =
    error.type === "timeout" ||
    error.type === "rate-limit";

  const canReload =
    error.type === "network" ||
    error.type === "timeout" ||
    error.type === "server" ||
    error.type === "unknown";

  const handleReload = () => {
    const confirmed = window.confirm(
      "Reload this page? Unsaved changes may be lost.",
    );

    if (confirmed) {
      window.location.reload();
    }
  };

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby="global-error-title"
      aria-describedby="global-error-description"
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
      className="
        fixed inset-0 m-auto
        w-[calc(100%-2rem)] max-w-[420px]
        rounded-2xl border-0 bg-white p-0
        shadow-2xl outline-none
        backdrop:bg-slate-950/50
        backdrop:backdrop-blur-sm
      "
    >
      <div className="relative px-6 pb-6 pt-8 sm:px-8">

        {/* Close button */}
        <button
          type="button"
          onClick={onClose}
          aria-label="Close error message"
          className="
            absolute right-4 top-4
            flex h-8 w-8 items-center justify-center
            rounded-full text-xl text-slate-400
            transition hover:bg-slate-100
            hover:text-slate-700
          "
        >
          &times;
        </button>

        {/* Error icon */}
        <div
          className={`
            mx-auto mb-5 flex h-[72px] w-[72px]
            items-center justify-center rounded-full
            ${
              isWarning
                ? "bg-amber-50 text-amber-600"
                : "bg-red-50 text-red-600"
            }
          `}
        >
          <ErrorIcon type={error.type} />
        </div>

        {/* Error title */}
        <h2
          id="global-error-title"
          className="
            text-center text-xl font-bold
            tracking-tight text-slate-900
          "
        >
          {error.title}
        </h2>

        {/* Error description */}
        <p
          id="global-error-description"
          className="
            mt-3 text-center text-sm
            leading-6 text-slate-500
          "
        >
          {error.message}
        </p>

        {/* HTTP status */}
        {error.status && (
          <div className="mt-4 flex justify-center">
            <span
              className="
                rounded-full bg-slate-100
                px-3 py-1 text-xs font-medium
                text-slate-500
              "
            >
              Error code: {error.status}
            </span>
          </div>
        )}

        {/* Action buttons */}
        <div
          className={`
            mt-6 grid gap-3
            ${
              canReload
                ? "grid-cols-2"
                : "grid-cols-1"
            }
          `}
        >
          <button
            type="button"
            onClick={onClose}
            autoFocus
            className="
              rounded-xl border border-slate-200
              px-4 py-3 text-sm font-semibold
              text-slate-700 transition
              hover:bg-slate-50
              focus-visible:ring-2
              focus-visible:ring-blue-500
            "
          >
            {canReload ? "Dismiss" : "Okay"}
          </button>

          {canReload && (
            <button
              type="button"
              onClick={handleReload}
              className="
                rounded-xl bg-blue-600
                px-4 py-3 text-sm font-semibold
                text-white transition
                hover:bg-blue-700
                focus-visible:ring-2
                focus-visible:ring-blue-500
              "
            >
              Reload Page
            </button>
          )}
        </div>
      </div>
    </dialog>
  );
}