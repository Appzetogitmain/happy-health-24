import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { PageHeader, ReasonModal, StatusBadge, formatInr } from '../components/ui';
import { useAdmin } from '../store/adminStore';
import { recordDemoCampaignUse } from '../store/demoRules';
import { ROLE_LABELS } from '../types';

function Item({ label, children }: { label: string; children: React.ReactNode }) {
  return <div><dt className="text-xs text-hh-sub">{label}</dt><dd className="mt-1 text-sm font-medium text-hh-ink">{children === null || children === undefined || children === '' ? '—' : children}</dd></div>;
}

function Card({ title, children }: { title: string; children: React.ReactNode }) {
  return <section className="space-y-4 rounded-xl border border-hh-line bg-hh-surface p-5"><h2 className="text-sm font-semibold text-hh-ink">{title}</h2>{children}</section>;
}

function Missing({ back }: { back: string }) {
  return <p className="rounded-xl border border-hh-line bg-hh-surface p-5 text-sm">Record not found. <Link to={back} className="text-hh-link">Return to list</Link></p>;
}

export function DirectoryDetailPage() {
  const { id } = useParams();
  const { state } = useAdmin();
  const entry = state.directories.find(item => item.id === id);
  if (!entry) return <Missing back="/admin/directories?tab=directories" />;
  const history = state.auditLogs.filter(item => item.target.includes(entry.id) || item.target.includes(entry.name));
  return <div className="space-y-5"><Link to="/admin/directories?tab=directories" className="text-sm text-hh-link">← Directory</Link><PageHeader title={entry.name} subtitle={`${entry.id} · ${entry.directoryType}`} actions={<StatusBadge label={entry.directoryType} tone="info" />} />
    <Card title="Directory record"><dl className="grid gap-4 sm:grid-cols-3"><Item label="Category">{entry.category}</Item><Item label="District">{entry.district}</Item><Item label="State">{entry.state}</Item><Item label="Helpline">{entry.helpline}</Item><Item label="Last updated">{entry.lastUpdated}</Item></dl><p className="text-xs text-hh-sub">This is a sample directory listing. The current fixture has no verified address, network contract or opening hours.</p></Card>
    <Card title="Local audit trail">{history.length ? history.map(item => <p key={item.id} className="border-t border-hh-line py-2 text-sm">{item.timestamp} · {item.action} · {item.actorName}</p>) : <p className="text-sm text-hh-sub">No linked audit entries.</p>}</Card>
  </div>;
}

export function BloodBankDetailPage() {
  const { id } = useParams();
  const { state, updateState, logAction } = useAdmin();
  const [resolveOpen, setResolveOpen] = useState(false);
  const bank = state.bloodBanks.find(item => item.id === id);
  if (!bank) return <Missing back="/admin/directories?tab=blood" />;
  const history = state.auditLogs.filter(item => item.target.includes(bank.id) || item.target.includes(bank.name));
  return <div className="space-y-5"><Link to="/admin/directories?tab=blood" className="text-sm text-hh-link">← Blood banks</Link><PageHeader title={bank.name} subtitle={`${bank.id} · ${bank.district}`} actions={<StatusBadge label={bank.verified ? 'Verified sample' : 'Unverified'} tone={bank.verified ? 'good' : 'warn'} />} />
    <Card title="Bank and moderation"><dl className="grid gap-4 sm:grid-cols-3"><Item label="Licence number">{bank.licenceNo}</Item><Item label="Units shown in sample">{bank.unitsAvailable}</Item><Item label="Reported chats">{bank.reportedChats}</Item></dl><p className="text-xs text-hh-sub">Chat messages and blood-group inventory are absent from this fixture. The count is a sample moderation queue only.</p>{bank.reportedChats > 0 && <button type="button" onClick={() => setResolveOpen(true)} className="rounded-lg border border-hh-line px-3 py-2 text-sm text-hh-link">Resolve sample reports with reason</button>}</Card>
    <Card title="Local audit trail">{history.length ? history.map(item => <p key={item.id} className="border-t border-hh-line py-2 text-sm">{item.timestamp} · {item.action} · {item.actorName}{item.reason ? ` · ${item.reason}` : ''}</p>) : <p className="text-sm text-hh-sub">No linked audit entries.</p>}</Card>
    <ReasonModal open={resolveOpen} title="Resolve sample chat reports" description="No message content is available in the fixture. Record why the report count is cleared." confirmLabel="Resolve sample reports" onCancel={() => setResolveOpen(false)} onConfirm={reason => { if (bank.reportedChats <= 0) return; updateState(prev => ({ ...prev, bloodBanks: prev.bloodBanks.map(item => item.id === bank.id ? { ...item, reportedChats: 0 } : item) })); logAction('Resolved demo blood chat reports', bank.id, reason); setResolveOpen(false); }} />
  </div>;
}

export function ResaleDetailPage() {
  const { id } = useParams();
  const { state, updateState, logAction } = useAdmin();
  const [decision, setDecision] = useState<'approved' | 'removed' | null>(null);
  const listing = state.resaleListings.find(item => item.id === id);
  if (!listing) return <Missing back="/admin/directories?tab=resale" />;
  const history = state.auditLogs.filter(item => item.target.includes(listing.id));
  return <div className="space-y-5"><Link to="/admin/directories?tab=resale" className="text-sm text-hh-link">← Resale queue</Link><PageHeader title={listing.itemName} subtitle={`${listing.id} · ${listing.district}`} actions={<StatusBadge label={listing.status} tone={listing.status === 'approved' ? 'good' : listing.status === 'removed' ? 'bad' : 'warn'} />} />
    <Card title="Listing evidence"><dl className="grid gap-4 sm:grid-cols-3"><Item label="Seller">{listing.sellerName}</Item><Item label="Condition">{listing.condition}</Item><Item label="Sample price">{formatInr(listing.price)}</Item></dl><p className="text-xs text-hh-sub">The fixture has no seller ID, photos, inspection or ownership documents.</p>{listing.status === 'pending' && <div className="flex gap-2"><button type="button" onClick={() => setDecision('approved')} className="rounded-lg border border-hh-line px-3 py-2 text-sm">Approve with reason</button><button type="button" onClick={() => setDecision('removed')} className="rounded-lg border border-hh-line px-3 py-2 text-sm text-hh-bad">Remove with reason</button></div>}</Card>
    <Card title="Local audit trail">{history.length ? history.map(item => <p key={item.id} className="border-t border-hh-line py-2 text-sm">{item.timestamp} · {item.action} · {item.actorName}{item.reason ? ` · ${item.reason}` : ''}</p>) : <p className="text-sm text-hh-sub">No linked audit entries.</p>}</Card>
    <ReasonModal open={Boolean(decision)} title="Moderate sample listing" description="Record the basis for the sample moderation decision." confirmLabel="Save decision" onCancel={() => setDecision(null)} onConfirm={reason => { if (!decision || listing.status !== 'pending') return; updateState(prev => ({ ...prev, resaleListings: prev.resaleListings.map(item => item.id === listing.id ? { ...item, status: decision } : item) })); logAction(`${decision === 'approved' ? 'Approved' : 'Removed'} demo resale listing`, listing.id, reason); setDecision(null); }} />
  </div>;
}

