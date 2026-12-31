import { useState } from 'react';
import { Link } from 'react-router-dom';
import { DataTable, PageHeader, ReasonModal, SplitDrawer, StatusBadge, formatInr, type Column } from '../components/ui';
import { useAdmin } from '../store/adminStore';
import { LiveDisputesView } from './LiveAdminViews';
import { processDemoDeletion, resolveDemoDispute } from '../store/demoRules';
import type { DeletionRequest, DisputeTicket, ReviewModerationItem, SupportTicket } from '../types';

export function DisputesSupportPage() {
  const { auth, authMode, state, updateState, logAction } = useAdmin();
  if (authMode === 'server') {
    return <LiveDisputesView />;
  }
  const [tab, setTab] = useState<'disputes' | 'support' | 'reviews' | 'deletions'>('disputes');
  const [selectedDisputeId, setSelectedDisputeId] = useState<string | null>(null);
  const [decision, setDecision] = useState<'refund' | 'release' | null>(null);
  const [deletionTarget, setDeletionTarget] = useState<DeletionRequest | null>(null);
  const [supportTarget, setSupportTarget] = useState<SupportTicket | null>(null);
  const [reviewTarget, setReviewTarget] = useState<{ review: ReviewModerationItem; status: 'kept' | 'removed' } | null>(null);

  const selectedDispute = state.disputes.find(d => d.id === selectedDisputeId) ?? null;

  const resolveDispute = (d: DisputeTicket, choice: 'refund' | 'release', reason: string) => {
    if (auth.role !== 'super_admin' && auth.role !== 'finance') return;
    updateState(prev => resolveDemoDispute(prev, d, choice));
    logAction(
      choice === 'refund' ? 'Queued demo refund after dispute' : 'Released demo payout hold after dispute',
      `${d.id} (${d.bookingId})`,
      reason,
    );
    setDecision(null);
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
    { key: 'details', header: 'Case', align: 'right', render: dispute => <Link to={`/admin/disputes/${dispute.id}`} className="text-xs font-medium text-hh-link">Open case →</Link> },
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
            onClick={() => setSupportTarget(r)}
            disabled={auth.role !== 'super_admin' && auth.role !== 'support'}
            className="h-8 rounded-lg border border-hh-line px-2.5 text-xs font-medium text-hh-ink cursor-pointer"
          >
            Close
          </button>
        ) : (
          <span className="text-xs text-hh-sub">Closed</span>
        ),
    },
    { key: 'details', header: 'Case', align: 'right', render: ticket => <Link to={`/admin/support/${ticket.id}`} className="text-xs font-medium text-hh-link">Open case →</Link> },
  ];

  const reviewCols: Column<ReviewModerationItem>[] = [
    { key: 'partner', header: 'Partner / Booking', render: r => `${r.partnerName} (${r.bookingId})` },
    { key: 'comment', header: 'Flagged review', render: r => <span className="text-xs text-hh-sub">{r.comment} · Flag: {r.flaggedReason}</span> },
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
              onClick={() => setReviewTarget({ review: r, status: 'removed' })}
              disabled={auth.role !== 'super_admin' && auth.role !== 'support'}
              className="h-8 rounded-lg bg-hh-red px-2.5 text-xs font-medium text-white cursor-pointer"
            >
              Remove
            </button>
            <button
              type="button"
              onClick={() => setReviewTarget({ review: r, status: 'kept' })}
              disabled={auth.role !== 'super_admin' && auth.role !== 'support'}
              className="h-8 rounded-lg border border-hh-line px-2.5 text-xs font-medium text-hh-ink cursor-pointer"
            >
              Keep
            </button>
          </div>
        ) : (
          <span className="text-xs text-hh-sub">Moderated</span>
        ),
    },
    { key: 'details', header: 'Case', align: 'right', render: review => <Link to={`/admin/reviews/${review.id}`} className="text-xs font-medium text-hh-link">Open case →</Link> },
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
            onClick={() => setDeletionTarget(r)}
            disabled={auth.role !== 'super_admin'}
            className="h-8 rounded-lg bg-hh-primary px-3 text-xs font-medium text-white cursor-pointer"
          >
            Anonymize demo account
          </button>
        ) : (
          <span className="text-xs text-hh-sub">Completed</span>
        ),
    },
    { key: 'details', header: 'Request', align: 'right', render: request => <Link to={`/admin/deletions/${request.id}`} className="text-xs font-medium text-hh-link">Open details →</Link> },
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
      <ReasonModal open={Boolean(deletionTarget)} title="Anonymize sample user" description="This clears the sample user's profile, health summary, codes and linked admin demo names. It does not delete data in another app or a backend." confirmLabel="Anonymize sample" onCancel={() => setDeletionTarget(null)} onConfirm={reason => {
        if (!deletionTarget) return;
        updateState(prev => processDemoDeletion(prev, deletionTarget));
        logAction('Anonymized demo user account', deletionTarget.id, reason);
        setDeletionTarget(null);
      }} />
      <ReasonModal open={Boolean(supportTarget)} title="Close sample support ticket" description={supportTarget?.subject ?? ''} confirmLabel="Close demo ticket" onCancel={() => setSupportTarget(null)} onConfirm={reason => { if (!supportTarget) return; updateState(prev => ({ ...prev, supportTickets: prev.supportTickets.map(ticket => ticket.id === supportTarget.id ? { ...ticket, status: 'closed' } : ticket) })); logAction('Closed demo support ticket', supportTarget.id, reason); setSupportTarget(null); }} />
      <ReasonModal open={Boolean(reviewTarget)} title={`${reviewTarget?.status ?? 'Review'} sample rating`} description={`Flag: ${reviewTarget?.review.flaggedReason ?? ''}. ${reviewTarget?.review.comment ?? ''}`} confirmLabel="Confirm moderation" onCancel={() => setReviewTarget(null)} onConfirm={reason => { if (!reviewTarget) return; updateState(prev => ({ ...prev, reviews: prev.reviews.map(item => item.id === reviewTarget.review.id ? { ...item, status: reviewTarget.status } : item) })); logAction(`Marked demo rating ${reviewTarget.status}`, reviewTarget.review.id, reason); setReviewTarget(null); }} />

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

            {!selectedDispute.status.startsWith('resolved') && (auth.role === 'super_admin' || auth.role === 'finance') && (
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => setDecision('refund')}
                  disabled={!state.bookings.some(b => b.id === selectedDispute.bookingId && ['UPI', 'Card', 'Net banking'].includes(b.paymentMode))}
                  className="h-9 rounded-lg bg-hh-red px-4 text-xs font-medium text-white disabled:opacity-40 cursor-pointer"
                >
                  Queue demo refund of {formatInr(selectedDispute.amountHeld)}
                </button>
                <button
                  type="button"
                  onClick={() => setDecision('release')}
                  className="h-9 rounded-lg bg-hh-primary px-4 text-xs font-medium text-white cursor-pointer"
                >
                  Release demo payout hold
                </button>
              </div>
            )}
          </div>
        )}
      </SplitDrawer>
      <ReasonModal
        open={Boolean(selectedDispute && decision)}
        title={decision === 'refund' ? 'Queue sample refund' : 'Release sample payout hold'}
        description="Record the decision reason. This changes only linked admin sample records."
        confirmLabel="Confirm decision"
        onCancel={() => setDecision(null)}
        onConfirm={reason => { if (selectedDispute && decision) resolveDispute(selectedDispute, decision, reason); }}
      />
    </div>
  );
}
