import { NavLink, Outlet, useNavigate } from "react-router-dom";
import { useEffect, useState } from "react";
import { api } from "../api";
import { useSession } from "../hooks/useSession";
import { LoadingState } from "../components/LoadingState";

const PRIMARY = [
  { to: "/client", label: "Dashboard" },
  { to: "/client/package", label: "My package" },
  { to: "/client/orders", label: "My orders" },
  { to: "/client/tasks", label: "Tasks" },
  { to: "/client/deliverables", label: "Deliverables" },
  { to: "/client/payments", label: "Payments" },
  { to: "/client/contracts", label: "Contracts" },
  { to: "/client/reports", label: "Reports" },
];

export function ClientPortalLayout() {
  const session = useSession();
  const navigate = useNavigate();
  const [accountOpen, setAccountOpen] = useState(false);

  useEffect(() => {
    if (session.isLoading) return;
    if (session.error || !session.data) {
      navigate("/login", { replace: true });
      return;
    }
    if (session.data.portal !== "/client") navigate(session.data.portal, { replace: true });
  }, [session.isLoading, session.error, session.data, navigate]);

  if (session.isLoading || session.error || !session.data) return <LoadingState />;

  async function logout() {
    await api("/api/auth/logout", { method: "POST", body: "{}" });
    navigate("/login");
  }

  return (
    <div className="min-h-screen bg-[#F6EDED] text-[#172334]">
      <header className="bg-[#163C6D] text-white">
        <div className="mx-auto flex h-20 w-[min(1440px,90%)] items-center justify-between">
          <NavLink to="/client" className="leading-tight">
            <span className="block font-semibold">Content Club</span>
            <span className="block text-[11px] uppercase tracking-[0.14em] text-[#6E95D1]">by Urban Nexus</span>
          </NavLink>
          <nav className="hidden items-center gap-4 text-sm lg:flex">
            {PRIMARY.map((item) => (
              <NavLink key={item.to} to={item.to} end={item.to === "/client"} className={({ isActive }) => (isActive ? "font-semibold" : "")}>{item.label}</NavLink>
            ))}
            <NavLink to="/client/explore">Buy more</NavLink>
            <div className="relative">
              <button type="button" className="font-semibold" onClick={() => setAccountOpen(!accountOpen)}>{session.data.company || session.data.name}</button>
              {accountOpen ? (
                <div className="absolute right-0 mt-2 w-52 rounded-xl bg-white py-2 text-sm text-[#172334] shadow-lg">
                  <NavLink className="block px-4 py-2 hover:bg-[#F6EDED]" to="/client/profile" onClick={() => setAccountOpen(false)}>My profile</NavLink>
                  <NavLink className="block px-4 py-2 hover:bg-[#F6EDED]" to="/client/settings" onClick={() => setAccountOpen(false)}>Account settings</NavLink>
                  <NavLink className="block px-4 py-2 hover:bg-[#F6EDED]" to="/client/payments" onClick={() => setAccountOpen(false)}>Billing and invoices</NavLink>
                  <NavLink className="block px-4 py-2 hover:bg-[#F6EDED]" to="/client/notifications" onClick={() => setAccountOpen(false)}>Notifications</NavLink>
                  <NavLink className="block px-4 py-2 hover:bg-[#F6EDED]" to="/client/approvals" onClick={() => setAccountOpen(false)}>Approvals</NavLink>
                  <NavLink className="block px-4 py-2 hover:bg-[#F6EDED]" to="/client/support" onClick={() => setAccountOpen(false)}>Support</NavLink>
                  <button className="block w-full px-4 py-2 text-left hover:bg-[#F6EDED]" type="button" onClick={logout}>Sign out</button>
                </div>
              ) : null}
            </div>
          </nav>
        </div>
      </header>
      <main className="mx-auto w-[min(1440px,90%)] py-8">
        <nav className="mb-4 flex flex-wrap gap-3 text-sm lg:hidden">
          {PRIMARY.map((item) => <NavLink key={item.to} to={item.to}>{item.label}</NavLink>)}
          <NavLink to="/client/explore">Buy more</NavLink>
          <NavLink to="/client/profile">My profile</NavLink>
          <button type="button" onClick={logout}>Sign out</button>
        </nav>
        <Outlet />
      </main>
    </div>
  );
}
