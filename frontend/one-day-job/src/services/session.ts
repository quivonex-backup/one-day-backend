// ==========================================
// SESSION MANAGEMENT
// OneDayJob Portal - React Frontend
// ==========================================

// Event used across the application after login,
// logout, token refresh, or session changes.
export const AUTH_CHANGED = "oneday:auth-changed";

// All authentication data is stored in localStorage
// so login survives browser close and refresh.
const SESSION_KEYS = [
  "access_token",
  "refresh_token",
  "user_id",
  "user_email",
  "user_mobile",
  "is_admin",
  "user_role",
  "is_employee",
  "is_employer",
  "has_employee_profile",
  "has_employer_profile",
];

// ==========================================
// TYPES
// ==========================================

export interface SaveSessionPayload {
  access: string;
  refresh?: string;
  user_id?: number;
  is_admin?: boolean;
  email?: string | null;
  mobile_number?: string | null;
}

export interface RefreshSessionPayload {
  access: string;
  refresh?: string;
}

// ==========================================
// AUTH CHANGE EVENT
// ==========================================

export function notifySessionChanged(): void {
  window.dispatchEvent(new Event(AUTH_CHANGED));
}

// ==========================================
// GET SESSION VALUES
// ==========================================

export function getAccessToken(): string | null {
  return localStorage.getItem("access_token");
}

export function getRefreshToken(): string | null {
  return localStorage.getItem("refresh_token");
}

export function getUserId(): string | null {
  return localStorage.getItem("user_id");
}

export function getUserEmail(): string | null {
  return localStorage.getItem("user_email");
}

export function getUserMobile(): string | null {
  return localStorage.getItem("user_mobile");
}

export function isAdmin(): boolean {
  return localStorage.getItem("is_admin") === "true";
}

// ==========================================
// JWT EXPIRY CHECK
// ==========================================

export function hasValidAccessToken(): boolean {
  const token = getAccessToken();

  if (!token) {
    return false;
  }

  try {
    const parts = token.split(".");

    if (parts.length !== 3) {
      return false;
    }

    const payloadPart = parts[1]
      .replace(/-/g, "+")
      .replace(/_/g, "/");

    const paddedPayload = payloadPart.padEnd(
      Math.ceil(payloadPart.length / 4) * 4,
      "=",
    );

    const payload: unknown = JSON.parse(atob(paddedPayload));

    if (
      !payload ||
      typeof payload !== "object" ||
      !("exp" in payload) ||
      typeof payload.exp !== "number"
    ) {
      return false;
    }

    return payload.exp * 1000 > Date.now();
  } catch {
    return false;
  }
}

// ==========================================
// CLEAR SESSION
// ==========================================

export function clearSession(notify = true): void {
  SESSION_KEYS.forEach((key) => {
    localStorage.removeItem(key);
  });

  if (notify) {
    notifySessionChanged();
  }
}

// ==========================================
// SAVE LOGIN SESSION
// ==========================================

export function saveSession(
  payload: SaveSessionPayload,
): void {
  // Remove previous user data before saving new login data.
  clearSession(false);

  localStorage.setItem("access_token", payload.access);

  if (payload.refresh) {
    localStorage.setItem("refresh_token", payload.refresh);
  }

  if (payload.user_id !== undefined) {
    localStorage.setItem("user_id", String(payload.user_id));
  }

  if (payload.email) {
    localStorage.setItem("user_email", payload.email);
  }

  if (payload.mobile_number) {
    localStorage.setItem(
      "user_mobile",
      payload.mobile_number,
    );
  }

  localStorage.setItem(
    "is_admin",
    String(payload.is_admin === true),
  );

  notifySessionChanged();
}

// ==========================================
// UPDATE JWT TOKENS AFTER REFRESH
// ==========================================

export function updateSessionTokens(
  payload: RefreshSessionPayload,
): void {
  if (!payload.access) {
    throw new Error(
      "Cannot update session: access token is missing.",
    );
  }

  // Do not recreate a session after logout.
  if (!getRefreshToken()) {
    throw new Error(
      "Cannot refresh session: no active refresh token.",
    );
  }

  // Save newly issued access token.
  localStorage.setItem("access_token", payload.access);

  // Save rotated refresh token from Django SimpleJWT.
  if (payload.refresh) {
    localStorage.setItem("refresh_token", payload.refresh);
  }

  notifySessionChanged();
}