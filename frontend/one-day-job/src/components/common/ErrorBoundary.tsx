import {
  Component,
  type ErrorInfo,
  type ReactNode,
} from "react";

interface ErrorBoundaryProps {
  children: ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
}

export default class ErrorBoundary extends Component<
  ErrorBoundaryProps,
  ErrorBoundaryState
> {
  constructor(props: ErrorBoundaryProps) {
    super(props);

    this.state = {
      hasError: false,
    };
  }

  static getDerivedStateFromError(
    _error: Error,
  ): ErrorBoundaryState {
    return {
      hasError: true,
    };
  }

  componentDidCatch(
    error: Error,
    errorInfo: ErrorInfo,
  ): void {
    // Log technical details during development.
    if (import.meta.env.DEV) {
      console.error(
        "React application error:",
        error,
      );

      console.error(
        "Component stack:",
        errorInfo.componentStack,
      );
    }
  }

  private handleReload = (): void => {
    window.location.reload();
  };

  private handleGoHome = (): void => {
    window.location.assign(
      import.meta.env.BASE_URL,
    );
  };

  render() {
    if (this.state.hasError) {
      return (
        <div
          className="
            flex min-h-dvh items-center
            justify-center bg-slate-50 p-5
          "
        >
          <div
            className="
              w-full max-w-[480px]
              rounded-2xl border border-slate-100
              bg-white p-7 text-center
              shadow-xl sm:p-10
            "
          >
            {/* Error icon */}
            <div
              className="
                mx-auto mb-6 flex h-20 w-20
                items-center justify-center
                rounded-full bg-red-50
                text-red-600
              "
            >
              <svg
                width="38"
                height="38"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.8"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <path
                  d="M10.3 3.9 2.5 18a2 2 0 0 0 1.7 3h15.6a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0Z"
                />

                <path d="M12 9v4" />

                <path d="M12 17h.01" />
              </svg>
            </div>

            <h1
              className="
                text-2xl font-bold
                text-slate-900
              "
            >
              Something Went Wrong
            </h1>

            <p
              className="
                mt-3 text-sm leading-6
                text-slate-500
              "
            >
              An unexpected error occurred while
              loading this page. Please reload
              the page or return to the homepage.
            </p>

            <p
              className="
                mt-2 text-xs leading-5
                text-slate-400
              "
            >
              Unsaved changes may be lost when
              leaving this page.
            </p>

            <div
              className="
                mt-7 flex flex-col gap-3
                sm:flex-row
              "
            >
              <button
                type="button"
                onClick={this.handleGoHome}
                className="
                  flex-1 rounded-xl
                  border border-slate-200
                  px-4 py-3 text-sm
                  font-semibold text-slate-700
                  transition hover:bg-slate-50
                "
              >
                Go to Homepage
              </button>

              <button
                type="button"
                onClick={this.handleReload}
                className="
                  flex-1 rounded-xl
                  bg-blue-600 px-4 py-3
                  text-sm font-semibold
                  text-white transition
                  hover:bg-blue-700
                "
              >
                Reload Page
              </button>
            </div>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}