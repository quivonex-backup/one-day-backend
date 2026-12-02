import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router";

import {
  AlertCircle,
  ChevronRight,
  CircleHelp,
  FileText,
  KeyRound,
  Loader2,
  LockKeyhole,
  Settings2,
  ShieldCheck,
  Trash2,
  X,
} from "lucide-react";

import AccountDeletionModal from "../../components/common/AccountDeletionModal";

import useAuth from "../../hooks/useAuth";

import accountService, {
  getAccountDeletionError,
} from "../../services/accountService";

import authService from "../../services/authService";

// ==========================================
// SETTINGS PAGE
// ==========================================

export default function Settings() {
  const navigate = useNavigate();

  const { email, authenticated } = useAuth();

  const [deactivationOpen, setDeactivationOpen] =
    useState(false);

  const [deletionOpen, setDeletionOpen] =
    useState(false);

  const [deactivating, setDeactivating] =
    useState(false);

  const [actionError, setActionError] =
    useState("");

  // ==========================================
  // MODAL HANDLING
  // ==========================================

  useEffect(() => {
    if (!deactivationOpen) return;

    const previousOverflow =
      document.body.style.overflow;

    document.body.style.overflow = "hidden";

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !deactivating) {
        setDeactivationOpen(false);
        setActionError("");
      }
    };

    window.addEventListener("keydown", handleKeyDown);

    return () => {
      document.body.style.overflow = previousOverflow;

      window.removeEventListener(
        "keydown",
        handleKeyDown,
      );
    };
  }, [deactivationOpen, deactivating]);

  if (!authenticated) {
    return null;
  }

  // ==========================================
  // CLOSE DEACTIVATION MODAL
  // ==========================================

  const closeDeactivationModal = () => {
    if (deactivating) return;

    setDeactivationOpen(false);
    setActionError("");
  };

  // ==========================================
  // DEACTIVATE ACCOUNT
  // ==========================================

  const deactivateAccount = async () => {
    if (deactivating) return;

    setDeactivating(true);
    setActionError("");

    try {
      await accountService.deactivateAccount();

      await authService.logout();

      navigate("/login", { replace: true });
    } catch (error) {
      setActionError(
        getAccountDeletionError(
          error,
          "Unable to deactivate your account.",
        ),
      );
    } finally {
      setDeactivating(false);
    }
  };

  // ==========================================
  // COMMON STYLES
  // ==========================================

  const settingsRow =
    "group flex w-full items-center gap-3 px-4 py-4 text-left transition-all duration-200 hover:bg-surface-page focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-brand-primary sm:gap-4 sm:px-5 sm:py-5";

  const iconContainer =
    "flex h-10 w-10 shrink-0 items-center justify-center rounded-xl transition-transform duration-200 group-hover:scale-105 sm:h-11 sm:w-11";

  const arrowStyle =
    "shrink-0 text-content-muted transition-all duration-200 group-hover:translate-x-1 group-hover:text-brand-primary";

  // ==========================================
  // PAGE UI
  // ==========================================

  return (
    <main className="min-h-[70vh] bg-surface-page px-3 py-5 sm:px-6 sm:py-7 lg:px-8 lg:py-9">
      <div className="mx-auto max-w-4xl">

        {/* Page Header */}

        <div className="mb-5 flex items-center gap-3 sm:mb-7">

          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-brand-primary text-white shadow-sm sm:h-12 sm:w-12">
            <Settings2 size={23} />
          </div>

          <div className="min-w-0">

            <h1 className="text-xl font-bold tracking-tight text-brand-dark sm:text-2xl">
              Settings
            </h1>

            <p className="mt-0.5 text-xs leading-relaxed text-content-muted sm:text-sm">
              Manage your account preferences and security.
            </p>

          </div>
        </div>

        {/* Account Settings Card */}

        <section
          aria-labelledby="manage-account-title"
          className="overflow-hidden rounded-xl border border-line-default bg-white shadow-ui-card sm:rounded-2xl"
        >

          {/* Section Header */}

          <div className="flex items-center gap-2.5 border-b border-line-default bg-brand-light/40 px-4 py-3.5 sm:px-5 sm:py-4">

            <ShieldCheck
              size={20}
              className="shrink-0 text-brand-primary"
            />

            <div>

              <h2
                id="manage-account-title"
                className="text-sm font-semibold text-brand-dark sm:text-base"
              >
                Account & Security
              </h2>

              <p className="mt-0.5 text-[11px] text-content-muted sm:text-xs">
                Manage your password and account status.
              </p>

            </div>
          </div>

          {/* Settings Options */}

          <div className="divide-y divide-line-default">

            {/* ==================================
                CHANGE PASSWORD
            ================================== */}

            <button
              type="button"
              onClick={() => navigate("/forgot-password")}
              className={settingsRow}
            >

              <span
                className={`${iconContainer} bg-brand-light text-brand-primary`}
              >
                <KeyRound size={20} />
              </span>

              <div className="min-w-0 flex-1">

                <h3 className="text-[13px] font-semibold text-brand-dark transition-colors group-hover:text-brand-primary sm:text-sm">
                  Change password
                </h3>

                <p className="mt-1 text-xs leading-relaxed text-content-secondary sm:text-[13px]">
                  Keep your account secure with a strong password.
                </p>

              </div>

              <ChevronRight
                size={19}
                className={arrowStyle}
              />

            </button>

            {/* ==================================
                DEACTIVATE ACCOUNT
            ================================== */}

            <button
              type="button"
              onClick={() => {
                setActionError("");
                setDeactivationOpen(true);
              }}
              className={settingsRow}
            >

              <span
                className={`${iconContainer} bg-employer-light text-employer-dark`}
              >
                <LockKeyhole size={20} />
              </span>

              <div className="min-w-0 flex-1">

                <h3 className="text-[13px] font-semibold text-brand-dark transition-colors group-hover:text-employer-dark sm:text-sm">
                  Deactivate account
                </h3>

                <p className="mt-1 text-xs leading-relaxed text-content-secondary sm:text-[13px]">
                  Temporarily disable your account and reactivate it later.
                </p>

              </div>

              <ChevronRight
                size={19}
                className="shrink-0 text-content-muted transition-all duration-200 group-hover:translate-x-1 group-hover:text-employer-dark"
              />

            </button>

            {/* ==================================
                DELETE ACCOUNT
            ================================== */}

            <button
              type="button"
              onClick={() => setDeletionOpen(true)}
              className={settingsRow}
            >

              <span
                className={`${iconContainer} bg-status-danger-light text-status-danger`}
              >
                <Trash2 size={19} />
              </span>

              <div className="min-w-0 flex-1">

                <h3 className="text-[13px] font-semibold text-brand-dark transition-colors group-hover:text-status-danger sm:text-sm">
                  Delete account
                </h3>

                <p className="mt-1 text-xs leading-relaxed text-content-secondary sm:text-[13px]">
                  Request account removal through secure email verification.
                </p>

              </div>

              <ChevronRight
                size={19}
                className="shrink-0 text-content-muted transition-all duration-200 group-hover:translate-x-1 group-hover:text-status-danger"
              />

            </button>

          </div>

        </section>

        {/* Support & Legal */}

        <section
          aria-labelledby="support-legal-title"
          className="mt-4 overflow-hidden rounded-xl border border-line-default bg-white shadow-ui-card sm:mt-5 sm:rounded-2xl"
        >
          <div className="border-b border-line-default px-4 py-3.5 sm:px-5 sm:py-4">
            <h2
              id="support-legal-title"
              className="text-sm font-semibold text-brand-dark sm:text-base"
            >
              Support &amp; Legal
            </h2>
          </div>

          <div className="divide-y divide-line-default">
            <Link
              to="/faqs"
              className={`${settingsRow} no-underline`}
            >
              <span className={`${iconContainer} bg-brand-light text-brand-primary`}>
                <CircleHelp size={20} />
              </span>
              <div className="min-w-0 flex-1">
                <h3 className="text-[13px] font-semibold text-brand-dark sm:text-sm">FAQs</h3>
                <p className="mt-1 text-xs leading-relaxed text-content-secondary sm:text-[13px]">
                  Answers to common account and job questions.
                </p>
              </div>
              <ChevronRight size={19} className={arrowStyle} />
            </Link>

            <Link
              to="/privacy"
              className={`${settingsRow} no-underline`}
            >
              <span className={`${iconContainer} bg-status-success-light text-status-success`}>
                <ShieldCheck size={20} />
              </span>
              <div className="min-w-0 flex-1">
                <h3 className="text-[13px] font-semibold text-brand-dark sm:text-sm">Privacy Policy</h3>
                <p className="mt-1 text-xs leading-relaxed text-content-secondary sm:text-[13px]">
                  Learn how your account information is used and protected.
                </p>
              </div>
              <ChevronRight size={19} className={arrowStyle} />
            </Link>

            <Link
              to="/terms"
              className={`${settingsRow} no-underline`}
            >
              <span className={`${iconContainer} bg-surface-muted text-content-secondary`}>
                <FileText size={20} />
              </span>
              <div className="min-w-0 flex-1">
                <h3 className="text-[13px] font-semibold text-brand-dark sm:text-sm">Terms &amp; Conditions</h3>
                <p className="mt-1 text-xs leading-relaxed text-content-secondary sm:text-[13px]">
                  Review the rules and responsibilities for using this platform.
                </p>
              </div>
              <ChevronRight size={19} className={arrowStyle} />
            </Link>
          </div>
        </section>

        {/* Security Note */}

        <div className="mt-4 flex items-center justify-center gap-1.5 px-2 sm:mt-5">

          <ShieldCheck
            size={15}
            className="shrink-0 text-status-success"
          />

          <p className="text-center text-[11px] leading-relaxed text-content-muted sm:text-xs">
            Your account security and privacy matter to us.
          </p>

        </div>

      </div>

      {/* ==========================================
          DEACTIVATION CONFIRMATION MODAL
      ========================================== */}

      {deactivationOpen && (
        <div
          className="fixed inset-0 z-[100] flex items-center justify-center bg-brand-dark/60 p-3 backdrop-blur-[2px] sm:p-4"
          role="presentation"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) {
              closeDeactivationModal();
            }
          }}
        >

          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="deactivate-title"
            aria-describedby="deactivate-description"
            className="relative max-h-[90dvh] w-full max-w-[400px] overflow-y-auto rounded-2xl border border-line-default bg-white shadow-2xl"
          >

            {/* Close Button */}

            <button
              type="button"
              disabled={deactivating}
              onClick={closeDeactivationModal}
              aria-label="Close confirmation"
              className="absolute right-3 top-3 flex h-8 w-8 items-center justify-center rounded-full text-content-muted transition hover:bg-surface-muted hover:text-brand-dark disabled:cursor-not-allowed disabled:opacity-50"
            >
              <X size={18} />
            </button>

            <div className="p-5 sm:p-6">

              {/* Modal Header */}

              <div className="flex flex-col items-center text-center">

                <div className="mb-3 flex h-14 w-14 items-center justify-center rounded-full bg-employer-light text-employer-dark">
                  <LockKeyhole size={25} />
                </div>

                <h2
                  id="deactivate-title"
                  className="text-lg font-bold text-brand-dark"
                >
                  Deactivate your account?
                </h2>

                <p
                  id="deactivate-description"
                  className="mt-2 text-xs leading-relaxed text-content-secondary sm:text-sm"
                >
                  Your account will be temporarily disabled.
                  You can reactivate it by signing in again.
                </p>

              </div>

              {/* Information Box */}

              <div className="mt-4 flex items-start gap-2.5 rounded-xl border border-employer-border bg-employer-light/60 p-3">

                <AlertCircle
                  size={17}
                  className="mt-0.5 shrink-0 text-employer-dark"
                />

                <p className="text-xs leading-relaxed text-content-secondary">
                  Deactivating your account will sign you out
                  of One Day Job.
                </p>

              </div>

              {/* Error Message */}

              {actionError && (
                <div
                  role="alert"
                  className="mt-3 flex items-start gap-2 rounded-lg border border-status-danger/20 bg-status-danger-light p-3 text-xs leading-relaxed text-status-danger"
                >

                  <AlertCircle
                    size={16}
                    className="mt-0.5 shrink-0"
                  />

                  <span className="min-w-0 break-words">
                    {actionError}
                  </span>

                </div>
              )}

              {/* Modal Buttons */}

              <div className="mt-5 grid grid-cols-2 gap-2.5">

                <button
                  type="button"
                  autoFocus
                  disabled={deactivating}
                  onClick={closeDeactivationModal}
                  className="min-h-10 rounded-lg border border-line-default bg-white px-3 py-2.5 text-xs font-semibold text-content-secondary transition hover:border-brand-primary/30 hover:bg-surface-page focus-visible:outline-2 focus-visible:outline-brand-primary disabled:opacity-50 sm:text-sm"
                >
                  Cancel
                </button>

                <button
                  type="button"
                  disabled={deactivating}
                  onClick={() => void deactivateAccount()}
                  className="inline-flex min-h-10 items-center justify-center gap-1.5 rounded-lg bg-employer-primary px-3 py-2.5 text-xs font-semibold text-content-primary transition hover:bg-employer-hover focus-visible:outline-2 focus-visible:outline-employer-dark disabled:cursor-not-allowed disabled:opacity-60 sm:text-sm"
                >

                  {deactivating ? (
                    <>
                      <Loader2
                        size={15}
                        className="animate-spin"
                      />
                      Please wait...
                    </>
                  ) : (
                    "Deactivate"
                  )}

                </button>

              </div>

            </div>

          </div>

        </div>
      )}

      {/* ==========================================
          ACCOUNT DELETION MODAL
      ========================================== */}

      <AccountDeletionModal
        isOpen={deletionOpen}
        onClose={() => setDeletionOpen(false)}
        email={email}
      />

    </main>
  );
}