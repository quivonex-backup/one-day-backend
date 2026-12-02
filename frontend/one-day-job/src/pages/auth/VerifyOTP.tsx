import { saveSession } from "../../services/session";

import { useState, type FormEvent } from "react";

import { Link, useLocation, useNavigate } from "react-router";

import axios from "axios";

import {
  ArrowLeft,
  ArrowRight,
  BriefcaseBusiness,
  CheckCircle2,
  Loader2,
  MailCheck,
  Phone,
  RefreshCw,
  ShieldCheck,
} from "lucide-react";

import api from "../../services/api";

// ==========================================
// TYPES
// ==========================================

type OTPChannel = "EMAIL" | "MOBILE";

interface VerifyLocationState {
  identifier?: string;
  channel?: OTPChannel;
}

interface VerifyOTPResponse {
  success: boolean;
  message?: string;
  is_new_user?: boolean;
  user_id?: number;
  access?: string;
  refresh?: string;
  is_admin?: boolean;
}

interface SendOTPResponse {
  success: boolean;
  message?: string;
  channel?: OTPChannel;
}

// ==========================================
// ERROR HANDLING
// ==========================================

function getErrorMessage(error: unknown): string {
  if (axios.isAxiosError(error)) {
    const data = error.response?.data;

    if (typeof data?.message === "string") {
      return data.message;
    }

    if (typeof data?.detail === "string") {
      return data.detail;
    }

    if (data && typeof data === "object") {
      const messages = Object.entries(data)
        .filter(([key]) => key !== "success")
        .flatMap(([field, value]) => {
          const values = Array.isArray(value) ? value : [value];

          return values
            .filter((item) => typeof item === "string")
            .map((item) => `${field}: ${item}`);
        });

      if (messages.length > 0) {
        return messages.join(" | ");
      }
    }

    if (error.code === "ECONNABORTED") {
      return "The request timed out. Please try again.";
    }

    if (!error.response) {
      return "Unable to connect to the server. Please check your connection.";
    }

    return "OTP verification failed. Please try again.";
  }

  return error instanceof Error ? error.message : "Something went wrong.";
}

// ==========================================
// VERIFY OTP PAGE
// ==========================================

