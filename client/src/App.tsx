import { lazy, Suspense } from "react";
import { Navigate, Route, Routes } from "react-router-dom";
import { LoadingState } from "./components/ui";
import { DashboardLayout } from "./layouts/DashboardLayout";
import { ClientPortalLayout } from "./layouts/ClientPortalLayout";
import { ADMIN_NAV, EMPLOYEE_NAV } from "./routes/nav";
import { HomePage } from "./pages/public/HomePage";
import { RequestReceivedPage } from "./pages/public/RequestReceivedPage";
import { PackagePublicPage, ServicesPage } from "./pages/public/CatalogPages";
import { ContactPage, PrivacyPage, RefundPolicyPage, TermsPage } from "./pages/public/LegalPages";
import { LoginPage } from "./pages/auth/LoginPage";
import { MfaSetupPage, MfaVerifyPage } from "./pages/auth/MfaPages";
import { AdminSecurityPage } from "./pages/admin/AdminSecurityPage";
import { OtpLoginPage } from "./pages/auth/OtpLoginPage";
import { ForgotPasswordPage } from "./pages/auth/ForgotPasswordPage";
import { ResetPasswordPage } from "./pages/auth/ResetPasswordPage";
import { ActivatePage } from "./pages/auth/ActivatePage";
import { PasswordChangePage } from "./pages/auth/PasswordChangePage";
import { ClientDashboard } from "./pages/client/ClientDashboard";
const AdminDashboard = lazy(() => import("./pages/admin/AdminDashboard").then((module) => ({ default: module.AdminDashboard })));
import { EmployeeDashboard } from "./pages/employee/EmployeeDashboard";
import { ResourceListPage } from "./pages/shared/ResourceListPage";
import { SubscriptionRequestDetailPage } from "./pages/admin/SubscriptionRequestDetailPage";
import { PackageDetailPage } from "./pages/admin/PackageDetailPage";
import { AdminPackagesPage } from "./pages/admin/AdminPackagesPage";
import { AdminPaymentsPage } from "./pages/admin/AdminPaymentsPage";
import { AdminOrderDetailPage } from "./pages/admin/AdminOrderDetailPage";
import { AdminSettingsPage } from "./pages/admin/AdminSettingsPage";
import {
  AdminAdministratorDetailPage,
  AdminAdministratorsPage,
  AdminClientDetailPage,
  AdminClientsPage,
  AdminEmployeeDetailPage,
  AdminEmployeesPage,
  AdminOrdersPage,
  AdminPaymentDetailPage,
  AdminTaskDetailPage,
  AdminTasksPage,
} from "./pages/admin/AdminManagePages";
import { ProfilePage } from "./pages/shared/ProfilePage";
import { NotificationsPage } from "./pages/shared/NotificationsPage";
import { ClientOrdersPage } from "./pages/client/ClientOrdersPage";
import { ClientOrderDetailPage } from "./pages/client/ClientOrderDetailPage";
import { ClientTaskDetailPage } from "./pages/client/ClientTaskDetailPage";
import { ClientPaymentsPage } from "./pages/client/ClientPaymentsPage";
import { ClientSupportPage } from "./pages/client/ClientPortalPages";
import { SubscriptionDetailPage } from "./pages/admin/SubscriptionDetailPage";
import { EmployeeTaskDetailPage } from "./pages/employee/EmployeeTaskDetailPage";
import { EmployeeTasksPage } from "./pages/employee/EmployeeTasksPage";
import { EmployeeOrderDetailPage } from "./pages/employee/EmployeeOrderDetailPage";
import { AdminDepartmentDetailPage, AdminDepartmentsPage, AdminJobRoleDetailPage, AdminJobRolesPage } from "./pages/admin/AdminOrgPages";

