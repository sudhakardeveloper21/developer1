import { NavLink, Outlet, useLocation, useNavigate } from "react-router-dom";
import { useEffect, useMemo, useState } from "react";
import {
  Bell, Briefcase, Calendar, CheckSquare, ChevronLeft, ChevronRight, ClipboardList, CreditCard,
  FileText, FolderKanban, LayoutDashboard, Menu, Package, Search, Settings, Users, UserCog, Wallet, X,
} from "lucide-react";
import { api, ensureCsrf, resetCsrf } from "../api";
import { useSession } from "../hooks/useSession";
import { LoadingState } from "../components/ui";
import { navForRole, type NavItem } from "../routes/nav";
import { displayRole } from "../utils/role";
import { Avatar } from "../components/Avatar";

const ICONS: Record<string, typeof LayoutDashboard> = {
  Dashboard: LayoutDashboard,
  "Subscription Requests": ClipboardList,
  Leads: Users,
  Clients: Briefcase,
  Employees: UserCog,
  Administrators: UserCog,
  Orders: FolderKanban,
  "My Orders": FolderKanban,
  "Assigned Orders": FolderKanban,
  Tasks: CheckSquare,
  "My Tasks": CheckSquare,
  Production: FolderKanban,
  "Production Board": FolderKanban,
  Approvals: CheckSquare,
  Deliverables: FileText,
  Services: Package,
  Packages: Package,
  "My Packages": Package,
  Subscriptions: Package,
  Payments: Wallet,
  Contracts: FileText,
  Reports: CreditCard,
  Notifications: Bell,
  "Activity Logs": ClipboardList,
  Settings: Settings,
  Profile: Users,
  "My Profile": Users,
  Calendar: Calendar,
  Revisions: FileText,
  "Time logs": ClipboardList,
  "Credit logs": ClipboardList,
  "Explore Services": Package,
  Support: Bell,
};

