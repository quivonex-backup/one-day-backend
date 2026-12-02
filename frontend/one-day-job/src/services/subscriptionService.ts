import api from "./api";

// ==========================================
// COMMON TYPES
// ==========================================

export interface ApiResponse<T> {
  success: boolean;
  message?: string;
  count?: number;
  data: T;
}

export type PackageType = "EMPLOYEE" | "EMPLOYER";

export type SubscriptionStatus =
  | "ACTIVE"
  | "EXPIRED"
  | "CANCELLED"
  | "PENDING_PAYMENT";

export type PaymentOrderStatus =
  | "CREATED"
  | "PAID"
  | "FAILED";

export interface SubscriptionPackage {
  id: number;
  package_name: string;
  package_type: PackageType;
  description: string;
  price: string | number;
  validity_days: number;
  is_free?: boolean;

  max_job_applications: number | null;
  max_job_posts: number | null;
  max_vacancies_per_job?: number | null;

  featured_jobs_included?: number;
  urgent_jobs_included?: number;

  display_order: number;
  is_active: boolean;
  created_at?: string;
  updated_at?: string;
}

/*
  This is used while opening Razorpay.
  `amount` is in paise, as Razorpay requires.
*/
export interface PaymentOrder {
  package_id: number;
  package_name: string;
  amount: number;
  currency: string;
  razorpay_order_id: string;
  razorpay_key_id: string;
}

/*
  Latest backend endpoint:
  POST /subscriptions/payment/my-orders/
*/
export interface PaymentHistoryOrder {
  id: number;
  razorpay_order_id: string;
  razorpay_payment_id: string;
  amount_paise: number;
  currency: string;
  status: PaymentOrderStatus;
  status_reason: string;
  plan_name: string;
  subscription: number;
  can_retry: boolean;
  created_at: string;
  updated_at: string;
}

// ==========================================
// BACKEND RESPONSE TYPES
// ==========================================

interface BackendPlan {
  id: number;
  name: string;
  description: string;
  price: string | number;
  is_free: boolean;
  validity_days: number;
  job_post_limit: number;
  max_vacancies_per_job: number;
  featured_jobs_included: number;
  urgent_jobs_included: number;
}

interface BackendSubscription {
  id: number;
  plan: number;
  plan_name: string;
  price_paid: string | number;
  validity_days: number;

  job_post_limit: number;
  jobs_used: number;
  jobs_remaining: number;
  max_vacancies_per_job: number;

  featured_jobs_included: number;
  featured_used: number;

  urgent_jobs_included: number;
  urgent_used: number;

  status: "ACTIVE" | "PENDING_PAYMENT" | "CANCELLED";
  source?: string;
  is_currently_active: boolean;

  starts_at: string | null;
  ends_at: string | null;
  created_at: string;
}

interface BackendPaymentOrder {
  razorpay_order_id: string;
  razorpay_key_id: string;
  amount_paise: number;
  currency: string;
  plan_name: string;
  subscription_id: number;
}

interface RazorpayPayment {
  razorpay_order_id: string;
  razorpay_payment_id: string;
  razorpay_signature: string;
}

export interface EmployeeSubscription {
  id: number;
  employee?: number;
  package: number;
  payment?: number;

  package_name?: string;
  package_type?: PackageType;
  price?: string | number;
  validity_days?: number;

  start_date: string;
  expiry_date: string;
  remaining_job_applications: number;
  status: SubscriptionStatus;
  is_active: boolean;

  created_at?: string;
  updated_at?: string;
}

export interface EmployerSubscription {
  id: number;
  employer?: number;
  package: number;
  payment?: number;

  package_name?: string;
  package_type?: PackageType;
  price?: string | number;
  validity_days?: number;

  start_date: string;
  expiry_date: string;

  remaining_job_posts: number;
  max_vacancies_per_job: number;

  featured_jobs_included: number;
  featured_jobs_used: number;
  remaining_featured_jobs: number;

  urgent_jobs_included: number;
  urgent_jobs_used: number;
  remaining_urgent_jobs: number;

  status: SubscriptionStatus;
  is_active: boolean;
  source?: string;

  created_at?: string;
  updated_at?: string;
}

export interface PostingSummary {
  can_post_job: boolean;
  jobs_remaining: number;
  max_vacancies_per_job: number;
  next_expiry: string | null;
}

export interface PostingEligibility {
  summary: PostingSummary;
  subscriptions: EmployerSubscription[];
  free_plan_used: boolean | null;
  can_activate_free_plan: boolean | null;
}

export type PaymentSupportType = "PAYMENT_FAILED" | "REFUND_REQUEST" | "OTHER";
export type PaymentSupportStatus = "OPEN" | "IN_REVIEW" | "RESOLVED" | "REJECTED";

export interface PaymentSupportTicket {
  id: number;
  payment_order: number;
  razorpay_order_id: string;
  payment_status: PaymentOrderStatus;
  ticket_type: PaymentSupportType;
  description: string;
  status: PaymentSupportStatus;
  admin_note: string;
  reviewed_by: number | null;
  created_at: string;
  updated_at: string;
}

