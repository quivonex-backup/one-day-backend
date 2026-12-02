import { Fragment, useEffect, useRef, useState } from "react";
import {
  AlertCircle,
  CheckCircle2,
  ChevronDown,
  Ellipsis,
  Clock3,
  CreditCard,
  LifeBuoy,
  Loader2,
  ReceiptText,
  RefreshCw,
  RotateCcw,
  Ticket,
  X,
  XCircle,
} from "lucide-react";
import axios from "axios";
import subscriptionService, { type PaymentHistoryOrder, type PaymentSupportTicket, type PaymentSupportType, type PaymentOrderStatus } from "../../services/subscriptionService";

interface CheckoutResult { razorpay_order_id: string; razorpay_payment_id: string; razorpay_signature: string }
interface CheckoutOptions { key: string; amount: number; currency: string; name: string; description: string; order_id: string; handler: (result: CheckoutResult) => void; modal: { ondismiss: () => void } }
type Checkout = new (options: CheckoutOptions) => { open(): void; on(event: string, callback: () => void): void };
const checkoutWindow = () => window as unknown as { Razorpay?: Checkout };
let checkoutScript: Promise<Checkout> | null = null;
function loadCheckout(): Promise<Checkout> {
  const existing = checkoutWindow().Razorpay;
  if (existing) return Promise.resolve(existing);
  if (!checkoutScript) {
    checkoutScript = new Promise<Checkout>((resolve, reject) => {
      const script = document.createElement("script");
      script.src = "https://checkout.razorpay.com/v1/checkout.js";
      script.async = true;
      const fail = () => { script.remove(); reject(new Error("Unable to load Razorpay checkout.")); };
      const timer = window.setTimeout(fail, 15000);
      script.onload = () => { window.clearTimeout(timer); const sdk = checkoutWindow().Razorpay; if (sdk) resolve(sdk); else fail(); };
      script.onerror = () => { window.clearTimeout(timer); fail(); };
      document.head.appendChild(script);
    }).catch((error: unknown) => { checkoutScript = null; throw error; });
  }
  return checkoutScript;
}
function errorMessage(error: unknown): string {
  if (axios.isAxiosError(error)) {
    const data = error.response?.data;
    if (typeof data?.message === "string") return data.message;
    if (typeof data?.detail === "string") return data.detail;
    if (data?.errors && typeof data.errors === "object") return Object.values(data.errors).map(String).join(" | ");
    if (!error.response) return "Unable to connect to the server.";
  }
  return error instanceof Error ? error.message : "Request failed. Please try again.";
}
function money(order: PaymentHistoryOrder): string {
  return new Intl.NumberFormat("en-IN", { style: "currency", currency: order.currency || "INR" }).format(order.amount_paise / 100);
}
function date(value: string): string { const d = new Date(value); return Number.isNaN(d.getTime()) ? "Not available" : d.toLocaleString("en-IN"); }
const label = (value: string) => value.replace(/_/g, " ");

// ==========================================
// UI HELPERS (display only)
// ==========================================

// Soft badge colours for order and ticket statuses
const style = (value: string) =>
  value === "PAID" || value === "RESOLVED"
    ? "bg-status-success-light text-status-success ring-status-success"
    : value === "FAILED" || value === "REJECTED"
      ? "bg-status-danger-light text-status-danger ring-status-danger"
      : "bg-status-warning-light text-status-warning ring-status-warning";

// Left accent bar on each payment card
const accent = (value: string) =>
  value === "PAID" ? "border-l-status-success" : value === "FAILED" ? "border-l-status-danger" : "border-l-status-warning";

const orderStatusLabel = (value: string) =>
  value === "CREATED" ? "Pending" : value === "PAID" ? "Paid" : value === "FAILED" ? "Failed" : label(value);

const ticketStatusLabel = (value: string) =>
  value === "OPEN" ? "Open" : value === "IN_REVIEW" ? "In review" : value === "RESOLVED" ? "Resolved" : value === "REJECTED" ? "Rejected" : label(value);

const supportTitle = (type: PaymentSupportType) =>
  type === "PAYMENT_FAILED" ? "Get help with a failed payment" : type === "REFUND_REQUEST" ? "Request a refund" : "Report another issue";

