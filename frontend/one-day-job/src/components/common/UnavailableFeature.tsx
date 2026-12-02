import { Link } from "react-router";
export default function UnavailableFeature({
  title,
  message,
}: {
  title: string;
  message: string;
}) {
  return (
    <section className="mx-auto max-w-2xl rounded-2xl border border-slate-200 bg-white p-8 shadow-sm">
      <h1 className="text-2xl font-bold text-slate-900">{title}</h1>
      <p className="mt-3 text-slate-600">{message}</p>
      <div className="mt-6 flex flex-wrap gap-3">
        <Link
          className="rounded-xl bg-blue-600 px-4 py-3 text-white"
          to="/profile"
        >
          My Profile
        </Link>
        <Link
          className="rounded-xl border px-4 py-3 text-blue-700"
          to="/find-jobs"
        >
          Find Jobs
        </Link>
        <Link
          className="rounded-xl border px-4 py-3 text-blue-700"
          to="/contractor/post-job"
        >
          Post a Job
        </Link>
      </div>
    </section>
  );
}
