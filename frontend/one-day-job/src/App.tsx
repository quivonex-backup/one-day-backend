import type {
  FormEvent,
  KeyboardEvent,
  WheelEvent,
} from "react";

import AppRoutes from "./routes/AppRoutes";

import FirstUseGuidanceHost from "./components/common/FirstUseGuidanceHost";
import ScrollToTop from "./components/common/ScrollToTop";
import ErrorBoundary from "./components/common/ErrorBoundary";

import { GlobalErrorProvider } from "./context/GlobalErrorContext";

// ==========================================
// CAPITALIZE FIRST LETTER
// ==========================================

function capitalizeFirstLetter(
  event: FormEvent<HTMLDivElement>,
): void {
  const target = event.target;

  if (
    !(target instanceof HTMLInputElement) &&
    !(target instanceof HTMLTextAreaElement)
  ) {
    return;
  }

  // Do not change email, password, mobile, OTP, number, date, etc.
  if (
    target instanceof HTMLInputElement &&
    !["text", "search"].includes(target.type)
  ) {
    return;
  }

  if (target.dataset.preserveCase !== undefined) {
    return;
  }

  const capitalizedValue = target.value.replace(
    /^(\s*)([a-z])/,
    (_match, spaces: string, firstLetter: string) =>
      `${spaces}${firstLetter.toUpperCase()}`,
  );

  if (capitalizedValue !== target.value) {
    target.value = capitalizedValue;
  }
}

// ==========================================
// PREVENT NUMBER INPUT WHEEL CHANGE
// ==========================================

function preventNumberInputWheelChange(
  event: WheelEvent<HTMLDivElement>,
): void {
  const target = event.target;

  if (
    target instanceof HTMLInputElement &&
    target.type === "number" &&
    document.activeElement === target
  ) {
    // Stops mouse-wheel increase/decrease.
    target.blur();
  }
}

// ==========================================
// PREVENT NUMBER INPUT KEYBOARD CHANGE
// ==========================================

function preventNumberInputKeyboardChange(
  event: KeyboardEvent<HTMLDivElement>,
): void {
  const target = event.target;

  if (
    target instanceof HTMLInputElement &&
    target.type === "number" &&
    ["ArrowUp", "ArrowDown"].includes(event.key)
  ) {
    // Stops keyboard increase/decrease.
    event.preventDefault();
  }
}

// ==========================================
// MAIN APPLICATION
// ==========================================

export default function App() {
  return (
    <ErrorBoundary>
      <GlobalErrorProvider>
        <div
          onInputCapture={capitalizeFirstLetter}
          onWheelCapture={preventNumberInputWheelChange}
          onKeyDownCapture={preventNumberInputKeyboardChange}
        >
          <ScrollToTop />

          <AppRoutes />

          <FirstUseGuidanceHost />
        </div>
      </GlobalErrorProvider>
    </ErrorBoundary>
  );
}