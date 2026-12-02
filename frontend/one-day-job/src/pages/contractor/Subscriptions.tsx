import { useCallback, useEffect, useMemo, useState, type ReactNode } from "react";
import { Link, useLocation, useSearchParams } from "react-router";
import axios from "axios";
import {
  AlertCircle,
  ArrowRight,
  BadgeCheck,
  Briefcase,
  CalendarClock,
  CalendarDays,
  Check,
  CheckCircle2,
  CreditCard,
  History,
  LifeBuoy,
  Loader2,
  RefreshCw,
  ShieldCheck,
  Star,
  Users,
  Zap,
} from "lucide-react";

import subscriptionService, {
  type EmployeeSubscription,
  type EmployerSubscription,
  type PaymentHistoryOrder,
  type PaymentOrder,
  type PostingEligibility,
  type SubscriptionPackage,
  type SubscriptionStatus,
} from "../../services/subscriptionService";
import Pagination, {
  usePagination,
} from "../../components/common/Pagination";

// ==========================================
// RAZORPAY TYPES
// ==========================================

interface RazorpayFailure {
  error?: { description?: string };
}

interface RazorpayPaymentResponse {
  razorpay_order_id: string;
  razorpay_payment_id: string;
  razorpay_signature: string;
}

interface RazorpayOptions {
  key: string;
  amount: number;
  order_id: string;
  currency: string;
  name: string;
  description?: string;
  theme?: { color?: string };
  handler: (payment: RazorpayPaymentResponse) => void;
  modal?: { ondismiss?: () => void };
}

interface RazorpayInstance {
  open: () => void;
  on: (
    event: "payment.failed",
    cb: (response: RazorpayFailure) => void,
  ) => void;
}

declare global {
  interface Window {
    Razorpay?: new (options: RazorpayOptions) => RazorpayInstance;
  }
}

// ==========================================
// TYPES
// ==========================================

type PlanType = "EMPLOYEE" | "EMPLOYER";

interface PlanSub {
  id: number;
  packageId: number;
  packageName?: string;
  startDate: string;
  expiryDate: string;
  remaining: number;
  status: SubscriptionStatus;
  isActive: boolean;

  // Employer-only credits returned by the latest subscription API.
  maxVacanciesPerJob?: number;
  featuredIncluded?: number;
  featuredUsed?: number;
  remainingFeatured?: number;
  urgentIncluded?: number;
  urgentUsed?: number;
  remainingUrgent?: number;
}

interface PlanData {
  packages: SubscriptionPackage[];
  current: PlanSub | null;
  history: PlanSub[];
  eligibility?: PostingEligibility;
}

const EMPTY_DATA: PlanData = {
  packages: [],
  current: null,
  history: [],
};

const TAB_CONFIG: Record<
  PlanType,
  {
    label: string;
    query: string;
    heading: string;
    unit: string;
    unitShort: string;
  }
> = {
  EMPLOYEE: {
    label: "Find jobs",
    query: "find-jobs",
    heading: "Plans for finding work",
    unit: "job applications",
    unitShort: "applications",
  },

  EMPLOYER: {
    label: "Post jobs",
    query: "post-jobs",
    heading: "Plans for hiring",
    unit: "job posts",
    unitShort: "posts",
  },
};

const STATUS_STYLES: Record<SubscriptionStatus, string> = {
  ACTIVE: "bg-status-success-light text-status-success ring-status-success/20",
  EXPIRED: "bg-surface-muted text-content-secondary ring-line-default",
  CANCELLED: "bg-status-danger-light text-status-danger ring-status-danger/20",
  PENDING_PAYMENT: "bg-status-warning-light text-status-warning ring-status-warning/20",
};

// Forces long unbroken strings to wrap instead of stretching the layout.
const WRAP = "[overflow-wrap:anywhere]";

// ==========================================
// HELPERS
// ==========================================

const fromEmployee = (subscription: EmployeeSubscription): PlanSub => ({
  id: subscription.id,
  packageId: subscription.package,
  packageName: subscription.package_name,
  startDate: subscription.start_date,
  expiryDate: subscription.expiry_date,
  remaining: subscription.remaining_job_applications,
  status: subscription.status,
  isActive: subscription.is_active,
});

const fromEmployer = (subscription: EmployerSubscription): PlanSub => ({
  id: subscription.id,
  packageId: subscription.package,
  packageName: subscription.package_name,
  startDate: subscription.start_date,
  expiryDate: subscription.expiry_date,
  remaining: subscription.remaining_job_posts,
  status: subscription.status,
  isActive: subscription.is_active,
  maxVacanciesPerJob: subscription.max_vacancies_per_job,
  featuredIncluded: subscription.featured_jobs_included,
  featuredUsed: subscription.featured_jobs_used,
  remainingFeatured: subscription.remaining_featured_jobs,
  urgentIncluded: subscription.urgent_jobs_included,
  urgentUsed: subscription.urgent_jobs_used,
  remainingUrgent: subscription.remaining_urgent_jobs,
});

