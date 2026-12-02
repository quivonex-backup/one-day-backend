import api from "./api";
import axios from "axios";

// ==========================================
// ACCOUNT DELETION TYPES
// ==========================================

export type DeletionOTPChannel = "EMAIL" | "MOBILE";

export interface DeletionOTPRequestPayload {
  channel: DeletionOTPChannel;
}

export interface DeletionOTPVerifyPayload {
  channel: DeletionOTPChannel;
  otp: string;
}

export interface DeletionOTPRequestData {
  channel: DeletionOTPChannel;
  expires_in_seconds: number;
  required_channels: DeletionOTPChannel[];
  mobile_otp_enabled: boolean;
}

export interface DeletionOTPVerifyData {
  channel: DeletionOTPChannel;
  verified: boolean;
  required_channels: DeletionOTPChannel[];
}

interface ApiResponse<T> {
  success: boolean;
  message?: string;
  data: T;
}

// ==========================================
// RESPONSE VALIDATION
// ==========================================

function readResponse<T>(
  response: ApiResponse<T>,
  fallbackMessage: string,
): T {
  if (!response.success || !response.data) {
    throw new Error(
      response.message || fallbackMessage,
    );
  }

  return response.data;
}

// ==========================================
// ERROR HANDLING
// ==========================================

function extractErrorMessage(value: unknown): string | null {
  if (typeof value === "string") {
    return value.trim() || null;
  }

  if (Array.isArray(value)) {
    for (const item of value) {
      const message = extractErrorMessage(item);

      if (message) {
        return message;
      }
    }
  }

  if (value && typeof value === "object") {
    for (const item of Object.values(value)) {
      const message = extractErrorMessage(item);

      if (message) {
        return message;
      }
    }
  }

  return null;
}

export function getAccountDeletionError(
  error: unknown,
  fallbackMessage = "Something went wrong. Please try again.",
): string {
  if (axios.isAxiosError(error)) {
    const status = error.response?.status;
    const data = error.response?.data;

    if (status === 401) {
      return "Your session has expired. Please log in again.";
    }

    if (status === 429) {
      return "Too many requests. Please wait before trying again.";
    }

    if (status && status >= 500) {
      return "The server encountered an error. Please try again later.";
    }

    if (data && typeof data === "object") {
      const message =
        extractErrorMessage(data.message) ||
        extractErrorMessage(data.otp) ||
        extractErrorMessage(data.email) ||
        extractErrorMessage(data.mobile_number) ||
        extractErrorMessage(data.mobile) ||
        extractErrorMessage(data.channel) ||
        extractErrorMessage(data.detail) ||
        extractErrorMessage(data.non_field_errors) ||
        extractErrorMessage(data.errors);

      if (message) {
        return message;
      }
    }

    if (!error.response) {
      return "Unable to connect to the server. Check your internet connection.";
    }

    return fallbackMessage;
  }

  if (error instanceof Error) {
    return error.message || fallbackMessage;
  }

  return fallbackMessage;
}

// ==========================================
// ACCOUNT DELETION API SERVICE
// ==========================================

export const accountService = {
  async deactivateAccount(signal?: AbortSignal): Promise<void> {
    const response = await api.post<ApiResponse<{ account_status: string }>>(
      "/accounts/deactivate/",
      {},
      { signal },
    );

    if (!response.data.success) {
      throw new Error(
        response.data.message || "Unable to deactivate your account.",
      );
    }
  },

  // Request account deletion verification OTP.
  async requestDeletionOTP(
    channel: DeletionOTPChannel = "EMAIL",
    signal?: AbortSignal,
  ): Promise<DeletionOTPRequestData> {
    const payload: DeletionOTPRequestPayload = {
      channel,
    };

    const response = await api.post<
      ApiResponse<DeletionOTPRequestData>
    >(
      "/accounts/deletion/request-otp/",
      payload,
      { signal },
    );

    return readResponse(
      response.data,
      "Unable to send verification OTP.",
    );
  },

  // Verify account deletion OTP.
  async verifyDeletionOTP(
    channel: DeletionOTPChannel,
    otp: string,
    signal?: AbortSignal,
  ): Promise<DeletionOTPVerifyData> {
    const cleanOTP = otp.trim();

    if (!/^\d{6}$/.test(cleanOTP)) {
      throw new Error(
        "Please enter a valid six-digit OTP.",
      );
    }

    const payload: DeletionOTPVerifyPayload = {
      channel,
      otp: cleanOTP,
    };

    const response = await api.post<
      ApiResponse<DeletionOTPVerifyData>
    >(
      "/accounts/deletion/verify-otp/",
      payload,
      { signal },
    );

    const data = readResponse(
      response.data,
      "Unable to verify OTP.",
    );

    if (!data.verified) {
      throw new Error("OTP verification failed.");
    }

    return data;
  },
};

export default accountService;