import axios, {
  AxiosHeaders,
  type InternalAxiosRequestConfig,
} from "axios";

import {
  clearSession,
  getAccessToken,
  getRefreshToken,
  hasValidAccessToken,
  updateSessionTokens,
} from "./session";

import { handleGlobalError } from "../utils/errorHandler";

// ==========================================
// TYPES
// ==========================================

interface TokenRefreshResponse {
  access: string;
  refresh?: string;
}

interface RetryableRequestConfig
  extends InternalAxiosRequestConfig {
  _retry?: boolean;
  _sessionGeneration?: number;
}

// ==========================================
// PUBLIC AUTH API PATHS
// ==========================================

// These APIs must never receive an old login token.
const PUBLIC_AUTH_PATHS = new Set([
  "/accounts/register/",
  "/accounts/login/",
  "/accounts/send-login-otp/",
  "/accounts/verify-login-otp/",
  "/accounts/verify-email/",
  "/accounts/resend-otp/",
  "/accounts/forgot-password/",
  "/accounts/resend-reset-otp/",
  "/accounts/verify-reset-otp/",
  "/accounts/reset-password/",
  "/accounts/token/refresh/",
]);

function getRequestPath(url = ""): string {
  return url.split("?")[0];
}

function isPublicAuthRequest(url = ""): boolean {
  return PUBLIC_AUTH_PATHS.has(getRequestPath(url));
}

// ==========================================
// API BASE URL
// ==========================================

const baseURL = import.meta.env.VITE_API_BASE_URL?.trim();

if (!baseURL) {
  throw new Error(
    "VITE_API_BASE_URL is missing. Add it in your frontend .env file and restart Vite.",
  );
}

const API_BASE_URL = baseURL.replace(/\/$/, "");

// ==========================================
// MAIN AXIOS INSTANCE
// ==========================================

export const api = axios.create({
  baseURL: API_BASE_URL,
  timeout: 15000,
});

// ==========================================
// SEPARATE TOKEN REFRESH INSTANCE
// ==========================================

// IMPORTANT:
//
// Do not use the main api instance for refreshing.
//
// This avoids an infinite loop when a refresh
// request itself fails with HTTP 401.

const refreshApi = axios.create({
  baseURL: API_BASE_URL,
  timeout: 15000,
});

// ==========================================
// ONE REFRESH REQUEST AT A TIME
// ==========================================

// If multiple APIs return 401 simultaneously,
// all of them will share this one refresh request.
//
// This is important because Django SimpleJWT
// rotates refresh tokens.

let refreshPromise: Promise<string> | null = null;
let refreshGeneration: number | null = null;

// Track the current login independently of token rotation. A new login
// must never inherit a previous user's queued request or refresh promise.
let sessionGeneration = 0;
let trackedAccess = getAccessToken();
let trackedRefresh = getRefreshToken();

function getSessionGeneration(): number {
  const access = getAccessToken();
  const refresh = getRefreshToken();

  if (access !== trackedAccess || refresh !== trackedRefresh) {
    sessionGeneration += 1;
    trackedAccess = access;
    trackedRefresh = refresh;
  }

  return sessionGeneration;
}

// ==========================================
// HELPER: INVALID REFRESH TOKEN
// ==========================================

function isInvalidRefreshError(error: unknown): boolean {
  if (!axios.isAxiosError(error)) {
    return false;
  }

  const status = error.response?.status;

  return (
    status === 400 ||
    status === 401 ||
    status === 403
  );
}

// ==========================================
// HELPER: LOGOUT ONLY FAILED SESSION
// ==========================================

// Prevents an old failed API request from
// logging out a user who has already logged
// in again with a newer token.

function logoutFailedSession(
  expectedAccess: string | null,
  expectedRefresh: string | null,
): void {
  const currentAccess = getAccessToken();
  const currentRefresh = getRefreshToken();

  // Another session has replaced these tokens.
  // Do not log out that newer session.
  if (
    currentAccess !== expectedAccess ||
    currentRefresh !== expectedRefresh
  ) {
    return;
  }

  // There is no active session to clear.
  if (!currentAccess && !currentRefresh) {
    return;
  }

  clearSession();

  if (window.location.pathname !== "/login") {
    window.location.replace("/login");
  }
}

// ==========================================
// REFRESH ACCESS TOKEN
// ==========================================

