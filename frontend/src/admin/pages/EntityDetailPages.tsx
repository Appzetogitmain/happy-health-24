import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { PageHeader, ReasonModal, StatCard, StatusBadge, formatInr } from '../components/ui';
import { useAdmin } from '../store/adminStore';
import { cancelDemoBooking, cancellationWindow, DEMO_NOW, demoAdVisible, documentStatus, documentsReady, eligibleRiders, processDemoDeletion, processDemoRefund, resolveDemoDispute } from '../store/demoRules';
import type { Partner } from '../types';

function MissingRecord({ back }: { back: string }) {
  return <div className="rounded-xl border border-hh-line bg-hh-surface p-6 text-sm text-hh-sub">Record not found. <Link to={back} className="text-hh-link">Return to list</Link></div>;
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return <section className="space-y-3 rounded-xl border border-hh-line bg-hh-surface p-5"><h2 className="text-sm font-semibold text-hh-ink">{title}</h2>{children}</section>;
}

function Field({ label, value }: { label: string; value: React.ReactNode }) {
  return <div><dt className="text-xs text-hh-sub">{label}</dt><dd className="mt-1 text-sm font-medium text-hh-ink">{value === null || value === undefined || value === '' ? '—' : value}</dd></div>;
}

function Tabs<T extends string>({ tabs, active, onChange }: { tabs: readonly T[]; active: T; onChange: (tab: T) => void }) {
  return <nav aria-label="Record sections" className="flex gap-2 overflow-x-auto border-b border-hh-line pb-2">{tabs.map(tab => <button key={tab} type="button" onClick={() => onChange(tab)} aria-current={active === tab ? 'page' : undefined} className={`whitespace-nowrap rounded-lg px-3 py-2 text-sm capitalize ${active === tab ? 'bg-hh-primary text-white' : 'text-hh-sub hover:bg-hh-bg'}`}>{tab.replace('_', ' ')}</button>)}</nav>;
}

export function PartnerDetailPage() {
  const { id } = useParams();
  const { auth, state, updateState, logAction } = useAdmin();
  const [tab, setTab] = useState<'overview' | 'compliance' | 'operations' | 'finance' | 'history'>('overview');
  const [statusTarget, setStatusTarget] = useState<Partner['status'] | null>(null);
  const partner = state.partners.find(item => item.id === id);
  if (!partner) return <MissingRecord back="/admin/partners" />;
  const branches = state.branches.filter(item => item.partnerId === partner.id);
  const riders = state.riders.filter(item => item.partnerCode === partner.code);
  const bookings = state.bookings.filter(item => item.providerName === partner.businessName || item.providerName === partner.ownerName);
  const settlements = state.settlements.filter(item => item.partnerId === partner.id);
  const disputes = state.disputes.filter(item => item.partnerName === partner.businessName);
  const ads = state.partnerAds.filter(item => item.partnerId === partner.id);
  const history = state.auditLogs.filter(item => item.target.includes(partner.id) || item.target.includes(partner.code) || item.target.includes(partner.businessName));
  const eligible = documentsReady(partner.docs) && Object.values(partner.checks).every(check => check === 'passed' || check === 'na');
  const changeStatus = (status: Partner['status'], reason: string) => {
    if (auth.role !== 'super_admin' || status === 'approved' && !eligible) return;
    updateState(prev => ({ ...prev,
      partners: prev.partners.map(item => item.id === partner.id ? { ...item, status, listingVisible: status === 'approved' } : item),
      settlements: status === 'blacklisted' ? prev.settlements.map(item => item.partnerId === partner.id && item.status === 'ready' ? { ...item, status: 'on_hold' as const } : item) : prev.settlements,
    }));
    logAction(`Updated demo partner status to ${status}`, `${partner.id} ${partner.businessName}`, reason);
    setStatusTarget(null);
  };
  return <div className="space-y-5">
    <Link to="/admin/partners" className="text-sm text-hh-link">← All partners</Link>
    <PageHeader title={partner.businessName} subtitle={`${partner.id} · ${partner.category} · ${partner.city}, ${partner.state}`} actions={<StatusBadge label={partner.status} tone={partner.status === 'approved' ? 'good' : 'warn'} />} />
    <div className="grid gap-3 sm:grid-cols-4"><StatCard label="Listing" value={partner.listingVisible ? 'Visible' : 'Hidden'} /><StatCard label="Linked bookings" value={bookings.length} /><StatCard label="Linked riders" value={riders.length} /><StatCard label="Pending payout (sample)" value={formatInr(partner.pendingPayout)} /></div>
    <Tabs tabs={['overview', 'compliance', 'operations', 'finance', 'history'] as const} active={tab} onChange={setTab} />
    {tab === 'overview' && <Section title="Business and branch profile"><dl className="grid gap-4 sm:grid-cols-3"><Field label="Owner" value={partner.ownerName} /><Field label="Partner code" value={partner.code} /><Field label="Phone" value={partner.phone} /><Field label="PIN code" value={partner.pincode} /><Field label="Branches" value={partner.branches.join(', ')} /><Field label="Staff count (sample)" value={partner.staffCount} /><Field label="Acceptance" value={`${partner.acceptanceRate}%`} /><Field label="Cancellation" value={`${partner.cancellationRate}%`} /><Field label="Rating" value={partner.rating} /></dl>{auth.role === 'super_admin' && <div className="flex flex-wrap gap-2 border-t border-hh-line pt-3"><button type="button" disabled={!eligible || partner.status === 'approved'} onClick={() => setStatusTarget('approved')} className="rounded-lg border border-hh-line px-3 py-2 text-xs disabled:opacity-50">Restore listing</button><button type="button" disabled={partner.status !== 'approved'} onClick={() => setStatusTarget('paused')} className="rounded-lg border border-hh-line px-3 py-2 text-xs disabled:opacity-50">Pause listing</button><button type="button" disabled={partner.status === 'blacklisted'} onClick={() => setStatusTarget('blacklisted')} className="rounded-lg border border-hh-line px-3 py-2 text-xs text-hh-bad disabled:opacity-50">Blacklist and hold payouts</button></div>}</Section>}
    {tab === 'overview' && <Section title="Branch records">{branches.length ? branches.map(item => <Link key={item.id} to={`/admin/branches/${item.id}`} className="block border-t border-hh-line py-2 text-sm text-hh-link">{item.name} · {item.city} {item.pincode}</Link>) : <p className="text-sm text-hh-sub">No branch record is linked.</p>}</Section>}
    {tab === 'compliance' && <Section title="Documents and sample checks"><p className="text-xs text-hh-sub">Document names are sample metadata. Review and renewal actions live in the verification queue.</p><dl className="grid gap-3 sm:grid-cols-2">{partner.docs.map(doc => <div key={doc.id} className="rounded-lg border border-hh-line p-3"><Field label={doc.label} value={doc.number ?? doc.previewLabel} /><p className="mt-1 text-xs text-hh-sub">Expiry: {doc.expiresAt ?? 'Not recorded'} · {documentStatus(doc).replace('_', ' ')}</p>{doc.rejectionReason && <p className="text-xs text-hh-bad">{doc.rejectionReason}</p>}</div>)}{Object.entries(partner.checks).map(([key, value]) => <Field key={key} label={key} value={value} />)}</dl><Link to={`/admin/verification?id=${partner.id}`} className="text-sm text-hh-link">Open verification record →</Link></Section>}
    {tab === 'operations' && <div className="grid gap-4 lg:grid-cols-2"><Section title="Linked bookings">{bookings.length ? bookings.map(item => <Link key={item.id} to={`/admin/bookings/${item.id}`} className="block border-t border-hh-line py-2 text-sm text-hh-link">{item.id} · {item.title} · {item.status}</Link>) : <p className="text-sm text-hh-sub">No linked sample bookings.</p>}</Section><Section title="Riders and promotions">{riders.map(item => <Link key={item.id} to={`/admin/riders/${item.id}`} className="block border-t border-hh-line py-2 text-sm text-hh-link">{item.name} · {item.role} · {item.status}</Link>)}{ads.map(item => <Link key={item.id} to={`/admin/content/ads/${item.id}`} className="block border-t border-hh-line py-2 text-sm text-hh-link">Ad {item.id} · {item.status} · week {item.weekStart}</Link>)}</Section></div>}
    {tab === 'finance' && <div className="grid gap-4 lg:grid-cols-2"><Section title="Commercial terms"><dl className="grid gap-3 sm:grid-cols-2"><Field label="Plan" value={<Link to={`/admin/finance/commercial/plans/${partner.commissionType}`} className="text-hh-link">{partner.commissionType}</Link>} /><Field label="Order fee" value={`${partner.commissionRate}%`} /><Field label="Subscription fee" value={formatInr(partner.subscriptionFee)} /><Field label="Forfeited payout (sample)" value={formatInr(partner.forfeitedPayout)} /></dl><Link to="/admin/finance/commercial" className="text-sm text-hh-link">Open commercial programs →</Link></Section><Section title="Settlements and disputes">{settlements.map(item => <Link key={item.id} to={`/admin/finance/settlements/${item.id}`} className="block border-t border-hh-line py-2 text-sm text-hh-link">{item.bookingId} · {formatInr(item.netPayout)} · {item.status}</Link>)}{disputes.map(item => <Link key={item.id} to={`/admin/disputes/${item.id}`} className="block border-t border-hh-line py-2 text-sm text-hh-link">{item.id} · {item.status}</Link>)}{!settlements.length && !disputes.length && <p className="text-sm text-hh-sub">No linked sample finance records.</p>}<Link to="/admin/finance/settlements" className="text-sm text-hh-link">Open finance ledger →</Link></Section></div>}
    {tab === 'history' && <Section title="Local audit trail">{history.length ? history.map(item => <p key={item.id} className="border-t border-hh-line py-2 text-sm">{item.timestamp} · {item.action} · {item.actorName}{item.reason ? ` · ${item.reason}` : ''}</p>) : <p className="text-sm text-hh-sub">No linked audit entries.</p>}</Section>}
    <ReasonModal open={Boolean(statusTarget)} title={`Update ${partner.businessName}`} description="This changes listing visibility and may hold sample payouts. Record a reason." confirmLabel="Confirm demo status" onCancel={() => setStatusTarget(null)} onConfirm={reason => { if (statusTarget) changeStatus(statusTarget, reason); }} />
  </div>;
}

