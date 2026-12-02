import axios from "axios";

export type GlobalErrorType =
  | "network" | "timeout" | "unauthorized" | "forbidden"
  | "not-found" | "server" | "rate-limit" | "unknown";

export interface GlobalError {
  type: GlobalErrorType;
  title: string;
  message: string;
  status?: number;
}

type ErrorListener = (error: GlobalError) => void;
const listeners = new Set<ErrorListener>();
let lastErrorKey = "";
let lastErrorTime = 0;

export function subscribeGlobalError(listener: ErrorListener): () => void {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
}

export function emitGlobalError(error: GlobalError): void {
  const key = `${error.type}-${error.title}-${error.message}`;
  const now = Date.now();
  if (key === lastErrorKey && now - lastErrorTime < 3000) return;
  lastErrorKey = key;
  lastErrorTime = now;
  listeners.forEach((listener) => listener(error));
}

export function handleGlobalError(error: unknown): void {
  if (axios.isCancel(error) || !axios.isAxiosError(error)) return;
  const status = error.response?.status;
  const url = error.config?.url ?? "";
  const isAuthRequest = /(?:^|\/)accounts\/(login|register|token\/refresh|send-login-otp|verify-login-otp|verify-email|resend-otp|forgot-password|resend-reset-otp|verify-reset-otp|reset-password|logout)(\/|\?|$)/.test(url);

  // Keep expected form errors in their existing local handlers.
  if (status === 400 || status === 409 || status === 422) return;
  if (isAuthRequest && status !== undefined && status < 500 && status !== 429) return;

  if (error.code === "ECONNABORTED" || error.code === "ETIMEDOUT") {
    emitGlobalError({ type: "timeout", title: "Request Timed Out", message: "The server is taking longer than expected to respond. Please try again." });
    return;
  }
  if (!error.response) {
    const offline = typeof navigator !== "undefined" && !navigator.onLine;
    emitGlobalError({ type: "network", title: offline ? "No Internet Connection" : "Connection Error", message: offline ? "You are currently offline. Please check your internet connection." : "Unable to connect to the server. Please try again in a moment." });
    return;
  }

  const messages: Record<number, GlobalError> = {
    401: { type: "unauthorized", title: "Authentication Required", message: "We could not verify your session. Please log in again if the problem continues." },
    403: { type: "forbidden", title: "Access Denied", message: "You do not have permission to access this resource." },
    404: { type: "not-found", title: "Resource Not Found", message: "The requested information could not be found." },
    429: { type: "rate-limit", title: "Too Many Requests", message: "Please wait a moment and try again." },
  };
  const fallback: GlobalError = status !== undefined && status >= 500
    ? { type: "server", title: [502, 503, 504].includes(status) ? "Service Unavailable" : "Something Went Wrong", message: "Our service encountered an error. Please try again later." }
    : { type: "unknown", title: "Unable to Complete Request", message: "Something went wrong while processing your request. Please try again." };
  const message = status === undefined ? fallback : (messages[status] ?? fallback);
  emitGlobalError({ ...message, ...(status !== undefined ? { status } : {}) });
}