// Exported so AuthContext.tsx can use the
// same refresh process.
//
// POST /accounts/token/refresh/
//
// Django response:
// {
//   "access": "...",
//   "refresh": "..."
// }
//
// Because ROTATE_REFRESH_TOKENS=True,
// always save the new refresh token.

export function refreshAccessToken(): Promise<string> {
  const generation = getSessionGeneration();

  // Share a refresh only with requests from the same login session.
  if (refreshPromise && refreshGeneration === generation) {
    return refreshPromise;
  }

  const refreshToken = getRefreshToken();

  if (!refreshToken) {
    return Promise.reject(
      new Error(
        "Refresh token is missing. Please log in again.",
      ),
    );
  }

  const executeRefresh = async (): Promise<string> => {
    const response =
      await refreshApi.post<TokenRefreshResponse>(
        "/accounts/token/refresh/",
        {
          refresh: refreshToken,
        },
      );

    const newAccess = response.data?.access;
    const newRefresh = response.data?.refresh;

    if (!newAccess) {
      throw new Error(
        "The server did not return a new access token.",
      );
    }

    // The user may have logged out or logged
    // in as another user while this API was
    // still running.
    //
    // Never restore tokens for an old session.
    if (getSessionGeneration() !== generation || getRefreshToken() !== refreshToken) {
      throw new Error(
        "The login session changed during token refresh.",
      );
    }

    // IMPORTANT:
    //
    // updateSessionTokens does NOT clear:
    // - user_id
    // - user_email
    // - user_mobile
    // - is_admin
    //
    // It only updates JWT tokens.

    updateSessionTokens({
      access: newAccess,
      refresh: newRefresh,
    });

    // Rotation belongs to this session, not a new login.
    trackedAccess = getAccessToken();
    trackedRefresh = getRefreshToken();

    return newAccess;
  };

  const pending = executeRefresh().finally(() => {
    if (refreshPromise === pending) {
      refreshPromise = null;
      refreshGeneration = null;
    }
  });

  refreshPromise = pending;
  refreshGeneration = generation;
  return pending;
}

// ==========================================
// REQUEST INTERCEPTOR
// ==========================================

// Automatically attach the access token.
//
// If the token is already expired and a
// refresh token exists, renew it before
// sending the API request.

api.interceptors.request.use(
  async (config: RetryableRequestConfig) => {
    config.headers = AxiosHeaders.from(config.headers);

    // Public authentication APIs must not
    // receive Authorization headers.
    if (isPublicAuthRequest(config.url)) {
      config.headers.delete("Authorization");
      return config;
    }

    const generation = getSessionGeneration();
    if (config._retry && config._sessionGeneration !== generation) {
      throw new Error("The login session changed. Please try again.");
    }
    config._sessionGeneration = generation;

    // Allow larger profile media uploads without changing normal API timeouts.
    if (
      getRequestPath(config.url) === "/accounts/update-profile/" &&
      typeof FormData !== "undefined" &&
      config.data instanceof FormData &&
      config.timeout === 15000
    ) {
      config.timeout = 120000;
    }

    let accessToken = getAccessToken();

    // Avoid sending an expired JWT when we
    // can refresh it first.
    if (
      accessToken &&
      !hasValidAccessToken() &&
      getRefreshToken()
    ) {
      const oldAccess = accessToken;
      const oldRefresh = getRefreshToken();

      try {
        accessToken = await refreshAccessToken();
      } catch (error: unknown) {
        // Do not log out because of a temporary
        // network issue or server 500 error.
        //
        // Log out only when Django rejects
        // the refresh token as invalid.
        if (isInvalidRefreshError(error)) {
          logoutFailedSession(
            oldAccess,
            oldRefresh,
          );
        }

        return Promise.reject(error);
      }
    }

    if (getSessionGeneration() !== generation) {
      throw new Error("The login session changed. Please try again.");
    }

    if (accessToken) {
      config.headers.set(
        "Authorization",
        `Bearer ${accessToken}`,
      );
    } else {
      config.headers.delete("Authorization");
    }

    return config;
  },

  (error: unknown) => Promise.reject(error),
);

// ==========================================
// RESPONSE INTERCEPTOR
// ==========================================

