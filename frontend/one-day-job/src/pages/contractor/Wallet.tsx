import { useEffect, useMemo, useState } from "react";

import axios from "axios";

import {
  AlertCircle,
  ArrowDownLeft,
  ArrowUpRight,
  Loader2,
  ReceiptText,
  RefreshCw,
  Wallet as WalletIcon,
} from "lucide-react";

import UnavailableFeature from "../../components/common/UnavailableFeature";

import walletService, {
  isWalletUnavailable,
  type WalletBalance,
  type WalletTransaction,
} from "../../services/walletService";
import Pagination, {
  usePagination,
} from "../../components/common/Pagination";
import NumericValue from "../../components/common/NumericValue";

// ==========================================
// TYPES + CONFIG
// ==========================================

type Filter = "ALL" | "CREDIT" | "DEBIT";

const FILTERS: { value: Filter; label: string }[] = [
  { value: "ALL", label: "All" },
  { value: "CREDIT", label: "Money in" },
  { value: "DEBIT", label: "Money out" },
];

// ==========================================
// HELPERS
// ==========================================

function getErrorMessage(error: unknown): string {
  if (axios.isAxiosError(error)) {
    const data = error.response?.data as
      | { message?: string; detail?: string }
      | undefined;

    return (
      data?.message ||
      data?.detail ||
      (error.code === "ERR_NETWORK"
        ? "Unable to connect to the server."
        : "Unable to load your wallet.")
    );
  }

  return error instanceof Error ? error.message : "Something went wrong.";
}

function toAmount(value: string | number): number {
  const amount = Number(value);

  return Number.isFinite(amount) ? amount : 0;
}

function formatMoney(value: string | number): string {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(toAmount(value));
}

function formatDateTime(value: string): string {
  const date = new Date(value);

  if (Number.isNaN(date.getTime())) return value;

  return date.toLocaleString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
}

function statusStyle(status: string): string {
  const value = status.toUpperCase();

  if (["SUCCESS", "SUCCESSFUL", "COMPLETED", "PAID"].includes(value)) {
    return "bg-emerald-50 text-emerald-700 ring-emerald-200";
  }

  if (["FAILED", "REJECTED", "CANCELLED"].includes(value)) {
    return "bg-red-50 text-red-700 ring-red-200";
  }

  return "bg-amber-50 text-amber-700 ring-amber-200";
}

// ==========================================
// PAGE
// ==========================================

