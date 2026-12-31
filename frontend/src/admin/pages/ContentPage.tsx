import { Plus } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { DataTable, PageHeader, ReasonModal, SplitDrawer, StatusBadge, formatInr, type Column } from '../components/ui';
import { useAdmin } from '../store/adminStore';
import { LiveContentView } from './LiveAdminViews';
import { approveDemoAd, changeDemoCampAttendance, demoAdPrice, demoAdVisible, demoUnusedAdCredit, partnerCanList, registerDemoCampAttendee } from '../store/demoRules';
import type { BannerItem, HealthCamp, LegalDocument, MessageTemplate, PartnerAd, TranslationRow } from '../types';

export function ContentPage() {
  const { authMode, state, updateState, logAction } = useAdmin();
  if (authMode === 'server') {
    return <LiveContentView />;
  }
  const [params] = useSearchParams();
  const requestedTab = params.get('tab');
  const [tab, setTab] = useState<'languages' | 'banners' | 'camps' | 'templates' | 'legal' | 'promotions'>(requestedTab === 'banners' || requestedTab === 'camps' || requestedTab === 'templates' || requestedTab === 'legal' || requestedTab === 'promotions' ? requestedTab : 'languages');
  const [campDrawer, setCampDrawer] = useState(false);
  const [campTitle, setCampTitle] = useState('');
  const [campVenue, setCampVenue] = useState('');
  const [campDistrict, setCampDistrict] = useState('Vadodara');
  const [campDate, setCampDate] = useState('2026-12-30T09:00');
  const [campCapacity, setCampCapacity] = useState('');
  const [campChecks, setCampChecks] = useState('');
  const [adPartnerId, setAdPartnerId] = useState('PRT-01');
  const [adPlacementId, setAdPlacementId] = useState('PLACE-HOME');
  const [adPosition, setAdPosition] = useState(2);
  const [adShareMode, setAdShareMode] = useState<PartnerAd['shareMode']>('shared');
  const [adHeadline, setAdHeadline] = useState('');
  const [adWeek, setAdWeek] = useState('2026-12-28');
  const [adAction, setAdAction] = useState<{ ad: PartnerAd; status: 'rejected' | 'paused' } | null>(null);
  const [unusedDays, setUnusedDays] = useState(0);
  const [creditReady, setCreditReady] = useState(false);
  const [adError, setAdError] = useState('');
  const [adChecks, setAdChecks] = useState(false);
  const [translationKey, setTranslationKey] = useState<string | null>(requestedTab === 'languages' ? params.get('id') : null);
  const [selectedCampId, setSelectedCampId] = useState<string | null>(params.get('id'));
  const [attendeeName, setAttendeeName] = useState('');
  const [templateId, setTemplateId] = useState<string | null>(requestedTab === 'templates' ? params.get('id') : null);
  const [fixAdId, setFixAdId] = useState<string | null>(null);

  const selectedTranslation = state.translations.find(row => row.key === translationKey);
  const selectedCamp = state.camps.find(camp => camp.id === selectedCampId);
  const selectedTemplate = state.templates.find(template => template.id === templateId);
  const selectedFixAd = state.partnerAds.find(ad => ad.id === fixAdId);
  const selectedPlacement = state.adPlacements.find(place => place.id === adPlacementId);

  const markTranslationReviewed = (row: TranslationRow, en: string, hi: string, gu: string) => {
    if (!en.trim() || !hi.trim() || !gu.trim()) return;
    updateState(prev => ({
      ...prev,
      translations: prev.translations.map(t =>
        t.key === row.key ? { ...t, en: en.trim(), hi: hi.trim(), gu: gu.trim(), status: 'reviewed', reviewedLanguages: Math.max(t.reviewedLanguages, 3) } : t,
      ),
    }));
    logAction('Marked three visible demo translations reviewed', row.key);
    setTranslationKey(null);
  };

  const handleAddCamp = (e: FormEvent) => {
    e.preventDefault();
    if (!campTitle.trim() || !campVenue.trim() || !campDistrict.trim() || !campChecks.trim() || !campDate || !Number.isInteger(Number(campCapacity)) || Number(campCapacity) < 1) return;
    const newCamp: HealthCamp = {
      id: crypto.randomUUID(),
      title: campTitle.trim(),
      venue: campVenue.trim(),
      district: campDistrict,
      date: campDate,
      checksIncluded: campChecks.trim(),
      registeredCount: 0,
      attendedCount: 0,
      capacity: Number(campCapacity),
      status: 'upcoming',
    };
    updateState(prev => ({ ...prev, camps: [newCamp, ...prev.camps] }));
    logAction('Created admin demo health camp', `${newCamp.title} (${newCamp.district})`);
    setCampTitle('');
    setCampVenue('');
    setCampChecks('');
    setCampCapacity('');
    setCampDrawer(false);
  };

  const langCols: Column<TranslationRow>[] = [
    { key: 'key', header: 'Key', render: r => <code className="text-xs text-hh-link">{r.key}</code> },
    { key: 'en', header: 'English', render: r => <span className="text-xs text-hh-ink">{r.en}</span> },
    { key: 'hi', header: 'Hindi / Gujarati', render: r => <span className="text-xs text-hh-sub">{r.hi} · {r.gu}</span> },
    { key: 'cov', header: 'Languages', align: 'right', render: r => `${r.reviewedLanguages}/${r.totalLanguages}` },
    {
      key: 'status',
      header: 'Review status',
      render: r => (
        <StatusBadge
          label={r.status === 'reviewed' ? 'Visible languages reviewed' : 'Machine-translated'}
          tone={r.status === 'reviewed' ? 'good' : 'warn'}
        />
      ),
    },
    {
      key: 'act',
      header: 'Action',
      align: 'right',
      render: r =>
        r.status !== 'reviewed' ? (
          <button
            type="button"
            onClick={() => setTranslationKey(r.key)}
            className="h-8 rounded-lg bg-hh-primary px-2.5 text-xs font-medium text-white cursor-pointer"
          >
            Review visible languages
          </button>
        ) : (
          <span className="text-xs text-hh-sub">Verified</span>
        ),
    },
    { key: 'details', header: 'Record', align: 'right', render: row => <Link to={`/admin/content/translations/${encodeURIComponent(row.key)}`} onClick={event => event.stopPropagation()} className="text-xs font-medium text-hh-link">Open details →</Link> },
  ];

  const bannerCols: Column<BannerItem>[] = [
    { key: 'title', header: 'Banner', render: r => <span className="font-medium text-hh-ink">{r.title}</span> },
    { key: 'target', header: 'Geo target (H3)', render: r => `${r.targetState} / ${r.targetDistrict} (${r.pincode})` },
    { key: 'date', header: 'Starts', render: r => <span className="text-xs tabular-nums text-hh-sub">{r.startsAt}</span> },
    {
      key: 'active',
      header: 'Status',
      align: 'right',
      render: r => (
        <button
          type="button"
          onClick={() => updateState(prev => ({ ...prev, banners: prev.banners.map(b => (b.id === r.id ? { ...b, active: !b.active } : b)) }))}
          className="h-8 rounded-lg border border-hh-line px-2.5 text-xs font-medium text-hh-ink cursor-pointer"
        >
          {r.active ? 'Active' : 'Paused'}
        </button>
      ),
    },
    { key: 'details', header: 'Record', align: 'right', render: item => <Link to={`/admin/content/banners/${item.id}`} className="text-xs font-medium text-hh-link">Open details →</Link> },
  ];

  const campCols: Column<HealthCamp>[] = [
    {
      key: 'title',
      header: 'Health camp (H4)',
      render: r => (
        <div>
          <div className="font-medium text-hh-ink">{r.title}</div>
          <div className="text-xs text-hh-sub">{r.venue}, {r.district} · {r.date}</div>
        </div>
      ),
    },
    { key: 'checks', header: 'Checks', render: r => <span className="text-xs text-hh-sub">{r.checksIncluded}</span> },
    { key: 'reg', header: 'Joined / Capacity', align: 'right', render: r => `${r.registeredCount} / ${r.capacity}` },
    { key: 'att', header: 'Attended', align: 'right', render: r => r.attendedCount },
    { key: 'status', header: 'Status', render: r => <StatusBadge label={r.status} tone={r.status === 'upcoming' ? 'info' : 'good'} /> },
    { key: 'action', header: 'Roster', align: 'right', render: camp => <button type="button" onClick={() => setSelectedCampId(camp.id)} className="text-xs font-medium text-hh-link">Open roster</button> },
    { key: 'details', header: 'Record', align: 'right', render: camp => <Link to={`/admin/content/camps/${camp.id}`} className="text-xs font-medium text-hh-link">Open details →</Link> },
  ];

  const templateCols: Column<MessageTemplate>[] = [
    { key: 'channel', header: 'Channel', render: r => <StatusBadge label={r.channel} tone="info" /> },
    { key: 'name', header: 'Template', render: r => <span className="font-medium text-hh-ink">{r.name}</span> },
    { key: 'body', header: 'Body', render: r => <span className="text-xs text-hh-sub">{r.body}</span> },
    { key: 'active', header: 'Demo state', render: template => <button type="button" onClick={event => { event.stopPropagation(); updateState(prev => ({ ...prev, templates: prev.templates.map(item => item.id === template.id ? { ...item, active: !item.active } : item) })); logAction('Toggled demo message template', template.id); }} className="text-xs font-medium text-hh-link">{template.active ? 'Active · pause' : 'Paused · activate'}</button> },
    { key: 'details', header: 'Record', align: 'right', render: item => <Link to={`/admin/content/templates/${item.id}`} onClick={event => event.stopPropagation()} className="text-xs font-medium text-hh-link">Open details →</Link> },
  ];

  const legalCols: Column<LegalDocument>[] = [
    { key: 'title', header: 'Document', render: r => <span className="font-medium text-hh-ink">{r.title}</span> },
    { key: 'ver', header: 'Version', render: r => <StatusBadge label={r.version} tone="info" /> },
    { key: 'date', header: 'Updated', render: r => <span className="text-xs tabular-nums text-hh-sub">{r.updatedAt}</span> },
    { key: 'sum', header: 'Summary', render: r => <span className="text-xs text-hh-sub">{r.summary}</span> },
    { key: 'details', header: 'Record', align: 'right', render: item => <Link to={`/admin/content/legal/${item.id}`} className="text-xs font-medium text-hh-link">Open details →</Link> },
  ];

  const adCols: Column<PartnerAd>[] = [
    { key: 'partner', header: 'Partner / creative', render: ad => <div><div className="font-medium">{ad.partnerName}</div><div className="text-xs text-hh-sub">{ad.headline}</div></div> },
    { key: 'slot', header: 'District / week / position', render: ad => `${ad.district} · ${ad.weekStart} · position ${ad.position} (${ad.shareMode})` },
    { key: 'charge', header: 'Weekly demo price', render: ad => formatInr(ad.charge) },
    { key: 'status', header: 'Status', render: ad => <div><StatusBadge label={ad.status === 'approved' && !demoAdVisible(state, ad) ? 'Paused by eligibility' : ad.status} tone={demoAdVisible(state, ad) ? 'good' : ad.status === 'rejected' || ad.status === 'paused' ? 'bad' : 'warn'} />{ad.creditAmount > 0 && <div className="text-xs text-hh-sub">Demo credit {formatInr(ad.creditAmount)}</div>}</div> },
    { key: 'action', header: 'Review', align: 'right', render: ad => <div className="flex justify-end gap-2">
      {(ad.status === 'pending' || ad.status === 'waitlisted') && <button type="button" disabled={!adChecks} onClick={() => {
        updateState(prev => approveDemoAd(prev, ad));
        logAction('Reviewed demo partner ad for slot', ad.id);
      }} className="text-xs font-medium text-hh-link disabled:opacity-50">Approve / waitlist</button>}
      {ad.status === 'pending' && <button type="button" onClick={() => setAdAction({ ad, status: 'rejected' })} className="text-xs font-medium text-hh-bad">Reject</button>}
      {ad.status === 'rejected' && <button type="button" onClick={() => setFixAdId(ad.id)} className="text-xs font-medium text-hh-link">Revise / resubmit</button>}
      {ad.status === 'approved' && <button type="button" onClick={() => setAdAction({ ad, status: 'paused' })} className="text-xs font-medium text-hh-bad">Pause / credit review</button>}
    </div> },
    { key: 'details', header: 'Record', align: 'right', render: ad => <Link to={`/admin/content/ads/${ad.id}`} className="text-xs font-medium text-hh-link">Open details →</Link> },
  ];

  return (
    <div className="space-y-5">
      <PageHeader
        title="Languages, content & health camps"
        subtitle="Review visible sample languages, geo-targeted banners, free health camps, templates, and legal versions"
        actions={
          <button
            type="button"
            onClick={() => setCampDrawer(true)}
            className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-hh-primary px-3.5 text-sm font-medium text-white cursor-pointer"
          >
            <Plus className="h-4 w-4" strokeWidth={1.5} />
            New health camp
          </button>
        }
      />

      <div className="flex flex-wrap items-center gap-2 border-b border-hh-line">
        {(
          [
            ['languages', 'Sample languages (H1–H2)'],
            ['banners', 'Targeted banners (H3)'],
            ['camps', 'Health camps (H4)'],
            ['templates', 'Message templates (H5)'],
            ['legal', 'Legal & versions (H6)'],
            ['promotions', 'Partner promotions'],
          ] as const
        ).map(([key, label]) => (
          <button
            key={key}
            type="button"
            onClick={() => setTab(key)}
            className={`border-b-2 px-3 pb-2.5 text-sm font-medium transition-colors cursor-pointer ${
              tab === key ? 'border-hh-primary text-hh-link' : 'border-transparent text-hh-sub hover:text-hh-ink'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {tab === 'languages' && <DataTable rows={state.translations} columns={langCols} rowKey={r => r.key} onRowClick={r => setTranslationKey(r.key)} />}
      <SplitDrawer open={Boolean(selectedTranslation)} onClose={() => setTranslationKey(null)} title={selectedTranslation?.key ?? ''} subtitle="Edit and review English, Hindi and Gujarati sample text">
        {selectedTranslation && <form key={selectedTranslation.key} onSubmit={event => { event.preventDefault(); const data = new FormData(event.currentTarget); markTranslationReviewed(selectedTranslation, String(data.get('en')), String(data.get('hi')), String(data.get('gu'))); }} className="space-y-3">{(['en', 'hi', 'gu'] as const).map(language => <label key={language} className="block text-xs font-medium text-hh-sub">{language.toUpperCase()}<textarea name={language} required defaultValue={selectedTranslation[language]} className="mt-1 w-full rounded-lg border border-hh-line bg-hh-surface p-2 text-sm text-hh-ink" /></label>)}<button type="submit" className="h-9 rounded-lg bg-hh-primary px-3 text-xs font-medium text-white">Save and mark visible text reviewed</button></form>}
      </SplitDrawer>
      {tab === 'promotions' && <div className="space-y-4">
        <p className="text-sm text-hh-sub">Sponsored placement is an admin demo. Pricing is unset until staff enters it; no real ad payment or credit is made.</p>
        {state.adPlacements.map(place => <form key={place.id} onSubmit={event => { event.preventDefault(); const data = new FormData(event.currentTarget); const price = Number(data.get('price')); const positions = Number(data.get('positions')); if (!Number.isFinite(price) || price < 0 || !Number.isInteger(positions) || positions < 2) return; updateState(prev => ({ ...prev, adPlacements: prev.adPlacements.map(item => item.id === place.id ? { ...item, weeklyPrice: price, positions, active: data.get('active') === 'on' } : item.district === place.district ? { ...item, weeklyPrice: price } : item) })); logAction('Updated demo ad placement', place.id); }} className="rounded-xl border border-hh-line bg-hh-surface p-4 space-y-3">
          <div className="flex items-center justify-between gap-2"><h3 className="text-sm font-semibold">{place.name} · {place.district}</h3><Link to={`/admin/content/placements/${place.id}`} className="text-xs font-medium text-hh-link">Open details →</Link></div>
          <p className="text-xs text-hh-sub">Position 1 reserved for the platform · {place.sharedLimit} partners per shared position · district weekly slot</p>
          <div className="flex flex-wrap items-end gap-3"><label className="text-xs">Positions<input name="positions" type="number" min="2" required defaultValue={place.positions} className="mt-1 block h-9 w-28 rounded-lg border border-hh-line px-2" /></label><label className="text-xs">Base weekly price A (₹)<input name="price" type="number" min="0" required defaultValue={place.weeklyPrice} className="mt-1 block h-9 w-32 rounded-lg border border-hh-line px-2" /></label><label className="text-xs"><input name="active" type="checkbox" defaultChecked={place.active} /> Active</label><button type="submit" className="h-9 rounded-lg bg-hh-primary px-3 text-xs font-medium text-white">Save placement</button></div>
        </form>)}
        <form onSubmit={event => { event.preventDefault(); const partner = state.partners.find(item => item.id === adPartnerId); const place = selectedPlacement; const start = Date.parse(`${adWeek}T00:00:00Z`); const today = Date.parse('2026-12-25T00:00:00Z'); if (!partner || !place || !adHeadline.trim() || !adWeek || adPosition <= place.reservedPositions || adPosition > place.positions || new Date(start).getUTCDay() !== 1 || start < today || start > today + 56 * 86400000) { setAdError('Choose an eligible partner, paid position and Monday within eight weeks.'); return; } updateState(prev => ({ ...prev, partnerAds: [{ id: crypto.randomUUID(), partnerId: partner.id, partnerName: partner.businessName, placementId: place.id, position: adPosition, shareMode: adShareMode, district: place.district, weekStart: adWeek, headline: adHeadline.trim(), status: 'pending', charge: 0, creditAmount: 0 }, ...prev.partnerAds] })); logAction('Submitted demo partner ad for review', partner.id); setAdHeadline(''); setAdError(''); }} className="rounded-xl border border-hh-line bg-hh-surface p-4 space-y-3">
          <h3 className="text-sm font-semibold">Submit sample partner creative</h3>
          <div className="flex flex-wrap gap-2"><select value={adPlacementId} onChange={event => { setAdPlacementId(event.target.value); setAdPosition(2); }} aria-label="Placement" className="h-9 rounded-lg border border-hh-line px-2">{state.adPlacements.map(place => <option key={place.id} value={place.id}>{place.name} · {place.district}</option>)}</select><select value={adPartnerId} onChange={event => setAdPartnerId(event.target.value)} aria-label="Partner" className="h-9 rounded-lg border border-hh-line px-2">{state.partners.filter(partner => partnerCanList(partner) && partner.category !== 'ambulance' && partner.city === selectedPlacement?.district).map(partner => <option key={partner.id} value={partner.id}>{partner.businessName}</option>)}</select><select value={adPosition} onChange={event => setAdPosition(Number(event.target.value))} aria-label="Paid position" className="h-9 rounded-lg border border-hh-line px-2">{Array.from({ length: Math.max(0, (selectedPlacement?.positions ?? 0) - (selectedPlacement?.reservedPositions ?? 0)) }, (_, index) => index + (selectedPlacement?.reservedPositions ?? 0) + 1).map(position => <option key={position} value={position}>Position {position}</option>)}</select><select value={adShareMode} onChange={event => setAdShareMode(event.target.value as PartnerAd['shareMode'])} aria-label="Share mode" className="h-9 rounded-lg border border-hh-line px-2"><option value="shared">Shared</option><option value="whole">Whole</option></select><input required maxLength={80} value={adHeadline} onChange={event => setAdHeadline(event.target.value)} placeholder="Ad headline" aria-label="Ad headline" className="h-9 rounded-lg border border-hh-line px-2" /><input required type="date" value={adWeek} onChange={event => setAdWeek(event.target.value)} aria-label="Week start" className="h-9 rounded-lg border border-hh-line px-2" /><button type="submit" className="h-9 rounded-lg bg-hh-primary px-3 text-xs font-medium text-white">Submit for review</button></div>
          {selectedPlacement && <p className="text-xs text-hh-sub">Sample price: {formatInr(demoAdPrice(selectedPlacement.id, adPosition, adShareMode, selectedPlacement.weeklyPrice))} for one week. Staff must set district base A first.</p>}
          {adError && <p role="alert" className="text-xs text-hh-bad">{adError}</p>}
        </form>
        <label className="flex items-center gap-2 text-xs"><input type="checkbox" checked={adChecks} onChange={event => setAdChecks(event.target.checked)} /> I checked the creative for medical claims, prohibited emergency placement, and partner eligibility.</label>
        <DataTable rows={state.partnerAds} columns={adCols} rowKey={ad => ad.id} />
        {adAction?.status === 'paused' && <div className="flex flex-wrap items-center gap-2"><label className="text-xs">Unused full days to credit (0–7)<input type="number" min="0" max="7" step="1" value={unusedDays} onChange={event => setUnusedDays(Number(event.target.value))} className="ml-2 h-9 w-20 rounded-lg border border-hh-line px-2" /> Demo credit preview: {formatInr(demoUnusedAdCredit(adAction.ad.charge, unusedDays))}</label><button type="button" onClick={() => setCreditReady(true)} className="h-9 rounded-lg bg-hh-primary px-3 text-xs text-white">Continue to reason</button><button type="button" onClick={() => setAdAction(null)} className="h-9 rounded-lg border border-hh-line px-3 text-xs">Cancel</button></div>}
        <div className="space-y-1 text-xs text-hh-sub"><p>Rotation: up to three approved partners share a paid position; a whole position is exclusive. The User app would cap an ad at three views per person per day and shuffle slide order. This admin demo has no view events.</p><p>Visible demo ads: {state.partnerAds.filter(ad => demoAdVisible(state, ad)).length} · Waitlisted: {state.partnerAds.filter(ad => ad.status === 'waitlisted').length} · Demo booked value: {formatInr(state.partnerAds.filter(ad => ad.status === 'approved').reduce((sum, ad) => sum + ad.charge, 0))}</p></div>
      </div>}
      <ReasonModal open={Boolean(adAction && (adAction.status === 'rejected' || creditReady))} title={`${adAction?.status ?? 'Review'} demo ad`} description="Paused unused full days receive a proportional demo credit. No real wallet or refund is changed." confirmLabel="Confirm review" onCancel={() => { setAdAction(null); setCreditReady(false); }} onConfirm={reason => { if (!adAction) return; updateState(prev => ({ ...prev, partnerAds: prev.partnerAds.map(ad => ad.id === adAction.ad.id ? { ...ad, status: adAction.status, reason, creditAmount: adAction.status === 'paused' ? demoUnusedAdCredit(ad.charge, unusedDays) : ad.creditAmount } : ad) })); logAction(`Marked demo ad ${adAction.status}`, adAction.ad.id, reason); setAdAction(null); setUnusedDays(0); setCreditReady(false); }} />
      <SplitDrawer open={Boolean(selectedFixAd)} onClose={() => setFixAdId(null)} title="Revise sample partner ad" subtitle={`Reviewer reason: ${selectedFixAd?.reason ?? 'none'}`}>
        {selectedFixAd && <form key={selectedFixAd.id} onSubmit={event => { event.preventDefault(); const data = new FormData(event.currentTarget); const headline = String(data.get('headline')).trim(); if (!headline) return; updateState(prev => ({ ...prev, partnerAds: prev.partnerAds.map(ad => ad.id === selectedFixAd.id ? { ...ad, headline, status: 'pending', reason: undefined } : ad) })); logAction('Resubmitted revised demo partner ad', selectedFixAd.id); setFixAdId(null); setAdChecks(false); }} className="space-y-3"><label className="block text-xs">Headline<input name="headline" required maxLength={80} defaultValue={selectedFixAd.headline} className="mt-1 h-9 w-full rounded-lg border border-hh-line px-2" /></label><button type="submit" className="h-9 rounded-lg bg-hh-primary px-3 text-xs text-white">Resubmit for review</button></form>}
      </SplitDrawer>
      {tab === 'banners' && <DataTable rows={state.banners} columns={bannerCols} rowKey={r => r.id} />}
      {tab === 'camps' && <DataTable rows={state.camps} columns={campCols} rowKey={r => r.id} />}
      <SplitDrawer open={Boolean(selectedCamp)} onClose={() => setSelectedCampId(null)} title={selectedCamp?.title ?? ''} subtitle="Admin demo registration and attendance roster">
        {selectedCamp && <div className="space-y-4"><p className="text-xs text-hh-sub">Seeded aggregate: {selectedCamp.registeredCount} joined, {selectedCamp.attendedCount} attended, capacity {selectedCamp.capacity}. Only registrations entered in this admin demo appear below.</p>
          {selectedCamp.status === 'upcoming' && <form onSubmit={event => { event.preventDefault(); const next = registerDemoCampAttendee(state, selectedCamp.id, attendeeName); if (next === state) return; updateState(() => next); logAction('Registered sample camp attendee', selectedCamp.id); setAttendeeName(''); }} className="flex gap-2"><input value={attendeeName} onChange={event => setAttendeeName(event.target.value)} required placeholder="Attendee name" aria-label="Attendee name" className="h-9 flex-1 rounded-lg border border-hh-line px-2 text-xs" /><button type="submit" className="rounded-lg bg-hh-primary px-3 text-xs text-white">Register / waitlist</button></form>}
          {state.campRegistrations.filter(registration => registration.campId === selectedCamp.id).map(registration => <div key={registration.id} className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-hh-line p-3 text-xs"><span>{registration.attendeeName} · {registration.status}</span>{registration.status === 'joined' && <div className="flex gap-2"><button type="button" onClick={() => { updateState(prev => changeDemoCampAttendance(prev, registration.id, 'attended')); logAction('Marked sample camp attendance', registration.id); }} className="text-hh-link">Mark attended</button><button type="button" onClick={() => { updateState(prev => changeDemoCampAttendance(prev, registration.id, 'cancelled')); logAction('Cancelled sample camp registration', registration.id); }} className="text-hh-bad">Cancel</button></div>}</div>)}
        </div>}
      </SplitDrawer>
      {tab === 'templates' && <DataTable rows={state.templates} columns={templateCols} rowKey={r => r.id} onRowClick={template => setTemplateId(template.id)} />}
      <SplitDrawer open={Boolean(selectedTemplate)} onClose={() => setTemplateId(null)} title={selectedTemplate?.name ?? ''} subtitle="Edit admin-only sample message; no notification is sent">
        {selectedTemplate && <form key={selectedTemplate.id} onSubmit={event => { event.preventDefault(); const data = new FormData(event.currentTarget); const name = String(data.get('name')).trim(); const body = String(data.get('body')).trim(); if (!name || !body) return; updateState(prev => ({ ...prev, templates: prev.templates.map(item => item.id === selectedTemplate.id ? { ...item, name, body } : item) })); logAction('Edited demo message template', selectedTemplate.id); setTemplateId(null); }} className="space-y-3"><label className="block text-xs">Name<input name="name" required defaultValue={selectedTemplate.name} className="mt-1 h-9 w-full rounded-lg border border-hh-line px-2" /></label><label className="block text-xs">Message body<textarea name="body" required defaultValue={selectedTemplate.body} className="mt-1 w-full rounded-lg border border-hh-line p-2 text-sm" /></label><p className="text-xs text-hh-sub">Variables in double braces are shown literally in this admin demo.</p><button type="submit" className="h-9 rounded-lg bg-hh-primary px-3 text-xs text-white">Save sample template</button></form>}
      </SplitDrawer>
      {tab === 'legal' && <DataTable rows={state.legalDocs} columns={legalCols} rowKey={r => r.id} />}

      <SplitDrawer open={campDrawer} onClose={() => setCampDrawer(false)} title="Create sample health camp" subtitle="Creates an admin-only registration and attendance scenario">
        <form onSubmit={handleAddCamp} className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-hh-sub">Camp title</label>
            <input type="text" required value={campTitle} onChange={e => setCampTitle(e.target.value)} className="mt-1 h-10 w-full rounded-lg border border-hh-line bg-hh-bg px-3 text-sm text-hh-ink" />
          </div>
          <div>
            <label className="block text-xs font-medium text-hh-sub">Venue</label>
            <input type="text" required value={campVenue} onChange={e => setCampVenue(e.target.value)} className="mt-1 h-10 w-full rounded-lg border border-hh-line bg-hh-bg px-3 text-sm text-hh-ink" />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-hh-sub">District</label>
              <input type="text" value={campDistrict} onChange={e => setCampDistrict(e.target.value)} className="mt-1 h-10 w-full rounded-lg border border-hh-line bg-hh-bg px-3 text-sm text-hh-ink" />
            </div>
            <div>
              <label className="block text-xs font-medium text-hh-sub">Date & time</label>
              <input type="datetime-local" required value={campDate} onChange={e => setCampDate(e.target.value)} className="mt-1 h-10 w-full rounded-lg border border-hh-line bg-hh-bg px-3 text-sm text-hh-ink" />
            </div>
          </div>
          <label className="block text-xs font-medium text-hh-sub">Checks included<input required value={campChecks} onChange={event => setCampChecks(event.target.value)} className="mt-1 h-10 w-full rounded-lg border border-hh-line bg-hh-bg px-3 text-sm text-hh-ink" /></label>
          <label className="block text-xs font-medium text-hh-sub">Capacity<input required type="number" min="1" value={campCapacity} onChange={event => setCampCapacity(event.target.value)} className="mt-1 h-10 w-full rounded-lg border border-hh-line bg-hh-bg px-3 text-sm text-hh-ink" /></label>
          <button type="submit" className="h-10 w-full rounded-lg bg-hh-primary text-sm font-medium text-white cursor-pointer">
            Create demo camp
          </button>
        </form>
      </SplitDrawer>
    </div>
  );
}
