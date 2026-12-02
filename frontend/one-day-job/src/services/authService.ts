import api from "./api";

import {
  AUTH_CHANGED,
  clearSession,
  getAccessToken,
  getRefreshToken,
  getUserEmail,
  getUserId,
  hasValidAccessToken,
  saveSession,
} from "./session";

export { AUTH_CHANGED };

export interface RegisterPayload {
  full_name: string;
  email: string;
  mobile_number: string;
  password: string;
  confirm_password: string;
}

export interface LoginPayload {
  email: string;
  password: string;
}

export interface AuthUser {
  id: number;
  email: string;
  is_admin: boolean;
}

export interface ApiResponse {
  success: boolean;
  message?: string;
  errors?: Record<string, unknown>;
}

export interface LoginResponse extends ApiResponse {
  access?: string;
  refresh?: string;
  user?: AuthUser;

  // Kept because some backend versions return tokens inside data.
  data?: {
    access?: string;
    refresh?: string;
    user?: AuthUser;
    id?: number;
    email?: string;
    is_admin?: boolean;
  };
}

export interface VerifyEmailPayload {
  email: string;
  otp: string;
}

export interface ResetPasswordPayload {
  email: string;
  otp: string;
  password: string;
  confirm_password: string;
}

function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

const authService = {
  async register(
    payload: RegisterPayload,
  ): Promise<ApiResponse> {
    const response = await api.post<ApiResponse>(
      "/accounts/register/",
      {
        ...payload,
        full_name: payload.full_name.trim(),
        email: normalizeEmail(payload.email),
        mobile_number: payload.mobile_number.trim(),
      },
    );

    if (!response.data.success) {
      throw new Error(
        response.data.message ||
          "Unable to create your account.",
      );
    }

    return response.data;
  },

  async verifyEmail(
    payload: VerifyEmailPayload,
  ): Promise<ApiResponse> {
    const response = await api.post<ApiResponse>(
      "/accounts/verify-email/",
      {
        email: normalizeEmail(payload.email),
        otp: payload.otp.trim(),
      },
    );

    if (!response.data.success) {
      throw new Error(
        response.data.message ||
          "Unable to verify email.",
      );
    }

    return response.data;
  },

  async resendOtp(email: string): Promise<ApiResponse> {
    const response = await api.post<ApiResponse>(
      "/accounts/resend-otp/",
      {
        email: normalizeEmail(email),
      },
    );

    if (!response.data.success) {
      throw new Error(
        response.data.message ||
          "Unable to resend verification code.",
      );
    }

    return response.data;
  },

  async login(
    payload: LoginPayload,
  ): Promise<LoginResponse> {
    const email = normalizeEmail(payload.email);

    const response = await api.post<LoginResponse>(
      "/accounts/login/",
      {
        email,
        password: payload.password,
      },
    );

    const result = response.data;

    const access =
      result.access || result.data?.access;

    const refresh =
      result.refresh || result.data?.refresh;

    const user =
      result.user ||
      result.data?.user || {
        id: result.data?.id ?? 0,
        email: result.data?.email || email,
        is_admin: result.data?.is_admin === true,
      };

    if (!result.success || !access || !refresh || !user.id) {
      throw new Error(
        result.message ||
          "Login failed. Tokens are missing.",
      );
    }

    saveSession({
      access,
      refresh,
      user_id: user.id,
      email: user.email || email,
      is_admin: user.is_admin === true,
    });

    return {
      ...result,
      access,
      refresh,
      user,
    };
  },

  async forgotPassword(
    email: string,
  ): Promise<ApiResponse> {
    const response = await api.post<ApiResponse>(
      "/accounts/forgot-password/",
      {
        email: normalizeEmail(email),
      },
    );

    if (!response.data.success) {
      throw new Error(
        response.data.message ||
          "Unable to send password reset code.",
      );
    }

    return response.data;
  },

  async resendResetOtp(
    email: string,
  ): Promise<ApiResponse> {
    const response = await api.post<ApiResponse>(
      "/accounts/resend-reset-otp/",
      {
        email: normalizeEmail(email),
      },
    );

    if (!response.data.success) {
      throw new Error(
        response.data.message ||
          "Unable to resend password reset code.",
      );
    }

    return response.data;
  },

  async verifyResetOtp(
    email: string,
    otp: string,
  ): Promise<ApiResponse> {
    const response = await api.post<ApiResponse>(
      "/accounts/verify-reset-otp/",
      {
        email: normalizeEmail(email),
        otp: otp.trim(),
      },
    );

    if (!response.data.success) {
      throw new Error(
        response.data.message ||
          "Unable to verify password reset code.",
      );
    }

    return response.data;
  },

  async resetPassword(
    payload: ResetPasswordPayload,
  ): Promise<ApiResponse> {
    const response = await api.post<ApiResponse>(
      "/accounts/reset-password/",
      {
        ...payload,
        email: normalizeEmail(payload.email),
        otp: payload.otp.trim(),
      },
    );

    if (!response.data.success) {
      throw new Error(
        response.data.message ||
          "Unable to reset password.",
      );
    }

    return response.data;
  },

  isLoggedIn(): boolean {
    return hasValidAccessToken();
  },

  getAccessToken(): string | null {
    return getAccessToken();
  },

  getRefreshToken(): string | null {
    return getRefreshToken();
  },

  getUserId(): string | null {
    return getUserId();
  },

  getUserEmail(): string | null {
    return getUserEmail();
  },

  async logout(): Promise<boolean> {
    const refresh = getRefreshToken();
    const accessBeforeLogout = getAccessToken();

    try {
      // If there is no refresh token, simply finish local logout.
      if (!refresh) {
        return true;
      }

      const response = await api.post<ApiResponse>(
        "/accounts/logout/",
        { refresh },
      );

      return response.data.success === true;
    } catch {
      return false;
    } finally {
      // Always clear browser session after user clicks Logout.
      // Backend blacklists the refresh token when request succeeds.
      if (getAccessToken() === accessBeforeLogout) {
        clearSession();
      }
    }
  },
};

export default authService;