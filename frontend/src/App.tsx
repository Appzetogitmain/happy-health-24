import { BrowserRouter, Route, Routes } from 'react-router-dom';
import { Layout } from './components/Layout';
import { HomePage } from './pages/HomePage';
import { NotFoundPage } from './pages/NotFoundPage';
import { PortalPage } from './pages/PortalPage';

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route element={<Layout />}>
          <Route index element={<HomePage />} />
          <Route
            path="user"
            element={
              <PortalPage
                title="User portal"
                route="/user"
                description="Shell ready for patient and NRI family cluster flows."
                items={[
                  'Release 1: Doctors & WebRTC consultations',
                  'Release 1: Pharmacy orders & bidding',
                  'Release 1: Lab tests & health locker',
                  'Release 1: Ambulance dispatch (separate from 108/112)',
                ]}
              />
            }
          />
          <Route
            path="partner"
            element={
              <PortalPage
                title="Partner portal"
                route="/partner"
                description="Shell ready for healthcare providers and delegated desk staff."
                items={[
                  'KYC & licence expiry tracking',
                  '30-day slot management & consults',
                  'E-prescriptions & pharmacy bidding',
                  'GST invoices & TDS/TCS payout ledger',
                ]}
              />
            }
          />
          <Route
            path="rider"
            element={
              <PortalPage
                title="Rider portal"
                route="/rider"
                description="Shell ready for delivery riders, phlebotomists, home staff and drivers."
                note="Web SOW rule: live tracking is disabled by default on the web app and controlled via Admin settings."
                items={[
                  'Doorstep job queue & status updates',
                  'In-app two-way 4-digit OTP handshake',
                  'Vitals logs & handover proof',
                  'COD ledger & cash limit status',
                ]}
              />
            }
          />
          <Route
            path="admin"
            element={
              <PortalPage
                title="Admin panel"
                route="/admin"
                description="Shell ready for Globalize Healthcare staff (scope draft in docs/ADMIN-PANEL-SCOPE.md)."
                items={[
                  'Staff RBAC, 2-step login & audit log',
                  'Partner & rider verification queue',
                  'Bookings, Care Concierge & disputes',
                  'Finance ledger, content & platform flags',
                ]}
              />
            }
          />
          <Route path="*" element={<NotFoundPage />} />
        </Route>
      </Routes>
    </BrowserRouter>
  );
}