export function RiderDetailPage() {
  const { id } = useParams();
  const { auth, state, updateState, logAction } = useAdmin();
  const [tab, setTab] = useState<'overview' | 'compliance' | 'jobs' | 'cash' | 'history'>('overview');
  const [blockTarget, setBlockTarget] = useState(false);
  const rider = state.riders.find(item => item.id === id);
  if (!rider) return <MissingRecord back="/admin/riders" />;
  const vehicle = state.vehicles.find(item => item.riderId === rider.id);
  const partner = state.partners.find(item => item.code === rider.partnerCode);
  const jobs = state.bookings.filter(item => item.riderName === rider.name);
  const receipts = state.codSettlements.filter(item => item.riderId === rider.id);
  const history = state.auditLogs.filter(item => item.target.includes(rider.id) || item.target.includes(rider.name));
  const eligible = documentsReady(rider.docs) && Object.values(rider.checks).every(check => check === 'passed' || check === 'na');
  const canBlock = auth.role === 'super_admin' || auth.role === 'verification';
  return <div className="space-y-5"><Link to="/admin/riders" className="text-sm text-hh-link">← All riders</Link><PageHeader title={rider.name} subtitle={`${rider.id} · ${rider.role} · ${rider.city}`} actions={<StatusBadge label={rider.status} tone={rider.status === 'approved' ? 'good' : 'bad'} />} />
    <div className="grid gap-3 sm:grid-cols-4"><StatCard label="Duty" value={rider.online ? 'Online' : 'Offline'} /><StatCard label="Jobs in sample" value={jobs.length} /><StatCard label="COD held" value={formatInr(rider.cashHeld)} /><StatCard label="Dispatch" value={rider.status === 'approved' && rider.online && eligible ? 'Eligible' : 'Blocked'} /></div>
    <Tabs tabs={['overview', 'compliance', 'jobs', 'cash', 'history'] as const} active={tab} onChange={setTab} />
    {tab === 'overview' && <Section title="Rider and vehicle profile"><dl className="grid gap-4 sm:grid-cols-3"><Field label="Phone" value={rider.phone} /><Field label="Role" value={rider.role} /><Field label="Vehicle" value={rider.vehicleModel ?? 'Not recorded'} /><Field label="Registration" value={rider.vehiclePlate ?? 'Not recorded'} /><Field label="Partner" value={partner ? <Link to={`/admin/partners/${partner.id}`} className="text-hh-link">{partner.businessName}</Link> : rider.partnerName} /><Field label="Partner code" value={rider.partnerCode} /></dl><div className="flex gap-2 border-t border-hh-line pt-3">{canBlock && <button type="button" disabled={rider.status !== 'approved' && rider.status !== 'blocked' || rider.status === 'blocked' && !eligible} onClick={() => setBlockTarget(true)} className="rounded-lg border border-hh-line px-3 py-2 text-xs disabled:opacity-50">{rider.status === 'blocked' ? 'Unblock' : 'Block'} rider</button>}{(auth.role === 'super_admin' || auth.role === 'operations') && <button type="button" disabled={rider.status !== 'approved' || !eligible} onClick={() => { updateState(prev => ({ ...prev, riders: prev.riders.map(item => item.id === rider.id ? { ...item, online: !item.online } : item) })); logAction('Toggled demo rider duty', rider.id); }} className="rounded-lg border border-hh-line px-3 py-2 text-xs disabled:opacity-50">Set {rider.online ? 'offline' : 'online'}</button>}</div></Section>}
    {tab === 'overview' && vehicle && <Section title="Assigned vehicle record"><Link to={`/admin/vehicles/${vehicle.id}`} className="text-sm text-hh-link">{vehicle.plate} · {vehicle.model} →</Link></Section>}
    {tab === 'compliance' && <Section title="Documents and checks"><div className="grid gap-3 sm:grid-cols-2">{rider.docs.map(doc => <div key={doc.id} className="rounded-lg border border-hh-line p-3"><Field label={doc.label} value={doc.number ?? doc.previewLabel} /><p className="mt-1 text-xs text-hh-sub">Expiry: {doc.expiresAt ?? 'Not recorded'} · {documentStatus(doc).replace('_', ' ')}</p></div>)}{Object.entries(rider.checks).map(([key, value]) => <Field key={key} label={key} value={value} />)}</div><Link to={`/admin/verification?id=${rider.id}`} className="text-sm text-hh-link">Open verification record →</Link></Section>}
    {tab === 'jobs' && <Section title="Assigned bookings">{jobs.length ? jobs.map(item => <Link key={item.id} to={`/admin/bookings/${item.id}`} className="block border-t border-hh-line py-2 text-sm text-hh-link">{item.id} · {item.title} · {item.status}</Link>) : <p className="text-sm text-hh-sub">No linked sample jobs.</p>}</Section>}
    {tab === 'cash' && <Section title="COD ledger"><p className="text-sm">Held: {formatInr(rider.cashHeld)} · Limit: {formatInr(state.financeRates.riderCashLimit)} · {rider.cashBlocked ? 'COD blocked' : 'COD allowed'}</p>{receipts.map(item => <Link key={item.id} to={`/admin/finance/cod/${item.id}`} className="block border-t border-hh-line py-2 text-sm text-hh-link">{item.date} · {formatInr(item.amount)} · {item.mode} · {item.reference}</Link>)}<Link to="/admin/finance/settlements?tab=cod" className="text-sm text-hh-link">Open COD ledger →</Link></Section>}
    {tab === 'history' && <Section title="Local audit trail">{history.length ? history.map(item => <p key={item.id} className="border-t border-hh-line py-2 text-sm">{item.timestamp} · {item.action} · {item.actorName}</p>) : <p className="text-sm text-hh-sub">No linked audit entries.</p>}</Section>}
    <ReasonModal open={blockTarget} title={`${rider.status === 'blocked' ? 'Unblock' : 'Block'} demo rider`} description="This changes sample dispatch eligibility. Record a reason." confirmLabel="Confirm" onCancel={() => setBlockTarget(false)} onConfirm={reason => { if (!canBlock) return; const status = rider.status === 'blocked' ? 'approved' : 'blocked'; if (status === 'approved' && !eligible) return; updateState(prev => ({ ...prev, riders: prev.riders.map(item => item.id === rider.id ? { ...item, status, online: status === 'blocked' ? false : item.online } : item) })); logAction(`Marked demo rider ${status}`, rider.id, reason); setBlockTarget(false); }} />
  </div>;
}

