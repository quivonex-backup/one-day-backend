import axios from "axios";

import api from "./api";

// ==========================================
// TYPES
// ==========================================

export interface ApiResponse<T> {
  success: boolean;
  message?: string;
  count?: number;
  data: T;
}

export type WalletTransactionType = "CREDIT" | "DEBIT";

export interface WalletBalance {
  balance: string | number;
  currency?: string;
  updated_at?: string;
}

export interface WalletTransaction {
  id: number;
  transaction_type: WalletTransactionType;
  amount: string | number;
  description: string;
  status: string;
  reference: string;
  created_at: string;
}

// ==========================================
// HELPERS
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

/** True when the backend does not have the wallet endpoints yet. */
export function isWalletUnavailable(error: unknown): boolean {
  if (!axios.isAxiosError(error)) return false;

  const status = error.response?.status;

  return status === 404 || status === 501;
}

type RawTransaction = Record<string, unknown>;

function normalizeTransaction(raw: RawTransaction): WalletTransaction {
  const rawType = String(
    raw.transaction_type ?? raw.type ?? "",
  ).toUpperCase();

  return {
    id: Number(raw.id),
    transaction_type: rawType === "DEBIT" ? "DEBIT" : "CREDIT",
    amount: (raw.amount as string | number | undefined) ?? 0,
    description: String(
      raw.description ?? raw.title ?? raw.remarks ?? "",
    ),
    status: String(raw.status ?? ""),
    reference: String(
      raw.reference ?? raw.reference_id ?? raw.transaction_id ?? "",
    ),
    created_at: String(raw.created_at ?? raw.date ?? ""),
  };
}

// ==========================================
// WALLET SERVICE
// ==========================================

const walletService = {
  // POST /wallet/balance/
  async getBalance(): Promise<WalletBalance> {
    const response = await api.post<ApiResponse<WalletBalance>>(
      "/wallet/balance/",
      {},
    );

    return readResponse(response.data, "Unable to load wallet balance.");
  },

  // POST /wallet/transactions/
  async getTransactions(): Promise<WalletTransaction[]> {
    const response = await api.post<ApiResponse<RawTransaction[]>>(
      "/wallet/transactions/",
      {},
    );

    const rows = readResponse(
      response.data,
      "Unable to load wallet transactions.",
    );

    return (rows ?? []).map(normalizeTransaction);
  },
};

export default walletService;