export function CampaignDetailPage() {
  const { id } = useParams();
  const { state, updateState, logAction } = useAdmin();
  const [amount, setAmount] = useState('');
  const campaign = state.campaigns.find(item => item.id === id);
  if (!campaign) return <Missing back="/admin/finance/commercial?tab=campaigns" />;
  const history = state.auditLogs.filter(item => item.target.includes(campaign.id) || item.target.includes(campaign.code));
  return <div className="space-y-5"><Link to="/admin/finance/commercial?tab=campaigns" className="text-sm text-hh-link">← Campaigns</Link><PageHeader title={campaign.code} subtitle={`${campaign.id} · ${campaign.kind}`} actions={<StatusBadge label={campaign.active ? 'Active' : 'Paused / exhausted'} tone={campaign.active ? 'good' : 'warn'} />} />
    <Card title="Offer and budget"><dl className="grid gap-4 sm:grid-cols-3"><Item label="Sample discount">{formatInr(campaign.discount)}</Item><Item label="Budget">{formatInr(campaign.budget)}</Item><Item label="Spent">{formatInr(campaign.spent)}</Item><Item label="Remaining">{formatInr(Math.max(0, campaign.budget - campaign.spent))}</Item></dl><form onSubmit={event => { event.preventDefault(); const spend = Number(amount); const next = recordDemoCampaignUse(state, campaign, spend); if (next === state) return; updateState(() => next); logAction('Recorded demo campaign redemption', `${campaign.code} · ${formatInr(spend)}`); setAmount(''); }} className="flex flex-wrap gap-2"><input type="number" min="0.01" step="0.01" required value={amount} onChange={event => setAmount(event.target.value)} aria-label="Sample redemption amount" placeholder="Redemption amount" className="h-9 w-40 rounded-lg border border-hh-line px-2 text-sm" /><button type="submit" disabled={!campaign.active} className="rounded-lg border border-hh-line px-3 text-sm disabled:opacity-50">Record sample use</button><button type="button" onClick={() => { updateState(prev => ({ ...prev, campaigns: prev.campaigns.map(item => item.id === campaign.id ? { ...item, active: !item.active && item.spent < item.budget } : item) })); logAction('Toggled demo campaign', campaign.code); }} className="rounded-lg border border-hh-line px-3 text-sm">{campaign.active ? 'Pause' : 'Resume'}</button></form><p className="text-xs text-hh-sub">A sample redemption changes the admin budget only. No user coupon is applied.</p></Card>
    <Card title="Local audit trail">{history.length ? history.map(item => <p key={item.id} className="border-t border-hh-line py-2 text-sm">{item.timestamp} · {item.action} · {item.actorName}</p>) : <p className="text-sm text-hh-sub">No linked audit entries.</p>}</Card>
  </div>;
}

export function SubscriptionDetailPage() {
  const { id } = useParams();
  const { state, updateState, logAction } = useAdmin();
  const [decision, setDecision] = useState<'grace' | 'demo_paid' | null>(null);
  const bill = state.subscriptionBills.find(item => item.id === id);
  if (!bill) return <Missing back="/admin/finance/commercial?tab=billing" />;
  const partner = state.partners.find(item => item.id === bill.partnerId);
  const history = state.auditLogs.filter(item => item.target.includes(bill.id) || item.target.includes(bill.partnerId));
  return <div className="space-y-5"><Link to="/admin/finance/commercial?tab=billing" className="text-sm text-hh-link">← Subscription billing</Link><PageHeader title={`Bill ${bill.id}`} subtitle={`${bill.partnerName} · ${bill.period}`} actions={<StatusBadge label={bill.status.replace('_', ' ')} tone={bill.status === 'demo_paid' ? 'good' : 'warn'} />} />
    <Card title="Bill record"><dl className="grid gap-4 sm:grid-cols-3"><Item label="Partner">{partner ? <Link to={`/admin/partners/${partner.id}`} className="text-hh-link">{partner.businessName}</Link> : bill.partnerName}</Item><Item label="Plan">{bill.plan}</Item><Item label="Period">{bill.period}</Item><Item label="Amount before tax">{formatInr(bill.amount)}</Item></dl><p className="text-xs text-hh-sub">No invoice or real payment is generated by this sample bill.</p>{bill.status !== 'demo_paid' && <div className="flex gap-2">{bill.status === 'due' && <button type="button" onClick={() => setDecision('grace')} className="rounded-lg border border-hh-line px-3 py-2 text-sm">Move to grace</button>}<button type="button" onClick={() => setDecision('demo_paid')} className="rounded-lg border border-hh-line px-3 py-2 text-sm">Mark demo paid</button></div>}</Card>
    <Card title="Local audit trail">{history.length ? history.map(item => <p key={item.id} className="border-t border-hh-line py-2 text-sm">{item.timestamp} · {item.action} · {item.actorName}{item.reason ? ` · ${item.reason}` : ''}</p>) : <p className="text-sm text-hh-sub">No linked audit entries.</p>}</Card>
    <ReasonModal open={Boolean(decision)} title="Update sample subscription bill" description="Record why the bill status is changing. No charge is made." confirmLabel="Save demo status" onCancel={() => setDecision(null)} onConfirm={reason => { if (!decision || bill.status === 'demo_paid') return; updateState(prev => ({ ...prev, subscriptionBills: prev.subscriptionBills.map(item => item.id === bill.id ? { ...item, status: decision } : item) })); logAction(`Marked demo subscription bill ${decision}`, `${bill.id} ${bill.partnerId}`, reason); setDecision(null); }} />
  </div>;
}

