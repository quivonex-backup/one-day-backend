
import type { ReactNode } from "react";

// ==========================================
// PAGE SHELL COMPONENT
// ==========================================

interface PageShellProps {
  title: string;
  description?: string;
  children?: ReactNode;
}

export default function PageShell({
  title,
  children,
}: PageShellProps) {
  return (
    <section className="mx-auto max-w-6xl">

      {/* PAGE TITLE */}
      <h1 className="text-3xl font-bold text-slate-900">
        {title}
      </h1>

      {/* EXISTING PAGE CONTENT */}
      {children}

    </section>
  );
}
