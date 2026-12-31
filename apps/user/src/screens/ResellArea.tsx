import React, { useState } from 'react';
import { Image, View } from 'react-native';
import { MessageSquare } from '@shared/icons';
import { colors, radius, space, themed } from '@shared/theme';
import { BottomBar, Button, CheckRow, Field, Note, Row, Section, SectionTitle, ServiceImage, T, Tag } from '@shared/components/ui';
import { Choices, Code, Empty, FilterBar, Item, KV, Radio, SearchBox, Steps, Total } from '@shared/components/blocks';
import { notify } from '@shared/components/Toast';
import { useTx } from '@shared/i18n';
import { DemoNext, demoOnly, Missing, Screen, StatusTag } from '../components/Screen';
import { FileRow, UploadSources } from '../components/Upload';
import { isUserApiConfigured } from '../lib/api';
import { ServerEmptyState } from '../components/ServerUnavailable';
import { useNav, type ScreenProps } from '../navigation/routes';
import { billTotal, changeBooking, useDemo, type BillLine, type FileItem, type Listing } from '../store/demo';
import { clock, inr, isoDay } from '../utils/format';
import { PayOptions, type PayId } from './DoctorArea';

/** User SOW 19.2, part 3: people sell their own used equipment to each other, across the district. */
const NOTICE =
  'Globalize Healthcare Private Limited only lists these items and passes on the payment. It does not inspect or guarantee used devices. Have the device checked, calibrated and cleaned before a patient uses it.';
const ranges = [
  { id: '5', title: '5 km' },
  { id: '15', title: '15 km' },
  { id: '30', title: '30 km' },
  { id: 'all', title: 'Entire district' },
];
export const within = (list: Listing[], range: string, text = '') =>
  list
    .filter(
      x => !x.sold && (range === 'all' || x.km <= Number(range)) && `${x.name} ${x.spec}`.toLowerCase().includes(text.trim().toLowerCase()),
    )
    .sort((a, b) => a.km - b.km);

const Picture = ({ x, box }: { x: Listing; box: number }) =>
  x.photo ? (
    <Image source={{ uri: x.photo }} style={{ width: box, height: box, borderRadius: radius.md }} />
  ) : (
    <ServiceImage name="package" box={box} />
  );
const priceText = (x: Listing, month: string) => (x.rent ? `${inr(x.price)} ${month}` : inr(x.price));

export function ResellScreen() {
  const nav = useNav();
  const tx = useTx();
  const { demo, set } = useDemo();
  if (isUserApiConfigured()) {
    return (
      <Screen title={tx('Equipment resale')}>
        <ServerEmptyState
          image="package"
          title="Resale marketplace is not live yet"
          text="Verified buyback and resale listings arrive in a later release phase (F2)."
        />
      </Screen>
    );
  }
  const [range, setRange] = useState('30');
  const [text, setText] = useState('');
  const others = within(
    demo.listings.filter(x => !x.mine),
    range,
    text,
  );
  const mine = demo.listings.filter(x => x.mine);
  return (
    <Screen
      title={tx('Used equipment')}
      subtitle={tx('From people in your district')}
      top={
        <>
          <View style={styles.strip}>
            <SearchBox value={text} onChange={setText} placeholder={tx('Search equipment')} />
          </View>
          <FilterBar items={ranges.map(r => ({ ...r, title: tx(r.title) }))} value={[range]} onChange={setRange} />
        </>
      }
      footer={
        <BottomBar>
          <Button style={styles.fill} title={tx('Sell or rent out my item')} onPress={() => nav.navigate('ResellAdd')} />
        </BottomBar>
      }>
      <Note tone="warn" style={styles.note} text={tx(NOTICE)} />
      {mine.length ? (
        <Section>
          <SectionTitle title={tx('My items')} />
          {mine.map((x, i) => (
            <Item
              key={x.id}
              first={i === 0}
              left={<Picture x={x} box={48} />}
              title={x.name}
              text={priceText(x, tx('a month'))}
              right={
                <Button
                  small
                  kind="softDanger"
                  title={tx('Remove')}
                  onPress={() => set(d => ({ ...d, listings: d.listings.filter(y => y.id !== x.id) }))}
                />
              }
            />
          ))}
        </Section>
      ) : null}
      <Section>
        <SectionTitle title={tx('{{n}} items near you', { n: others.length })} />
        {others.map((x, i) => (
          <Item
            key={x.id}
            first={i === 0}
            left={<Picture x={x} box={52} />}
            title={x.name}
            text={`${tx(x.condition)}. ${x.km} km`}
            right={<T weight={700}>{priceText(x, tx('a month'))}</T>}
            onPress={() => nav.navigate('ResellItem', { id: x.id })}
          />
        ))}
        {others.length ? null : (
          <Empty
            image="package"
            title={tx('Nothing in this range')}
            action={tx('Show the entire district')}
            onAction={() => setRange('all')}
          />
        )}
      </Section>
    </Screen>
  );
}