export function CustomerDetailPage() {
  const { id } = useParams();
  const { state, logAction } = useAdmin();
  const [tab, setTab] = useState<'overview' | 'bookings' | 'support' | 'privacy' | 'history'>('overview');
  const [reveal, setReveal] = useState(false);
  const [reasonOpen, setReasonOpen] = useState(false);
  const user = state.users.find(item => item.id === id);
  if (!user) return <MissingRecord back="/admin/users" />;
  const familyMembers = state.familyMembers.filter(item => item.userId === user.id);
  const bookings = state.bookings.filter(item => (Boolean(user.phone) && item.patientPhone === user.phone) || item.patientName === user.name);
  const support = state.supportTickets.filter(item => item.role === 'User' && item.requester === user.name);
  const disputes = state.disputes.filter(item => item.patientName === user.name);
  const refunds = state.refunds.filter(item => item.patientName === user.name);
  const deletions = state.deletionRequests.filter(item => item.userId === user.id);
  const incidents = state.escalations.filter(item => item.reporterName === user.name || item.subjectName === user.name);
  const history = state.auditLogs.filter(item => item.target.includes(user.id) || item.target.includes(user.name));
  return <div className="space-y-5"><Link to="/admin/users" className="text-sm text-hh-link">← All customers</Link><PageHeader title={user.name} subtitle={`${user.id} · ${user.city}, ${user.district}`} actions={<StatusBadge label={user.status.replace('_', ' ')} tone={user.status === 'active' ? 'good' : 'warn'} />} />
    <div className="grid gap-3 sm:grid-cols-4"><StatCard label="Family members (sample)" value={user.familyMembers} /><StatCard label="Bookings (sample total)" value={user.bookingsCount} /><StatCard label="SOS reports (sample total)" value={user.sosCount} /><StatCard label="Health records" value={user.status === 'deleted' ? 'Deleted' : `${user.recordsCount} masked`} /></div>
    <Tabs tabs={['overview', 'bookings', 'support', 'privacy', 'history'] as const} active={tab} onChange={setTab} />
    {tab === 'overview' && <Section title="Customer and family summary"><dl className="grid gap-4 sm:grid-cols-3"><Field label="Phone" value={user.phone || 'Removed'} /><Field label="District" value={user.district} /><Field label="Family cluster size" value={familyMembers.length} /><Field label="Account" value={user.status.replace('_', ' ')} /></dl><p className="text-xs text-hh-sub">Family names and relationships below are synthetic admin demo records.</p>{familyMembers.map(item => <Link key={item.id} to={`/admin/family/${item.id}`} className="block border-t border-hh-line py-2 text-sm text-hh-link">{item.name} · {item.relationship} · {item.ageBand}</Link>)}</Section>}
    {tab === 'bookings' && <Section title="Linked bookings">{bookings.length ? bookings.map(item => <Link key={item.id} to={`/admin/bookings/${item.id}`} className="block border-t border-hh-line py-2 text-sm text-hh-link">{item.id} · {item.title} · {item.status}</Link>) : <p className="text-sm text-hh-sub">No linked booking rows in the current sample.</p>}</Section>}
    {tab === 'support' && <div className="grid gap-4 lg:grid-cols-2"><Section title="Tickets and disputes">{support.map(item => <Link key={item.id} to={`/admin/support/${item.id}`} className="block border-t border-hh-line py-2 text-sm text-hh-link">{item.id} · {item.subject} · {item.status}</Link>)}{disputes.map(item => <Link key={item.id} to={`/admin/disputes/${item.id}`} className="block border-t border-hh-line py-2 text-sm text-hh-link">{item.id} · {item.reason} · {item.status}</Link>)}{!support.length && !disputes.length && <p className="text-sm text-hh-sub">No linked sample issues.</p>}<Link to="/admin/disputes" className="text-sm text-hh-link">Open support desk →</Link></Section><Section title="Refunds and incidents">{refunds.map(item => <Link key={item.id} to={`/admin/finance/refunds/${item.id}`} className="block border-t border-hh-line py-2 text-sm text-hh-link">{item.id} · {formatInr(item.amount)} · {item.status}</Link>)}{incidents.map(item => <Link key={item.id} to={`/admin/escalations/${item.id}`} className="block border-t border-hh-line py-2 text-sm text-hh-link">{item.id} · {item.type} · {item.status}</Link>)}</Section></div>}
    {tab === 'privacy' && <Section title="Privacy and deletion"><p className="text-sm text-hh-sub">Health Locker summaries are masked by default. Opening one records the staff reason in the local audit log.</p>{user.status !== 'deleted' && (reveal ? <div className="rounded-lg border border-hh-line bg-hh-bg p-3 text-sm"><p>{user.sampleRecordSummary}</p><button type="button" onClick={() => setReveal(false)} className="mt-2 text-hh-link">Hide summary</button></div> : <button type="button" onClick={() => setReasonOpen(true)} className="rounded-lg border border-hh-line px-3 py-2 text-sm text-hh-link">Reveal sample summary with reason</button>)}{deletions.map(item => <p key={item.id} className="border-t border-hh-line pt-3 text-sm">Deletion request {item.id} · {item.status} · {item.requestedAt}</p>)}<Link to="/admin/disputes" className="text-sm text-hh-link">Open deletion queue →</Link></Section>}
    {tab === 'history' && <Section title="Local audit trail">{history.length ? history.map(item => <p key={item.id} className="border-t border-hh-line py-2 text-sm">{item.timestamp} · {item.action} · {item.actorName}</p>) : <p className="text-sm text-hh-sub">No linked audit entries.</p>}</Section>}
    <ReasonModal open={reasonOpen} title="View sample health summary" description="Record why this staff member needs to view the masked clinical sample." confirmLabel="Log reason and view" onCancel={() => setReasonOpen(false)} onConfirm={reason => { logAction('Viewed customer Health Locker summary', user.id, reason, true); setReveal(true); setReasonOpen(false); }} />
  </div>;
}

