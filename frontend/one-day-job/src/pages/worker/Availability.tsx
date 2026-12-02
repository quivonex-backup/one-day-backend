import { Link } from "react-router";
import {
  ArrowLeft,
  CalendarClock,
  CircleCheck,
  Info,
} from "lucide-react";

export default function Availability() {
  return (
    <div className="mx-auto max-w-3xl">
      <section className="overflow-hidden rounded-3xl border border-blue-100 bg-white shadow-sm">
        <div className="bg-gradient-to-r from-blue-700 to-indigo-600 px-6 py-8 text-white sm:px-8">
          <div className="flex items-start gap-4">
            <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-white/15">
              <CalendarClock size={25} />
            </span>

            <div>
              <p className="text-sm font-semibold text-blue-100">
                Find Jobs Activity
              </p>

              <h1 className="mt-1 text-2xl font-bold sm:text-3xl">
                Your Availability
              </h1>

              <p className="mt-2 max-w-xl text-sm leading-6 text-blue-100">
                Let employers know when you are ready to start work.
              </p>
            </div>
          </div>
        </div>

        <div className="p-6 sm:p-8">
          <div className="rounded-2xl border border-amber-200 bg-amber-50 p-5">
            <div className="flex items-start gap-3">
              <Info
                size={21}
                className="mt-0.5 shrink-0 text-amber-700"
              />

              <div>
                <h2 className="font-bold text-amber-900">
                  Availability updates are coming soon
                </h2>

                <p className="mt-1 text-sm leading-6 text-amber-800">
                  The current backend API does not yet support saving your
                  availability, preferred working days, or preferred working
                  hours.
                </p>
              </div>
            </div>
          </div>

          <div className="mt-6 rounded-2xl border border-slate-200 bg-slate-50 p-5">
            <h2 className="text-base font-bold text-slate-900">
              What will be available here?
            </h2>

            <ul className="mt-4 space-y-3 text-sm text-slate-600">
              <li className="flex items-start gap-3">
                <CircleCheck
                  size={18}
                  className="mt-0.5 shrink-0 text-blue-600"
                />
                Available to start immediately or on a selected date.
              </li>

              <li className="flex items-start gap-3">
                <CircleCheck
                  size={18}
                  className="mt-0.5 shrink-0 text-blue-600"
                />
                Preferred working days and working hours.
              </li>

              <li className="flex items-start gap-3">
                <CircleCheck
                  size={18}
                  className="mt-0.5 shrink-0 text-blue-600"
                />
                Full-time, part-time, temporary, or daily-work preference.
              </li>
            </ul>
          </div>

          <div className="mt-7 flex flex-wrap gap-3">
            <Link
              to="/profile"
              className="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-5 py-3 text-sm font-bold text-white transition hover:bg-blue-700"
            >
              Update My Profile
            </Link>

            <Link
              to="/worker"
              className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-5 py-3 text-sm font-bold text-slate-700 transition hover:bg-slate-50"
            >
              <ArrowLeft size={17} />
              Back to Dashboard
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
}