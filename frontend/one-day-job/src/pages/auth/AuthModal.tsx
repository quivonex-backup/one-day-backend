import { saveSession } from "../../services/session";

import { useEffect, useState, type FormEvent } from "react";

import { useNavigate } from "react-router";
import axios from "axios";

import {
  X,
  Mail,
  Phone,
  Loader2,
  ShieldCheck,
  ArrowRight,
  ArrowLeft,
  CheckCircle2,
  RefreshCw,
  AlertCircle,
} from "lucide-react";

import api from "../../services/api";

// ==========================================
// TYPES
// ==========================================

export type AuthMode = "login" | "register" | "otp";

type OTPChannel = "EMAIL" | "MOBILE";
type Step = "IDENTIFIER" | "OTP";

interface AuthModalProps {
  open: boolean;
  mode: AuthMode;
  onClose: () => void;
  onModeChange: (mode: AuthMode) => void;

  // Preserved for existing Navbar compatibility.
  onLoginSuccess?: (role?: "EMPLOYEE" | "EMPLOYER") => void;
}

interface SendOTPResponse {
  success: boolean;
  message?: string;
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

// ==========================================
// COMMON STYLES
// ==========================================

const inputClass =
  "w-full rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-100 disabled:opacity-60";

const primaryButton =
  "flex w-full items-center justify-center gap-2 rounded-xl bg-blue-600 px-5 py-3.5 text-sm font-semibold text-white transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-60";

// ==========================================
// ERROR HANDLER
// ==========================================

function getErrorMessage(error: unknown): string {
  if (axios.isAxiosError(error)) {
    const data = error.response?.data;

    if (typeof data?.detail === "string") {
      return data.detail;
    }

    if (typeof data?.message === "string") {
      return data.message;
    }

    if (data?.errors && typeof data.errors === "object") {
      const firstError = Object.values(data.errors)[0];

      if (Array.isArray(firstError)) {
        return firstError.map(String).join(", ");
      }

      if (typeof firstError === "string") {
        return firstError;
      }
    }

    if (data && typeof data === "object") {
      for (const [field, value] of Object.entries(data)) {
        if (field === "success") continue;

        if (Array.isArray(value)) {
          return `${field}: ${value.map(String).join(", ")}`;
        }

        if (typeof value === "string") {
          return `${field}: ${value}`;
        }
      }
    }

    if (!error.response) {
      return "Cannot connect to the backend server.";
    }

    return `Request failed. HTTP ${error.response.status}`;
  }

  return error instanceof Error
    ? error.message
    : "Something went wrong. Please try again.";
}

// ==========================================
// VALIDATION
// ==========================================

function validateIdentifier(channel: OTPChannel, value: string): string | null {
  if (channel === "EMAIL") {
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)) {
      return "Please enter a valid email address.";
    }

    return null;
  }

  if (!/^[6-9]\d{9}$/.test(value)) {
    return "Please enter a valid 10-digit Indian mobile number.";
  }

  return null;
}

// ==========================================
// AUTH MODAL
// ==========================================

