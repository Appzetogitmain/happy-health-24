// Orthogonal service transition guards (fixes A12/A13).

const APPOINTMENT_TRANSITIONS: Record<string, readonly string[]> = {
  scheduled: ['checked_in', 'in_consultation', 'no_show', 'cancelled'],
  checked_in: ['in_consultation', 'no_show', 'cancelled'],
  in_consultation: ['completed'],
  completed: [],
  no_show: [],
  cancelled: [],
};

const PHARMACY_TRANSITIONS: Record<string, readonly string[]> = {
  awaiting_quote: ['accepted'],
  accepted: ['packed'],
  packed: ['ready'],
  ready: ['assigned', 'self_picked_up'],
  assigned: ['picked_up'],
  picked_up: ['delivered', 'returned'],
  delivered: [],
  self_picked_up: [],
  returned: [],
};

const LAB_TRANSITIONS: Record<string, readonly string[]> = {
  booked: ['assigned', 'collected'],
  assigned: ['collected'],
  collected: ['received_at_lab', 'sample_rejected'],
  received_at_lab: ['processing', 'sample_rejected'],
  sample_rejected: ['recollection_required'],
  recollection_required: [],
  processing: ['report_published'],
  report_published: [],
};

const TRIP_TRANSITIONS: Record<string, readonly string[]> = {
  requested: ['dispatched', 'no_supply', 'cancelled'],
  dispatched: ['en_route', 'cancelled'],
  en_route: ['arrived', 'cancelled'],
  arrived: ['boarded', 'cancelled'],
  boarded: ['in_transit'],
  in_transit: ['dropped'],
  dropped: ['completed'],
  completed: [],
  no_supply: [],
  cancelled: [],
};

export function canTransitionAppointment(from: string, to: string): boolean {
  return APPOINTMENT_TRANSITIONS[from]?.includes(to) ?? false;
}

export function canTransitionPharmacy(from: string, to: string): boolean {
  return PHARMACY_TRANSITIONS[from]?.includes(to) ?? false;
}

export function canTransitionLab(from: string, to: string): boolean {
  return LAB_TRANSITIONS[from]?.includes(to) ?? false;
}

export function canTransitionTrip(from: string, to: string): boolean {
  return TRIP_TRANSITIONS[from]?.includes(to) ?? false;
}

export function completesPharmacyBooking(status: string): boolean {
  return status === 'delivered' || status === 'self_picked_up';
}

export function completesLabBooking(status: string): boolean {
  return status === 'report_published';
}

export function completesTripBooking(status: string): boolean {
  return status === 'completed';
}