export interface CreatePaymentSupportPayload {
  payment_order_id: number;
  ticket_type: PaymentSupportType;
  description: string;
}

// ==========================================
// RESPONSE HELPER
// ==========================================

function readResponse<T>(
  response: ApiResponse<T>,
  fallbackMessage: string,
): T {
  if (!response.success) {
    throw new Error(response.message || fallbackMessage);
  }

  return response.data;
}

function mapPlan(
  plan: BackendPlan,
  displayOrder: number,
): SubscriptionPackage {
  return {
    id: plan.id,
    package_name: plan.name,
    package_type: "EMPLOYER",
    description: plan.description,
    price: plan.price,
    validity_days: plan.validity_days,
    is_free: plan.is_free,

    max_job_applications: null,
    max_job_posts: plan.job_post_limit,
    max_vacancies_per_job:
      plan.max_vacancies_per_job,

    featured_jobs_included:
      plan.featured_jobs_included,

    urgent_jobs_included:
      plan.urgent_jobs_included,

    display_order: displayOrder,
    is_active: true,
  };
}

function mapSubscription(
  subscription: BackendSubscription,
): EmployerSubscription {
  const startDate =
    subscription.starts_at ?? subscription.created_at;

  const expiryDate =
    subscription.ends_at ?? startDate;

  const status: SubscriptionStatus =
    subscription.status === "ACTIVE" &&
    !subscription.is_currently_active
      ? "EXPIRED"
      : subscription.status;

  const featuredIncluded = Number(
    subscription.featured_jobs_included || 0,
  );

  const featuredUsed = Number(
    subscription.featured_used || 0,
  );

  const urgentIncluded = Number(
    subscription.urgent_jobs_included || 0,
  );

  const urgentUsed = Number(
    subscription.urgent_used || 0,
  );

  return {
    id: subscription.id,
    package: subscription.plan,
    package_name: subscription.plan_name,
    package_type: "EMPLOYER",
    price: subscription.price_paid,
    validity_days: subscription.validity_days,

    start_date: startDate,
    expiry_date: expiryDate,

    remaining_job_posts: subscription.jobs_remaining,
    max_vacancies_per_job:
      subscription.max_vacancies_per_job,

    featured_jobs_included: featuredIncluded,
    featured_jobs_used: featuredUsed,
    remaining_featured_jobs: Math.max(
      0,
      featuredIncluded - featuredUsed,
    ),

    urgent_jobs_included: urgentIncluded,
    urgent_jobs_used: urgentUsed,
    remaining_urgent_jobs: Math.max(
      0,
      urgentIncluded - urgentUsed,
    ),

    status,
    is_active: subscription.is_currently_active,
    source: subscription.source,
  };
}

function mapPaymentOrder(
  order: BackendPaymentOrder,
): PaymentOrder {
  return {
    package_id: order.subscription_id,
    package_name: order.plan_name,
    amount: order.amount_paise,
    currency: order.currency,
    razorpay_order_id: order.razorpay_order_id,
    razorpay_key_id: order.razorpay_key_id,
  };
}

// ==========================================
// SUBSCRIPTION SERVICE
// ==========================================