export default function AuthModal({
  open,
  mode,
  onClose,
  onModeChange,
  onLoginSuccess,
}: AuthModalProps) {
  const navigate = useNavigate();

  // ========================================
  // STATE
  // ========================================

  const [channel, setChannel] = useState<OTPChannel>("EMAIL");

  const [step, setStep] = useState<Step>("IDENTIFIER");

  const [identifier, setIdentifier] = useState("");

  const [otp, setOtp] = useState("");

  const [loading, setLoading] = useState(false);
  const [resending, setResending] = useState(false);

  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  // ========================================
  // NORMALIZED IDENTIFIER
  // ========================================

  const normalizedIdentifier =
    channel === "EMAIL" ? identifier.trim().toLowerCase() : identifier.trim();

  // ========================================
  // RESET POPUP WHEN OPENED
  // ========================================

  useEffect(() => {
    if (!open) return;

    setStep("IDENTIFIER");
    setChannel("EMAIL");
    setIdentifier("");
    setOtp("");
    setError("");
    setMessage("");
  }, [open]);

  // ========================================
  // BODY SCROLL AND ESCAPE KEY
  // ========================================

  useEffect(() => {
    if (!open) return;

    const previousOverflow = document.body.style.overflow;

    document.body.style.overflow = "hidden";

    const handleEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        if (!loading && !resending) {
          onClose();
        }
      }
    };

    document.addEventListener("keydown", handleEscape);

    return () => {
      document.body.style.overflow = previousOverflow;

      document.removeEventListener("keydown", handleEscape);
    };
  }, [open, onClose, loading, resending]);

  // ========================================
  // CHANGE EMAIL / MOBILE METHOD
  // ========================================

  const changeChannel = (nextChannel: OTPChannel) => {
    if (loading || resending) return;

    setChannel(nextChannel);
    setStep("IDENTIFIER");
    setIdentifier("");
    setOtp("");
    setError("");
    setMessage("");
  };

  // ========================================
  // HANDLE INPUT CHANGE
  // ========================================

  const handleIdentifierChange = (value: string) => {
    if (channel === "MOBILE") {
      setIdentifier(value.replace(/\D/g, "").slice(0, 10));
    } else {
      setIdentifier(value);
    }

    setError("");
    setMessage("");
  };

  // ========================================
  // SEND OTP
  // ========================================

  const handleSendOTP = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    if (loading || resending) return;

    setError("");
    setMessage("");

    const validationError = validateIdentifier(channel, normalizedIdentifier);

    if (validationError) {
      setError(validationError);
      return;
    }

    setLoading(true);

    try {
      const response = await api.post<SendOTPResponse>(
        "/accounts/send-login-otp/",
        {
          identifier: normalizedIdentifier,
          channel,
        },
      );

      if (!response.data.success) {
        throw new Error(response.data.message || "Unable to send OTP.");
      }

      setIdentifier(normalizedIdentifier);
      setOtp("");
      setStep("OTP");

      setMessage(response.data.message || "OTP sent successfully.");
    } catch (err: unknown) {
      setError(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  // ========================================
  // VERIFY OTP
  // ========================================

  const handleVerifyOTP = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    if (loading || resending) return;

    setError("");
    setMessage("");

    if (!/^\d{6}$/.test(otp)) {
      setError("Please enter a valid 6-digit OTP.");
      return;
    }

    setLoading(true);

    try {
      const response = await api.post<VerifyOTPResponse>(
        "/accounts/verify-login-otp/",
        {
          identifier: normalizedIdentifier,
          channel,
          otp,
        },
      );

      const result = response.data;

      if (!result.success) {
        throw new Error(result.message || "OTP verification failed.");
      }

      if (!result.access || !result.refresh) {
        throw new Error("Access or refresh token missing in the response.");
      }

      // ==================================
      // CLEAR PREVIOUS AUTH SESSION
      // ==================================

      saveSession({
        access: result.access,
        refresh: result.refresh,
        user_id: result.user_id,
        is_admin: result.is_admin,
        email: channel === "EMAIL" ? normalizedIdentifier : null,
        mobile_number: channel === "MOBILE" ? normalizedIdentifier : null,
      });

      // Notify the parent after storing the authenticated session.
      onLoginSuccess?.();

      setOtp("");
      onClose();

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
    if (loading || resending) return;

    setError("");
    setMessage("");
    setResending(true);

    try {
      const response = await api.post<SendOTPResponse>(
        "/accounts/send-login-otp/",
        {
          identifier: normalizedIdentifier,
          channel,
        },
      );

      if (!response.data.success) {
        throw new Error(response.data.message || "Unable to resend OTP.");
      }

      setOtp("");

      setMessage(response.data.message || "New OTP requested successfully.");
    } catch (err: unknown) {
      setError(getErrorMessage(err));
    } finally {
      setResending(false);
    }
  };

  // ========================================
  // CHANGE EMAIL / MOBILE
  // ========================================

  const handleChangeIdentifier = () => {
    if (loading || resending) return;

    setStep("IDENTIFIER");
    setOtp("");
    setError("");
    setMessage("");
  };

  // ========================================
  // CLOSE POPUP
  // ========================================

  const handleClose = () => {
    if (loading || resending) return;

    onClose();
  };

  // ========================================
  // RENDER
  // ========================================

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-950/60 p-3 backdrop-blur-sm sm:p-4"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) {
          handleClose();
        }
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="OneDayWork OTP Authentication"
        className="max-h-[92dvh] w-full max-w-md overflow-y-auto rounded-3xl bg-white p-5 shadow-2xl sm:p-8"
      >
        {/* ==================================
            MODAL HEADER
        ================================== */}

        <div className="mb-5 flex items-center justify-between">
          <img
            src="/images/OneDayJobLogobg2.png"
            alt="OneDayWork"
            className="h-14 w-36 object-contain"
          />

          <button
            type="button"
            aria-label="Close popup"
            onClick={handleClose}
            disabled={loading || resending}
            className="rounded-full p-2 text-slate-500 transition hover:bg-slate-100 disabled:opacity-50"
          >
            <X size={20} />
          </button>
        </div>

        {/* ==================================
            TITLE
        ================================== */}

        <div className="text-center">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-blue-50 text-blue-600">
            {step === "OTP" ? (
              <ShieldCheck size={27} />
            ) : channel === "EMAIL" ? (
              <Mail size={27} />
            ) : (
              <Phone size={27} />
            )}
          </div>

          <h2 className="mt-5 text-2xl font-bold text-[#10264B]">
            {step === "IDENTIFIER"
              ? mode === "register"
                ? "Create Your Account"
                : "Welcome to OneDayWork"
              : channel === "EMAIL"
                ? "Verify Your Email"
                : "Verify Your Mobile"}
          </h2>

          <p className="mt-2 text-sm leading-6 text-slate-500">
            {step === "IDENTIFIER"
              ? "Login or register using Email OTP or Mobile OTP. No password required."
              : `Enter the six-digit OTP requested for your ${
                  channel === "EMAIL" ? "email address" : "mobile number"
                }.`}
          </p>
        </div>

        {/* ==================================
            PROGRESS INDICATOR
        ================================== */}

        <div className="mt-6 flex items-center gap-3">
          <div
            className={`h-1.5 flex-1 rounded-full ${
              step === "IDENTIFIER" ? "bg-blue-600" : "bg-green-500"
            }`}
          />

          <div
            className={`h-1.5 flex-1 rounded-full ${
              step === "OTP" ? "bg-blue-600" : "bg-slate-200"
            }`}
          />
        </div>

        {/* ==================================
            ERROR MESSAGE
        ================================== */}

        {error && (
          <div
            role="alert"
            className="mt-5 flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700"
          >
            <AlertCircle size={18} className="mt-0.5 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {/* ==================================
            SUCCESS MESSAGE
        ================================== */}

        {message && (
          <div
            role="status"
            className="mt-5 flex items-start gap-2 rounded-xl border border-green-200 bg-green-50 p-3 text-sm text-green-700"
          >
            <CheckCircle2 size={18} className="mt-0.5 shrink-0" />
            <span>{message}</span>
          </div>
        )}

        {/* ==================================
            STEP 1: EMAIL / MOBILE
        ================================== */}

        {step === "IDENTIFIER" && (
          <div className="mt-7">
            {/* LOGIN METHOD SELECTION */}
            <div className="mb-6 grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => changeChannel("EMAIL")}
                disabled={loading}
                aria-pressed={channel === "EMAIL"}
                className={`flex items-center justify-center gap-2 rounded-xl border-2 px-3 py-4 text-sm font-semibold transition disabled:opacity-50 ${
                  channel === "EMAIL"
                    ? "border-blue-600 bg-blue-50 text-blue-700"
                    : "border-slate-200 text-slate-600 hover:border-blue-300"
                }`}
              >
                <Mail size={19} />
                Email OTP
              </button>

              <button
                type="button"
                onClick={() => changeChannel("MOBILE")}
                disabled={loading}
                aria-pressed={channel === "MOBILE"}
                className={`flex items-center justify-center gap-2 rounded-xl border-2 px-3 py-4 text-sm font-semibold transition disabled:opacity-50 ${
                  channel === "MOBILE"
                    ? "border-blue-600 bg-blue-50 text-blue-700"
                    : "border-slate-200 text-slate-600 hover:border-blue-300"
                }`}
              >
                <Phone size={19} />
                Mobile OTP
              </button>
            </div>

            {/* SEND OTP FORM */}
            <form onSubmit={handleSendOTP} className="space-y-5">
              <div>
                <label
                  htmlFor="auth-identifier"
                  className="mb-2 block text-sm font-semibold text-slate-700"
                >
                  {channel === "EMAIL" ? "Email Address" : "Mobile Number"}
                </label>

                <div className="relative">
                  {channel === "EMAIL" ? (
                    <Mail
                      size={18}
                      className="absolute left-4 top-3.5 text-slate-400"
                    />
                  ) : (
                    <Phone
                      size={18}
                      className="absolute left-4 top-3.5 text-slate-400"
                    />
                  )}

                  <input
                    id="auth-identifier"
                    key={channel}
                    type={channel === "EMAIL" ? "email" : "tel"}
                    inputMode={channel === "EMAIL" ? "email" : "numeric"}
                    autoComplete={
                      channel === "EMAIL" ? "email" : "tel-national"
                    }
                    maxLength={channel === "MOBILE" ? 10 : undefined}
                    required
                    value={identifier}
                    onChange={(event) =>
                      handleIdentifierChange(event.target.value)
                    }
                    placeholder={
                      channel === "EMAIL"
                        ? "Enter your email address"
                        : "Enter 10-digit mobile number"
                    }
                    disabled={loading}
                    className={`${inputClass} pl-11`}
                  />
                </div>

                <p className="mt-2 text-xs leading-5 text-slate-500">
                  {channel === "EMAIL"
                    ? "We'll send a verification code to your email."
                    : "We'll request a verification code for your mobile number."}
                </p>
              </div>

              <button
                type="submit"
                disabled={loading}
                className={primaryButton}
              >
                {loading ? (
                  <>
                    <Loader2 size={18} className="animate-spin" />
                    Sending OTP...
                  </>
                ) : (
                  <>
                    Send OTP
                    <ArrowRight size={18} />
                  </>
                )}
              </button>

              <p className="text-center text-xs leading-5 text-slate-500">
                New users are automatically registered after successful OTP
                verification.
              </p>

              {/* LOGIN / REGISTER MODE */}
              <div className="border-t border-slate-100 pt-4 text-center">
                <p className="text-sm text-slate-500">
                  {mode === "register"
                    ? "Already have an account?"
                    : "New to OneDayWork?"}
                </p>

                <button
                  type="button"
                  onClick={() =>
                    onModeChange(mode === "register" ? "login" : "register")
                  }
                  className="mt-1 text-sm font-semibold text-blue-600 hover:underline"
                >
                  {mode === "register" ? "Login with OTP" : "Create an Account"}
                </button>
              </div>
            </form>
          </div>
        )}

        {/* ==================================
            STEP 2: VERIFY OTP
        ================================== */}

        {step === "OTP" && (
          <form onSubmit={handleVerifyOTP} className="mt-7 space-y-5">
            {/* IDENTIFIER */}
            <div className="rounded-xl border border-blue-100 bg-blue-50 px-4 py-3">
              <p className="text-xs text-slate-500">OTP requested for</p>

              <p className="mt-1 break-all text-sm font-semibold text-blue-700">
                {normalizedIdentifier}
              </p>

              <button
                type="button"
                onClick={handleChangeIdentifier}
                disabled={loading || resending}
                className="mt-2 inline-flex items-center gap-1 text-xs font-semibold text-blue-600 hover:underline disabled:opacity-50"
              >
                <ArrowLeft size={13} />
                Change Email / Mobile
              </button>
            </div>

            {/* OTP INPUT */}
            <div>
              <label
                htmlFor="auth-otp"
                className="mb-2 block text-sm font-semibold text-slate-700"
              >
                Enter 6-Digit OTP
              </label>

              <input
                id="auth-otp"
                type="text"
                inputMode="numeric"
                autoComplete="one-time-code"
                maxLength={6}
                required
                value={otp}
                onChange={(event) => {
                  setOtp(event.target.value.replace(/\D/g, "").slice(0, 6));

                  setError("");
                }}
                placeholder="000000"
                disabled={loading || resending}
                className={`${inputClass} text-center text-2xl font-bold tracking-[0.4em]`}
              />

              <p className="mt-2 text-xs text-slate-500">
                Enter the code before it expires.
              </p>
            </div>

            {/* VERIFY BUTTON */}
            <button
              type="submit"
              disabled={loading || resending || otp.length !== 6}
              className={primaryButton}
            >
              {loading ? (
                <>
                  <Loader2 size={18} className="animate-spin" />
                  Verifying...
                </>
              ) : (
                <>
                  <ShieldCheck size={18} />
                  Verify OTP & Continue
                </>
              )}
            </button>

            {/* RESEND OTP */}
            <div className="text-center">
              <p className="text-xs text-slate-500">Didn't receive the OTP?</p>

              <button
                type="button"
                onClick={() => void handleResendOTP()}
                disabled={loading || resending}
                className="mt-2 inline-flex items-center justify-center gap-2 text-sm font-semibold text-blue-600 hover:text-blue-700 disabled:opacity-50"
              >
                {resending ? (
                  <Loader2 size={16} className="animate-spin" />
                ) : (
                  <RefreshCw size={16} />
                )}

                {resending ? "Resending OTP..." : "Resend OTP"}
              </button>
            </div>

            {/* BACK BUTTON */}
            <button
              type="button"
              onClick={handleChangeIdentifier}
              disabled={loading || resending}
              className="flex w-full items-center justify-center gap-2 py-2 text-sm text-slate-500 hover:text-blue-600 disabled:opacity-50"
            >
              <ArrowLeft size={16} />
              Back
            </button>
          </form>
        )}

        {/* ==================================
            FOOTER
        ================================== */}

        <p className="mt-6 border-t border-slate-100 pt-5 text-center text-xs leading-5 text-slate-500">
          Secure OTP-based authentication. Manage Find Jobs and Hire Employees
          activities from your profile.
        </p>
      </div>
    </div>
  );
}