const supportShort = (value: string) =>
  value === "PAYMENT_FAILED" ? "Failed payment" : value === "REFUND_REQUEST" ? "Refund request" : value === "OTHER" ? "Other issue" : label(value);

function StatusIcon({ status, size = 14 }: { status: string; size?: number }) {
  if (status === "PAID" || status === "RESOLVED") return <CheckCircle2 size={size} />;
  if (status === "FAILED" || status === "REJECTED") return <XCircle size={size} />;
  return <Clock3 size={size} />;
}

const btnBase =
  "inline-flex min-h-10 items-center justify-center gap-2 rounded-lg px-3.5 text-xs font-semibold transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange-600 disabled:cursor-not-allowed disabled:opacity-50";
const btnOutline = `${btnBase} border border-orange-200 bg-white text-orange-600 hover:bg-orange-50`;
const btnPrimary = `${btnBase} bg-orange-600 text-white hover:bg-orange-800`;
// Smaller button size used for the action rows inside cards and tables
const btnSmall = "!min-h-9 !px-3 !text-xs";
const card = "rounded-xl border border-line-default bg-white shadow-ui-card";

// Filter chip row: left aligned, scrolls sideways on small screens, all chips the same height
const chipRow = "-mx-1 flex gap-1.5 overflow-x-auto px-1 pb-0.5";
const chipBase = "inline-flex h-9 shrink-0 items-center rounded-lg border px-3 text-xs font-semibold transition";
const chipOn = "border-orange-600 bg-orange-600 text-white";
const chipOff = "border-line-default bg-white text-content-secondary hover:border-orange-200 hover:text-orange-600";