export function ResellAddScreen() {
  const nav = useNav();
  const tx = useTx();
  const { set } = useDemo();
  const [photo, setPhoto] = useState<FileItem>();
  const [name, setName] = useState('');
  const [spec, setSpec] = useState('');
  const [condition, setCondition] = useState<string | null>(null);
  const [rent, setRent] = useState(false);
  const [price, setPrice] = useState('');
  const [district, setDistrict] = useState('VADODARA');
  const [own, setOwn] = useState(false);
  const [tried, setTried] = useState(false);
  const ok =
    !!photo && name.trim().length > 2 && spec.trim().length > 2 && !!condition && Number(price) > 0 && district.trim().length > 2 && own;
  const save = () => {
    setTried(true);
    if (!ok) {
      notify(!photo ? tx('Add a photo of the item') : tx('Fill in the missing details'));
      return;
    }
    set(d => ({
      ...d,
      seq: d.seq + 1,
      listings: [
        {
          id: `l${d.seq}`,
          name: name.trim(),
          spec: spec.trim(),
          condition: condition!,
          price: Number(price),
          rent,
          district: district.trim(),
          km: 0,
          mine: true,
          photo: photo!.pdf ? undefined : photo!.uri,
        },
        ...d.listings,
      ],
    }));
    notify(tx('Your item is listed'));
    nav.goBack();
  };
  const need = (bad: boolean) => (tried && bad ? tx('Fill this in') : undefined);
  return (
    <Screen
      title={tx('Sell or rent out')}
      footer={
        <BottomBar>
          <Button style={styles.fill} title={tx('List my item')} onPress={save} />
        </BottomBar>
      }>
      <Section>
        <SectionTitle title={tx('Photo')} />
        {photo ? <FileRow first file={photo} onRemove={() => setPhoto(undefined)} /> : <UploadSources onFile={setPhoto} />}
      </Section>
      <Section style={styles.form}>
        <Field
          required
          label={tx('Equipment name')}
          value={name}
          onChangeText={v => setName(v.toUpperCase())}
          autoCapitalize="characters"
          error={need(name.trim().length < 3)}
        />
        <Field
          required
          multiline
          label={tx('Details and how long it was used')}
          value={spec}
          onChangeText={setSpec}
          error={need(spec.trim().length < 3)}
        />
        <T size={12.5} weight={600}>
          {tx('Condition')}
        </T>
        <Choices
          items={['Like new', 'Good', 'Fair'].map(x => ({ id: x, title: tx(x) }))}
          value={condition ? [condition] : []}
          onChange={setCondition}
        />
        <Choices
          items={[
            { id: 'sell', title: tx('Sell') },
            { id: 'rent', title: tx('Rent out') },
          ]}
          value={[rent ? 'rent' : 'sell']}
          onChange={x => setRent(x === 'rent')}
        />
        <Field
          required
          label={rent ? tx('Rent for one month, ₹') : tx('Price, ₹')}
          value={price}
          onChangeText={v => setPrice(v.replace(/\D/g, '').slice(0, 7))}
          keyboardType="number-pad"
          error={need(!(Number(price) > 0))}
        />
        <Field
          required
          label={tx('District')}
          value={district}
          onChangeText={v => setDistrict(v.toUpperCase())}
          autoCapitalize="characters"
          error={need(district.trim().length < 3)}
        />
        <CheckRow required title={tx('This is my own used item')} subtitle={tx('So no GST is added')} checked={own} onChange={setOwn} />
      </Section>
    </Screen>
  );
}