export function MembershipDetailPage() {
  const { id } = useParams();
  const { state, updateState, logAction } = useAdmin();
  const [confirmOpen, setConfirmOpen] = useState(false);
  const offer = state.membershipOffers.find(item => item.id === id);
  if (!offer) return <Missing back="/admin/finance/commercial?tab=membership" />;
  const history = state.auditLogs.filter(item => item.target.includes(offer.id) || item.target.includes(offer.name));
  return <div className="space-y-5"><Link to="/admin/finance/commercial?tab=membership" className="text-sm text-hh-link">← Membership offers</Link><PageHeader title={offer.name} subtitle={offer.id} actions={<StatusBadge label={offer.active ? 'Active in demo' : 'Draft / paused'} tone={offer.active ? 'good' : 'warn'} />} />
    <Card title="Offer terms"><dl className="grid gap-4 sm:grid-cols-3"><Item label="Term">{offer.months} months</Item><Item label="Audience">{offer.family ? 'Family' : 'Individual'}</Item><Item label="Staff-entered sample price">{formatInr(offer.price)}</Item></dl><p className="text-xs text-hh-sub">The fixture has no enrolled members or approved benefit schedule. This offer does not charge another app.</p><button type="button" onClick={() => setConfirmOpen(true)} className="rounded-lg border border-hh-line px-3 py-2 text-sm">{offer.active ? 'Pause sample offer' : 'Activate sample offer'}</button></Card>
    <Card title="Local audit trail">{history.length ? history.map(item => <p key={item.id} className="border-t border-hh-line py-2 text-sm">{item.timestamp} · {item.action} · {item.actorName}{item.reason ? ` · ${item.reason}` : ''}</p>) : <p className="text-sm text-hh-sub">No linked audit entries.</p>}</Card>
    <ReasonModal open={confirmOpen} title="Change sample membership offer" description="Record the reason for changing its demo visibility." confirmLabel="Save demo status" onCancel={() => setConfirmOpen(false)} onConfirm={reason => { updateState(prev => ({ ...prev, membershipOffers: prev.membershipOffers.map(item => item.id === offer.id ? { ...item, active: !item.active } : item) })); logAction('Toggled demo membership offer', offer.id, reason); setConfirmOpen(false); }} />
  </div>;
}

export function CodReceiptDetailPage() {
  const { id } = useParams();
  const { state } = useAdmin();
  const receipt = state.codSettlements.find(item => item.id === id);
  if (!receipt) return <Missing back="/admin/finance/settlements?tab=cod" />;
  const rider = state.riders.find(item => item.id === receipt.riderId);
  const history = state.auditLogs.filter(item => item.target.includes(receipt.id) || item.target.includes(receipt.reference));
  return <div className="space-y-5"><Link to="/admin/finance/settlements?tab=cod" className="text-sm text-hh-link">← COD ledger</Link><PageHeader title={`Receipt ${receipt.id}`} subtitle={`${receipt.riderName} · ${receipt.date}`} actions={<StatusBadge label="Recorded in demo" tone="good" />} />
    <Card title="Collection record"><dl className="grid gap-4 sm:grid-cols-3"><Item label="Rider">{rider ? <Link to={`/admin/riders/${rider.id}`} className="text-hh-link">{rider.name}</Link> : receipt.riderName}</Item><Item label="Amount">{formatInr(receipt.amount)}</Item><Item label="Mode">{receipt.mode}</Item><Item label="Staff-entered reference">{receipt.reference}</Item><Item label="Recorded date">{receipt.date}</Item></dl><p className="text-xs text-hh-sub">This confirms a sample ledger entry only; no bank or cash desk reconciliation is available.</p></Card>
    <Card title="Local audit trail">{history.length ? history.map(item => <p key={item.id} className="border-t border-hh-line py-2 text-sm">{item.timestamp} · {item.action} · {item.actorName}</p>) : <p className="text-sm text-hh-sub">No exact audit entry linked to this receipt ID.</p>}</Card>
  </div>;
}

export function InvoiceDetailPage() {
  const { id } = useParams();
  const { state } = useAdmin();
  const invoice = state.invoices.find(item => item.id === id);
  if (!invoice) return <Missing back="/admin/finance/settlements?tab=invoices" />;
  const partner = state.partners.find(item => item.businessName === invoice.partnerName);
  const history = state.auditLogs.filter(item => item.target.includes(invoice.id));
  return <div className="space-y-5"><Link to="/admin/finance/settlements?tab=invoices" className="text-sm text-hh-link">← Finance documents</Link><PageHeader title={`Document ${invoice.id}`} subtitle={`${invoice.type} · ${invoice.period}`} actions={<StatusBadge label="Sample record" tone="info" />} />
    <Card title="Document data"><dl className="grid gap-4 sm:grid-cols-3"><Item label="Partner">{partner ? <Link to={`/admin/partners/${partner.id}`} className="text-hh-link">{partner.businessName}</Link> : invoice.partnerName}</Item><Item label="Type">{invoice.type}</Item><Item label="Period">{invoice.period}</Item><Item label="Amount">{formatInr(invoice.amount)}</Item><Item label="Tax line">{formatInr(invoice.taxAmount)}</Item><Item label="Issued">{invoice.issuedAt}</Item></dl><p className="text-xs text-hh-sub">The finance list exports these fields as sample CSV. No signed tax invoice or certificate file is attached.</p></Card>
    <Card title="Local audit trail">{history.length ? history.map(item => <p key={item.id} className="border-t border-hh-line py-2 text-sm">{item.timestamp} · {item.action} · {item.actorName}</p>) : <p className="text-sm text-hh-sub">No linked audit entries.</p>}</Card>
  </div>;
}

