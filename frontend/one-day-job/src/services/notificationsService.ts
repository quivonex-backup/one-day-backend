import api from "./api";

export const UNREAD_NOTIFICATION_COUNT_CHANGED =
  "oneday:unread-notification-count-changed";

export function publishUnreadNotificationCount(count: number): void {
  window.dispatchEvent(
    new CustomEvent<number>(UNREAD_NOTIFICATION_COUNT_CHANGED, {
      detail: count,
    }),
  );
}

export interface Notification {
  id: number;
  notification_type: string;
  title: string;
  message: string;
  is_read: boolean;
  created_at: string;
}

interface ApiResponse<T> {
  success: boolean;
  message?: string;
  count?: number;
  data?: T;
}

interface UnreadCountResponse {
  success: boolean;
  unread_count: number;
}

function readResponse<T>(
  response: ApiResponse<T>,
  fallbackMessage: string,
): T {
  if (!response.success) {
    throw new Error(response.message || fallbackMessage);
  }

  return response.data as T;
}

export const notificationsService = {
  // All notifications of logged-in user.
  async getNotifications(): Promise<Notification[]> {
    const response = await api.post<
      ApiResponse<Notification[]>
    >("/notifications/my/", {});

    return readResponse(
      response.data,
      "Unable to load notifications.",
    );
  },

  // Number of unread notifications.
  async getUnreadCount(): Promise<number> {
    const response = await api.post<UnreadCountResponse>(
      "/notifications/unread-count/",
      {},
    );

    if (!response.data.success) {
      throw new Error(
        "Unable to load unread notification count.",
      );
    }

    const count = response.data.unread_count;
    if (!Number.isInteger(count) || count < 0) {
      throw new Error("The server returned an invalid unread notification count.");
    }

    return count;
  },

  // Mark one notification as read.
  async markAsRead(
    notificationId: number,
  ): Promise<string> {
    const response = await api.post<ApiResponse<never>>(
      "/notifications/mark-read/",
      {
        notification_id: notificationId,
      },
    );

    if (!response.data.success) {
      throw new Error(
        response.data.message ||
          "Unable to mark notification as read.",
      );
    }

    return (
      response.data.message ||
      "Notification marked as read."
    );
  },

  // Mark every unread notification as read.
  async markAllAsRead(): Promise<string> {
    const response = await api.post<ApiResponse<never>>(
      "/notifications/mark-all-read/",
      {},
    );

    if (!response.data.success) {
      throw new Error(
        response.data.message ||
          "Unable to mark notifications as read.",
      );
    }

    return (
      response.data.message ||
      "All notifications marked as read."
    );
  },
};

export default notificationsService;