import { useState } from 'react';
import { DataTable, PageHeader, SplitDrawer, StatusBadge, formatInr, type Column } from '../components/ui';
import { useAdmin } from '../store/adminStore';
import type { DeletionRequest, DisputeTicket, ReviewModerationItem, SupportTicket } from '../types';

export function DisputesSupportPage() {
  const { state, updateState, logAction } = useAdmin();
  const [tab, setTab] = useState<'disputes' | 'support' | 'reviews' | 'deletions'>('disputes');
  const [selectedDisputeId, setSelectedDisputeId] = useState<string | null>(null);

  const selectedDispute = state.disputes.find(d => d.id === selectedDisputeId) ?? null;

  const resolveDispute = (d: DisputeTicket, decision: 'refund' | 'release') => {
    updateState(prev => ({
      ...prev,
      disputes: prev.disputes.map(item =>
        item.id === d.id
          ? { ...item, step: 5, status: decision === 'refund' ? 'resolved_refund' : 'resolved_release' }
          : item,
      ),
      settlements: prev.settlements.map(s =>
        s.bookingId === d.bookingId
          ? { ...s, status: decision === 'release' ? 'ready' : 'forfeited' }
          : s,
      ),
    }));
    logAction(
      decision === 'refund' ? 'Resolved dispute with user refund' : 'Resolved dispute & released partner payout',
      `${d.id} (${d.bookingId})`,
    );
    setSelectedDisputeId(null);
  };

  const disputeCols: Column<DisputeTicket>[] = [
    {
      key: 'id',
      header: 'Dispute',
      render: r => (
        <div>
          <div className="font-medium tabular-nums text-hh-ink">{r.id}</div>
          <div className="text-xs text-hh-sub">Booking {r.bookingId} · {r.createdAt}</div>
        </div>
      ),
    },
    {
      key: 'parties',
      header: 'Patient / Partner',
      render: r => (
        <div>
          <div className="text-sm text-hh-ink">{r.patientName}</div>
          <div className="text-xs text-hh-sub">{r.partnerName}</div>
        </div>
      ),
    },
    { key: 'held', header: 'Payout held', align: 'right', render: r => formatInr(r.amountHeld) },
    {
      key: 'status',
      header: 'Status',
      render: r => (
        <StatusBadge
          label={r.status.replace('_', ' ')}
          tone={r.status.startsWith('resolved') ? 'good' : 'warn'}
        />
      ),
    },
  ];

  const supportCols: Column<SupportTicket>[] = [
    { key: 'id', header: 'Ticket', render: r => <span className="tabular-nums font-medium">{r.id}</span> },
    { key: 'req', header: 'Requester', render: r => `${r.requester} (${r.role})` },
    { key: 'sub', header: 'Subject', render: r => r.subject },
    { key: 'status', header: 'Status', render: r => <StatusBadge label={r.status.replace('_', ' ')} tone={r.status === 'closed' ? 'good' : 'info'} /> },
    {
      key: 'act',
      header: 'Action',
      align: 'right',
      render: r =>
        r.status !== 'closed' ? (
          <button
            type="button"
            onClick={() => {
              updateState(prev => ({
                ...prev,
                supportTickets: prev.supportTickets.map(t => (t.id === r.id ? { ...t, status: 'closed' } : t)),
              }));
              logAction('Closed support ticket', r.id);
            }}
            className="h-8 rounded-lg border border-hh-line px-2.5 text-xs font-medium text-hh-ink cursor-pointer"
          >
            Close
          </button>
        ) : (
          <span className="text-xs text-hh-sub">Closed</span>
        ),
    },
  ];

  const reviewCols: Column<ReviewModerationItem>[] = [
    { key: 'partner', header: 'Partner / Booking', render: r => `${r.partnerName} (${r.bookingId})` },
    { key: 'comment', header: 'Flagged review', render: r => <span className="text-xs text-hh-sub">{r.comment}</span> },
    { key: 'status', header: 'Status', render: r => <StatusBadge label={r.status} tone={r.status === 'removed' ? 'bad' : r.status === 'kept' ? 'good' : 'warn'} /> },
    {
      key: 'act',
      header: 'Moderate',
      align: 'right',
      render: r =>
        r.status === 'flagged' ? (
          <div className="flex justify-end gap-1.5">
            <button
              type="button"
              onClick={() => {
                updateState(prev => ({ ...prev, reviews: prev.reviews.map(rv => (rv.id === r.id ? { ...rv, status: 'removed' } : rv)) }));
                logAction('Removed abusive rating', r.id);
              }}
              className="h-8 rounded-lg bg-hh-red px-2.5 text-xs font-medium text-white cursor-pointer"
            >
              Remove
            </button>
            <button
              type="button"
              onClick={() => updateState(prev => ({ ...prev, reviews: prev.reviews.map(rv => (rv.id === r.id ? { ...rv, status: 'kept' } : rv)) }))}
              className="h-8 rounded-lg border border-hh-line px-2.5 text-xs font-medium text-hh-ink cursor-pointer"
            >
              Keep
            </button>
          </div>
        ) : (
          <span className="text-xs text-hh-sub">Moderated</span>
        ),
    },
  ];

  const deletionCols: Column<DeletionRequest>[] = [
    { key: 'id', header: 'Request', render: r => <span className="tabular-nums font-medium">{r.id}</span> },
    { key: 'user', header: 'User', render: r => `${r.userName} (${r.phone})` },
    { key: 'date', header: 'Requested', render: r => <span className="text-xs tabular-nums text-hh-sub">{r.requestedAt}</span> },
    { key: 'status', header: 'Status', render: r => <StatusBadge label={r.status} tone={r.status === 'processed' ? 'good' : 'warn'} /> },
    {
      key: 'act',
      header: 'Action',
      align: 'right',
      render: r =>
        r.status === 'pending' ? (
          <button
            type="button"
            onClick={() => {
              updateState(prev => ({
                ...prev,
                deletionRequests: prev.deletionRequests.map(d => (d.id === r.id ? { ...d, status: 'processed' } : d)),
              }));
              logAction('Processed DPDP account deletion request', `${r.userName} (${r.id})`);
            }}
            className="h-8 rounded-lg bg-hh-primary px-3 text-xs font-medium text-white cursor-pointer"
          >
            Process deletion
          </button>
        ) : (
          <span className="text-xs text-hh-sub">Completed</span>
        ),
    },
  ];

  return (
    <div className="space-y-5">
      <PageHeader
        title="Disputes, support & moderation"
        subtitle="Resolve payout-held disputes, support tickets, abusive ratings, and DPDP data deletion requests"
      />

      <div className="flex flex-wrap items-center gap-2 border-b border-hh-line">
        {(
          [
            ['disputes', 'Dispute desk (G1)'],
            ['support', 'Support tickets (G2)'],
            ['reviews', 'Abusive ratings (G3)'],
            ['deletions', 'Deletion requests (G4)'],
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

      {tab === 'disputes' && <DataTable rows={state.disputes} columns={disputeCols} rowKey={r => r.id} onRowClick={r => setSelectedDisputeId(r.id)} />}
      {tab === 'support' && <DataTable rows={state.supportTickets} columns={supportCols} rowKey={r => r.id} />}
      {tab === 'reviews' && <DataTable rows={state.reviews} columns={reviewCols} rowKey={r => r.id} />}
      {tab === 'deletions' && <DataTable rows={state.deletionRequests} columns={deletionCols} rowKey={r => r.id} />}

      <SplitDrawer
        open={Boolean(selectedDispute)}
        onClose={() => setSelectedDisputeId(null)}
        title={selectedDispute ? `${selectedDispute.id} — ${selectedDispute.bookingId}` : ''}
        subtitle={selectedDispute ? `${selectedDispute.patientName} vs ${selectedDispute.partnerName}` : ''}
      >
        {selectedDispute && (
          <div className="space-y-5">
            <div className="rounded-xl border border-hh-line bg-hh-bg p-4 space-y-2">
              <div className="text-xs font-medium text-hh-sub">Issue reported</div>
              <p className="text-sm text-hh-ink">{selectedDispute.reason}</p>
              {selectedDispute.providerNote && (
                <div className="mt-2 rounded-lg border border-hh-line bg-hh-surface p-3 text-xs text-hh-sub">
                  Partner reply: {selectedDispute.providerNote}
                </div>
              )}
            </div>

            {!selectedDispute.status.startsWith('resolved') && (
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => resolveDispute(selectedDispute, 'refund')}
                  className="h-9 rounded-lg bg-hh-red px-4 text-xs font-medium text-white cursor-pointer"
                >
                  Refund {formatInr(selectedDispute.amountHeld)} to user
                </button>
                <button
                  type="button"
                  onClick={() => resolveDispute(selectedDispute, 'release')}
                  className="h-9 rounded-lg bg-hh-primary px-4 text-xs font-medium text-white cursor-pointer"
                >
                  Release payout to partner
                </button>
              </div>
            )}
          </div>
        )}
      </SplitDrawer>
    </div>
  );
}