// When a private API returns 401:
//
// 1. Check whether another request has
//    already refreshed the token.
// 2. Otherwise refresh the access token.
// 3. Retry the original API only once.
// 4. Log out only if refresh is invalid.
//
// This prevents automatic logout whenever
// an access token expires.

api.interceptors.response.use(
  (response) => response,

  async (error: unknown) => {
    if (!axios.isAxiosError(error)) {
      return Promise.reject(error);
    }

    const request:
      | RetryableRequestConfig
      | undefined = error.config;

    // No response means a possible network
    // error. Do not log out the user.
    if (!request) {
      return Promise.reject(error);
    }

    if (error.response?.status !== 401) {
      return Promise.reject(error);
    }

    // Do not refresh for public auth endpoints.
    if (isPublicAuthRequest(request.url)) {
      return Promise.reject(error);
    }

    // A retry has already been attempted.
    // Avoid infinite refresh/retry loops.
    if (request._retry) {
      return Promise.reject(error);
    }

    // A logout request should not start
    // another login-token refresh.
    if (
      getRequestPath(request.url) ===
      "/accounts/logout/"
    ) {
      return Promise.reject(error);
    }

    const requestHeaders = AxiosHeaders.from(
      request.headers,
    );

    const sentAuthorization =
      requestHeaders.get("Authorization");

    // If the original request was anonymous,
    // do not turn its 401 into a logout.
    if (!sentAuthorization) {
      return Promise.reject(error);
    }

    // Never replay a request from a previous login under a different account.
    if (request._sessionGeneration !== getSessionGeneration()) {
      return Promise.reject(error);
    }

    const currentAccess = getAccessToken();
    const currentRefresh = getRefreshToken();

    // ======================================
    // CASE 1: ANOTHER REQUEST REFRESHED JWT
    // ======================================

    // The request used an older token, but
    // a newer access token is now stored.
    //
    // Retry with the newer token instead
    // of running a second refresh.

    if (
      currentAccess &&
      sentAuthorization !==
        `Bearer ${currentAccess}`
    ) {
      request._retry = true;

      request.headers = AxiosHeaders.from(
        request.headers,
      );

      request.headers.set(
        "Authorization",
        `Bearer ${currentAccess}`,
      );

      return api(request);
    }

    // ======================================
    // CASE 2: NO REFRESH TOKEN
    // ======================================

    if (!currentRefresh) {
      logoutFailedSession(
        currentAccess,
        currentRefresh,
      );

      return Promise.reject(error);
    }

    // ======================================
    // CASE 3: REFRESH EXPIRED ACCESS TOKEN
    // ======================================

    request._retry = true;

    try {
      const newAccess =
        await refreshAccessToken();

      // A newer login may have replaced the
      // session while refresh was running.
      if (
        request._sessionGeneration !== getSessionGeneration() ||
        getAccessToken() !== newAccess
      ) {
        return Promise.reject(error);
      }

      request.headers = AxiosHeaders.from(
        request.headers,
      );

      request.headers.set(
        "Authorization",
        `Bearer ${newAccess}`,
      );

      // Retry the original API request once.
      return api(request);
    } catch (refreshError: unknown) {
      // Only clear a session when Django
      // confirms its refresh token is invalid.
      //
      // This check also protects a newer
      // login from stale requests.

      if (isInvalidRefreshError(refreshError)) {
        logoutFailedSession(
          currentAccess,
          currentRefresh,
        );
      }

      return Promise.reject(refreshError);
    }
  },
);

// ==========================================
// GLOBAL API ERROR HANDLING
// ==========================================

// Run after JWT refresh so recovered 401 responses do not show an error.
// Track reported error objects to avoid duplicate notifications on retries.
const reportedErrors = new WeakSet<object>();

api.interceptors.response.use(
  (response) => response,
  (error: unknown) => {
    if (axios.isCancel(error)) {
      return Promise.reject(error);
    }

    if (typeof error === "object" && error !== null) {
      if (reportedErrors.has(error)) {
        return Promise.reject(error);
      }
      reportedErrors.add(error);
    }

    // Notification failures must not replace the original API error.
    try {
      handleGlobalError(error);
    } catch (notificationError) {
      console.error("Global error notification failed:", notificationError);
    }

    return Promise.reject(error);
  },
);

// ==========================================
// DEFAULT EXPORT
// ==========================================

export default api;