export function ResellItemScreen({ route }: ScreenProps<'ResellItem'>) {
  const nav = useNav();
  const tx = useTx();
  const { demo, set, book } = useDemo();
  const [carry, setCarry] = useState<'pickup' | 'porter'>('pickup');
  const [pay, setPay] = useState<PayId>('UPI');
  const x = demo.listings.find(y => y.id === route.params.id);
  if (!x) {
    return <Missing />;
  }
  // A sample transport price. The carrier's own price comes with the live service.
  const transport = Math.round(250 + x.km * 22);
  const bill: BillLine[] = [
    [x.rent ? 'Rent, one month' : 'Item price', x.price],
    ...(carry === 'porter' ? ([['Mini-truck, sample price', transport]] as BillLine[]) : []),
  ];
  const buy = () => {
    const b = book({
      kind: 'resale',
      title: x.name,
      text: carry === 'porter' ? 'Used item, by mini-truck' : 'Used item, you collect it',
      image: 'package',
      day: isoDay(1),
      time: '11:00 am',
      patient: 'Myself',
      bill,
      pay,
      items: [x.id, carry],
    });
    set(d => ({ ...d, listings: d.listings.map(y => (y.id === x.id ? { ...y, sold: true } : y)) }));
    nav.popTo('Main');
    nav.navigate('ResellTrack', { id: b.id });
  };
  return (
    <Screen
      title={tx('Used equipment')}
      footer={
        <BottomBar>
          <Button
            kind="outline"
            icon={MessageSquare}
            title={tx('Chat')}
            onPress={() => nav.navigate('PersonChat', { name: tx('Seller'), about: x.name })}
          />
          <Button style={styles.fill} title={tx('Pay {{amount}}', { amount: inr(billTotal(bill)) })} onPress={buy} />
        </BottomBar>
      }>
      <Section>
        <Row>
          <Picture x={x} box={86} />
          <View style={styles.fill}>
            <T size={17} weight={800}>
              {x.name}
            </T>
            <T size={16} weight={800}>
              {priceText(x, tx('a month'))}
            </T>
            <T size={12} color={colors.sub}>
              {tx('No GST on a person’s own used item')}
            </T>
          </View>
          <Tag text={tx(x.condition)} />
        </Row>
        <T>{tx(x.spec)}</T>
        <KV k={tx('Where')} v={`${x.district}, ${x.km} km`} />
      </Section>
      <Note tone="warn" style={styles.note} text={tx(NOTICE)} />
      <Section>
        <SectionTitle title={tx('How will you get it?')} />
        <Radio title={tx('Collect it myself')} on={carry === 'pickup'} onPress={() => setCarry('pickup')} />
        <Radio
          title={tx('Book a mini-truck')}
          text={tx('With live tracking, pickup and drop codes')}
          right={<T weight={700}>{inr(transport)}</T>}
          on={carry === 'porter'}
          onPress={() => setCarry('porter')}
        />
      </Section>
      <Section>
        {bill.map(([k, v]) => (
          <KV key={k} k={tx(k)} v={inr(v)} />
        ))}
        <Total k={tx('To pay')} v={inr(billTotal(bill))} />
        <T size={12} color={colors.sub}>
          {tx('The seller is paid only after you give the handover code.')}
        </T>
      </Section>
      <PayOptions options={['UPI', 'Card', 'Net banking', 'Wallet']} value={pay} onChange={setPay} />
    </Screen>
  );
}

export function ResellTrackScreen({ route }: ScreenProps<'ResellTrack'>) {
  const nav = useNav();
  const tx = useTx();
  const { demo, set } = useDemo();
  const b = demo.bookings.find(x => x.id === route.params.id);
  if (!b) {
    return <Missing />;
  }
  const truck = b.items?.[1] === 'porter';
  const steps = truck
    ? ['Paid, money held safely', 'Collected from the seller', 'Delivered to you']
    : ['Paid, money held safely', 'You collected the item'];
  const live = b.status === 'confirmed';
  const next = () =>
    set(d =>
      changeBooking(
        d,
        b.id,
        b.step + 1 >= steps.length ? { step: steps.length, status: 'completed', time: clock() } : { step: b.step + 1 },
      ),
    );
  return (
    <Screen title={b.title} subtitle={b.id}>
      <Section>
        <Row>
          <ServiceImage name="package" box={54} />
          <View style={styles.fill}>
            <T weight={700}>{tx(b.text)}</T>
            <T size={12.5} color={colors.sub}>
              {inr(billTotal(b.bill))}
            </T>
          </View>
          <StatusTag booking={b} />
        </Row>
        <Steps done={b.step} items={steps.map((x, i) => [tx(x), i === 0 ? b.bookedAt : ''] as const)} />
      </Section>
      {live ? (
        <Section>
          <Row>
            <View style={styles.fill}>
              <T weight={700}>{truck && b.step === 1 ? tx('Pickup code') : tx('Handover code')}</T>
              <T size={12} color={colors.sub}>
                {tx('Check the item first. The code releases the money')}
              </T>
            </View>
            <Code value={b.step === 1 ? b.code : [...b.code].reverse().join('')} />
          </Row>
          {truck ? <Button small kind="soft" title={tx('Track the truck')} onPress={() => demoOnly('live tracking')} /> : null}
          <Button
            small
            kind="outline"
            icon={MessageSquare}
            title={tx('Chat with the seller')}
            onPress={() => nav.navigate('PersonChat', { name: tx('Seller'), about: b.title })}
          />
        </Section>
      ) : null}
      {live ? <DemoNext title={tx(steps[b.step] ?? 'Next')} onPress={next} /> : null}
      <Section>
        <Item
          first
          left={<ServiceImage name="helpdesk" box={42} />}
          title={tx('Report an issue')}
          onPress={() => nav.navigate('RaiseIssue', { id: b.id })}
        />
      </Section>
    </Screen>
  );
}

const styles = themed(() => ({
  fill: { flex: 1, minWidth: 0 },
  form: { gap: 12 },
  strip: { backgroundColor: colors.surface, paddingHorizontal: space.gutter, paddingVertical: 9 },
  note: { marginHorizontal: space.gutter, marginTop: 10 },
}));