export function AppShell({ workspace, items, portal }: { workspace: string; items: NavItem[]; portal: string }) {
  const session = useSession();
  const navigate = useNavigate();
  const location = useLocation();
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [accountOpen, setAccountOpen] = useState(false);
  const [commandOpen, setCommandOpen] = useState(false);
  const [query, setQuery] = useState("");

  useEffect(() => {
    if (session.isLoading) return;
    if (session.error || !session.data) {
      navigate("/login", { replace: true });
      return;
    }
    if (session.data.portal !== portal) navigate(session.data.portal, { replace: true });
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
    <aside className={`flex h-full flex-col border-r border-[#E2E8F0] bg-white ${collapsed ? "w-[72px]" : "w-[248px]"}`}>
      <div className="flex h-16 items-center justify-between border-b border-[#E2E8F0] px-3">
        <div className="flex items-center gap-2 overflow-hidden">
          <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#163C6D] text-xs font-semibold text-white">CC</span>
          {!collapsed ? (
            <div>
              <p className="text-sm font-semibold">Content Club</p>
              <p className="text-[11px] text-[#64748B]">{workspace}</p>
            </div>
          ) : null}
        </div>
        <button type="button" className="hidden rounded-md p-1 text-[#64748B] lg:inline-flex" onClick={() => setCollapsed(!collapsed)} aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}>
          {collapsed ? <ChevronRight size={16} /> : <ChevronLeft size={16} />}
        </button>
      </div>
      <nav className="flex-1 space-y-5 overflow-y-auto px-2 py-4">
        {sections.map((section) => (
          <div key={section.label}>
            {!collapsed ? <p className="mb-2 px-2 text-[11px] font-semibold uppercase tracking-wide text-[#64748B]">{section.label}</p> : null}
            {section.items.map((item) => {
              const Icon = ICONS[item.label] || LayoutDashboard;
              return (
                <NavLink
                  key={item.to}
                  to={item.to}
                  end={item.to.split("/").length <= 2}
                  className={({ isActive }) => `mb-0.5 flex items-center gap-2 rounded-lg px-2 py-2 text-sm ${isActive ? "bg-[#F6EDED] font-medium text-[#163C6D]" : "text-[#475569] hover:bg-[#F8FAFC]"}`}
                  onClick={() => setMobileOpen(false)}
                  title={item.label}
                >
                  <Icon size={16} />
                  {!collapsed ? <span>{item.label}</span> : null}
                </NavLink>
              );
            })}
          </div>
        ))}
      </nav>
      <div className="border-t border-[#E2E8F0] p-3">
        <div className="flex items-center gap-2">
          <Avatar name={session.data.name} src={session.data.profileImage} />
          {!collapsed ? (
            <div className="min-w-0">
              <p className="truncate text-sm font-medium">{session.data.name}</p>
              <p className="truncate text-xs text-[#64748B]">{displayRole(session.data.role)}</p>
            </div>
          ) : null}
        </div>
      </div>
    </aside>
  );

  return (
    <div className="flex min-h-screen bg-[#F7F9FC]">
      <div className="hidden lg:block">{sidebar}</div>
      {mobileOpen ? (
        <div className="fixed inset-0 z-40 lg:hidden">
          <button className="absolute inset-0 bg-slate-900/40" aria-label="Close menu" onClick={() => setMobileOpen(false)} />
          <div className="relative h-full w-[248px] bg-white">{sidebar}</div>
        </div>
      ) : null}
      <div className="min-w-0 flex-1">
        <header className="sticky top-0 z-20 flex h-16 items-center gap-3 border-b border-[#E2E8F0] bg-white px-4 lg:px-8">
          <button type="button" className="rounded-md p-2 lg:hidden" onClick={() => setMobileOpen(true)} aria-label="Menu"><Menu size={18} /></button>
          <nav className="hidden items-center gap-2 text-sm text-[#64748B] md:flex" aria-label="Breadcrumb">
            {crumbs.map((crumb, index) => (
              <span key={`${crumb}-${index}`} className="capitalize">{index > 0 ? " / " : ""}{crumb.replace(/-/g, " ")}</span>
            ))}
          </nav>
          <button type="button" className="ml-auto flex h-10 items-center gap-2 rounded-lg border border-[#E2E8F0] px-3 text-sm text-[#64748B]" onClick={() => setCommandOpen(true)}>
            <Search size={16} /> Search
          </button>
          {portal === "/admin" ? (
            <NavLink to="/admin/clients" className="hidden h-10 items-center rounded-lg bg-[#163C6D] px-3 text-sm font-medium text-white md:inline-flex">Quick Create</NavLink>
          ) : null}
          <NavLink to={`${portal}/notifications`} className="rounded-md p-2 text-[#475569]" aria-label="Notifications"><Bell size={18} /></NavLink>
          <div className="relative">
            <button type="button" className="flex h-8 w-8 items-center justify-center overflow-hidden rounded-full" onClick={() => setAccountOpen(!accountOpen)} aria-label="Account menu">
              <Avatar name={session.data.name} src={session.data.profileImage} />
            </button>
            {accountOpen ? (
              <div className="absolute right-0 mt-2 w-48 rounded-lg border border-[#E2E8F0] bg-white py-1 text-sm shadow-md">
                <NavLink className="block px-3 py-2 hover:bg-[#F8FAFC]" to={`${portal}/profile`} onClick={() => setAccountOpen(false)}>Profile</NavLink>
                <NavLink className="block px-3 py-2 hover:bg-[#F8FAFC]" to={`${portal}/settings`} onClick={() => setAccountOpen(false)}>Settings</NavLink>
                <button className="block w-full px-3 py-2 text-left hover:bg-[#F8FAFC]" type="button" onClick={logout}>Sign out</button>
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
          <div className="w-full max-w-lg rounded-xl border border-[#E2E8F0] bg-white p-3 shadow-lg">
            <div className="flex items-center gap-2">
              <Search size={16} className="text-[#64748B]" />
              <input autoFocus value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Jump to a page" className="h-10 flex-1 text-sm outline-none" />
              <button type="button" onClick={() => setCommandOpen(false)} aria-label="Close"><X size={16} /></button>
            </div>
            <ul className="mt-2 max-h-72 overflow-auto">
              {commandItems.map((item) => (
                <li key={item.to}>
                  <button type="button" className="block w-full rounded-lg px-3 py-2 text-left text-sm hover:bg-[#F8FAFC]" onClick={() => { navigate(item.to); setCommandOpen(false); setQuery(""); }}>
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