export function BookingDetailPage() {
  const { id } = useParams();
  const { auth, state, updateState, logAction } = useAdmin();
  const [tab, setTab] = useState<'overview' | 'timeline' | 'finance' | 'clinical' | 'history'>('overview');
  const [cancelOpen, setCancelOpen] = useState(false);
  const [healthOpen, setHealthOpen] = useState(false);
  const [healthVisible, setHealthVisible] = useState(false);
  const [riderId, setRiderId] = useState('');
  const booking = state.bookings.find(item => item.id === id);
  if (!booking) return <MissingRecord back="/admin/bookings" />;
  const customer = state.users.find(item => (Boolean(item.phone) && item.phone === booking.patientPhone) || item.name === booking.patientName);
  const partner = state.partners.find(item => item.businessName === booking.providerName || item.ownerName === booking.providerName);
  const rider = state.riders.find(item => item.name === booking.riderName);
  const refunds = state.refunds.filter(item => item.bookingId === booking.id);
  const settlements = state.settlements.filter(item => item.bookingId === booking.id);
  const disputes = state.disputes.filter(item => item.bookingId === booking.id);
  const history = state.auditLogs.filter(item => item.target.includes(booking.id));
  const canOperate = auth.role === 'super_admin' || auth.role === 'operations';
  const alternatives = eligibleRiders(booking, state.riders, state.financeRates.riderCashLimit).filter(item => item.name !== booking.riderName);
  const reassign = () => {
    const next = alternatives.find(item => item.id === riderId);
    if (!canOperate || !next) return;
    updateState(prev => ({ ...prev, bookings: prev.bookings.map(item => item.id === booking.id ? { ...item, riderName: next.name, steps: [...item.steps, { label: `Demo reassignment to ${next.name}`, done: true }] } : item) }));
    logAction('Reassigned demo booking', `${booking.id} ${booking.riderName ?? 'unassigned'} → ${next.name}`);
    setRiderId('');
  };
  const cancel = (reason: string) => {
    if (!canOperate) return;
    const window = cancellationWindow(booking);
    if (window === 'full_refund') {
      updateState(prev => cancelDemoBooking(prev, booking));
      logAction('Cancelled sample booking and queued full demo refund', booking.id, reason);
    } else if (window === 'review') {
      updateState(prev => ({ ...prev, supportTickets: [{ id: crypto.randomUUID(), requester: booking.patientName, role: 'User', subject: `${booking.id} late cancellation review: ${reason}`, status: 'open', updatedAt: DEMO_NOW }, ...prev.supportTickets] }));
      logAction('Requested late cancellation review', booking.id, reason);
    }
    setCancelOpen(false);
  };
  return <div className="space-y-5"><Link to="/admin/bookings" className="text-sm text-hh-link">← All bookings</Link><PageHeader title={booking.title} subtitle={`${booking.id} · ${booking.kind} · ${booking.createdAt}`} actions={<StatusBadge label={booking.status} tone={booking.status === 'completed' ? 'good' : booking.status === 'cancelled' ? 'bad' : 'info'} />} />
    <div className="grid gap-3 sm:grid-cols-4"><StatCard label="Gross value" value={formatInr(booking.amount)} /><StatCard label="Collected (sample)" value={formatInr(booking.paidAmount)} /><StatCard label="Refund (sample)" value={formatInr(booking.refundAmount)} /><StatCard label="Dispute" value={booking.disputed ? 'Open' : 'None open'} /></div>
    <Tabs tabs={['overview', 'timeline', 'finance', 'clinical', 'history'] as const} active={tab} onChange={setTab} />
    {tab === 'overview' && <Section title="Service and parties"><dl className="grid gap-4 sm:grid-cols-3"><Field label="Customer" value={customer ? <Link to={`/admin/users/${customer.id}`} className="text-hh-link">{customer.name}</Link> : booking.patientName} /><Field label="Provider" value={partner ? <Link to={`/admin/partners/${partner.id}`} className="text-hh-link">{partner.businessName}</Link> : booking.providerName} /><Field label="Assigned field staff" value={rider ? <Link to={`/admin/riders/${rider.id}`} className="text-hh-link">{rider.name}</Link> : booking.riderName ?? 'None'} /><Field label="District" value={`${booking.district}, ${booking.state}`} /><Field label="Scheduled" value={booking.scheduledAt ?? 'Not recorded'} /><Field label="Payment mode" value={booking.paymentMode} /></dl>{canOperate && <div className="space-y-2 border-t border-hh-line pt-3"><div className="flex flex-wrap gap-2"><select value={riderId} onChange={event => setRiderId(event.target.value)} aria-label="Eligible replacement rider" className="h-9 rounded-lg border border-hh-line px-2 text-sm"><option value="">Eligible replacement rider</option>{alternatives.map(item => <option key={item.id} value={item.id}>{item.name} · {item.role}</option>)}</select><button type="button" disabled={!riderId} onClick={reassign} className="rounded-lg border border-hh-line px-3 py-2 text-xs disabled:opacity-50">Reassign in demo</button></div>{!alternatives.length && <p className="text-xs text-hh-sub">No eligible alternative is online for this booking.</p>}{cancellationWindow(booking) !== 'unavailable' && <button type="button" onClick={() => setCancelOpen(true)} className="rounded-lg border border-hh-line px-3 py-2 text-xs text-hh-bad">{cancellationWindow(booking) === 'full_refund' ? 'Cancel and queue full demo refund' : 'Request late cancellation review'}</button>}</div>}</Section>}
    {tab === 'timeline' && <div className="grid gap-4 lg:grid-cols-2"><Section title="Service milestones">{booking.steps.map((item, index) => <p key={`${item.label}-${index}`} className="border-t border-hh-line py-2 text-sm">{item.done ? '✓' : '○'} {item.label}</p>)}</Section><Section title="Handshakes">{booking.otpEvents.map(item => <p key={item.label} className="border-t border-hh-line py-2 text-sm">{item.label} · {item.verifiedAt ? `Verified ${item.verifiedAt}` : 'Pending'}</p>)}<p className="text-xs text-hh-sub">Secret codes are not shown in this admin view.</p></Section></div>}
    {tab === 'finance' && <div className="grid gap-4 lg:grid-cols-2"><Section title="Payment and refunds"><Field label="Payment mode" value={booking.paymentMode} />{refunds.map(item => <Link key={item.id} to={`/admin/finance/refunds/${item.id}`} className="block border-t border-hh-line py-2 text-sm text-hh-link">{item.id} · {formatInr(item.amount)} · {item.status}</Link>)}<Link to="/admin/finance/settlements" className="text-sm text-hh-link">Open finance ledger →</Link></Section><Section title="Payout and dispute">{settlements.map(item => <Link key={item.id} to={`/admin/finance/settlements/${item.id}`} className="block border-t border-hh-line py-2 text-sm text-hh-link">{item.id} · {formatInr(item.netPayout)} · {item.status}</Link>)}{disputes.map(item => <Link key={item.id} to={`/admin/disputes/${item.id}`} className="block border-t border-hh-line py-2 text-sm text-hh-link">{item.id} · {item.reason} · {item.status}</Link>)}{!settlements.length && !disputes.length && <p className="text-sm text-hh-sub">No linked sample payout or dispute.</p>}</Section></div>}
    {tab === 'clinical' && <Section title="Clinical access">{booking.hasHealthRecord ? healthVisible ? <div><p className="text-sm">{booking.healthRecordText}</p><button type="button" onClick={() => setHealthVisible(false)} className="mt-2 text-sm text-hh-link">Hide clinical note</button></div> : <button type="button" onClick={() => setHealthOpen(true)} className="rounded-lg border border-hh-line px-3 py-2 text-sm text-hh-link">Log reason and reveal note</button> : <p className="text-sm text-hh-sub">No clinical sample is attached to this booking.</p>}</Section>}
    {tab === 'history' && <Section title="Local audit trail">{history.length ? history.map(item => <p key={item.id} className="border-t border-hh-line py-2 text-sm">{item.timestamp} · {item.action} · {item.actorName}</p>) : <p className="text-sm text-hh-sub">No linked audit entries.</p>}</Section>}
    <ReasonModal open={cancelOpen} title="Review cancellation" description={cancellationWindow(booking) === 'full_refund' ? `A full ${formatInr(booking.paidAmount)} demo refund will be queued because the service starts at least two hours later.` : 'A late cancellation opens support review; no charge is assumed.'} confirmLabel="Confirm demo action" onCancel={() => setCancelOpen(false)} onConfirm={cancel} />
    <ReasonModal open={healthOpen} title="Reveal sample clinical note" description="Record the staff reason for this access." confirmLabel="Log reason and view" onCancel={() => setHealthOpen(false)} onConfirm={reason => { logAction('Viewed booking clinical note', booking.id, reason, true); setHealthVisible(true); setHealthOpen(false); }} />
  </div>;
}

export function DisputeDetailPage() {
  const { id } = useParams();
  const { auth, state, updateState, logAction } = useAdmin();
  const [decision, setDecision] = useState<'refund' | 'release' | null>(null);
  const dispute = state.disputes.find(item => item.id === id);
  if (!dispute) return <MissingRecord back="/admin/disputes" />;
  const booking = state.bookings.find(item => item.id === dispute.bookingId);
  const settlement = state.settlements.find(item => item.bookingId === dispute.bookingId);
  const refund = state.refunds.find(item => item.bookingId === dispute.bookingId);
  const history = state.auditLogs.filter(item => item.target.includes(dispute.id) || item.target.includes(dispute.bookingId));
  const canDecide = auth.role === 'super_admin' || auth.role === 'finance';
  return <div className="space-y-5"><Link to="/admin/disputes" className="text-sm text-hh-link">← Dispute desk</Link><PageHeader title={`Dispute ${dispute.id}`} subtitle={`${dispute.patientName} · ${dispute.partnerName}`} actions={<StatusBadge label={dispute.status.replace('_', ' ')} tone={dispute.status.startsWith('resolved') ? 'good' : 'warn'} />} />
    <div className="grid gap-3 sm:grid-cols-3"><StatCard label="Held amount" value={formatInr(dispute.amountHeld)} /><StatCard label="Review step" value={`${dispute.step} / 5`} /><StatCard label="Linked payout" value={settlement?.status ?? 'No sample row'} /></div>
    <Section title="Case evidence"><dl className="grid gap-4 sm:grid-cols-2"><Field label="Patient report" value={dispute.reason} /><Field label="Partner response" value={dispute.providerNote ?? 'No sample response'} /><Field label="Created" value={dispute.createdAt} /><Field label="Booking" value={booking ? <Link to={`/admin/bookings/${booking.id}`} className="text-hh-link">{booking.id} · {booking.title}</Link> : dispute.bookingId} /><Field label="Refund" value={refund ? `${refund.id} · ${formatInr(refund.amount)} · ${refund.status}` : 'None queued'} /></dl>{canDecide && !dispute.status.startsWith('resolved') && <div className="flex flex-wrap gap-2 border-t border-hh-line pt-3"><button type="button" disabled={!booking || !['UPI', 'Card', 'Net banking'].includes(booking.paymentMode)} onClick={() => setDecision('refund')} className="rounded-lg border border-hh-line px-3 py-2 text-xs text-hh-bad disabled:opacity-50">Queue full held demo refund</button><button type="button" onClick={() => setDecision('release')} className="rounded-lg border border-hh-line px-3 py-2 text-xs">Release demo payout hold</button></div>}</Section>
    <Section title="Case audit trail">{history.length ? history.map(item => <p key={item.id} className="border-t border-hh-line py-2 text-sm">{item.timestamp} · {item.action} · {item.actorName}{item.reason ? ` · ${item.reason}` : ''}</p>) : <p className="text-sm text-hh-sub">No linked audit entries.</p>}</Section>
    <ReasonModal open={Boolean(decision)} title="Resolve sample dispute" description="The decision updates the linked admin refund, booking and payout records. Record the evidence-based reason." confirmLabel="Confirm demo decision" onCancel={() => setDecision(null)} onConfirm={reason => { if (!decision || !canDecide) return; updateState(prev => resolveDemoDispute(prev, dispute, decision)); logAction(`Resolved demo dispute by ${decision}`, dispute.id, reason); setDecision(null); }} />
  </div>;
}

