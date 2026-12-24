import React, { useState } from 'react';
import { View } from 'react-native';
import { colors, themed } from '@shared/theme';
import { Field, Section, SectionTitle, T } from '@shared/components/ui';
import { Card, Choices, Face, Rail } from '@shared/components/blocks';
import { useTx } from '@shared/i18n';
import { useDemo, usePeople, type PatientInfo } from '../store/demo';
import { useSession } from '../store/session';
import { cleanPhone, formatPhone, isName, isPhone } from '../utils/validate';
import { ageOn } from '../utils/format';
import { MyFace } from './Screen';

const OTHER = 'Other';
const genders = ['Male', 'Female', 'Other'];

/**
 * Who the booking is for: Self, a family member, or Other. The SOW asks for this on every service.
 * `lateTitle` is the question for a hearse van.
 * `full` also asks for the details an ambulance needs, whoever the patient is.
 */
export function useBeneficiary(full = false, lateTitle?: string) {
  const tx = useTx();
  const everyone = usePeople();
  // For a hearse van the question is who has died, so the person holding the phone is never a choice.
  const people = lateTitle ? everyone.filter(p => p.id !== 'Myself') : everyone;
  const { demo } = useDemo();
  const { session } = useSession();
  const [id, setId] = useState(lateTitle ? OTHER : people.some(p => p.id === demo.activePerson) ? demo.activePerson : 'Myself');
  const [name, setName] = useState('');
  const [age, setAge] = useState('');
  const [gender, setGender] = useState<string | null>(null);
  const [phone, setPhone] = useState('');
  const [tried, setTried] = useState(false);
  const other = id === OTHER;
  const self = id === 'Myself';
  const ask = other || (full && !self);
  const ageOk = /^\d{1,3}$/.test(age) && Number(age) <= 120;
  const ok = (!other || isName(name)) && (!ask || (ageOk && !!gender)) && (!(other || full) || isPhone(phone));

  const info: PatientInfo | undefined =
    other || full
      ? {
          name: other ? name.trim() : people.find(p => p.id === id)?.name ?? '',
          age: self && session.profile ? String(ageOn(session.profile.dob)) : age,
          gender: self && session.profile ? session.profile.gender : gender ?? undefined,
          phone,
        }
      : undefined;

  const view = (
    <Section>
      <SectionTitle title={lateTitle ?? tx('Who is it for?')} />
      <Rail gap={8}>
        {people.map(p => (
          <Person
            key={p.id}
            on={p.id === id}
            title={tx(p.id)}
            text={p.relation ? tx(p.relation) : tx('Self')}
            onPress={() => setId(p.id)}
            face={p.id === 'Myself' ? <MyFace box={38} uri={p.uri} /> : <Face photo={p.photo} name={p.name} box={38} round />}
          />
        ))}
        <Person
          on={other}
          title={tx('Other')}
          text={tx('Not in family')}
          onPress={() => setId(OTHER)}
          face={<Face name="+" box={38} round />}
        />
      </Rail>
      {other ? (
        <Field
          required
          label={lateTitle ? tx('Name') : tx('Patient name')}
          value={name}
          onChangeText={v => setName(v.toUpperCase())}
          autoCapitalize="characters"
          error={tried && !isName(name) ? tx('Enter the name') : undefined}
        />
      ) : null}
      {ask ? (
        <>
          <Field
            required
            label={tx('Age')}
            value={age}
            onChangeText={v => setAge(v.replace(/\D/g, '').slice(0, 3))}
            keyboardType="number-pad"
            error={tried && !ageOk ? tx('Enter the age in years') : undefined}
          />
          <View style={styles.group}>
            <T size={12.5} weight={600}>
              {tx('Gender')}
              <T size={12.5} color={colors.bad}>
                {' *'}
              </T>
            </T>
            <Choices items={genders.map(x => ({ id: x, title: tx(x) }))} value={gender ? [gender] : []} onChange={setGender} />
            {tried && !gender ? (
              <T size={11.5} color={colors.bad}>
                {tx('Choose one')}
              </T>
            ) : null}
          </View>
        </>
      ) : null}
      {other || full ? (
        <Field
          required
          label={full ? tx('Attendant’s mobile number') : tx('Contact number')}
          value={formatPhone(phone)}
          onChangeText={v => setPhone(cleanPhone(v))}
          keyboardType="phone-pad"
          error={tried && !isPhone(phone) ? tx('Enter a 10-digit mobile number') : undefined}
        />
      ) : null}
    </Section>
  );
  return {
    view,
    /** Shows what is missing and answers whether the booking may go on. */
    check: () => {
      setTried(true);
      return ok;
    },
    booking: { patient: other ? name.trim() : id, patientInfo: info },
  };
}

function Person({
  on,
  title,
  text,
  face,
  onPress,
}: {
  on: boolean;
  title: string;
  text: string;
  face: React.ReactNode;
  onPress: () => void;
}) {
  return (
    <Card on={on} onPress={onPress} style={[styles.person, on && styles.personOn]}>
      {face}
      <T tight size={12} weight={600} numberOfLines={1}>
        {title}
      </T>
      <T tight size={11} color={colors.sub} numberOfLines={1}>
        {text}
      </T>
    </Card>
  );
}

const styles = themed(() => ({
  group: { gap: 7 },
  person: { width: 84, alignItems: 'center', gap: 3, paddingHorizontal: 4, paddingVertical: 8 },
  personOn: { backgroundColor: colors.tint },
}));
