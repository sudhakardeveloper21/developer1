import { NavLink, Outlet, useNavigate } from "react-router-dom";
import { useEffect, useMemo, useState } from "react";
import { api } from "../api";
import { useSession } from "../hooks/useSession";
import { LoadingState } from "../components/LoadingState";
import { navForRole, type NavItem } from "../routes/nav";

export function DashboardLayout({ workspace, items, portal }: { workspace: string; items: NavItem[]; portal: string }) {
  const session = useSession();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const [quickOpen, setQuickOpen] = useState(false);

  useEffect(() => {
    if (session.isLoading) return;
    if (session.error || !session.data) {
      navigate("/login", { replace: true });
      return;
    }
    if (session.data.portal !== portal) navigate(session.data.portal, { replace: true });
  }, [session.isLoading, session.error, session.data, navigate, portal]);

  const visible = useMemo(() => (session.data ? navForRole(items, session.data.role) : []), [items, session.data]);
  const sections = useMemo(() => {
    const grouped: Array<{ label: string; items: NavItem[] }> = [];
    for (const item of visible) {
      const label = item.section || "Workspace";
      const current = grouped.find((section) => section.label === label);
      if (current) current.items.push(item);
      else grouped.push({ label, items: [item] });
    }
    return grouped;
  }, [visible]);

  if (session.isLoading) return <LoadingState />;
  if (session.error || !session.data) return <LoadingState />;

  async function logout() {
    await api("/api/auth/logout", { method: "POST", body: "{}" });
    navigate("/login");
  }

  const notificationsPath = `${portal}/notifications`;
  const profilePath = `${portal}/profile`;

  return (
    <div className="min-h-screen bg-[#F6EDED] lg:flex">
      <aside className={`fixed inset-y-0 left-0 z-40 flex w-72 flex-col bg-[#163C6D] text-white lg:static ${open ? "flex" : "hidden lg:flex"}`}>
        <div className="flex h-16 items-center justify-between border-b border-white/10 px-3">
          <div className="flex items-center gap-2">
            <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-white/15 text-sm font-bold">CC</span>
            <span className="font-semibold">Content Club</span>
          </div>
          <button className="lg:hidden" onClick={() => setOpen(false)}>Close</button>
        </div>
        <div className="px-4 py-3">
          <p className="text-xs font-medium uppercase tracking-wide text-slate-300">Workspace</p>
          <p className="text-sm font-semibold">{workspace}</p>
        </div>
        <nav className="flex-1 space-y-6 overflow-y-auto px-2 pb-28">
          {sections.map((section) => (
            <div key={section.label}>
              <p className="mb-2 px-2 text-xs font-semibold uppercase tracking-wide text-slate-400">{section.label}</p>
              {section.items.map((item) => (
                <NavLink
                  key={item.to}
                  to={item.to}
                  end={item.to.split("/").length <= 2}
                  className={({ isActive }) => `block rounded-lg px-3 py-2 text-sm ${isActive ? "bg-white/15" : "hover:bg-white/10"}`}
                  onClick={() => setOpen(false)}
                >
                  {item.label}
                </NavLink>
              ))}
            </div>
          ))}
        </nav>
        <div className="absolute bottom-0 w-full border-t border-white/10 p-4">
          <div className="flex items-center gap-3">
            <img src="/images/avatars/demo-user.svg" alt="" className="h-9 w-9 rounded-full" />
            <div className="min-w-0">
              <p className="truncate text-sm">{session.data.name}</p>
              <p className="truncate text-xs text-slate-300">{session.data.role.replace(/_/g, " ")}</p>
            </div>
          </div>
          <button className="mt-3 w-full rounded-lg border border-white/20 px-3 py-2 text-xs" onClick={logout}>Sign out</button>
        </div>
      </aside>
      <div className="min-w-0 flex-1">
        <header className="sticky top-0 z-20 flex h-16 items-center justify-between border-b border-[#163C6D]/10 bg-white/95 px-4 backdrop-blur lg:px-8">
          <button className="lg:hidden" onClick={() => setOpen(true)}>Menu</button>
          <p className="hidden text-sm text-[#475569] sm:block">{workspace}</p>
          <div className="ml-auto flex items-center gap-3">
            {portal === "/admin" ? (
              <div className="relative">
                <button type="button" className="rounded-full bg-[#163C6D] px-4 py-2 text-xs font-semibold text-white" onClick={() => setQuickOpen(!quickOpen)}>Quick Create</button>
                {quickOpen ? (
                  <div className="absolute right-0 mt-2 w-48 rounded-xl bg-white p-2 text-sm shadow-lg">
                    <NavLink className="block rounded-lg px-3 py-2 hover:bg-[#F6EDED]" to="/admin/clients" onClick={() => setQuickOpen(false)}>Client</NavLink>
                    <NavLink className="block rounded-lg px-3 py-2 hover:bg-[#F6EDED]" to="/admin/employees" onClick={() => setQuickOpen(false)}>Employee</NavLink>
                    <NavLink className="block rounded-lg px-3 py-2 hover:bg-[#F6EDED]" to="/admin/administrators" onClick={() => setQuickOpen(false)}>Administrator</NavLink>
                    <NavLink className="block rounded-lg px-3 py-2 hover:bg-[#F6EDED]" to="/admin/orders" onClick={() => setQuickOpen(false)}>Order</NavLink>
                    <NavLink className="block rounded-lg px-3 py-2 hover:bg-[#F6EDED]" to="/admin/tasks" onClick={() => setQuickOpen(false)}>Task</NavLink>
                  </div>
                ) : null}
              </div>
            ) : null}
            <NavLink to={notificationsPath} className="text-sm font-medium text-[#163C6D]">Notifications</NavLink>
            <NavLink to={profilePath} className="text-sm font-medium text-[#163C6D]">Profile</NavLink>
          </div>
        </header>
        <main className="p-4 md:p-8">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
