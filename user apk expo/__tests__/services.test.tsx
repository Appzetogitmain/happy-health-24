import { launchImageLibraryAsync } from 'expo-image-picker';
import ReactTestRenderer from 'react-test-renderer';
import { navigationRef } from '../src/navigation/RootNavigator';
import { services } from '../src/data/services';
import { fits, stepsFor } from '../src/screens/ServiceArea';
import { finished, open, press, pressStart, root, savedDemo, screen, setUpFakeApp, textOf, tick, type, wait } from './helpers';

setUpFakeApp();
beforeEach(() => {
  (launchImageLibraryAsync as jest.Mock).mockResolvedValue({ assets: [{ uri: 'file:///photo.jpg' }] });
});
const go = async (name: string, params?: object) => {
  await ReactTestRenderer.act(async () => (navigationRef as unknown as { navigate: (n: string, p?: object) => void }).navigate(name, params));
  await wait(400);
};
/** Fills every empty upload box on the page from the gallery. */
async function upload() {
  for (let i = 0; i < 3; i++) {
    const free = root().findAll(n => typeof n.props.onPress === 'function' && textOf(n) === 'Gallery');
    if (!free.length) {
      return;
    }
    await press('Gallery');
  }
}

const cases = services.flatMap(s => s.categories.map(c => [s.id, c.id] as const)).filter(([s], i, all) => !['rehab', 'therapy'].includes(s) || all.findIndex(x => x[0] === s) === i);
it.each(cases)('books %s, %s, and finishes it', async (serviceId, categoryId) => {
  const s = services.find(x => x.id === serviceId)!;
  const c = s.categories.find(x => x.id === categoryId)!;
  const p = s.providers.find(x => !x.only || x.only.includes(c.id))!;
  const way = (c.ways ? s.ways.filter(w => c.ways!.includes(w.id)) : s.ways)[0]!;
  await open(finished);
  await go('ServiceHome', { id: s.id, category: c.id });
  expect(screen()).toContain(p.name);
  await press(p.name).catch(() => pressStart(p.name));
  await press('Book');
  await press('Pay and book'); // nothing filled in yet
  expect((await savedDemo())?.bookings[0].kind).not.toBe('service');
  for (const g of c.groups.filter(x => !x.optional)) {
    const o = g.offers.find(x => fits(s, x, way))!;
    await (g.many ? tick(o.title) : pressStart(o.title));
  }
  if (c.checklist) {
    await tick(c.checklist[0]!);
  }
  for (const a of s.ask ?? []) {
    await (a.options ? press(a.options[0]!) : type(a.label, a.id === 'age' ? '60' : '2'));
  }
  await upload();
  for (const x of s.consent) {
    await tick(x);
  }
  await press('Pay and book');
  let d = await savedDemo();
  expect(d.bookings[0]).toMatchObject({ kind: 'service', title: p.name, status: 'confirmed', service: { id: s.id, category: c.id } });
  const steps = stepsFor(s, c);
  for (let i = 1; i < steps.length; i++) {
    await press(steps[i]!);
  }
  d = await savedDemo();
  expect(d.bookings[0].status).toBe('completed');
  if (c.rent || s.fixed) {
    expect(d.bookings[0].refund).toBe(d.bookings[0].service.deposit);
    expect(d.bookings[0].refund).toBeGreaterThan(0);
  }
  if (s.report) {
    expect(d.records[0].title).toBe(s.report);
  }
});
