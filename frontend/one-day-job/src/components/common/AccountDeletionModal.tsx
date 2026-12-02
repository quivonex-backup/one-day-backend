import {
  useEffect,
  useId,
  useRef,
  useState,
  type FormEvent,
} from "react";

import {
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  Clock3,
  Loader2,
  Mail,
  ShieldCheck,
  Trash2,
  X,
} from "lucide-react";

import {
  accountService,
  getAccountDeletionError,
} from "../../services/accountService";

// ==========================================
// TYPES
// ==========================================

interface AccountDeletionModalProps {
  isOpen: boolean;
  onClose: () => void;
  email?: string | null;
}

type ModalStep = "INTRO" | "OTP" | "VERIFIED";

// ==========================================
// CONSTANTS
// ==========================================

const RESEND_COOLDOWN_SECONDS = 60;

// ==========================================
// HELPERS
// ==========================================

function formatTime(seconds: number): string {
  const minutes = Math.floor(seconds / 60);
  const remainingSeconds = seconds % 60;

  return `${String(minutes).padStart(2, "0")}:${String(
    remainingSeconds,
  ).padStart(2, "0")}`;
}

function maskEmail(email?: string | null): string {
  if (!email) {
    return "your registered email address";
  }

  const [username, domain] = email.split("@");

  if (!username || !domain) {
    return "your registered email address";
  }

  return `${username.slice(0, 2)}***@${domain}`;
}

// ==========================================
// MAIN MODAL
// ==========================================