export default function Payments() {
  const [orders, setOrders] = useState<PaymentHistoryOrder[]>([]);
  const [tickets, setTickets] = useState<PaymentSupportTicket[]>([]);
  const [loading, setLoading] = useState(true);
  const [ordersError, setOrdersError] = useState("");
  const [ticketsError, setTicketsError] = useState("");
  const [notice, setNotice] = useState("");
  const [actionError, setActionError] = useState("");
  const [filter, setFilter] = useState<"ALL" | PaymentOrderStatus>("ALL");
  const [view, setView] = useState<"payments" | "tickets">("payments");
  const [expanded, setExpanded] = useState<number | null>(null);
  const [ticketExpanded, setTicketExpanded] = useState<number | null>(null);
  const [ticketFilter, setTicketFilter] = useState("ALL");
  const [support, setSupport] = useState<{ order: PaymentHistoryOrder; type: PaymentSupportType } | null>(null);
  const [description, setDescription] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [retryId, setRetryId] = useState<number | null>(null);
  const busy = useRef(false);
  const requestId = useRef(0);
  const mounted = useRef(true);
  async function refresh() {
    const id = ++requestId.current;
    setLoading(true); setOrdersError(""); setTicketsError("");
    const [o, t] = await Promise.allSettled([subscriptionService.getPaymentOrders(), subscriptionService.getMyPaymentSupportTickets()]);
    if (!mounted.current || id !== requestId.current) return;
    if (o.status === "fulfilled" && Array.isArray(o.value)) setOrders(o.value); else setOrdersError(o.status === "rejected" ? errorMessage(o.reason) : "Invalid payment history response.");
    if (t.status === "fulfilled" && Array.isArray(t.value)) setTickets(t.value); else setTicketsError(t.status === "rejected" ? errorMessage(t.reason) : "Invalid ticket response.");
    setLoading(false);
  }
  useEffect(() => { mounted.current = true; void refresh(); return () => { mounted.current = false; requestId.current++; }; }, []);
  const unresolved = (id: number, type: PaymentSupportType) => tickets.some(t => t.payment_order === id && t.ticket_type === type && (t.status === "OPEN" || t.status === "IN_REVIEW"));
  function openSupport(order: PaymentHistoryOrder, type: PaymentSupportType) { setDescription(""); setActionError(""); setNotice(""); setSupport({ order, type }); }
  async function submitSupport() {
    if (!support || busy.current) return;
    const text = description.trim();
    if (text.length < 10 || text.length > 2000) { setActionError("Description must contain 10 to 2000 characters."); return; }
    busy.current = true; setSubmitting(true); setActionError("");
    try {
      const ticket = await subscriptionService.createPaymentSupportTicket({ payment_order_id: support.order.id, ticket_type: support.type, description: text });
      setTickets(previous => [ticket, ...previous.filter(t => t.id !== ticket.id)]); setSupport(null); setNotice("Support ticket submitted. No automatic refund has been initiated."); await refresh();
    } catch (error) { setActionError(errorMessage(error)); }
    finally { busy.current = false; setSubmitting(false); }
  }
  async function retry(order: PaymentHistoryOrder) {
    if (busy.current || !order.can_retry || order.status === "PAID") return;
    if (!window.confirm("Retry this payment? If money was already debited, check your payment status or contact support before paying again.")) return;
    busy.current = true; setRetryId(order.id); setNotice(""); setActionError("");
    let verifying = false; let finished = false;
    const finish = async () => { if (finished) return; finished = true; if (mounted.current) await refresh(); busy.current = false; if (mounted.current) setRetryId(null); };
    try {
      const Razorpay = await loadCheckout();
      const next = await subscriptionService.retryPayment(order.razorpay_order_id);
      if (!mounted.current) { busy.current = false; return; }
      const checkout = new Razorpay({ key: next.razorpay_key_id, amount: next.amount, currency: next.currency, name: "OneDayWork", description: next.package_name, order_id: next.razorpay_order_id,
        handler: result => { if (finished || verifying) return; verifying = true; void (async () => {
          try { await subscriptionService.verifyPayment(result); if (mounted.current) setNotice("Payment verified. Subscription activated."); }
          catch (error) { if (mounted.current) setActionError(`Payment verification could not be confirmed. Do not pay again before checking your history. ${errorMessage(error)}`); }
          finally { await finish(); }
        })(); },
        modal: { ondismiss: () => { if (!verifying && !finished) { setNotice("Checkout closed. Refresh payment status before trying again."); void finish(); } } }
      });
      checkout.on("payment.failed", () => { if (!finished && !verifying && mounted.current) setActionError("Checkout reported a payment failure. Close checkout to refresh the server status."); });
      checkout.open();
    } catch (error) { if (mounted.current) setActionError(errorMessage(error)); await finish(); }
  }
  const visibleOrders = orders.filter(o => filter === "ALL" || o.status === filter);
  const visibleTickets = tickets.filter(t => ticketFilter === "ALL" || t.status === ticketFilter);
  const disabled = loading || submitting || retryId !== null;

  const counts = {
    total: orders.length,
    paid: orders.filter(o => o.status === "PAID").length,
    pending: orders.filter(o => o.status === "CREATED").length,
    failed: orders.filter(o => o.status === "FAILED").length,
  };

  const orderChips: { value: "ALL" | PaymentOrderStatus; label: string; count: number }[] = [
    { value: "ALL", label: "All", count: counts.total },
    { value: "CREATED", label: "Pending", count: counts.pending },
    { value: "PAID", label: "Paid", count: counts.paid },
    { value: "FAILED", label: "Failed", count: counts.failed },
  ];

  const ticketChips = ["ALL", "OPEN", "IN_REVIEW", "RESOLVED", "REJECTED"];

  const statTiles: { name: string; count: number; icon: typeof ReceiptText; tone: string; value: "ALL" | PaymentOrderStatus }[] = [
    { name: "Total orders", count: counts.total, icon: ReceiptText, tone: "bg-orange-50 text-orange-600", value: "ALL" },
    { name: "Paid", count: counts.paid, icon: CheckCircle2, tone: "bg-status-success-light text-status-success", value: "PAID" },
    { name: "Pending", count: counts.pending, icon: Clock3, tone: "bg-status-warning-light text-status-warning", value: "CREATED" },
    { name: "Failed", count: counts.failed, icon: XCircle, tone: "bg-status-danger-light text-status-danger", value: "FAILED" },
  ];

  // Action buttons for one payment.
  // grid = true  -> phone/tablet cards: retry on its own full-width row, other buttons in a 2-column grid
  // grid = false -> expanded table row: buttons wrap in a normal row
  const paymentActions = (order: PaymentHistoryOrder, grid = false) => {
    const fit = grid ? "w-full" : "";
    return (
      <div className={`flex flex-col gap-2 border-t border-line-default pt-3 ${grid ? "mt-3" : "mt-2"}`}>
        {order.can_retry && order.status !== "PAID" && (
          <button type="button" disabled={disabled || !!ordersError} className={`${btnPrimary} ${btnSmall} ${grid ? "w-full" : "self-start"}`} onClick={() => void retry(order)}>
            {retryId === order.id ? <><Loader2 size={14} className="animate-spin"/> Processing...</> : <><RotateCcw size={14}/> Retry payment</>}
          </button>
        )}
        <div className={grid ? "grid grid-cols-2 gap-2 [&>*:last-child:nth-child(odd)]:col-span-2" : "flex flex-wrap gap-2"}>
          {order.status === "FAILED" && (
            <button type="button" disabled={disabled || !!ordersError || !!ticketsError || unresolved(order.id, "PAYMENT_FAILED")} className={`${btnOutline} ${btnSmall} ${fit}`} onClick={() => openSupport(order, "PAYMENT_FAILED")}>
              <LifeBuoy size={14}/> {unresolved(order.id, "PAYMENT_FAILED") ? "Help request pending" : "Get help"}
            </button>
          )}
          {order.status === "PAID" && (
            <button type="button" disabled={disabled || !!ordersError || !!ticketsError || unresolved(order.id, "REFUND_REQUEST")} className={`${btnOutline} ${btnSmall} ${fit}`} onClick={() => openSupport(order, "REFUND_REQUEST")}>
              <RotateCcw size={14}/> {unresolved(order.id, "REFUND_REQUEST") ? "Refund request pending" : "Request refund"}
            </button>
          )}
          <button type="button" disabled={disabled || !!ordersError || !!ticketsError || unresolved(order.id, "OTHER")} className={`${btnOutline} ${btnSmall} ${fit}`} onClick={() => openSupport(order, "OTHER")}>
            <LifeBuoy size={14}/> {unresolved(order.id, "OTHER") ? "Issue report pending" : "Report issue"}
          </button>
        </div>
      </div>
    );
  };
  const paymentDetails = (order: PaymentHistoryOrder) => (
    <div className="space-y-1 text-xs text-content-secondary">
      <p className="break-all"><strong>Order ID:</strong> {order.razorpay_order_id}</p>
      {order.razorpay_payment_id && <p className="break-all"><strong>Payment ID:</strong> {order.razorpay_payment_id}</p>}
      {order.status_reason && <p className="break-words">{order.status_reason}</p>}
      {paymentActions(order)}
    </div>
  );
  const ticketDetails = (t: PaymentSupportTicket) => (
    <div className="space-y-2 text-xs text-content-secondary">
      <p className="break-all"><strong>Order:</strong> {t.razorpay_order_id}</p>
      <p className="whitespace-pre-wrap break-words">{t.description}</p>
      {t.admin_note && <div className="rounded-md bg-orange-50 p-2"><strong>Admin response</strong><p className="whitespace-pre-wrap break-words">{t.admin_note}</p></div>}
    </div>
  );
  const cell = "px-3 py-3 align-middle text-xs";
  const head = "px-3 py-2.5 text-xs font-semibold text-content-muted";
  const th = (h: string, right = false) => <th key={h} scope="col" className={`${head} ${right ? "text-right" : "text-left"}`}>{h}</th>;
  const statusBadge = (status: string, ticket = false) => <span className={`inline-flex items-center gap-1 whitespace-nowrap rounded-full px-2 py-1 text-xs font-semibold ring-1 ring-inset ${style(status)}`}><StatusIcon status={status} size={12}/>{ticket ? ticketStatusLabel(status) : orderStatusLabel(status)}</span>;

  return <main className="mx-auto w-full max-w-7xl space-y-4 px-3 pb-10 text-sm text-content-secondary sm:space-y-5 sm:px-5">
    {/* HEADER */}
    <header className="flex flex-col gap-4 rounded-xl bg-gradient-to-r from-orange-600 to-orange-600 p-4 shadow-ui-card sm:flex-row sm:items-center sm:justify-between sm:p-5">
      <div className="flex min-w-0 items-center gap-3">
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white/15 text-white"><CreditCard size={20}/></span>
        <div className="min-w-0">
          <h1 className="text-page-title font-semibold leading-tight text-white">Payments</h1>
          <p className="mt-1 text-xs leading-5 text-white/90">Track your subscription payments, retry pending ones and get help when needed.</p>
        </div>
      </div>
      <button type="button" disabled={disabled} onClick={() => void refresh()} className={`${btnOutline} w-full shrink-0 sm:w-auto`}>
        <RefreshCw size={14} className={loading ? "animate-spin" : ""}/> Refresh
      </button>
    </header>

    {/* ALERTS */}
    {notice && (
      <div role="status" className="flex items-start gap-2 rounded-lg border border-status-success bg-status-success-light px-3 py-2.5 text-xs text-status-success">
        <CheckCircle2 size={15} className="mt-0.5 shrink-0"/>
        <span className="min-w-0 flex-1 break-words">{notice}</span>
        <button type="button" aria-label="Dismiss message" onClick={() => setNotice("")} className="shrink-0 rounded p-0.5 hover:bg-status-success-light"><X size={14}/></button>
      </div>
    )}
    {actionError && !support && (
      <div role="alert" className="flex items-start gap-2 rounded-lg border border-status-danger bg-status-danger-light px-3 py-2.5 text-xs text-status-danger">
        <AlertCircle size={15} className="mt-0.5 shrink-0"/>
        <span className="min-w-0 flex-1 break-words">{actionError}</span>
        <button type="button" aria-label="Dismiss error" onClick={() => setActionError("")} className="shrink-0 rounded p-0.5 hover:bg-status-danger-light"><X size={14}/></button>
      </div>
    )}

    {/* SUMMARY (tap a tile to filter) */}
    <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
      {statTiles.map(tile => {
        const Icon = tile.icon;
        const active = view === "payments" && filter === tile.value;
        return (
          <button type="button" key={tile.name} onClick={() => { setView("payments"); setFilter(tile.value); setExpanded(null); }} aria-pressed={active}
            className={`flex min-w-0 items-center gap-3 rounded-xl border bg-white p-3 text-left shadow-ui-card transition hover:border-orange-200 sm:p-4 ${active ? "border-orange-600 ring-2 ring-orange-50" : "border-line-default"}`}>
            <span className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${tile.tone}`}><Icon size={18}/></span>
            <span className="min-w-0">
              <span className="block truncate text-caption font-medium leading-tight text-content-muted">{tile.name}</span>
              <span className="mt-1 block text-xl font-bold tabular-nums leading-tight text-brand-dark">{ordersError || loading ? "—" : tile.count}</span>
            </span>
          </button>
        );
      })}
    </div>

    {/* Payment activity selector */}
    <section className={`${card} p-3 sm:p-4`}>
      <div className="mb-3 flex flex-col gap-2.5 border-b border-line-default pb-3 sm:flex-row sm:items-center sm:justify-between">
        <h2 className="flex items-center gap-2 text-base font-semibold text-brand-dark">
          {view === "payments" ? <ReceiptText size={18} className="shrink-0 text-orange-600"/> : <Ticket size={18} className="shrink-0 text-orange-600"/>}
          {view === "payments" ? "Payment History" : "Support Tickets"}
        </h2>
        <label className="flex items-center justify-between gap-2 text-xs font-medium sm:justify-end">View
          <select value={view} onChange={e => { setView(e.target.value === "tickets" ? "tickets" : "payments"); setExpanded(null); setTicketExpanded(null); }} className="min-h-9 min-w-[10.5rem] rounded-lg border border-line-default bg-white px-3 text-xs font-semibold text-brand-dark focus:border-orange-600 focus:outline-none">
            <option value="payments">Payment history</option><option value="tickets">Support tickets</option>
          </select>
        </label>
      </div>
      {view === "payments" ? <div>
      <div className={chipRow} role="group" aria-label="Payment status">
        {orderChips.map(chip => (
          <button key={chip.value} type="button" onClick={() => setFilter(chip.value)} aria-pressed={filter === chip.value}
            className={`${chipBase} ${filter === chip.value ? chipOn : chipOff}`}>
            {chip.label}{!ordersError && !loading && <span className={`ml-1.5 tabular-nums ${filter === chip.value ? "text-white/90" : "text-content-muted"}`}>{chip.count}</span>}
          </button>
        ))}
      </div>

      {!loading && !ordersError && counts.pending > 0 && (
        <p className="mt-3 flex items-start gap-2 rounded-lg bg-status-warning-light px-3 py-2 text-xs text-status-warning">
          <Clock3 size={14} className="mt-0.5 shrink-0"/>
          <span>Pending means we are still waiting for your payment to be confirmed. If money was already deducted, refresh after a few minutes before paying again.</span>
        </p>
      )}

      {ordersError && <p role="alert" className="mt-3 flex items-start gap-2 rounded-lg bg-status-danger-light px-3 py-2.5 text-xs text-status-danger"><AlertCircle size={15} className="mt-0.5 shrink-0"/><span className="min-w-0 break-words">{ordersError}</span></p>}

      {loading ? (
        <p className="mt-6 flex items-center justify-center gap-2 py-6 text-xs text-content-muted"><Loader2 className="animate-spin text-orange-600" size={18}/> Loading payments...</p>
      ) : !ordersError && visibleOrders.length === 0 ? (
        <div className="mt-4 rounded-lg border border-dashed border-line-default px-4 py-8 text-center">
          <ReceiptText size={28} className="mx-auto text-content-muted"/>
          <p className="mt-2 text-sm font-semibold text-brand-dark">No payments found</p>
          <p className="mt-1 text-xs text-content-muted">{orders.length === 0 ? "Your subscription payments will appear here." : "Try a different status filter."}</p>
        </div>
      ) : (
        <>
        {/* Desktop table */}
        <div className="mt-3 hidden overflow-x-auto rounded-lg border border-line-default lg:block">
          <table className="w-full border-collapse text-left"><thead className="bg-surface-muted"><tr>{th("Plan")}{th("Date")}{th("Amount", true)}{th("Status")}{th("Actions", true)}</tr></thead>
          <tbody>{visibleOrders.map(order => <Fragment key={order.id}>
            <tr className="border-t border-line-default transition-colors hover:bg-surface-muted/50">
              <td className={`${cell} font-semibold text-brand-dark`}>{order.plan_name}</td>
              <td className={`${cell} whitespace-nowrap`}>{date(order.created_at)}</td>
              <td className={`${cell} whitespace-nowrap text-right font-semibold tabular-nums text-brand-dark`}>{money(order)}</td>
              <td className={cell}>{statusBadge(order.status)}</td>
              <td className={`${cell} text-right`}><button type="button" aria-label={`Payment actions for order ${order.id}`} aria-expanded={expanded === order.id} onClick={() => setExpanded(expanded === order.id ? null : order.id)} className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-line-default hover:bg-orange-50"><Ellipsis size={18}/></button></td>
            </tr>
            {expanded === order.id && <tr className="border-t border-line-default bg-surface-muted"><td colSpan={5} className="p-3">{paymentDetails(order)}</td></tr>}
          </Fragment>)}</tbody></table>
        </div>

        {/* Phone / tablet cards */}
        <div className="mt-3 grid gap-2.5 md:grid-cols-2 lg:hidden">
          {visibleOrders.map(order => (
            <article key={order.id} className={`flex min-w-0 flex-col rounded-lg border border-l-[3px] border-line-default bg-white p-3 transition-shadow hover:shadow-ui-card ${accent(order.status)}`}>
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <h3 className="break-words text-sm font-semibold text-brand-dark">{order.plan_name}</h3>
                  <p className="mt-0.5 text-caption text-content-muted">{date(order.created_at)}</p>
                </div>
                <span className={`inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-full px-2.5 py-0.5 text-caption font-semibold ring-1 ring-inset ${style(order.status)}`}>
                  <StatusIcon status={order.status} size={12}/>
                  {orderStatusLabel(order.status)}
                </span>
              </div>

              <p className="mt-2 text-lg font-bold tabular-nums tracking-tight text-brand-dark">{money(order)}</p>

              {order.status_reason && <p className="mt-2 break-words rounded-md bg-surface-muted px-2.5 py-2 text-xs text-content-secondary">{order.status_reason}</p>}

              <details className="group mt-1.5 text-xs">
                <summary className="flex min-h-8 cursor-pointer list-none items-center gap-1 font-semibold text-content-muted hover:text-orange-600 [&::-webkit-details-marker]:hidden">
                  Payment details <ChevronDown size={13} className="transition group-open:rotate-180"/>
                </summary>
                <div className="mt-1.5 space-y-1 rounded-md bg-surface-muted px-2.5 py-2 text-caption text-content-muted">
                  <p className="break-all"><span className="font-semibold text-content-secondary">Order ID:</span> {order.razorpay_order_id}</p>
                  {order.razorpay_payment_id && <p className="break-all"><span className="font-semibold text-content-secondary">Payment ID:</span> {order.razorpay_payment_id}</p>}
                </div>
              </details>

              <div className="mt-auto">{paymentActions(order, true)}</div>
            </article>
          ))}
        </div>
        </>
      )}
    </div> : <div>
      <div className={chipRow} role="group" aria-label="Ticket status">
        {ticketChips.map(s => (
          <button key={s} type="button" onClick={() => setTicketFilter(s)} aria-pressed={ticketFilter === s}
            className={`${chipBase} ${ticketFilter === s ? chipOn : chipOff}`}>
            {s === "ALL" ? "All" : ticketStatusLabel(s)}
          </button>
        ))}
      </div>

      <p className="mt-2.5 rounded-lg bg-orange-50 px-3 py-2 text-xs text-brand-dark">A refund request is a support ticket, not an automatic refund. A “Resolved” status does not confirm that a refund was made.</p>

      {ticketsError && <p role="alert" className="mt-3 flex items-start gap-2 rounded-lg bg-status-danger-light px-3 py-2.5 text-xs text-status-danger"><AlertCircle size={15} className="mt-0.5 shrink-0"/><span className="min-w-0 break-words">{ticketsError}</span></p>}

      {loading ? (
        <p className="mt-5 flex items-center justify-center gap-2 py-4 text-xs text-content-muted"><Loader2 className="animate-spin text-orange-600" size={16}/> Loading tickets...</p>
      ) : !ticketsError && visibleTickets.length === 0 ? (
        <div className="mt-4 rounded-lg border border-dashed border-line-default px-4 py-8 text-center">
          <Ticket size={28} className="mx-auto text-content-muted"/>
          <p className="mt-2 text-sm font-semibold text-brand-dark">No support tickets</p>
          <p className="mt-1 text-xs text-content-muted">{tickets.length === 0 ? "Tickets you raise from a payment will appear here." : "Try a different status filter."}</p>
        </div>
      ) : (
        <>
        {/* Desktop table */}
        <div className="mt-3 hidden overflow-x-auto rounded-lg border border-line-default lg:block">
          <table className="w-full border-collapse text-left"><thead className="bg-surface-muted"><tr>{th("Ticket")}{th("Type")}{th("Date")}{th("Payment status")}{th("Status")}{th("Details", true)}</tr></thead>
          <tbody>{visibleTickets.map(t => <Fragment key={t.id}>
            <tr className="border-t border-line-default transition-colors hover:bg-surface-muted/50">
              <td className={`${cell} whitespace-nowrap font-semibold text-brand-dark`}>#{t.id}</td>
              <td className={`${cell} whitespace-nowrap`}>{supportShort(t.ticket_type)}</td>
              <td className={`${cell} whitespace-nowrap`}>{date(t.created_at)}</td>
              <td className={`${cell} whitespace-nowrap`}>{orderStatusLabel(t.payment_status)}</td>
              <td className={cell}>{statusBadge(t.status, true)}</td>
              <td className={`${cell} text-right`}><button type="button" aria-label={`Details for ticket ${t.id}`} aria-expanded={ticketExpanded === t.id} onClick={() => setTicketExpanded(ticketExpanded === t.id ? null : t.id)} className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-line-default hover:bg-orange-50"><ChevronDown size={16} className={`transition ${ticketExpanded === t.id ? "rotate-180" : ""}`}/></button></td>
            </tr>
            {ticketExpanded === t.id && <tr className="border-t border-line-default bg-surface-muted"><td colSpan={6} className="p-3">{ticketDetails(t)}</td></tr>}
          </Fragment>)}</tbody></table>
        </div>

        {/* Phone / tablet cards */}
        <div className="mt-3 grid gap-2.5 md:grid-cols-2 lg:hidden">
          {visibleTickets.map(t => (
            <article key={t.id} className="flex min-w-0 flex-col rounded-xl border border-line-default bg-white p-3.5">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <h3 className="text-sm font-semibold text-brand-dark">{supportShort(t.ticket_type)} <span className="font-medium text-content-muted">#{t.id}</span></h3>
                  <p className="mt-0.5 text-caption text-content-muted">{date(t.created_at)} · Payment: {label(t.payment_status)}</p>
                </div>
                <span className={`inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-full px-2.5 py-0.5 text-caption font-semibold ring-1 ring-inset ${style(t.status)}`}>
                  <StatusIcon status={t.status} size={12}/>
                  {ticketStatusLabel(t.status)}
                </span>
              </div>

              <p className="mt-2.5 whitespace-pre-wrap break-words text-body leading-5 text-content-secondary">{t.description}</p>

              {t.admin_note && (
                <div className="mt-2.5 rounded-md border border-line-default bg-orange-50 px-3 py-2">
                  <p className="text-xs font-semibold text-brand-dark">Admin response</p>
                  <p className="mt-0.5 whitespace-pre-wrap break-words text-xs text-content-secondary">{t.admin_note}</p>
                </div>
              )}

              <p className="mt-auto break-all pt-2.5 text-caption text-content-muted">Order: {t.razorpay_order_id}</p>
            </article>
          ))}
        </div>
        </>
      )}
    </div>}
    </section>

    {/* SUPPORT FORM */}
    {support && (
      <div className="fixed inset-0 z-[110] flex items-end justify-center bg-slate-950/60 p-0 sm:items-center sm:p-4">
        <section role="dialog" aria-modal="true" aria-labelledby="support-title" className="max-h-[92dvh] w-full overflow-y-auto rounded-t-2xl bg-white p-5 shadow-xl sm:max-w-lg sm:rounded-2xl sm:p-6">
          <div className="flex items-start justify-between gap-3">
            <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-orange-50 text-orange-600"><LifeBuoy size={18}/></span>
            <button type="button" aria-label="Close support form" disabled={submitting} onClick={() => setSupport(null)} className="rounded-lg p-1.5 text-content-muted hover:bg-surface-muted"><X size={18}/></button>
          </div>

          <h2 id="support-title" className="mt-3 text-base font-semibold text-brand-dark">{supportTitle(support.type)}</h2>
          <p className="mt-0.5 text-xs font-medium text-content-muted">{support.order.plan_name} · {money(support.order)}</p>
          <p className="mt-1 break-all text-caption text-content-muted">Order: {support.order.razorpay_order_id}</p>

          <p className="mt-3 rounded-lg bg-status-warning-light px-3 py-2 text-xs leading-5 text-status-warning">Describe your issue. Do not include card numbers, passwords or OTPs. Submitting this form does not start a refund.</p>

          <label htmlFor="support-description" className="mt-4 block text-xs font-semibold text-content-secondary">What happened?</label>
          <textarea id="support-description" autoFocus rows={5} maxLength={2000} value={description} disabled={submitting} onChange={e => setDescription(e.target.value)} placeholder="Example: Money was deducted from my account but the subscription is not active." className="mt-1.5 w-full rounded-lg border border-line-strong p-3 text-base sm:text-body outline-none transition focus:border-orange-600 focus:ring-2 focus:ring-orange-50"/>
          <p className="mt-1 flex justify-between text-caption text-content-muted"><span>Minimum 10 characters</span><span>{description.length}/2000</span></p>

          {actionError && <p role="alert" className="mt-2 break-words text-xs text-status-danger">{actionError}</p>}

          <div className="mt-4 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <button type="button" disabled={submitting} className={`${btnOutline} w-full sm:w-auto`} onClick={() => setSupport(null)}>Cancel</button>
            <button type="button" disabled={submitting || description.trim().length < 10} onClick={() => void submitSupport()} className={`${btnPrimary} w-full sm:w-auto`}>
              {submitting ? <><Loader2 size={14} className="animate-spin"/> Submitting...</> : "Submit ticket"}
            </button>
          </div>
        </section>
      </div>
    )}
  </main>;
}