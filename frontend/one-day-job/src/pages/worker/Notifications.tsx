import { useCallback, useEffect, useMemo, useState } from "react";
import axios from "axios";
import {
  AlertCircle,
  Bell,
  BriefcaseBusiness,
  CheckCheck,
  CheckCircle2,
  CircleDollarSign,
  Clock3,
  Loader2,
  RefreshCw,
  Trash2,
  UserCheck,
  X,
  XCircle,
  type LucideIcon,
} from "lucide-react";

import api from "../../services/api";
import Pagination, {
  usePagination,
} from "../../components/common/Pagination";
import NumericValue from "../../components/common/NumericValue";
import { publishUnreadNotificationCount } from "../../services/notificationsService";

interface NotificationItem {
  id: number;
  notification_type: string;
  title: string;
  message: string;
  is_read: boolean;
  created_at: string;
}

interface NotificationsResponse {
  success: boolean;
  count: number;
  data: NotificationItem[];
}

interface UnreadCountResponse {
  success: boolean;
  unread_count: number;
}

type TabKey = "ALL" | "UNREAD";

type ClearAction =
  | { type: "single"; notification: NotificationItem }
  | { type: "selected" }
  | { type: "all" }
  | null;

const NGROK_CONFIG = {
  headers: { "ngrok-skip-browser-warning": "true" },
};

function getErrorMessage(error: unknown): string {
  if (axios.isAxiosError(error)) {
    const responseData = error.response?.data as
      | { message?: string; detail?: string }
      | undefined;

    if (typeof responseData?.message === "string") {
      return responseData.message;
    }

    if (typeof responseData?.detail === "string") {
      return responseData.detail;
    }

    if (error.response?.status === 401) {
      return "Your login session has expired. Please log in again.";
    }

    if (error.response?.status === 403) {
      return "You do not have permission to view notifications.";
    }

    if (!error.response) {
      return "Unable to reach the server. Please check your connection.";
    }
  }

  return error instanceof Error
    ? error.message
    : "Unable to load notifications.";
}

function getTimeLabel(value: string): string {
  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return "Recently";
  }

  const difference = Date.now() - date.getTime();
  const minutes = Math.floor(difference / 60_000);
  const hours = Math.floor(difference / 3_600_000);
  const days = Math.floor(difference / 86_400_000);

  if (minutes < 1) return "Just now";
  if (minutes < 60) return `${minutes} min ago`;
  if (hours < 24) return `${hours} hour${hours === 1 ? "" : "s"} ago`;
  if (days < 7) return `${days} day${days === 1 ? "" : "s"} ago`;

  return date.toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

function getNotificationIcon(type: string): LucideIcon {
  switch (type) {
    case "SHORTLISTED":
    case "HIRED":
      return UserCheck;

    case "REJECTED":
    case "JOB_REJECTED":
    case "PAYMENT_FAILED":
      return XCircle;

    case "PAYMENT_SUCCESS":
      return CircleDollarSign;

    case "JOB_APPLICATION":
    case "JOB_APPROVED":
      return BriefcaseBusiness;

    default:
      return Bell;
  }
}

function getNotificationIconStyle(type: string): string {
  switch (type) {
    case "SHORTLISTED":
      return "bg-status-shortlisted-light text-status-shortlisted";

    case "HIRED":
    case "JOB_APPROVED":
    case "PAYMENT_SUCCESS":
      return "bg-status-success-light text-status-success";

    case "REJECTED":
    case "JOB_REJECTED":
    case "PAYMENT_FAILED":
      return "bg-status-danger-light text-red-700";

    case "JOB_APPLICATION":
      return "bg-brand-light text-brand-primary";

    default:
      return "bg-surface-muted text-content-secondary";
  }
}

/* Current backend has no delete endpoint.
   Cleared notification IDs are stored only in this browser. */
function clearedStorageKey(): string {
  const identity =
    sessionStorage.getItem("user_id") ||
    localStorage.getItem("user_id") ||
    sessionStorage.getItem("user_email") ||
    localStorage.getItem("user_email") ||
    "current-account";

  return `oneday:cleared-notifications:${identity}`;
}

