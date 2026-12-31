import React, { useEffect, useMemo, useState } from 'react';
import { Image, Share, View } from 'react-native';
import {
  ArrowUpDown,
  Bike,
  Camera,
  Check,
  FileText,
  House,
  MapPin,
  MessageSquare,
  Phone,
  Search,
  Share as ShareIcon,
  ShieldCheck,
  ShoppingCart,
  User,
  X,
} from '@shared/icons';
import { colors, radius, space, themed } from '@shared/theme';
import {
  BottomBar,
  Button,
  CheckRow,
  Divider,
  Field,
  IconButton,
  Note,
  Photo,
  Rating,
  Row,
  Section,
  SectionTitle,
  ServiceImage,
  T,
  Tag,
  Toggle,
} from '@shared/components/ui';
import {
  Bar,
  Card,
  Choices,
  Code,
  Empty,
  FilterBar,
  IconBox,
  Item,
  KV,
  LinkText,
  Panel,
  PayBar,
  Radio,
  Stepper,
  Steps,
  Total,
  Was,
} from '@shared/components/blocks';
import { ROUTE, SampleMap } from '@shared/components/SampleMap';
import { notify } from '@shared/components/Toast';
import { useTx } from '@shared/i18n';
import { DemoNext, demoOnly, MapScreen, medicinePicture, Missing, Screen } from '../components/Screen';
import { medicineOf, prescribed, shopOf, shops, warehouse, type Medicine, type Shop } from '../data/catalog';
import {
  acceptPharmacyQuote,
  createBooking,
  createBookingQuote,
  createPaymentIntent,
  createPharmacyQuoteRequest,
  fetchOfferings,
  fetchPatients,
  fetchPharmacyQuotes,
  fetchRefillReminders,
  isUserApiConfigured,
  toggleRefillReminder,
  type LiveOffering,
} from '../lib/api';
import { LiveBookingSheet } from '../components/LiveBookingSheet';
import { useSession } from '../store/session';
import { useNav, type ScreenProps } from '../navigation/routes';
import { cartLines, cartMrp, cartTotal, changeBooking, setQuantity, totalText, useDemo, type BillLine, type Demo } from '../store/demo';
import { clock, inr, isoDay } from '../utils/format';
import { useBeneficiary } from '../components/Beneficiary';
import { Contact } from '../components/Places';
import { UploadSources } from '../components/Upload';
import { PayOptions, type PayId } from './DoctorArea';

const sum = (cart: Demo['cart']) => Object.values(cart).reduce((a, b) => a + b, 0);
const off = (price: number, mrp: number) => Math.round((1 - price / mrp) * 100);

// ---------------------------------------------------------------- medicines home

function MedicineRow({ m, first }: { m: Medicine; first: boolean }) {
  const tx = useTx();
  const { demo, set } = useDemo();
  const qty = demo.cart[m.id] ?? 0;
  const change = (n: number) => set(d => setQuantity(d, m.id, n));
  return (
    <View style={[styles.product, !first && styles.line]}>
      {medicinePicture(m, 62)}
      <View style={styles.fill}>
        <Row gap={6}>
          <T weight={700} style={styles.shrink}>
            {m.name}
          </T>
          {m.rx ? <Tag tone="warn" text="Rx" /> : null}
        </Row>
        <T size={12} color={colors.sub}>{`${m.pack}, ${m.salt}`}</T>
        <Row gap={6}>
          <T size={14} weight={700}>
            {inr(m.price)}
          </T>
          <Was text={inr(m.mrp)} />
          <T size={11.5} weight={700} color={colors.good}>
            {tx('{{n}}% off', { n: off(m.price, m.mrp) })}
          </T>
        </Row>
      </View>
      {qty ? (
        <Stepper name={m.name} value={qty} onChange={change} />
      ) : (
        <Button small kind="outline" title={tx('Add')} onPress={() => change(1)} style={styles.add} />
      )}
    </View>
  );
}