export function IncidentDetailPage() {
  const { id } = useParams();
  const { auth, state, updateState, logAction } = useAdmin();
  const [nextAction, setNextAction] = useState<'investigating' | 'resolved' | null>(null);
  const incident = state.escalations.find(item => item.id === id);
  if (!incident) return <MissingRecord back="/admin/escalations" />;
  const booking = state.bookings.find(item => item.id === incident.bookingId);
  const history = state.auditLogs.filter(item => item.target.includes(incident.id));
  const canAct = ['super_admin', 'operations', 'support'].includes(auth.role);
  return <div className="space-y-5"><Link to="/admin/escalations" className="text-sm text-hh-link">← Incident queue</Link><PageHeader title={`${incident.type} ${incident.id}`} subtitle={`${incident.severity} · ${incident.district} · ${incident.createdAt}`} actions={<StatusBadge label={incident.status} tone={incident.status === 'resolved' ? 'good' : 'bad'} />} />
    {incident.type === 'SOS' && <p role="alert" className="rounded-xl border border-hh-red/30 bg-hh-red-tint p-4 text-sm text-hh-bad">For an actual emergency, call 108 or 112. This page records sample admin steps only.</p>}
    <Section title="Incident record"><dl className="grid gap-4 sm:grid-cols-2"><Field label="Subject" value={incident.subjectName} /><Field label="Reporter" value={incident.reporterName} /><Field label="Summary" value={incident.summary} /><Field label="Owner" value={incident.owner ?? 'Unassigned'} /><Field label="Contact / next step" value={incident.contactNote ?? 'Not recorded'} /><Field label="Resolution" value={incident.resolutionReason ?? 'Open'} /><Field label="Linked booking" value={booking ? <Link to={`/admin/bookings/${booking.id}`} className="text-hh-link">{booking.id}</Link> : incident.bookingId ?? 'None'} /></dl>{canAct && incident.status !== 'resolved' && <button type="button" onClick={() => setNextAction(incident.status === 'open' ? 'investigating' : 'resolved')} className="rounded-lg border border-hh-line px-3 py-2 text-sm text-hh-link">{incident.status === 'open' ? 'Acknowledge and assign to me' : 'Record resolution'}</button>}</Section>
    <Section title="Incident audit trail">{history.length ? history.map(item => <p key={item.id} className="border-t border-hh-line py-2 text-sm">{item.timestamp} · {item.action} · {item.actorName}{item.reason ? ` · ${item.reason}` : ''}</p>) : <p className="text-sm text-hh-sub">No linked audit entries.</p>}</Section>
    <ReasonModal open={Boolean(nextAction)} title={nextAction === 'investigating' ? 'Acknowledge sample incident' : 'Resolve sample incident'} description={nextAction === 'investigating' ? 'Enter a contact attempt or next step. No call or message is sent.' : 'Enter the resolution evidence.'} confirmLabel="Record sample step" onCancel={() => setNextAction(null)} onConfirm={reason => { if (!canAct || !nextAction) return; updateState(prev => ({ ...prev, escalations: prev.escalations.map(item => item.id === incident.id ? { ...item, status: nextAction, owner: item.owner ?? auth.actorName, contactNote: nextAction === 'investigating' ? reason : item.contactNote, resolutionReason: nextAction === 'resolved' ? reason : item.resolutionReason } : item) })); logAction(`Recorded demo incident ${nextAction}`, incident.id, reason); setNextAction(null); }} />
  </div>;
}

export function SettlementDetailPage() {
  const { id } = useParams();
  const { auth, state, updateState, logAction } = useAdmin();
  const [payOpen, setPayOpen] = useState(false);
  const settlement = state.settlements.find(item => item.id === id);
  if (!settlement) return <MissingRecord back="/admin/finance/settlements" />;
  const booking = state.bookings.find(item => item.id === settlement.bookingId);
  const partner = state.partners.find(item => item.id === settlement.partnerId);
  const dispute = state.disputes.find(item => item.bookingId === settlement.bookingId);
  const history = state.auditLogs.filter(item => item.target.includes(settlement.id) || item.target.includes(settlement.bookingId));
  const canPay = auth.role === 'super_admin' || auth.role === 'finance';
  return <div className="space-y-5"><Link to="/admin/finance/settlements" className="text-sm text-hh-link">← Settlement ledger</Link><PageHeader title={`Settlement ${settlement.id}`} subtitle={`${settlement.partnerName} · ${settlement.date}`} actions={<StatusBadge label={settlement.status.replace('_', ' ')} tone={settlement.status === 'settled' ? 'good' : settlement.status === 'on_hold' ? 'warn' : 'info'} />} />
    <div className="grid gap-3 sm:grid-cols-4"><StatCard label="Gross" value={formatInr(settlement.grossAmount)} /><StatCard label="Platform fee" value={formatInr(settlement.platformFee)} /><StatCard label="Sample tax lines" value={formatInr(settlement.gstOnFee + settlement.tcs + settlement.tds)} /><StatCard label="Net payout" value={formatInr(settlement.netPayout)} /></div>
    <Section title="Payout calculation and links"><dl className="grid gap-4 sm:grid-cols-3"><Field label="Booking" value={booking ? <Link to={`/admin/bookings/${booking.id}`} className="text-hh-link">{booking.id}</Link> : settlement.bookingId} /><Field label="Partner" value={partner ? <Link to={`/admin/partners/${partner.id}`} className="text-hh-link">{partner.businessName}</Link> : settlement.partnerName} /><Field label="Goods order" value={settlement.isGoods ? 'Yes' : 'No'} /><Field label="GST on fee" value={formatInr(settlement.gstOnFee)} /><Field label="TCS" value={formatInr(settlement.tcs)} /><Field label="TDS" value={formatInr(settlement.tds)} /><Field label="Bank reference" value={settlement.bankRef ?? 'No bank transfer recorded in demo'} /><Field label="Dispute" value={dispute ? <Link to={`/admin/disputes/${dispute.id}`} className="text-hh-link">{dispute.id} · {dispute.status}</Link> : 'None linked'} /></dl>{canPay && settlement.status === 'ready' && <button type="button" onClick={() => setPayOpen(true)} className="rounded-lg border border-hh-line px-3 py-2 text-sm text-hh-link">Mark demo paid</button>}</Section>
    <Section title="Local audit trail">{history.length ? history.map(item => <p key={item.id} className="border-t border-hh-line py-2 text-sm">{item.timestamp} · {item.action} · {item.actorName}</p>) : <p className="text-sm text-hh-sub">No linked audit entries.</p>}</Section>
    <ReasonModal open={payOpen} title="Mark sample payout paid" description="This changes only the admin sample ledger. It does not initiate a bank transfer or generate a bank reference." confirmLabel="Mark demo paid" onCancel={() => setPayOpen(false)} onConfirm={reason => { if (!canPay || settlement.status !== 'ready') return; updateState(prev => ({ ...prev, settlements: prev.settlements.map(item => item.id === settlement.id ? { ...item, status: 'settled', bankRef: undefined } : item) })); logAction('Marked demo settlement paid', `${settlement.id} ${settlement.bookingId}`, reason); setPayOpen(false); }} />
  </div>;
}

export function SupportTicketDetailPage() {
  const { id } = useParams();
  const { auth, state, updateState, logAction } = useAdmin();
  const [note, setNote] = useState('');
  const [closeOpen, setCloseOpen] = useState(false);
  const ticket = state.supportTickets.find(item => item.id === id);
  if (!ticket) return <MissingRecord back="/admin/disputes" />;
  const customer = ticket.role === 'User' ? state.users.find(item => item.name === ticket.requester) : undefined;
  const partner = ticket.role === 'Partner' ? state.partners.find(item => item.businessName === ticket.requester) : undefined;
  const rider = ticket.role === 'Rider' ? state.riders.find(item => item.name === ticket.requester) : undefined;
  const history = state.auditLogs.filter(item => item.target.includes(ticket.id));
  const canAct = auth.role === 'super_admin' || auth.role === 'support';
  const requester = customer ? <Link to={`/admin/users/${customer.id}`} className="text-hh-link">{customer.name}</Link> : partner ? <Link to={`/admin/partners/${partner.id}`} className="text-hh-link">{partner.businessName}</Link> : rider ? <Link to={`/admin/riders/${rider.id}`} className="text-hh-link">{rider.name}</Link> : ticket.requester;
  return <div className="space-y-5"><Link to="/admin/disputes" className="text-sm text-hh-link">← Support desk</Link><PageHeader title={`Ticket ${ticket.id}`} subtitle={ticket.subject} actions={<StatusBadge label={ticket.status.replace('_', ' ')} tone={ticket.status === 'closed' ? 'good' : 'info'} />} />
    <Section title="Request"><dl className="grid gap-4 sm:grid-cols-3"><Field label="Requester" value={requester} /><Field label="Role" value={ticket.role} /><Field label="Last update" value={ticket.updatedAt} /><Field label="Subject" value={ticket.subject} /></dl></Section>
    <Section title="Internal sample notes">{ticket.notes?.length ? ticket.notes.map((item, index) => <p key={`${item.at}-${index}`} className="border-t border-hh-line py-2 text-sm">{item.at} · {item.author}: {item.body}</p>) : <p className="text-sm text-hh-sub">No sample notes recorded.</p>}{canAct && ticket.status !== 'closed' && <form onSubmit={event => { event.preventDefault(); if (!note.trim()) return; updateState(prev => ({ ...prev, supportTickets: prev.supportTickets.map(item => item.id === ticket.id ? { ...item, status: 'in_progress', notes: [...(item.notes ?? []), { author: auth.actorName, body: note.trim(), at: DEMO_NOW }] } : item) })); logAction('Added demo support note', ticket.id); setNote(''); }} className="flex gap-2"><input required value={note} onChange={event => setNote(event.target.value)} placeholder="Internal next step" aria-label="Internal support note" className="h-9 flex-1 rounded-lg border border-hh-line px-2 text-sm" /><button type="submit" className="rounded-lg border border-hh-line px-3 text-sm">Add note</button></form>}</Section>
    {canAct && <div className="flex gap-2">{ticket.status === 'closed' ? <button type="button" onClick={() => { updateState(prev => ({ ...prev, supportTickets: prev.supportTickets.map(item => item.id === ticket.id ? { ...item, status: 'in_progress' } : item) })); logAction('Reopened demo support ticket', ticket.id); }} className="rounded-lg border border-hh-line px-3 py-2 text-sm">Reopen case</button> : <button type="button" onClick={() => setCloseOpen(true)} className="rounded-lg border border-hh-line px-3 py-2 text-sm">Close with reason</button>}</div>}
    <Section title="Local audit trail">{history.length ? history.map(item => <p key={item.id} className="border-t border-hh-line py-2 text-sm">{item.timestamp} · {item.action} · {item.actorName}</p>) : <p className="text-sm text-hh-sub">No linked audit entries.</p>}</Section>
    <ReasonModal open={closeOpen} title="Close sample ticket" description="Record the resolution reason. This does not send a message." confirmLabel="Close demo ticket" onCancel={() => setCloseOpen(false)} onConfirm={reason => { if (!canAct) return; updateState(prev => ({ ...prev, supportTickets: prev.supportTickets.map(item => item.id === ticket.id ? { ...item, status: 'closed' } : item) })); logAction('Closed demo support ticket', ticket.id, reason); setCloseOpen(false); }} />
  </div>;
}