export function App() {
  return (
    <Suspense fallback={<LoadingState />}>
    <Routes>
      <Route path="/" element={<HomePage />} />
      <Route path="/services" element={<ServicesPage />} />
      <Route path="/packages/:slug" element={<PackagePublicPage />} />
      <Route path="/request-received/:id" element={<RequestReceivedPage />} />
      <Route path="/terms" element={<TermsPage />} />
      <Route path="/privacy" element={<PrivacyPage />} />
      <Route path="/refund-policy" element={<RefundPolicyPage />} />
      <Route path="/contact" element={<ContactPage />} />
      <Route path="/login" element={<LoginPage />} />
      <Route path="/mfa" element={<MfaVerifyPage />} />
      <Route path="/mfa/setup" element={<MfaSetupPage />} />
      <Route path="/login/otp" element={<OtpLoginPage />} />
      <Route path="/forgot-password" element={<ForgotPasswordPage />} />
      <Route path="/reset-password" element={<ResetPasswordPage />} />
      <Route path="/activate/:token" element={<ActivatePage />} />
      <Route path="/password-change/:token" element={<PasswordChangePage />} />

      <Route path="/admin" element={<DashboardLayout workspace="Admin Workspace" items={ADMIN_NAV} portal="/admin" />}>
        <Route index element={<AdminDashboard />} />
        <Route path="requests" element={<ResourceListPage title="Requests" endpoint="/api/admin/subscription-requests" detailBase="/admin/subscription-requests" emptyTitle="No requests" emptyMessage="New enquiries will appear here." columns={[{ key: "publicId", label: "Request" }, { key: "fullName", label: "Name" }, { key: "businessName", label: "Business" }, { key: "packageName", label: "Package" }, { key: "status", label: "Status", status: true }]} />} />
        <Route path="subscription-requests" element={<Navigate to="/admin/requests" replace />} />
        <Route path="subscription-requests/:id" element={<SubscriptionRequestDetailPage />} />
        <Route path="subscriptions" element={<ResourceListPage title="Subscriptions" endpoint="/api/admin/subscriptions" detailBase="/admin/subscriptions" columns={[{ key: "publicId", label: "Subscription" }, { key: "clientName", label: "Client" }, { key: "packageSnapshotName", label: "Package" }, { key: "agreedPrice", label: "Agreed price", money: true }, { key: "status", label: "Status", status: true }]} />} />
        <Route path="subscriptions/:id" element={<SubscriptionDetailPage />} />
        <Route path="leads" element={<Navigate to="/admin/requests" replace />} />
        <Route path="clients" element={<AdminClientsPage />} />
        <Route path="clients/:id" element={<AdminClientDetailPage />} />
        <Route path="team" element={<AdminEmployeesPage />} />
        <Route path="employees" element={<Navigate to="/admin/team" replace />} />
        <Route path="employees/:id" element={<AdminEmployeeDetailPage />} />
        <Route path="departments" element={<AdminDepartmentsPage />} />
        <Route path="departments/:id" element={<AdminDepartmentDetailPage />} />
        <Route path="job-roles" element={<AdminJobRolesPage />} />
        <Route path="job-roles/:id" element={<AdminJobRoleDetailPage />} />
        <Route path="administrators" element={<AdminAdministratorsPage />} />
        <Route path="administrators/:id" element={<AdminAdministratorDetailPage />} />
        <Route path="orders" element={<AdminOrdersPage />} />
        <Route path="orders/:id" element={<AdminOrderDetailPage />} />
        <Route path="tasks" element={<AdminTasksPage />} />
        <Route path="tasks/:id" element={<AdminTaskDetailPage />} />
        <Route path="packages" element={<AdminPackagesPage />} />
        <Route path="packages/:id" element={<PackageDetailPage />} />
        <Route path="payments" element={<AdminPaymentsPage />} />
        <Route path="payments/:id" element={<AdminPaymentDetailPage />} />
        <Route path="notifications" element={<NotificationsPage endpoint="/api/admin/notifications" readAllEndpoint="/api/admin/notifications/read-all" />} />
        <Route path="activity" element={<ResourceListPage title="Activity Logs" endpoint="/api/admin/activity" idKey="id" columns={[{ key: "event", label: "Action" }, { key: "message", label: "Target" }, { key: "createdAt", label: "Timestamp" }]} />} />
        <Route path="settings" element={<AdminSettingsPage />} />
        <Route path="security" element={<AdminSecurityPage />} />
        <Route path="profile" element={<ProfilePage />} />
      </Route>

      <Route path="/employee" element={<DashboardLayout workspace="Team" items={EMPLOYEE_NAV} portal="/employee" />}>
        <Route index element={<EmployeeDashboard />} />
        <Route path="orders/:id" element={<EmployeeOrderDetailPage />} />
        <Route path="tasks" element={<EmployeeTasksPage />} />
        <Route path="tasks/:id" element={<EmployeeTaskDetailPage />} />
        <Route path="calendar" element={<ResourceListPage title="Calendar" endpoint="/api/employee/calendar" detailBase="/employee/tasks" emptyTitle="No due dates" emptyMessage="Assigned work with a due date will appear here." columns={[{ key: "publicId", label: "Task" }, { key: "title", label: "Title" }, { key: "expectedDeliveryDate", label: "Due" }]} />} />
        <Route path="time" element={<ResourceListPage title="My time and credits" endpoint="/api/employee/time-logs" idKey="id" emptyTitle="No time logged" emptyMessage="Hours you log on assigned orders will appear here." columns={[{ key: "orderId", label: "Order" }, { key: "minutes", label: "Minutes" }, { key: "note", label: "Note" }, { key: "createdAt", label: "Logged" }]} />} />
        <Route path="profile" element={<ProfilePage />} />
        <Route path="notifications" element={<NotificationsPage endpoint="/api/employee/notifications" readAllEndpoint="/api/employee/notifications/read-all" />} />
        <Route path="*" element={<Navigate to="/employee" replace />} />
      </Route>

      <Route path="/client" element={<ClientPortalLayout />}>
        <Route index element={<ClientDashboard />} />
        <Route path="orders" element={<ClientOrdersPage />} />
        <Route path="orders/:id" element={<ClientOrderDetailPage />} />
        <Route path="tasks/:id" element={<ClientTaskDetailPage />} />
        <Route path="invoices" element={<ClientPaymentsPage />} />
        <Route path="payments" element={<Navigate to="/client/invoices" replace />} />
        <Route path="help" element={<ClientSupportPage />} />
        <Route path="support" element={<Navigate to="/client/help" replace />} />
        <Route path="profile" element={<ProfilePage />} />
        <Route path="notifications" element={<NotificationsPage endpoint="/api/client/notifications" readAllEndpoint="/api/client/notifications/read-all" />} />
        <Route path="settings" element={<Navigate to="/client/profile" replace />} />
        <Route path="*" element={<Navigate to="/client" replace />} />
      </Route>

      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
    </Suspense>
  );
}
