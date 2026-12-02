
import {
  createContext,
  useCallback,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";

import axios from "axios";

import authService from "../services/authService";

import { refreshAccessToken } from "../services/api";

import {
  AUTH_CHANGED,
  clearSession,
  getAccessToken,
  getRefreshToken,
  getUserEmail,
  getUserId,
  hasValidAccessToken,
  isAdmin,
} from "../services/session";

// ==========================================
// TYPES
// ==========================================

interface AuthState {
  loading: boolean;
  authenticated: boolean;
  userId: string | null;
  email: string | null;
  isAdmin: boolean;
}

interface AuthContextValue extends AuthState {
  logout: () => Promise<boolean>;
}

// ==========================================
// INITIAL AUTH STATE
// ==========================================

const initialAuthState: AuthState = {
  loading: true,
  authenticated: false,
  userId: null,
  email: null,
  isAdmin: false,
};

// ==========================================
// AUTH CONTEXT
// ==========================================

export const AuthContext =
  createContext<AuthContextValue | undefined>(
    undefined,
  );

// ==========================================
// READ AUTH STATE
// ==========================================

// Checks whether the current access token
// is valid.
//
// User details are read from sessionStorage.
//
// Django remains responsible for verifying
// the JWT signature and user permissions.

function readAuthState(): AuthState {
  const authenticated = hasValidAccessToken();

  return {
    loading: false,
    authenticated,

    userId: authenticated
      ? getUserId()
      : null,

    email: authenticated
      ? getUserEmail()
      : null,

    isAdmin: authenticated
      ? isAdmin()
      : false,
  };
}

// ==========================================
// REFRESH ERROR VALIDATION
// ==========================================

// A temporary internet/server failure should
// not automatically log out the user.
//
// Only a definite rejection from the refresh
// endpoint should end the login session.

function isInvalidRefreshTokenError(
  error: unknown,
): boolean {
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
// AUTH PROVIDER
// ==========================================

export function AuthProvider({
  children,
}: {
  children: ReactNode;
}) {
  const [state, setState] =
    useState<AuthState>(initialAuthState);

  // ========================================
  // UPDATE AUTH STATE
  // ========================================

  // Avoid unnecessary React state updates
  // when the authentication details have
  // not changed.

  const updateAuthState = useCallback(
    (next: AuthState): void => {
      setState((previous) => {
        const unchanged =
          previous.loading === next.loading &&
          previous.authenticated ===
            next.authenticated &&
          previous.userId === next.userId &&
          previous.email === next.email &&
          previous.isAdmin === next.isAdmin;

        return unchanged ? previous : next;
      });
    },
    [],
  );

  // ========================================
  // SYNC LOGIN SESSION
  // ========================================

  // Main fix:
  //
  // OLD:
  // Access token expired -> clearSession()
  //
  // NEW:
  // Access token expired -> refreshAccessToken()
  //
  // If refresh succeeds, the user stays
  // logged in.
  //
  // If refresh is rejected as invalid,
  // the session is cleared.
  //
  // Temporary network errors do not
  // automatically erase login information.

  const syncAuthState = useCallback(
    async (): Promise<void> => {
      const accessToken = getAccessToken();
      const refreshToken = getRefreshToken();

      // ====================================
      // CASE 1: ACCESS TOKEN IS VALID
      // ====================================

      if (hasValidAccessToken()) {
        updateAuthState(readAuthState());
        return;
      }

      // ====================================
      // CASE 2: NO REFRESH TOKEN
      // ====================================

      // If no refresh token exists,
      // the access token cannot be renewed.
      //
      // Clear an expired, incomplete session.

      if (!refreshToken) {
        if (accessToken) {
          clearSession();
        }

        updateAuthState(readAuthState());
        return;
      }

      // ====================================
      // CASE 3: ACCESS TOKEN EXPIRED
      // ====================================

      // Keep protected pages from redirecting
      // while a valid refresh token is being
      // checked.

      setState((previous) => {
        if (previous.loading) {
          return previous;
        }

        return {
          ...previous,
          loading: true,
        };
      });

      try {
        // Shared refresh method from api.ts.
        //
        // Multiple simultaneous calls use
        // the same refresh request.
        //
        // Django returns a new access token
        // and may rotate the refresh token.

        await refreshAccessToken();

        // session.ts already saved the new
        // tokens using updateSessionTokens().
        //
        // Update React authentication state.

        updateAuthState(readAuthState());
      } catch (error: unknown) {
        // ==================================
        // SESSION CHANGED DURING REFRESH
        // ==================================

        // The user may have:
        // - Logged out
        // - Logged in with another account
        // - Started another session
        //
        // Never clear or overwrite that
        // newer session because of an old
        // refresh request.

        if (getRefreshToken() !== refreshToken) {
          // The session change itself
          // triggers AUTH_CHANGED, which
          // synchronizes the new state.
          return;
        }

        // ==================================
        // INVALID / EXPIRED REFRESH TOKEN
        // ==================================

        if (isInvalidRefreshTokenError(error)) {
          clearSession();

          updateAuthState(readAuthState());
          return;
        }

        // ==================================
        // TEMPORARY SERVER / NETWORK ERROR
        // ==================================

        // Keep the existing session details.
        //
        // The user may still have a valid
        // refresh token, so don't log out.
        //
        // Another refresh attempt will be
        // made when:
        // - The tab becomes active
        // - The user focuses the browser
        // - The periodic check runs
        // - Another authenticated API runs

        setState({
          loading: false,
          authenticated: true,
          userId: getUserId(),
          email: getUserEmail(),
          isAdmin: isAdmin(),
        });
      }
    },
    [updateAuthState],
  );

  // ========================================
  // AUTH EVENT LISTENERS
  // ========================================

  useEffect(() => {
    const handleAuthChange = (): void => {
      void syncAuthState();
    };

    const handleWindowFocus = (): void => {
      void syncAuthState();
    };

    const handleVisibilityChange = (): void => {
      if (document.visibilityState === "visible") {
        void syncAuthState();
      }
    };

    // Update authentication state whenever
    // login, logout, or token refresh occurs.
    window.addEventListener(
      AUTH_CHANGED,
      handleAuthChange,
    );

    // Check the session when the browser
    // window becomes active.
    window.addEventListener(
      "focus",
      handleWindowFocus,
    );

    // Check the session when the user
    // returns to the browser tab.
    document.addEventListener(
      "visibilitychange",
      handleVisibilityChange,
    );

    // ======================================
    // PERIODIC JWT CHECK
    // ======================================

    // Check the session every 60 seconds.
    //
    // Unlike the old code, this does NOT
    // automatically log out the user when
    // the access token expires.

    const timer = window.setInterval(() => {
      void syncAuthState();
    }, 60_000);

    // Check the stored session immediately
    // when the application first loads.
    void syncAuthState();

    // ======================================
    // CLEANUP
    // ======================================

    return () => {
      window.removeEventListener(
        AUTH_CHANGED,
        handleAuthChange,
      );

      window.removeEventListener(
        "focus",
        handleWindowFocus,
      );

      document.removeEventListener(
        "visibilitychange",
        handleVisibilityChange,
      );

      window.clearInterval(timer);
    };
  }, [syncAuthState]);

  // ========================================
  // MANUAL LOGOUT
  // ========================================

  // Preserve your existing logout API logic.
  //
  // authService.logout() calls Django's
  // logout endpoint and clears the session.
  //
  // Only the user-initiated logout invokes
  // this function.

  const logout = useCallback(
    async (): Promise<boolean> => {
      return authService.logout();
    },
    [],
  );

  // ========================================
  // CONTEXT VALUE
  // ========================================

  const contextValue = useMemo(
    () => ({
      ...state,
      logout,
    }),
    [state, logout],
  );

  // ========================================
  // PROVIDER
  // ========================================

  return (
    <AuthContext.Provider value={contextValue}>
      {children}
    </AuthContext.Provider>
  );
}