export function RefundDetailPage() {
  const { id } = useParams();
  const { auth, state, updateState, logAction } = useAdmin();
  const [confirmOpen, setConfirmOpen] = useState(false);
  const refund = state.refunds.find(item => item.id === id);
  if (!refund) return <MissingRecord back="/admin/finance/settlements" />;
  const booking = state.bookings.find(item => item.id === refund.bookingId);
  const customer = state.users.find(item => item.name === refund.patientName);
  const settlement = state.settlements.find(item => item.bookingId === refund.bookingId);
  const history = state.auditLogs.filter(item => item.target.includes(refund.id) || item.target.includes(refund.bookingId));
  const canProcess = auth.role === 'super_admin' || auth.role === 'finance';
  return <div className="space-y-5">
    <Link to="/admin/finance/settlements" className="text-sm text-hh-link">← Finance ledger</Link>
    <PageHeader title={`Refund ${refund.id}`} subtitle={`${refund.patientName} · ${refund.date}`} actions={<StatusBadge label={refund.status === 'processed' ? 'Demo processed' : 'Queued in demo'} tone={refund.status === 'processed' ? 'good' : 'warn'} />} />
    <Section title="Refund record"><dl className="grid gap-4 sm:grid-cols-3"><Field label="Amount" value={formatInr(refund.amount)} /><Field label="Original payment source" value={refund.source} /><Field label="Reason" value={refund.reason} /><Field label="Booking" value={booking ? <Link to={`/admin/bookings/${booking.id}`} className="text-hh-link">{booking.id} · {booking.title}</Link> : refund.bookingId} /><Field label="Customer" value={customer ? <Link to={`/admin/users/${customer.id}`} className="text-hh-link">{customer.name}</Link> : refund.patientName} /><Field label="Partner payout" value={settlement ? <Link to={`/admin/finance/settlements/${settlement.id}`} className="text-hh-link">{settlement.id} · {settlement.status}</Link> : 'No linked sample row'} /></dl>{canProcess && refund.status === 'pending' && <button type="button" onClick={() => setConfirmOpen(true)} className="mt-4 rounded-lg border border-hh-line px-3 py-2 text-sm text-hh-link">Mark demo processed</button>}</Section>
    <Section title="Local audit trail">{history.length ? history.map(item => <p key={item.id} className="border-t border-hh-line py-2 text-sm">{item.timestamp} · {item.action} · {item.actorName}</p>) : <p className="text-sm text-hh-sub">No linked audit entries.</p>}</Section>
    <ReasonModal open={confirmOpen} title="Process sample refund" description="This marks the refund processed in the admin demo. No payment is sent." confirmLabel="Mark demo processed" onCancel={() => setConfirmOpen(false)} onConfirm={reason => { if (!canProcess || refund.status !== 'pending') return; updateState(prev => processDemoRefund(prev, refund)); logAction('Marked demo refund processed', `${refund.id} ${refund.bookingId}`, reason); setConfirmOpen(false); }} />
  </div>;
}

export function ReviewDetailPage() {
  const { id } = useParams();
  const { auth, state, updateState, logAction } = useAdmin();
  const [decision, setDecision] = useState<'kept' | 'removed' | null>(null);
  const review = state.reviews.find(item => item.id === id);
  if (!review) return <MissingRecord back="/admin/disputes" />;
  const booking = state.bookings.find(item => item.id === review.bookingId);
  const partner = state.partners.find(item => item.businessName === review.partnerName);
  const customer = state.users.find(item => item.name === review.patientName);
  const history = state.auditLogs.filter(item => item.target.includes(review.id));
  const canModerate = auth.role === 'super_admin' || auth.role === 'support';
  return <div className="space-y-5">
    <Link to="/admin/disputes" className="text-sm text-hh-link">← Moderation queue</Link>
    <PageHeader title={`Review ${review.id}`} subtitle={`${review.rating}/5 · ${review.flaggedReason}`} actions={<StatusBadge label={review.status} tone={review.status === 'flagged' ? 'warn' : review.status === 'kept' ? 'good' : 'bad'} />} />
    <Section title="Review evidence"><dl className="grid gap-4 sm:grid-cols-2"><Field label="Comment" value={review.comment} /><Field label="Flag reason" value={review.flaggedReason} /><Field label="Booking" value={booking ? <Link to={`/admin/bookings/${booking.id}`} className="text-hh-link">{booking.id}</Link> : review.bookingId} /><Field label="Partner" value={partner ? <Link to={`/admin/partners/${partner.id}`} className="text-hh-link">{partner.businessName}</Link> : review.partnerName} /><Field label="Customer" value={customer ? <Link to={`/admin/users/${customer.id}`} className="text-hh-link">{customer.name}</Link> : review.patientName} /></dl>{canModerate && review.status === 'flagged' && <div className="mt-4 flex gap-2"><button type="button" onClick={() => setDecision('kept')} className="rounded-lg border border-hh-line px-3 py-2 text-sm">Keep review</button><button type="button" onClick={() => setDecision('removed')} className="rounded-lg border border-hh-line px-3 py-2 text-sm text-hh-bad">Remove review</button></div>}</Section>
    <Section title="Local audit trail">{history.length ? history.map(item => <p key={item.id} className="border-t border-hh-line py-2 text-sm">{item.timestamp} · {item.action} · {item.actorName}{item.reason ? ` · ${item.reason}` : ''}</p>) : <p className="text-sm text-hh-sub">No linked audit entries.</p>}</Section>
    <ReasonModal open={Boolean(decision)} title="Moderate sample review" description="Record why this flagged review should be kept or removed." confirmLabel="Save decision" onCancel={() => setDecision(null)} onConfirm={reason => { if (!canModerate || !decision || review.status !== 'flagged') return; updateState(prev => ({ ...prev, reviews: prev.reviews.map(item => item.id === review.id ? { ...item, status: decision } : item) })); logAction(`Marked demo rating ${decision}`, review.id, reason); setDecision(null); }} />
  </div>;
}