export function StaffDetailPage() {
  const { id } = useParams();
  const { state } = useAdmin();
  const member = state.staff.find(item => item.id === id);
  if (!member) return <Missing back="/admin/staff?tab=staff" />;
  const history = state.auditLogs.filter(item => item.actorName === member.name || item.target.includes(member.id) || item.target.includes(member.email));
  return <div className="space-y-5"><Link to="/admin/staff?tab=staff" className="text-sm text-hh-link">← Staff roster</Link><PageHeader title={member.name} subtitle={`${member.id} · ${ROLE_LABELS[member.role]}`} actions={<StatusBadge label={member.active ? 'Active' : 'Suspended'} tone={member.active ? 'good' : 'bad'} />} />
    <Card title="Access profile"><dl className="grid gap-4 sm:grid-cols-3"><Item label="Email">{member.email}</Item><Item label="Role">{ROLE_LABELS[member.role]}</Item><Item label="Two-step demo sign-in">{member.twoFactorEnabled ? 'Enabled' : 'Pending'}</Item><Item label="Last sample login">{member.lastLogin}</Item></dl><Link to={`/admin/staff?tab=staff&id=${member.id}`} className="text-sm text-hh-link">Edit role or status in roster →</Link></Card>
    <Card title="Actions linked to this sample staff member">{history.length ? history.map(item => <Link key={item.id} to={`/admin/staff/audit/${item.id}`} className="block border-t border-hh-line py-2 text-sm text-hh-link">{item.timestamp} · {item.action} · {item.target}</Link>) : <p className="text-sm text-hh-sub">No linked audit entries.</p>}</Card>
  </div>;
}

export function AuditEntryDetailPage() {
  const { id } = useParams();
  const { state } = useAdmin();
  const entry = state.auditLogs.find(item => item.id === id);
  if (!entry) return <Missing back="/admin/staff?tab=audit" />;
  const member = state.staff.find(item => item.name === entry.actorName && item.role === entry.actorRole);
  return <div className="space-y-5"><Link to="/admin/staff?tab=audit" className="text-sm text-hh-link">← Audit log</Link><PageHeader title={entry.action} subtitle={`${entry.id} · ${entry.timestamp}`} actions={entry.sensitiveHealthAccess ? <StatusBadge label="Health access" tone="warn" /> : <StatusBadge label="Sample event" tone="info" />} />
    <Card title="Recorded event"><dl className="grid gap-4 sm:grid-cols-2"><Item label="Actor">{member ? <Link to={`/admin/staff/${member.id}`} className="text-hh-link">{member.name}</Link> : entry.actorName}</Item><Item label="Role">{ROLE_LABELS[entry.actorRole]}</Item><Item label="Target as recorded">{entry.target}</Item><Item label="Reason">{entry.reason ?? 'No reason recorded'}</Item></dl><p className="text-xs text-hh-sub">Audit targets are sample text, not guaranteed record IDs. This event does not prove an external system action occurred.</p></Card>
  </div>;
}

export function SpecialtyDetailPage() {
  const { id } = useParams();
  const { state, updateState, logAction } = useAdmin();
  const [confirmOpen, setConfirmOpen] = useState(false);
  const specialty = state.specialties.find(item => item.id === id);
  if (!specialty) return <Missing back="/admin/catalog?tab=specialties" />;
  const history = state.auditLogs.filter(item => item.target.includes(specialty.id) || item.target.includes(specialty.name));
  return <div className="space-y-5"><Link to="/admin/catalog?tab=specialties" className="text-sm text-hh-link">← Specialties</Link><PageHeader title={specialty.name} subtitle={`${specialty.id} · ${specialty.pillar}`} actions={<StatusBadge label={specialty.enabled ? 'Enabled in demo' : 'Disabled'} tone={specialty.enabled ? 'good' : 'warn'} />} />
    <Card title="Specialty and coverage"><dl className="grid gap-4 sm:grid-cols-3"><Item label="Care pillar">{specialty.pillar}</Item><Item label="Sample doctor count">{specialty.doctorsCount}</Item><Item label="Disabled states">{specialty.disabledStates.length ? specialty.disabledStates.join(', ') : 'None'}</Item></dl><p className="text-xs text-hh-sub">The doctor count is seeded; individual doctor records are not linked to this specialty in the current admin fixture.</p><div className="flex gap-2"><Link to={`/admin/catalog?tab=specialties&id=${specialty.id}`} className="rounded-lg border border-hh-line px-3 py-2 text-sm text-hh-link">Edit regional coverage</Link><button type="button" onClick={() => setConfirmOpen(true)} className="rounded-lg border border-hh-line px-3 py-2 text-sm">{specialty.enabled ? 'Disable' : 'Enable'} in demo</button></div></Card>
    <Card title="Local audit trail">{history.length ? history.map(item => <p key={item.id} className="border-t border-hh-line py-2 text-sm">{item.timestamp} · {item.action} · {item.actorName}</p>) : <p className="text-sm text-hh-sub">No linked audit entries.</p>}</Card>
    <ReasonModal open={confirmOpen} title="Change sample specialty availability" description="Record why the specialty is being enabled or disabled." confirmLabel="Save demo status" onCancel={() => setConfirmOpen(false)} onConfirm={reason => { updateState(prev => ({ ...prev, specialties: prev.specialties.map(item => item.id === specialty.id ? { ...item, enabled: !item.enabled } : item) })); logAction('Toggled demo specialty', specialty.id, reason); setConfirmOpen(false); }} />
  </div>;
}

