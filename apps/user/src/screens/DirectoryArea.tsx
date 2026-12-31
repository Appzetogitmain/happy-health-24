import React, { useState } from 'react';
import { Linking, View } from 'react-native';
import { Navigation, Phone } from '@shared/icons';
import { colors, space, themed } from '@shared/theme';
import { Button, Note, Row, Section, SectionTitle, ServiceImage, T, Tag } from '@shared/components/ui';
import { Choices, Empty, FilterBar, SearchBox, Segments } from '@shared/components/blocks';
import { notify } from '@shared/components/Toast';
import { useTx } from '@shared/i18n';
import { CabLinks, openMap } from '../components/Places';
import { isUserApiConfigured } from '../lib/api';
import { ServerEmptyState } from '../components/ServerUnavailable';
import { demoOnly, Screen } from '../components/Screen';
import { findHospitals, hospitalKinds, hospitalList, HOSPITAL_NOTICE, LAST_UPDATED, PMJAY_NOTICE, type Hospital } from '../data/directory';

const web = (url: string) => Linking.openURL(url).catch(() => notify('No browser could open this page'));
const unique = (list: string[]) => [...new Set(list)].sort();

function HospitalCard({ x, pmjay }: { x: Hospital; pmjay?: boolean }) {
  const tx = useTx();
  return (
    <Section>
      <Row style={styles.top}>
        <ServiceImage name="monitor" box={48} />
        <View style={styles.fill}>
          <T size={14} weight={700}>
            {x.name}
          </T>
          <T size={12} color={colors.sub}>{`${x.town}, ${tx('taluka')} ${x.taluka}, ${x.district}, ${x.state}`}</T>
          <T size={12} color={colors.sub}>{`${x.phone}, ${tx('sample number')}`}</T>
        </View>
        {pmjay ? null : <Tag tone="info" text={tx(x.kind)} />}
      </Row>
      <T size={12.5}>{x.care.map(c => tx(c)).join(', ')}</T>
      <Row gap={8}>
        <Button small kind="soft" icon={Phone} title={tx('Call')} style={styles.fill} onPress={() => demoOnly('calling this hospital')} />
        <Button small kind="soft" icon={Navigation} title={tx('Directions')} style={styles.fill} onPress={openMap} />
      </Row>
      {pmjay ? (
        <Button
          small
          kind="outline"
          title={tx('Check live status on pmjay.gov.in')}
          onPress={() => web('https://hospitals.pmjay.gov.in')}
        />
      ) : (
        <CabLinks />
      )}
    </Section>
  );
}

function Filters({
  list,
  district,
  care,
  onDistrict,
  onCare,
}: {
  list: Hospital[];
  district?: string;
  care?: string;
  onDistrict: (v?: string) => void;
  onCare: (v?: string) => void;
}) {
  const tx = useTx();
  return (
    <Section>
      <T size={12.5} weight={600}>
        {tx('District')}
      </T>
      <Choices
        items={unique(list.map(x => x.district)).map(d => ({ id: d, title: d }))}
        value={district ? [district] : []}
        onChange={d => onDistrict(d === district ? undefined : d)}
      />
      <T size={12.5} weight={600}>
        {tx('Service or disease')}
      </T>
      <Choices
        items={unique(list.flatMap(x => x.care)).map(c => ({ id: c, title: tx(c) }))}
        value={care ? [care] : []}
        onChange={c => onCare(c === care ? undefined : c)}
      />
    </Section>
  );
}

export function PmjayScreen() {
  const tx = useTx();
  const [text, setText] = useState('');
  const [district, setDistrict] = useState<string>();
  const [care, setCare] = useState<string>();
  if (isUserApiConfigured()) {
    return (
      <Screen title={tx('PM-JAY hospitals')}>
        <ServerEmptyState
          image="monitor"
          title="Hospital directory is not live yet"
          text="Verified PM-JAY hospital directory imports arrive in a later release phase (F1)."
        />
      </Screen>
    );
  }
  const all = hospitalList.filter(x => x.pmjay);
  const list = findHospitals(all, text, { district, care });
  return (
    <Screen
      title={tx('PM-JAY hospitals')}
      subtitle={tx('Updated {{date}}. Sample list', { date: LAST_UPDATED })}
      top={
        <View style={styles.strip}>
          <SearchBox value={text} onChange={setText} placeholder={tx('Hospital, town, taluka, district or disease')} />
        </View>
      }>
      <Note tone="warn" style={styles.note} text={tx(PMJAY_NOTICE)} />
      <View style={styles.pad}>
        <Button
          kind="soft"
          icon={Phone}
          title={tx('PM-JAY helpline 14555')}
          onPress={() => Linking.openURL('tel:14555').catch(() => notify('Call 14555 from your phone app'))}
        />
      </View>
      <Filters list={all} district={district} care={care} onDistrict={setDistrict} onCare={setCare} />
      <View style={styles.pad}>
        <SectionTitle title={tx('{{n}} hospitals', { n: list.length })} />
      </View>
      {list.map(x => (
        <HospitalCard key={x.id} x={x} pmjay />
      ))}
      {list.length ? null : <Empty image="monitor" title={tx('No hospital matches')} />}
    </Screen>
  );
}

export function HospitalsScreen() {
  const tx = useTx();
  const [tab, setTab] = useState(0);
  const [text, setText] = useState('');
  const [care, setCare] = useState<string[]>([]);
  const [district, setDistrict] = useState<string>();
  if (isUserApiConfigured()) {
    return (
      <Screen title={tx('Hospitals')}>
        <ServerEmptyState
          image="monitor"
          title="Hospital directory is not live yet"
          text="Verified hospital listings arrive in a later release phase (F1)."
        />
      </Screen>
    );
  }
  const kinds = [undefined, ...hospitalKinds];
  const list = findHospitals(hospitalList, text, { kind: kinds[tab], care: care[0], district });
  return (
    <Screen
      title={tx('Hospitals')}
      subtitle={tx('Updated {{date}}. Sample list', { date: LAST_UPDATED })}
      top={
        <>
          <View style={styles.strip}>
            <SearchBox value={text} onChange={setText} placeholder={tx('Hospital, town, taluka, district or facility')} />
          </View>
          <Segments items={[tx('All'), tx('Multi'), tx('Corporate'), tx('Govt'), tx('NGO')]} value={tab} onChange={setTab} />
          <FilterBar
            items={unique(hospitalList.flatMap(x => x.care)).map(c => ({ id: c, title: tx(c) }))}
            value={care}
            onChange={c => setCare(care.includes(c) ? [] : [c])}
          />
        </>
      }>
      <Note tone="warn" style={styles.note} text={tx(HOSPITAL_NOTICE)} />
      <View style={styles.pad}>
        <Choices
          items={unique(hospitalList.map(x => x.district)).map(d => ({ id: d, title: d }))}
          value={district ? [district] : []}
          onChange={d => setDistrict(d === district ? undefined : d)}
        />
      </View>
      {list.map(x => (
        <HospitalCard key={x.id} x={x} />
      ))}
      {list.length ? null : <Empty image="monitor" title={tx('No hospital matches')} />}
    </Screen>
  );
}

const styles = themed(() => ({
  fill: { flex: 1, minWidth: 0 },
  top: { alignItems: 'flex-start' },
  strip: { backgroundColor: colors.surface, paddingHorizontal: space.gutter, paddingVertical: 9 },
  note: { marginHorizontal: space.gutter, marginTop: 10 },
  pad: { paddingHorizontal: space.gutter },
}));