async function fetchPlanData(type: PlanType): Promise<PlanData> {
  if (type === "EMPLOYEE") {
    const [packages, history] = await Promise.all([
      subscriptionService.getEmployeePackages(),
      subscriptionService.getEmployeeSubscriptionHistory(),
    ]);

    const mappedHistory = history.map(fromEmployee);

    return {
      packages,
      current:
        mappedHistory.find(
          (subscription) =>
            subscription.status === "ACTIVE" && subscription.isActive,
        ) ?? null,
      history: mappedHistory,
    };
  }

  const [packages, eligibility] = await Promise.all([
    subscriptionService.getEmployerPackages(),
    subscriptionService.getPostingEligibility(),
  ]);

  const mappedHistory = eligibility.subscriptions.map(fromEmployer);

  return {
    packages,
    eligibility,
    current:
      mappedHistory.find(
        (subscription) =>
          subscription.status === "ACTIVE" && subscription.isActive,
      ) ?? null,
    history: mappedHistory,
  };
}

function getErrorMessage(error: unknown, fallback: string): string {
  if (axios.isAxiosError(error)) {
    const data = error.response?.data as
      | { message?: string; detail?: string }
      | undefined;

    return data?.message || data?.detail || error.message || fallback;
  }

  if (error instanceof Error) {
    return error.message || fallback;
  }

  return fallback;
}

function formatPrice(value: string | number): string {
  const amount = Number(value);

  if (Number.isNaN(amount)) {
    return String(value);
  }

  if (amount === 0) {
    return "Free";
  }

  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0,
  }).format(amount);
}

function formatDate(value: string): string {
  if (!value) return "Not available";
  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return value;
  }

  return date.toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

function daysLeft(expiry: string): number {
  const time = new Date(expiry).getTime();

  if (Number.isNaN(time)) {
    return 0;
  }

  return Math.max(0, Math.ceil((time - Date.now()) / 86_400_000));
}

function formatValidity(days: number): string {
  if (days % 365 === 0) {
    const years = days / 365;
    return years === 1 ? "1 year" : `${years} years`;
  }

  if (days % 30 === 0) {
    const months = days / 30;
    return months === 1 ? "1 month" : `${months} months`;
  }

  return `${days} days`;
}

function formatStatus(status: SubscriptionStatus): string {
  return status
    .toLowerCase()
    .replace(/_/g, " ")
    .replace(/^\w/, (letter) => letter.toUpperCase());
}

function loadRazorpay(): Promise<boolean> {
  if (window.Razorpay) {
    return Promise.resolve(true);
  }

  return new Promise((resolve) => {
    const script = document.createElement("script");

    script.src = "https://checkout.razorpay.com/v1/checkout.js";
    script.async = true;

    script.onload = () => resolve(true);
    script.onerror = () => resolve(false);

    document.body.appendChild(script);
  });
}

// ==========================================
// SMALL UI PIECES (display only)
// ==========================================

const CARD = "rounded-xl border border-line-default bg-white shadow-ui-card";

// Title row used at the top of every section
function SectionHeader({
  icon,
  title,
  subtitle,
  right,
  id,
}: {
  icon: ReactNode;
  title: string;
  subtitle?: string;
  right?: ReactNode;
  id?: string;
}) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-2.5">
      <div className="flex min-w-0 items-center gap-2.5">
        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-orange-50 text-orange-600">
          {icon}
        </span>
        <div className="min-w-0">
          <h2
            id={id}
            className="text-section-title font-semibold leading-tight text-brand-dark"
          >
            {title}
          </h2>
          {subtitle && (
            <p className="mt-0.5 text-xs text-content-muted">{subtitle}</p>
          )}
        </div>
      </div>
      {right}
    </div>
  );
}

