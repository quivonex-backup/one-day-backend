import { useMemo, useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import NumericValue from "./NumericValue";

export const PAGE_SIZE = 10;

export function usePagination<T>(items: readonly T[]) {
  const [page, setPage] = useState(1);
  const totalPages = Math.max(1, Math.ceil(items.length / PAGE_SIZE));
  const currentPage = Math.min(page, totalPages);

  const paginatedItems = useMemo(
    () => items.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE),
    [items, currentPage],
  );

  return {
    page: currentPage,
    setPage,
    resetPage: () => setPage(1),
    paginatedItems,
  };
}

interface PaginationProps {
  page: number;
  totalItems: number;
  onPageChange: (page: number) => void;
  className?: string;
}

export default function Pagination({
  page,
  totalItems,
  onPageChange,
  className = "",
}: PaginationProps) {
  const totalPages = Math.ceil(totalItems / PAGE_SIZE);

  if (totalPages <= 1) return null;

  const visiblePage = Math.min(Math.max(page, 1), totalPages);
  const firstItem = (visiblePage - 1) * PAGE_SIZE + 1;
  const lastItem = Math.min(visiblePage * PAGE_SIZE, totalItems);
  const startPage = Math.max(1, Math.min(visiblePage - 2, totalPages - 4));
  const endPage = Math.min(totalPages, startPage + 4);

  return (
    <nav
      aria-label="Pagination"
      className={`flex w-full min-w-0 flex-col items-center justify-between gap-2.5 border-t border-line-default pt-3 sm:flex-row sm:gap-3 ${className}`}
    >
      {/* Record information */}
      <p
        className="text-center text-xs leading-relaxed text-content-muted sm:text-left sm:text-[13px]"
        aria-live="polite"
      >
        Showing{" "}
        <NumericValue className="font-semibold text-brand-dark">
          {firstItem}–{lastItem}
        </NumericValue>{" "}
        of{" "}
        <NumericValue className="font-semibold text-brand-dark">
          {totalItems}
        </NumericValue>
      </p>

      {/* Pagination controls */}
      <div className="flex max-w-full flex-wrap items-center justify-center gap-1 sm:gap-1.5">

        {/* Previous page */}
        <button
          type="button"
          onClick={() => onPageChange(visiblePage - 1)}
          disabled={visiblePage === 1}
          aria-label="Go to previous page"
          className="inline-flex h-9 min-w-9 shrink-0 items-center justify-center gap-1 rounded-lg border border-line-default bg-surface-card px-2 text-xs font-medium text-brand-dark transition-colors hover:border-brand-primary/30 hover:bg-brand-light hover:text-brand-primary disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:border-line-default disabled:hover:bg-surface-card sm:px-3 sm:text-[13px]"
        >
          <ChevronLeft size={15} className="shrink-0" />

          <span className="hidden sm:inline">
            Previous
          </span>
        </button>

        {/* Page numbers */}
        {Array.from(
          { length: endPage - startPage + 1 },
          (_, index) => startPage + index,
        ).map((pageNumber) => (
          <button
            key={pageNumber}
            type="button"
            onClick={() => onPageChange(pageNumber)}
            aria-label={`Go to page ${pageNumber}`}
            aria-current={pageNumber === visiblePage ? "page" : undefined}
            className={`inline-flex h-9 min-w-9 shrink-0 items-center justify-center rounded-lg border px-2 text-xs font-semibold tabular-nums transition-colors sm:text-[13px] ${
              pageNumber === visiblePage
                ? "border-brand-primary bg-brand-primary text-white shadow-sm"
                : "border-line-default bg-surface-card text-content-secondary hover:border-brand-primary/30 hover:bg-brand-light hover:text-brand-primary"
            }`}
          >
            <NumericValue>{pageNumber}</NumericValue>
          </button>
        ))}

        {/* Next page */}
        <button
          type="button"
          onClick={() => onPageChange(visiblePage + 1)}
          disabled={visiblePage === totalPages}
          aria-label="Go to next page"
          className="inline-flex h-9 min-w-9 shrink-0 items-center justify-center gap-1 rounded-lg border border-line-default bg-surface-card px-2 text-xs font-medium text-brand-dark transition-colors hover:border-brand-primary/30 hover:bg-brand-light hover:text-brand-primary disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:border-line-default disabled:hover:bg-surface-card sm:px-3 sm:text-[13px]"
        >
          <span className="hidden sm:inline">
            Next
          </span>

          <ChevronRight size={15} className="shrink-0" />
        </button>

      </div>
    </nav>
  );
}