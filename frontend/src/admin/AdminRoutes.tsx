import { Navigate, Route, Routes } from 'react-router-dom';
import { AdminLayout } from './layout/AdminLayout';
import { AdminLoginPage } from './pages/AdminLoginPage';
import { BookingsPage } from './pages/BookingsPage';
import { CatalogPage } from './pages/CatalogPage';
import { ContentPage } from './pages/ContentPage';
import { DashboardPage } from './pages/DashboardPage';
import { DirectoriesAndBloodPage } from './pages/DirectoriesAndBloodPage';
import { DisputesSupportPage } from './pages/DisputesSupportPage';
import { FinancePage } from './pages/FinancePage';
import { ConciergePage, EscalationsPage, LiveTripsPage } from './pages/OperationsSubPages';
import { PartnersPage, RidersPage, UsersPage } from './pages/PeopleDirectoriesPage';
import { ReportsPage, SettingsPage } from './pages/SettingsAndReportsPage';
import { StaffAndAuditPage } from './pages/StaffAndAuditPage';
import { VerificationPage } from './pages/VerificationPage';
import { AdminProvider, canAccessSection, useAdmin, type AdminSection } from './store/adminStore';

function RoleGuard({ section, element }: { section: AdminSection; element: React.ReactElement }) {
  const { auth } = useAdmin();
  if (!canAccessSection(auth.role, section)) {
    return (
      <div className="rounded-xl border border-hh-line bg-hh-surface p-6 text-sm text-hh-sub">
        Your active role does not have access to this section. Switch role in the topbar to preview.
      </div>
    );
  }
  return element;
}

function ProtectedAdminShell() {
  const { auth } = useAdmin();
  if (!auth.authenticated) {
    return <Navigate to="/admin/login" replace />;
  }
  return <AdminLayout />;
}

export function AdminRoutes() {
  return (
    <AdminProvider>
      <Routes>
        <Route path="login" element={<AdminLoginPage />} />
        <Route element={<ProtectedAdminShell />}>
          <Route index element={<RoleGuard section="dashboard" element={<DashboardPage />} />} />
          <Route path="verification" element={<RoleGuard section="verification" element={<VerificationPage />} />} />
          <Route path="partners" element={<RoleGuard section="partners" element={<PartnersPage />} />} />
          <Route path="riders" element={<RoleGuard section="riders" element={<RidersPage />} />} />
          <Route path="users" element={<RoleGuard section="users" element={<UsersPage />} />} />
          <Route path="bookings" element={<RoleGuard section="bookings" element={<BookingsPage />} />} />
          <Route path="concierge" element={<RoleGuard section="concierge" element={<ConciergePage />} />} />
          <Route path="live-trips" element={<RoleGuard section="live-trips" element={<LiveTripsPage />} />} />
          <Route path="escalations" element={<RoleGuard section="escalations" element={<EscalationsPage />} />} />
          <Route path="catalog" element={<RoleGuard section="catalog" element={<CatalogPage />} />} />
          <Route path="finance/settlements" element={<RoleGuard section="finance" element={<FinancePage />} />} />
          <Route path="disputes" element={<RoleGuard section="disputes" element={<DisputesSupportPage />} />} />
          <Route path="reports" element={<RoleGuard section="reports" element={<ReportsPage />} />} />
          <Route path="content/languages" element={<RoleGuard section="content" element={<ContentPage />} />} />
          <Route path="directories" element={<RoleGuard section="directories" element={<DirectoriesAndBloodPage />} />} />
          <Route path="staff" element={<RoleGuard section="staff" element={<StaffAndAuditPage />} />} />
          <Route path="settings" element={<RoleGuard section="settings" element={<SettingsPage />} />} />
        </Route>
      </Routes>
    </AdminProvider>
  );
}