export function LabTestDetailPage() {
  const { id } = useParams();
  const { state, updateState, logAction } = useAdmin();
  const [confirmOpen, setConfirmOpen] = useState(false);
  const test = state.labTests.find(item => item.id === id);
  if (!test) return <Missing back="/admin/catalog?tab=lab" />;
  const history = state.auditLogs.filter(item => item.target.includes(test.id) || item.target.includes(test.name));
  return <div className="space-y-5"><Link to="/admin/catalog?tab=lab" className="text-sm text-hh-link">← Lab catalog</Link><PageHeader title={test.name} subtitle={`${test.id} · ${test.section}`} actions={<StatusBadge label={test.enabled ? 'Active in demo' : 'Hidden'} tone={test.enabled ? 'good' : 'warn'} />} />
    <Card title="Test configuration"><dl className="grid gap-4 sm:grid-cols-3"><Item label="Section">{test.section}</Item><Item label="Sample type">{test.sampleType}</Item><Item label="Fasting">{test.fastingRequired ? 'Required' : 'No'}</Item><Item label="Turnaround">{test.tatHours} hours</Item><Item label="Sample MRP">{formatInr(test.mrp)}</Item></dl><div className="flex gap-2"><Link to={`/admin/catalog?tab=lab&id=${test.id}`} className="rounded-lg border border-hh-line px-3 py-2 text-sm text-hh-link">Edit test</Link><button type="button" onClick={() => setConfirmOpen(true)} className="rounded-lg border border-hh-line px-3 py-2 text-sm">{test.enabled ? 'Hide' : 'Activate'} in demo</button></div></Card>
    <Card title="Local audit trail">{history.length ? history.map(item => <p key={item.id} className="border-t border-hh-line py-2 text-sm">{item.timestamp} · {item.action} · {item.actorName}</p>) : <p className="text-sm text-hh-sub">No linked audit entries.</p>}</Card>
    <ReasonModal open={confirmOpen} title="Change sample lab test availability" description="Record why this test is being activated or hidden." confirmLabel="Save demo status" onCancel={() => setConfirmOpen(false)} onConfirm={reason => { updateState(prev => ({ ...prev, labTests: prev.labTests.map(item => item.id === test.id ? { ...item, enabled: !item.enabled } : item) })); logAction('Toggled demo lab test', test.id, reason); setConfirmOpen(false); }} />
  </div>;
}

export function ServiceCategoryDetailPage() {
  const { id } = useParams();
  const { state, updateState, logAction } = useAdmin();
  const [confirmOpen, setConfirmOpen] = useState(false);
  const category = state.customCategories.find(item => item.id === id);
  if (!category) return <Missing back="/admin/catalog?tab=builder" />;
  const history = state.auditLogs.filter(item => item.target.includes(category.id) || item.target.includes(category.name));
  return <div className="space-y-5"><Link to="/admin/catalog?tab=builder" className="text-sm text-hh-link">← Category builder</Link><PageHeader title={category.name} subtitle={`${category.id} · ${category.engine}`} actions={<StatusBadge label={category.active ? 'Active in admin demo' : 'Draft'} tone={category.active ? 'good' : 'info'} />} />
    <Card title="Service rules"><dl className="grid gap-4 sm:grid-cols-3"><Item label="Engine">{category.engine}</Item><Item label="Delivery modes">{category.deliveryModes.join(', ')}</Item><Item label="Prescription">{category.requiresRx ? 'Required' : 'No'}</Item><Item label="Equipment package">{category.hasEquipmentPackage ? 'Yes' : 'No'}</Item><Item label="Nursing package">{category.hasNursingPackage ? 'Yes' : 'No'}</Item><Item label="OTP points">{category.otpPoints.join(' → ') || 'None'}</Item><Item label="Token advance eligible">{category.tokenAdvanceEligible ? 'Yes' : 'No'}</Item><Item label="Rider app configuration">{category.pushedToRiderApp ? 'Sample flag set' : 'No sample flag'}</Item></dl><p className="text-xs text-hh-sub">Activation changes this admin demo only. The Partner, User and Rider app stores do not receive the category.</p><button type="button" onClick={() => setConfirmOpen(true)} className="rounded-lg border border-hh-line px-3 py-2 text-sm">{category.active ? 'Pause' : 'Activate'} admin draft</button></Card>
    <Card title="Local audit trail">{history.length ? history.map(item => <p key={item.id} className="border-t border-hh-line py-2 text-sm">{item.timestamp} · {item.action} · {item.actorName}</p>) : <p className="text-sm text-hh-sub">No linked audit entries.</p>}</Card>
    <ReasonModal open={confirmOpen} title="Change sample service category" description="Record the reason for changing admin-only visibility." confirmLabel="Save demo status" onCancel={() => setConfirmOpen(false)} onConfirm={reason => { updateState(prev => ({ ...prev, customCategories: prev.customCategories.map(item => item.id === category.id ? { ...item, active: !item.active } : item) })); logAction('Toggled admin-only service draft', category.id, reason); setConfirmOpen(false); }} />
  </div>;
}

export function BannerDetailPage() {
  const { id } = useParams();
  const { state, updateState, logAction } = useAdmin();
  const [confirmOpen, setConfirmOpen] = useState(false);
  const banner = state.banners.find(item => item.id === id);
  if (!banner) return <Missing back="/admin/content/languages?tab=banners" />;
  const history = state.auditLogs.filter(item => item.target.includes(banner.id) || item.target.includes(banner.title));
  return <div className="space-y-5"><Link to="/admin/content/languages?tab=banners" className="text-sm text-hh-link">← Banners</Link><PageHeader title={banner.title} subtitle={`${banner.id} · ${banner.startsAt}`} actions={<StatusBadge label={banner.active ? 'Active in demo' : 'Paused'} tone={banner.active ? 'good' : 'warn'} />} />
    <Card title="Target and schedule"><dl className="grid gap-4 sm:grid-cols-3"><Item label="State">{banner.targetState}</Item><Item label="District">{banner.targetDistrict}</Item><Item label="PIN code">{banner.pincode}</Item><Item label="Starts">{banner.startsAt}</Item></dl><p className="text-xs text-hh-sub">The fixture has no banner image, landing URL or impression history.</p><button type="button" onClick={() => setConfirmOpen(true)} className="rounded-lg border border-hh-line px-3 py-2 text-sm">{banner.active ? 'Pause' : 'Activate'} sample banner</button></Card>
    <Card title="Local audit trail">{history.length ? history.map(item => <p key={item.id} className="border-t border-hh-line py-2 text-sm">{item.timestamp} · {item.action} · {item.actorName}</p>) : <p className="text-sm text-hh-sub">No linked audit entries.</p>}</Card>
    <ReasonModal open={confirmOpen} title="Change sample banner state" description="Record why this banner is being activated or paused." confirmLabel="Save demo status" onCancel={() => setConfirmOpen(false)} onConfirm={reason => { updateState(prev => ({ ...prev, banners: prev.banners.map(item => item.id === banner.id ? { ...item, active: !item.active } : item) })); logAction('Toggled demo banner', banner.id, reason); setConfirmOpen(false); }} />
  </div>;
}