function loadClearedIds(): number[] {
  try {
    const parsed: unknown = JSON.parse(
      localStorage.getItem(clearedStorageKey()) || "[]",
    );

    return Array.isArray(parsed)
      ? parsed.filter((id): id is number => Number.isInteger(id) && id > 0)
      : [];
  } catch {
    return [];
  }
}

function saveClearedIds(ids: number[]): void {
  try {
    localStorage.setItem(clearedStorageKey(), JSON.stringify(ids));
  } catch {
    // Browser storage may be disabled.
  }
}

export default function Notifications() {
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [backendUnreadCount, setBackendUnreadCount] = useState(0);

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const [markingId, setMarkingId] = useState<number | null>(null);
  const [markingAll, setMarkingAll] = useState(false);
  const [clearingAll, setClearingAll] = useState(false);
  const [clearedIds, setClearedIds] = useState<number[]>(loadClearedIds);

  const [selectedIds, setSelectedIds] = useState<number[]>([]);
  const [selectionMode, setSelectionMode] = useState(false);
  const [clearAction, setClearAction] = useState<ClearAction>(null);

  const [error, setError] = useState("");
  const [successMessage, setSuccessMessage] = useState("");
  const [tab, setTab] = useState<TabKey>("ALL");

  const loadNotifications = useCallback(async (isRefresh = false) => {
    if (isRefresh) {
      setRefreshing(true);
    } else {
      setLoading(true);
    }

    setError("");

    try {
      const [notificationsResponse, unreadResponse] = await Promise.all([
        api.post<NotificationsResponse>(
          "/notifications/my/",
          {},
          NGROK_CONFIG,
        ),
        api.post<UnreadCountResponse>(
          "/notifications/unread-count/",
          {},
          NGROK_CONFIG,
        ),
      ]);

      if (
        !notificationsResponse.data.success ||
        !Array.isArray(notificationsResponse.data.data)
      ) {
        throw new Error("Unable to load notifications.");
      }

      const savedClearedIds = loadClearedIds();

      setClearedIds(savedClearedIds);
      setSelectedIds([]);

      setNotifications(
        notificationsResponse.data.data.filter(
          (item) => !savedClearedIds.includes(item.id),
        ),
      );

      if (unreadResponse.data.success) {
        setBackendUnreadCount(unreadResponse.data.unread_count);
        publishUnreadNotificationCount(unreadResponse.data.unread_count);
      }
    } catch (err: unknown) {
      setError(getErrorMessage(err));
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    void loadNotifications();
  }, [loadNotifications]);

  useEffect(() => {
    if (!successMessage) return;

    const timer = window.setTimeout(() => setSuccessMessage(""), 4000);

    return () => window.clearTimeout(timer);
  }, [successMessage]);

  const unreadCount = useMemo(() => {
    const localUnreadCount = notifications.filter(
      (notification) => !notification.is_read,
    ).length;

    return Math.max(localUnreadCount, backendUnreadCount);
  }, [backendUnreadCount, notifications]);

  const visibleNotifications = useMemo(() => {
    return tab === "UNREAD"
      ? notifications.filter((notification) => !notification.is_read)
      : notifications;
  }, [notifications, tab]);

  const {
    page,
    setPage,
    resetPage,
    paginatedItems: paginatedNotifications,
  } = usePagination(visibleNotifications);

  const selectedNotifications = useMemo(() => {
    return notifications.filter((notification) =>
      selectedIds.includes(notification.id),
    );
  }, [notifications, selectedIds]);

  const isAllVisibleSelected =
    visibleNotifications.length > 0 &&
    visibleNotifications.every((notification) =>
      selectedIds.includes(notification.id),
    );

  const markAsRead = async (notification: NotificationItem): Promise<void> => {
    if (notification.is_read || markingId !== null) return;

    setMarkingId(notification.id);
    setError("");

    try {
      const response = await api.post<{ success: boolean; message?: string }>(
        "/notifications/mark-read/",
        { notification_id: notification.id },
        NGROK_CONFIG,
      );

      if (!response.data.success) {
        throw new Error(
          response.data.message || "Unable to mark notification as read.",
        );
      }

      setNotifications((previous) =>
        previous.map((item) =>
          item.id === notification.id ? { ...item, is_read: true } : item,
        ),
      );

      const nextUnread = Math.max(0, backendUnreadCount - 1);

      setBackendUnreadCount(nextUnread);
      publishUnreadNotificationCount(nextUnread);
    } catch (err: unknown) {
      setError(getErrorMessage(err));
    } finally {
      setMarkingId(null);
    }
  };

  const markAllAsRead = async (): Promise<void> => {
    if (markingAll || unreadCount === 0) return;

    setMarkingAll(true);
    setError("");

    try {
      const response = await api.post<{ success: boolean; message?: string }>(
        "/notifications/mark-all-read/",
        {},
        NGROK_CONFIG,
      );

      if (!response.data.success) {
        throw new Error(
          response.data.message || "Unable to mark notifications as read.",
        );
      }

      setNotifications((previous) =>
        previous.map((notification) => ({
          ...notification,
          is_read: true,
        })),
      );

      setBackendUnreadCount(0);
      publishUnreadNotificationCount(0);
      setSuccessMessage(
        response.data.message || "All notifications marked as read.",
      );
    } catch (err: unknown) {
      setError(getErrorMessage(err));
    } finally {
      setMarkingAll(false);
    }
  };

  const toggleNotificationSelection = (notificationId: number): void => {
    setSelectedIds((previous) =>
      previous.includes(notificationId)
        ? previous.filter((id) => id !== notificationId)
        : [...previous, notificationId],
    );
  };

  const toggleSelectAllVisible = (): void => {
    const visibleIds = visibleNotifications.map((notification) => notification.id);

    setSelectedIds((previous) => {
      if (isAllVisibleSelected) {
        return previous.filter((id) => !visibleIds.includes(id));
      }

      return Array.from(new Set([...previous, ...visibleIds]));
    });
  };

  const closeSelectionMode = (): void => {
    setSelectionMode(false);
    setSelectedIds([]);
  };

  const getClearTargets = (): NotificationItem[] => {
    if (!clearAction) return [];

    if (clearAction.type === "single") {
      return [clearAction.notification];
    }

    if (clearAction.type === "selected") {
      return selectedNotifications;
    }

    return notifications;
  };

  const confirmClear = async (): Promise<void> => {
    const targets = getClearTargets();

    if (!targets.length) {
      setClearAction(null);
      return;
    }

    setClearingAll(true);
    setError("");

    try {
      const unreadTargets = targets.filter((notification) => !notification.is_read);

      /* Mark unread notifications as read first, so bell count is correct. */
      await Promise.all(
        unreadTargets.map(async (notification) => {
          const response = await api.post<{ success: boolean; message?: string }>(
            "/notifications/mark-read/",
            { notification_id: notification.id },
            NGROK_CONFIG,
          );

          if (!response.data.success) {
            throw new Error(
              response.data.message || "Unable to clear notification.",
            );
          }
        }),
      );

      const targetIds = targets.map((notification) => notification.id);

      const nextCleared = Array.from(
        new Set([...clearedIds, ...targetIds]),
      );

      saveClearedIds(nextCleared);
      setClearedIds(nextCleared);

      setNotifications((previous) =>
        previous.filter((notification) => !targetIds.includes(notification.id)),
      );

      const nextUnread = Math.max(0, backendUnreadCount - unreadTargets.length);

      setBackendUnreadCount(nextUnread);
      publishUnreadNotificationCount(nextUnread);

      setSelectedIds([]);
      setSelectionMode(false);
      setClearAction(null);
      resetPage();

      if (clearAction?.type === "all") {
        setTab("ALL");
        setSuccessMessage("All notifications were cleared from this browser.");
      } else if (targetIds.length === 1) {
        setSuccessMessage("Notification cleared from this browser.");
      } else {
        setSuccessMessage(
          `${targetIds.length} notifications cleared from this browser.`,
        );
      }
    } catch (err: unknown) {
      setError(getErrorMessage(err));
    } finally {
      setClearingAll(false);
    }
  };

  const tabs: { key: TabKey; label: string; count: number }[] = [
    { key: "ALL", label: "All", count: notifications.length },
    { key: "UNREAD", label: "Unread", count: unreadCount },
  ];

const clearModalTitle =
  clearAction?.type === "all"
    ? "Delete all notifications?"
    : clearAction?.type === "selected"
      ? `Delete ${selectedNotifications.length} selected notification${
          selectedNotifications.length === 1 ? "" : "s"
        }?`
      : "Delete this notification?";

  return (
    <main className="mx-auto w-full min-w-0 max-w-4xl space-y-3">
      <section className="rounded-ui-card bg-linear-to-br from-brand-dark via-brand-dark to-brand-primary p-4 text-white shadow-ui-hover sm:p-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="flex min-w-0 items-start gap-3">
            <span className="hidden shrink-0 rounded-ui-card bg-white/15 p-3 sm:block">
              <Bell size={28} />
            </span>

            <div className="min-w-0">
              <h1 className="break-words text-page-title font-semibold sm:text-xl">
                Notifications
              </h1>

              <p className="mt-2 text-body text-brand-light">
                {loading
                  ? "Checking for updates..."
                  : unreadCount > 0
                    ? `You have ${unreadCount} unread notification${
                        unreadCount === 1 ? "" : "s"
                      }.`
                    : "You are all caught up."}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => void loadNotifications(true)}
            disabled={loading || refreshing}
            className="inline-flex items-center gap-2 rounded-xl border border-white/30 bg-white/10 px-4 py-2.5 text-body font-semibold text-white transition hover:bg-white/20 disabled:cursor-not-allowed disabled:opacity-60"
          >
            <RefreshCw size={17} className={refreshing ? "animate-spin" : ""} />
            Refresh
          </button>
        </div>
      </section>

      {error && (
        <section
          role="alert"
          className="flex items-start gap-3 rounded-ui-card border border-red-200 bg-status-danger-light p-3 text-red-700"
        >
          <AlertCircle size={21} className="mt-0.5 shrink-0" />

          <div>
            <h2 className="font-semibold">Something went wrong</h2>
            <p className="mt-1 text-body">{error}</p>

            <button
              type="button"
              onClick={() => void loadNotifications()}
              className="mt-3 rounded-lg bg-status-danger px-4 py-2 text-body font-semibold text-white hover:bg-red-700"
            >
              Try again
            </button>
          </div>
        </section>
      )}

      {successMessage && (
        <section className="flex items-center justify-between gap-3 rounded-ui-card border border-green-200 bg-status-success-light p-4 text-body font-semibold text-status-success">
          <span className="flex items-center gap-2">
            <CheckCircle2 size={19} />
            {successMessage}
          </span>

          <button
            type="button"
            onClick={() => setSuccessMessage("")}
            aria-label="Dismiss message"
            className="rounded-full p-1 hover:bg-status-success-light"
          >
            <X size={16} />
          </button>
        </section>
      )}

      {!loading && notifications.length > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div
            className="inline-flex rounded-xl bg-surface-muted p-1"
            role="tablist"
          >
            {tabs.map((item) => {
              const active = tab === item.key;

              return (
                <button
                  key={item.key}
                  type="button"
                  onClick={() => {
                    setTab(item.key);
                    resetPage();
                    setSelectedIds([]);
                  }}
                  className={`inline-flex items-center gap-2 rounded-lg px-4 py-2 text-body font-semibold transition ${
                    active
                      ? "bg-brand-primary text-white shadow-ui-card"
                      : "text-content-secondary hover:text-brand-dark"
                  }`}
                >
                  {item.label}

                  <span className="rounded-full bg-line-default px-1.5 text-xs text-content-secondary">
                    <NumericValue>{item.count}</NumericValue>
                  </span>
                </button>
              );
            })}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {!selectionMode ? (
              <>
                <button
                  type="button"
                  onClick={() => setSelectionMode(true)}
                  className="rounded-lg border border-line-default bg-white px-3 py-2 text-xs font-semibold text-content-secondary transition hover:bg-surface-page"
                >
                  Select notifications
                </button>

                <button
                  type="button"
                  onClick={() => setClearAction({ type: "all" })}
                  className="inline-flex items-center gap-2 rounded-lg border border-red-200 bg-white px-3 py-2 text-xs font-semibold text-status-danger transition hover:bg-status-danger-light"
                >
                  <Trash2 size={15} />
                  Clear all
                </button>
              </>
            ) : (
              <>
                <button
                  type="button"
                  onClick={toggleSelectAllVisible}
                  className="rounded-lg border border-brand-light bg-brand-light px-3 py-2 text-xs font-semibold text-brand-primary hover:bg-brand-light"
                >
                  {isAllVisibleSelected ? "Unselect all" : "Select all"}
                </button>

                <button
                  type="button"
                  disabled={selectedIds.length === 0}
                  onClick={() => setClearAction({ type: "selected" })}
                  className="inline-flex items-center gap-2 rounded-lg bg-status-danger px-3 py-2 text-xs font-semibold text-white transition hover:bg-red-700 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  <Trash2 size={15} />
                  Delete selected ({selectedIds.length})
                </button>

                <button
                  type="button"
                  onClick={closeSelectionMode}
                  className="rounded-lg px-3 py-2 text-xs font-semibold text-content-secondary hover:bg-surface-muted"
                >
                  Cancel
                </button>
              </>
            )}

            <button
              type="button"
              onClick={() => void markAllAsRead()}
              disabled={markingAll || unreadCount === 0}
              className="inline-flex items-center gap-2 rounded-xl border border-brand-light bg-white px-4 py-2.5 text-body font-semibold text-brand-primary transition hover:bg-brand-light disabled:cursor-not-allowed disabled:opacity-50"
            >
              {markingAll ? (
                <Loader2 size={17} className="animate-spin" />
              ) : (
                <CheckCheck size={18} />
              )}
              Mark all as read
            </button>
          </div>
        </div>
      )}

      {loading && (
        <section className="overflow-hidden rounded-ui-card border border-line-default bg-white">
          {[1, 2, 3].map((item) => (
            <div
              key={item}
              className="flex animate-pulse gap-3 border-b border-surface-muted p-3 last:border-b-0"
            >
              <div className="h-11 w-11 shrink-0 rounded-xl bg-surface-muted" />
              <div className="flex-1 space-y-3">
                <div className="h-4 w-1/2 rounded bg-surface-muted" />
                <div className="h-3 w-full rounded bg-surface-muted" />
                <div className="h-3 w-1/4 rounded bg-surface-muted" />
              </div>
            </div>
          ))}
        </section>
      )}

      {!loading && !error && visibleNotifications.length === 0 && (
        <section className="rounded-ui-card border border-line-default bg-white p-6 text-center shadow-ui-card">
          <span className="mx-auto flex h-16 w-16 items-center justify-center rounded-ui-card bg-brand-light text-brand-primary">
            <Bell size={30} />
          </span>

          <h2 className="mt-3 text-section-title font-semibold text-brand-dark">
            {tab === "UNREAD" && notifications.length > 0
              ? "No unread notifications"
              : "No notifications yet"}
          </h2>

          <p className="mt-2 text-body text-content-muted">
            Updates about your jobs, applications and account will appear here.
          </p>
        </section>
      )}

      {!loading && !error && visibleNotifications.length > 0 && (
        <ul className="overflow-hidden rounded-ui-card border border-line-default bg-white shadow-ui-card">
          {paginatedNotifications.map((notification, index) => {
            const Icon = getNotificationIcon(notification.notification_type);
            const marking = markingId === notification.id;
            const selected = selectedIds.includes(notification.id);

            return (
              <li
                key={notification.id}
                className={index > 0 ? "border-t border-surface-muted" : ""}
              >
                <div
                  className={`flex items-start gap-3 p-3 sm:p-4 ${
                    notification.is_read ? "bg-white" : "bg-brand-light/60"
                  }`}
                >
                  {selectionMode && (
                    <label className="mt-3 flex shrink-0 cursor-pointer items-center">
                      <input
                        type="checkbox"
                        checked={selected}
                        onChange={() =>
                          toggleNotificationSelection(notification.id)
                        }
                        className="h-4 w-4 rounded border-line-strong accent-brand-primary focus:ring-brand-primary"
                        aria-label={`Select ${notification.title}`}
                      />
                    </label>
                  )}

                  <span
                    className={`shrink-0 rounded-xl p-2 ${getNotificationIconStyle(
                      notification.notification_type,
                    )}`}
                  >
                    <Icon size={20} />
                  </span>

                  <div className="min-w-0 flex-1">
                    <div className="flex items-start justify-between gap-3">
                      <h3
                        className={`break-words text-card-title text-brand-dark ${
                          notification.is_read ? "font-semibold" : "font-semibold"
                        }`}
                      >
                        {notification.title}
                      </h3>

                      {!notification.is_read && (
                        <span
                          className="mt-1.5 h-2.5 w-2.5 shrink-0 rounded-full bg-brand-orange"
                          title="Unread"
                        />
                      )}
                    </div>

                    <p className="mt-1.5 break-words text-body leading-5 text-content-secondary">
                      {notification.message}
                    </p>

                    <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
                      <span className="flex items-center gap-1.5 text-xs font-medium text-content-muted">
                        <Clock3 size={14} />
                        {getTimeLabel(notification.created_at)}
                      </span>

                      {!selectionMode && (
                        <div className="flex flex-wrap items-center gap-3">
                          {!notification.is_read && (
                            <button
                              type="button"
                              onClick={() => void markAsRead(notification)}
                              disabled={marking}
                              className="inline-flex items-center gap-1.5 text-xs font-semibold text-brand-primary hover:text-brand-hover disabled:opacity-60"
                            >
                              {marking ? (
                                <Loader2 size={14} className="animate-spin" />
                              ) : (
                                <CheckCheck size={14} />
                              )}
                              Mark as read
                            </button>
                          )}

                          <button
                            type="button"
                            aria-label={`Clear ${notification.title}`}
                            onClick={() =>
                              setClearAction({
                                type: "single",
                                notification,
                              })
                            }
                            className="inline-flex items-center gap-1.5 rounded-md px-1.5 py-1 text-xs font-semibold text-content-muted hover:bg-status-danger-light hover:text-status-danger"
                          >
                            <Trash2 size={14} />
                            Clear
                          </button>
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
      )}

      {!loading && !error && visibleNotifications.length > 0 && (
        <Pagination
          page={page}
          totalItems={visibleNotifications.length}
          onPageChange={setPage}
        />
      )}

      {/* CLEAR CONFIRMATION MODAL */}
      {clearAction && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-brand-dark/60 p-4 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          aria-labelledby="clear-notifications-title"
        >
          <div className="max-h-[90dvh] w-full max-w-md overflow-y-auto rounded-ui-card bg-white p-4 shadow-2xl">
            <div className="flex h-12 w-12 items-center justify-center rounded-ui-card bg-status-danger-light text-status-danger">
              <Trash2 size={23} />
            </div>

            <h2
              id="clear-notifications-title"
              className="mt-4 text-section-title font-semibold text-brand-dark"
            >
              {clearModalTitle}
            </h2>

            <p className="mt-2 text-body leading-5 text-content-secondary">
              Are you sure you want to delete this notification?
            </p>

            <div className="mt-4 flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
              <button
                type="button"
                disabled={clearingAll}
                onClick={() => setClearAction(null)}
                className="rounded-xl border border-line-default px-5 py-2.5 text-body font-semibold text-content-secondary hover:bg-surface-page disabled:opacity-50"
              >
                Cancel
              </button>

              <button
                type="button"
                disabled={clearingAll}
                onClick={() => void confirmClear()}
                className="inline-flex items-center justify-center gap-2 rounded-xl bg-status-danger px-5 py-2.5 text-body font-semibold text-white hover:bg-red-700 disabled:cursor-not-allowed disabled:opacity-60"
              >
                {clearingAll ? (
                  <>
                    <Loader2 size={17} className="animate-spin" />
                    Clearing...
                  </>
                ) : (
                  <>
                    <Trash2 size={17} />
                    Yes, delete
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}
    </main>
  );
}