import { Link, useNavigate } from "react-router";

import {
  ArrowLeft,
  Home,
  SearchX,
} from "lucide-react";

export default function NotFound() {
  const navigate = useNavigate();

  const handleGoBack = () => {
    if (window.history.state?.idx > 0) {
      navigate(-1);
    } else {
      navigate("/", { replace: true });
    }
  };

  return (
    <main className="flex min-h-[75vh] items-center justify-center bg-[#F5F7FA] px-4 py-12">
      <div className="w-full max-w-[480px] rounded-2xl border border-slate-200 bg-white p-6 text-center shadow-sm sm:p-10">

        {/* Error status */}
        <span className="inline-flex rounded-full bg-orange-50 px-4 py-1.5 text-xs font-semibold tracking-wide text-orange-600">
          PAGE NOT FOUND
        </span>

        {/* Error code */}
        <h1 className="mt-4 text-[90px] font-extrabold leading-none tracking-tight text-[#10324D] sm:text-[110px]">
          4<span className="text-[#F97316]">0</span>4
        </h1>

        {/* Error icon */}
        <div className="mx-auto my-6 flex h-20 w-20 items-center justify-center rounded-full bg-orange-50">
          <SearchX
            size={40}
            strokeWidth={1.7}
            className="text-orange-500"
          />
        </div>

        {/* Error heading */}
        <h2 className="text-2xl font-bold text-[#10324D]">
          Oops! Page Not Found
        </h2>

        {/* Error message */}
        <p className="mt-3 text-sm leading-6 text-slate-500">
          The page you are looking for may have been
          moved, deleted or does not exist.
        </p>

        <p className="mt-2 text-sm leading-6 text-slate-500">
          Please check the URL or return to the homepage.
        </p>

        {/* Navigation buttons */}
        <div className="mt-7 flex flex-col gap-3 sm:flex-row">

          <button
            type="button"
            onClick={handleGoBack}
            className="inline-flex min-h-11 flex-1 items-center justify-center gap-2 rounded-lg border border-slate-200 px-4 py-3 text-sm font-semibold text-[#10324D] transition hover:bg-slate-50"
          >
            <ArrowLeft size={18} />
            Go Back
          </button>

          <Link
            to="/"
            replace
            className="inline-flex min-h-11 flex-1 items-center justify-center gap-2 rounded-lg bg-[#10324D] px-4 py-3 text-sm font-semibold text-white transition hover:bg-[#204863]"
          >
            <Home size={18} />
            Homepage
          </Link>

        </div>

        {/* Additional navigation */}
        <div className="mt-6 border-t border-slate-100 pt-5">
          <p className="text-xs text-slate-500">
            Looking for work?
          </p>

          <Link
            to="/find-jobs"
            className="mt-1 inline-block text-sm font-semibold text-orange-600 hover:underline"
          >
            Explore available jobs
          </Link>
        </div>

      </div>
    </main>
  );
}