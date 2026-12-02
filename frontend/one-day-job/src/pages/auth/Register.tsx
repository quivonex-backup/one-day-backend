import {
  useEffect,
  useRef,
  useState,
  type ChangeEvent,
  type FormEvent,
} from "react";
import { Link } from "react-router";
import axios from "axios";
import {
  ArrowRight,
  AlertCircle,
  BriefcaseBusiness,
  Check,
  CheckCircle2,
  Eye,
  EyeOff,
  Loader2,
  Mail,
  ShieldCheck,
} from "lucide-react";

import api from "../../services/api";

interface RegisterForm {
  full_name: string;
  email: string;
  mobile_number: string;
  password: string;
  confirm_password: string;
}

interface ApiResponse {
  success: boolean;
  message?: string;
}

type Stage = "details" | "verification" | "complete";
type Action = "register" | "verify" | "resend" | null;

const initialForm: RegisterForm = {
  full_name: "",
  email: "",
  mobile_number: "",
  password: "",
  confirm_password: "",
};

const inputClass =
  "w-full min-h-11 rounded-ui-input border border-line-default bg-surface-page px-3 py-2.5 text-base sm:text-body text-brand-dark outline-none transition placeholder:text-content-muted focus:border-brand-primary focus:bg-white focus:ring-4 focus:ring-brand-light disabled:opacity-60";

const buttonClass =
  "flex w-full items-center justify-center gap-2 rounded-ui-input bg-brand-primary px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-brand-hover focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-brand-light disabled:cursor-not-allowed disabled:opacity-60";

function formatErrors(value: unknown): string {
  if (typeof value === "string") return value;

  if (Array.isArray(value)) {
    return value.map(formatErrors).filter(Boolean).join(" ");
  }

  if (value && typeof value === "object") {
    return Object.entries(value)
      .filter(([key]) => key !== "success")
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

    const details = formatErrors(data?.errors);
    if (details) return details;

    if (typeof data?.detail === "string") return data.detail;
    if (typeof data?.message === "string") return data.message;

    if (error.code === "ECONNABORTED") {
      return "The request timed out. Please try again.";
    }

    if (!error.response) {
      return "Unable to connect. Please check your connection and try again.";
    }

    return formatErrors(data) || "Something went wrong. Please try again.";
  }

  return error instanceof Error
    ? error.message
    : "Something went wrong. Please try again.";
}

