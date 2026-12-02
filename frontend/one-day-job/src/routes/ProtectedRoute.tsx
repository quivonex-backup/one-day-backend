import {
  Navigate,
  Outlet,
  useLocation,
} from "react-router";

import useAuth from "../hooks/useAuth";

export default function ProtectedRoute() {
  const location = useLocation();

  const {
    loading,
    authenticated,
  } = useAuth();

  if (loading) {
    return (
      <div className="flex min-h-[40vh] items-center justify-center p-8">
        <p
          role="status"
          className="text-center text-sm font-medium text-slate-600"
        >
          Checking your session...
        </p>
      </div>
    );
  }

  if (!authenticated) {
    return (
      <Navigate
        to="/login"
        replace
        state={{
          from:
            location.pathname +
            location.search +
            location.hash,
        }}
      />
    );
  }

  return <Outlet />;
}