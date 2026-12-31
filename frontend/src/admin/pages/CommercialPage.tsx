import { useState, type FormEvent } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { DataTable, PageHeader, StatusBadge, formatInr, type Column } from '../components/ui';
import { useAdmin } from '../store/adminStore';
import { LiveEmptyDirectoryView } from './LiveAdminViews';
import { recordDemoCampaignUse } from '../store/demoRules';
import type { Campaign, CommercialPlan, MembershipOffer, SubscriptionBill } from '../types';

export function CommercialPage() {
  const { authMode, state, updateState, logAction } = useAdmin();
  if (authMode === 'server') {
    return <LiveEmptyDirectoryView title="Commercial plans & billing" />;
  }
  const [params] = useSearchParams();
  const requestedTab = params.get('tab');
  const [tab, setTab] = useState<'plans' | 'billing' | 'campaigns' | 'membership' | 'rider_pool'>(requestedTab === 'billing' || requestedTab === 'campaigns' || requestedTab === 'membership' ? requestedTab : 'plans');
  const [partnerId, setPartnerId] = useState(state.partners[0]?.id ?? '');
  const [planId, setPlanId] = useState<CommercialPlan['id']>('commission');
  const [spend, setSpend] = useState('');

  const assignPlan = (event: FormEvent) => {
    event.preventDefault();
    const partner = state.partners.find(item => item.id === partnerId);
    const plan = state.commercialPlans.find(item => item.id === planId);
    if (!partner || !plan || (plan.id !== 'commission' && plan.monthlyFee <= 0)) return;
    updateState(prev => ({ ...prev, partners: prev.partners.map(item => item.id === partnerId
      ? { ...item, commissionType: plan.id, commissionRate: plan.orderFeePct, subscriptionFee: plan.monthlyFee } : item) }));
    logAction('Assigned demo commercial plan', `${partner.businessName}: ${plan.id}`);
  };

  const createBill = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const partner = state.partners.find(item => item.id === partnerId);
    if (!partner || partner.subscriptionFee <= 0) return;
    const period = new FormData(event.currentTarget).get('period')?.toString() ?? '';
    if (!/^\d{4}-\d{2}$/.test(period) || state.subscriptionBills.some(bill => bill.partnerId === partnerId && bill.period === period)) return;
    const bill: SubscriptionBill = { id: crypto.randomUUID(), partnerId, partnerName: partner.businessName,
      plan: partner.commissionType, period, amount: partner.subscriptionFee, status: 'due' };
    updateState(prev => ({ ...prev, subscriptionBills: [bill, ...prev.subscriptionBills] }));
    logAction('Created demo subscription bill', `${partner.businessName} · ${period}`);
  };

  const billCols: Column<SubscriptionBill>[] = [
    { key: 'partner', header: 'Partner / period', render: bill => `${bill.partnerName} · ${bill.period}` },
    { key: 'plan', header: 'Plan', render: bill => bill.plan },
    { key: 'amount', header: 'Demo amount before tax', render: bill => formatInr(bill.amount) },
    { key: 'status', header: 'Status', render: bill => <StatusBadge label={bill.status.replace('_', ' ')} tone={bill.status === 'demo_paid' ? 'good' : 'warn'} /> },
    { key: 'action', header: 'Action', render: bill => bill.status !== 'demo_paid' ? <div className="flex gap-2">
      {bill.status === 'due' && <button type="button" onClick={() => { updateState(prev => ({ ...prev, subscriptionBills: prev.subscriptionBills.map(item => item.id === bill.id ? { ...item, status: 'grace' } : item) })); logAction('Moved demo bill to grace period', bill.id); }} className="text-xs text-hh-link">Grace</button>}
      <button type="button" onClick={() => { updateState(prev => ({ ...prev, subscriptionBills: prev.subscriptionBills.map(item => item.id === bill.id ? { ...item, status: 'demo_paid' } : item) })); logAction('Marked demo subscription bill paid', bill.id); }} className="text-xs text-hh-link">Mark demo paid</button>
    </div> : <span className="text-xs text-hh-sub">Recorded</span> },
    { key: 'details', header: 'Record', render: bill => <Link to={`/admin/finance/commercial/bills/${bill.id}`} className="text-xs font-medium text-hh-link">Open details →</Link> },
  ];

  const campaignCols: Column<Campaign>[] = [
    { key: 'code', header: 'Code', render: campaign => `${campaign.code} · ${campaign.kind}` },
    { key: 'discount', header: 'Discount', render: campaign => formatInr(campaign.discount) },
    { key: 'budget', header: 'Spent / budget', render: campaign => `${formatInr(campaign.spent)} / ${formatInr(campaign.budget)}` },
    { key: 'status', header: 'Status', render: campaign => <StatusBadge label={campaign.active ? 'Active' : 'Paused / exhausted'} tone={campaign.active ? 'good' : 'warn'} /> },
    { key: 'action', header: 'Action', render: campaign => <div className="flex gap-2">
      <button type="button" onClick={() => { const amount = Number(spend); const next = recordDemoCampaignUse(state, campaign, amount); if (next === state) return; updateState(() => next); logAction('Recorded demo campaign redemption', `${campaign.code} · ${formatInr(amount)}`); setSpend(''); }} disabled={!campaign.active || !spend} className="text-xs text-hh-link disabled:opacity-50">Record use</button>
      <button type="button" onClick={() => { updateState(prev => ({ ...prev, campaigns: prev.campaigns.map(item => item.id === campaign.id ? { ...item, active: !item.active && item.spent < item.budget } : item) })); logAction('Toggled demo campaign', campaign.code); }} className="text-xs text-hh-link">{campaign.active ? 'Pause' : 'Resume'}</button>
    </div> },
    { key: 'details', header: 'Record', render: campaign => <Link to={`/admin/finance/commercial/campaigns/${campaign.id}`} className="text-xs font-medium text-hh-link">Open details →</Link> },
  ];

  const membershipCols: Column<MembershipOffer>[] = [
    { key: 'name', header: 'Offer', render: offer => offer.name },
    { key: 'term', header: 'Term', render: offer => `${offer.months} months · ${offer.family ? 'Family' : 'Individual'}` },
    { key: 'price', header: 'Demo price', render: offer => formatInr(offer.price) },
    { key: 'active', header: 'Status', render: offer => <button type="button" onClick={() => { updateState(prev => ({ ...prev, membershipOffers: prev.membershipOffers.map(item => item.id === offer.id ? { ...item, active: !item.active } : item) })); logAction('Toggled demo membership offer', offer.id); }} className="text-xs text-hh-link">{offer.active ? 'Active · pause' : 'Draft · activate'}</button> },
    { key: 'details', header: 'Record', render: offer => <Link to={`/admin/finance/commercial/memberships/${offer.id}`} className="text-xs font-medium text-hh-link">Open details →</Link> },
  ];

  return <div className="space-y-5">
    <PageHeader title="Commercial programs" subtitle="Admin-only demo configuration for partner plans, subscriptions, offers, membership and platform riders" />
    <p className="text-xs text-hh-sub">Draft prices, tax treatment, billing and rider pay are entered by staff. These controls do not charge users, pay riders or update another app.</p>
    <div className="flex flex-wrap gap-2 border-b border-hh-line pb-2">{(['plans', 'billing', 'campaigns', 'membership', 'rider_pool'] as const).map(key => <button key={key} type="button" onClick={() => setTab(key)} className={`rounded-lg px-3 py-2 text-xs font-medium ${tab === key ? 'bg-hh-primary text-white' : 'bg-hh-surface text-hh-ink'}`}>{key.replace('_', ' ')}</button>)}</div>
    {tab === 'plans' && <div className="space-y-4">
      {state.commercialPlans.map(plan => <form key={plan.id} onSubmit={event => { event.preventDefault(); const data = new FormData(event.currentTarget); const monthlyFee = Number(data.get('monthlyFee')); const orderFeePct = Number(data.get('orderFeePct')); if (monthlyFee < 0 || orderFeePct < 0 || orderFeePct > 100 || !Number.isFinite(monthlyFee) || !Number.isFinite(orderFeePct)) return; updateState(prev => ({ ...prev, commercialPlans: prev.commercialPlans.map(item => item.id === plan.id ? { ...item, monthlyFee, orderFeePct } : item) })); logAction('Saved demo partner plan rates', plan.id); }} className="flex flex-wrap items-end gap-3 rounded-xl border border-hh-line bg-hh-surface p-4">
        <strong className="w-32 capitalize text-sm">{plan.id}</strong><label className="text-xs">Monthly fee (₹)<input name="monthlyFee" type="number" min="0" required defaultValue={plan.monthlyFee} className="mt-1 block h-9 w-28 rounded-lg border border-hh-line px-2" /></label><label className="text-xs">Order fee (%)<input name="orderFeePct" type="number" min="0" max="100" step="0.1" required defaultValue={plan.orderFeePct} className="mt-1 block h-9 w-28 rounded-lg border border-hh-line px-2" /></label><button type="submit" className="h-9 rounded-lg bg-hh-primary px-3 text-xs text-white">Save rates</button><Link to={`/admin/finance/commercial/plans/${plan.id}`} className="text-xs font-medium text-hh-link">Open details →</Link>
      </form>)}
      <form onSubmit={assignPlan} className="flex flex-wrap items-end gap-3 rounded-xl border border-hh-line bg-hh-surface p-4"><label className="text-xs">Partner<select value={partnerId} onChange={event => setPartnerId(event.target.value)} className="mt-1 block h-9 rounded-lg border border-hh-line px-2">{state.partners.map(partner => <option key={partner.id} value={partner.id}>{partner.businessName}</option>)}</select></label><label className="text-xs">Plan<select value={planId} onChange={event => setPlanId(event.target.value as CommercialPlan['id'])} className="mt-1 block h-9 rounded-lg border border-hh-line px-2">{state.commercialPlans.map(plan => <option key={plan.id} value={plan.id}>{plan.id}</option>)}</select></label><button type="submit" className="h-9 rounded-lg bg-hh-primary px-3 text-xs text-white">Assign demo plan</button></form>
    </div>}
    {tab === 'billing' && <div className="space-y-4"><form onSubmit={createBill} className="flex flex-wrap items-end gap-3 rounded-xl border border-hh-line bg-hh-surface p-4"><label className="text-xs">Partner<select value={partnerId} onChange={event => setPartnerId(event.target.value)} className="mt-1 block h-9 rounded-lg border border-hh-line px-2">{state.partners.map(partner => <option key={partner.id} value={partner.id}>{partner.businessName}</option>)}</select></label><label className="text-xs">Billing month<input name="period" type="month" required defaultValue="2026-12" className="mt-1 block h-9 rounded-lg border border-hh-line px-2" /></label><button type="submit" className="h-9 rounded-lg bg-hh-primary px-3 text-xs text-white">Create demo bill</button></form><DataTable rows={state.subscriptionBills} columns={billCols} rowKey={bill => bill.id} /></div>}
    {tab === 'campaigns' && <div className="space-y-4"><form onSubmit={event => { event.preventDefault(); const data = new FormData(event.currentTarget); const code = String(data.get('code')).trim().toUpperCase(); const budget = Number(data.get('budget')); const discount = Number(data.get('discount')); if (!code || state.campaigns.some(item => item.code === code) || budget <= 0 || discount <= 0 || discount > budget) return; const campaign: Campaign = { id: crypto.randomUUID(), code, kind: data.get('kind') as Campaign['kind'], budget, discount, spent: 0, active: true }; updateState(prev => ({ ...prev, campaigns: [campaign, ...prev.campaigns] })); logAction('Created demo campaign', code); event.currentTarget.reset(); }} className="flex flex-wrap items-end gap-3 rounded-xl border border-hh-line bg-hh-surface p-4"><label className="text-xs">Code<input name="code" required maxLength={30} className="mt-1 block h-9 w-32 rounded-lg border border-hh-line px-2" /></label><label className="text-xs">Type<select name="kind" className="mt-1 block h-9 rounded-lg border border-hh-line px-2"><option value="coupon">Coupon</option><option value="referral">Referral</option></select></label><label className="text-xs">Discount (₹)<input name="discount" type="number" min="1" required className="mt-1 block h-9 w-24 rounded-lg border border-hh-line px-2" /></label><label className="text-xs">Budget (₹)<input name="budget" type="number" min="1" required className="mt-1 block h-9 w-28 rounded-lg border border-hh-line px-2" /></label><button type="submit" className="h-9 rounded-lg bg-hh-primary px-3 text-xs text-white">Create demo campaign</button></form><label className="text-xs">Sample redemption amount (₹)<input value={spend} onChange={event => setSpend(event.target.value)} type="number" min="1" className="ml-2 h-9 w-28 rounded-lg border border-hh-line px-2" /></label><DataTable rows={state.campaigns} columns={campaignCols} rowKey={campaign => campaign.id} /></div>}
    {tab === 'membership' && <div className="space-y-4"><form onSubmit={event => { event.preventDefault(); const data = new FormData(event.currentTarget); const price = Number(data.get('price')); const months = Number(data.get('months')); const name = String(data.get('name')).trim(); if (!name || price <= 0 || months < 1 || !Number.isInteger(months)) return; const offer: MembershipOffer = { id: crypto.randomUUID(), name, price, months, family: data.get('family') === 'on', active: false }; updateState(prev => ({ ...prev, membershipOffers: [offer, ...prev.membershipOffers] })); logAction('Created demo membership offer', name); event.currentTarget.reset(); }} className="flex flex-wrap items-end gap-3 rounded-xl border border-hh-line bg-hh-surface p-4"><label className="text-xs">Name<input name="name" required className="mt-1 block h-9 rounded-lg border border-hh-line px-2" /></label><label className="text-xs">Months<input name="months" type="number" min="1" required className="mt-1 block h-9 w-20 rounded-lg border border-hh-line px-2" /></label><label className="text-xs">Price (₹)<input name="price" type="number" min="1" required className="mt-1 block h-9 w-28 rounded-lg border border-hh-line px-2" /></label><label className="text-xs"><input name="family" type="checkbox" /> Family</label><button type="submit" className="h-9 rounded-lg bg-hh-primary px-3 text-xs text-white">Create draft</button></form><p className="text-xs text-hh-sub">No emergency priority or insurance-like benefit is included in this demo.</p><DataTable rows={state.membershipOffers} columns={membershipCols} rowKey={offer => offer.id} /></div>}
    {tab === 'rider_pool' && <form onSubmit={event => { event.preventDefault(); const data = new FormData(event.currentTarget); const district = String(data.get('district')).trim(); const payPerDelivery = Number(data.get('pay')); if (!district || payPerDelivery <= 0) return; updateState(prev => ({ ...prev, riderPool: { district, payPerDelivery, active: data.get('active') === 'on' } })); logAction('Saved demo platform rider pool', district); }} className="space-y-3 rounded-xl border border-hh-line bg-hh-surface p-4"><p className="text-xs text-hh-sub">Configure a draft district and pay rate. Platform rider onboarding and payouts remain sample admin records.</p><div className="flex flex-wrap items-end gap-3"><label className="text-xs">District<input name="district" required defaultValue={state.riderPool.district} className="mt-1 block h-9 rounded-lg border border-hh-line px-2" /></label><label className="text-xs">Per delivery pay (₹)<input name="pay" type="number" min="1" required defaultValue={state.riderPool.payPerDelivery || ''} className="mt-1 block h-9 w-28 rounded-lg border border-hh-line px-2" /></label><label className="text-xs"><input name="active" type="checkbox" defaultChecked={state.riderPool.active} /> Active in demo</label><button type="submit" className="h-9 rounded-lg bg-hh-primary px-3 text-xs text-white">Save pool</button></div></form>}
  </div>;
}