export default function Register() {
  const [form, setForm] = useState<RegisterForm>(initialForm);
  const [stage, setStage] = useState<Stage>("details");
  const [action, setAction] = useState<Action>(null);

  const [registeredEmail, setRegisteredEmail] = useState("");
  const [otp, setOtp] = useState("");
  const [cooldown, setCooldown] = useState(0);

  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmation, setShowConfirmation] = useState(false);

  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  const busyRef = useRef(false);
  const otpInputRef = useRef<HTMLInputElement>(null);
  const busy = action !== null;

  useEffect(() => {
    if (stage === "verification") {
      otpInputRef.current?.focus();
    }
  }, [stage]);

  useEffect(() => {
    if (cooldown <= 0) return;

    const timer = window.setTimeout(() => {
      setCooldown((previous) => Math.max(0, previous - 1));
    }, 1000);

    return () => window.clearTimeout(timer);
  }, [cooldown]);

  function handleChange(event: ChangeEvent<HTMLInputElement>) {
    const key = event.target.name as keyof RegisterForm;
    if (!Object.prototype.hasOwnProperty.call(initialForm, key)) return;

    const value =
      key === "mobile_number"
        ? event.target.value.replace(/\D/g, "").slice(0, 10)
        : event.target.value;

    setForm((previous) => ({ ...previous, [key]: value }));
    setError("");
  }

  async function register(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busyRef.current || stage !== "details") return;

    setError("");
    setMessage("");

    const payload = {
      ...form,
      full_name: form.full_name.trim(),
      email: form.email.trim().toLowerCase(),
      mobile_number: form.mobile_number.trim(),
    };

    if (!payload.full_name || payload.full_name.length > 150) {
      setError("Enter your full name using no more than 150 characters.");
      return;
    }

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(payload.email)) {
      setError("Enter a valid email address.");
      return;
    }

    if (!/^[6-9]\d{9}$/.test(payload.mobile_number)) {
      setError("Enter a valid 10-digit Indian mobile number.");
      return;
    }

    if (payload.password.length < 8) {
      setError("Your password must contain at least 8 characters.");
      return;
    }

    if (payload.password !== payload.confirm_password) {
      setError("Your passwords do not match.");
      return;
    }

    busyRef.current = true;
    setAction("register");

    try {
      const { data } = await api.post<ApiResponse>(
        "/accounts/register/",
        payload,
      );

      if (!data.success) {
        throw new Error(data.message || "Unable to create your account.");
      }

      setRegisteredEmail(payload.email);
      setForm({
        ...payload,
        password: "",
        confirm_password: "",
      });

      setOtp("");
      setCooldown(10);
      setMessage("We sent a verification code to your email.");
      setStage("verification");
    } catch (error: unknown) {
      setError(getErrorMessage(error));
    } finally {
      busyRef.current = false;
      setAction(null);
    }
  }

  async function verifyEmail(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (
      busyRef.current ||
      stage !== "verification" ||
      !registeredEmail
    ) {
      return;
    }

    setError("");
    setMessage("");

    if (!/^\d{6}$/.test(otp)) {
      setError("Enter the 6-digit verification code.");
      return;
    }

    busyRef.current = true;
    setAction("verify");

    try {
      const { data } = await api.post<ApiResponse>(
        "/accounts/verify-email/",
        {
          email: registeredEmail,
          otp,
        },
      );

      if (!data.success) {
        throw new Error(data.message || "Unable to verify your email.");
      }

      setOtp("");
      setStage("complete");
    } catch (error: unknown) {
      setError(getErrorMessage(error));
    } finally {
      busyRef.current = false;
      setAction(null);
    }
  }

  async function resendOtp() {
    if (
      busyRef.current ||
      cooldown > 0 ||
      stage !== "verification" ||
      !registeredEmail
    ) {
      return;
    }

    setError("");
    setMessage("");
    busyRef.current = true;
    setAction("resend");

    try {
      const { data } = await api.post<ApiResponse>(
        "/accounts/resend-otp/",
        { email: registeredEmail },
      );

      if (!data.success) {
        throw new Error(data.message || "Unable to resend the code.");
      }

      setOtp("");
      setCooldown(60);
      setMessage(data.message || "A new verification code has been sent.");
      otpInputRef.current?.focus();
    } catch (error: unknown) {
      setError(getErrorMessage(error));
    } finally {
      busyRef.current = false;
      setAction(null);
    }
  }

  const steps = ["Your details", "Verify email", "Ready"];
  const currentStep =
    stage === "details" ? 0 : stage === "verification" ? 1 : 2;

  return (
    <main className="min-h-screen bg-surface-page px-4 py-5 sm:py-6">
      <div className="mx-auto max-w-5xl">
        <Link
          to="/"
          className="mb-5 inline-flex items-center gap-2.5"
        >
          <span className="rounded-ui-input bg-brand-primary p-2.5 text-white">
            <BriefcaseBusiness size={24} />
          </span>
          <span className="text-xl font-semibold tracking-tight text-brand-dark">
            OneDay<span className="text-employer-primary">Work</span>
          </span>
        </Link>

        <div className="overflow-hidden rounded-ui-card border border-line-default bg-white shadow-ui-card lg:grid lg:grid-cols-5">
          <aside className="relative overflow-hidden bg-linear-to-br from-brand-dark to-brand-primary px-7 py-9 text-white sm:px-9 lg:col-span-2 lg:py-8">
            <div
              aria-hidden="true"
              className="absolute -right-20 -top-20 h-64 w-64 rounded-full bg-brand-primary/20"
            />

            <div className="relative">
              <span className="inline-flex items-center gap-2 rounded-full border border-white/20 bg-white/10 px-3 py-1.5 text-xs font-medium text-brand-light">
                <ShieldCheck size={15} />
                Email verified accounts
              </span>

              <h1 className="mt-4 text-2xl font-semibold leading-tight sm:text-3xl">
                Your next opportunity starts here.
              </h1>

              <p className="mt-4 text-sm leading-7 text-brand-light">
                Create one account to find work, apply for jobs and post
                opportunities.
              </p>

              <div className="mt-5 space-y-3">
                {[
                  "One account for your work",
                  "Find and apply for jobs",
                  "Post jobs and manage applications",
                ].map((text) => (
                  <div key={text} className="flex items-center gap-3">
                    <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-brand-primary">
                      <Check size={14} />
                    </span>
                    <span className="text-sm text-brand-light">{text}</span>
                  </div>
                ))}
              </div>
            </div>
          </aside>

          <section className="px-5 py-5 sm:px-9 lg:col-span-3 lg:py-6">
            <ol
              aria-label="Registration progress"
              className="mb-5 flex items-center gap-2"
            >
              {steps.map((label, index) => (
                <li
                  key={label}
                  aria-current={index === currentStep ? "step" : undefined}
                  className="flex min-w-0 flex-1 items-center gap-2"
                >
                  <span
                    className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-xs font-semibold ${
                      index <= currentStep
                        ? "bg-brand-primary text-white"
                        : "bg-surface-muted text-content-muted"
                    }`}
                  >
                    {index < currentStep ? (
                      <Check size={14} />
                    ) : (
                      index + 1
                    )}
                  </span>

                  <span
                    className={`text-xs font-semibold ${
                      index <= currentStep
                        ? "text-content-primary"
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
                className="mb-5 flex items-start gap-2 rounded-ui-input border border-status-danger/20 bg-status-danger-light p-3.5 text-sm text-status-danger"
              >
                <AlertCircle size={18} className="mt-0.5 shrink-0" />
                <p>{error}</p>
              </div>
            )}

            {message && stage !== "complete" && (
              <p
                role="status"
                className="mb-5 rounded-ui-input bg-brand-light p-3.5 text-sm text-brand-dark"
              >
                {message}
              </p>
            )}

            {stage === "details" && (
              <>
                <h2 className="text-xl font-semibold text-brand-dark">
                  Create your account
                </h2>
                <p className="mb-4 mt-2 text-sm leading-6 text-content-muted">
                  Enter your details. You will verify your email right here.
                </p>

                <form onSubmit={register}>
                  <fieldset disabled={busy} className="space-y-3">
                    <div>
                      <label
                        htmlFor="full_name"
                        className="mb-1.5 block text-sm font-semibold text-content-secondary"
                      >
                        Full name
                      </label>
                      <input
                        id="full_name"
                        name="full_name"
                        autoComplete="name"
                        value={form.full_name}
                        onChange={handleChange}
                        maxLength={150}
                        required
                        placeholder="Enter your full name"
                        className={inputClass}
                      />
                    </div>

                    <div>
                      <label
                        htmlFor="email"
                        className="mb-1.5 block text-sm font-semibold text-content-secondary"
                      >
                        Email address
                      </label>
                      <input
                        id="email"
                        name="email"
                        type="email"
                        autoComplete="email"
                        value={form.email}
                        onChange={handleChange}
                        required
                        placeholder="you@example.com"
                        className={inputClass}
                      />
                      <p className="mt-1.5 text-xs text-content-muted">
                        We will send your verification code to this email.
                      </p>
                    </div>

                    <div>
                      <label
                        htmlFor="mobile_number"
                        className="mb-1.5 block text-sm font-semibold text-content-secondary"
                      >
                        Mobile number
                      </label>
                      <input
                        id="mobile_number"
                        name="mobile_number"
                        type="tel"
                        inputMode="numeric"
                        autoComplete="tel-national"
                        value={form.mobile_number}
                        onChange={handleChange}
                        pattern="[6-9][0-9]{9}"
                        maxLength={10}
                        required
                        placeholder="10-digit mobile number"
                        className={inputClass}
                      />
                    </div>

                    <div className="grid gap-4 sm:grid-cols-2">
                      <div>
                        <label
                          htmlFor="password"
                          className="mb-1.5 block text-sm font-semibold text-content-secondary"
                        >
                          Password
                        </label>
                        <div className="relative">
                          <input
                            id="password"
                            name="password"
                            type={showPassword ? "text" : "password"}
                            autoComplete="new-password"
                            value={form.password}
                            onChange={handleChange}
                            minLength={8}
                            required
                            placeholder="At least 8 characters"
                            className={`${inputClass} pr-11`}
                          />
                          <button
                            type="button"
                            aria-label={
                              showPassword ? "Hide password" : "Show password"
                            }
                            aria-pressed={showPassword}
                            onClick={() => setShowPassword((value) => !value)}
                            className="absolute inset-y-0 right-0 flex items-center px-3 text-content-muted hover:text-brand-primary"
                          >
                            {showPassword ? (
                              <EyeOff size={18} />
                            ) : (
                              <Eye size={18} />
                            )}
                          </button>
                        </div>
                      </div>

                      <div>
                        <label
                          htmlFor="confirm_password"
                          className="mb-1.5 block text-sm font-semibold text-content-secondary"
                        >
                          Confirm password
                        </label>
                        <div className="relative">
                          <input
                            id="confirm_password"
                            name="confirm_password"
                            type={showConfirmation ? "text" : "password"}
                            autoComplete="new-password"
                            value={form.confirm_password}
                            onChange={handleChange}
                            minLength={8}
                            required
                            placeholder="Repeat password"
                            className={`${inputClass} pr-11`}
                          />
                          <button
                            type="button"
                            aria-label={
                              showConfirmation
                                ? "Hide confirmation password"
                                : "Show confirmation password"
                            }
                            aria-pressed={showConfirmation}
                            onClick={() =>
                              setShowConfirmation((value) => !value)
                            }
                            className="absolute inset-y-0 right-0 flex items-center px-3 text-content-muted hover:text-brand-primary"
                          >
                            {showConfirmation ? (
                              <EyeOff size={18} />
                            ) : (
                              <Eye size={18} />
                            )}
                          </button>
                        </div>
                      </div>
                    </div>

                    <button type="submit" className={buttonClass}>
                      {action === "register" ? (
                        <>
                          <Loader2 size={18} className="animate-spin" />
                          Creating account...
                        </>
                      ) : (
                        <>
                          Create Account
                          <ArrowRight size={18} />
                        </>
                      )}
                    </button>
                  </fieldset>
                </form>

                <p className="mt-4 text-center text-sm text-content-muted">
                  Already have an account?{" "}
                  <Link
                    to="/login"
                    className="font-semibold text-brand-primary hover:underline"
                  >
                    Log in
                  </Link>
                </p>
              </>
            )}

            {stage === "verification" && (
              <div>
                <span className="mb-5 inline-flex rounded-2xl bg-brand-light p-4 text-brand-primary">
                  <Mail size={30} />
                </span>

                <h2 className="text-xl font-semibold text-brand-dark">
                  Verify your email
                </h2>

                <p className="mt-3 text-sm leading-6 text-content-muted">
                  Enter the 6-digit code sent to
                </p>
                <p className="mt-1 break-all font-semibold text-brand-dark">
                  {registeredEmail}
                </p>

                <form onSubmit={verifyEmail} className="mt-7">
                  <label
                    htmlFor="email-otp"
                    className="mb-2 block text-sm font-semibold text-content-secondary"
                  >
                    Verification code
                  </label>

                  <input
                    ref={otpInputRef}
                    id="email-otp"
                    name="otp"
                    type="text"
                    inputMode="numeric"
                    autoComplete="one-time-code"
                    pattern="[0-9]{6}"
                    maxLength={6}
                    required
                    disabled={busy}
                    value={otp}
                    onChange={(event) => {
                      setOtp(
                        event.target.value.replace(/\D/g, "").slice(0, 6),
                      );
                      setError("");
                    }}
                    placeholder="000000"
                    aria-describedby="otp-help"
                    className={`${inputClass} text-center !text-2xl font-semibold tracking-[0.3em]`}
                  />

                  <p
                    id="otp-help"
                    className="mt-3 text-xs leading-5 text-content-muted"
                  >
                    Check your inbox and spam folder. Use the latest code
                    if you requested another email.
                  </p>

                  <button
                    type="submit"
                    disabled={busy || otp.length !== 6}
                    className={`${buttonClass} mt-4`}
                  >
                    {action === "verify" ? (
                      <>
                        <Loader2 size={18} className="animate-spin" />
                        Verifying...
                      </>
                    ) : (
                      <>
                        <ShieldCheck size={18} />
                        Verify Email
                      </>
                    )}
                  </button>
                </form>

                <div className="mt-4 text-center text-sm">
                  <p className="text-content-muted">Didn't receive the code?</p>
                  <button
                    type="button"
                    onClick={() => void resendOtp()}
                    disabled={busy || cooldown > 0}
                    className="mt-2 inline-flex items-center gap-2 font-semibold text-brand-primary hover:underline disabled:cursor-not-allowed disabled:text-content-muted"
                  >
                    {action === "resend" && (
                      <Loader2 size={15} className="animate-spin" />
                    )}
                    {action === "resend"
                      ? "Sending..."
                      : cooldown > 0
                        ? `Resend code in ${cooldown}s`
                        : "Resend verification code"}
                  </button>
                </div>
              </div>
            )}

            {stage === "complete" && (
              <div className="py-6 text-center">
                <span className="inline-flex rounded-full bg-status-success-light p-5 text-status-success">
                  <CheckCircle2 size={44} />
                </span>

                <h2 className="mt-4 text-xl font-semibold text-brand-dark">
                  Your email is verified!
                </h2>
                <p className="mt-3 text-sm leading-7 text-content-muted">
                  Your account is ready. Log in to complete your profile
                  and explore opportunities.
                </p>
                <p className="mt-2 break-all text-sm font-semibold text-content-secondary">
                  {registeredEmail}
                </p>

                <Link to="/login" className={`${buttonClass} mt-5`}>
                  Continue to Login
                  <ArrowRight size={18} />
                </Link>
              </div>
            )}
          </section>
        </div>
      </div>
    </main>
  );
}