export default function VerifyOTP() {
  const navigate = useNavigate();
  const location = useLocation();

  const routeState = location.state as VerifyLocationState | null;

  const identifier = routeState?.identifier || "";

  const channel: OTPChannel =
    routeState?.channel === "MOBILE" ? "MOBILE" : "EMAIL";

  const [otp, setOtp] = useState("");

  const [loading, setLoading] = useState(false);

  const [resending, setResending] = useState(false);

  const [error, setError] = useState("");

  const [message, setMessage] = useState("");

  const hasIdentifier = Boolean(identifier.trim());

  // ========================================
  // HANDLE OTP INPUT
  // ========================================

  const handleOTPChange = (value: string) => {
    const numericOTP = value.replace(/\D/g, "").slice(0, 6);

    setOtp(numericOTP);
    setError("");
  };

  // ========================================
  // VERIFY OTP API
  // ========================================

  const handleVerifyOTP = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    if (loading || resending) return;

    setError("");
    setMessage("");

    if (!hasIdentifier) {
      setError("Email or mobile number is missing. Please request a new OTP.");
      return;
    }

    if (!/^\d{6}$/.test(otp)) {
      setError("Please enter a valid 6-digit OTP.");
      return;
    }

    setLoading(true);

    try {
      const response = await api.post<VerifyOTPResponse>(
        "/accounts/verify-login-otp/",
        {
          identifier,
          channel,
          otp,
        },
      );

      const result = response.data;

      if (!result.success) {
        throw new Error(result.message || "OTP verification failed.");
      }

      if (!result.access || !result.refresh) {
        throw new Error("Login tokens are missing from the server response.");
      }

      // ==================================
      // SAVE AUTH SESSION
      // ==================================

      saveSession({
        access: result.access,
        refresh: result.refresh,
        user_id: result.user_id,
        is_admin: result.is_admin,
        email: channel === "EMAIL" ? identifier : null,
        mobile_number: channel === "MOBILE" ? identifier : null,
      });

      // Go to common profile.
      navigate("/profile", {
        replace: true,
      });
    } catch (err: unknown) {
      setError(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  // ========================================
  // RESEND OTP
  // ========================================

  const handleResendOTP = async () => {
    if (loading || resending || !hasIdentifier) {
      return;
    }

    setError("");
    setMessage("");
    setResending(true);

    try {
      const response = await api.post<SendOTPResponse>(
        "/accounts/send-login-otp/",
        {
          identifier,
          channel,
        },
      );

      if (!response.data.success) {
        throw new Error(response.data.message || "Unable to resend OTP.");
      }

      setOtp("");

      setMessage(
        response.data.message || "A new OTP has been requested successfully.",
      );
    } catch (err: unknown) {
      setError(getErrorMessage(err));
    } finally {
      setResending(false);
    }
  };

  // ========================================
  // MAIN UI
  // ========================================

  return (
    <div className="flex min-h-screen items-center justify-center bg-slate-50 px-4 py-10">
      <div className="w-full max-w-md">
        {/* LOGO */}
        <Link to="/" className="mb-8 flex items-center justify-center gap-3">
          <div className="rounded-xl bg-blue-600 p-3 text-white">
            <BriefcaseBusiness size={26} />
          </div>

          <h1 className="text-3xl font-bold text-slate-900">
            OneDay
            <span className="text-blue-600">Work</span>
          </h1>
        </Link>

        {/* VERIFY CARD */}
        <div className="rounded-2xl border border-slate-100 bg-white p-6 shadow-lg sm:p-8">
          <div className="mb-6 text-center">
            <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-2xl bg-blue-50 text-blue-600">
              {channel === "EMAIL" ? (
                <MailCheck size={30} />
              ) : (
                <Phone size={30} />
              )}
            </div>

            <h2 className="text-2xl font-bold text-slate-900">
              Verify Your OTP
            </h2>

            <p className="mt-2 text-sm leading-6 text-slate-500">
              {channel === "EMAIL"
                ? "Enter the OTP sent to your email address."
                : "Enter the OTP sent to your mobile number."}
            </p>
          </div>

          {/* ERROR */}
          {error && (
            <div
              role="alert"
              className="mb-5 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700"
            >
              {error}
            </div>
          )}

          {/* SUCCESS MESSAGE */}
          {message && (
            <div
              role="status"
              className="mb-5 flex items-center gap-2 rounded-xl border border-green-200 bg-green-50 p-4 text-sm text-green-700"
            >
              <CheckCircle2 size={19} />
              {message}
            </div>
          )}

          {!hasIdentifier ? (
            /* MISSING IDENTIFIER */
            <div className="space-y-5 text-center">
              <p className="text-sm leading-6 text-slate-600">
                No OTP request was found. Please enter your email or mobile
                number again.
              </p>

              <Link
                to="/register"
                className="inline-flex items-center justify-center gap-2 rounded-xl bg-blue-600 px-5 py-3 text-sm font-semibold text-white"
              >
                <ArrowLeft size={17} />
                Return to Registration
              </Link>
            </div>
          ) : (
            <form onSubmit={handleVerifyOTP} className="space-y-5">
              {/* SELECTED IDENTIFIER */}
              <div className="rounded-xl bg-blue-50 p-4 text-center">
                <p className="text-xs text-slate-500">
                  Verification requested for
                </p>

                <p className="mt-1 break-all text-sm font-bold text-blue-700">
                  {identifier}
                </p>
              </div>

              {/* OTP INPUT */}
              <div>
                <label
                  htmlFor="verification-otp"
                  className="mb-2 block text-sm font-semibold text-slate-700"
                >
                  6-Digit Verification Code
                </label>

                <input
                  id="verification-otp"
                  type="text"
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  maxLength={6}
                  value={otp}
                  onChange={(event) => handleOTPChange(event.target.value)}
                  placeholder="000000"
                  required
                  className="w-full rounded-xl border border-slate-200 px-4 py-4 text-center text-2xl font-bold tracking-[0.35em] outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
                />

                <p className="mt-2 text-center text-xs text-slate-400">
                  Enter the six-digit verification code.
                </p>
              </div>

              {/* VERIFY BUTTON */}
              <button
                type="submit"
                disabled={loading || resending || otp.length !== 6}
                className="flex w-full items-center justify-center gap-2 rounded-xl bg-blue-600 px-5 py-3 font-semibold text-white hover:bg-blue-700 disabled:opacity-60"
              >
                {loading ? (
                  <>
                    <Loader2 size={18} className="animate-spin" />
                    Verifying OTP...
                  </>
                ) : (
                  <>
                    <ShieldCheck size={18} />
                    Verify & Continue
                    <ArrowRight size={17} />
                  </>
                )}
              </button>

              {/* RESEND OTP */}
              <div className="text-center">
                <p className="text-sm text-slate-500">
                  Didn't receive the code?
                </p>

                <button
                  type="button"
                  disabled={loading || resending}
                  onClick={() => void handleResendOTP()}
                  className="mt-2 inline-flex items-center gap-2 text-sm font-semibold text-blue-600 hover:underline disabled:opacity-50"
                >
                  {resending ? (
                    <Loader2 size={17} className="animate-spin" />
                  ) : (
                    <RefreshCw size={17} />
                  )}

                  {resending ? "Resending OTP..." : "Resend OTP"}
                </button>
              </div>
            </form>
          )}

          {/* BACK LINK */}
          <Link
            to="/register"
            className="mt-6 flex items-center justify-center gap-2 text-sm font-medium text-slate-500 hover:text-blue-600"
          >
            <ArrowLeft size={16} />
            Change Email / Mobile
          </Link>
        </div>

        <p className="mt-6 text-center text-xs text-slate-400">
          © OneDayWork. All rights reserved.
        </p>
      </div>
    </div>
  );
}