export function TranslationDetailPage() {
  const { id } = useParams();
  const { state } = useAdmin();
  const row = state.translations.find(item => item.key === id);
  if (!row) return <Missing back="/admin/content/languages?tab=languages" />;
  const history = state.auditLogs.filter(item => item.target.includes(row.key));
  return <div className="space-y-5"><Link to="/admin/content/languages?tab=languages" className="text-sm text-hh-link">← Languages</Link><PageHeader title={row.key} subtitle="Visible sample translation key" actions={<StatusBadge label={row.status.replace('_', ' ')} tone={row.status === 'reviewed' ? 'good' : 'warn'} />} />
    <Card title="Visible language values"><dl className="grid gap-4"><Item label="English">{row.en}</Item><Item label="Hindi">{row.hi}</Item><Item label="Gujarati">{row.gu}</Item><Item label="Reviewed language count">{row.reviewedLanguages} / {row.totalLanguages}</Item></dl><Link to={`/admin/content/languages?tab=languages&id=${encodeURIComponent(row.key)}`} className="text-sm text-hh-link">Edit and review visible text →</Link></Card>
    <Card title="Local audit trail">{history.length ? history.map(item => <p key={item.id} className="border-t border-hh-line py-2 text-sm">{item.timestamp} · {item.action} · {item.actorName}</p>) : <p className="text-sm text-hh-sub">No linked audit entries.</p>}</Card>
  </div>;
}

export function TemplateDetailPage() {
  const { id } = useParams();
  const { state } = useAdmin();
  const template = state.templates.find(item => item.id === id);
  if (!template) return <Missing back="/admin/content/languages?tab=templates" />;
  const history = state.auditLogs.filter(item => item.target.includes(template.id) || item.target.includes(template.name));
  return <div className="space-y-5"><Link to="/admin/content/languages?tab=templates" className="text-sm text-hh-link">← Message templates</Link><PageHeader title={template.name} subtitle={`${template.id} · ${template.channel}`} actions={<StatusBadge label={template.active ? 'Active in demo' : 'Paused'} tone={template.active ? 'good' : 'warn'} />} />
    <Card title="Message preview"><p className="whitespace-pre-wrap rounded-lg border border-hh-line bg-hh-bg p-4 text-sm">{template.body}</p><p className="text-xs text-hh-sub">Variables appear literally in this admin demo; no notification is sent.</p><Link to={`/admin/content/languages?tab=templates&id=${template.id}`} className="text-sm text-hh-link">Edit sample template →</Link></Card>
    <Card title="Local audit trail">{history.length ? history.map(item => <p key={item.id} className="border-t border-hh-line py-2 text-sm">{item.timestamp} · {item.action} · {item.actorName}</p>) : <p className="text-sm text-hh-sub">No linked audit entries.</p>}</Card>
  </div>;
}

export function LegalVersionDetailPage() {
  const { id } = useParams();
  const { state } = useAdmin();
  const document = state.legalDocs.find(item => item.id === id);
  if (!document) return <Missing back="/admin/content/languages?tab=legal" />;
  const history = state.auditLogs.filter(item => item.target.includes(document.id) || item.target.includes(document.title));
  return <div className="space-y-5"><Link to="/admin/content/languages?tab=legal" className="text-sm text-hh-link">← Legal versions</Link><PageHeader title={document.title} subtitle={`${document.id} · version ${document.version}`} actions={<StatusBadge label="Summary only" tone="info" />} />
    <Card title="Version record"><dl className="grid gap-4 sm:grid-cols-2"><Item label="Version">{document.version}</Item><Item label="Updated">{document.updatedAt}</Item><Item label="Summary">{document.summary}</Item></dl><p className="text-xs text-hh-sub">The full approved legal text and consent history are not attached to the current fixture.</p></Card>
    <Card title="Local audit trail">{history.length ? history.map(item => <p key={item.id} className="border-t border-hh-line py-2 text-sm">{item.timestamp} · {item.action} · {item.actorName}</p>) : <p className="text-sm text-hh-sub">No linked audit entries.</p>}</Card>
  </div>;
}

export function AdPlacementDetailPage() {
  const { id } = useParams();
  const { state } = useAdmin();
  const placement = state.adPlacements.find(item => item.id === id);
  if (!placement) return <Missing back="/admin/content/languages?tab=promotions" />;
  const ads = state.partnerAds.filter(item => item.placementId === placement.id);
  const history = state.auditLogs.filter(item => item.target.includes(placement.id));
  return <div className="space-y-5"><Link to="/admin/content/languages?tab=promotions" className="text-sm text-hh-link">← Ad placements</Link><PageHeader title={placement.name} subtitle={`${placement.id} · ${placement.district}`} actions={<StatusBadge label={placement.active ? 'Active in demo' : 'Paused'} tone={placement.active ? 'good' : 'warn'} />} />
    <Card title="Slot rules"><dl className="grid gap-4 sm:grid-cols-3"><Item label="Positions">{placement.positions}</Item><Item label="Reserved positions">{placement.reservedPositions}</Item><Item label="Shared limit per position">{placement.sharedLimit}</Item><Item label="Staff-entered weekly base">{formatInr(placement.weeklyPrice)}</Item></dl><Link to="/admin/content/languages?tab=promotions" className="text-sm text-hh-link">Edit placement and review ads →</Link></Card>
    <Card title="Linked ads">{ads.length ? ads.map(ad => <Link key={ad.id} to={`/admin/content/ads/${ad.id}`} className="block border-t border-hh-line py-2 text-sm text-hh-link">{ad.weekStart} · position {ad.position} · {ad.partnerName} · {ad.status}</Link>) : <p className="text-sm text-hh-sub">No linked sample ads.</p>}</Card>
    <Card title="Local audit trail">{history.length ? history.map(item => <p key={item.id} className="border-t border-hh-line py-2 text-sm">{item.timestamp} · {item.action} · {item.actorName}</p>) : <p className="text-sm text-hh-sub">No linked audit entries.</p>}</Card>
  </div>;
}

