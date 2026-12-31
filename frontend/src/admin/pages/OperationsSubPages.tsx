import { Headphones, Mic, Plus, Send, ShieldAlert, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { DataTable, PageHeader, ReasonModal, SplitDrawer, StatusBadge, formatInr, type Column } from '../components/ui';
import { useAdmin } from '../store/adminStore';
import { LiveConciergeView, LiveEscalationsView, LiveTripsView } from './LiveAdminViews';
import type { ConciergeRequest, EscalationReport, LiveTrip } from '../types';

export function ConciergePage() {
  const { auth, authMode, state, updateState, logAction } = useAdmin();
  if (authMode === 'server') {
    return <LiveConciergeView />;
  }
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [itemName, setItemName] = useState('');
  const [itemPrice, setItemPrice] = useState('');
  const [callbackNote, setCallbackNote] = useState('');

  const selected = state.conciergeRequests.find(c => c.id === selectedId) ?? null;

  const addCartItem = (req: ConciergeRequest) => {
    const price = Number(itemPrice);
    if (req.status === 'paid' || !itemName.trim() || Number.isNaN(price) || price <= 0) return;
    updateState(prev => ({
      ...prev,
      conciergeRequests: prev.conciergeRequests.map(c =>
        c.id === req.id
          ? { ...c, status: 'in_progress', cartItems: [...c.cartItems, { name: itemName.trim(), price }] }
          : c,
      ),
    }));
    setItemName('');
    setItemPrice('');
  };

  const removeCartItem = (req: ConciergeRequest, idx: number) => {
    if (req.status === 'paid') return;
    updateState(prev => ({
      ...prev,
      conciergeRequests: prev.conciergeRequests.map(c =>
        c.id === req.id ? { ...c, cartItems: c.cartItems.filter((_, i) => i !== idx) } : c,
      ),
    }));
  };

  const sendCartToUser = (req: ConciergeRequest) => {
    updateState(prev => ({
      ...prev,
      conciergeRequests: prev.conciergeRequests.map(c =>
        c.id === req.id ? { ...c, status: 'cart_sent', assignedTo: c.assignedTo ?? auth.actorName } : c,
      ),
    }));
    logAction('Sent demo Care Concierge cart', req.id);
  };

  const setConciergeStatus = (req: ConciergeRequest, status: ConciergeRequest['status']) => {
    updateState(prev => ({ ...prev, conciergeRequests: prev.conciergeRequests.map(item => item.id === req.id ? { ...item, status } : item) }));
    logAction(`Recorded demo concierge ${status}`, req.id);
  };

  const cols: Column<ConciergeRequest>[] = [
    {
      key: 'id',
      header: 'Request',
      render: r => (
        <div>
          <div className="font-medium tabular-nums text-hh-ink">{r.id}</div>
          <div className="text-xs text-hh-sub">{r.createdAt}</div>
        </div>
      ),
    },
    {
      key: 'patient',
      header: 'Patient',
      render: r => (
        <div>
          <div className="font-medium text-hh-ink">{r.patientName}</div>
          <div className="text-xs text-hh-sub">{r.patientPhone} · {r.district}</div>
        </div>
      ),
    },
    {
      key: 'input',
      header: 'Attachment',
      render: r => <StatusBadge label={r.noteType === 'both' ? 'Photo + Voice' : r.noteType} tone="info" />,
    },
    {
      key: 'cart',
      header: 'Cart total',
      align: 'right',
      render: r => formatInr(r.cartItems.reduce((s, i) => s + i.price, 0)),
    },
    {
      key: 'status',
      header: 'Status',
      render: r => (
        <StatusBadge
          label={r.status.replace('_', ' ')}
          tone={r.status === 'cart_sent' || r.status === 'paid' ? 'good' : r.status === 'in_progress' ? 'info' : 'warn'}
        />
      ),
    },
    { key: 'details', header: 'Record', align: 'right', render: request => <Link to={`/admin/concierge/${request.id}`} onClick={event => event.stopPropagation()} className="text-xs font-medium text-hh-link">Open details →</Link> },
  ];

  return (
    <div className="space-y-5">
      <PageHeader
        title="Care Concierge desk"
        subtitle="Receive Help Me Book prescription photos and voice notes, call back, and build a cart for the user to pay"
      />
      <DataTable rows={state.conciergeRequests} columns={cols} rowKey={r => r.id} onRowClick={r => setSelectedId(r.id)} />

      <SplitDrawer
        open={Boolean(selected)}
        onClose={() => setSelectedId(null)}
        title={selected ? `${selected.id} — ${selected.patientName}` : ''}
        subtitle={selected ? `${selected.patientPhone} · ${selected.district}` : ''}
      >
        {selected && (
          <div className="space-y-5">
            <div className="rounded-xl border border-hh-line bg-hh-bg p-4 space-y-2">
              <div className="flex items-center gap-2 text-xs font-medium text-hh-sub">
                <Headphones className="h-4 w-4 text-hh-link" strokeWidth={1.5} />
                Patient request summary
              </div>
              <p className="text-sm text-hh-ink">{selected.summary}</p>
              <div className="text-xs text-hh-sub">Assigned: {selected.assignedTo ?? 'Unclaimed'} · Callback: {selected.callbackNote ?? 'No attempt recorded'}</div>
              <div className="flex gap-2"><input value={callbackNote} onChange={event => setCallbackNote(event.target.value)} placeholder="Callback attempt note" aria-label="Callback attempt note" className="h-9 flex-1 rounded-lg border border-hh-line px-2 text-xs" /><button type="button" disabled={!callbackNote.trim()} onClick={() => { updateState(prev => ({ ...prev, conciergeRequests: prev.conciergeRequests.map(item => item.id === selected.id ? { ...item, assignedTo: auth.actorName, callbackNote: callbackNote.trim(), status: item.status === 'new' ? 'in_progress' : item.status } : item) })); logAction('Recorded demo concierge callback', selected.id); setCallbackNote(''); }} className="h-9 rounded-lg border border-hh-line px-2 text-xs disabled:opacity-50">Record call</button></div>
              {(selected.noteType === 'voice' || selected.noteType === 'both') && (
                <div className="flex items-center gap-2 rounded-lg border border-hh-line bg-hh-surface px-3 py-2 text-xs text-hh-sub">
                  <Mic className="h-4 w-4 text-hh-link" strokeWidth={1.5} />
                  <span>Voice note indicated in sample record; no audio file attached</span>
                </div>
              )}
            </div>

            <div className="rounded-xl border border-hh-line bg-hh-bg p-4 space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-hh-sub">Concierge cart builder</span>
                <span className="text-sm font-semibold tabular-nums text-hh-ink">
                  {formatInr(selected.cartItems.reduce((s, i) => s + i.price, 0))}
                </span>
              </div>

              <div className="divide-y divide-hh-line rounded-lg border border-hh-line bg-hh-surface">
                {selected.cartItems.length === 0 ? (
                  <div className="p-3 text-xs text-hh-sub">No items added yet.</div>
                ) : (
                  selected.cartItems.map((item, idx) => (
                    <div key={`${item.name}-${idx}`} className="flex items-center justify-between gap-2 px-3 py-2 text-xs">
                      <span className="text-hh-ink">{item.name}</span>
                      <div className="flex items-center gap-2">
                        <span className="tabular-nums font-medium text-hh-ink">{formatInr(item.price)}</span>
                        <button
                          type="button"
                          disabled={selected.status === 'paid'}
                          onClick={() => removeCartItem(selected, idx)}
                          className="text-hh-sub hover:text-hh-bad cursor-pointer"
                          aria-label="Remove item"
                        >
                          <Trash2 className="h-3.5 w-3.5" strokeWidth={1.5} />
                        </button>
                      </div>
                    </div>
                  ))
                )}
              </div>

              <div className="flex gap-2">
                <input
                  type="text"
                  value={itemName}
                  onChange={e => setItemName(e.target.value)}
                  placeholder="Medicine or doctor slot"
                  className="h-9 flex-1 rounded-lg border border-hh-line bg-hh-surface px-2.5 text-xs text-hh-ink"
                />
                <input
                  type="number"
                  value={itemPrice}
                  onChange={e => setItemPrice(e.target.value)}
                  placeholder="₹"
                  className="h-9 w-24 rounded-lg border border-hh-line bg-hh-surface px-2.5 text-xs tabular-nums text-hh-ink"
                />
                <button
                  type="button"
                  disabled={selected.status === 'paid'}
                  onClick={() => addCartItem(selected)}
                  className="inline-flex h-9 items-center gap-1 rounded-lg border border-hh-line bg-hh-surface px-3 text-xs font-medium text-hh-ink cursor-pointer"
                >
                  <Plus className="h-3.5 w-3.5" strokeWidth={1.5} />
                  Add
                </button>
              </div>

              <button
                type="button"
                disabled={selected.cartItems.length === 0 || selected.status === 'paid'}
                onClick={() => sendCartToUser(selected)}
                className="inline-flex h-9 w-full items-center justify-center gap-1.5 rounded-lg bg-hh-primary text-xs font-medium text-white disabled:opacity-40 cursor-pointer"
              >
                <Send className="h-3.5 w-3.5" strokeWidth={1.5} />
                Send demo cart for user decision
              </button>
              {selected.status === 'cart_sent' && <div className="flex gap-2"><button type="button" onClick={() => setConciergeStatus(selected, 'accepted')} className="h-9 rounded-lg bg-hh-primary px-3 text-xs text-white">Record sample acceptance</button><button type="button" onClick={() => setConciergeStatus(selected, 'declined')} className="h-9 rounded-lg border border-hh-line px-3 text-xs">Record sample decline</button></div>}
              {selected.status === 'accepted' && <button type="button" onClick={() => setConciergeStatus(selected, 'paid')} className="h-9 rounded-lg bg-hh-primary px-3 text-xs text-white">Mark demo payment complete</button>}
            </div>
          </div>
        )}
      </SplitDrawer>
    </div>
  );
}

export function LiveTripsPage() {
  const { authMode, state, updateState, logAction } = useAdmin();
  if (authMode === 'server') {
    return <LiveTripsView />;
  }
  const [noAcceptTrip, setNoAcceptTrip] = useState<LiveTrip | null>(null);

  const advanceTrip = (trip: LiveTrip) => {
    if (trip.status !== 'en_route_pickup' && trip.status !== 'on_board') return;
    const next = trip.status === 'en_route_pickup' ? 'on_board' : 'dropped';
    updateState(prev => ({ ...prev,
      liveTrips: prev.liveTrips.map(item => item.id === trip.id ? { ...item, status: next,
        boardingOtpStatus: next === 'on_board' ? 'verified' : item.boardingOtpStatus,
        dropOtpStatus: next === 'dropped' ? 'verified' : item.dropOtpStatus } : item),
      bookings: next === 'dropped' ? prev.bookings.map(item => item.id === trip.bookingId
        ? { ...item, status: 'completed' as const, steps: [...item.steps, { label: 'Demo trip drop-off recorded', done: true }] } : item) : prev.bookings,
    }));
    logAction(`Recorded demo trip ${next}`, trip.id);
  };

  const cols: Column<LiveTrip>[] = [
    {
      key: 'service',
      header: 'Service & booking',
      render: r => (
        <div>
          <div className="font-medium text-hh-ink">{r.serviceType}</div>
          <div className="text-xs tabular-nums text-hh-sub">{r.bookingId} · {r.vehiclePlate}</div>
        </div>
      ),
    },
    {
      key: 'driver',
      header: 'Driver / patient',
      render: r => (
        <div>
          <div className="text-sm text-hh-ink">{r.driverName}</div>
          <div className="text-xs text-hh-sub">Patient: {r.patientName}</div>
        </div>
      ),
    },
    {
      key: 'route',
      header: 'Route',
      render: r => (
        <div className="text-xs text-hh-sub">
          <div>{r.pickup}</div>
          <div className="text-hh-ink">→ {r.drop}</div>
        </div>
      ),
    },
    {
      key: 'otp',
      header: 'OTP handshakes',
      render: r => (
        <div className="text-xs text-hh-sub">
          Boarding: {r.boardingOtpStatus} · Drop: {r.dropOtpStatus}
        </div>
      ),
    },
    {
      key: 'status',
      header: 'Trip status',
      render: r => (
        <StatusBadge
          label={r.status === 'on_board' ? `On board · ${r.etaMins}m ETA` : r.status.replace('_', ' ')}
          tone={r.status === 'on_board' ? 'good' : 'warn'}
          liveDot={r.status === 'on_board'}
        />
      ),
    },
    { key: 'action', header: 'Sample event', align: 'right', render: trip => trip.status === 'en_route_pickup' || trip.status === 'on_board' ? <div className="flex justify-end gap-2"><button type="button" onClick={() => advanceTrip(trip)} className="h-8 rounded-lg bg-hh-primary px-2 text-xs text-white">{trip.status === 'on_board' ? 'Record drop-off' : 'Record boarding'}</button>{trip.status === 'en_route_pickup' && <button type="button" onClick={() => setNoAcceptTrip(trip)} className="h-8 rounded-lg border border-hh-line px-2 text-xs text-hh-bad">No accept</button>}</div> : <span className="text-xs text-hh-sub">{trip.status === 'quote_pending' ? 'Quote enquiry' : 'Event recorded'}</span> },
    { key: 'details', header: 'Trip', align: 'right', render: trip => <Link to={`/admin/live-trips/${trip.id}`} className="text-xs font-medium text-hh-link">Open details →</Link> },
  ];

  return (
    <div className="space-y-5">
      <PageHeader
        title="Live ambulance & trip dispatch"
        subtitle="Active road ambulances, Shavvahini trips, and Air Ambulance callback quotes (separate from 108/112)"
      />
      <DataTable rows={state.liveTrips} columns={cols} rowKey={r => r.id} />
      {state.liveTrips.some(trip => trip.status === 'no_accept' && trip.serviceType === 'Road ambulance') && <p role="alert" className="rounded-lg border border-hh-line bg-hh-bg p-3 text-sm text-hh-bad">Road ambulance not accepted in this demo. For an actual emergency, call 108 or 112.</p>}
      <ReasonModal open={Boolean(noAcceptTrip)} title="Record no-accept event" description="This sample event keeps the booking open for operations and shows emergency guidance for road ambulance cases." confirmLabel="Record demo event" onCancel={() => setNoAcceptTrip(null)} onConfirm={reason => { if (!noAcceptTrip) return; updateState(prev => ({ ...prev, liveTrips: prev.liveTrips.map(item => item.id === noAcceptTrip.id ? { ...item, status: 'no_accept' } : item) })); logAction('Recorded demo trip no accept', noAcceptTrip.id, reason); setNoAcceptTrip(null); }} />
    </div>
  );
}

export function EscalationsPage() {
  const { auth, authMode, state, updateState, logAction } = useAdmin();
  if (authMode === 'server') {
    return <LiveEscalationsView />;
  }
  const [actionTarget, setActionTarget] = useState<EscalationReport | null>(null);

  const reviewEscalation = (item: EscalationReport, reason: string) => {
    const next = item.status === 'open' ? 'investigating' : 'resolved';
    updateState(prev => ({
      ...prev,
      escalations: prev.escalations.map(e => (e.id === item.id ? { ...e, status: next,
        owner: e.owner ?? auth.actorName, contactNote: next === 'investigating' ? reason : e.contactNote,
        resolutionReason: next === 'resolved' ? reason : e.resolutionReason } : e)),
    }));
    logAction(`Recorded demo escalation ${next}`, `${item.id} (${item.type})`, reason);
    setActionTarget(null);
  };

  const cols: Column<EscalationReport>[] = [
    {
      key: 'type',
      header: 'Incident',
      render: r => (
        <div className="flex items-center gap-2">
          <ShieldAlert className={`h-4 w-4 ${r.type === 'SOS' ? 'text-hh-bad' : 'text-hh-amber'}`} strokeWidth={1.5} />
          <div>
            <div className="font-medium text-hh-ink">{r.type}: {r.subjectName}</div>
            <div className="text-xs text-hh-sub">{r.district} · {r.createdAt}</div>
          </div>
        </div>
      ),
    },
    {
      key: 'summary',
      header: 'Details',
      render: r => <div className="max-w-md text-xs text-hh-sub"><p>{r.summary}</p>{r.owner && <p>Owner: {r.owner} · Contact: {r.contactNote}</p>}{r.resolutionReason && <p>Resolution: {r.resolutionReason}</p>}</div>,
    },
    {
      key: 'status',
      header: 'Status',
      render: r => (
        <StatusBadge
          label={r.status}
          tone={r.status === 'resolved' ? 'good' : r.type === 'SOS' ? 'bad' : 'warn'}
          liveDot={r.status !== 'resolved' && r.type === 'SOS'}
        />
      ),
    },
    {
      key: 'action',
      header: 'Action',
      align: 'right',
      render: r =>
        r.status !== 'resolved' ? (
          <button
            type="button"
            onClick={() => setActionTarget(r)}
            className="h-8 rounded-lg bg-hh-primary px-3 text-xs font-medium text-white cursor-pointer"
          >
            {r.status === 'open' ? 'Acknowledge demo' : 'Resolve demo'}
          </button>
        ) : (
          <span className="text-xs text-hh-sub">Closed</span>
        ),
    },
    { key: 'details', header: 'Case', align: 'right', render: incident => <Link to={`/admin/escalations/${incident.id}`} className="text-xs font-medium text-hh-link">Open case →</Link> },
  ];

  return (
    <div className="space-y-5">
      <PageHeader
        title="SOS & home staff misconduct"
        subtitle="Immediate emergency escalations and safety reports from home visits"
      />
      <DataTable rows={state.escalations} columns={cols} rowKey={r => r.id} />
      <ReasonModal open={Boolean(actionTarget)} title={actionTarget?.status === 'open' ? 'Acknowledge sample incident' : 'Resolve sample incident'} description={actionTarget?.status === 'open' ? 'Record who took ownership and a sample contact attempt or next step. This does not contact emergency services.' : `Owner: ${actionTarget?.owner ?? 'Unassigned'}. Contact note: ${actionTarget?.contactNote ?? 'none'}. Record resolution evidence.`} confirmLabel={actionTarget?.status === 'open' ? 'Record acknowledgement' : 'Record resolution'} onCancel={() => setActionTarget(null)} onConfirm={reason => { if (actionTarget) reviewEscalation(actionTarget, reason); }} />
    </div>
  );
}
