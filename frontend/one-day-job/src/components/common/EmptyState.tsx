import type { ReactNode } from "react";

import {
  AlertCircle,
  BriefcaseBusiness,
  FileSearch,
  Inbox,
  RefreshCw,
} from "lucide-react";

type EmptyStateVariant =
  | "jobs"
  | "applications"
  | "error"
  | "default";

interface EmptyStateProps {
  title: string;
  message: string;
  variant?: EmptyStateVariant;
  actionLabel?: string;
  onAction?: () => void;
  action?: ReactNode;
}

function getIcon(variant: EmptyStateVariant) {
  if (variant === "jobs") {
    return BriefcaseBusiness;
  }

  if (variant === "applications") {
    return FileSearch;
  }

  if (variant === "error") {
    return AlertCircle;
  }

  return Inbox;
}

function getColor(variant: EmptyStateVariant): string {
  if (variant === "error") {
    return "bg-red-50 text-red-600";
  }

  if (variant === "jobs") {
    return "bg-blue-50 text-blue-600";
  }

  if (variant === "applications") {
    return "bg-orange-50 text-orange-600";
  }

  return "bg-slate-100 text-slate-600";
}

export default function EmptyState({
  title,
  message,
  variant = "default",
  actionLabel,
  onAction,
  action,
}: EmptyStateProps) {
  const Icon = getIcon(variant);

  return (
    <div className="rounded-2xl border border-slate-200 bg-white px-5 py-12 text-center shadow-sm sm:px-8">
      <span
        className={`mx-auto flex h-14 w-14 items-center justify-center rounded-2xl ${getColor(
          variant
        )}`}
      >
        <Icon size={27} />
      </span>

      <h3 className="mt-5 text-lg font-bold text-slate-900">
        {title}
      </h3>

      <p className="mx-auto mt-2 max-w-md text-sm leading-6 text-slate-500">
        {message}
      </p>

      {action ? (
        <div className="mt-6">{action}</div>
      ) : actionLabel && onAction ? (
        <button
          type="button"
          onClick={onAction}
          className="mt-6 inline-flex items-center gap-2 rounded-xl bg-blue-600 px-5 py-3 text-sm font-semibold text-white transition hover:bg-blue-700"
        >
          <RefreshCw size={17} />
          {actionLabel}
        </button>
      ) : null}
    </div>
  );
}