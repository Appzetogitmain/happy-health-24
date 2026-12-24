import React from 'react';
import { Linking } from 'react-native';
import { MapPin, Navigation, Phone } from '@shared/icons';
import { themed } from '@shared/theme';
import { Button, Row, Section, SectionTitle } from '@shared/components/ui';
import { IconBox, Item, LinkText } from '@shared/components/blocks';
import { notify } from '@shared/components/Toast';
import { tx, useTx } from '@shared/i18n';
import { demoOnly } from './Screen';

/** Sample places are all in this part of Vadodara. Real ones will send their own position. */
const SPOT = { lat: 22.3217, lng: 73.2066 };
const open = (url: string, name: string) => Linking.openURL(url).catch(() => notify(tx('{{name}} could not be opened', { name })));

export const openMap = () => open(`https://www.google.com/maps/search/?api=1&query=${SPOT.lat},${SPOT.lng}`, 'Google Maps');

/** Opens each cab app, or its website, with the place already filled in where the app allows it. */
const cabs: [string, string][] = [
  ['Ola', `https://book.olacabs.com/?drop_lat=${SPOT.lat}&drop_lng=${SPOT.lng}`],
  ['Uber', `https://m.uber.com/ul/?action=setPickup&pickup=my_location&dropoff[latitude]=${SPOT.lat}&dropoff[longitude]=${SPOT.lng}`],
  ['Rapido', 'https://www.rapido.bike/'],
];
export function CabLinks() {
  return (
    <Row gap={8}>
      {cabs.map(([name, url]) => (
        <Button key={name} small kind="outline" title={name} style={styles.fill} onPress={() => open(url, name)} />
      ))}
    </Row>
  );
}

/** Address, map and phone, as the SOW asks on every clinic, shop and lab page. */
export function Contact({
  address,
  km,
  phone,
  cab,
  children,
}: {
  address: string;
  km?: number;
  phone: string;
  cab?: boolean;
  children?: React.ReactNode;
}) {
  const tx_ = useTx();
  return (
    <Section>
      <SectionTitle title={tx_('Address and contact')} />
      <Item
        first
        left={<IconBox icon={MapPin} />}
        title={address}
        text={km === undefined ? undefined : tx_('{{km}} km away', { km })}
        right={<LinkText title={tx_('Map')} onPress={openMap} />}
      />
      <Item
        left={<IconBox icon={Phone} />}
        title={phone}
        text={tx_('Sample number')}
        right={<LinkText title={tx_('Call')} onPress={() => demoOnly('calling this number')} />}
      />
      {children}
      {cab ? (
        <>
          <Button small kind="soft" icon={Navigation} title={tx_('Directions')} onPress={openMap} />
          <CabLinks />
        </>
      ) : null}
    </Section>
  );
}

const styles = themed(() => ({ fill: { flex: 1 } }));
