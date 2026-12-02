import {
  Navigate,
  Outlet,
  useLocation,
} from "react-router";

import useAuth from "../hooks/useAuth";

export default function ActivityRoute() {
  const location = useLocation();

  const {
    loading,
    authenticated,
  } = useAuth();

  if (loading) {
    return (
      <p
        role="status"
        className="p-6 text-center text-slate-600"
      >
        Checking your session...
      </p>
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