// Small icon + label + value tile
function InfoTile({
  icon,
  label,
  value,
  tone = "bg-orange-50 text-orange-600",
}: {
  icon: ReactNode;
  label: string;
  value: ReactNode;
  tone?: string;
}) {
  return (
    <div className="flex min-w-0 items-center gap-3 rounded-lg border border-line-default bg-surface-page px-3 py-2.5">
      <span
        className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${tone}`}
      >
        {icon}
      </span>
      <div className="min-w-0">
        <p className="truncate text-[11px] font-medium leading-tight text-content-muted">
          {label}
        </p>
        <p
          className={`mt-0.5 text-sm font-semibold leading-tight text-brand-dark ${WRAP}`}
        >
          {value}
        </p>
      </div>
    </div>
  );
}

// ==========================================
// PAGE
// ==========================================

export default function Subscriptions() {
  const { pathname } = useLocation();
  const [searchParams] = useSearchParams();

  const typeParam = searchParams.get("type");

  const tab: PlanType =
    typeParam === TAB_CONFIG.EMPLOYER.query
      ? "EMPLOYER"
      : typeParam === TAB_CONFIG.EMPLOYEE.query
        ? "EMPLOYEE"
        : pathname.startsWith("/contractor")
          ? "EMPLOYER"
          : "EMPLOYEE";

  const config = TAB_CONFIG[tab];
  const workerPlansUnavailable = tab === "EMPLOYEE";

  const [data, setData] = useState<PlanData>(EMPTY_DATA);
  const [loading, setLoading] = useState(true);
  const [reloadKey, setReloadKey] = useState(0);

  // Payment orders are still loaded in the background: the plan buttons use
  // them to block a second checkout while one is pending.
  const [orders, setOrders] = useState<PaymentHistoryOrder[]>([]);
  const [ordersLoading, setOrdersLoading] = useState(false);
  const [ordersError, setOrdersError] = useState<string | null>(null);

  const [buyingId, setBuyingId] = useState<number | null>(null);
  const [activating, setActivating] = useState(false);

  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const checkoutBusy = buyingId !== null || activating;

  const loadOrders = useCallback(async () => {
    setOrdersLoading(true);
    setOrdersError(null);

    try {
      const result = await subscriptionService.getPaymentOrders();
      setOrders(result);
    } catch (err: unknown) {
      setOrders([]);
      setOrdersError(
        getErrorMessage(err, "Unable to load payment history."),
      );
    } finally {
      setOrdersLoading(false);
    }
  }, []);

  useEffect(() => {
    let cancelled = false;

    setError(null);

    if (workerPlansUnavailable) {
      setData(EMPTY_DATA);
      setOrders([]);
      setOrdersError(null);
      setLoading(false);

      return () => {
        cancelled = true;
      };
    }

    setLoading(true);

    fetchPlanData(tab)
      .then((result) => {
        if (!cancelled) {
          setData(result);
        }
      })
      .catch((err: unknown) => {
        if (!cancelled) {
          setData(EMPTY_DATA);

          setError(
            getErrorMessage(err, "Unable to load subscription plans."),
          );
        }
      })
      .finally(() => {
        if (!cancelled) {
          setLoading(false);
        }
      });

    void loadOrders();

    return () => {
      cancelled = true;
    };
  }, [tab, reloadKey, workerPlansUnavailable, loadOrders]);

  const packages = useMemo(
    () =>
      data.packages
        .filter((plan) => plan.is_active)
        .sort((first, second) => first.display_order - second.display_order),
    [data.packages],
  );


  // The backend does not allow a second checkout while an active plan still
  // has job-post credits. Keeping the same rule in the UI avoids a failed
  // payment attempt, while the backend remains the final authority.
  const eligibility = data.eligibility;
  const purchaseBlocked = tab === "EMPLOYER" && eligibility?.summary.can_post_job === true;
  const pendingPayment = orders.some((order) => order.status === "CREATED" && order.can_retry && Date.now() - new Date(order.created_at).getTime() <= 30 * 60 * 1000);
  const isFreePlan = (pkg: SubscriptionPackage) => pkg.is_free ?? Number(pkg.price) === 0;
  const planBlockedReason = (pkg: SubscriptionPackage): string | undefined => {
    if (!eligibility) return "Posting eligibility is unavailable. Refresh before choosing a plan.";
    if (purchaseBlocked) return "Use your remaining job-post credits before choosing another plan.";
    if (isFreePlan(pkg)) {
      if (eligibility.free_plan_used === true) return "You have already used your one-time free plan.";
      if (eligibility.can_activate_free_plan !== true) return "Free-plan eligibility is unavailable.";
    } else if (ordersLoading || ordersError) {
      return "Refresh payment history before starting a paid checkout.";
    } else if (pendingPayment) {
      return "Complete or retry your pending checkout from the Payments page first.";
    }
    return undefined;
  };

  const {
    page,
    setPage,
    paginatedItems: paginatedHistory,
  } = usePagination(data.history);

  // Re-sync plans + payment orders after any payment event.
  const refreshAll = async (type: PlanType) => {
    const [plans] = await Promise.all([fetchPlanData(type), loadOrders()]);

    setData(plans);
  };

  // Opens Razorpay for a newly created order.
  const openCheckout = (
    order: PaymentOrder,
    purchaseType: PlanType,
    release: () => void,
  ) => {
    if (!window.Razorpay) {
      throw new Error(
        "Unable to open the payment window. Check your connection and try again.",
      );
    }

    const checkout = new window.Razorpay({
      key: order.razorpay_key_id,
      amount: order.amount,
      order_id: order.razorpay_order_id,
      currency: order.currency,
      name: "One Day Job Portal",
      description: order.package_name,
      theme: { color: "#FF812D" },

      handler: (payment) => {
        setActivating(true);

        void subscriptionService
          .verifyPayment(payment)
          .then(() => refreshAll(purchaseType))
          .then(() => {
            setNotice("Payment successful. Your plan is now active.");
          })
          .catch((err: unknown) => {
            setError(
              getErrorMessage(
                err,
                "Payment was received, but we could not verify it.",
              ),
            );

            void loadOrders();
          })
          .finally(() => {
            setActivating(false);
            release();
          });
      },

      modal: {
        ondismiss: () => {
          release();
          // An abandoned checkout leaves an incomplete order that can be retried.
          void loadOrders();
        },
      },
    });

    checkout.on("payment.failed", (response) => {
      setError(
        response.error?.description || "Payment failed. Please try again.",
      );

      void loadOrders();
    });

    checkout.open();
  };

  const handleBuy = async (pkg: SubscriptionPackage) => {
    if (checkoutBusy || loading || workerPlansUnavailable) return;
    const blocked = planBlockedReason(pkg);
    if (blocked) { setError(blocked); return; }

    setBuyingId(pkg.id);
    setError(null);
    setNotice(null);

    const purchaseType = tab;

    try {
      if (isFreePlan(pkg)) {
        await subscriptionService.activateFreePlan(pkg.id);

        await refreshAll(purchaseType);
        setNotice("Your free plan is now active.");

        setBuyingId(null);
        return;
      }

      const loaded = await loadRazorpay();

      if (!loaded || !window.Razorpay) {
        throw new Error(
          "Unable to open the payment window. Check your connection and try again.",
        );
      }

      const order = await subscriptionService.buyEmployerPackage(pkg.id);

      openCheckout(order, purchaseType, () => setBuyingId(null));
    } catch (err: unknown) {
      setError(getErrorMessage(err, "Unable to start the payment."));

      setBuyingId(null);
    }
  };

  const nameOf = (subscription: PlanSub) =>
    subscription.packageName ||
    data.packages.find((plan) => plan.id === subscription.packageId)
      ?.package_name ||
    "Plan";

  const activeSubs = data.history.filter(
    (sub) => sub.isActive && sub.status === "ACTIVE",
  );

  return (
    <div className="min-h-0 bg-surface-page text-body">
      <div className="mx-auto w-full min-w-0 max-w-6xl px-0 pb-10 pt-0">
        {/* HEADER */}
        <header className="ui-employer-header !bg-orange-600 !bg-none sm:px-5">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex min-w-0 items-center gap-3">
              <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-white/15 text-white">
                <CreditCard size={22} />
              </span>

              <div className="min-w-0">
                <p className="text-[11px] font-medium text-white/90">
                  Plans and billing
                </p>

                <h1 className="text-page-title font-semibold leading-tight text-white sm:text-xl">
                  Subscriptions
                </h1>

                <p className="mt-0.5 max-w-xl text-xs leading-5 text-white/90">
                  {workerPlansUnavailable
                    ? "Worker subscription plans are not currently supported."
                    : "Choose a plan to post jobs securely through Razorpay."}
                </p>
              </div>
            </div>

            <div className="grid shrink-0 grid-cols-2 gap-2 sm:flex sm:items-center">
              <Link
                to="/contractor/post-job"
                className="inline-flex h-9 items-center justify-center rounded-lg border border-line-strong bg-white px-3.5 text-xs font-semibold text-orange-600 transition hover:bg-orange-50"
              >
                Post jobs
              </Link>

              <button
                type="button"
                onClick={() => setReloadKey((key) => key + 1)}
                disabled={loading || ordersLoading || activating}
                className="inline-flex h-9 items-center justify-center gap-1.5 rounded-lg border border-white/30 bg-white/10 px-3.5 text-xs font-semibold text-white transition hover:bg-white/20 disabled:cursor-not-allowed disabled:opacity-60"
              >
                <RefreshCw
                  className={`h-3.5 w-3.5 ${
                    loading || ordersLoading ? "animate-spin" : ""
                  }`}
                />
                Refresh
              </button>
            </div>
          </div>
        </header>

        {/* ALERTS */}
        <div
          className={error || notice || activating ? "mt-3 space-y-2 px-3 sm:px-0" : ""}
          aria-live="polite"
        >
          {error && (
            <div
              role="alert"
              className="flex items-start gap-2 rounded-lg border border-status-danger/20 bg-status-danger-light px-3 py-2.5 text-xs text-status-danger"
            >
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              <span className={`min-w-0 ${WRAP}`}>{error}</span>
            </div>
          )}

          {notice && (
            <div className="flex items-start gap-2 rounded-lg border border-status-success/20 bg-status-success-light px-3 py-2.5 text-xs text-status-success">
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
              <span className={`min-w-0 ${WRAP}`}>{notice}</span>
            </div>
          )}

          {activating && (
            <div className="flex items-center gap-2 rounded-lg border border-orange-300/30 bg-orange-50 px-3 py-2.5 text-xs text-brand-dark">
              <Loader2 className="h-4 w-4 shrink-0 animate-spin" />
              <span>Confirming payment and activating your plan...</span>
            </div>
          )}
        </div>

        <div className="px-3 sm:px-0">
          {/* Backend posting eligibility across usable subscriptions. */}
          {!workerPlansUnavailable && !loading && eligibility && (
            <section
              className={`mt-4 p-4 sm:p-5 ${CARD}`}
              aria-label="Posting eligibility"
            >
              <SectionHeader
                icon={<ShieldCheck size={18} />}
                title="Posting eligibility"
                subtitle="What you can do with your current plans"
                right={
                  <span
                    className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold ${
                      eligibility.summary.can_post_job
                        ? "bg-status-success-light text-status-success"
                        : "bg-status-warning-light text-status-warning"
                    }`}
                  >
                    {eligibility.summary.can_post_job ? (
                      <CheckCircle2 size={13} />
                    ) : (
                      <AlertCircle size={13} />
                    )}
                    {eligibility.summary.can_post_job
                      ? "Posting credits available"
                      : "No usable posting credits"}
                  </span>
                }
              />

              <dl className="mt-4 grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
                <InfoTile
                  icon={<Briefcase size={17} />}
                  label="Total job credits"
                  value={eligibility.summary.jobs_remaining}
                />
                <InfoTile
                  icon={<Users size={17} />}
                  label="Max vacancies per job"
                  value={eligibility.summary.max_vacancies_per_job}
                  tone="bg-orange-50 text-orange-600"
                />
                <InfoTile
                  icon={<CalendarClock size={17} />}
                  label="Next expiry"
                  value={
                    eligibility.summary.next_expiry
                      ? formatDate(eligibility.summary.next_expiry)
                      : "Not applicable"
                  }
                  tone="bg-status-warning-light text-status-warning"
                />
                <InfoTile
                  icon={<BadgeCheck size={17} />}
                  label="Free plan"
                  value={
                    eligibility.free_plan_used === true
                      ? "Already used"
                      : eligibility.can_activate_free_plan === true
                        ? "Eligible"
                        : eligibility.can_activate_free_plan === false
                          ? "Not currently eligible"
                          : "Unknown"
                  }
                  tone="bg-status-success-light text-status-success"
                />
              </dl>

              <p className="mt-3.5 text-xs leading-5 text-content-muted">
                Featured and urgent credits must be available on the same usable subscription as the job posting credit. The server confirms final eligibility.
              </p>

              {pendingPayment && (
                <p className="mt-3 flex items-start gap-2 rounded-lg bg-status-warning-light px-3 py-2 text-xs text-status-warning">
                  <AlertCircle size={14} className="mt-0.5 shrink-0" />
                  <span>
                    A checkout is pending. Open the Payments page to retry it or check its status before purchasing another paid plan.
                  </span>
                </p>
              )}

              <Link
                to="/contractor/payments"
                className="mt-3.5 inline-flex h-9 items-center gap-2 rounded-lg border border-orange-300/30 px-3.5 text-xs font-semibold text-orange-800 transition hover:bg-orange-50"
              >
                <LifeBuoy size={14} />
                Payments, retry and refund support
                <ArrowRight size={13} />
              </Link>
            </section>
          )}

          {/* ACTIVE PLANS */}
          {!workerPlansUnavailable &&
            !loading &&
            activeSubs.map((sub) => (
              <CurrentPlanCard
                key={sub.id}
                sub={sub}
                name={nameOf(sub)}
                maxAllowed={
                  packages.find((plan) => plan.id === sub.packageId)
                    ?.max_job_posts ?? null
                }
                unit={config.unit}
              />
            ))}

          {/* PLANS */}
          <section className="mt-6" aria-labelledby="plans-heading">
            <SectionHeader
              id="plans-heading"
              icon={<Star size={18} />}
              title={config.heading}
              subtitle={
                workerPlansUnavailable
                  ? undefined
                  : "Pick the plan that fits your hiring needs"
              }
              right={
                !workerPlansUnavailable && data.current ? (
                  <span className="rounded-full bg-status-success-light px-2.5 py-1 text-[11px] font-semibold text-status-success">
                    {activeSubs.length} active plan(s)
                  </span>
                ) : undefined
              }
            />

            {workerPlansUnavailable ? (
              <div className="mt-3 flex items-start gap-2.5 rounded-lg border border-orange-300/30 bg-orange-50 px-3.5 py-3">
                <AlertCircle
                  size={16}
                  className="mt-0.5 shrink-0 text-orange-600"
                />

                <div>
                  <p className="text-[13px] font-semibold text-brand-dark">
                    Worker plans are not available yet
                  </p>

                  <p className="mt-0.5 text-xs text-content-secondary">
                    You can browse and apply for jobs without a subscription.
                  </p>
                </div>
              </div>
            ) : loading ? (
              <div className="mt-3 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {[0, 1, 2].map((item) => (
                  <div
                    key={item}
                    className="h-72 animate-pulse rounded-xl border border-line-default bg-white"
                  />
                ))}
              </div>
            ) : packages.length === 0 ? (
              <div className="mt-3 rounded-xl border border-dashed border-line-strong bg-white p-8 text-center">
                <Star size={28} className="mx-auto text-content-muted" />
                <p className="mt-2 text-[13px] font-semibold text-brand-dark">
                  No plans are available right now
                </p>

                <p className="mt-1 text-xs text-content-muted">
                  New plans will appear here once they are published.
                </p>
              </div>
            ) : (
              <div className="mt-3 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {packages.map((pkg) => (
                  <PlanCard
                    key={pkg.id}
                    pkg={pkg}
                    tab={tab}
                    unit={config.unit}
                    isCurrent={data.history.some(
                      (sub) =>
                        sub.packageId === pkg.id &&
                        sub.isActive &&
                        sub.status === "ACTIVE",
                    )}
                    busy={buyingId === pkg.id}
                    disabled={checkoutBusy || Boolean(planBlockedReason(pkg))}
                    disabledMessage={planBlockedReason(pkg)}
                    onBuy={() => void handleBuy(pkg)}
                  />
                ))}
              </div>
            )}
          </section>

          {/* PURCHASE HISTORY */}
          {!workerPlansUnavailable && !loading && (
            <section
              className={`mt-6 p-4 sm:p-5 ${CARD}`}
              aria-labelledby="history-heading"
            >
              <SectionHeader
                id="history-heading"
                icon={<History size={18} />}
                title="Purchase history"
                subtitle="Plans you have bought and their validity"
                right={
                  <span className="rounded-full bg-surface-muted px-2.5 py-1 text-xs font-medium text-content-secondary">
                    {data.history.length} record
                    {data.history.length === 1 ? "" : "s"}
                  </span>
                }
              />

              {data.history.length === 0 ? (
                <div className="mt-4 rounded-lg border border-dashed border-line-default px-4 py-8 text-center">
                  <History size={26} className="mx-auto text-content-muted" />
                  <p className="mt-2 text-sm font-semibold text-brand-dark">
                    No purchases yet
                  </p>
                  <p className="mt-1 text-xs text-content-muted">
                    You have not bought a {config.label.toLowerCase()} plan yet.
                  </p>
                </div>
              ) : (
                <>
                  {/* MOBILE: stacked cards (no horizontal scrolling) */}
                  <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:hidden">
                    {paginatedHistory.map((sub) => (
                      <article
                        key={sub.id}
                        className={`min-w-0 rounded-lg border border-l-[3px] border-line-default bg-white p-3.5 ${
                          sub.isActive && sub.status === "ACTIVE"
                            ? "border-l-status-success"
                            : "border-l-line-strong"
                        }`}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <h3
                            className={`min-w-0 flex-1 text-sm font-semibold text-brand-dark ${WRAP}`}
                          >
                            {nameOf(sub)}
                          </h3>

                          <span
                            className={`inline-flex shrink-0 whitespace-nowrap rounded-full px-2 py-0.5 text-[11px] font-semibold ring-1 ring-inset ${STATUS_STYLES[sub.status]}`}
                          >
                            {formatStatus(sub.status)}
                          </span>
                        </div>

                        <dl className="mt-3 grid grid-cols-1 gap-y-2.5 border-t border-surface-muted pt-3 text-xs">
                          <div className="min-w-0">
                            <dt className="text-[11px] font-semibold uppercase tracking-wide text-content-muted">
                              Validity
                            </dt>
                            <dd className="mt-0.5 flex items-start gap-1.5 text-content-secondary">
                              <CalendarDays
                                size={14}
                                className="mt-0.5 shrink-0 text-orange-600"
                              />
                              <span className="min-w-0">
                                {formatDate(sub.startDate)} –{" "}
                                {formatDate(sub.expiryDate)}
                              </span>
                            </dd>
                          </div>

                          <div className="min-w-0">
                            <dt className="text-[11px] font-semibold uppercase tracking-wide text-content-muted">
                              Remaining
                            </dt>
                            <dd className="mt-0.5 font-semibold text-content-primary">
                              {sub.remaining} {config.unitShort} left
                            </dd>
                          </div>
                        </dl>
                      </article>
                    ))}
                  </div>

                  {/* DESKTOP / TABLET: table */}
                  <div className="mt-4 hidden overflow-x-auto rounded-lg border border-line-default lg:block">
                    <table className="w-full min-w-[580px] border-collapse text-left">
                      <thead>
                        <tr className="border-b border-line-default bg-surface-page">
                          <th className="px-4 py-3 text-[11px] font-semibold uppercase tracking-wide text-content-muted">
                            Plan
                          </th>
                          <th className="px-4 py-3 text-[11px] font-semibold uppercase tracking-wide text-content-muted">
                            Validity
                          </th>
                          <th className="px-4 py-3 text-[11px] font-semibold uppercase tracking-wide text-content-muted">
                            Remaining
                          </th>
                          <th className="px-4 py-3 text-right text-[11px] font-semibold uppercase tracking-wide text-content-muted">
                            Status
                          </th>
                        </tr>
                      </thead>

                      <tbody>
                        {paginatedHistory.map((sub) => (
                          <tr
                            key={sub.id}
                            className="border-b border-surface-muted transition-colors last:border-b-0 hover:bg-surface-page"
                          >
                            <td className="px-4 py-3 text-xs font-semibold text-brand-dark">
                              <div className="flex items-center gap-2">
                                {sub.isActive && (
                                  <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-status-success" />
                                )}
                                <span className={WRAP}>{nameOf(sub)}</span>
                              </div>
                            </td>

                            <td className="whitespace-nowrap px-4 py-3 text-xs text-content-secondary">
                              {formatDate(sub.startDate)} –{" "}
                              {formatDate(sub.expiryDate)}
                            </td>

                            <td className="whitespace-nowrap px-4 py-3 text-xs font-medium text-content-secondary">
                              {sub.remaining} {config.unitShort} left
                            </td>

                            <td className="px-4 py-3 text-right">
                              <span
                                className={`inline-flex min-w-[4.5rem] justify-center rounded-full px-2 py-0.5 text-[11px] font-semibold ring-1 ring-inset ${STATUS_STYLES[sub.status]}`}
                              >
                                {formatStatus(sub.status)}
                              </span>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </>
              )}

              {data.history.length > 0 && (
                <Pagination
                  page={page}
                  totalItems={data.history.length}
                  onPageChange={setPage}
                  className="mt-4"
                />
              )}
            </section>
          )}
        </div>
      </div>
    </div>
  );
}

// ==========================================
// ACTIVE PLAN CARD
// ==========================================

function CreditMeter({
  icon,
  label,
  left,
  total,
}: {
  icon: ReactNode;
  label: string;
  left: number;
  total: number;
}) {
  const percent = total > 0 ? Math.min(100, Math.round((left / total) * 100)) : 0;

  return (
    <div className="rounded-lg border border-white/15 bg-white/10 p-3">
      <div className="flex items-center justify-between gap-2">
        <p className="flex items-center gap-1.5 text-[11px] font-medium text-white/90">
          {icon}
          {label}
        </p>
        <p className="text-[11px] text-white/85">
          {left} of {total} left
        </p>
      </div>

      <div
        className="mt-2 h-1.5 overflow-hidden rounded-full bg-white/20"
        role="progressbar"
        aria-valuenow={percent}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-label={`${label} remaining`}
      >
        <div
          className="h-full rounded-full bg-orange-300"
          style={{ width: `${percent}%` }}
        />
      </div>
    </div>
  );
}

function CurrentPlanCard({
  sub,
  name,
  maxAllowed,
  unit,
}: {
  sub: PlanSub;
  name: string;
  maxAllowed: number | null;
  unit: string;
}) {
  const days = daysLeft(sub.expiryDate);
  const expiringSoon = days <= 7;

  const percent =
    maxAllowed && maxAllowed > 0
      ? Math.min(100, Math.round((sub.remaining / maxAllowed) * 100))
      : null;

  const hasExtras =
    sub.featuredIncluded !== undefined || sub.urgentIncluded !== undefined;

  return (
    <section
      aria-label="Your active subscription plan"
      className="mt-4 overflow-hidden rounded-xl bg-linear-to-r from-orange-800 to-orange-600 text-white shadow-ui-card"
    >
      <div className="grid gap-4 p-4 sm:p-5 md:grid-cols-[1.35fr_1fr] md:items-center">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1 rounded-full bg-emerald-400/20 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-100 ring-1 ring-inset ring-emerald-300/30">
              <CheckCircle2 size={12} />
              Active plan
            </span>

            <span className="text-[11px] text-white/85">
              Started {formatDate(sub.startDate)}
            </span>
          </div>

          <h2
            className={`mt-2 text-page-title font-semibold leading-tight sm:text-xl ${WRAP}`}
          >
            {name}
          </h2>

          <div className="mt-2.5 flex flex-wrap items-center gap-2 text-xs text-white/90">
            <span className="inline-flex items-center gap-1.5">
              <CalendarClock className="h-3.5 w-3.5" />
              Valid until {formatDate(sub.expiryDate)}
            </span>

            <span
              className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                expiringSoon
                  ? "bg-status-warning-light text-status-warning"
                  : "bg-white/15 text-white"
              }`}
            >
              {days === 0
                ? "Expires today"
                : `${days} day${days === 1 ? "" : "s"} left`}
            </span>
          </div>
        </div>

        <div className="min-w-0 rounded-lg border border-white/15 bg-white/10 p-3.5">
          <p className="text-[11px] font-medium text-white/85">
            Available balance
          </p>

          <div className="mt-1 flex items-end gap-2">
            <p className="text-3xl font-semibold leading-none tabular-nums">
              {sub.remaining}
            </p>

            <p className="pb-0.5 text-xs text-white/90">{unit} remaining</p>
          </div>

          {percent !== null && (
            <div className="mt-3">
              <div className="mb-1 flex justify-between text-[11px] text-white/90">
                <span>Usage available</span>
                <span>{percent}% left</span>
              </div>

              <div
                className="h-1.5 overflow-hidden rounded-full bg-white/20"
                role="progressbar"
                aria-valuenow={percent}
                aria-valuemin={0}
                aria-valuemax={100}
                aria-label={`${unit} remaining`}
              >
                <div
                  className="h-full rounded-full bg-orange-300"
                  style={{ width: `${percent}%` }}
                />
              </div>
            </div>
          )}
        </div>

        {hasExtras && (
          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 md:col-span-2">
            <CreditMeter
              icon={<Star size={12} />}
              label="Featured credits"
              left={sub.remainingFeatured ?? 0}
              total={sub.featuredIncluded ?? 0}
            />

            <CreditMeter
              icon={<Zap size={12} />}
              label="Urgent credits"
              left={sub.remainingUrgent ?? 0}
              total={sub.urgentIncluded ?? 0}
            />
          </div>
        )}
      </div>
    </section>
  );
}

// ==========================================
// PLAN CARD
// ==========================================

function PlanCard({
  pkg,
  tab,
  unit,
  isCurrent,
  busy,
  disabled,
  disabledMessage,
  onBuy,
}: {
  pkg: SubscriptionPackage;
  tab: PlanType;
  unit: string;
  isCurrent: boolean;
  busy: boolean;
  disabled: boolean;
  disabledMessage?: string;
  onBuy: () => void;
}) {
  const limit =
    tab === "EMPLOYEE" ? pkg.max_job_applications : pkg.max_job_posts;

  const free = pkg.is_free ?? Number(pkg.price) === 0;

  const features = [
    limit === null ? `Unlimited ${unit}` : `${limit} ${unit}`,
    ...(tab === "EMPLOYER" && pkg.max_vacancies_per_job !== undefined
      ? [`Up to ${pkg.max_vacancies_per_job} vacancies per job`]
      : []),
    ...(tab === "EMPLOYER" && (pkg.featured_jobs_included ?? 0) > 0
      ? [`${pkg.featured_jobs_included} featured job credits`]
      : []),
    ...(tab === "EMPLOYER" && (pkg.urgent_jobs_included ?? 0) > 0
      ? [`${pkg.urgent_jobs_included} urgent job credits`]
      : []),
  ];

  return (
    <article
      className={`relative flex min-w-0 flex-col overflow-hidden rounded-xl border bg-white transition ${
        isCurrent
          ? "border-orange-600 shadow-ui-card ring-2 ring-orange-600/15"
          : "border-line-default hover:border-orange-300 hover:shadow-ui-card"
      }`}
    >
      {/* header strip */}
      <div
        className={`flex items-start justify-between gap-3 px-4 pb-3 pt-4 ${
          isCurrent ? "bg-orange-50" : "bg-surface-page"
        }`}
      >
        <h3
          className={`min-w-0 text-card-title font-semibold text-brand-dark sm:text-[15px] ${WRAP}`}
        >
          {pkg.package_name}
        </h3>

        {isCurrent ? (
          <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-status-success-light px-2 py-0.5 text-[11px] font-semibold text-status-success">
            <CheckCircle2 size={11} />
            Active
          </span>
        ) : free ? (
          <span className="shrink-0 rounded-full bg-orange-50 px-2 py-0.5 text-[11px] font-semibold text-orange-800">
            One-time free
          </span>
        ) : null}
      </div>

      <div className="flex flex-1 flex-col px-4 pb-4 pt-3">
        {/* price */}
        <div className="flex flex-wrap items-end justify-between gap-x-3 gap-y-1">
          <p className="text-3xl font-bold leading-none tracking-tight text-brand-dark">
            {formatPrice(pkg.price)}
          </p>

          <span className="inline-flex items-center gap-1.5 rounded-full bg-surface-muted px-2.5 py-1 text-[11px] font-medium text-content-secondary">
            <CalendarDays size={12} className="text-orange-600" />
            {formatValidity(pkg.validity_days)}
          </span>
        </div>

        {pkg.description && (
          <p className={`mt-2.5 text-xs leading-5 text-content-muted ${WRAP}`}>
            {pkg.description}
          </p>
        )}

        <div className="my-3.5 border-t border-line-default" />

        {/* features */}
        <ul className="flex-1 space-y-2">
          {features.map((feature) => (
            <li
              key={feature}
              className="flex items-start gap-2.5 text-xs text-content-secondary"
            >
              <span className="mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-orange-50 text-orange-600">
                <Check className="h-3 w-3" strokeWidth={3} />
              </span>
              <span className="min-w-0">{feature}</span>
            </li>
          ))}
        </ul>

        <button
          type="button"
          onClick={onBuy}
          disabled={disabled}
          className={`mt-5 inline-flex min-h-10 w-full items-center justify-center gap-2 rounded-lg px-4 py-2 text-body font-semibold transition ${
            isCurrent
              ? "border border-orange-600 bg-orange-50 text-orange-800 hover:bg-orange-600 hover:text-white"
              : "bg-orange-600 text-white hover:bg-orange-800"
          } disabled:cursor-not-allowed disabled:opacity-60`}
        >
          {busy ? (
            <>
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
              Processing...
            </>
          ) : disabledMessage ? (
            "Unavailable"
          ) : free ? (
            "Activate free plan"
          ) : isCurrent ? (
            "Renew plan"
          ) : (
            "Choose plan"
          )}
        </button>

        {disabledMessage && (
          <p className="mt-2 text-center text-[11px] leading-4 text-content-muted">
            {disabledMessage}
          </p>
        )}
      </div>
    </article>
  );
}