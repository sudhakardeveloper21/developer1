import { lazy, Suspense } from "react";
import { Navigate, Route, Routes } from "react-router-dom";
import { LoadingState } from "./components/ui";
import { DashboardLayout } from "./layouts/DashboardLayout";
import { ClientPortalLayout } from "./layouts/ClientPortalLayout";
import { ADMIN_NAV, EMPLOYEE_NAV } from "./routes/nav";
import { HomePage } from "./pages/public/HomePage";
import { RequestReceivedPage } from "./pages/public/RequestReceivedPage";
import { PackagePublicPage, ServicesPage } from "./pages/public/CatalogPages";
import { LoginPage } from "./pages/auth/LoginPage";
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
  AdminContractDetailPage,
  AdminContractsPage,
  AdminDeliverablesPage,
  AdminEmployeeDetailPage,
  AdminEmployeesPage,
  AdminLeadDetailPage,
  AdminLeadsPage,
  AdminOrdersPage,
  AdminPaymentDetailPage,
  AdminServiceDetailPage,
  AdminServicesPage,
  AdminTaskDetailPage,
  AdminTasksPage,
} from "./pages/admin/AdminManagePages";
import { ReportsPage } from "./pages/shared/ReportsPage";
import { ProfilePage } from "./pages/shared/ProfilePage";
import { NotificationsPage } from "./pages/shared/NotificationsPage";
import { SettingsPage } from "./pages/shared/SettingsPage";
import { ClientOrdersPage } from "./pages/client/ClientOrdersPage";
import { ClientPackagePage } from "./pages/client/ClientPackagePage";
import { ClientTasksPage } from "./pages/client/ClientTasksPage";
import { ClientTaskDetailPage } from "./pages/client/ClientTaskDetailPage";
import { ClientOrderDetailPage } from "./pages/client/ClientOrderDetailPage";
import { ClientPaymentsPage } from "./pages/client/ClientPaymentsPage";
import { ClientContractsPage } from "./pages/client/ClientContractsPage";
import { ClientDeliverablesPage } from "./pages/client/ClientDeliverablesPage";
import { ClientExplorePage, ClientSettingsPage, ClientSupportPage } from "./pages/client/ClientPortalPages";
import { ClientApprovalsPage } from "./pages/client/ClientApprovalsPage";
import { SubscriptionDetailPage } from "./pages/admin/SubscriptionDetailPage";
import { EmployeeTaskDetailPage } from "./pages/employee/EmployeeTaskDetailPage";
import { EmployeeTasksPage } from "./pages/employee/EmployeeTasksPage";
import { EmployeeOrderDetailPage } from "./pages/employee/EmployeeOrderDetailPage";
import { AdminDepartmentDetailPage, AdminDepartmentsPage, AdminJobRoleDetailPage, AdminJobRolesPage } from "./pages/admin/AdminOrgPages";

const ADMIN_REPORTS: Array<[string, string]> = [
  ["clients", "Client report"],
  ["subscriptions", "Subscription report"],
  ["orders", "Order report"],
  ["tasks", "Task report"],
  ["revenue", "Revenue report"],
  ["payments", "Payment report"],
  ["outstanding", "Outstanding payments report"],
  ["workload", "Employee workload report"],
];

const CLIENT_REPORTS: Array<[string, string]> = [
  ["monthly", "Monthly work summary"],
  ["tasks", "Task progress report"],
  ["orders", "Order progress report"],
  ["deliverables", "Completed deliverables report"],
  ["usage", "Subscription usage report"],
  ["payments", "Payment statement"],
  ["outstanding", "Outstanding balance report"],
];