export function CommercialPlanDetailPage() {
  const { id } = useParams();
  const { state } = useAdmin();
  const plan = state.commercialPlans.find(item => item.id === id);
  if (!plan) return <Missing back="/admin/finance/commercial?tab=plans" />;
  const partners = state.partners.filter(item => item.commissionType === plan.id);
  const history = state.auditLogs.filter(item => item.target.includes(plan.id));
  return <div className="space-y-5"><Link to="/admin/finance/commercial?tab=plans" className="text-sm text-hh-link">← Partner plans</Link><PageHeader title={`${plan.id} plan`} subtitle="Staff-entered admin sample terms" actions={<StatusBadge label="Demo configuration" tone="info" />} />
    <Card title="Current sample terms"><dl className="grid gap-4 sm:grid-cols-3"><Item label="Monthly fee">{formatInr(plan.monthlyFee)}</Item><Item label="Order fee">{plan.orderFeePct}%</Item><Item label="Assigned partners">{partners.length}</Item></dl><p className="text-xs text-hh-sub">The fixture has no effective-date history or signed agreement. Changing these terms in the commercial list does not reprice existing settlements.</p><Link to="/admin/finance/commercial?tab=plans" className="text-sm text-hh-link">Edit terms and assignments →</Link></Card>
    <Card title="Assigned partners">{partners.length ? partners.map(partner => <Link key={partner.id} to={`/admin/partners/${partner.id}`} className="block border-t border-hh-line py-2 text-sm text-hh-link">{partner.businessName} · {partner.status}</Link>) : <p className="text-sm text-hh-sub">No partner uses this sample plan.</p>}</Card>
    <Card title="Local audit trail">{history.length ? history.map(item => <p key={item.id} className="border-t border-hh-line py-2 text-sm">{item.timestamp} · {item.action} · {item.actorName}</p>) : <p className="text-sm text-hh-sub">No linked audit entries.</p>}</Card>
  </div>;
}

export function QuickActionDetailPage() {
  const { id } = useParams();
  const { state, updateState, logAction } = useAdmin();
  const [confirmOpen, setConfirmOpen] = useState(false);
  const action = state.quickActions.find(item => item.id === id);
  if (!action) return <Missing back="/admin/catalog?tab=quick" />;
  const history = state.auditLogs.filter(item => item.target.includes(action.id) || item.target.includes(action.label));
  return <div className="space-y-5"><Link to="/admin/catalog?tab=quick" className="text-sm text-hh-link">← Quick actions</Link><PageHeader title={action.label} subtitle={`${action.id} · position ${action.order}`} actions={<StatusBadge label={action.enabled ? 'Visible in demo' : 'Hidden'} tone={action.enabled ? 'good' : 'warn'} />} />
    <Card title="Home shortcut"><dl className="grid gap-4 sm:grid-cols-3"><Item label="Category">{action.category}</Item><Item label="Order">{action.order}</Item><Item label="Admin sample visibility">{action.enabled ? 'Visible' : 'Hidden'}</Item></dl><p className="text-xs text-hh-sub">This admin list is not synchronized with the User app home shortcuts.</p><div className="flex gap-2"><Link to="/admin/catalog?tab=quick" className="rounded-lg border border-hh-line px-3 py-2 text-sm text-hh-link">Reorder shortcuts</Link><button type="button" onClick={() => setConfirmOpen(true)} className="rounded-lg border border-hh-line px-3 py-2 text-sm">{action.enabled ? 'Hide' : 'Show'} in demo</button></div></Card>
    <Card title="Local audit trail">{history.length ? history.map(item => <p key={item.id} className="border-t border-hh-line py-2 text-sm">{item.timestamp} · {item.action} · {item.actorName}</p>) : <p className="text-sm text-hh-sub">No linked audit entries.</p>}</Card>
    <ReasonModal open={confirmOpen} title="Change sample quick action" description="Record why this shortcut visibility is changing." confirmLabel="Save demo status" onCancel={() => setConfirmOpen(false)} onConfirm={reason => { updateState(prev => ({ ...prev, quickActions: prev.quickActions.map(item => item.id === action.id ? { ...item, enabled: !item.enabled } : item) })); logAction('Toggled demo quick action', action.id, reason); setConfirmOpen(false); }} />
  </div>;
}