const subscriptionService = {
  async getEmployeePackages(): Promise<
    SubscriptionPackage[]
  > {
    throw new Error(
      "Worker subscription plans are not available in the current backend.",
    );
  },

  async buyEmployeePackage(
    _packageId: number,
  ): Promise<PaymentOrder> {
    throw new Error(
      "Worker subscription plans are not available.",
    );
  },

  async getCurrentEmployeeSubscription(): Promise<
    EmployeeSubscription | null
  > {
    return null;
  },

  async getEmployeeSubscriptionHistory(): Promise<
    EmployeeSubscription[]
  > {
    throw new Error(
      "Worker subscription history is not available in the current backend.",
    );
  },

  // GET EMPLOYER PLANS
  async getEmployerPackages(): Promise<
    SubscriptionPackage[]
  > {
    const response = await api.post<
      ApiResponse<BackendPlan[]>
    >("/subscriptions/plans/", {});

    return readResponse(
      response.data,
      "Unable to load employer packages.",
    ).map((plan, index) => mapPlan(plan, index));
  },

  // CREATE A NEW RAZORPAY ORDER
  async buyEmployerPackage(
    packageId: number,
  ): Promise<PaymentOrder> {
    const response = await api.post<
      ApiResponse<BackendPaymentOrder>
    >("/subscriptions/payment/create-order/", {
      plan_id: packageId,
    });

    const order = readResponse(
      response.data,
      "Unable to create employer payment order.",
    );

    return mapPaymentOrder(order);
  },

  // CURRENT ACTIVE EMPLOYER PLAN
  async getCurrentEmployerSubscription(): Promise<
    EmployerSubscription | null
  > {
    const subscriptions =
      await this.getEmployerSubscriptionHistory();

    return (
      subscriptions.find(
        (subscription) =>
          subscription.status === "ACTIVE" &&
          subscription.is_active,
      ) ?? null
    );
  },

  // EMPLOYER PLAN HISTORY
  async getEmployerSubscriptionHistory(): Promise<
    EmployerSubscription[]
  > {
    const response = await api.post<
      ApiResponse<BackendSubscription[]>
    >("/subscriptions/my/", {});

    return readResponse(
      response.data,
      "Unable to load employer subscription history.",
    ).map(mapSubscription);
  },

  // Keep the authoritative summary instead of discarding it with the history mapping.
  async getPostingEligibility(): Promise<PostingEligibility> {
    const response = await api.post<
      ApiResponse<BackendSubscription[]> & { summary: PostingSummary }
    >("/subscriptions/my/", {});
    const rows = readResponse(response.data, "Unable to load posting eligibility.");
    const summary = response.data.summary;
    if (!summary || typeof summary.can_post_job !== "boolean") {
      throw new Error("Posting eligibility summary is unavailable.");
    }
    const freeUsed = rows.some((row) => row.source === "FREE")
      ? true
      : rows.every((row) => typeof row.source === "string") ? false : null;
    return {
      summary,
      subscriptions: rows.map(mapSubscription),
      free_plan_used: freeUsed,
      can_activate_free_plan: summary.can_post_job || freeUsed === true
        ? false : freeUsed === false ? true : null,
    };
  },

  // The backend decides whether one subscription covers all requested credits.
  canUsePostingCredits(
    subscriptions: EmployerSubscription[],
    vacancies: number,
    featured = false,
    urgent = false,
  ): boolean {
    return Number.isInteger(vacancies) && vacancies > 0 && subscriptions.some(
      (sub) => sub.status === "ACTIVE" && sub.is_active &&
        sub.remaining_job_posts > 0 && sub.max_vacancies_per_job >= vacancies &&
        (!featured || sub.remaining_featured_jobs > 0) &&
        (!urgent || sub.remaining_urgent_jobs > 0),
    );
  },

  // ACTIVATE FREE PLAN
  async activateFreePlan(
    planId: number,
  ): Promise<void> {
    const response = await api.post<
      ApiResponse<BackendSubscription>
    >("/subscriptions/activate-free/", {
      plan_id: planId,
    });

    readResponse(
      response.data,
      "Unable to activate the free plan.",
    );
  },

  // VERIFY RAZORPAY PAYMENT AFTER SUCCESS
  async verifyPayment(
    payment: RazorpayPayment,
  ): Promise<void> {
    const response = await api.post<
      ApiResponse<BackendSubscription>
    >("/subscriptions/payment/verify/", payment);

    readResponse(
      response.data,
      "Unable to verify payment.",
    );
  },

  // ==========================================
  // PAYMENT HISTORY
  // POST /subscriptions/payment/my-orders/
  // ==========================================

  async getPaymentOrders(
    status?: PaymentOrderStatus,
  ): Promise<PaymentHistoryOrder[]> {
    const response = await api.post<
      ApiResponse<PaymentHistoryOrder[]>
    >(
      "/subscriptions/payment/my-orders/",
      status ? { status } : {},
    );

    return readResponse(
      response.data,
      "Unable to load payment history.",
    );
  },

  // ==========================================
  // RETRY FAILED / INCOMPLETE PAYMENT
  // POST /subscriptions/payment/retry/
  // ==========================================

  async retryPayment(
    razorpayOrderId: string,
  ): Promise<PaymentOrder> {
    const response = await api.post<
      ApiResponse<BackendPaymentOrder>
    >("/subscriptions/payment/retry/", {
      razorpay_order_id: razorpayOrderId,
    });

    const order = readResponse(
      response.data,
      "Unable to retry payment.",
    );

    return mapPaymentOrder(order);
  },
  // Submit a support ticket only; this does not process a refund.
  async createPaymentSupportTicket(payload: CreatePaymentSupportPayload): Promise<PaymentSupportTicket> {
    const description = payload.description.trim();
    if (!Number.isInteger(payload.payment_order_id) || payload.payment_order_id <= 0) {
      throw new Error("A valid payment order is required.");
    }
    if (description.length < 10 || description.length > 2000) {
      throw new Error("Description must contain 10 to 2000 characters.");
    }
    const response = await api.post<ApiResponse<PaymentSupportTicket>>(
      "/subscriptions/payment/support/create/", { ...payload, description },
    );
    return readResponse(response.data, "Unable to submit support ticket.");
  },

  async getMyPaymentSupportTickets(): Promise<PaymentSupportTicket[]> {
    const response = await api.post<ApiResponse<PaymentSupportTicket[]>>(
      "/subscriptions/payment/support/my/", {},
    );
    return readResponse(response.data, "Unable to load support tickets.");
  },
};

export default subscriptionService;