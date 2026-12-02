import { useRef, useState, type FormEvent } from "react";
import { Link, useLocation, useNavigate } from "react-router";
import axios from "axios";

import {
  BriefcaseBusiness,
  CheckCircle2,
  Eye,
  EyeOff,
  FileCheck2,
  Loader2,
  Lock,
  Mail,
  MapPin,
  Search,
  ShieldCheck,
} from "lucide-react";

import api from "../../services/api";
import { saveSession } from "../../services/session";
import { useToast } from "../../components/common/ToastProvider";

interface LoginResponse {
  success: boolean;
  message?: string;
  access?: string;
  refresh?: string;
  user?: {
    id: number | string;
    email?: string;
    is_admin?: boolean;
  };
}

function formatErrors(data: unknown): string {
  if (!data || typeof data !== "object") {
    return "";
  }

  const record = data as Record<string, unknown>;

  if (typeof record.detail === "string") {
    return record.detail;
  }

  if (typeof record.message === "string") {
    return record.message;
  }

  return Object.values(record)
    .flatMap((value) => {
      if (Array.isArray(value)) {
        return value.map((item) => String(item));
      }

      return typeof value === "string" ? [value] : [];
    })
    .filter(Boolean)
    .join(" ");
}

function getErrorMessage(error: unknown): string {
  if (axios.isAxiosError(error)) {
    return (
      formatErrors(error.response?.data) ||
      error.message ||
      "Unable to log in. Please try again."
    );
  }

  return error instanceof Error
    ? error.message
    : "Unable to log in. Please try again.";
}

function getReturnPath(state: unknown): string {
  if (
    state &&
    typeof state === "object" &&
    "from" in state &&
    typeof state.from === "string" &&
    state.from.startsWith("/")
  ) {
    return state.from;
  }

  return "/worker";
}

