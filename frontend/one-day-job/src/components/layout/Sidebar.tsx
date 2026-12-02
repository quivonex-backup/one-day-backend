
import { Link, NavLink } from "react-router";

interface SidebarProps {
  title: string;
  items: {
    label: string;
    path: string;
  }[];
}

export default function Sidebar({
  title,
  items,
}: SidebarProps) {
  return (
    <aside className="w-full border-r border-slate-200 bg-white p-5 lg:w-64">
      <Link
        to="/"
        className="text-lg font-extrabold text-blue-700"
      >
        OneDayWork
      </Link>

      <h2 className="mb-3 mt-8 font-semibold text-slate-900">
        {title}
      </h2>

      <nav className="grid gap-1">
        {items.map((item) => (
          <NavLink
            key={item.path}
            to={item.path}
            end
            className={({ isActive }) =>
              `rounded-lg px-3 py-2 text-sm ${
                isActive
                  ? "bg-blue-50 font-semibold text-blue-700"
                  : "text-slate-600 hover:bg-slate-100"
              }`
            }
          >
            {item.label}
          </NavLink>
        ))}
      </nav>
    </aside>
  );
}