export default function Wallet() {
  const [balance, setBalance] = useState<WalletBalance | null>(null);
  const [transactions, setTransactions] = useState<WalletTransaction[]>([]);

  const [filter, setFilter] = useState<Filter>("ALL");

  const [loading, setLoading] = useState(true);
  const [unavailable, setUnavailable] = useState(false);
  const [error, setError] = useState("");
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    let active = true;

    async function loadWallet(): Promise<void> {
      setLoading(true);
      setError("");

      try {
        const [balanceData, transactionData] = await Promise.all([
          walletService.getBalance(),
          walletService.getTransactions(),
        ]);

        if (!active) return;

        setUnavailable(false);
        setBalance(balanceData);
        setTransactions(transactionData);
      } catch (err: unknown) {
        if (!active) return;

        if (isWalletUnavailable(err)) {
          setUnavailable(true);
        } else {
          setError(getErrorMessage(err));
        }
      } finally {
        if (active) setLoading(false);
      }
    }

    void loadWallet();

    return () => {
      active = false;
    };
  }, [reloadKey]);

  const totals = useMemo(() => {
    let credited = 0;
    let debited = 0;

    for (const item of transactions) {
      if (item.transaction_type === "CREDIT") {
        credited += toAmount(item.amount);
      } else {
        debited += toAmount(item.amount);
      }
    }

    return { credited, debited };
  }, [transactions]);

  const visibleTransactions = useMemo(
    () =>
      transactions
        .filter(
          (item) => filter === "ALL" || item.transaction_type === filter,
        )
        .sort(
          (a, b) =>
            new Date(b.created_at).getTime() -
            new Date(a.created_at).getTime(),
        ),
    [transactions, filter],
  );
  const {
    page,
    setPage,
    resetPage,
    paginatedItems: paginatedTransactions,
  } = usePagination(visibleTransactions);

  // The backend does not have the wallet endpoints yet.
  if (unavailable) {
    return (
      <UnavailableFeature
        title="Wallet"
        message="Wallet APIs are unavailable in the current backend version."
      />
    );
  }

  return (
    <div className="space-y-6">
      {/* HEADER */}

      <header className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight text-blue-900">
            Wallet
          </h1>

          <p className="mt-2 max-w-xl text-base text-slate-600">
            Check your balance and see every payment that came in or went
            out.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setReloadKey((key) => key + 1)}
          disabled={loading}
          className="inline-flex items-center gap-2 self-start rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-blue-900 transition hover:border-blue-200 hover:bg-blue-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-60"
        >
          <RefreshCw
            size={16}
            className={loading ? "animate-spin" : ""}
            aria-hidden="true"
          />
          Refresh
        </button>
      </header>

      {error && (
        <div
          role="alert"
          className="flex items-start gap-3 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800"
        >
          <AlertCircle size={18} className="mt-0.5 shrink-0" aria-hidden="true" />
          <span>{error}</span>
        </div>
      )}

      {/* BALANCE */}

      {loading ? (
        <div className="h-44 animate-pulse rounded-2xl bg-slate-200" />
      ) : (
        <section
          aria-label="Wallet balance"
          className="overflow-hidden rounded-2xl bg-blue-900 text-white shadow-lg"
        >
          <div className="grid gap-6 p-6 sm:p-8 md:grid-cols-[1.3fr_1fr] md:items-center">
            <div>
              <p className="flex items-center gap-2 text-sm font-medium text-blue-200">
                <WalletIcon size={16} aria-hidden="true" />
                Available balance
              </p>

              <p className="mt-2 text-4xl font-extrabold leading-none sm:text-5xl">
                <NumericValue>
                  {formatMoney(balance?.balance ?? 0)}
                </NumericValue>
              </p>

              {balance?.updated_at && (
                <p className="mt-3 text-xs text-blue-200">
                  Updated {formatDateTime(balance.updated_at)}
                </p>
              )}
            </div>

            <dl className="grid grid-cols-2 gap-3">
              <div className="rounded-xl bg-white/10 p-4">
                <dt className="flex items-center gap-1.5 text-xs font-semibold text-blue-200">
                  <ArrowDownLeft size={14} aria-hidden="true" />
                  Money in
                </dt>
                <dd className="mt-1 text-lg font-bold">
                  {formatMoney(totals.credited)}
                </dd>
              </div>

              <div className="rounded-xl bg-white/10 p-4">
                <dt className="flex items-center gap-1.5 text-xs font-semibold text-blue-200">
                  <ArrowUpRight size={14} aria-hidden="true" />
                  Money out
                </dt>
                <dd className="mt-1 text-lg font-bold">
                  {formatMoney(totals.debited)}
                </dd>
              </div>
            </dl>
          </div>
        </section>
      )}

      {/* TRANSACTIONS */}

      <section aria-labelledby="transactions-heading">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2
            id="transactions-heading"
            className="text-xl font-bold text-blue-900 sm:text-2xl"
          >
            Transactions
          </h2>

          <div
            role="tablist"
            aria-label="Filter transactions"
            className="inline-flex rounded-xl bg-slate-200/70 p-1"
          >
            {FILTERS.map((item) => {
              const selected = item.value === filter;

              return (
                <button
                  key={item.value}
                  role="tab"
                  type="button"
                  aria-selected={selected}
                  onClick={() => {
                    setFilter(item.value);
                    resetPage();
                  }}
                  className={`rounded-lg px-4 py-1.5 text-sm font-semibold transition focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 ${
                    selected
                      ? "bg-white text-blue-600 shadow-sm"
                      : "text-slate-600 hover:text-blue-900"
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </div>
        </div>

        {loading ? (
          <div className="mt-4 space-y-3">
            {[0, 1, 2].map((i) => (
              <div
                key={i}
                className="h-20 animate-pulse rounded-xl border border-slate-200 bg-white"
              />
            ))}
          </div>
        ) : visibleTransactions.length === 0 ? (
          <div className="mt-4 rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center">
            <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-blue-50 text-blue-600">
              <ReceiptText size={22} aria-hidden="true" />
            </span>

            <p className="mt-4 font-semibold text-blue-900">
              {transactions.length === 0
                ? "No transactions yet"
                : "No transactions in this view"}
            </p>

            <p className="mt-1 text-sm text-slate-600">
              {transactions.length === 0
                ? "Payments will appear here as soon as they happen."
                : "Try another filter to see the rest."}
            </p>
          </div>
        ) : (
          <ul className="mt-4 divide-y divide-slate-200 overflow-hidden rounded-2xl border border-slate-200 bg-white">
            {paginatedTransactions.map((item) => {
              const isCredit = item.transaction_type === "CREDIT";

              return (
                <li
                  key={item.id}
                  className="flex items-center gap-4 px-4 py-4 transition hover:bg-blue-50/60 sm:px-6"
                >
                  <span
                    className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-full ${
                      isCredit
                        ? "bg-emerald-50 text-emerald-600"
                        : "bg-red-50 text-red-600"
                    }`}
                  >
                    {isCredit ? (
                      <ArrowDownLeft size={20} aria-hidden="true" />
                    ) : (
                      <ArrowUpRight size={20} aria-hidden="true" />
                    )}
                  </span>

                  <div className="min-w-0 flex-1">
                    <p className="truncate font-semibold text-blue-900">
                      {item.description ||
                        (isCredit ? "Money received" : "Payment made")}
                    </p>

                    <p className="mt-0.5 text-sm text-slate-500">
                      {formatDateTime(item.created_at)}
                      {item.reference && (
                        <span className="ml-2 text-slate-400">
                          Ref {item.reference}
                        </span>
                      )}
                    </p>
                  </div>

                  <div className="text-right">
                    <p
                      className={`font-bold ${
                        isCredit ? "text-emerald-600" : "text-red-600"
                      }`}
                    >
                      {isCredit ? "+" : "-"}
                      {formatMoney(item.amount)}
                    </p>

                    {item.status && (
                      <span
                        className={`mt-1 inline-block rounded-full px-2.5 py-0.5 text-xs font-semibold ring-1 ring-inset ${statusStyle(item.status)}`}
                      >
                        {item.status.charAt(0).toUpperCase() +
                          item.status.slice(1).toLowerCase()}
                      </span>
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
        )}
        {!loading && visibleTransactions.length > 0 && (
          <Pagination
            page={page}
            totalItems={visibleTransactions.length}
            onPageChange={setPage}
            className="mt-4"
          />
        )}
      </section>

      {loading && (
        <p
          role="status"
          className="flex items-center justify-center gap-2 text-sm text-slate-500"
        >
          <Loader2 size={16} className="animate-spin" aria-hidden="true" />
          Loading your wallet...
        </p>
      )}
    </div>
  );
}