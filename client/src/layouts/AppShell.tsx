import { NavLink, Outlet, useLocation, useNavigate } from "react-router-dom";
import { useEffect, useMemo, useState } from "react";
import {
  Bell, Briefcase, Calendar, CheckSquare, ClipboardList, CreditCard,
  FileText, FolderKanban, LayoutDashboard, Menu, Package, Search, Settings, Shield, Users, UserCog, Wallet, X,
} from "lucide-react";
import { api, ensureCsrf, resetCsrf } from "../api";
import { useSession } from "../hooks/useSession";
import { LoadingState } from "../components/ui";
import { navForRole, type NavItem } from "../routes/nav";
import { displayRole } from "../utils/role";
import { Avatar } from "../components/Avatar";

const ICONS: Record<string, typeof LayoutDashboard> = {
  Dashboard: LayoutDashboard,
  Today: LayoutDashboard,
  Requests: ClipboardList,
  Team: UserCog,
  Administrators: Shield,
  "My work": CheckSquare,
  "My tasks": CheckSquare,
  "My time and credits": ClipboardList,
  Home: LayoutDashboard,
  Invoices: Wallet,
  Help: Bell,
  Clients: Briefcase,
  Orders: FolderKanban,
  "My orders": FolderKanban,
  Tasks: CheckSquare,
  Packages: Package,
  Payments: Wallet,
  Settings: Settings,
  Profile: Users,
  Calendar: Calendar,
  Notifications: Bell,
};

