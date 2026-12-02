import { useEffect, useState } from "react";
import { useLocation } from "react-router";
import { Check, Lightbulb, X } from "lucide-react";

import {
  AUTH_CHANGED,
  getUserId as getStoredUserId,
} from "../../services/session";

interface GuidanceMessage {
  type: "welcome" | "tip";
  id: string;
  title: string;
  description: string;
}

const STORAGE_PREFIX = "oneday:first-use-guidance:";

function getUserId(): string {
  return getStoredUserId() || "";
}

function getSeenGuidance(userId: string): Set<string> {
  try {
    const stored = localStorage.getItem(
      `${STORAGE_PREFIX}${userId}`,
    );

    const parsed: unknown = stored
      ? JSON.parse(stored)
      : [];

    return new Set(
      Array.isArray(parsed)
        ? parsed.filter(
            (item): item is string =>
              typeof item === "string",
          )
        : [],
    );
  } catch (error) {
    console.error(
      "Unable to read first-use guidance state.",
      error,
    );

    return new Set();
  }
}

function markGuidanceSeen(
  userId: string,
  id: string,
): void {
  const seen = getSeenGuidance(userId);

  seen.add(id);

  try {
    localStorage.setItem(
      `${STORAGE_PREFIX}${userId}`,
      JSON.stringify([...seen]),
    );
  } catch (error) {
    console.error(
      "Unable to save first-use guidance state.",
      error,
    );
  }
}

export default function FirstUseGuidanceHost() {
  const { pathname } = useLocation();

  const [userId, setUserId] = useState<string>(getUserId);
  const [message, setMessage] =
    useState<GuidanceMessage | null>(null);

  useEffect(() => {
    const refreshUser = () => {
      setUserId(getUserId());
    };

    window.addEventListener(
      AUTH_CHANGED,
      refreshUser,
    );

    window.addEventListener(
      "storage",
      refreshUser,
    );

    return () => {
      window.removeEventListener(
        AUTH_CHANGED,
        refreshUser,
      );

      window.removeEventListener(
        "storage",
        refreshUser,
      );
    };
  }, []);

  useEffect(() => {
    if (!userId || pathname === "/login") {
      setMessage(null);
      return;
    }

    if (getSeenGuidance(userId).has("welcome")) {
      return;
    }

    setMessage({
      type: "welcome",
      id: "welcome",
      title: "Welcome to OneDayWork!",
      description:
        "Explore jobs, manage applications, or post jobs and hire workers. The first time you open a key section or use an important action, we’ll explain what it does.",
    });
  }, [pathname, userId]);

  useEffect(() => {
    const showFirstUseTip = (
      event: MouseEvent,
    ): void => {
      if (!userId || message?.type === "welcome") {
        return;
      }

      if (!(event.target instanceof Element)) {
        return;
      }

      const target = event.target.closest<HTMLElement>(
        "[data-first-use-guide]",
      );

      if (!target) {
        return;
      }

      const id = target.dataset.firstUseGuide;
      const title = target.dataset.firstUseTitle;
      const description =
        target.dataset.firstUseDescription;

      if (
        !id ||
        !title ||
        !description ||
        getSeenGuidance(userId).has(id)
      ) {
        return;
      }

      markGuidanceSeen(userId, id);

      setMessage({
        type: "tip",
        id,
        title,
        description,
      });
    };

    document.addEventListener(
      "click",
      showFirstUseTip,
    );

    return () => {
      document.removeEventListener(
        "click",
        showFirstUseTip,
      );
    };
  }, [message?.type, userId]);

  if (!message) {
    return null;
  }

  const dismiss = (): void => {
    if (userId) {
      markGuidanceSeen(userId, message.id);
    }

    setMessage(null);
  };

  if (message.type === "welcome") {
    return (
      <div
        className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-950/45 p-4"
        role="presentation"
      >
        <section
          aria-labelledby="first-use-welcome-title"
          aria-modal="true"
          className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl sm:p-8"
          role="dialog"
        >
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-blue-50 text-blue-700">
            <Lightbulb size={24} />
          </div>

          <h2
            id="first-use-welcome-title"
            className="mt-4 text-xl font-extrabold text-slate-900"
          >
            {message.title}
          </h2>

          <p className="mt-2 text-sm leading-6 text-slate-600">
            {message.description}
          </p>

          <button
            type="button"
            onClick={dismiss}
            className="mt-6 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-blue-600 px-4 py-3 text-sm font-bold text-white transition hover:bg-blue-700"
          >
            <Check size={17} />
            Start exploring
          </button>
        </section>
      </div>
    );
  }

  return (
    <aside
      aria-live="polite"
      role="status"
      className="fixed bottom-4 right-4 z-[100] w-[calc(100%-2rem)] max-w-sm rounded-2xl border border-blue-100 bg-white p-4 shadow-xl sm:bottom-6 sm:right-6"
    >
      <div className="flex items-start gap-3">
        <span className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-orange-50 text-orange-600">
          <Lightbulb size={19} />
        </span>

        <div className="min-w-0 flex-1">
          <p className="text-xs font-bold uppercase tracking-wide text-blue-700">
            Quick tip
          </p>

          <h2 className="mt-1 text-sm font-extrabold text-slate-900">
            {message.title}
          </h2>

          <p className="mt-1 text-sm leading-5 text-slate-600">
            {message.description}
          </p>
        </div>

        <button
          type="button"
          aria-label="Close tip"
          onClick={dismiss}
          className="rounded-lg p-1 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700"
        >
          <X size={18} />
        </button>
      </div>
    </aside>
  );
}