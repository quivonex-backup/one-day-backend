import {
  useEffect,
  useRef,
  useState,
  type FormEvent,
} from "react";
import {
  Link,
  useNavigate,
} from "react-router";
import axios from "axios";
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  BriefcaseBusiness,
  CheckCircle2,
  Eye,
  EyeOff,
  KeyRound,
  Loader2,
  LockKeyhole,
  Mail,
  ShieldCheck,
} from "lucide-react";

import api from "../../services/api";

type Step =
  | "email"
  | "verify"
  | "password"
  | "complete";

type Action =
  | "send"
  | "resend"
  | "verify"
  | "reset"
  | null;

interface ApiResponse {
  success: boolean;
  message?: string;
  errors?: Record<string, unknown>;
}

function formatErrors(value: unknown): string {
  if (typeof value === "string") return value;

  if (Array.isArray(value)) {
    return value
      .map(formatErrors)
      .filter(Boolean)
      .join(" ");
  }

  if (value && typeof value === "object") {
    return Object.entries(value)
      .map(([key, detail]) => {
        const message = formatErrors(detail);

        return message
          ? `${key.replace(/_/g, " ")}: ${message}`
          : "";
      })
      .filter(Boolean)
      .join(" ");
  }

  return "";
}

function getErrorMessage(error: unknown): string {
  if (axios.isAxiosError(error)) {
    const data = error.response?.data;

    const errors = formatErrors(data?.errors);
    if (errors) return errors;

    if (typeof data?.message === "string") {
      return data.message;
    }

    if (typeof data?.detail === "string") {
      return data.detail;
    }

    if (!error.response) {
      return "Unable to connect to the server. Please try again.";
    }
  }

  return error instanceof Error
    ? error.message
    : "Something went wrong. Please try again.";
}

