import type { ReactNode } from "react";

interface NumericValueProps {
  children: ReactNode;
  className?: string;
}

export default function NumericValue({
  children,
  className = "",
}: NumericValueProps) {
  return (
    <span translate="no" className={`notranslate ${className}`}>
      {children}
    </span>
  );
}
