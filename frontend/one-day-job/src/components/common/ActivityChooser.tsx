import { Link } from "react-router";
export default function ActivityChooser() {
  return (
    <section
      id="activities"
      className="rounded-2xl border border-blue-100 bg-blue-50 p-6"
    >
      <h2 className="text-xl font-bold text-slate-900">
        One account for all your work
      </h2>
      <p className="mt-2 text-sm text-slate-600">
        Use this profile to apply for jobs and post jobs. No activity activation
        is required.
      </p>
      <div className="mt-5 flex flex-wrap gap-3">
        <Link
          className="rounded-xl bg-blue-600 px-5 py-3 font-semibold text-white"
          to="/find-jobs"
        >
          Find Jobs
        </Link>
        <Link
          className="rounded-xl border border-blue-200 bg-white px-5 py-3 font-semibold text-blue-700"
          to="/contractor/post-job"
        >
          Post a Job
        </Link>
        <Link
          className="rounded-xl border border-blue-200 bg-white px-5 py-3 font-semibold text-blue-700"
          to="/worker/applications"
        >
          My Applications
        </Link>
      </div>
    </section>
  );
}