export default function ForgotPassword() {
  const navigate = useNavigate();

  const [step, setStep] = useState<Step>("email");
  const [action, setAction] = useState<Action>(null);

  const [email, setEmail] = useState("");
  const [verifiedEmail, setVerifiedEmail] =
    useState("");

  const [otp, setOtp] = useState("");

  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] =
    useState("");

  const [showPassword, setShowPassword] =
    useState(false);

  const [showConfirmPassword, setShowConfirmPassword] =
    useState(false);

  const [cooldown, setCooldown] = useState(0);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  const otpInputRef = useRef<HTMLInputElement>(null);

  const busy = action !== null;

  useEffect(() => {
    if (step === "verify") {
      otpInputRef.current?.focus();
    }
  }, [step]);

  useEffect(() => {
    if (cooldown <= 0) return;

    const timer = window.setTimeout(() => {
      setCooldown((previous) => previous - 1);
    }, 1000);

    return () => window.clearTimeout(timer);
  }, [cooldown]);

  const normalizedEmail = email.trim().toLowerCase();

  const sendResetOtp = async (
    event: FormEvent<HTMLFormElement>,
  ) => {
    event.preventDefault();

    if (busy) return;

    setError("");
    setMessage("");

    if (
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(
        normalizedEmail,
      )
    ) {
      setError("Please enter a valid email address.");
      return;
    }

    setAction("send");

    try {
      const response = await api.post<ApiResponse>(
        "/accounts/forgot-password/",
        { email: normalizedEmail },
      );

      if (!response.data.success) {
        throw new Error(
          response.data.message ||
            "Unable to send password reset code.",
        );
      }

      setVerifiedEmail(normalizedEmail);
      setOtp("");
      setCooldown(30);
      setMessage(
        response.data.message ||
          "A password reset code was sent to your email.",
      );
      setStep("verify");
    } catch (err: unknown) {
      setError(getErrorMessage(err));
    } finally {
      setAction(null);
    }
  };

  const resendResetOtp = async () => {
    if (
      busy ||
      cooldown > 0 ||
      !verifiedEmail
    ) {
      return;
    }

    setError("");
    setMessage("");
    setAction("resend");

    try {
      const response = await api.post<ApiResponse>(
        "/accounts/resend-reset-otp/",
        { email: verifiedEmail },
      );

      if (!response.data.success) {
        throw new Error(
          response.data.message ||
            "Unable to resend password reset code.",
        );
      }

      setOtp("");
      setCooldown(30);
      setMessage(
        response.data.message ||
          "A new password reset code was sent.",
      );
    } catch (err: unknown) {
      setError(getErrorMessage(err));
    } finally {
      setAction(null);
    }
  };

  const verifyOtp = async (
    event: FormEvent<HTMLFormElement>,
  ) => {
    event.preventDefault();

    if (busy || !verifiedEmail) return;

    setError("");
    setMessage("");

    if (!/^\d{6}$/.test(otp)) {
      setError("Enter the 6-digit password reset code.");
      return;
    }

    setAction("verify");

    try {
      const response = await api.post<ApiResponse>(
        "/accounts/verify-reset-otp/",
        {
          email: verifiedEmail,
          otp,
        },
      );

      if (!response.data.success) {
        throw new Error(
          response.data.message ||
            "Unable to verify password reset code.",
        );
      }

      setStep("password");
    } catch (err: unknown) {
      setError(getErrorMessage(err));
    } finally {
      setAction(null);
    }
  };

  const resetPassword = async (
    event: FormEvent<HTMLFormElement>,
  ) => {
    event.preventDefault();

    if (busy || !verifiedEmail) return;

    setError("");
    setMessage("");

    if (password.length < 8) {
      setError(
        "Your new password must contain at least 8 characters.",
      );
      return;
    }

    if (password !== confirmPassword) {
      setError("Passwords do not match.");
      return;
    }

    setAction("reset");

    try {
      const response = await api.post<ApiResponse>(
        "/accounts/reset-password/",
        {
          email: verifiedEmail,
          otp,
          password,
          confirm_password: confirmPassword,
        },
      );

      if (!response.data.success) {
        throw new Error(
          response.data.message ||
            "Unable to reset password.",
        );
      }

      setPassword("");
      setConfirmPassword("");
      setStep("complete");
    } catch (err: unknown) {
      setError(getErrorMessage(err));
    } finally {
      setAction(null);
    }
  };

  const steps = [
    "Email",
    "Verify",
    "New password",
    "Complete",
  ];

  const currentStep =
    step === "email"
      ? 0
      : step === "verify"
        ? 1
        : step === "password"
          ? 2
          : 3;

  return (
    <main className="min-h-screen bg-surface-page px-4 py-6 text-content-primary sm:py-10">
      <div className="mx-auto max-w-5xl">
        <Link
          to="/"
          className="mb-6 inline-flex items-center gap-2.5 rounded-ui-input focus:outline-none focus:ring-4 focus:ring-brand-light"
        >
          <span className="rounded-xl bg-brand-primary p-2 text-white shadow-sm">
            <BriefcaseBusiness size={21} />
          </span>

          <span className="text-xl font-bold tracking-tight text-brand-dark sm:text-2xl">
            OneDay
            <span className="text-brand-orange">Work</span>
          </span>
        </Link>

        <div className="overflow-hidden rounded-ui-card border border-line-default bg-white shadow-ui-card lg:grid lg:grid-cols-5">
          <aside className="bg-gradient-to-br from-brand-dark to-brand-primary px-6 py-8 text-white sm:px-8 lg:col-span-2 lg:py-10">
            <span className="inline-flex rounded-xl bg-white/10 p-3 text-brand-orange">
              <KeyRound size={27} />
            </span>

            <h1 className="mt-5 text-2xl font-bold leading-tight sm:text-3xl">
              Reset your password securely.
            </h1>

            <p className="mt-3 text-sm leading-6 text-brand-light">
              We will send a six-digit verification code
              to your registered email address.
            </p>

            <div className="mt-7 space-y-3 text-sm leading-6 text-blue-100">
              <p>1. Enter your registered email.</p>
              <p>2. Verify the password reset code.</p>
              <p>3. Set your new password.</p>
            </div>
          </aside>

          <section className="px-5 py-7 sm:px-8 lg:col-span-3 lg:py-9">
            <ol className="mb-7 flex items-center gap-1.5 sm:gap-2">
              {steps.map((label, index) => (
                <li
                  key={label}
                  className="flex min-w-0 flex-1 items-center gap-1.5 sm:gap-2"
                >
                  <span
                    className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-[11px] font-bold ${
                      index <= currentStep
                        ? "bg-brand-primary text-white"
                        : "bg-surface-muted text-content-muted"
                    }`}
                  >
                    {index < currentStep ? "✓" : index + 1}
                  </span>

                  <span
                    className={`hidden text-xs font-semibold sm:block ${
                      index <= currentStep
                        ? "text-brand-dark"
                        : "text-content-muted"
                    }`}
                  >
                    {label}
                  </span>
                </li>
              ))}
            </ol>

            {error && (
              <div
                role="alert"
                className="mb-5 flex gap-3 rounded-ui-input border border-red-200 bg-red-50 p-3.5 text-sm text-red-700"
              >
                <AlertCircle
                  size={18}
                  className="mt-0.5 shrink-0"
                />
                <p>{error}</p>
              </div>
            )}

            {message && step !== "complete" && (
              <p
                role="status"
                className="mb-5 rounded-ui-input border border-brand-primary/10 bg-brand-light p-3.5 text-sm text-brand-primary"
              >
                {message}
              </p>
            )}

            {step === "email" && (
              <>
                <h2 className="text-xl font-bold text-brand-dark sm:text-2xl">
                  Forgot password?
                </h2>

                <p className="mt-2 text-sm leading-6 text-content-secondary">
                  Enter your verified account email address.
                </p>

                <form
                  onSubmit={sendResetOtp}
                  className="mt-6 space-y-5"
                >
                  <label className="block">
                    <span className="mb-2 block text-sm font-semibold text-content-primary">
                      Email address
                    </span>

                    <span className="flex items-center gap-3 rounded-ui-input border border-line-default bg-white px-4 py-3 transition focus-within:border-brand-primary focus-within:ring-4 focus-within:ring-brand-light">
                      <Mail
                        size={18}
                        className="shrink-0 text-content-muted"
                      />

                      <input
                        type="email"
                        value={email}
                        onChange={(event) => {
                          setEmail(event.target.value);
                          setError("");
                        }}
                        placeholder="you@example.com"
                        autoComplete="email"
                        disabled={busy}
                        className="w-full bg-transparent text-sm text-content-primary outline-none placeholder:text-content-muted"
                        required
                      />
                    </span>
                  </label>

                  <button
                    type="submit"
                    disabled={busy}
                    className="flex w-full items-center justify-center gap-2 rounded-ui-input bg-brand-primary px-5 py-3 text-sm font-bold text-white transition hover:bg-brand-hover disabled:cursor-not-allowed disabled:opacity-60"
                  >
                    {action === "send" ? (
                      <>
                        <Loader2
                          size={18}
                          className="animate-spin"
                        />
                        Sending code...
                      </>
                    ) : (
                      <>
                        Send Reset Code
                        <ArrowRight size={17} />
                      </>
                    )}
                  </button>
                </form>

                <Link
                  to="/login"
                  className="mt-5 inline-flex items-center gap-2 text-sm font-semibold text-brand-primary transition hover:text-brand-hover hover:underline"
                >
                  <ArrowLeft size={16} />
                  Back to login
                </Link>
              </>
            )}

            {step === "verify" && (
              <>
                <span className="inline-flex rounded-xl bg-brand-light p-3 text-brand-primary">
                  <ShieldCheck size={27} />
                </span>

                <h2 className="mt-4 text-xl font-bold text-brand-dark sm:text-2xl">
                  Verify reset code
                </h2>

                <p className="mt-2 text-sm leading-6 text-content-secondary">
                  Enter the six-digit code sent to:
                </p>

                <p className="mt-1 break-all text-sm font-semibold text-brand-dark">
                  {verifiedEmail}
                </p>

                <form
                  onSubmit={verifyOtp}
                  className="mt-6"
                >
                  <label
                    htmlFor="reset-otp"
                    className="mb-2 block text-sm font-semibold text-content-primary"
                  >
                    Password reset code
                  </label>

                  <input
                    ref={otpInputRef}
                    id="reset-otp"
                    type="text"
                    inputMode="numeric"
                    autoComplete="one-time-code"
                    value={otp}
                    onChange={(event) => {
                      setOtp(
                        event.target.value
                          .replace(/\D/g, "")
                          .slice(0, 6),
                      );
                      setError("");
                    }}
                    maxLength={6}
                    placeholder="000000"
                    disabled={busy}
                    className="w-full rounded-ui-input border border-line-default bg-surface-muted px-4 py-3 text-center text-2xl font-bold tracking-[0.25em] text-brand-dark outline-none transition placeholder:text-content-muted focus:border-brand-primary focus:bg-white focus:ring-4 focus:ring-brand-light sm:text-3xl"
                  />

                  <button
                    type="submit"
                    disabled={busy || otp.length !== 6}
                    className="mt-5 flex w-full items-center justify-center gap-2 rounded-ui-input bg-brand-primary px-5 py-3 text-sm font-bold text-white transition hover:bg-brand-hover disabled:cursor-not-allowed disabled:opacity-60"
                  >
                    {action === "verify" ? (
                      <>
                        <Loader2
                          size={18}
                          className="animate-spin"
                        />
                        Verifying...
                      </>
                    ) : (
                      <>
                        Verify Code
                        <ArrowRight size={17} />
                      </>
                    )}
                  </button>
                </form>

                <div className="mt-5 text-center">
                  <p className="text-sm text-content-secondary">
                    Did not receive the code?
                  </p>

                  <button
                    type="button"
                    onClick={() => void resendResetOtp()}
                    disabled={busy || cooldown > 0}
                    className="mt-2 inline-flex items-center gap-2 text-sm font-semibold text-brand-primary transition hover:text-brand-hover hover:underline disabled:text-content-muted"
                  >
                    {action === "resend" && (
                      <Loader2
                        size={16}
                        className="animate-spin"
                      />
                    )}

                    {cooldown > 0
                      ? `Resend in ${cooldown}s`
                      : "Resend code"}
                  </button>
                </div>
              </>
            )}

            {step === "password" && (
              <>
                <span className="inline-flex rounded-xl bg-brand-light p-3 text-brand-primary">
                  <LockKeyhole size={27} />
                </span>

                <h2 className="mt-4 text-xl font-bold text-brand-dark sm:text-2xl">
                  Create new password
                </h2>

                <p className="mt-2 text-sm leading-6 text-content-secondary">
                  Choose a strong password with at least
                  eight characters.
                </p>

                <form
                  onSubmit={resetPassword}
                  className="mt-6 space-y-5"
                >
                  <label className="block">
                    <span className="mb-2 block text-sm font-semibold text-content-primary">
                      New password
                    </span>

                    <span className="flex items-center gap-3 rounded-ui-input border border-line-default bg-white px-4 py-3 transition focus-within:border-brand-primary focus-within:ring-4 focus-within:ring-brand-light">
                      <LockKeyhole
                        size={18}
                        className="shrink-0 text-content-muted"
                      />

                      <input
                        type={
                          showPassword
                            ? "text"
                            : "password"
                        }
                        value={password}
                        onChange={(event) => {
                          setPassword(event.target.value);
                          setError("");
                        }}
                        autoComplete="new-password"
                        placeholder="Minimum 8 characters"
                        disabled={busy}
                        className="min-w-0 flex-1 bg-transparent text-sm text-content-primary outline-none placeholder:text-content-muted"
                        required
                      />

                      <button
                        type="button"
                        onClick={() =>
                          setShowPassword(
                            (value) => !value,
                          )
                        }
                        className="rounded p-1 text-content-muted transition hover:bg-surface-muted hover:text-brand-primary"
                        aria-label={
                          showPassword
                            ? "Hide password"
                            : "Show password"
                        }
                      >
                        {showPassword ? (
                          <EyeOff size={18} />
                        ) : (
                          <Eye size={18} />
                        )}
                      </button>
                    </span>
                  </label>

                  <label className="block">
                    <span className="mb-2 block text-sm font-semibold text-content-primary">
                      Confirm new password
                    </span>

                    <span className="flex items-center gap-3 rounded-ui-input border border-line-default bg-white px-4 py-3 transition focus-within:border-brand-primary focus-within:ring-4 focus-within:ring-brand-light">
                      <LockKeyhole
                        size={18}
                        className="shrink-0 text-content-muted"
                      />

                      <input
                        type={
                          showConfirmPassword
                            ? "text"
                            : "password"
                        }
                        value={confirmPassword}
                        onChange={(event) => {
                          setConfirmPassword(
                            event.target.value,
                          );
                          setError("");
                        }}
                        autoComplete="new-password"
                        placeholder="Enter password again"
                        disabled={busy}
                        className="min-w-0 flex-1 bg-transparent text-sm text-content-primary outline-none placeholder:text-content-muted"
                        required
                      />

                      <button
                        type="button"
                        onClick={() =>
                          setShowConfirmPassword(
                            (value) => !value,
                          )
                        }
                        className="rounded p-1 text-content-muted transition hover:bg-surface-muted hover:text-brand-primary"
                        aria-label={
                          showConfirmPassword
                            ? "Hide password"
                            : "Show password"
                        }
                      >
                        {showConfirmPassword ? (
                          <EyeOff size={18} />
                        ) : (
                          <Eye size={18} />
                        )}
                      </button>
                    </span>
                  </label>

                  <button
                    type="submit"
                    disabled={busy}
                    className="flex w-full items-center justify-center gap-2 rounded-ui-input bg-brand-primary px-5 py-3 text-sm font-bold text-white transition hover:bg-brand-hover disabled:cursor-not-allowed disabled:opacity-60"
                  >
                    {action === "reset" ? (
                      <>
                        <Loader2
                          size={18}
                          className="animate-spin"
                        />
                        Updating password...
                      </>
                    ) : (
                      <>
                        Reset Password
                        <ArrowRight size={17} />
                      </>
                    )}
                  </button>
                </form>
              </>
            )}

            {step === "complete" && (
              <div className="py-5 text-center sm:py-7">
                <span className="inline-flex rounded-full bg-emerald-50 p-4 text-emerald-600">
                  <CheckCircle2 size={39} />
                </span>

                <h2 className="mt-5 text-xl font-bold text-brand-dark sm:text-2xl">
                  Password reset successfully
                </h2>

                <p className="mt-2 text-sm leading-6 text-content-secondary">
                  Your password has been changed. You can now
                  log in using your new password.
                </p>

                <button
                  type="button"
                  onClick={() =>
                    navigate("/login", { replace: true })
                  }
                  className="mt-6 inline-flex w-full items-center justify-center gap-2 rounded-ui-input bg-brand-primary px-5 py-3 text-sm font-bold text-white transition hover:bg-brand-hover"
                >
                  Continue to Login
                  <ArrowRight size={17} />
                </button>
              </div>
            )}
          </section>
        </div>
      </div>
    </main>
  );
}