export function MedicinesScreen() {
  const nav = useNav();
  const tx = useTx();
  const { demo } = useDemo();
  const { session } = useSession();
  const isServer = isUserApiConfigured();
  const [liveItems, setLiveItems] = useState<LiveOffering[]>([]);
  const [liveCart, setLiveCart] = useState<Record<string, { offering: LiveOffering; qty: number }>>({});
  const [liveQuotes, setLiveQuotes] = useState<Array<{ id: string; requestGroupId: string; totalMinor: number; status: string; validUntil: string }>>([]);
  const [quoteNote, setQuoteNote] = useState('');
  const [cartBusy, setCartBusy] = useState(false);
  const [selectedOffering, setSelectedOffering] = useState<LiveOffering | null>(null);
  const [loading, setLoading] = useState(isServer);
  useEffect(() => {
    if (!isServer) return;
    fetchOfferings('pharmacy')
      .then(r => setLiveItems(r.items))
      .catch(() => setLiveItems([]))
      .finally(() => setLoading(false));
  }, [isServer]);

  const loadQuotes = () => {
    if (!isServer || !session.authToken) return;
    fetchPatients(session.authToken)
      .then(p => {
        const self = p.items.find(x => x.kind === 'self') ?? p.items[0];
        if (!self) return null;
        return fetchPharmacyQuotes(session.authToken!, self.id);
      })
      .then(q => q && setLiveQuotes(q.items))
      .catch(() => {});
  };

  useEffect(() => {
    loadQuotes();
  }, [isServer, session.authToken]);

  if (isServer) {
    const cartEntries = Object.values(liveCart);
    const cartEnrollmentId = cartEntries[0]?.offering.enrollmentId;
    const cartOrgIds = [...new Set(liveItems.map(i => i.organizationId))];

    const addToLiveCart = (m: LiveOffering) => {
      if (cartEnrollmentId && cartEnrollmentId !== m.enrollmentId) {
        notify(tx('Multi-item cart supports one pharmacy branch at a time. Clear cart first.'));
        return;
      }
      setLiveCart(prev => {
        const cur = prev[m.id]?.qty ?? 0;
        return { ...prev, [m.id]: { offering: m, qty: cur + 1 } };
      });
    };

    const checkoutLiveCart = async () => {
      if (!session.authToken || cartEntries.length === 0 || !cartEnrollmentId) return;
      setCartBusy(true);
      try {
        const p = await fetchPatients(session.authToken);
        const self = p.items.find(x => x.kind === 'self') ?? p.items[0];
        if (!self) throw new Error(tx('Complete patient profile first.'));
        const q = await createBookingQuote(session.authToken, {
          patientId: self.id,
          enrollmentId: cartEnrollmentId,
          items: cartEntries.map(e => ({ offeringId: e.offering.id, qty: e.qty })),
        });
        const idem = `phm-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
        const bk = await createBooking(session.authToken, q.id, idem);
        await createPaymentIntent(session.authToken, bk.id, 'cod', `pay-${idem}`).catch(() => {});
        setLiveCart({});
        notify(tx('Pharmacy order placed: {{ref}}', { ref: bk.displayRef }));
        nav.navigate('Main', { screen: 'bookings' });
      } catch (err) {
        notify(err instanceof Error ? err.message : tx('Checkout failed'));
      } finally {
        setCartBusy(false);
      }
    };

    const requestLiveQuotes = async () => {
      if (!session.authToken || cartOrgIds.length === 0) return;
      setCartBusy(true);
      try {
        const p = await fetchPatients(session.authToken);
        const self = p.items.find(x => x.kind === 'self') ?? p.items[0];
        if (!self) throw new Error(tx('Complete patient profile first.'));
        const res = await createPharmacyQuoteRequest(session.authToken, {
          patientId: self.id,
          organizationIds: cartOrgIds.slice(0, 10),
          note: quoteNote.trim(),
        });
        setQuoteNote('');
        notify(tx('Quote request {{id}} sent to {{n}} staff', { id: res.requestGroupId, n: res.notifiedCount }));
        loadQuotes();
      } catch (err) {
        notify(err instanceof Error ? err.message : tx('Could not request quotes'));
      } finally {
        setCartBusy(false);
      }
    };

    const acceptLiveQuote = async (quoteId: string) => {
      if (!session.authToken) return;
      setCartBusy(true);
      try {
        const res = await acceptPharmacyQuote(session.authToken, quoteId);
        notify(tx('Quote accepted — order {{ref}}', { ref: res.displayRef }));
        nav.navigate('Main', { screen: 'bookings' });
      } catch (err) {
        notify(err instanceof Error ? err.message : tx('Could not accept quote'));
      } finally {
        setCartBusy(false);
      }
    };

    return (
      <Screen title={tx('Medicines')}>
        <Section>
          {loading ? (
            <T color={colors.sub}>{tx('Loading pharmacies and medicines...')}</T>
          ) : liveItems.length === 0 ? (
            <Empty
              image="medicines"
              title={tx('No pharmacy offerings yet')}
              text={tx('Once approved pharmacies publish medicines on the server, they will appear here.')}
            />
          ) : (
            liveItems.map((m, i) => (
              <Item
                key={m.id}
                first={i === 0}
                left={<ServiceImage name="medicines" box={44} />}
                title={m.title}
                text={`${m.orgDisplayName ?? tx('Approved pharmacy')} · ₹${Math.round(m.priceMinor / 100)}${m.inStock === false ? ` · ${tx('Out of stock')}` : ''}`}
                right={
                  m.inStock === false ? (
                    <T size={12} color={colors.sub}>{tx('N/A')}</T>
                  ) : (
                    <Row gap={6}>
                      <Button kind="outline" title="+ Cart" onPress={() => addToLiveCart(m)} />
                    </Row>
                  )
                }
                onPress={m.inStock === false ? undefined : () => setSelectedOffering(m)}
              />
            ))
          )}
        </Section>

        {cartEntries.length > 0 ? (
          <Section>
            <SectionTitle title={tx('Cart ({{n}} items)', { n: cartEntries.reduce((s, e) => s + e.qty, 0) })} />
            {cartEntries.map(e => (
              <Row key={e.offering.id} gap={8}>
                <T style={{ flex: 1 }}>{`${e.offering.title} × ${e.qty}`}</T>
                <T weight={700}>{`₹${Math.round((e.offering.priceMinor * e.qty) / 100)}`}</T>
              </Row>
            ))}
            <Row gap={8}>
              <Button style={{ flex: 1 }} kind="outline" title={tx('Clear')} disabled={cartBusy} onPress={() => setLiveCart({})} />
              <Button style={{ flex: 1 }} title={tx('Checkout COD')} disabled={cartBusy} onPress={() => void checkoutLiveCart()} />
            </Row>
          </Section>
        ) : null}

        {cartOrgIds.length > 0 ? (
          <Section>
            <SectionTitle title={tx('Request multi-pharmacy quotes')} />
            <Field label={tx('Medicines / prescription note')} value={quoteNote} onChangeText={setQuoteNote} placeholder={tx('e.g. Telma 40 x 1 strip, Glycomet 500 x 1')} />
            <Button kind="outline" title={tx('Request quotes')} disabled={cartBusy || quoteNote.trim().length < 2} onPress={() => void requestLiveQuotes()} />
            {liveQuotes.filter(q => q.status === 'open').map(q => (
              <Row key={q.id} gap={8}>
                <T style={{ flex: 1 }}>{`${q.requestGroupId} · ₹${Math.round(q.totalMinor / 100)}`}</T>
                <Button title={tx('Accept')} disabled={cartBusy} onPress={() => void acceptLiveQuote(q.id)} />
              </Row>
            ))}
          </Section>
        ) : null}

        <LiveBookingSheet
          offering={selectedOffering}
          onClose={() => setSelectedOffering(null)}
          onBooked={() => {
            setSelectedOffering(null);
            nav.navigate('Main', { screen: 'bookings' });
          }}
        />
      </Screen>
    );
  }

  const usual = ['telma', 'glycomet', 'atorva'].map(medicineOf);
  const count = sum(demo.cart);
  const address = demo.addresses.find(a => a.id === demo.addressId);
  return (
    <Screen
      title={tx('Medicines')}
      subtitle={address ? tx('Deliver to {{place}}', { place: tx(address.label) }) : undefined}
      right={<IconButton icon={ShoppingCart} label={tx('Cart')} onPress={() => nav.navigate('Cart')} />}
      footer={
        count ? (
          <PayBar
            amount={tx(count === 1 ? '1 item, {{total}}' : '{{n}} items, {{total}}', { n: count, total: inr(cartTotal(demo)) })}
            text={tx('You save {{amount}}', { amount: inr(Math.max(0, cartMrp(demo.cart) - cartTotal(demo))) })}
            textColor={colors.good}
            button={tx('View cart')}
            onPress={() => nav.navigate('Cart')}
          />
        ) : undefined
      }>
      <Section>
        <View style={styles.rxCard}>
          <ServiceImage name="clipboard" box={68} />
          <View style={styles.fill}>
            <T size={14} weight={700}>
              {tx('Order with prescription')}
            </T>
            <T size={12} color={colors.sub}>
              {tx('Nearby shops send their best price')}
            </T>
            <Button small icon={Camera} title={tx('Upload')} onPress={() => nav.navigate('UploadRx')} style={styles.rxButton} />
          </View>
        </View>
      </Section>
      <Section>
        <SectionTitle title={tx('Order again')} action={tx('Refills')} onAction={() => nav.navigate('Refills')} />
        <View>
          {usual.map((m, i) => (
            <MedicineRow key={m.id} m={m} first={i === 0} />
          ))}
        </View>
      </Section>
      <Section>
        <SectionTitle title={tx('Pharmacies near you')} action={tx('See all')} onAction={() => nav.navigate('PharmacyList')} />
        <View>
          {shops.slice(0, 3).map((x, i) => (
            <Item
              key={x.id}
              first={i === 0}
              left={<ServiceImage name="medicines" box={46} />}
              title={x.name}
              text={`${x.km} km. ${tx(x.open)}`}
              right={<Rating value={x.rating} />}
              onPress={() => nav.navigate('PharmacyProfile', { id: x.id })}
            />
          ))}
        </View>
      </Section>
    </Screen>
  );
}

// ---------------------------------------------------------------- pharmacies

type ShopFilter = 'allDay' | 'near' | 'delivery';
export function PharmacyListScreen() {
  const nav = useNav();
  const tx = useTx();
  const [filters, setFilters] = useState<ShopFilter[]>([]);
  const list = shops.filter(
    s =>
      (!filters.includes('allDay') || s.allDay) &&
      (!filters.includes('near') || s.km <= 2) &&
      (!filters.includes('delivery') || s.minutes !== null),
  );
  return (
    <Screen
      title={tx('Pharmacies near you')}
      subtitle="Karelibaug, Vadodara"
      right={<IconButton icon={Search} label={tx('Search')} onPress={() => nav.navigate('Search')} />}
      top={
        <FilterBar
          items={[
            { id: 'near', title: tx('Within 2 km') },
            { id: 'delivery', title: tx('Home delivery') },
            { id: 'allDay', title: tx('24 hours') },
          ]}
          value={filters}
          onChange={f => setFilters(filters.includes(f) ? filters.filter(x => x !== f) : [...filters, f])}
        />
      }
      footer={
        <BottomBar>
          <Button style={styles.fill} title={tx('Get prices from all shops')} onPress={() => nav.navigate('UploadRx')} />
        </BottomBar>
      }>
      {list.map(s => (
        <Section key={s.id} style={styles.tight}>
          <Item
            first
            left={<ServiceImage name="medicines" box={54} />}
            title={s.name}
            text={`${s.km} km. ${tx(s.open)}\n${s.minutes ? tx('Delivers in {{n}} min', { n: s.minutes }) : tx('Pickup only')}`}
            right={<Rating value={s.rating} />}
            onPress={() => nav.navigate('PharmacyProfile', { id: s.id })}
          />
        </Section>
      ))}
      {list.length ? null : (
        <Empty image="medicines" title={tx('No shop matches these filters')} action={tx('Show all')} onAction={() => setFilters([])} />
      )}
    </Screen>
  );
}

export function PharmacyProfileScreen({ route }: ScreenProps<'PharmacyProfile'>) {
  const nav = useNav();
  const tx = useTx();
  const s = shopOf(route.params.id);
  return (
    <Screen
      title={tx('Pharmacy')}
      right={
        <IconButton
          icon={ShareIcon}
          label={tx('Share')}
          onPress={() => Share.share({ message: `${s.name}, ${s.address}. Happy Health 24` }).catch(() => {})}
        />
      }
      footer={
        <BottomBar>
          <Button style={styles.fill} title={tx('Order from this shop')} onPress={() => nav.navigate('UploadRx', { shopId: s.id })} />
        </BottomBar>
      }>
      <Section>
        <Row>
          <ServiceImage name="medicines" box={74} />
          <View style={styles.lines}>
            <T size={17} weight={800} accessibilityRole="header">
              {s.name}
            </T>
            <Row gap={6}>
              <Rating value={s.rating} />
              <T size={12} color={colors.sub}>
                {tx('{{n}} ratings', { n: s.ratings })}
              </T>
            </Row>
            <T size={12.5} weight={600} color={colors.good}>
              {tx(s.open)}
            </T>
          </View>
        </Row>
      </Section>
      <Section>
        <SectionTitle title={tx('Licence')} />
        <View>
          <Item
            first
            left={<IconBox icon={ShieldCheck} tone="ok" />}
            title={tx('Drug licence verified')}
            text={`${s.licence}\n${tx('Valid until {{date}}. Sample numbers', { date: '14 Mar 2028' })}`}
          />
          <Item left={<IconBox icon={User} />} title={tx('Registered pharmacist')} text={s.pharmacist} />
        </View>
      </Section>
      <Contact address={s.address} km={s.km} phone={s.phone} />
      <Section>
        <SectionTitle title={tx('Delivery')} />
        <KV k={tx('Usual time')} v={s.minutes ? tx('{{n}} minutes', { n: s.minutes }) : tx('Pickup only')} />
        <KV k={tx('Store pickup')} v={tx('Available')} />
      </Section>
      <Section>
        <SectionTitle title={tx('Recent reviews')} />
        <Item
          first
          left={<Photo name="woman" width={34} height={34} round />}
          title="Sushila P."
          text={tx('Packed well and came on time.')}
          right={<Rating value="5.0" />}
        />
      </Section>
    </Screen>
  );
}

// ---------------------------------------------------------------- prescription upload

export function UploadRxScreen({ route }: ScreenProps<'UploadRx'>) {
  const nav = useNav();
  const tx = useTx();
  const { demo, set, unlocked } = useDemo();
  const forCart = route.params?.forCart;
  const shop = shopOf(route.params?.shopId ?? demo.shopId);
  const [direct, setDirect] = useState(!!route.params?.shopId);
  const [bulk, setBulk] = useState(false);
  const [pickup, setPickup] = useState(shop.minutes === null);
  const [generic, setGeneric] = useState(true);
  const rx = demo.rx;

  const attach = (title: string, uri?: string, pdf?: boolean) => set(d => ({ ...d, rx: { title, uri, pdf } }));
  const fromLocker = () => {
    const record = demo.records.find(r => r.type === 'prescription');
    if (!unlocked) {
      nav.navigate('LockerGate');
    } else if (record) {
      attach(`Prescription by ${record.from}`, record.uri);
    } else {
      notify(tx('No prescription is saved in your Health Locker'));
    }
  };
  const go = () => {
    if (forCart) {
      nav.goBack();
    } else if (direct || bulk) {
      // The shop reads the prescription and fills the cart.
      set(d => ({
        ...d,
        shopId: bulk ? warehouse.id : shop.id,
        cart: Object.fromEntries(prescribed.map(id => [id, 1])),
        generics: generic ? ['glycomet'] : [],
      }));
      nav.navigate('Cart');
    } else {
      nav.navigate('PharmacyQuotes', { pickup });
    }
  };
  return (
    <Screen
      title={tx('Upload prescription')}
      footer={
        <BottomBar>
          <Button style={styles.fill} disabled={!rx} title={rx ? tx('Continue') : tx('Add a prescription first')} onPress={go} />
        </BottomBar>
      }>
      <Section>
        <UploadSources onFile={f => attach(f.pdf ? f.name : 'Prescription photo', f.uri, f.pdf)} onLocker={fromLocker} />
      </Section>
      {rx ? (
        <Section>
          <SectionTitle title={tx('Added, 1 page')} />
          <Row style={styles.top}>
            {rx.uri && !rx.pdf ? <Image source={{ uri: rx.uri }} style={styles.page} /> : <ServiceImage name="clipboard" box={84} />}
            <View style={styles.lines}>
              <T weight={700}>{rx.title}</T>
              <T size={12} color={colors.sub}>
                {tx('The pharmacist checks it before packing')}
              </T>
              <View style={styles.start}>
                <Tag text={tx('Attached')} />
              </View>
            </View>
            <IconButton icon={X} color={colors.sub} label={tx('Remove')} onPress={() => set(d => ({ ...d, rx: null }))} />
          </Row>
        </Section>
      ) : null}
      {forCart ? null : (
        <Section>
          <SectionTitle title={tx('How soon do you need them?')} />
          <Radio
            left={<ServiceImage name="homevisit" box={42} />}
            title={tx('Urgent, from a local pharmacy')}
            text={tx('Delivered in minutes or hours, or pick up')}
            on={!bulk}
            onPress={() => setBulk(false)}
          />
          <Radio
            left={<ServiceImage name="package" box={42} />}
            title={tx('Discounted, from our tie-up warehouse')}
            text={tx('Higher discount for monthly medicines, in 1 to 2 days')}
            on={bulk}
            onPress={() => setBulk(true)}
          />
        </Section>
      )}
      {forCart || bulk ? null : (
        <Section>
          <SectionTitle title={tx('How should we order?')} />
          <Radio
            left={<ServiceImage name="package" box={42} />}
            title={tx('Get prices from nearby shops')}
            text={tx('Licensed shops reply with their price')}
            on={!direct}
            onPress={() => setDirect(false)}
          />
          <Radio
            left={<ServiceImage name="medicines" box={42} />}
            title={tx('Order from {{shop}}', { shop: shop.name })}
            text={route.params?.shopId ? tx('The shop you chose') : tx('Your last shop')}
            on={direct}
            onPress={() => setDirect(true)}
          />
        </Section>
      )}
      {forCart ? null : (
        <Section>
          <SectionTitle title={tx('How do you want it?')} />
          {bulk ? null : (
            <Choices
              items={[
                { id: 'home', title: tx('Home delivery') },
                { id: 'pickup', title: tx('Store pickup') },
              ]}
              value={[pickup ? 'pickup' : 'home']}
              onChange={id => setPickup(id === 'pickup')}
            />
          )}
          <CheckRow
            title={tx('Suggest cheaper generic options')}
            subtitle={tx('The pharmacist confirms before changing anything')}
            checked={generic}
            onChange={setGeneric}
          />
        </Section>
      )}
    </Screen>
  );
}

// ---------------------------------------------------------------- quotes

type QuoteSort = 'price' | 'fast' | 'stock' | 'pickup';
export type Quote = { shop: Shop; price: number; mrp: number; items: string[] };
/** Each shop's price for the medicines it has. A shop short of stock leaves out the last one. */
export function makeQuotes(ids: string[] = prescribed): Quote[] {
  return shops.map(shop => {
    const items = ids.slice(0, shop.stock);
    const price = items.reduce((n, id) => n + Math.round(medicineOf(id).price * shop.factor), 0);
    return { shop, items, price, mrp: items.reduce((n, id) => n + medicineOf(id).mrp, 0) };
  });
}

export function PharmacyQuotesScreen({ route }: ScreenProps<'PharmacyQuotes'>) {
  const nav = useNav();
  const tx = useTx();
  const { demo, set } = useDemo();
  const [sort, setSort] = useState<QuoteSort>(route.params?.pickup ? 'pickup' : 'price');
  const [open, setOpen] = useState<string | null>(null);
  const [replied, setReplied] = useState(1);
  // Replies arrive one after another, as they will from real shops.
  useEffect(() => {
    if (replied >= shops.length) {
      return;
    }
    const timer = setTimeout(() => setReplied(n => n + 1), 900);
    return () => clearTimeout(timer);
  }, [replied]);

  const all = useMemo(() => makeQuotes().slice(0, replied), [replied]);
  const quotes = all
    .filter(q => (sort === 'stock' ? q.items.length === prescribed.length : sort === 'pickup' || q.shop.minutes !== null))
    .sort((a, b) =>
      sort === 'fast' ? (a.shop.minutes ?? 999) - (b.shop.minutes ?? 999) : b.items.length - a.items.length || a.price - b.price,
    );
  const choose = (q: Quote) => {
    set(d => ({ ...d, shopId: q.shop.id, generics: [], cart: Object.fromEntries(q.items.map(id => [id, 1])) }));
    nav.navigate('Cart');
  };
  return (
    <Screen title={tx('Compare prices')} subtitle={tx('{{n}} of {{total}} nearby shops have replied', { n: replied, total: shops.length })}>
      <Section>
        <Row>
          <ServiceImage name="clipboard" box={46} />
          <View style={styles.fill}>
            <T weight={700}>{tx('Your prescription, {{n}} medicines', { n: prescribed.length })}</T>
            <T size={12} color={colors.sub}>
              {demo.rx?.title ?? tx('Sample prescription')}
            </T>
          </View>
          <LinkText title={tx('View')} onPress={() => nav.navigate('Prescription')} />
        </Row>
        <Bar percent={(replied / shops.length) * 100} />
      </Section>
      <View style={styles.list}>
        <Choices
          items={[
            { id: 'price', title: tx('Best price') },
            { id: 'fast', title: tx('Fastest') },
            { id: 'stock', title: tx('All in stock') },
            { id: 'pickup', title: tx('Pickup') },
          ]}
          value={[sort]}
          onChange={setSort}
        />
        {quotes.map((q, i) => {
          const full = q.items.length === prescribed.length;
          return (
            <Card key={q.shop.id} on={i === 0}>
              {i === 0 ? (
                <View style={styles.start}>
                  <Tag tone="info" text={sort === 'fast' ? tx('Fastest delivery') : tx('Lowest price')} />
                </View>
              ) : null}
              <Row style={styles.top}>
                <View style={styles.lines}>
                  <T size={14} weight={700}>
                    {q.shop.name}
                  </T>
                  <Row gap={6}>
                    <Rating value={q.shop.rating} />
                    <T size={12} color={colors.sub} style={styles.fill}>
                      {tx('{{km}} km. Licence verified', { km: q.shop.km })}
                    </T>
                  </Row>
                </View>
                <View style={styles.end}>
                  <T size={17} weight={800}>
                    {inr(q.price)}
                  </T>
                  <Row gap={4}>
                    <Was text={inr(q.mrp)} />
                    <T size={11.5} weight={700} color={colors.good}>
                      {tx('{{n}}% off', { n: off(q.price, q.mrp) })}
                    </T>
                  </Row>
                </View>
              </Row>
              <LinkText
                title={open === q.shop.id ? tx('Hide prices') : tx('See price of each medicine')}
                onPress={() => setOpen(open === q.shop.id ? null : q.shop.id)}
              />
              {open === q.shop.id
                ? q.items.map(id => (
                    <KV
                      key={id}
                      k={`${medicineOf(id).name}, ${medicineOf(id).pack}`}
                      v={inr(Math.round(medicineOf(id).price * q.shop.factor))}
                    />
                  ))
                : null}
              <Divider />
              <Row gap={7}>
                <Bike size={16} color={colors.sub} />
                <View style={styles.fill}>
                  <T size={12} weight={600}>
                    {q.shop.minutes && sort !== 'pickup' ? tx('{{n}} min', { n: q.shop.minutes }) : tx('Store pickup')}
                  </T>
                  <T size={12} weight={500} color={full ? colors.good : colors.amber}>
                    {full
                      ? tx('All {{n}} in stock', { n: q.items.length })
                      : tx('{{n}} of {{total}} in stock', { n: q.items.length, total: prescribed.length })}
                  </T>
                </View>
                <Button small kind={i === 0 ? 'solid' : 'outline'} title={tx('Choose')} onPress={() => choose(q)} />
              </Row>
            </Card>
          );
        })}
      </View>
    </Screen>
  );
}

// ---------------------------------------------------------------- generics

export function GenericsScreen() {
  const nav = useNav();
  const tx = useTx();
  const { demo, set } = useDemo();
  const { factor, name } = shopOf(demo.shopId);
  const options = Object.keys(demo.cart)
    .map(medicineOf)
    .filter(m => m.generic);
  const saved = options.reduce((n, m) => n + Math.round((m.price - m.generic!.price) * factor) * (demo.cart[m.id] ?? 0), 0);
  const toggle = (id: string, on: boolean) =>
    set(d => ({ ...d, generics: on ? [...new Set([...d.generics, id])] : d.generics.filter(x => x !== id) }));
  return (
    <Screen
      title={tx('Save with generics')}
      subtitle={tx('Same salt, lower price')}
      footer={
        <BottomBar>
          <Button
            style={styles.fill}
            title={tx('Continue, {{amount}}', { amount: inr(cartTotal(demo)) })}
            onPress={() => nav.popTo('Cart')}
          />
        </BottomBar>
      }>
      <Section>
        <Row>
          <ServiceImage name="medicines" box={58} />
          <View style={styles.fill}>
            <T size={17} weight={800}>
              {options.length ? tx('Save up to {{amount}} on this order', { amount: inr(saved) }) : tx('No generic for these medicines')}
            </T>
            <T size={12.5} color={colors.sub}>
              {tx('Suggested by the pharmacist at {{shop}}', { shop: name })}
            </T>
          </View>
        </Row>
      </Section>
      <View style={styles.list}>
        {options.map(m => {
          const on = demo.generics.includes(m.id);
          const g = m.generic!;
          return (
            <Card key={m.id} on={on}>
              <Row>
                <View style={styles.fill}>
                  <T size={11.5} weight={500} color={colors.sub}>
                    {tx('Prescribed')}
                  </T>
                  <T size={13.5} weight={700}>
                    {m.name}
                  </T>
                  <T size={12} color={colors.sub}>{`${m.salt}, ${m.pack}`}</T>
                </View>
                <T size={14} weight={600} color={colors.sub}>
                  {inr(Math.round(m.price * factor))}
                </T>
              </Row>
              <Row>
                <View style={styles.rule} />
                <ArrowUpDown size={16} color={colors.link} />
                <View style={styles.rule} />
              </Row>
              <Row>
                <View style={styles.fill}>
                  <T size={11.5} weight={500} color={colors.good}>
                    {tx('Generic option')}
                  </T>
                  <T size={13.5} weight={700}>
                    {g.name}
                  </T>
                  <T size={12} color={colors.sub}>{`${m.salt}, ${m.pack}`}</T>
                </View>
                <View style={styles.end}>
                  <T size={16} weight={800}>
                    {inr(Math.round(g.price * factor))}
                  </T>
                  <Tag text={tx('Save {{n}}%', { n: off(g.price, m.price) })} />
                </View>
              </Row>
              <Row gap={8}>
                <Button
                  small
                  style={styles.fill}
                  kind={on ? 'soft' : 'solid'}
                  icon={on ? Check : undefined}
                  title={on ? tx('Generic chosen') : tx('Choose generic')}
                  onPress={() => toggle(m.id, true)}
                />
                <Button
                  small
                  style={styles.fill}
                  kind={on ? 'outline' : 'soft'}
                  title={on ? tx('Keep brand') : tx('Brand chosen')}
                  onPress={() => toggle(m.id, false)}
                />
              </Row>
            </Card>
          );
        })}
        <Note tone="warn" text={tx('Ask your doctor if you are unsure about changing a medicine.')} />
      </View>
    </Screen>
  );
}

// ---------------------------------------------------------------- cart

export function CartScreen() {
  const nav = useNav();
  const tx = useTx();
  const { demo, set, book } = useDemo();
  const [pay, setPay] = useState<PayId>('UPI');
  const who = useBeneficiary();
  const lines = cartLines(demo);
  const shop = shopOf(demo.shopId);
  const items = cartTotal(demo);
  const pickup = shop.minutes === null;
  const address = demo.addresses.find(a => a.id === demo.addressId);
  const needsRx = lines.some(l => l.rx);
  const canSave = lines.some(l => medicineOf(l.id).generic && !demo.generics.includes(l.id));
  const blocked = needsRx && !demo.rx;

  if (!lines.length) {
    return (
      <Screen title={tx('Your cart')} background={colors.surface}>
        <Empty
          image="medicines"
          title={tx('Your cart is empty')}
          text={tx('Add medicines or upload a prescription.')}
          action={tx('Order medicines')}
          onAction={() => nav.navigate('Medicines')}
        />
      </Screen>
    );
  }
  const place = () => {
    if (!who.check()) {
      notify(tx('Fill in who it is for'));
      return;
    }
    const bill: BillLine[] = [['Medicines', items]];
    const b = book({
      kind: 'medicine',
      title: shop.name,
      text: lines.length === 1 ? '1 medicine' : `${lines.length} medicines`,
      image: 'medicines',
      day: isoDay(),
      time: pickup ? 'Ready for pickup in 30 minutes' : shop.warehouse ? 'Arriving in 1 to 2 days' : `Arriving in ${shop.minutes} minutes`,
      ...who.booking,
      bill,
      pay,
      items: lines.map(l => l.id),
    });
    set(d => ({ ...d, cart: {}, generics: [], rx: null }));
    nav.popTo('Main');
    nav.navigate('OrderTracking', { id: b.id });
  };
  return (
    <Screen
      title={tx('Your cart')}
      subtitle={shop.name}
      footer={
        <BottomBar>
          {blocked ? (
            <Button
              style={styles.fill}
              title={tx('Add prescription to order')}
              onPress={() => nav.navigate('UploadRx', { forCart: true })}
            />
          ) : (
            <Button
              style={styles.fill}
              disabled={!address && !pickup}
              title={address || pickup ? tx('Place order, {{amount}}', { amount: inr(items) }) : tx('Add a delivery address')}
              onPress={place}
            />
          )}
        </BottomBar>
      }>
      <Section>
        <View>
          {lines.map((l, i) => (
            <View key={l.id} style={[styles.product, i > 0 && styles.line]}>
              {medicinePicture(l, 48)}
              <View style={styles.fill}>
                <T weight={700}>{l.name}</T>
                <T size={12} color={colors.sub}>
                  {demo.generics.includes(l.id) ? `${l.pack}, ${tx('generic')}` : l.pack}
                </T>
                <T weight={700}>{inr(l.price * l.qty)}</T>
              </View>
              <Stepper name={l.name} value={l.qty} onChange={n => set(d => setQuantity(d, l.id, n))} />
            </View>
          ))}
        </View>
      </Section>
      {who.view}
      {canSave ? (
        <Section>
          <Item
            first
            left={<ServiceImage name="medicines" box={46} />}
            title={tx('Save more with a generic')}
            text={tx('Same salt. The pharmacist will confirm.')}
            right={<Button small kind="outline" title={tx('See')} onPress={() => nav.navigate('Generics')} />}
          />
        </Section>
      ) : null}
      <Section>
        <View>
          {pickup ? (
            <Item first left={<IconBox icon={MapPin} />} title={shop.address} text={tx('Collect from the shop')} />
          ) : (
            <Item
              first
              left={<IconBox icon={House} />}
              title={address?.line ?? tx('No address')}
              text={shop.warehouse ? tx('Delivery in 1 to 2 days') : tx('Delivery in {{n}} minutes', { n: shop.minutes! })}
              right={<LinkText title={tx('Change')} onPress={() => nav.navigate('AddressPicker')} />}
            />
          )}
          {needsRx ? (
            <Item
              left={<IconBox icon={FileText} tone={blocked ? 'warn' : 'info'} />}
              title={blocked ? tx('Prescription needed') : tx('Prescription attached')}
              text={demo.rx?.title ?? tx('Items marked Rx are sold only with one')}
              right={
                blocked ? (
                  <LinkText title={tx('Add')} onPress={() => nav.navigate('UploadRx', { forCart: true })} />
                ) : (
                  <Check size={18} color={colors.good} strokeWidth={3} />
                )
              }
            />
          ) : null}
        </View>
      </Section>
      <Section>
        <SectionTitle title={tx('Bill details')} />
        <KV k={tx('Items')} v={inr(items)} />
        <Divider />
        <Total k={tx('To pay')} v={inr(items)} />
      </Section>
      <PayOptions options={['UPI', 'Card', 'Net banking', 'Wallet', 'Cash on delivery']} value={pay} onChange={setPay} />
    </Screen>
  );
}

// ---------------------------------------------------------------- tracking

export function OrderTrackingScreen({ route }: ScreenProps<'OrderTracking'>) {
  const nav = useNav();
  const tx = useTx();
  const { demo, set } = useDemo();
  const b = demo.bookings.find(x => x.id === route.params.id);
  if (!b) {
    return <Missing />;
  }
  const done = b.status === 'completed';
  const pickup = /pickup/.test(b.time);
  const count = b.items?.length ?? 0;
  const names = pickup
    ? ['Pharmacist checked your prescription', 'Packed and sealed', 'Ready at the shop', 'Collected']
    : ['Pharmacist checked your prescription', 'Packed and sealed', 'Picked up by rider', 'Delivered at your door'];
  const nextNames = pickup ? ['Pack it', 'Ready at shop', 'Collected'] : ['Pack it', 'Rider picks up', 'Delivered'];
  const advance = () =>
    set(d =>
      changeBooking(
        d,
        b.id,
        b.step >= 3
          ? { step: 4, status: 'completed', time: `${pickup ? 'Collected' : 'Delivered'} ${clock()}` }
          : { step: b.step + 1, ...(b.step === 2 && !pickup ? { time: 'Arriving in 12 minutes' } : {}) },
      ),
    );
  const address = demo.addresses.find(a => a.id === demo.addressId);
  return (
    <MapScreen
      map={
        <SampleMap height={290} route={ROUTE}>
          {b.status === 'confirmed' && b.step === 3 && !pickup ? (
            <View style={styles.bike}>
              <Bike size={21} color={colors.white} />
            </View>
          ) : null}
        </SampleMap>
      }
      footer={
        done ? (
          <BottomBar>
            <Button
              kind="outline"
              style={styles.fill}
              title={tx('Report an issue')}
              onPress={() => nav.navigate('RaiseIssue', { id: b.id })}
            />
            <Button style={styles.fill} title={tx('Rate order')} onPress={() => nav.navigate('RateVisit', { id: b.id })} />
          </BottomBar>
        ) : undefined
      }>
      <Panel>
        <Section>
          <Row>
            <View style={styles.fill}>
              <T size={19} weight={800} accessibilityRole="header">
                {tx(b.time)}
              </T>
              <T size={12} color={colors.sub}>
                {tx('Order {{id}} from {{shop}}', { id: b.id, shop: b.title })}
              </T>
            </View>
            <Tag
              tone={b.status === 'cancelled' ? 'bad' : 'ok'}
              text={b.status === 'cancelled' ? tx('Cancelled') : done ? tx('Done') : tx('On time')}
            />
          </Row>
        </Section>
        {b.step >= 3 && !done && !pickup ? (
          <Section>
            <Row gap={8}>
              <Photo name="imran" width={46} height={46} round label="IMRAN SHAIKH" />
              <View style={styles.fill}>
                <T size={13.5} weight={700}>
                  IMRAN SHAIKH
                </T>
                <T size={12} color={colors.sub}>
                  {tx('{{plate}}, delivery partner', { plate: 'GJ-06-KL-4410' })}
                </T>
              </View>
              <IconButton
                icon={MessageSquare}
                label={tx('Chat with rider')}
                color={colors.link}
                background={colors.tint}
                onPress={() => demoOnly('chat with the rider')}
              />
              <IconButton
                icon={Phone}
                label={tx('Call rider')}
                color={colors.white}
                background={colors.primary}
                onPress={() => demoOnly('calling the rider')}
              />
            </Row>
          </Section>
        ) : null}
        {done ? null : (
          <Section>
            <Row>
              <View style={styles.fill}>
                <T weight={700}>{pickup ? tx('Pickup code') : tx('Delivery code')}</T>
                <T size={12} color={colors.sub}>
                  {tx('Share only after you get the packet')}
                </T>
              </View>
              <Code value={b.code} />
            </Row>
          </Section>
        )}
        <Section>
          <Steps done={b.step} items={names.map((n, i) => [tx(n), i === 0 ? b.bookedAt : ''] as const)} />
        </Section>
        <Section>
          <View>
            <Item
              first
              left={<ServiceImage name="package" box={44} />}
              title={`${count === 1 ? tx('1 item') : tx('{{n}} items', { n: count })}, ${totalText(b)}`}
              text={`${tx(b.pay)}. ${(b.items ?? []).map(id => medicineOf(id).name).join(', ')}`}
              right={<LinkText title={tx('Bill')} onPress={() => nav.navigate('Invoice', { id: b.id })} />}
            />
            {pickup || !address ? null : (
              <Item left={<ServiceImage name="homevisit" box={44} />} title={address.line} text={address.landmark} />
            )}
          </View>
        </Section>
      </Panel>
      {b.status === 'confirmed' ? <DemoNext title={tx(nextNames[b.step - 1] ?? 'Next')} onPress={advance} /> : null}
      {b.status === 'confirmed' && b.step < 3 ? (
        <Button
          small
          kind="softDanger"
          title={tx('Cancel order')}
          style={styles.cancel}
          onPress={() => nav.navigate('CancelBooking', { id: b.id })}
        />
      ) : null}
    </MapScreen>
  );
}

// ---------------------------------------------------------------- refills

export const refillList = [
  { id: 'telma', days: 3, of: 30, how: '1 tablet every morning' },
  { id: 'glycomet', days: 11, of: 30, how: '2 tablets a day' },
  { id: 'atorva', days: 19, of: 30, how: '1 tablet at night' },
];
export function RefillsScreen() {
  const nav = useNav();
  const tx = useTx();
  const { demo, set } = useDemo();
  const { session } = useSession();
  const isServer = isUserApiConfigured();
  const [liveRows, setLiveRows] = useState<Array<{ id: string; medicineName: string; dosageNote: string; daysLeft: number; enabled: boolean }>>([]);
  const [loading, setLoading] = useState(isServer);
  useEffect(() => {
    if (!isServer || !session.authToken) {
      setLoading(false);
      return;
    }
    fetchRefillReminders(session.authToken)
      .then(res => setLiveRows(res.items))
      .catch(() => {})
      .finally(() => setLoading(false));
  }, [isServer, session.authToken]);

  if (isServer) {
    return (
      <Screen title={tx('Refill reminders')}>
        {!loading && liveRows.length === 0 ? (
          <Section>
            <Empty
              image="medicines"
              title={tx('No refill reminders yet')}
              text={tx('Once you have recurring pharmacy orders, refill reminders will appear here.')}
            />
          </Section>
        ) : (
          liveRows.map(r => {
            const color = r.daysLeft <= 5 ? colors.bad : r.daysLeft <= 14 ? colors.amber : colors.good;
            return (
              <Section key={r.id}>
                <Row>
                  <ServiceImage name="medicines" box={48} />
                  <View style={styles.lines}>
                    <Row gap={6}>
                      <T size={13.5} weight={700} style={styles.fill}>
                        {r.medicineName}
                      </T>
                      <T size={12} weight={700} color={color}>
                        {tx('{{n}} days left', { n: r.daysLeft })}
                      </T>
                    </Row>
                    {r.dosageNote ? (
                      <T size={12} color={colors.sub}>
                        {r.dosageNote}
                      </T>
                    ) : null}
                  </View>
                </Row>
                <Row>
                  <Toggle
                    on={r.enabled}
                    label={tx('Reminder for {{name}}', { name: r.medicineName })}
                    onChange={on => {
                      if (!session.authToken) return;
                      setLiveRows(prev => prev.map(x => (x.id === r.id ? { ...x, enabled: on } : x)));
                      toggleRefillReminder(session.authToken, r.id, on).catch(() => {
                        setLiveRows(prev => prev.map(x => (x.id === r.id ? { ...x, enabled: !on } : x)));
                        notify(tx('Could not update reminder'));
                      });
                    }}
                  />
                  <T size={12} color={colors.sub} style={styles.fill}>
                    {r.enabled ? tx('Remind 3 days and 1 day before') : tx('Reminder is off')}
                  </T>
                </Row>
              </Section>
            );
          })
        )}
      </Screen>
    );
  }
  return (
    <Screen title={tx('Refill reminders')}>
      {refillList.map(r => {
        const m = medicineOf(r.id);
        const color = r.days <= 5 ? colors.bad : r.days <= 14 ? colors.amber : colors.good;
        return (
          <Section key={r.id}>
            <Row>
              <ServiceImage name="medicines" box={48} />
              <View style={styles.lines}>
                <Row gap={6}>
                  <T size={13.5} weight={700} style={styles.fill}>
                    {m.name}
                  </T>
                  <T size={12} weight={700} color={color}>
                    {tx('{{n}} days left', { n: r.days })}
                  </T>
                </Row>
                <T size={12} color={colors.sub}>
                  {tx(r.how)}
                </T>
                <Bar percent={(r.days / r.of) * 100} color={color} />
              </View>
            </Row>
            <Row>
              <Toggle
                on={demo.refills[r.id] ?? false}
                label={tx('Reminder for {{name}}', { name: m.name })}
                onChange={on => set(d => ({ ...d, refills: { ...d.refills, [r.id]: on } }))}
              />
              <T size={12} color={colors.sub} style={styles.fill}>
                {demo.refills[r.id] ? tx('Remind 3 days and 1 day before') : tx('Reminder is off')}
              </T>
              <Button
                small
                kind={r.days <= 5 ? 'solid' : 'outline'}
                title={tx('Reorder')}
                onPress={() => {
                  set(d => setQuantity(d, r.id, Math.max(1, d.cart[r.id] ?? 0)));
                  nav.navigate('Cart');
                }}
              />
            </Row>
          </Section>
        );
      })}
      <Note style={styles.note} text={tx('Demo build: reminders are saved but not sent yet.')} />
    </Screen>
  );
}

const styles = themed(() => ({
  fill: { flex: 1, minWidth: 0 },
  lines: { flex: 1, minWidth: 0, gap: 4 },
  shrink: { flexShrink: 1 },
  top: { alignItems: 'flex-start' },
  end: { alignItems: 'flex-end', gap: 2 },
  start: { alignSelf: 'flex-start' },
  center: { textAlign: 'center' },
  tight: { paddingVertical: 4 },
  product: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 10 },
  line: { borderTopWidth: 1, borderTopColor: colors.line },
  add: { width: 88 },
  rxCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 12,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.tintLine,
    backgroundColor: colors.tint,
  },
  rxButton: { marginTop: 8, alignSelf: 'flex-start' },
  picked: { borderRadius: 12, backgroundColor: colors.tint, paddingBottom: 4 },
  source: { alignItems: 'center', paddingVertical: 14, paddingHorizontal: 4, minHeight: 104 },
  page: { width: 72, height: 92, borderRadius: radius.md },
  list: { paddingHorizontal: space.gutter, paddingTop: 4, paddingBottom: 16, gap: 10 },
  timer: { backgroundColor: colors.amberTint, borderRadius: 8, paddingHorizontal: 9, paddingVertical: 6, marginRight: 10 },
  rule: { flex: 1, height: 1, backgroundColor: colors.line },
  note: { marginHorizontal: space.gutter, marginBottom: 12 },
  cancel: { marginHorizontal: space.gutter, marginBottom: 14 },
  bike: {
    position: 'absolute',
    left: '25%',
    top: 96,
    width: 42,
    height: 42,
    borderRadius: 21,
    borderWidth: 4,
    borderColor: colors.white,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
    elevation: 4,
  },
}));