export default function Login() {
  const navigate = useNavigate();
  const location = useLocation();
  const toast = useToast();

  const passwordRef = useRef<HTMLInputElement>(null);

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");

  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);

  async function handleLogin(
    event: FormEvent<HTMLFormElement>,
  ): Promise<void> {
    event.preventDefault();

    const normalizedEmail = email.trim().toLowerCase();

    if (!normalizedEmail) {
      toast.error("Please enter your email address.");
      return;
    }

    if (!/^\S+@\S+\.\S+$/.test(normalizedEmail)) {
      toast.error("Please enter a valid email address.");
      return;
    }

    if (!password) {
      toast.error("Please enter your password.");
      passwordRef.current?.focus();
      return;
    }

    setLoading(true);

    try {
      const response = await api.post<LoginResponse>(
        "/accounts/login/",
        {
          email: normalizedEmail,
          password,
        },
      );

      const data = response.data;

      if (
        !data.success ||
        !data.access ||
        !data.refresh ||
        !data.user
      ) {
        throw new Error(
          data.message || "Login failed. Please try again.",
        );
      }

      saveSession({
        access: data.access,
        refresh: data.refresh,
        user_id: Number(data.user.id),
        email: data.user.email || normalizedEmail,
        is_admin: data.user.is_admin === true,
      });

      setPassword("");

      toast.success("Logged in successfully.");

      navigate(getReturnPath(location.state), {
        replace: true,
      });
    } catch (requestError: unknown) {
      toast.error(getErrorMessage(requestError));
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="min-h-[calc(100dvh-4rem)] bg-surface-page px-4 py-6 sm:px-6 lg:flex lg:flex-col lg:items-center lg:justify-center lg:py-10">
      <div className="mx-auto grid w-full max-w-5xl overflow-hidden rounded-2xl border border-line-default bg-white shadow-ui-card lg:grid-cols-2">

        {/* LEFT INFORMATION SECTION */}
        <section className="relative overflow-hidden bg-linear-to-br from-brand-dark via-brand-dark to-brand-primary p-5 text-white sm:p-7 lg:p-9">
          <div className="absolute -right-24 -top-24 h-64 w-64 rounded-full bg-white/10" />
          <div className="absolute -bottom-28 -left-24 h-72 w-72 rounded-full bg-brand-orange/15" />

          <div className="relative">
            <Link
              to="/"
              className="inline-flex items-center gap-3"
              aria-label="Go to OneDayWork home"
            >
              <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-white text-brand-primary shadow-lg">
                <BriefcaseBusiness size={25} />
              </span>

              <span className="text-xl font-semibold tracking-tight">
                OneDay<span className="text-brand-orange">Work</span>
              </span>
            </Link>

            <div className="mt-6 max-w-md">
              <p className="text-sm font-semibold uppercase tracking-[0.18em] text-brand-light">
                Find local opportunities
              </p>

              <h1 className="mt-4 text-2xl font-semibold leading-tight sm:text-3xl">
                Your next job is closer than you think.
              </h1>

              <p className="mt-5 text-sm leading-6 text-brand-light">
                Find suitable jobs, apply easily, and manage every
                application from one account.
              </p>
            </div>

            <div className="mt-6 space-y-3">
              <div className="flex items-center gap-3">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white/15">
                  <Search size={20} />
                </span>

                <div>
                  <p className="font-semibold">Discover relevant jobs</p>
                  <p className="text-sm text-brand-light">
                    Search jobs by skill and location.
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-3">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white/15">
                  <FileCheck2 size={20} />
                </span>

                <div>
                  <p className="font-semibold">Apply and track progress</p>
                  <p className="text-sm text-brand-light">
                    Keep all your applications in one place.
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-3">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white/15">
                  <MapPin size={20} />
                </span>

                <div>
                  <p className="font-semibold">Work in your area</p>
                  <p className="text-sm text-brand-light">
                    Explore nearby local work opportunities.
                  </p>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* LOGIN SECTION */}
        <section className="flex items-center p-5 sm:p-7 lg:p-9">
          <div className="w-full">
            <div>
              <p className="text-sm font-semibold text-brand-primary">
                OneDayWork Account
              </p>

              <h2 className="mt-2 text-2xl font-semibold text-brand-dark">
                Welcome back!
              </h2>

              <p className="mt-2 text-sm leading-6 text-content-muted">
                Enter your email and password to continue.
              </p>
            </div>

            <form
              onSubmit={handleLogin}
              noValidate
              className="mt-5 space-y-4"
            >
              <div>
                <label
                  htmlFor="email"
                  className="mb-2 block text-sm font-semibold text-brand-dark"
                >
                  Email address
                </label>

                <div className="relative">
                  <Mail
                    size={19}
                    className="absolute left-4 top-1/2 -translate-y-1/2 text-content-muted"
                  />

                  <input
                    id="email"
                    type="email"
                    autoComplete="email"
                    value={email}
                    onChange={(event) =>
                      setEmail(event.target.value)
                    }
                    disabled={loading}
                    placeholder="Enter your email address"
                    className="w-full rounded-xl border border-line-default bg-white py-3 pl-11 pr-4 text-sm text-content-primary outline-none transition placeholder:text-content-muted focus:border-brand-primary focus:ring-2 focus:ring-brand-light disabled:cursor-not-allowed disabled:bg-surface-muted"
                  />
                </div>
              </div>

              <div>
                <div className="mb-2 flex items-center justify-between gap-3">
                  <label
                    htmlFor="password"
                    className="text-sm font-semibold text-brand-dark"
                  >
                    Password
                  </label>

                  <Link
                    to="/forgot-password"
                    className="text-sm font-semibold text-brand-primary hover:text-brand-dark"
                  >
                    Forgot password?
                  </Link>
                </div>

                <div className="relative">
                  <Lock
                    size={19}
                    className="absolute left-4 top-1/2 -translate-y-1/2 text-content-muted"
                  />

                  <input
                    ref={passwordRef}
                    id="password"
                    type={showPassword ? "text" : "password"}
                    autoComplete="current-password"
                    value={password}
                    onChange={(event) =>
                      setPassword(event.target.value)
                    }
                    disabled={loading}
                    placeholder="Enter your password"
                    className="w-full rounded-xl border border-line-default bg-white py-3 pl-11 pr-12 text-sm text-content-primary outline-none transition placeholder:text-content-muted focus:border-brand-primary focus:ring-2 focus:ring-brand-light disabled:cursor-not-allowed disabled:bg-surface-muted"
                  />

                  <button
                    type="button"
                    onClick={() =>
                      setShowPassword((previous) => !previous)
                    }
                    aria-label={
                      showPassword
                        ? "Hide password"
                        : "Show password"
                    }
                    className="absolute right-3 top-1/2 -translate-y-1/2 rounded-lg p-2 text-content-muted transition hover:bg-brand-light hover:text-brand-hover"
                  >
                    {showPassword ? (
                      <EyeOff size={19} />
                    ) : (
                      <Eye size={19} />
                    )}
                  </button>
                </div>
              </div>

              <button
                type="submit"
                disabled={loading}
                className="flex w-full items-center justify-center gap-2 rounded-xl bg-brand-primary px-5 py-3 text-sm font-semibold text-white transition hover:bg-brand-hover disabled:cursor-not-allowed disabled:opacity-70"
              >
                {loading ? (
                  <>
                    <Loader2
                      size={19}
                      className="animate-spin"
                    />
                    Logging in...
                  </>
                ) : (
                  "Log in"
                )}
              </button>
            </form>

            <div className="mt-5 border-t border-line-default pt-4 text-center">
              <p className="text-sm text-content-secondary">
                New to OneDayWork?{" "}
                <Link
                  to="/register"
                  className="font-semibold text-brand-primary hover:text-brand-dark"
                >
                  Register here
                </Link>
              </p>
            </div>

            <div className="mt-4 flex items-center justify-center gap-2 text-xs text-content-muted">
              <ShieldCheck size={16} className="text-brand-primary" />
              Your login information is secure.
            </div>
          </div>
        </section>
      </div>

      <div className="mx-auto mt-4 flex max-w-5xl flex-wrap justify-center gap-x-5 gap-y-2 text-xs text-content-muted">
        <span className="flex items-center gap-1.5">
          <CheckCircle2 size={15} className="text-brand-primary" />
          Find jobs
        </span>

        <span className="flex items-center gap-1.5">
          <CheckCircle2 size={15} className="text-employer-primary" />
          Post jobs
        </span>

        <span className="flex items-center gap-1.5">
          <CheckCircle2 size={15} className="text-brand-primary" />
          Track applications
        </span>
      </div>
    </main>
  );
}