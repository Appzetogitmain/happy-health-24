import { Linking } from 'react-native';
import { finished, open, press, pressStart, savedDemo, screen, tick, type, setUpFakeApp, wait } from './helpers';

setUpFakeApp();

it('books a lab test at home and files the report', async () => {
  await open(finished);
  await press('Lab tests');
  await pressStart('Lipid profile');
  await press('Choose lab');
  expect(screen()).toContain('Fasting needed');
  await press('Review');
  await press('Pay ₹420');
  expect(screen()).toContain('Collection booked');
  for (const s of ['Set off', 'Sample taken', 'Reached lab', 'Report ready']) {
    await press(s);
  }
  expect(screen()).toContain('Report is ready');
  const d = await savedDemo();
  expect(d.records[0]).toMatchObject({ title: 'Lipid profile', from: 'CITY PATH LAB' });
  expect(d.labCart).toEqual([]);
  await press('View report');
  expect(screen()).toContain('LDL cholesterol');
});

it('books exactly one ambulance and pays the fare', async () => {
  await open(finished);
  await press('Ambulance');
  await press('Book AC with oxygen, ₹1,016');
  expect(screen()).toContain('Enter a 10-digit mobile number'); // the attendant's number is needed
  await type('Attendant’s mobile number', '9825055578');
  await press('Book AC with oxygen, ₹1,016');
  expect(screen()).toContain('no real ambulance is called');
  await wait(9000);
  expect(screen()).toContain('Arriving in 6 minutes');
  expect((await savedDemo()).bookings.filter((b: { kind: string }) => b.kind === 'ambulance')).toHaveLength(1);
  await press('Patient boarded');
  await press('Reached hospital');
  await press('Pay ₹1,066');
  expect((await savedDemo()).bookings[0]).toMatchObject({ kind: 'ambulance', status: 'completed' });
});

it('counts down an SOS, says it is a demo, and can be cancelled', async () => {
  await open(finished);
  await press('Family emergency alert', 100);
  expect(screen()).not.toContain('nobody is alerted'); // one tap does nothing
  await wait(1500);
  await press('Family emergency alert', 100);
  expect(screen()).not.toContain('nobody is alerted'); // too slow to be a double tap
  await press('Family emergency alert', 100);
  expect(screen()).toContain('nobody is alerted');
  expect(screen()).not.toContain('Tap SOS twice quickly'); // nothing may cover the countdown
  await press('Cancel, I am safe', 4000);
  expect(screen()).not.toContain('SOS sent to');
  await press('Family emergency alert', 100);
  await press('Family emergency alert', 100);
  await wait(1100);
  await wait(1100);
  await wait(1100);
  await wait(500);
  expect(screen()).toContain('SOS sent to 4 people');
  expect(screen()).toContain('nobody is alerted');
  await press('I am safe now');
  expect(screen()).not.toContain('SOS sent to');
});

it('pauses the countdown while the person calls 112', async () => {
  const dial = jest.spyOn(Linking, 'openURL').mockResolvedValue(undefined);
  await open(finished);
  await press('Family emergency alert', 100);
  await press('Family emergency alert', 100);
  await press('Emergency 112', 100);
  expect(dial).toHaveBeenLastCalledWith('tel:112');
  await wait(6000);
  expect(screen()).not.toContain('SOS sent to');
});

it('keeps the locker shut until the right PIN, and stops sharing', async () => {
  await open(finished);
  await press('Locker');
  const enter = async (pin: string) => {
    for (const k of pin) {
      await press(k, 50);
    }
  };
  await enter('1234');
  await enter('9999');
  expect(screen()).toContain('did not match');
  await enter('12341234');
  expect(screen()).toContain('ECG report');
  await press('Stop access');
  expect((await savedDemo()).shares).toEqual([]);
  await press('Lock');
  expect(screen()).toContain('Enter your locker PIN');
  await enter('0000');
  expect(screen()).toContain('Wrong PIN');
  expect(screen()).not.toContain('ECG report,');
});

it('will not delete an account that has active bookings', async () => {
  await open(finished);
  await press('Account');
  await pressStart('Delete my account');
  await tick('I understand');
  expect(screen()).toContain('You have 4 active bookings');
  await expect(press('Delete')).rejects.toThrow('No button');
});
