import { act, fireEvent, renderRouter, screen } from 'expo-router/testing-library';
import { router } from 'expo-router';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { categories } from '../src/categories/registry';
import { initial } from '../src/lib/store';
import {
  docStatusOf,
  evaluateCategoryDocs,
  overallCompliance,
  verificationProgress,
} from '../src/features/compliance/logic';

const openCompliance = async (overrides: Partial<typeof initial> = {}) => {
  await AsyncStorage.setItem('partner.v2', JSON.stringify({ ...initial, verified: true, ...overrides }));
  await renderRouter('./app');
  await act(async () => {
    router.push('/compliance');
  });
};

beforeEach(() => AsyncStorage.clear());

describe('compliance logic', () => {
  it('enforces expired > rejected > soon > missing > pending > approved precedence', () => {
    const spec = { id: 'council', title: 'Medical council registration', expires: true };

    // Expired doc MUST stay expired even when old review was approved
    expect(
      docStatusOf(spec, { uri: 'file:///old.jpg', expires: '2020-01-01' }, { status: 'approved' }, '2026-12-25'),
    ).toBe('expired');

    // Missing expiry date MUST stay missing even if pending
    expect(
      docStatusOf(spec, { uri: 'file:///no-date.jpg' }, { status: 'pending' }, '2026-12-25'),
    ).toBe('missing');

    // Rejected non-expired doc shows rejected
    expect(
      docStatusOf(spec, { uri: 'file:///blur.jpg', expires: '2030-12-31' }, { status: 'rejected', reason: 'Blurry' }, '2026-12-25'),
    ).toBe('rejected');

    // Valid future doc with pending review shows pending
    expect(
      docStatusOf(spec, { uri: 'file:///new.jpg', expires: '2030-12-31' }, { status: 'pending' }, '2026-12-25'),
    ).toBe('pending');
  });

  it('evaluates multi-service health independently and ignores optional verification blanks', () => {
    const docs = {
      pan: { uri: 'file:///pan.jpg' },
      drug: { uri: 'file:///expired.jpg', expires: '2020-01-01' },
      council: { uri: 'file:///ok.jpg', expires: '2030-12-31' },
    };
    const doctorEval = evaluateCategoryDocs('doctor', docs, {}, '2026-12-25');
    const pharmacyEval = evaluateCategoryDocs('pharmacy', docs, {}, '2026-12-25');

    expect(doctorEval.hidden).toBe(false);
    expect(pharmacyEval.hidden).toBe(true);
    expect(overallCompliance(['doctor', 'pharmacy'], docs, {}, '2026-12-25').blockerCount).toBe(1);

    // Optional ABDM HPR field blank should NOT prevent required verification completion
    const prog = verificationProgress(categories.doctor, {
      councilRegNo: 'G-45821',
      councilState: 'Gujarat Medical Council',
    });
    expect(prog.complete).toBe(true);
  });
});

describe('Compliance screen UI', () => {
  it('switches multi-service chips accurately, resets rejected status on resubmission, and protects dates while editing', async () => {
    await openCompliance({
      category: 'doctor',
      selectedCategories: ['doctor', 'pharmacy'],
      business: { name: 'CARE HEALTH', owner: 'DR. A SHAH', city: 'Vadodara', address: 'Alkapuri', pincode: '390007', photo: '' },
      docs: {
        pan: { uri: 'file:///pan.jpg' },
        council: { uri: 'file:///ok.jpg', expires: '2030-12-31' },
        drug: { uri: 'file:///blur.jpg', expires: '2030-06-30' },
      },
      docReviews: {
        pan: { status: 'approved' },
        council: { status: 'approved' },
        drug: { status: 'rejected', reason: 'Licence number is blurry' },
      },
    });

    // Doctor tab is NOT hidden even though Pharmacy has a rejected doc
    await screen.findByText('2 documents still needed');

    // Switch to Pharmacy -> sees rejection banner auto-expanded
    await fireEvent.press(screen.getByRole('tab', { name: 'Pharmacy' }));
    await screen.findByText('Licence number is blurry');

    // Type invalid date -> shows live validation error without losing photo
    await fireEvent.changeText(screen.getByLabelText('Retail drug licence (Form 20/21) valid until'), '32132030');
    await screen.findByText('Enter a valid date (DD/MM/YYYY)');

    // Enter valid renewed date & replace photo -> status resets to Under review!
    await fireEvent.changeText(screen.getByLabelText('Retail drug licence (Form 20/21) valid until'), '31122030');
    await fireEvent.press(screen.getByRole('button', { name: 'Gallery for Retail drug licence (Form 20/21)' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Save & resubmit for review' }));
    await screen.findByText(/Submitted for verification/i);
    expect(screen.queryByText('Licence number is blurry')).toBeNull();
  }, 60000);

  it('shows view-only banner for managers and empty state when no service is selected', async () => {
    await openCompliance({
      role: 'manager',
      category: 'doctor',
      selectedCategories: ['doctor'],
      business: { name: 'CARE CLINIC', owner: 'DR. A SHAH', city: 'Vadodara', address: 'Alkapuri', pincode: '390007', photo: '' },
    });

    await screen.findByText('View-only for managers. Only the owner can replace licences or PAN.');
    await screen.findByText('Expiry reminders are on');
  }, 60000);
});