export default function AccountDeletionModal({
  isOpen,
  onClose,
  email,
}: AccountDeletionModalProps) {
  const titleId = useId();

  const dialogRef = useRef<HTMLDialogElement>(null);

  const requestRef = useRef<AbortController | null>(
    null,
  );

  const [step, setStep] =
    useState<ModalStep>("INTRO");

  const [otp, setOtp] = useState("");

  const [loading, setLoading] = useState(false);

  const [error, setError] = useState("");

  const [successMessage, setSuccessMessage] =
    useState("");

  const [expiresAt, setExpiresAt] = useState(0);

  const [resendAt, setResendAt] = useState(0);

  const [now, setNow] = useState(Date.now());

  const [mobileRequired, setMobileRequired] =
    useState(false);

  const expirySeconds = Math.max(
    0,
    Math.ceil((expiresAt - now) / 1000),
  );

  const resendSeconds = Math.max(
    0,
    Math.ceil((resendAt - now) / 1000),
  );

  // ==========================================
  // MODAL LIFECYCLE
  // ==========================================

  useEffect(() => {
    const dialog = dialogRef.current;

    if (!dialog) return;

    if (isOpen) {
      if (!dialog.open) {
        dialog.showModal();
      }
    } else {
      requestRef.current?.abort();
      requestRef.current = null;

      if (dialog.open) {
        dialog.close();
      }

      setStep("INTRO");
      setOtp("");
      setError("");
      setSuccessMessage("");
      setLoading(false);
      setExpiresAt(0);
      setResendAt(0);
      setMobileRequired(false);
    }
  }, [isOpen]);

  // Prevent background scrolling while the modal is open.
  useEffect(() => {
    if (!isOpen) return;

    const previousOverflow =
      document.body.style.overflow;

    document.body.style.overflow = "hidden";

    return () => {
      document.body.style.overflow =
        previousOverflow;
    };
  }, [isOpen]);

  // Update countdowns using actual timestamps.
  useEffect(() => {
    if (!isOpen || step !== "OTP") return;

    const timer = window.setInterval(() => {
      setNow(Date.now());
    }, 1000);

    return () => {
      window.clearInterval(timer);
    };
  }, [isOpen, step]);

  // Cancel pending requests when the component unmounts.
  useEffect(() => {
    return () => {
      requestRef.current?.abort();
    };
  }, []);

  // ==========================================
  // CLOSE MODAL
  // ==========================================

  const handleClose = () => {
    requestRef.current?.abort();
    requestRef.current = null;

    setLoading(false);

    onClose();
  };

  // ==========================================
  // SEND / RESEND OTP
  // ==========================================

  const handleSendOTP = async () => {
    if (
      requestRef.current ||
      loading ||
      Date.now() < resendAt
    ) {
      return;
    }

    const controller = new AbortController();

    requestRef.current = controller;

    setLoading(true);
    setError("");
    setSuccessMessage("");

    try {
      const data =
        await accountService.requestDeletionOTP(
          "EMAIL",
          controller.signal,
        );

      if (controller.signal.aborted) return;

      const currentTime = Date.now();

      setNow(currentTime);

      setExpiresAt(
        currentTime +
          data.expires_in_seconds * 1000,
      );

      setResendAt(
        currentTime +
          RESEND_COOLDOWN_SECONDS * 1000,
      );

      setMobileRequired(
        data.required_channels.includes("MOBILE"),
      );

      setOtp("");

      setSuccessMessage(
        "Verification code sent successfully.",
      );

      setStep("OTP");
    } catch (err: unknown) {
      if (controller.signal.aborted) return;

      setError(
        getAccountDeletionError(
          err,
          "Unable to send verification code.",
        ),
      );
    } finally {
      if (requestRef.current === controller) {
        requestRef.current = null;
        setLoading(false);
      }
    }
  };

  // ==========================================
  // VERIFY OTP
  // ==========================================

  const handleVerifyOTP = async (
    event: FormEvent<HTMLFormElement>,
  ) => {
    event.preventDefault();

    if (requestRef.current || loading) return;

    setError("");
    setSuccessMessage("");

    if (!/^\d{6}$/.test(otp)) {
      setError(
        "Please enter the complete six-digit OTP.",
      );

      return;
    }

    if (Date.now() >= expiresAt) {
      setError(
        "Your OTP has expired. Request a new code.",
      );

      return;
    }

    const controller = new AbortController();

    requestRef.current = controller;

    setLoading(true);

    try {
      const data =
        await accountService.verifyDeletionOTP(
          "EMAIL",
          otp,
          controller.signal,
        );

      if (controller.signal.aborted) return;

      setMobileRequired(
        data.required_channels.includes("MOBILE"),
      );

      setOtp("");
      setStep("VERIFIED");
    } catch (err: unknown) {
      if (controller.signal.aborted) return;

      setError(
        getAccountDeletionError(
          err,
          "Unable to verify the OTP.",
        ),
      );
    } finally {
      if (requestRef.current === controller) {
        requestRef.current = null;
        setLoading(false);
      }
    }
  };

  // ==========================================
  // MODAL UI
  // ==========================================

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby={titleId}
      onCancel={(event) => {
        event.preventDefault();
        handleClose();
      }}
      className="fixed inset-0 m-auto max-h-[90dvh] w-[calc(100%-24px)] max-w-[420px] overflow-y-auto rounded-2xl border border-line-default bg-white p-0 text-content-primary shadow-2xl backdrop:bg-slate-950/50 backdrop:backdrop-blur-sm"
    >
      <div className="relative p-4 sm:p-6">
        {/* Close button */}
        <button
          type="button"
          onClick={handleClose}
          aria-label="Close account deletion modal"
          className="absolute right-3 top-3 inline-flex h-8 w-8 items-center justify-center rounded-full text-content-muted transition-colors hover:bg-surface-muted hover:text-content-primary"
        >
          <X size={18} />
        </button>

        {/* ==================================
            MODAL HEADER
        ================================== */}

        <div className="mb-4 flex flex-col items-center text-center">
          <div
            className={`mb-3 flex h-12 w-12 items-center justify-center rounded-full sm:h-14 sm:w-14 ${
              step === "VERIFIED"
                ? "bg-status-success-light text-status-success"
                : "bg-status-danger-light text-status-danger"
            }`}
          >
            {step === "VERIFIED" ? (
              <CheckCircle2 size={27} />
            ) : step === "OTP" ? (
              <ShieldCheck size={27} />
            ) : (
              <Trash2 size={25} />
            )}
          </div>

          <h2
            id={titleId}
            className="text-lg font-bold text-brand-dark sm:text-xl"
          >
            {step === "INTRO"
              ? "Delete Account"
              : step === "OTP"
                ? "Verify Your Identity"
                : "Email Verified"}
          </h2>

          <p className="mt-1.5 max-w-xs text-xs leading-relaxed text-content-secondary sm:text-[13px]">
            {step === "INTRO"
              ? "For your security, verify your identity before proceeding with account deletion."
              : step === "OTP"
                ? "Enter the six-digit verification code sent to your registered email."
                : "Your email verification has been completed successfully."}
          </p>
        </div>

        {/* ==================================
            ERROR MESSAGE
        ================================== */}

        {error && (
          <div
            role="alert"
            className="mb-3 flex items-start gap-2 rounded-lg border border-red-200 bg-status-danger-light p-2.5 text-xs leading-relaxed text-status-danger"
          >
            <AlertCircle
              size={16}
              className="mt-0.5 shrink-0"
            />

            <span>{error}</span>
          </div>
        )}

        {/* ==================================
            SUCCESS MESSAGE
        ================================== */}

        {successMessage && (
          <div
            role="status"
            className="mb-3 flex items-start gap-2 rounded-lg border border-green-200 bg-status-success-light p-2.5 text-xs text-status-success"
          >
            <CheckCircle2
              size={16}
              className="shrink-0"
            />

            <span>{successMessage}</span>
          </div>
        )}

        {/* ==================================
            STEP 1: REQUEST OTP
        ================================== */}

        {step === "INTRO" && (
          <div className="space-y-3">
            <div className="flex items-start gap-3 rounded-xl border border-line-default bg-surface-page p-3">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-brand-light text-brand-primary">
                <Mail size={18} />
              </div>

              <div className="min-w-0">
                <h3 className="text-[13px] font-semibold text-brand-dark">
                  Email Verification
                </h3>

                <p className="mt-1 text-xs leading-relaxed text-content-secondary">
                  A verification code will be sent to:
                </p>

                <p className="mt-1 break-all text-xs font-semibold text-brand-primary">
                  {maskEmail(email)}
                </p>
              </div>
            </div>

            <div className="flex items-start gap-2 rounded-lg border border-amber-200 bg-status-warning-light p-2.5">
              <AlertCircle
                size={16}
                className="mt-0.5 shrink-0 text-status-warning"
              />

              <p className="text-xs leading-relaxed text-status-warning">
                This step only verifies your identity.
                Your account will not be deleted at
                this stage.
              </p>
            </div>

            <button
              type="button"
              onClick={handleSendOTP}
              disabled={loading}
              className="inline-flex min-h-10 w-full items-center justify-center gap-2 rounded-lg bg-brand-primary px-4 py-2.5 text-[13px] font-semibold text-white transition-colors hover:bg-brand-hover disabled:cursor-not-allowed disabled:opacity-60"
            >
              {loading ? (
                <>
                  <Loader2
                    size={17}
                    className="animate-spin"
                  />
                  Sending OTP...
                </>
              ) : (
                <>
                  Send Verification Code
                  <ArrowRight size={16} />
                </>
              )}
            </button>

            <button
              type="button"
              onClick={handleClose}
              className="inline-flex min-h-10 w-full items-center justify-center rounded-lg border border-line-default bg-white px-4 py-2 text-[13px] font-semibold text-content-secondary hover:bg-surface-muted"
            >
              Cancel
            </button>
          </div>
        )}

        {/* ==================================
            STEP 2: VERIFY OTP
        ================================== */}

        {step === "OTP" && (
          <form
            onSubmit={handleVerifyOTP}
            className="space-y-3"
          >
            <div className="flex items-center gap-2 rounded-lg bg-brand-light p-2.5">
              <Mail
                size={17}
                className="shrink-0 text-brand-primary"
              />

              <span className="min-w-0 break-all text-xs font-medium text-brand-dark">
                {maskEmail(email)}
              </span>
            </div>

            <div>
              <label
                htmlFor={`${titleId}-otp`}
                className="mb-2 block text-xs font-semibold text-content-secondary"
              >
                Enter Verification Code
              </label>

              {/* Single accessible input with six visual OTP cells */}
              <div className="relative">
                <input
                  id={`${titleId}-otp`}
                  type="text"
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  pattern="[0-9]{6}"
                  maxLength={6}
                  value={otp}
                  disabled={loading}
                  onChange={(event) => {
                    setOtp(
                      event.target.value
                        .replace(/\D/g, "")
                        .slice(0, 6),
                    );

                    setError("");
                  }}
                  className="peer absolute inset-0 z-10 h-full w-full cursor-text rounded-lg bg-transparent text-transparent caret-transparent outline-none"
                  aria-label="Six-digit verification code"
                />

                <div
                  aria-hidden="true"
                  className="grid grid-cols-6 gap-1.5 rounded-lg peer-focus-visible:ring-2 peer-focus-visible:ring-brand-primary peer-focus-visible:ring-offset-2 sm:gap-2"
                >
                  {Array.from(
                    { length: 6 },
                    (_, index) => (
                      <div
                        key={index}
                        className={`flex h-11 min-w-0 items-center justify-center rounded-lg border text-lg font-bold transition-colors sm:h-12 ${
                          otp[index]
                            ? "border-brand-primary bg-brand-light text-brand-dark"
                            : index === otp.length
                              ? "border-brand-primary bg-white"
                              : "border-line-default bg-surface-page text-content-muted"
                        }`}
                      >
                        {otp[index] || "–"}
                      </div>
                    ),
                  )}
                </div>
              </div>
            </div>

            {/* OTP expiration */}
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span
                className={`inline-flex items-center gap-1 text-[11px] font-medium ${
                  expirySeconds === 0
                    ? "text-status-danger"
                    : "text-content-muted"
                }`}
              >
                <Clock3 size={13} />

                {expirySeconds > 0
                  ? `Expires in ${formatTime(
                      expirySeconds,
                    )}`
                  : "OTP expired"}
              </span>

              <button
                type="button"
                onClick={handleSendOTP}
                disabled={
                  loading || resendSeconds > 0
                }
                className="text-xs font-semibold text-brand-primary hover:text-brand-hover disabled:cursor-not-allowed disabled:text-content-muted"
              >
                {resendSeconds > 0
                  ? `Resend in ${resendSeconds}s`
                  : "Resend OTP"}
              </button>
            </div>

            {/* Mobile verification availability */}
            {mobileRequired && (
              <div className="rounded-lg bg-status-warning-light p-2.5 text-xs leading-relaxed text-status-warning">
                Additional mobile verification is
                required by the server. Mobile OTP
                delivery is not currently available.
              </div>
            )}

            {/* Verify button */}
            <button
              type="submit"
              disabled={
                loading ||
                otp.length !== 6 ||
                expirySeconds === 0
              }
              className="inline-flex min-h-10 w-full items-center justify-center gap-2 rounded-lg bg-brand-primary px-4 py-2.5 text-[13px] font-semibold text-white transition-colors hover:bg-brand-hover disabled:cursor-not-allowed disabled:opacity-60"
            >
              {loading ? (
                <>
                  <Loader2
                    size={17}
                    className="animate-spin"
                  />
                  Please wait...
                </>
              ) : (
                <>
                  <ShieldCheck size={17} />
                  Verify OTP
                </>
              )}
            </button>

            <button
              type="button"
              onClick={handleClose}
              className="inline-flex min-h-10 w-full items-center justify-center rounded-lg border border-line-default bg-white px-4 py-2 text-[13px] font-semibold text-content-secondary hover:bg-surface-muted"
            >
              Cancel
            </button>
          </form>
        )}

        {/* ==================================
            STEP 3: EMAIL VERIFIED
        ================================== */}

        {step === "VERIFIED" && (
          <div className="space-y-3">
            <div className="flex items-start gap-2 rounded-xl border border-green-200 bg-status-success-light p-3">
              <CheckCircle2
                size={19}
                className="mt-0.5 shrink-0 text-status-success"
              />

              <div>
                <h3 className="text-[13px] font-semibold text-status-success">
                  Email verification successful
                </h3>

                <p className="mt-1 text-xs leading-relaxed text-status-success">
                  Your email OTP has been verified.
                </p>
              </div>
            </div>

            {mobileRequired && (
              <div className="rounded-lg border border-amber-200 bg-status-warning-light p-3 text-xs leading-relaxed text-status-warning">
                Mobile verification is still required.
                Your identity verification is not
                complete.
              </div>
            )}

            {/* Final deletion API is not available yet. */}
            <div className="rounded-lg border border-line-default bg-surface-page p-3">
              <p className="text-xs leading-relaxed text-content-secondary">
                Account deletion is not yet available.
                Your account remains active and no
                account data has been deleted.
              </p>
            </div>

            <button
              type="button"
              onClick={handleClose}
              className="inline-flex min-h-10 w-full items-center justify-center rounded-lg bg-brand-primary px-4 py-2.5 text-[13px] font-semibold text-white transition-colors hover:bg-brand-hover"
            >
              Done
            </button>
          </div>
        )}
      </div>
    </dialog>
  );
}