export function App() {
  return (
    <Suspense fallback={<LoadingState />}>
    <Routes>
      <Route path="/" element={<HomePage />} />
      <Route path="/services" element={<ServicesPage />} />
      <Route path="/packages/:slug" element={<PackagePublicPage />} />
      <Route path="/request-received/:id" element={<RequestReceivedPage />} />
      <Route path="/login" element={<LoginPage />} />
      <Route path="/login/otp" element={<OtpLoginPage />} />
      <Route path="/forgot-password" element={<ForgotPasswordPage />} />
      <Route path="/reset-password" element={<ResetPasswordPage />} />
      <Route path="/activate/:token" element={<ActivatePage />} />
      <Route path="/password-change/:token" element={<PasswordChangePage />} />

      <Route path="/admin" element={<DashboardLayout workspace="Admin Workspace" items={ADMIN_NAV} portal="/admin" />}>
        <Route index element={<AdminDashboard />} />
        <Route path="subscription-requests" element={<ResourceListPage title="Subscription Requests" endpoint="/api/admin/subscription-requests" detailBase="/admin/subscription-requests" columns={[{ key: "publicId", label: "Application" }, { key: "fullName", label: "Name" }, { key: "businessName", label: "Business" }, { key: "packageName", label: "Package" }, { key: "status", label: "Status", status: true }]} />} />
        <Route path="subscription-requests/:id" element={<SubscriptionRequestDetailPage />} />
        <Route path="subscriptions" element={<ResourceListPage title="Subscriptions" endpoint="/api/admin/subscriptions" detailBase="/admin/subscriptions" columns={[{ key: "publicId", label: "Subscription" }, { key: "clientName", label: "Client" }, { key: "packageSnapshotName", label: "Package" }, { key: "agreedPrice", label: "Agreed price", money: true }, { key: "status", label: "Status", status: true }]} />} />
        <Route path="subscriptions/:id" element={<SubscriptionDetailPage />} />
        <Route path="leads" element={<AdminLeadsPage />} />
        <Route path="leads/:id" element={<AdminLeadDetailPage />} />
        <Route path="clients" element={<AdminClientsPage />} />
        <Route path="clients/:id" element={<AdminClientDetailPage />} />
        <Route path="employees" element={<AdminEmployeesPage />} />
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
        <Route path="production" element={<ResourceListPage title="Production" endpoint="/api/admin/production" detailBase="/admin/tasks" columns={[{ key: "publicId", label: "Task" }, { key: "title", label: "Title" }, { key: "status", label: "Status", status: true }]} />} />
        <Route path="approvals" element={<ResourceListPage title="Approvals" endpoint="/api/admin/approvals" detailBase="/admin/tasks" columns={[{ key: "publicId", label: "Task" }, { key: "title", label: "Title" }, { key: "status", label: "Status", status: true }]} />} />
        <Route path="deliverables" element={<AdminDeliverablesPage />} />
        <Route path="services" element={<AdminServicesPage />} />
        <Route path="services/:id" element={<AdminServiceDetailPage />} />
        <Route path="packages" element={<AdminPackagesPage />} />
        <Route path="packages/:id" element={<PackageDetailPage />} />
        <Route path="payments" element={<AdminPaymentsPage />} />
        <Route path="payments/:id" element={<AdminPaymentDetailPage />} />
        <Route path="contracts" element={<AdminContractsPage />} />
        <Route path="contracts/:id" element={<AdminContractDetailPage />} />
        <Route path="reports" element={<ReportsPage endpoint="/api/admin/reports" kinds={ADMIN_REPORTS} />} />
        <Route path="notifications" element={<NotificationsPage endpoint="/api/admin/notifications" readAllEndpoint="/api/admin/notifications/read-all" />} />
        <Route path="activity" element={<ResourceListPage title="Activity Logs" endpoint="/api/admin/activity" idKey="id" columns={[{ key: "event", label: "Action" }, { key: "message", label: "Target" }, { key: "createdAt", label: "Timestamp" }]} />} />
        <Route path="settings" element={<AdminSettingsPage />} />
        <Route path="profile" element={<ProfilePage />} />
      </Route>

      <Route path="/employee" element={<DashboardLayout workspace="Employee Workspace" items={EMPLOYEE_NAV} portal="/employee" />}>
        <Route index element={<EmployeeDashboard />} />
        <Route path="subscription-requests" element={<ResourceListPage title="Subscription Requests" endpoint="/api/admin/subscription-requests" detailBase="/employee/subscription-requests" columns={[{ key: "publicId", label: "Application" }, { key: "fullName", label: "Name" }, { key: "businessName", label: "Business" }, { key: "packageName", label: "Package" }, { key: "status", label: "Status", status: true }]} />} />
        <Route path="subscription-requests/:id" element={<SubscriptionRequestDetailPage />} />
        <Route path="leads" element={<AdminLeadsPage />} />
        <Route path="leads/:id" element={<AdminLeadDetailPage />} />
        <Route path="clients" element={<AdminClientsPage />} />
        <Route path="clients/:id" element={<AdminClientDetailPage />} />
        <Route path="employees" element={<AdminEmployeesPage />} />
        <Route path="employees/:id" element={<AdminEmployeeDetailPage />} />
        <Route path="departments" element={<AdminDepartmentsPage />} />
        <Route path="departments/:id" element={<AdminDepartmentDetailPage />} />
        <Route path="job-roles" element={<AdminJobRolesPage />} />
        <Route path="job-roles/:id" element={<AdminJobRoleDetailPage />} />
        <Route path="services" element={<AdminServicesPage />} />
        <Route path="services/:id" element={<AdminServiceDetailPage />} />
        <Route path="packages" element={<AdminPackagesPage />} />
        <Route path="packages/:id" element={<PackageDetailPage />} />
        <Route path="payments" element={<AdminPaymentsPage />} />
        <Route path="payments/:id" element={<AdminPaymentDetailPage />} />
        <Route path="contracts" element={<AdminContractsPage />} />
        <Route path="contracts/:id" element={<AdminContractDetailPage />} />
        <Route path="reports" element={<ReportsPage endpoint="/api/admin/reports" kinds={ADMIN_REPORTS} />} />
        <Route path="tasks" element={<EmployeeTasksPage />} />
        <Route path="tasks/:id" element={<EmployeeTaskDetailPage />} />
        <Route path="orders" element={<ResourceListPage title="Assigned Orders" endpoint="/api/employee/orders" detailBase="/employee/orders" columns={[{ key: "publicId", label: "Order" }, { key: "title", label: "Title" }, { key: "clientName", label: "Client" }, { key: "workflowStage", label: "Stage", status: true }]} />} />
        <Route path="orders/:id" element={<EmployeeOrderDetailPage />} />
        <Route path="production" element={<ResourceListPage title="Production Board" endpoint="/api/employee/production" detailBase="/employee/tasks" columns={[{ key: "publicId", label: "Task" }, { key: "title", label: "Title" }, { key: "status", label: "Status", status: true }]} />} />
        <Route path="calendar" element={<ResourceListPage title="Calendar" endpoint="/api/employee/calendar" detailBase="/employee/tasks" columns={[{ key: "publicId", label: "Task" }, { key: "title", label: "Title" }, { key: "expectedDeliveryDate", label: "Due" }]} />} />
        <Route path="deliverables" element={<ResourceListPage title="Deliverables" endpoint="/api/employee/deliverables" columns={[{ key: "publicId", label: "Deliverable" }, { key: "title", label: "Title" }, { key: "releaseStatus", label: "Status", status: true }]} />} />
        <Route path="revisions" element={<ResourceListPage title="Revisions" endpoint="/api/employee/revisions" idKey="id" columns={[{ key: "feedback", label: "Feedback" }, { key: "createdAt", label: "Requested" }]} />} />
        <Route path="time-logs" element={<ResourceListPage title="Time logs" endpoint="/api/employee/time-logs" idKey="id" columns={[{ key: "orderId", label: "Order" }, { key: "minutes", label: "Minutes" }, { key: "note", label: "Note" }, { key: "createdAt", label: "Logged" }]} />} />
        <Route path="credit-logs" element={<ResourceListPage title="Credit logs" endpoint="/api/employee/credit-logs" idKey="id" columns={[{ key: "orderId", label: "Order" }, { key: "credits", label: "Credits" }, { key: "note", label: "Note" }, { key: "createdAt", label: "Logged" }]} />} />
        <Route path="notifications" element={<NotificationsPage endpoint="/api/employee/notifications" readAllEndpoint="/api/employee/notifications/read-all" />} />
        <Route path="profile" element={<ProfilePage />} />
        <Route path="settings" element={<SettingsPage title="Settings" description="Workspace preferences for your employee account." />} />
      </Route>

      <Route path="/client" element={<ClientPortalLayout />}>
        <Route index element={<ClientDashboard />} />
        <Route path="explore" element={<ClientExplorePage />} />
        <Route path="package" element={<ClientPackagePage />} />
        <Route path="orders" element={<ClientOrdersPage />} />
        <Route path="orders/:id" element={<ClientOrderDetailPage />} />
        <Route path="tasks" element={<ClientTasksPage />} />
        <Route path="tasks/:id" element={<ClientTaskDetailPage />} />
        <Route path="deliverables" element={<ClientDeliverablesPage />} />
        <Route path="approvals" element={<ClientApprovalsPage />} />
        <Route path="payments" element={<ClientPaymentsPage />} />
        <Route path="contracts" element={<ClientContractsPage />} />
        <Route path="reports" element={<ReportsPage endpoint="/api/client/reports" kinds={CLIENT_REPORTS} />} />
        <Route path="notifications" element={<NotificationsPage endpoint="/api/client/notifications" readAllEndpoint="/api/client/notifications/read-all" />} />
        <Route path="profile" element={<ProfilePage />} />
        <Route path="settings" element={<ClientSettingsPage />} />
        <Route path="support" element={<ClientSupportPage />} />
      </Route>

      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
    </Suspense>
  );
}