export function AppShell({ workspace, items, portal }: { workspace: string; items: NavItem[]; portal: string }) {
  const session = useSession();
  const navigate = useNavigate();
  const location = useLocation();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [accountOpen, setAccountOpen] = useState(false);
  const [commandOpen, setCommandOpen] = useState(false);
  const [query, setQuery] = useState("");
  const clientPortal = portal === "/client";

  useEffect(() => {
    if (session.isLoading) return;
    if (session.error || !session.data) {
      navigate("/login", { replace: true });
      return;
    }
    if (session.data.portal !== portal) navigate(session.data.portal, { replace: true });
    if (session.data.mfaEnrollmentRequired) navigate("/mfa/setup", { replace: true });
    else if (session.data.role === "SUPER_ADMIN" && session.data.mfaVerified === false) navigate("/mfa", { replace: true });
  }, [session.isLoading, session.error, session.data, navigate, portal]);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        setCommandOpen(true);
      }
      if (event.key === "Escape") setCommandOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const visible = useMemo(() => (session.data ? navForRole(items, session.data.role) : []), [items, session.data]);
  const crumbs = location.pathname.split("/").filter(Boolean);
  const commandItems = visible.filter((item) => item.label.toLowerCase().includes(query.toLowerCase()));

  if (session.isLoading || session.error || !session.data) return <LoadingState />;

  async function logout() {
    await api("/api/auth/logout", { method: "POST", body: "{}" });
    resetCsrf();
    await ensureCsrf(true);
    navigate("/login");
  }

  const sidebar = (
    <aside className="flex h-full w-[232px] flex-col bg-[#163C6D] text-white">
      <div className="px-5 py-6">
        <p className="text-base font-semibold">Content Club</p>
        <p className="mt-1 text-[11px] uppercase tracking-[0.16em] text-[#DCE5F5]">{workspace}</p>
      </div>
      <nav className="flex-1 space-y-1 overflow-y-auto px-3">
        {visible.map((item) => {
          const Icon = ICONS[item.label] || LayoutDashboard;
          return (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.to.split("/").length <= 2}
              className={({ isActive }) => `flex items-center gap-2 rounded-lg px-3 py-2 text-sm ${isActive ? "bg-[#1F4E86] font-medium text-white" : "text-[#DCE5F5] hover:bg-[#1A4578]"}`}
              onClick={() => setMobileOpen(false)}
            >
              <Icon size={16} />
              <span>{item.label}</span>
            </NavLink>
          );
        })}
      </nav>
      <div className="border-t border-white/10 p-4">
        <div className="flex items-center gap-2">
          <Avatar name={session.data.name} src={session.data.profileImage} />
          <div className="min-w-0">
            <p className="truncate text-sm font-medium">{session.data.name}</p>
            <p className="truncate text-xs text-[#DCE5F5]">{displayRole(session.data.role)}</p>
          </div>
        </div>
        <button className="mt-3 text-sm text-[#DCE5F5] underline" type="button" onClick={logout}>Sign out</button>
      </div>
    </aside>
  );

  return (
    <div className={`flex min-h-screen ${clientPortal ? "bg-[#F6EDED]" : "bg-[#F3F4F8]"}`}>
      <div className="hidden lg:block">{sidebar}</div>
      {mobileOpen ? (
        <div className="fixed inset-0 z-40 lg:hidden">
          <button className="absolute inset-0 bg-slate-900/40" aria-label="Close menu" onClick={() => setMobileOpen(false)} />
          <div className="relative h-full w-[232px]">{sidebar}</div>
        </div>
      ) : null}
      <div className="min-w-0 flex-1">
        <header className={`sticky top-0 z-20 flex h-16 items-center gap-3 border-b px-4 lg:px-8 ${clientPortal ? "border-[#E1DFE2] bg-[#F6EDED]" : "border-[#E1DFE2] bg-white"}`}>
          <button type="button" className="rounded-md p-2 lg:hidden" onClick={() => setMobileOpen(true)} aria-label="Menu"><Menu size={18} /></button>
          <nav className="hidden items-center gap-2 text-sm text-[#5B6778] md:flex" aria-label="Breadcrumb">
            {crumbs.map((crumb, index) => (
              <span key={`${crumb}-${index}`} className="capitalize">{index > 0 ? " / " : ""}{crumb.replace(/-/g, " ")}</span>
            ))}
          </nav>
          <button type="button" className="ml-auto flex h-10 items-center gap-2 rounded-lg border border-[#E1DFE2] bg-white px-3 text-sm text-[#5B6778]" onClick={() => setCommandOpen(true)}>
            <Search size={16} /> Search
          </button>
          {portal === "/admin" ? (
            <NavLink to="/admin/orders" className="hidden h-10 items-center rounded-lg bg-[#163C6D] px-3 text-sm font-medium text-white md:inline-flex">New order</NavLink>
          ) : null}
          <NavLink to={`${portal}/notifications`} className="rounded-md p-2 text-[#163C6D]" aria-label="Notifications"><Bell size={18} /></NavLink>
          <div className="relative">
            <button type="button" className="flex h-8 w-8 items-center justify-center overflow-hidden rounded-full" onClick={() => setAccountOpen(!accountOpen)} aria-label="Account menu">
              <Avatar name={session.data.name} src={session.data.profileImage} />
            </button>
            {accountOpen ? (
              <div className="absolute right-0 mt-2 w-48 rounded-lg border border-[#E1DFE2] bg-white py-1 text-sm shadow-md">
                <NavLink className="block px-3 py-2 hover:bg-[#F3F4F8]" to={`${portal}/profile`} onClick={() => setAccountOpen(false)}>Profile</NavLink>
                {portal !== "/client" ? <NavLink className="block px-3 py-2 hover:bg-[#F3F4F8]" to={`${portal}/settings`} onClick={() => setAccountOpen(false)}>Settings</NavLink> : null}
                <button className="block w-full px-3 py-2 text-left hover:bg-[#F3F4F8]" type="button" onClick={logout}>Sign out</button>
              </div>
            ) : null}
          </div>
        </header>
        <main className="p-4 md:p-6 lg:p-8">
          <Outlet />
        </main>
      </div>
      {commandOpen ? (
        <div className="fixed inset-0 z-50 flex items-start justify-center bg-slate-900/40 p-4 pt-24" role="dialog" aria-modal="true" aria-label="Command palette">
          <div className="w-full max-w-lg rounded-xl border border-[#E1DFE2] bg-white p-3 shadow-lg">
            <div className="flex items-center gap-2">
              <Search size={16} className="text-[#5B6778]" />
              <input autoFocus value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Jump to a page" className="h-10 flex-1 text-sm outline-none" />
              <button type="button" onClick={() => setCommandOpen(false)} aria-label="Close"><X size={16} /></button>
            </div>
            <ul className="mt-2 max-h-72 overflow-auto">
              {commandItems.map((item) => (
                <li key={item.to}>
                  <button type="button" className="block w-full rounded-lg px-3 py-2 text-left text-sm hover:bg-[#F3F4F8]" onClick={() => { navigate(item.to); setCommandOpen(false); setQuery(""); }}>
                    {item.label}
                  </button>
                </li>
              ))}
            </ul>
          </div>
        </div>
      ) : null}
    </div>
  );
}
