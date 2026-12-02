import {
  createContext,
  useContext,
  useEffect,
  useState,
  useCallback,
  type ReactNode,
} from "react";

import GlobalErrorBox from "../components/common/GlobalErrorBox";

import {
  subscribeGlobalError,
  type GlobalError,
} from "../utils/errorHandler";

interface GlobalErrorContextType {
  error: GlobalError | null;
  showError: (error: GlobalError) => void;
  clearError: () => void;
  isOnline: boolean;
}

const GlobalErrorContext =
  createContext<GlobalErrorContextType | undefined>(
    undefined,
  );

interface GlobalErrorProviderProps {
  children: ReactNode;
}

export function GlobalErrorProvider({
  children,
}: GlobalErrorProviderProps) {
  const [error, setError] =
    useState<GlobalError | null>(null);

  const [isOnline, setIsOnline] = useState(
    typeof navigator !== "undefined"
      ? navigator.onLine
      : true,
  );

  const showError = useCallback(
    (newError: GlobalError) => {
      setError(newError);
    },
    [],
  );

  const clearError = useCallback(() => {
    setError(null);
  }, []);

  // Subscribe to global API errors.
  useEffect(() => {
    const unsubscribe =
      subscribeGlobalError(showError);

    return unsubscribe;
  }, [showError]);

  // Monitor browser internet connectivity.
  useEffect(() => {
    const handleOffline = () => {
      setIsOnline(false);

      showError({
        type: "network",
        title: "No Internet Connection",
        message:
          "Your internet connection has been lost. Please check your connection and try again.",
      });
    };

    const handleOnline = () => {
      setIsOnline(true);

      // Automatically dismiss the connection error.
      setError((currentError) =>
        currentError?.type === "network"
          ? null
          : currentError,
      );
    };

    window.addEventListener(
      "offline",
      handleOffline,
    );

    window.addEventListener(
      "online",
      handleOnline,
    );

    // Check the connection when the app starts.
    if (!navigator.onLine) {
      handleOffline();
    }

    return () => {
      window.removeEventListener(
        "offline",
        handleOffline,
      );

      window.removeEventListener(
        "online",
        handleOnline,
      );
    };
  }, [showError]);

  return (
    <GlobalErrorContext.Provider
      value={{
        error,
        showError,
        clearError,
        isOnline,
      }}
    >
      {children}

      {/* Global offline indicator */}
      {!isOnline && (
        <div
          role="status"
          className="
            fixed bottom-4 left-1/2 z-[9998]
            flex max-w-[calc(100%-2rem)]
            -translate-x-1/2 items-center gap-2
            rounded-xl bg-slate-900
            px-5 py-3 text-sm font-medium
            text-white shadow-lg
          "
        >
          <span
            className="
              h-2.5 w-2.5 shrink-0
              rounded-full bg-red-500
            "
          />

          You are currently offline
        </div>
      )}

      {/* Global error modal */}
      {error && (
        <GlobalErrorBox
          error={error}
          onClose={clearError}
        />
      )}
    </GlobalErrorContext.Provider>
  );
}

export function useGlobalError() {
  const context = useContext(GlobalErrorContext);

  if (!context) {
    throw new Error(
      "useGlobalError must be used inside GlobalErrorProvider.",
    );
  }

  return context;
}