export function DeletionDetailPage() {
  const { id } = useParams();
  const { auth, state, updateState, logAction } = useAdmin();
  const [confirmOpen, setConfirmOpen] = useState(false);
  const request = state.deletionRequests.find(item => item.id === id);
  if (!request) return <MissingRecord back="/admin/disputes" />;
  const customer = state.users.find(item => item.id === request.userId);
  const bookings = state.bookings.filter(item => item.patientName === request.userName || Boolean(request.phone) && item.patientPhone === request.phone);
  const tickets = state.supportTickets.filter(item => item.requester === request.userName);
  const history = state.auditLogs.filter(item => item.target.includes(request.id) || item.target.includes(request.userId));
  return <div className="space-y-5">
    <Link to="/admin/disputes" className="text-sm text-hh-link">← Privacy queue</Link>
    <PageHeader title={`Deletion request ${request.id}`} subtitle={`${request.userName} · ${request.requestedAt}`} actions={<StatusBadge label={request.status} tone={request.status === 'processed' ? 'good' : 'warn'} />} />
    <Section title="Scope in this admin demo"><p className="text-sm text-hh-sub">The sample action anonymizes this customer profile and matching admin booking, clinical, support, review and incident fields. Other apps and any backend remain separate.</p><dl className="mt-4 grid gap-4 sm:grid-cols-3"><Field label="Customer" value={customer ? <Link to={`/admin/users/${customer.id}`} className="text-hh-link">{customer.name}</Link> : request.userId} /><Field label="Matching bookings" value={bookings.length} /><Field label="Matching tickets" value={tickets.length} /><Field label="Phone" value={request.phone || 'Removed'} /></dl>{auth.role === 'super_admin' && request.status === 'pending' && <button type="button" onClick={() => setConfirmOpen(true)} className="mt-4 rounded-lg border border-hh-line px-3 py-2 text-sm text-hh-bad">Anonymize sample account</button>}</Section>
    <Section title="Local audit trail">{history.length ? history.map(item => <p key={item.id} className="border-t border-hh-line py-2 text-sm">{item.timestamp} · {item.action} · {item.actorName}{item.reason ? ` · ${item.reason}` : ''}</p>) : <p className="text-sm text-hh-sub">No linked audit entries.</p>}</Section>
    <ReasonModal open={confirmOpen} title="Anonymize sample account" description="This changes matching admin demo records. Record the reason before continuing." confirmLabel="Anonymize sample" onCancel={() => setConfirmOpen(false)} onConfirm={reason => { if (auth.role !== 'super_admin' || request.status !== 'pending') return; updateState(prev => processDemoDeletion(prev, request)); logAction('Anonymized demo user account', `${request.id} ${request.userId}`, reason); setConfirmOpen(false); }} />
  </div>;
}

export function ConciergeDetailPage() {
  const { id } = useParams();
  const { auth, state, updateState, logAction } = useAdmin();
  const [name, setName] = useState('');
  const [price, setPrice] = useState('');
  const [callback, setCallback] = useState('');
  const request = state.conciergeRequests.find(item => item.id === id);
  if (!request) return <MissingRecord back="/admin/concierge" />;
  const customer = state.users.find(item => (Boolean(item.phone) && item.phone === request.patientPhone) || item.name === request.patientName);
  const history = state.auditLogs.filter(item => item.target.includes(request.id));
  const canAct = auth.role === 'super_admin' || auth.role === 'care_concierge';
  const total = request.cartItems.reduce((sum, item) => sum + item.price, 0);
  const setStatus = (status: typeof request.status) => {
    if (!canAct) return;
    updateState(prev => ({ ...prev, conciergeRequests: prev.conciergeRequests.map(item => item.id === request.id ? { ...item, status, assignedTo: item.assignedTo ?? auth.actorName } : item) }));
    logAction(`Recorded demo concierge ${status}`, request.id);
  };
  return <div className="space-y-5">
    <Link to="/admin/concierge" className="text-sm text-hh-link">← Concierge desk</Link>
    <PageHeader title={`Request ${request.id}`} subtitle={`${request.patientName} · ${request.createdAt}`} actions={<StatusBadge label={request.status.replace('_', ' ')} tone={request.status === 'paid' ? 'good' : 'info'} />} />
    <div className="grid gap-3 sm:grid-cols-3"><StatCard label="Cart total" value={formatInr(total)} /><StatCard label="Items" value={request.cartItems.length} /><StatCard label="Owner" value={request.assignedTo ?? 'Unclaimed'} /></div>
    <Section title="Request and callback"><dl className="grid gap-4 sm:grid-cols-3"><Field label="Customer" value={customer ? <Link to={`/admin/users/${customer.id}`} className="text-hh-link">{customer.name}</Link> : request.patientName} /><Field label="District" value={request.district} /><Field label="Input" value={request.noteType} /><Field label="Summary" value={request.summary} /><Field label="Last callback note" value={request.callbackNote ?? 'None recorded'} /></dl><p className="text-xs text-hh-sub">The sample record describes an attachment; no image or audio file is attached.</p>{canAct && request.status !== 'paid' && <form onSubmit={event => { event.preventDefault(); if (!callback.trim()) return; updateState(prev => ({ ...prev, conciergeRequests: prev.conciergeRequests.map(item => item.id === request.id ? { ...item, assignedTo: auth.actorName, callbackNote: callback.trim(), status: item.status === 'new' ? 'in_progress' : item.status } : item) })); logAction('Recorded demo concierge callback', request.id); setCallback(''); }} className="mt-3 flex gap-2"><input required value={callback} onChange={event => setCallback(event.target.value)} aria-label="Callback attempt" placeholder="Callback attempt or next step" className="h-9 flex-1 rounded-lg border border-hh-line px-2 text-sm" /><button type="submit" className="rounded-lg border border-hh-line px-3 text-sm">Record call</button></form>}</Section>
    <Section title="Cart and customer decision">{request.cartItems.length ? request.cartItems.map((item, index) => <div key={`${item.name}-${index}`} className="flex items-center justify-between border-t border-hh-line py-2 text-sm"><span>{item.name} · {formatInr(item.price)}</span>{canAct && request.status !== 'paid' && <button type="button" onClick={() => { updateState(prev => ({ ...prev, conciergeRequests: prev.conciergeRequests.map(row => row.id === request.id ? { ...row, cartItems: row.cartItems.filter((_, itemIndex) => itemIndex !== index), status: 'in_progress' } : row) })); logAction('Removed demo concierge cart item', request.id); }} className="text-hh-bad">Remove</button>}</div>) : <p className="text-sm text-hh-sub">No sample cart items.</p>}{canAct && request.status !== 'paid' && <form onSubmit={event => { event.preventDefault(); const amount = Number(price); if (!name.trim() || !Number.isFinite(amount) || amount <= 0) return; updateState(prev => ({ ...prev, conciergeRequests: prev.conciergeRequests.map(item => item.id === request.id ? { ...item, status: 'in_progress', cartItems: [...item.cartItems, { name: name.trim(), price: amount }] } : item) })); logAction('Added demo concierge cart item', request.id); setName(''); setPrice(''); }} className="mt-3 flex flex-wrap gap-2"><input required value={name} onChange={event => setName(event.target.value)} aria-label="Item name" placeholder="Medicine or slot" className="h-9 flex-1 rounded-lg border border-hh-line px-2 text-sm" /><input required type="number" min="0.01" step="0.01" value={price} onChange={event => setPrice(event.target.value)} aria-label="Item price" placeholder="Price" className="h-9 w-28 rounded-lg border border-hh-line px-2 text-sm" /><button type="submit" className="rounded-lg border border-hh-line px-3 text-sm">Add item</button></form>}{canAct && <div className="mt-3 flex flex-wrap gap-2">{request.cartItems.length > 0 && !['cart_sent', 'accepted', 'paid'].includes(request.status) && <button type="button" onClick={() => setStatus('cart_sent')} className="rounded-lg border border-hh-line px-3 py-2 text-sm">Send demo cart</button>}{request.status === 'cart_sent' && <><button type="button" onClick={() => setStatus('accepted')} className="rounded-lg border border-hh-line px-3 py-2 text-sm">Record acceptance</button><button type="button" onClick={() => setStatus('declined')} className="rounded-lg border border-hh-line px-3 py-2 text-sm">Record decline</button></>}{request.status === 'accepted' && <button type="button" onClick={() => setStatus('paid')} className="rounded-lg border border-hh-line px-3 py-2 text-sm">Mark demo payment</button>}</div>}</Section>
    <Section title="Local audit trail">{history.length ? history.map(item => <p key={item.id} className="border-t border-hh-line py-2 text-sm">{item.timestamp} · {item.action} · {item.actorName}</p>) : <p className="text-sm text-hh-sub">No linked audit entries.</p>}</Section>
  </div>;
}

