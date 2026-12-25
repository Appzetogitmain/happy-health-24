/** A job is a list of steps. Job types differ only in the steps. */
export type Step =
  | { kind: 'go'; title: string; address: string }
  /** The 4-digit handshake with whoever is at this point. */
  | { kind: 'otp'; title: string; code: string }
  | { kind: 'checklist'; title: string; items: string[] }
  | { kind: 'barcode'; title: string; count: number }
  | { kind: 'photo'; title: string }
  | { kind: 'vitals'; title: string }
  | { kind: 'cash'; title: string; amount: number };

export type RiderRole =
  | 'delivery'
  | 'phlebotomist'
  | 'doctor'
  | 'driver'
  | 'nurse'
  | 'therapist'
  | 'oxygen'
  | 'equipment'
  | 'hearse';

export type JobType =
  | 'pharmacy-delivery'
  | 'lab-collection'
  | 'oxygen-delivery'
  | 'doctor-visit'
  | 'nursing-care'
  | 'rehab-therapy'
  | 'equipment-delivery'
  | 'ambulance-trip'
  | 'hearse-van'
  | 'holistic-therapy'
  | 'other-doorstep';

export type Job = {
  id: string;
  type: JobType;
  /** Who the job is for, in capitals. */
  person: string;
  from: string;
  to: string;
  note: string;
  /** Rupees the rider earns. */
  fee: number;
  /** Rupees to collect in cash. 0 when paid online. */
  cod: number;
  status: 'offered' | 'active' | 'done' | 'rejected';
  step: number;
  /** What was recorded at each step, by step title. */
  proofs: Record<string, string>;
  /** Optional rich metadata for dashboard, navigation and earnings. */
  distanceKm?: number;
  etaMins?: number;
  phone?: string;
  incentive?: number;
  completedAt?: string;
};
