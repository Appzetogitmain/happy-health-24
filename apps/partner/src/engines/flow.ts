/** How each kind of work runs, as a list of steps. No React here, so it can be tested alone. */
export type Step =
  | { kind: 'action'; title: string }
  | { kind: 'code'; title: string }
  | { kind: 'assign'; title: string }
  | { kind: 'quote'; title: string }
  | { kind: 'write'; title: string }
  | { kind: 'photo'; title: string }
  /** Waits for someone else. The demo button stands in for their update. */
  | { kind: 'wait'; title: string };

export type Work = 'video' | 'clinic' | 'home' | 'order' | 'lab' | 'trip';

export type Booking = {
  id: string;
  work: Work;
  title: string;
  detail: string;
  when: string;
  /** Rupees. For a pharmacy order it is set by the quote. */
  amount: number;
  items?: string[];
  status: 'new' | 'active' | 'done' | 'declined';
  step: number;
  code: string;
  disputed?: boolean;
  /** What was entered at each step, by step title. */
  entries: Record<string, string>;
  // Release 1 operational metadata (all optional for backward compatibility)
  beneficiary?: 'Self' | 'Family member' | 'Other';
  paymentMode?: 'Online' | 'Cash on delivery';
  distanceKm?: number;
  responseSeconds?: number;
  address?: string;
  // Helpful customer & dispatch fields for riders, ambulance crews, phlebotomists & doctors
  customerName?: string;
  customerPhone?: string;
  ageGender?: string;
  bloodGroup?: string;
  emergencyContact?: string;
  pickupAddress?: string;
  dropAddress?: string;
  landmark?: string;
  dispatchNote?: string;
  sharedDocs?: string[];
  consentAccepted?: boolean;
  rejectReason?: string;
  assignedStaff?: string;
  rxDecision?: 'pending' | 'approved' | 'rejected' | 'reupload';
  rxNote?: string;
  genericSubstitute?: { original: string; substitute: string; salt: string; price: number };
  batchNo?: string;
  expiry?: string;
  labAdvice?: string;
  followUpDays?: number;
  noShow?: boolean;
  recollection?: boolean;
  offlineOtp?: boolean;
  actualKm?: number;
  waitingCharge?: number;
  tollCharge?: number;
  fareReason?: string;
  /** Fare before the first change, for comparing raises. */
  estimatedFare?: number;
};

const prescription: Step = { kind: 'write', title: 'Prescription and advice' };

export const flows: Record<Work, Step[]> = {
  video: [{ kind: 'action', title: 'Start video call' }, prescription],
  clinic: [{ kind: 'code', title: 'Patient check-in code' }, prescription],
  home: [{ kind: 'code', title: 'Visit start code' }, prescription, { kind: 'code', title: 'Visit end code' }],
  order: [
    { kind: 'quote', title: 'Send your quote' },
    { kind: 'wait', title: 'Waiting for the customer to accept' },
    { kind: 'action', title: 'Medicines packed' },
    { kind: 'assign', title: 'Assign a delivery rider' },
    { kind: 'code', title: 'Pickup code from the rider' },
  ],
  lab: [
    { kind: 'assign', title: 'Assign a phlebotomist' },
    { kind: 'wait', title: 'Sample being collected' },
    { kind: 'code', title: 'Sample received code' },
    { kind: 'photo', title: 'Signed report' },
  ],
  trip: [
    { kind: 'assign', title: 'Assign driver and vehicle' },
    { kind: 'wait', title: 'Driver going to pickup' },
    { kind: 'wait', title: 'Patient on board' },
  ],
};

export const stepOf = (b: Booking): Step | undefined => (b.status === 'active' ? flows[b.work][b.step] : undefined);

export function advance(b: Booking, entry = 'Done'): Booking {
  const step = stepOf(b);
  if (!step) {
    return b;
  }
  const next = b.step + 1;
  return { ...b, step: next, status: next === flows[b.work].length ? 'done' : 'active', entries: { ...b.entries, [step.title]: entry } };
}