export function BranchDetailPage() {
  const { id } = useParams();
  const { state } = useAdmin();
  const branch = state.branches.find(item => item.id === id);
  if (!branch) return <Missing back="/admin/partners" />;
  const partner = state.partners.find(item => item.id === branch.partnerId);
  const peers = state.branches.filter(item => item.partnerId === branch.partnerId && item.id !== branch.id);
  const history = state.auditLogs.filter(item => item.target.includes(branch.id));
  return <div className="space-y-5"><Link to={partner ? `/admin/partners/${partner.id}` : '/admin/partners'} className="text-sm text-hh-link">← Partner profile</Link><PageHeader title={branch.name} subtitle={`${branch.id} · ${branch.city}`} actions={<StatusBadge label={branch.serviceCategory} tone="info" />} />
    <Card title="Branch profile"><dl className="grid gap-4 sm:grid-cols-3"><Item label="Partner">{partner ? <Link to={`/admin/partners/${partner.id}`} className="text-hh-link">{partner.businessName}</Link> : branch.partnerId}</Item><Item label="City">{branch.city}</Item><Item label="PIN code">{branch.pincode}</Item><Item label="Service category">{branch.serviceCategory}</Item><Item label="Partner listing">{partner?.listingVisible ? 'Visible in demo' : 'Hidden in demo'}</Item></dl><p className="text-xs text-hh-sub">This sample branch has no separate hours, manager, staff roster, stock, or service-area boundary. Bookings are linked to the partner, not to a branch ID.</p></Card>
    <Card title="Other branches">{peers.length ? peers.map(item => <Link key={item.id} to={`/admin/branches/${item.id}`} className="block border-t border-hh-line py-2 text-sm text-hh-link">{item.name} · {item.pincode}</Link>) : <p className="text-sm text-hh-sub">No other sample branches.</p>}</Card>
    <Card title="Local audit trail">{history.length ? history.map(item => <p key={item.id} className="border-t border-hh-line py-2 text-sm">{item.timestamp} · {item.action} · {item.actorName}</p>) : <p className="text-sm text-hh-sub">No branch-specific audit entries.</p>}</Card>
  </div>;
}

export function VehicleDetailPage() {
  const { id } = useParams();
  const { state } = useAdmin();
  const vehicle = state.vehicles.find(item => item.id === id);
  if (!vehicle) return <Missing back="/admin/riders" />;
  const rider = state.riders.find(item => item.id === vehicle.riderId);
  const partner = state.partners.find(item => item.id === vehicle.partnerId);
  const trips = state.liveTrips.filter(item => item.vehiclePlate === vehicle.plate);
  const vehicleDocs = rider?.docs.filter(doc => /vehicle|\brc\b|insurance/i.test(`${doc.id} ${doc.label}`)) ?? [];
  const history = state.auditLogs.filter(item => item.target.includes(vehicle.id) || item.target.includes(vehicle.plate));
  return <div className="space-y-5"><Link to={rider ? `/admin/riders/${rider.id}` : '/admin/riders'} className="text-sm text-hh-link">← Rider profile</Link><PageHeader title={vehicle.plate} subtitle={`${vehicle.id} · ${vehicle.model}`} actions={<StatusBadge label={vehicle.serviceRole} tone="info" />} />
    <Card title="Assignment and compliance"><dl className="grid gap-4 sm:grid-cols-3"><Item label="Assigned rider">{rider ? <Link to={`/admin/riders/${rider.id}`} className="text-hh-link">{rider.name}</Link> : vehicle.riderId}</Item><Item label="Partner">{partner ? <Link to={`/admin/partners/${partner.id}`} className="text-hh-link">{partner.businessName}</Link> : vehicle.partnerId}</Item><Item label="Service role">{vehicle.serviceRole}</Item><Item label="Rider status">{rider?.status ?? 'No rider record'}</Item><Item label="Vehicle RC check">{rider?.checks.vehicleRc ?? 'No check'}</Item><Item label="Insurance check">{rider?.checks.vehicleInsurance ?? 'No check'}</Item></dl>{vehicleDocs.length ? vehicleDocs.map(doc => <p key={doc.id} className="border-t border-hh-line py-2 text-sm">{doc.label} · {doc.number ?? 'No number'} · {doc.expiresAt ?? 'No expiry'} · {doc.status}</p>) : <p className="text-sm text-hh-sub">No vehicle document row in the rider fixture.</p>}<p className="text-xs text-hh-sub">Vehicle checks and documents are stored on the rider in this sample. There is no separate vehicle inspection or assignment history.</p></Card>
    <Card title="Linked sample trips">{trips.length ? trips.map(item => <Link key={item.id} to={`/admin/live-trips/${item.id}`} className="block border-t border-hh-line py-2 text-sm text-hh-link">{item.id} · {item.serviceType} · {item.status}</Link>) : <p className="text-sm text-hh-sub">No trip uses this sample plate.</p>}</Card>
    <Card title="Local audit trail">{history.length ? history.map(item => <p key={item.id} className="border-t border-hh-line py-2 text-sm">{item.timestamp} · {item.action} · {item.actorName}</p>) : <p className="text-sm text-hh-sub">No vehicle-specific audit entries.</p>}</Card>
  </div>;
}

export function FamilyMemberDetailPage() {
  const { id } = useParams();
  const { state } = useAdmin();
  const member = state.familyMembers.find(item => item.id === id);
  if (!member) return <Missing back="/admin/users" />;
  const customer = state.users.find(item => item.id === member.userId);
  const bookings = state.bookings.filter(item => item.patientName === member.name);
  const history = state.auditLogs.filter(item => item.target.includes(member.id));
  return <div className="space-y-5"><Link to={customer ? `/admin/users/${customer.id}` : '/admin/users'} className="text-sm text-hh-link">← Customer profile</Link><PageHeader title={member.name} subtitle={`${member.id} · sample family profile`} actions={<StatusBadge label={member.relationship} tone="info" />} />
    <Card title="Family relationship"><dl className="grid gap-4 sm:grid-cols-3"><Item label="Account holder">{customer ? <Link to={`/admin/users/${customer.id}`} className="text-hh-link">{customer.name}</Link> : member.userId}</Item><Item label="Relationship">{member.relationship}</Item><Item label="Age band">{member.ageBand}</Item></dl><p className="text-xs text-hh-sub">This synthetic profile has no birth date, phone, consent, clinical record or identity document. Clinical access remains on the customer/booking pages.</p></Card>
    <Card title="Bookings with this patient name">{bookings.length ? bookings.map(item => <Link key={item.id} to={`/admin/bookings/${item.id}`} className="block border-t border-hh-line py-2 text-sm text-hh-link">{item.id} · {item.title} · {item.status}</Link>) : <p className="text-sm text-hh-sub">No booking matches this sample name.</p>}</Card>
    <Card title="Local audit trail">{history.length ? history.map(item => <p key={item.id} className="border-t border-hh-line py-2 text-sm">{item.timestamp} · {item.action} · {item.actorName}</p>) : <p className="text-sm text-hh-sub">No family-profile audit entries.</p>}</Card>
  </div>;
}