export function TripDetailPage() {
  const { id } = useParams();
  const { auth, state, updateState, logAction } = useAdmin();
  const [noAcceptOpen, setNoAcceptOpen] = useState(false);
  const trip = state.liveTrips.find(item => item.id === id);
  if (!trip) return <MissingRecord back="/admin/live-trips" />;
  const booking = state.bookings.find(item => item.id === trip.bookingId);
  const rider = state.riders.find(item => item.name === trip.driverName || item.vehiclePlate === trip.vehiclePlate);
  const history = state.auditLogs.filter(item => item.target.includes(trip.id) || item.target.includes(trip.bookingId));
  const canAct = auth.role === 'super_admin' || auth.role === 'operations';
  const advance = () => {
    if (!canAct || !['en_route_pickup', 'on_board'].includes(trip.status)) return;
    const next = trip.status === 'en_route_pickup' ? 'on_board' : 'dropped';
    updateState(prev => ({ ...prev, liveTrips: prev.liveTrips.map(item => item.id === trip.id ? { ...item, status: next, boardingOtpStatus: next === 'on_board' ? 'verified' : item.boardingOtpStatus, dropOtpStatus: next === 'dropped' ? 'verified' : item.dropOtpStatus } : item), bookings: next === 'dropped' ? prev.bookings.map(item => item.id === trip.bookingId ? { ...item, status: 'completed', steps: [...item.steps, { label: 'Demo trip drop-off recorded', done: true }] } : item) : prev.bookings }));
    logAction(`Recorded demo trip ${next}`, `${trip.id} ${trip.bookingId}`);
  };
  return <div className="space-y-5">
    <Link to="/admin/live-trips" className="text-sm text-hh-link">← Live trips</Link>
    <PageHeader title={`${trip.serviceType} · ${trip.id}`} subtitle={trip.bookingId} actions={<StatusBadge label={trip.status.replaceAll('_', ' ')} tone={trip.status === 'dropped' ? 'good' : trip.status === 'no_accept' ? 'bad' : 'info'} />} />
    {trip.status === 'no_accept' && trip.serviceType === 'Road ambulance' && <p role="alert" className="rounded-xl border border-hh-line bg-hh-bg p-3 text-sm text-hh-bad">For an actual emergency, call 108 or 112. This is a sample dispatch record.</p>}
    <Section title="Dispatch and route"><dl className="grid gap-4 sm:grid-cols-3"><Field label="Booking" value={booking ? <Link to={`/admin/bookings/${booking.id}`} className="text-hh-link">{booking.id}</Link> : trip.bookingId} /><Field label="Driver" value={rider ? <Link to={`/admin/riders/${rider.id}`} className="text-hh-link">{rider.name}</Link> : trip.driverName} /><Field label="Vehicle" value={trip.vehiclePlate} /><Field label="Patient" value={trip.patientName} /><Field label="Pickup" value={trip.pickup} /><Field label="Drop" value={trip.drop} /><Field label="Sample ETA" value={`${trip.etaMins} minutes`} /><Field label="Boarding handshake" value={trip.boardingOtpStatus} /><Field label="Drop handshake" value={trip.dropOtpStatus} /></dl><p className="mt-3 text-xs text-hh-sub">No GPS track or secret handshake code is stored on this page.</p>{canAct && ['en_route_pickup', 'on_board'].includes(trip.status) && <div className="mt-3 flex gap-2"><button type="button" onClick={advance} className="rounded-lg border border-hh-line px-3 py-2 text-sm">{trip.status === 'on_board' ? 'Record sample drop-off' : 'Record sample boarding'}</button>{trip.status === 'en_route_pickup' && <button type="button" onClick={() => setNoAcceptOpen(true)} className="rounded-lg border border-hh-line px-3 py-2 text-sm text-hh-bad">Record no accept</button>}</div>}</Section>
    <Section title="Local audit trail">{history.length ? history.map(item => <p key={item.id} className="border-t border-hh-line py-2 text-sm">{item.timestamp} · {item.action} · {item.actorName}{item.reason ? ` · ${item.reason}` : ''}</p>) : <p className="text-sm text-hh-sub">No linked audit entries.</p>}</Section>
    <ReasonModal open={noAcceptOpen} title="Record no-accept event" description="The booking stays open for operations. Record the reason." confirmLabel="Record demo event" onCancel={() => setNoAcceptOpen(false)} onConfirm={reason => { if (!canAct || trip.status !== 'en_route_pickup') return; updateState(prev => ({ ...prev, liveTrips: prev.liveTrips.map(item => item.id === trip.id ? { ...item, status: 'no_accept' } : item) })); logAction('Recorded demo trip no accept', `${trip.id} ${trip.bookingId}`, reason); setNoAcceptOpen(false); }} />
  </div>;
}

export function CampDetailPage() {
  const { id } = useParams();
  const { state } = useAdmin();
  const camp = state.camps.find(item => item.id === id);
  if (!camp) return <MissingRecord back="/admin/content/languages?tab=camps" />;
  const registrations = state.campRegistrations.filter(item => item.campId === camp.id);
  const history = state.auditLogs.filter(item => item.target.includes(camp.id) || registrations.some(registration => item.target.includes(registration.id)));
  return <div className="space-y-5">
    <Link to="/admin/content/languages?tab=camps" className="text-sm text-hh-link">← Health camps</Link>
    <PageHeader title={camp.title} subtitle={`${camp.id} · ${camp.district} · ${camp.date}`} actions={<StatusBadge label={camp.status} tone={camp.status === 'completed' ? 'good' : 'info'} />} />
    <div className="grid gap-3 sm:grid-cols-3"><StatCard label="Registered" value={camp.registeredCount} /><StatCard label="Attended" value={camp.attendedCount} /><StatCard label="Capacity" value={camp.capacity} /></div>
    <Section title="Event details"><dl className="grid gap-4 sm:grid-cols-3"><Field label="Venue" value={camp.venue} /><Field label="District" value={camp.district} /><Field label="Included checks" value={camp.checksIncluded} /></dl></Section>
    <Section title="Admin sample roster"><p className="text-xs text-hh-sub">Seeded aggregate counts may include attendees without an individual sample row. Only names entered in this admin demo appear below.</p>{registrations.length ? registrations.map(item => <p key={item.id} className="border-t border-hh-line py-2 text-sm">{item.attendeeName} · {item.status}</p>) : <p className="text-sm text-hh-sub">No individual registration rows.</p>}<Link to={`/admin/content/languages?tab=camps&id=${camp.id}`} className="text-sm text-hh-link">Manage registration and attendance →</Link></Section>
    <Section title="Local audit trail">{history.length ? history.map(item => <p key={item.id} className="border-t border-hh-line py-2 text-sm">{item.timestamp} · {item.action} · {item.actorName}</p>) : <p className="text-sm text-hh-sub">No linked audit entries.</p>}</Section>
  </div>;
}

export function PartnerAdDetailPage() {
  const { id } = useParams();
  const { state } = useAdmin();
  const ad = state.partnerAds.find(item => item.id === id);
  if (!ad) return <MissingRecord back="/admin/content/languages?tab=promotions" />;
  const partner = state.partners.find(item => item.id === ad.partnerId);
  const placement = state.adPlacements.find(item => item.id === ad.placementId);
  const occupants = state.partnerAds.filter(item => item.id !== ad.id && item.status === 'approved' && item.placementId === ad.placementId && item.district === ad.district && item.weekStart === ad.weekStart && item.position === ad.position);
  const history = state.auditLogs.filter(item => item.target.includes(ad.id) || item.target.includes(ad.partnerId));
  return <div className="space-y-5">
    <Link to="/admin/content/languages?tab=promotions" className="text-sm text-hh-link">← Promotions</Link>
    <PageHeader title={`Ad ${ad.id}`} subtitle={`${ad.district} · week of ${ad.weekStart}`} actions={<StatusBadge label={ad.status === 'approved' && !demoAdVisible(state, ad) ? 'Paused by eligibility' : ad.status} tone={demoAdVisible(state, ad) ? 'good' : 'warn'} />} />
    <div className="grid gap-3 sm:grid-cols-3"><StatCard label="Booked sample charge" value={formatInr(ad.charge)} /><StatCard label="Sample credit" value={formatInr(ad.creditAmount)} /><StatCard label="Slot occupants" value={occupants.length + (ad.status === 'approved' ? 1 : 0)} /></div>
    <Section title="Creative and placement"><dl className="grid gap-4 sm:grid-cols-3"><Field label="Headline" value={ad.headline} /><Field label="Partner" value={partner ? <Link to={`/admin/partners/${partner.id}`} className="text-hh-link">{partner.businessName}</Link> : ad.partnerName} /><Field label="Placement" value={placement?.name ?? ad.placementId} /><Field label="Position" value={ad.position} /><Field label="Share mode" value={ad.shareMode} /><Field label="District" value={ad.district} /><Field label="Review reason" value={ad.reason ?? 'None recorded'} /><Field label="Visible in demo" value={demoAdVisible(state, ad) ? 'Eligible' : 'No'} /></dl><p className="mt-3 text-xs text-hh-sub">No real ad payment, wallet credit or user impression is recorded here.</p></Section>
    <Section title="Shared position">{occupants.length ? occupants.map(item => <Link key={item.id} to={`/admin/content/ads/${item.id}`} className="block border-t border-hh-line py-2 text-sm text-hh-link">{item.partnerName} · {item.shareMode}</Link>) : <p className="text-sm text-hh-sub">No other approved ad occupies this sample position.</p>}<Link to="/admin/content/languages?tab=promotions" className="text-sm text-hh-link">Review, revise or pause in promotions →</Link></Section>
    <Section title="Local audit trail">{history.length ? history.map(item => <p key={item.id} className="border-t border-hh-line py-2 text-sm">{item.timestamp} · {item.action} · {item.actorName}{item.reason ? ` · ${item.reason}` : ''}</p>) : <p className="text-sm text-hh-sub">No linked audit entries.</p>}</Section>
  </div>;
}
