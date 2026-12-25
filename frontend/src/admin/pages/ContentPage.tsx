import { Plus } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { DataTable, PageHeader, SplitDrawer, StatusBadge, type Column } from '../components/ui';
import { useAdmin } from '../store/adminStore';
import type { BannerItem, HealthCamp, LegalDocument, MessageTemplate, TranslationRow } from '../types';

export function ContentPage() {
  const { state, updateState, logAction } = useAdmin();
  const [tab, setTab] = useState<'languages' | 'banners' | 'camps' | 'templates' | 'legal'>('languages');
  const [campDrawer, setCampDrawer] = useState(false);
  const [campTitle, setCampTitle] = useState('');
  const [campVenue, setCampVenue] = useState('');
  const [campDistrict, setCampDistrict] = useState('Vadodara');
  const [campDate, setCampDate] = useState('2026-12-30 09:00');

  const markTranslationReviewed = (row: TranslationRow) => {
    updateState(prev => ({
      ...prev,
      translations: prev.translations.map(t =>
        t.key === row.key ? { ...t, status: 'reviewed', reviewedLanguages: 23 } : t,
      ),
    }));
    logAction('Marked translation reviewed', row.key);
  };

  const handleAddCamp = (e: FormEvent) => {
    e.preventDefault();
    if (!campTitle.trim() || !campVenue.trim()) return;
    const newCamp: HealthCamp = {
      id: `CAMP-${Math.floor(200 + Math.random() * 799)}`,
      title: campTitle.trim(),
      venue: campVenue.trim(),
      district: campDistrict,
      date: campDate,
      checksIncluded: 'BP, Blood Sugar, Doctor Advice',
      registeredCount: 0,
      attendedCount: 0,
      capacity: 150,
      status: 'upcoming',
    };
    updateState(prev => ({ ...prev, camps: [newCamp, ...prev.camps] }));
    logAction('Created free health camp', `${newCamp.title} (${newCamp.district})`);
    setCampTitle('');
    setCampVenue('');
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
          label={r.status === 'reviewed' ? 'Reviewed' : 'Machine-translated'}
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
            onClick={() => markTranslationReviewed(r)}
            className="h-8 rounded-lg bg-hh-primary px-2.5 text-xs font-medium text-white cursor-pointer"
          >
            Mark reviewed
          </button>
        ) : (
          <span className="text-xs text-hh-sub">Verified</span>
        ),
    },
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
  ];

  const templateCols: Column<MessageTemplate>[] = [
    { key: 'channel', header: 'Channel', render: r => <StatusBadge label={r.channel} tone="info" /> },
    { key: 'name', header: 'Template', render: r => <span className="font-medium text-hh-ink">{r.name}</span> },
    { key: 'body', header: 'Body', render: r => <span className="text-xs text-hh-sub">{r.body}</span> },
  ];

  const legalCols: Column<LegalDocument>[] = [
    { key: 'title', header: 'Document', render: r => <span className="font-medium text-hh-ink">{r.title}</span> },
    { key: 'ver', header: 'Version', render: r => <StatusBadge label={r.version} tone="info" /> },
    { key: 'date', header: 'Updated', render: r => <span className="text-xs tabular-nums text-hh-sub">{r.updatedAt}</span> },
    { key: 'sum', header: 'Summary', render: r => <span className="text-xs text-hh-sub">{r.summary}</span> },
  ];

  return (
    <div className="space-y-5">
      <PageHeader
        title="Languages, content & health camps"
        subtitle="Manage English + 22 scheduled languages, geo-targeted banners, free health camps, templates, and legal versions"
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
            ['languages', '22 Languages (H1–H2)'],
            ['banners', 'Targeted banners (H3)'],
            ['camps', 'Health camps (H4)'],
            ['templates', 'Message templates (H5)'],
            ['legal', 'Legal & versions (H6)'],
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

      {tab === 'languages' && <DataTable rows={state.translations} columns={langCols} rowKey={r => r.key} />}
      {tab === 'banners' && <DataTable rows={state.banners} columns={bannerCols} rowKey={r => r.id} />}
      {tab === 'camps' && <DataTable rows={state.camps} columns={campCols} rowKey={r => r.id} />}
      {tab === 'templates' && <DataTable rows={state.templates} columns={templateCols} rowKey={r => r.id} />}
      {tab === 'legal' && <DataTable rows={state.legalDocs} columns={legalCols} rowKey={r => r.id} />}

      <SplitDrawer open={campDrawer} onClose={() => setCampDrawer(false)} title="Create free health camp" subtitle="Publishes to User app Home with 'I Will Join' registration">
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
              <input type="text" value={campDate} onChange={e => setCampDate(e.target.value)} className="mt-1 h-10 w-full rounded-lg border border-hh-line bg-hh-bg px-3 text-sm text-hh-ink" />
            </div>
          </div>
          <button type="submit" className="h-10 w-full rounded-lg bg-hh-primary text-sm font-medium text-white cursor-pointer">
            Publish health camp
          </button>
        </form>
      </SplitDrawer>
    </div>
  );
}
