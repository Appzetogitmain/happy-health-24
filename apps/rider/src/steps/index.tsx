/** One panel for each kind of step. A new kind is one more case. */
import React, { useState } from 'react';
import { Linking } from 'react-native';
import { useTx } from '@shared/i18n';
import { Button, CheckRow, Field, Note, Section, T } from '@shared/components/ui';
import { notify } from '@shared/components/Toast';
import { CodeCheck, PhotoInput } from '@core/kit';
import { inr } from '@core/rules';
import type { Step } from '../job-types/types';

const Heading = ({ text }: { text: string }) => (
  <T size={15} weight={700}>
    {text}
  </T>
);

export function StepPanel({ step, onDone }: { step: Step; onDone: (proof: string) => void }) {
  const tx = useTx();
  const title = tx(step.title);
  const [ticked, setTicked] = useState<string[]>([]);
  const [codes, setCodes] = useState<string[]>([]);
  const [photo, setPhoto] = useState('');
  const [vitals, setVitals] = useState({ bp: '', pulse: '', spo2: '' });
  switch (step.kind) {
    case 'go':
      return (
        <Section>
          <Heading text={title} />
          <T>{step.address}</T>
          <Button
            kind="outline"
            title={tx('Open in Google Maps')}
            onPress={() =>
              Linking.openURL(`https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(step.address)}`).catch(() => notify(tx('Maps could not be opened')))
            }
          />
          <Button title={tx('I have arrived')} onPress={() => onDone('Arrived')} />
        </Section>
      );
    case 'otp':
      return <CodeCheck title={title} expected={step.code} onOk={() => onDone('Verified')} />;
    case 'checklist':
      return (
        <Section>
          <Heading text={title} />
          {step.items.map(item => (
            <CheckRow key={item} title={tx(item)} checked={ticked.includes(item)} onChange={on => setTicked(t => (on ? [...t, item] : t.filter(x => x !== item)))} />
          ))}
          <Button title={tx('Done')} disabled={ticked.length !== step.items.length} onPress={() => onDone('Checked')} />
        </Section>
      );
    case 'barcode': {
      const all = Array.from({ length: step.count }, (_, i) => codes[i]?.trim() ?? '');
      const ok = all.every(Boolean) && new Set(all).size === all.length;
      return (
        <Section>
          <Heading text={title} />
          {all.map((_, i) => (
            <Field key={i} label={tx('Barcode {{n}}', { n: i + 1 })} autoCapitalize="characters" value={codes[i] ?? ''} onChangeText={v => setCodes(c => Object.assign([...c], { [i]: v.toUpperCase() }))} />
          ))}
          <Note text={tx('Type the number on each label. Each must be different.')} />
          <Button title={tx('Save barcodes')} disabled={!ok} onPress={() => onDone(all.join(', '))} />
        </Section>
      );
    }
    case 'photo':
      return (
        <Section>
          <PhotoInput label={title} uri={photo || undefined} onChange={setPhoto} />
          <Button title={tx('Upload')} disabled={!photo} onPress={() => onDone(photo)} />
        </Section>
      );
    case 'vitals': {
      const field = (key: keyof typeof vitals, label: string) => (
        <Field label={tx(label)} keyboardType="numbers-and-punctuation" value={vitals[key]} onChangeText={v => setVitals(x => ({ ...x, [key]: v }))} />
      );
      return (
        <Section>
          <Heading text={title} />
          {field('bp', 'Blood pressure')}
          {field('pulse', 'Pulse')}
          {field('spo2', 'Oxygen (SpO2 %)')}
          <Button title={tx('Save vitals')} disabled={!vitals.bp || !vitals.pulse || !vitals.spo2} onPress={() => onDone(`BP ${vitals.bp}, pulse ${vitals.pulse}, SpO2 ${vitals.spo2}`)} />
        </Section>
      );
    }
    case 'cash':
      return (
        <Section>
          <Heading text={title} />
          <T size={24} weight={800}>
            {inr(step.amount)}
          </T>
          <Button title={tx('Cash received')} onPress={() => onDone(inr(step.amount))} />
        </Section>
      );
  }
}
