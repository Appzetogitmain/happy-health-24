import { act, fireEvent, renderRouter, screen } from 'expo-router/testing-library';
import { router } from 'expo-router';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { categories, defaultDisputes } from '../src/categories/registry';
import { initial } from '../src/lib/store';
import {
  computeDisputeStats,
  computeReviewStats,
  disputeAttachmentsOf,
  filterReviews,
  sentimentOf,
} from '../src/features/reviews/logic';

const openReviews = async (
  overrides: Partial<typeof initial> = {},
  route: string | { pathname: '/reviews'; params?: Record<string, string> } = '/reviews',
) => {
  await AsyncStorage.setItem('partner.v2', JSON.stringify({ ...initial, verified: true, ...overrides }));
  await renderRouter('./app');
  await act(async () => {
    router.push(route as never);
  });
};

beforeEach(() => AsyncStorage.clear());

describe('reviews & disputes logic', () => {
  it('computes sentiment, distribution, filters, and normalized attachments', () => {
    expect(sentimentOf(5)).toBe('good');
    expect(sentimentOf(3)).toBe('mid');
    expect(sentimentOf(2)).toBe('low');

    const stats = computeReviewStats([
      { id: '1', patient: 'A. B', bookingId: 'B1', rating: 5, comment: 'Great', date: '21 Dec 2026' },
      { id: '2', patient: 'C. D', bookingId: 'B2', rating: 2, comment: 'Late', date: '20 Dec 2026', reply: 'Sorry' },
    ]);
    expect(stats.avg).toBe(3.5);
    expect(stats.unansweredCount).toBe(1);
    expect(stats.lowCount).toBe(1);
    expect(stats.responseRatePct).toBe(50);

    expect(
      filterReviews(
        [
          { id: '1', patient: 'A. B', bookingId: 'B1', rating: 5, comment: 'Great', date: '21 Dec 2026' },
          { id: '2', patient: 'C. D', bookingId: 'B2', rating: 2, comment: 'Late', date: '20 Dec 2026' },
        ],
        'all',
        'lowest',
        null,
      )[0]?.id,
    ).toBe('2');

    const ds = { ...defaultDisputes[0]!, attachmentUri: 'file:///legacy.jpg', attachments: [{ uri: 'file:///new.jpg' }] };
    expect(disputeAttachmentsOf(ds)).toHaveLength(2);
    expect(computeDisputeStats([ds]).heldAmount).toBeCloseTo(528.6, 2);
  });
});

describe('Reviews & Disputes screen UI', () => {
  it('filters reviews, uses quick reply template, requires one-time confirmation, and flags review', async () => {
    await openReviews({
      category: 'doctor',
      business: { name: 'CARE CLINIC', owner: 'DR. A SHAH', city: 'Vadodara', address: 'Alkapuri', pincode: '390007', photo: '' },
      bookings: categories.doctor.bookings,
    });

    await screen.findByText('4.5');
    await fireEvent.press(screen.getByRole('button', { name: /Needs reply \(1\)/i }));
    expect(screen.queryByText('M. DESAI')).toBeNull();

    // Open single collapsible composer & apply quick reply template
    await fireEvent.press(screen.getByRole('button', { name: 'Reply to H. PATEL' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Thank you' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Review & post' }));

    // Confirmation modal guards one-time public reply
    await screen.findByText('Post public reply?');
    await screen.findByText('This reply is permanent and cannot be edited or deleted.');
    await fireEvent.press(screen.getByRole('button', { name: 'Post permanently' }));
    await screen.findByText('Needs reply (0)');
    await screen.findByText('Public reply published');
    await fireEvent.press(screen.getByRole('button', { name: 'Clear filters' }));
    expect((await screen.findAllByText(/Your public reply ·/i)).length).toBe(2);

    // Flag a review for moderation
    await fireEvent.press(screen.getByRole('button', { name: 'Report review by H. PATEL' }));
    await screen.findByText('Report review');
    await fireEvent.press(screen.getByRole('button', { name: 'Submit report' }));
    await screen.findByText('Reported');
  }, 60000);

  it('lands directly on Disputes tab via query param, persists evidence after submit, and resolves cleanly', async () => {
    await openReviews(
      {
        category: 'doctor',
        business: { name: 'CARE CLINIC', owner: 'DR. A SHAH', city: 'Vadodara', address: 'Alkapuri', pincode: '390007', photo: '' },
        disputes: defaultDisputes,
      },
      { pathname: '/reviews', params: { tab: 'disputes' } },
    );

    await screen.findByText('Delay during home visit slot');
    await screen.findByText('Total payout on hold');

    // Attach photo & test short-reply validation
    await fireEvent.press(screen.getByRole('button', { name: 'Gallery for DS-104' }));
    await screen.findByText('Evidence attached (1)');
    await fireEvent.press(screen.getByRole('button', { name: 'Submit response & evidence' }));
    await screen.findByText('Write at least 10 characters explaining the timeline for support.');

    // Submit valid response -> evidence thumbnail MUST remain visible!
    await fireEvent.changeText(
      screen.getByLabelText('Dispute response for DS-104, booking D099'),
      'Patient arrived late; check-in OTP confirmed at 4:25 pm.',
    );
    await fireEvent.press(screen.getByRole('button', { name: 'Submit response & evidence' }));
    await screen.findByText(/Submitted to Admin on/i);
    await screen.findByText('Evidence attached (1)');

    // Demo resolution updates status cleanly
    await fireEvent.press(screen.getByRole('button', { name: 'Simulate resolved' }));
    await screen.findByText(/Resolved in partner favour/i);
  }, 60000);

  it('hides held rupee amount from manager role on Disputes tab', async () => {
    await openReviews(
      {
        role: 'manager',
        category: 'doctor',
        business: { name: 'CARE CLINIC', owner: 'DR. A SHAH', city: 'Vadodara', address: 'Alkapuri', pincode: '390007', photo: '' },
        disputes: defaultDisputes,
      },
      { pathname: '/reviews', params: { tab: 'disputes' } },
    );

    await screen.findByText('Only the owner sees the held rupee amount. You can still submit visit timeline & evidence.');
    expect(screen.queryByText('Total payout on hold')).toBeNull();
  }, 60000);
});
