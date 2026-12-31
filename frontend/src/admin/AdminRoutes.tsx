import { Navigate, Route, Routes } from 'react-router-dom';
import { AdminLayout } from './layout/AdminLayout';
import { AdminLoginPage } from './pages/AdminLoginPage';
import { BookingsPage } from './pages/BookingsPage';
import { CatalogPage } from './pages/CatalogPage';
import { CommercialPage } from './pages/CommercialPage';
import { ContentPage } from './pages/ContentPage';
import { DashboardPage } from './pages/DashboardPage';
import { DirectoriesAndBloodPage } from './pages/DirectoriesAndBloodPage';
import { DisputesSupportPage } from './pages/DisputesSupportPage';
import { BookingDetailPage, CampDetailPage, ConciergeDetailPage, CustomerDetailPage, DeletionDetailPage, DisputeDetailPage, IncidentDetailPage, PartnerAdDetailPage, PartnerDetailPage, RefundDetailPage, ReviewDetailPage, RiderDetailPage, SettlementDetailPage, SupportTicketDetailPage, TripDetailPage } from './pages/EntityDetailPages';
import { FinancePage } from './pages/FinancePage';
import { LiveRiderDetailPage, LiveUserDetailPage } from './pages/AccountDetailPages';
import { LiveEmptyDirectoryView } from './pages/LiveAdminViews';
import { ConciergePage, EscalationsPage, LiveTripsPage } from './pages/OperationsSubPages';
import { PartnersPage, RidersPage, UsersPage } from './pages/PeopleDirectoriesPage';
import { ReportsPage, SettingsPage } from './pages/SettingsAndReportsPage';
import { ServiceAdminPage } from './pages/ServiceAdminPage';
import { AdPlacementDetailPage, AuditEntryDetailPage, BannerDetailPage, BloodBankDetailPage, BranchDetailPage, CampaignDetailPage, CodReceiptDetailPage, CommercialPlanDetailPage, DirectoryDetailPage, FamilyMemberDetailPage, InvoiceDetailPage, LabTestDetailPage, LegalVersionDetailPage, MembershipDetailPage, QuickActionDetailPage, ResaleDetailPage, ServiceCategoryDetailPage, SpecialtyDetailPage, StaffDetailPage, SubscriptionDetailPage, TemplateDetailPage, TranslationDetailPage, VehicleDetailPage } from './pages/SecondaryDetailPages';
import { StaffAndAuditPage } from './pages/StaffAndAuditPage';
import { VerificationPage } from './pages/VerificationPage';
import { AdminProvider, canAccessSection, useAdmin, type AdminSection } from './store/adminStore';

function RoleGuard({
  section,
  element,
  demoOnly = false,
}: {
  section: AdminSection;
  element: React.ReactElement;
  demoOnly?: boolean;
}) {
  const { auth, authMode } = useAdmin();
  if (!canAccessSection(auth.role, section)) {
    return (
      <div className="rounded-xl border border-hh-line bg-hh-surface p-6 text-sm text-hh-sub">
        Your active staff role does not have access to this section. Sign in with an authorized staff account.
      </div>
    );
  }
  if (demoOnly && authMode === 'server') {
    return <LiveEmptyDirectoryView title="Record detail" />;
  }
  return element;
}

function LiveOrDemoRoute({ live, demo }: { live: React.ReactElement; demo: React.ReactElement }) {
  const { authMode } = useAdmin();
  return authMode === 'server' ? live : demo;
}

function ProtectedAdminShell() {
  const { auth, authMode, authReady, state } = useAdmin();
  if (!authReady) {
    return (
      <div className="min-h-screen bg-hh-bg flex items-center justify-center text-sm text-hh-sub">
        Checking session...
      </div>
    );
  }
  const allowed =
    authMode === 'server'
      ? auth.authenticated
      : auth.authenticated &&
        state.staff.some(s => s.active && s.email === auth.actorEmail && s.role === auth.role);
  if (!allowed) {
    return <Navigate to="/admin/login" replace />;
  }
  return <AdminLayout />;
}

