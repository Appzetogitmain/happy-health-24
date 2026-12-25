import { act, fireEvent, renderRouter, screen } from 'expo-router/testing-library';
import { router } from 'expo-router';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { categories } from '../src/categories/registry';
import { initial } from '../src/lib/store';
import { buildInsightsSnapshot, formatCompactInr, formatDurationSec } from '../src/features/insights/data';

const openInsights = async (overrides: Partial<typeof initial> = {}) => {
  await AsyncStorage.setItem('partner.v2', JSON.stringify({ ...initial, verified: true, ...overrides }));
  await renderRouter('./app');
  await act(async () => {
    router.push('/insights');
  });
};

beforeEach(() => AsyncStorage.clear());

describe('insights data engine', () => {
  it('computes mathematically consistent totals, service mix, and category terminology', () => {
    const doctorState = {
      ...initial,
      category: 'doctor' as const,
      business: { name: 'CARE CLINIC', owner: 'DR. A SHAH', city: 'Ahmedabad', address: 'CG Road', pincode: '380009', photo: '' },
      bookings: categories.doctor.bookings,
      staff: categories.doctor.staff,
    };

    const week = buildInsightsSnapshot(doctorState, 'week');
    expect(week.city).toBe('Ahmedabad');
    expect(week.terms.unitPlural).toBe('consultations');
    expect(week.totals.orders).toBe(87);
    expect(week.totals.rev).toBe(52000);
    expect(week.totals.netPayout).toBeLessThan(week.totals.rev);
    expect(week.serviceMix.reduce((s, m) => s + m.sharePct, 0)).toBe(100);
    expect(week.serviceMix.reduce((s, m) => s + m.orders, 0)).toBe(week.totals.orders);
    expect(week.serviceMix.reduce((s, m) => s + m.rev, 0)).toBe(week.totals.rev);
    expect(week.rating.isLive).toBe(true);
    expect(week.rating.avg).toBeCloseTo(4.5, 1);
    expect(week.rating.unansweredCount).toBe(1);

    const pharmacyState = {
      ...initial,
      category: 'pharmacy' as const,
      bookings: categories.pharmacy.bookings,
      staff: categories.pharmacy.staff,
    };
    const month = buildInsightsSnapshot(pharmacyState, 'month');
    expect(month.terms.unitPlural).toBe('orders');
    expect(month.terms.goods).toBe(true);
    expect(month.totals.orders).toBe(313);
    expect(month.totals.rev).toBe(188400);
    expect(month.serviceMix.reduce((s, m) => s + m.rev, 0)).toBe(month.totals.rev);
    expect(month.peakHours.reduce((s, h) => s + h.sharePct, 0)).toBe(100);
    expect(formatCompactInr(568200)).toBe('₹5.68L');
    expect(formatCompactInr(52000)).toBe('₹52k');
    expect(formatDurationSec(75)).toBe('1m 15s');
  });

  it('flags expired compliance documents and open disputes accurately in quality score', () => {
    const base = buildInsightsSnapshot({ ...initial, category: 'doctor' }, 'week');
    const degraded = buildInsightsSnapshot(
      {
        ...initial,
        category: 'doctor',
        docs: { council: { uri: 'file:///old.jpg', expires: '2020-01-01' } },
        disputes: [
          {
            id: 'DS-1',
            bookingId: 'D101',
            title: 'Late visit',
            amount: 500,
            reason: 'Delayed',
            status: 'open',
          },
        ],
      },
      'week',
    );
    expect(degraded.compliance.hidden).toBe(true);
    expect(degraded.quality.score).toBeLessThan(base.quality.score);
    expect(degraded.actions[0]?.route).toBe('/compliance');
  });
});

describe('Insights screen UI', () => {
  it('switches periods, chart metric, inspects bars, explores tabs, and opens export sheet', async () => {
    await openInsights({
      category: 'doctor',
      business: { name: 'CARE CLINIC', owner: 'DR. A SHAH', city: 'Vadodara', address: 'Alkapuri', pincode: '390007', photo: '' },
      bookings: categories.doctor.bookings,
      staff: categories.doctor.staff,
    });

    await screen.findByText('₹52,000');

    // Switch chart metric from Revenue to Volume
    await fireEvent.press(screen.getByRole('radio', { name: 'Volume' }));
    await screen.findByText('87');

    // Inspect Monday datum directly
    await fireEvent.press(screen.getByRole('button', { name: /Monday, 9 consultations/i }));
    await screen.findByText('Monday');

    // Switch period to 90 days
    await fireEvent.press(screen.getByRole('radio', { name: '90 days' }));
    await screen.findByText('942');

    // Navigate to Breakdown tab
    await fireEvent.press(screen.getByRole('tab', { name: 'Breakdown' }));
    await screen.findByText('Consultation mix');
    await screen.findByText('Peak demand windows');
    await screen.findByText('Promotions funnel');

    // Tap a quiet peak-hour slot to inspect
    await fireEvent.press(screen.getByRole('button', { name: /1–4 pm/i }));
    await screen.findByText(/1–4 pm · Quiet window/i);

    // Navigate to Quality tab
    await fireEvent.press(screen.getByRole('tab', { name: 'Quality' }));
    await screen.findByText('Service benchmarks');
    await screen.findByText('Patient ratings');
    await screen.findByText('Top tier in Vadodara');

    // Open Export sheet and verify filename preview
    await fireEvent.press(screen.getByRole('button', { name: 'Export report' }));
    await screen.findByText('Export insights report');
    await screen.findByText('main-branch-insights-quarter-2026-12.xlsx');
    await fireEvent.press(screen.getByRole('radio', { name: /CSV/i }));
    await screen.findByText('main-branch-insights-quarter-2026-12.csv');
    await fireEvent.press(screen.getByRole('button', { name: 'Download report' }));
  }, 60000);

  it('hides gross revenue and financial export sections for manager role', async () => {
    await openInsights({
      role: 'manager',
      category: 'pharmacy',
      business: { name: 'CARE PHARMACY', owner: 'R. PATEL', city: 'Surat', address: 'Adajan', pincode: '395009', photo: '' },
    });

    await screen.findByText('Revenue & payout figures are visible to the owner only.');
    expect(screen.queryByText('₹52,000')).toBeNull();

    await fireEvent.press(screen.getByRole('button', { name: 'Export report' }));
    await screen.findByText('Export insights report');
    expect(screen.queryByText('Gross, fees, GST/TDS & net payout')).toBeNull();
  }, 60000);

  it('renders graceful empty states when ads, staff, and reviews are empty', async () => {
    await openInsights({
      category: 'laboratory',
      business: { name: 'ALPHA LAB', owner: 'DR. K SHAH', city: 'Rajkot', address: 'Kalawad Rd', pincode: '360005', photo: '' },
      ads: [],
      staff: [],
      reviews: [],
    });

    await screen.findByText('No reviews');
    await fireEvent.press(screen.getByRole('tab', { name: 'Breakdown' }));
    await screen.findByText('Collection mix');
    await screen.findByText('Create ad');
    await screen.findByText('Add staff');

    await fireEvent.press(screen.getByRole('tab', { name: 'Quality' }));
    await screen.findByText('Top tier in Rajkot');
    await screen.findByText('Open reviews');
  }, 60000);
});