export function AdminRoutes() {
  return (
    <AdminProvider>
      <div className="hh-admin min-h-screen bg-hh-bg text-hh-ink antialiased">
        <Routes>
        <Route path="login" element={<AdminLoginPage />} />
        <Route element={<ProtectedAdminShell />}>
          <Route index element={<RoleGuard section="dashboard" element={<DashboardPage />} />} />
          <Route path="verification" element={<RoleGuard section="verification" element={<VerificationPage />} />} />
          <Route path="partners" element={<RoleGuard section="partners" element={<PartnersPage key="all" mode="all" />} />} />
          <Route path="partners/active" element={<RoleGuard section="partners" element={<PartnersPage key="active" mode="active" />} />} />
          <Route path="partners/pending" element={<RoleGuard section="partners" element={<PartnersPage key="pending" mode="pending" />} />} />
          <Route path="partners/:id" element={<RoleGuard demoOnly section="partners" element={<PartnerDetailPage />} />} />
          <Route path="branches/:id" element={<RoleGuard demoOnly section="partners" element={<BranchDetailPage />} />} />
          <Route path="riders" element={<RoleGuard section="riders" element={<RidersPage />} />} />
          <Route path="riders/:id" element={<RoleGuard section="riders" element={<LiveOrDemoRoute live={<LiveRiderDetailPage />} demo={<RiderDetailPage />} />} />} />
          <Route path="vehicles/:id" element={<RoleGuard demoOnly section="riders" element={<VehicleDetailPage />} />} />
          <Route path="users" element={<RoleGuard section="users" element={<UsersPage />} />} />
          <Route path="users/:id" element={<RoleGuard section="users" element={<LiveOrDemoRoute live={<LiveUserDetailPage />} demo={<CustomerDetailPage />} />} />} />
          <Route path="family/:id" element={<RoleGuard demoOnly section="users" element={<FamilyMemberDetailPage />} />} />
          <Route path="bookings" element={<RoleGuard section="bookings" element={<BookingsPage />} />} />
          <Route path="bookings/:id" element={<RoleGuard demoOnly section="bookings" element={<BookingDetailPage />} />} />
          <Route path="concierge" element={<RoleGuard section="concierge" element={<ConciergePage />} />} />
          <Route path="concierge/:id" element={<RoleGuard demoOnly section="concierge" element={<ConciergeDetailPage />} />} />
          <Route path="live-trips" element={<RoleGuard section="live-trips" element={<LiveTripsPage />} />} />
          <Route path="live-trips/:id" element={<RoleGuard demoOnly section="live-trips" element={<TripDetailPage />} />} />
          <Route path="escalations" element={<RoleGuard section="escalations" element={<EscalationsPage />} />} />
          <Route path="escalations/:id" element={<RoleGuard demoOnly section="escalations" element={<IncidentDetailPage />} />} />
          <Route path="catalog" element={<RoleGuard section="catalog" element={<CatalogPage />} />} />
          <Route path="services/:slug" element={<RoleGuard section="catalog" element={<ServiceAdminPage />} />} />
          <Route path="catalog/specialties/:id" element={<RoleGuard demoOnly section="catalog" element={<SpecialtyDetailPage />} />} />
          <Route path="catalog/lab-tests/:id" element={<RoleGuard demoOnly section="catalog" element={<LabTestDetailPage />} />} />
          <Route path="catalog/categories/:id" element={<RoleGuard demoOnly section="catalog" element={<ServiceCategoryDetailPage />} />} />
          <Route path="catalog/quick-actions/:id" element={<RoleGuard demoOnly section="catalog" element={<QuickActionDetailPage />} />} />
          <Route path="finance/settlements" element={<RoleGuard section="finance" element={<FinancePage />} />} />
          <Route path="finance/settlements/:id" element={<RoleGuard demoOnly section="finance" element={<SettlementDetailPage />} />} />
          <Route path="finance/cod/:id" element={<RoleGuard demoOnly section="finance" element={<CodReceiptDetailPage />} />} />
          <Route path="finance/invoices/:id" element={<RoleGuard demoOnly section="finance" element={<InvoiceDetailPage />} />} />
          <Route path="finance/refunds/:id" element={<RoleGuard demoOnly section="finance" element={<RefundDetailPage />} />} />
          <Route path="finance/commercial" element={<RoleGuard section="finance" element={<CommercialPage />} />} />
          <Route path="finance/commercial/plans/:id" element={<RoleGuard demoOnly section="finance" element={<CommercialPlanDetailPage />} />} />
          <Route path="finance/commercial/campaigns/:id" element={<RoleGuard demoOnly section="finance" element={<CampaignDetailPage />} />} />
          <Route path="finance/commercial/bills/:id" element={<RoleGuard demoOnly section="finance" element={<SubscriptionDetailPage />} />} />
          <Route path="finance/commercial/memberships/:id" element={<RoleGuard demoOnly section="finance" element={<MembershipDetailPage />} />} />
          <Route path="disputes" element={<RoleGuard section="disputes" element={<DisputesSupportPage />} />} />
          <Route path="disputes/:id" element={<RoleGuard demoOnly section="disputes" element={<DisputeDetailPage />} />} />
          <Route path="support/:id" element={<RoleGuard demoOnly section="disputes" element={<SupportTicketDetailPage />} />} />
          <Route path="reviews/:id" element={<RoleGuard demoOnly section="disputes" element={<ReviewDetailPage />} />} />
          <Route path="deletions/:id" element={<RoleGuard demoOnly section="disputes" element={<DeletionDetailPage />} />} />
          <Route path="reports" element={<RoleGuard section="reports" element={<ReportsPage />} />} />
          <Route path="content/languages" element={<RoleGuard section="content" element={<ContentPage />} />} />
          <Route path="content/camps/:id" element={<RoleGuard demoOnly section="content" element={<CampDetailPage />} />} />
          <Route path="content/ads/:id" element={<RoleGuard demoOnly section="content" element={<PartnerAdDetailPage />} />} />
          <Route path="content/placements/:id" element={<RoleGuard demoOnly section="content" element={<AdPlacementDetailPage />} />} />
          <Route path="content/banners/:id" element={<RoleGuard demoOnly section="content" element={<BannerDetailPage />} />} />
          <Route path="content/translations/:id" element={<RoleGuard demoOnly section="content" element={<TranslationDetailPage />} />} />
          <Route path="content/templates/:id" element={<RoleGuard demoOnly section="content" element={<TemplateDetailPage />} />} />
          <Route path="content/legal/:id" element={<RoleGuard demoOnly section="content" element={<LegalVersionDetailPage />} />} />
          <Route path="directories" element={<RoleGuard section="directories" element={<DirectoriesAndBloodPage />} />} />
          <Route path="directories/entries/:id" element={<RoleGuard demoOnly section="directories" element={<DirectoryDetailPage />} />} />
          <Route path="directories/blood/:id" element={<RoleGuard demoOnly section="directories" element={<BloodBankDetailPage />} />} />
          <Route path="directories/resale/:id" element={<RoleGuard demoOnly section="directories" element={<ResaleDetailPage />} />} />
          <Route path="staff" element={<RoleGuard section="staff" element={<StaffAndAuditPage />} />} />
          <Route path="staff/:id" element={<RoleGuard demoOnly section="staff" element={<StaffDetailPage />} />} />
          <Route path="staff/audit/:id" element={<RoleGuard demoOnly section="staff" element={<AuditEntryDetailPage />} />} />
          <Route path="settings" element={<RoleGuard section="settings" element={<SettingsPage />} />} />
        </Route>
        </Routes>
      </div>
    </AdminProvider>
  );
}
